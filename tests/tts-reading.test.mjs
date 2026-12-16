import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest as ttsHandler } from '../functions-src/api/tts.js';
import {
    parseEdgeWordBoundaryFrame,
    normalizeSpeechRate,
    makeSecMsGec,
    SEC_MS_GEC_VERSION,
    VOICE_PRESETS,
} from '../functions-src/utils/edge-tts.js';
import { alignmentToWordTimings } from '../functions-src/providers/elevenlabs.js';
import { invalidateUserTokenCache } from '../functions-src/middlewares/auth.js';

function makeAuthToken(sub) {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = btoa(JSON.stringify({
        sub,
        exp: Math.floor(Date.now() / 1000) + 3600,
    }));
    return `${header}.${payload}.fixture-sig`;
}

function makeBinaryAudioFrame(audioBytes) {
    const header = new TextEncoder().encode('Path:audio\r\nContent-Type:audio/mpeg\r\n');
    const frame = new Uint8Array(2 + header.byteLength + audioBytes.byteLength);
    const view = new DataView(frame.buffer);
    view.setUint16(0, header.byteLength, false);
    frame.set(header, 2);
    frame.set(audioBytes, 2 + header.byteLength);
    return frame.buffer;
}

class FakeEdgeWebSocket {
    constructor() {
        this.readyState = 1;
        this.listeners = new Map();
        this.sent = [];
    }

    addEventListener(type, fn) {
        const list = this.listeners.get(type) || [];
        list.push(fn);
        this.listeners.set(type, list);
    }

    emit(type, event) {
        for (const fn of this.listeners.get(type) || []) {
            fn(event);
        }
    }

    send(msg) {
        this.sent.push(msg);
        if (this.sent.length === 2) {
            queueMicrotask(() => {
                this.emit('message', {
                    data: `X-RequestId:abc\r\nPath:audio.metadata\r\n\r\n${JSON.stringify({
                        Metadata: [
                            { Type: 'WordBoundary', Data: { Offset: 1000000, Duration: 2500000, text: { Text: '猫' } } },
                            { Type: 'WordBoundary', Data: { Offset: 4000000, Duration: 3000000, text: { Text: 'です' } } },
                        ],
                    })}`,
                });
                this.emit('message', { data: makeBinaryAudioFrame(new Uint8Array([0x49, 0x44, 0x33, 0x04])) });
                this.emit('message', { data: 'X-RequestId:abc\r\nPath:turn.end\r\n\r\n' });
            });
        }
    }

    close() {
        this.readyState = 3;
    }
}

test('parseEdgeWordBoundaryFrame extracts 100ns ticks into seconds', async () => {
    const frame = `X-RequestId:1\r\nPath:audio.metadata\r\n\r\n${JSON.stringify({
        Metadata: [
            { Type: 'WordBoundary', Data: { Offset: 5000000, Duration: 2500000, text: { Text: 'Hello' } } },
            { Type: 'WordBoundary', Data: { Offset: 8000000, Duration: 3000000, text: { Text: 'world' } } },
        ],
    })}`;
    const timings = parseEdgeWordBoundaryFrame(frame);
    assert.deepEqual(timings, [
        { word: 'Hello', start: 0.5, end: 0.75 },
        { word: 'world', start: 0.8, end: 1.1 },
    ]);
    assert.equal(normalizeSpeechRate(0.75), '-25%');
    assert.equal(normalizeSpeechRate(1.5), '+30%');
    assert.equal(normalizeSpeechRate('bad;injection'), '+0%');
    assert.equal(VOICE_PRESETS.ja.length >= 2, true);
    assert.equal(SEC_MS_GEC_VERSION.startsWith('2-'), true);
    const token = await makeSecMsGec(1797400000);
    assert.match(token, /^[0-9A-F]{16}-[0-9A-F]{64}$/);
});

test('alignmentToWordTimings groups Latin words and emits CJK characters accurately', () => {
    const timings = alignmentToWordTimings({
        characters: ['H', 'i', ' ', '猫', '。'],
        character_start_times_seconds: [0.0, 0.1, 0.2, 0.3, 0.5],
        character_end_times_seconds: [0.1, 0.2, 0.3, 0.5, 0.6],
    });
    assert.deepEqual(timings, [
        { word: 'Hi', start: 0.0, end: 0.2 },
        { word: '猫', start: 0.3, end: 0.5 },
    ]);
});

test('POST /api/tts reading mode (edge) accepts up to 600 chars, returns timings, and sets private no-store', async t => {
    const originalWs = globalThis.WebSocket;
    let lastWs = null;
    globalThis.WebSocket = class extends FakeEdgeWebSocket {
        constructor() {
            super();
            lastWs = this;
        }
    };
    t.after(() => { globalThis.WebSocket = originalWs; });

    const longSentence = 'あ'.repeat(450); // > 300 legacy cap, <= 600 reading cap
    const body = {
        mode: 'reading',
        provider: 'edge',
        text: longSentence,
        lang: 'ja',
        voice: 'ja-JP-KeitaNeural',
        rate: 1.15,
        includeTimings: true,
    };

    const res = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'CF-Connecting-IP': '198.51.100.81',
            },
            body: JSON.stringify(body),
        }),
        env: {},
        data: { parsedBody: body },
    });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(lastWs.sent[0].includes('"wordBoundaryEnabled":"true"'), true);
    assert.equal(lastWs.sent[1].includes("rate='+15%'"), true);

    const payload = await res.json();
    assert.equal(payload.engine, 'edge');
    assert.equal(payload.mimeType, 'audio/mpeg');
    assert.equal(typeof payload.audioBase64, 'string');
    assert.equal(payload.wordTimings.length, 2);
    assert.deepEqual(payload.wordTimings[0], { word: '猫', start: 0.1, end: 0.35 });

    // Reject > 600 chars
    const tooLong = { mode: 'reading', text: 'あ'.repeat(601), lang: 'ja' };
    const overRes = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.81' },
            body: JSON.stringify(tooLong),
        }),
        env: {},
        data: { parsedBody: tooLong },
    });
    assert.equal(overRes.status, 400);
    assert.equal(overRes.headers.get('Cache-Control'), 'private, no-store');
});

test('POST /api/tts reading mode (elevenlabs) rejects anonymous with 401 and enforces tiered Free/Pro/Premium monthly caps', async t => {
    // 1. Anonymous rejected with 401
    const anonBody = {
        mode: 'reading',
        provider: 'elevenlabs',
        text: '「こんにちは」',
        lang: 'ja',
    };
    const anonRes = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(anonBody),
        }),
        env: {
            SUPABASE_URL: 'https://test.supabase.co',
            SUPABASE_SERVICE_ROLE_KEY: 'service-key',
            ELEVENLABS_API_KEY: 'el-key',
        },
        data: { parsedBody: anonBody },
    });
    assert.equal(anonRes.status, 401);

    // 2. Free user gets 2,000 char monthly limit; Pro gets 15,000; quota exceeded returns 429
    const userId = '11111111-1111-4111-8111-111111111191';
    invalidateUserTokenCache(userId);
    const token = makeAuthToken(userId);
    let currentTier = 'free';
    const seenLimits = [];

    t.mock.method(globalThis, 'fetch', async (url, init) => {
        const strUrl = String(url);
        if (strUrl.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        if (strUrl.endsWith('/rpc/get_user_access_state')) {
            return Response.json({ id: userId, subscription_tier: currentTier, diamonds: 5 });
        }
        if (strUrl.endsWith('/rpc/consume_tts_quota')) {
            const reqBody = JSON.parse(init.body);
            seenLimits.push({ tier: currentTier, limit: reqBody.p_limit });
            return Response.json({
                allowed: false,
                chars_used: reqBody.p_limit,
                limit: reqBody.p_limit,
                remaining: 0,
                period_key: reqBody.p_period_key,
            });
        }
        throw new Error(`Unexpected fetch: ${url}`);
    });

    const env = {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key',
        ELEVENLABS_API_KEY: 'el-key',
    };

    const freeRes = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(anonBody),
        }),
        env,
        data: { parsedBody: anonBody },
    });
    assert.equal(freeRes.status, 429);
    assert.equal(freeRes.headers.get('Cache-Control'), 'private, no-store');
    const freeData = await freeRes.json();
    assert.equal(freeData.error, 'TTS_QUOTA_EXCEEDED');
    assert.equal(freeData.tier, 'free');
    assert.equal(freeData.limit, 2000);

    currentTier = 'pro';
    invalidateUserTokenCache(userId);
    const proRes = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(anonBody),
        }),
        env,
        data: { parsedBody: anonBody },
    });
    assert.equal(proRes.status, 429);
    const proData = await proRes.json();
    assert.equal(proData.tier, 'pro');
    assert.equal(proData.limit, 15000);
    assert.deepEqual(seenLimits, [
        { tier: 'free', limit: 2000 },
        { tier: 'pro', limit: 15000 },
    ]);
});

test('POST /api/tts reading mode (elevenlabs) meters quota, returns audio+timings, and refunds atomically on upstream 500', async t => {
    const userId = '11111111-1111-4111-8111-111111111192';
    invalidateUserTokenCache(userId);
    const token = makeAuthToken(userId);
    const opId = '22222222-2222-4222-8222-222222222222';
    const refundCalls = [];
    let failUpstream = false;

    t.mock.method(globalThis, 'fetch', async (url, init) => {
        const strUrl = String(url);
        if (strUrl.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        if (strUrl.endsWith('/rpc/get_user_access_state')) {
            return Response.json({ id: userId, subscription_tier: 'premium', diamonds: 10 });
        }
        if (strUrl.endsWith('/rpc/consume_tts_quota')) {
            const reqBody = JSON.parse(init.body);
            return Response.json({
                allowed: true,
                chars_used: reqBody.p_chars,
                limit: reqBody.p_limit,
                remaining: reqBody.p_limit - reqBody.p_chars,
                period_key: reqBody.p_period_key,
            });
        }
        if (strUrl.endsWith('/rpc/refund_tts_quota')) {
            refundCalls.push(JSON.parse(init.body));
            return Response.json({ refunded: true });
        }
        if (strUrl.startsWith('https://api.elevenlabs.io/v1/text-to-speech/')) {
            if (failUpstream) {
                return Response.json(
                    { detail: { status: 'missing_permissions', message: 'Missing text_to_speech permission' } },
                    { status: 401 }
                );
            }
            return Response.json({
                audio_base64: btoa('fake-mp3-data'),
                alignment: {
                    characters: ['猫', 'だ'],
                    character_start_times_seconds: [0.0, 0.25],
                    character_end_times_seconds: [0.25, 0.5],
                },
            });
        }
        throw new Error(`Unexpected fetch: ${url}`);
    });

    const env = {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key',
        ELEVENLABS_API_KEY: 'el-key',
        ELEVENLABS_TTS_MONTHLY_CHAR_LIMIT: '50000',
    };

    // 1. Success path
    const okBody = {
        mode: 'reading',
        provider: 'elevenlabs',
        text: '猫だ',
        lang: 'ja',
        operationId: opId,
    };
    const okRes = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(okBody),
        }),
        env,
        data: { parsedBody: okBody },
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get('Cache-Control'), 'private, no-store');
    const okData = await okRes.json();
    assert.equal(okData.engine, 'elevenlabs');
    assert.equal(okData.wordTimings.length, 2);
    assert.equal(okData.quota.charsUsed, 2);
    assert.equal(okData.quota.remaining, 49998);
    assert.equal(refundCalls.length, 0);

    // 2. Upstream 500 triggers atomic refund_tts_quota
    failUpstream = true;
    const failOpId = '33333333-3333-4333-8333-333333333333';
    const failBody = {
        mode: 'reading',
        provider: 'elevenlabs',
        text: '「助けて」',
        lang: 'ja',
        operationId: failOpId,
    };
    const failRes = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(failBody),
        }),
        env,
        data: { parsedBody: failBody },
    });
    assert.equal(failRes.status, 502);
    assert.equal(failRes.headers.get('Cache-Control'), 'private, no-store');
    const failData = await failRes.json();
    assert.equal(failData.reason, 'missing_permissions');
    assert.deepEqual(refundCalls, [{ p_operation_id: failOpId }]);
});

test('POST /api/tts reading mode (elevenlabs) caches synthesized audio in R2 and serves repeat requests without re-charging', async t => {
    const userId = '11111111-1111-4111-8111-111111111193';
    invalidateUserTokenCache(userId);
    const token = makeAuthToken(userId);
    const r2Store = new Map();
    let quotaCalls = 0;
    let elevenLabsCalls = 0;

    t.mock.method(globalThis, 'fetch', async (url, init) => {
        const strUrl = String(url);
        if (strUrl.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        if (strUrl.endsWith('/rpc/get_user_access_state')) {
            return Response.json({ id: userId, subscription_tier: 'pro', diamonds: 10 });
        }
        if (strUrl.endsWith('/rpc/consume_tts_quota')) {
            quotaCalls++;
            const reqBody = JSON.parse(init.body);
            return Response.json({
                allowed: true,
                chars_used: reqBody.p_chars,
                limit: reqBody.p_limit,
                remaining: reqBody.p_limit - reqBody.p_chars,
                period_key: reqBody.p_period_key,
            });
        }
        if (strUrl.startsWith('https://api.elevenlabs.io/v1/text-to-speech/')) {
            elevenLabsCalls++;
            return Response.json({
                audio_base64: btoa('cached-mp3'),
                alignment: {
                    characters: ['猫'],
                    character_start_times_seconds: [0.0],
                    character_end_times_seconds: [0.3],
                },
            });
        }
        throw new Error(`Unexpected fetch: ${url}`);
    });

    const env = {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key',
        ELEVENLABS_API_KEY: 'el-key',
        TRANSCRIPT_STORAGE: {
            async get(key) {
                const raw = r2Store.get(key);
                return raw ? { async json() { return JSON.parse(raw); } } : null;
            },
            async put(key, value) {
                r2Store.set(key, value);
            },
        },
    };

    const body = { mode: 'reading', provider: 'elevenlabs', text: '猫', lang: 'ja' };
    const makeReq = () => new Request('https://voca.study/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
    });

    const first = await ttsHandler({ request: makeReq(), env, data: { parsedBody: body } });
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('X-Cache'), 'MISS');
    assert.equal(quotaCalls, 1);
    assert.equal(elevenLabsCalls, 1);
    assert.equal(r2Store.size, 1);

    const second = await ttsHandler({ request: makeReq(), env, data: { parsedBody: body } });
    assert.equal(second.status, 200);
    assert.equal(second.headers.get('X-Cache'), 'HIT');
    const secondData = await second.json();
    assert.equal(secondData.audioBase64, btoa('cached-mp3'));
    assert.equal(secondData.wordTimings.length, 1);
    assert.equal(quotaCalls, 1, 'R2 cache hit must not re-charge quota');
    assert.equal(elevenLabsCalls, 1, 'R2 cache hit must not re-call ElevenLabs');
});
