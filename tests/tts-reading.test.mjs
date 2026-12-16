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

test('POST /api/tts reading mode (elevenlabs) rejects anonymous with 401 and returns 402 on insufficient diamonds', async t => {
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

    // 2. Insufficient diamonds returns 402 with remaining balance
    const userId = '11111111-1111-4111-8111-111111111191';
    invalidateUserTokenCache(userId);
    const token = makeAuthToken(userId);

    t.mock.method(globalThis, 'fetch', async (url) => {
        const strUrl = String(url);
        if (strUrl.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        if (strUrl.endsWith('/rpc/get_user_access_state')) {
            return Response.json({ id: userId, subscription_tier: 'free', diamonds: 0 });
        }
        if (strUrl.includes('/challenges.cloudflare.com/turnstile/')) {
            return Response.json({ success: true });
        }
        if (strUrl.endsWith('/rpc/consume_transcription_credits')) {
            return Response.json({ success: false, diamonds: 0, reason: 'insufficient_diamonds' });
        }
        throw new Error(`Unexpected fetch: ${url}`);
    });

    const env = {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key',
        ELEVENLABS_API_KEY: 'el-key',
        TURNSTILE_SECRET_KEY: 'ts-secret',
    };

    // Missing turnstile token on uncached chapter unlock -> 403 CAPTCHA_FAILED
    const noCaptchaRes = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(anonBody),
        }),
        env,
        data: { parsedBody: anonBody },
    });
    assert.equal(noCaptchaRes.status, 403);
    assert.equal((await noCaptchaRes.json()).error, 'CAPTCHA_FAILED');

    const withCaptchaBody = { ...anonBody, turnstileToken: 'valid-ts-token' };
    const res = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(withCaptchaBody),
        }),
        env,
        data: { parsedBody: withCaptchaBody },
    });
    assert.equal(res.status, 402);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
    const data = await res.json();
    assert.equal(data.error, 'INSUFFICIENT_DIAMONDS');
    assert.equal(data.diamonds, 0);
    assert.equal(data.requiredDiamonds, 1);
});

test('POST /api/tts reading mode (elevenlabs) charges 1 diamond per chapter idempotently and refunds on upstream error', async t => {
    const userId = '11111111-1111-4111-8111-111111111192';
    invalidateUserTokenCache(userId);
    const token = makeAuthToken(userId);
    const chargedJobs = new Set();
    const refundCalls = [];
    let turnstileChecks = 0;
    let diamonds = 10;
    let failUpstream = false;

    t.mock.method(globalThis, 'fetch', async (url, init) => {
        const strUrl = String(url);
        if (strUrl.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        if (strUrl.endsWith('/rpc/get_user_access_state')) {
            return Response.json({ id: userId, subscription_tier: 'premium', diamonds });
        }
        if (strUrl.includes('/rest/v1/transcription_credit_operations?')) {
            const m = /job_id=eq\.([^&]+)/.exec(strUrl);
            const jid = m ? decodeURIComponent(m[1]) : '';
            return Response.json(chargedJobs.has(jid) ? [{ state: 'charged' }] : []);
        }
        if (strUrl.includes('/challenges.cloudflare.com/turnstile/')) {
            turnstileChecks++;
            return Response.json({ success: true });
        }
        if (strUrl.endsWith('/rpc/consume_transcription_credits')) {
            const reqBody = JSON.parse(init.body);
            if (chargedJobs.has(reqBody.p_job_id)) {
                return Response.json({ success: true, state: 'charged', diamonds });
            }
            chargedJobs.add(reqBody.p_job_id);
            diamonds -= reqBody.p_amount;
            return Response.json({ success: true, diamonds });
        }
        if (strUrl.endsWith('/rpc/refund_transcription_credits')) {
            const reqBody = JSON.parse(init.body);
            refundCalls.push(reqBody);
            diamonds += reqBody.p_amount;
            return Response.json({ success: true, state: 'refunded' });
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
        TURNSTILE_SECRET_KEY: 'ts-secret',
    };

    // 1. First chunk of chapter verifies Turnstile and charges 1 diamond
    const ch1Chunk1 = {
        mode: 'reading',
        provider: 'elevenlabs',
        text: '猫だ',
        lang: 'ja',
        chapterKey: 'book1:0',
        turnstileToken: 'valid-ts-token',
    };
    const res1 = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(ch1Chunk1),
        }),
        env,
        data: { parsedBody: ch1Chunk1 },
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.engine, 'elevenlabs');
    assert.equal(data1.wordTimings.length, 2);
    assert.equal(data1.diamonds, 9);
    assert.equal(data1.diamondCost, 1);

    // 2. Second chunk of the SAME chapterKey skips Turnstile and costs 0 extra diamonds
    const ch1Chunk2 = { mode: 'reading', provider: 'elevenlabs', text: '犬だ', lang: 'ja', chapterKey: 'book1:0' };
    const res2 = await ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(ch1Chunk2),
        }),
        env,
        data: { parsedBody: ch1Chunk2 },
    });
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.diamonds, 9);
    assert.equal(data2.diamondCost, 0);
    assert.equal(turnstileChecks, 1, 'Unlocked chapter chunks must skip Turnstile');
    assert.equal(refundCalls.length, 0);

    // 3. Upstream failure on a fresh chapter charge triggers atomic refund_transcription_credits
    failUpstream = true;
    const failBody = {
        mode: 'reading',
        provider: 'elevenlabs',
        text: '「助けて」',
        lang: 'ja',
        chapterKey: 'book1:1',
        turnstileToken: 'valid-ts-token-2',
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
    const failData = await failRes.json();
    assert.equal(failData.reason, 'missing_permissions');
    assert.equal(refundCalls.length, 1);
    assert.equal(refundCalls[0].p_user_id, userId);
    assert.equal(refundCalls[0].p_amount, 1);
    assert.equal(diamonds, 9);
});

test('POST /api/tts reading mode (elevenlabs) caches synthesized audio in R2 and serves repeat requests at 0 diamonds', async t => {
    const userId = '11111111-1111-4111-8111-111111111193';
    invalidateUserTokenCache(userId);
    const token = makeAuthToken(userId);
    const r2Store = new Map();
    let chargeCalls = 0;
    let elevenLabsCalls = 0;

    t.mock.method(globalThis, 'fetch', async (url) => {
        const strUrl = String(url);
        if (strUrl.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        if (strUrl.endsWith('/rpc/get_user_access_state')) {
            return Response.json({ id: userId, subscription_tier: 'pro', diamonds: 10 });
        }
        if (strUrl.includes('/rest/v1/transcription_credit_operations?')) {
            return Response.json([]);
        }
        if (strUrl.includes('/challenges.cloudflare.com/turnstile/')) {
            return Response.json({ success: true });
        }
        if (strUrl.endsWith('/rpc/consume_transcription_credits')) {
            chargeCalls++;
            return Response.json({ success: true, diamonds: 9 });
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
        TURNSTILE_SECRET_KEY: 'ts-secret',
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

    const body = { mode: 'reading', provider: 'elevenlabs', text: '猫', lang: 'ja', chapterKey: 'b:0', turnstileToken: 'valid-ts-token' };
    const cachedBody = { mode: 'reading', provider: 'elevenlabs', text: '猫', lang: 'ja', chapterKey: 'b:0' };
    const makeReq = (payload) => new Request('https://voca.study/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
    });

    const first = await ttsHandler({ request: makeReq(body), env, data: { parsedBody: body } });
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('X-Cache'), 'MISS');
    assert.equal(chargeCalls, 1);
    assert.equal(elevenLabsCalls, 1);

    // quoteOnly returns cached:true, diamondCost:0 without charging or Turnstile
    const quoteBody = { ...cachedBody, quoteOnly: true };
    const quoteRes = await ttsHandler({ request: makeReq(quoteBody), env, data: { parsedBody: quoteBody } });
    assert.equal(quoteRes.status, 200);
    assert.deepEqual(await quoteRes.json(), { cached: true, unlocked: true, diamondCost: 0 });

    const second = await ttsHandler({ request: makeReq(cachedBody), env, data: { parsedBody: cachedBody } });
    assert.equal(second.status, 200);
    assert.equal(second.headers.get('X-Cache'), 'HIT');
    const secondData = await second.json();
    assert.equal(secondData.audioBase64, btoa('cached-mp3'));
    assert.equal(secondData.diamondCost, 0);
    assert.equal(chargeCalls, 1, 'R2 cache hit must not charge diamonds');
    assert.equal(elevenLabsCalls, 1, 'R2 cache hit must not re-call ElevenLabs');
});
