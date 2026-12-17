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
        if (strUrl.includes('/rest/v1/reading_ai_chapter_unlocks?')) {
            return Response.json([]);
        }
        if (strUrl.includes('/challenges.cloudflare.com/turnstile/')) {
            return Response.json({ success: true });
        }
        if (strUrl.endsWith('/rpc/authorize_reading_ai_chunk')) {
            return Response.json({ allowed: false, reason: 'INSUFFICIENT_DIAMONDS', diamonds: 0, required_diamonds: 1 });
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

test('POST /api/tts reading mode (elevenlabs) enforces tiered pricing, bounded char cap, price check, and atomic release on error', async t => {
    const userId = '11111111-1111-4111-8111-111111111192';
    invalidateUserTokenCache(userId);
    const token = makeAuthToken(userId);
    const unlocks = new Map();
    const releaseCalls = [];
    let turnstileChecks = 0;
    let diamonds = 10;
    let failUpstream = false;

    t.mock.method(globalThis, 'fetch', async (url, init) => {
        const strUrl = String(url);
        if (strUrl.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        if (strUrl.endsWith('/rpc/get_user_access_state')) {
            return Response.json({ id: userId, subscription_tier: 'premium', diamonds });
        }
        if (strUrl.includes('/rest/v1/reading_ai_chapter_unlocks?')) {
            const m = /chapter_hash=eq\.([^&]+)/.exec(strUrl);
            const hash = m ? decodeURIComponent(m[1]) : '';
            const row = unlocks.get(hash);
            return Response.json(row ? [row] : []);
        }
        if (strUrl.includes('/challenges.cloudflare.com/turnstile/')) {
            turnstileChecks++;
            return Response.json({ success: true });
        }
        if (strUrl.endsWith('/rpc/authorize_reading_ai_chunk')) {
            const reqBody = JSON.parse(init.body);
            const existing = unlocks.get(reqBody.p_chapter_hash);
            if (existing) {
                if (existing.chars_synthesized + reqBody.p_chunk_chars > existing.char_limit) {
                    return Response.json({
                        allowed: false,
                        reason: 'CHAPTER_CHAR_LIMIT_EXCEEDED',
                        char_limit: existing.char_limit,
                        remaining_chars: existing.char_limit - existing.chars_synthesized,
                    });
                }
                existing.chars_synthesized += reqBody.p_chunk_chars;
                return Response.json({
                    allowed: true,
                    fresh_charge: false,
                    charge_job_id: existing.charge_job_id,
                    diamond_cost: 0,
                    diamonds,
                    char_limit: existing.char_limit,
                    remaining_chars: existing.char_limit - existing.chars_synthesized,
                });
            }
            diamonds -= reqBody.p_diamond_cost;
            const created = {
                charge_job_id: `tts:${reqBody.p_chapter_hash}`,
                diamond_cost: reqBody.p_diamond_cost,
                char_limit: reqBody.p_char_limit,
                chars_synthesized: reqBody.p_chunk_chars,
            };
            unlocks.set(reqBody.p_chapter_hash, created);
            return Response.json({
                allowed: true,
                fresh_charge: true,
                charge_job_id: created.charge_job_id,
                diamond_cost: created.diamond_cost,
                diamonds,
                char_limit: created.char_limit,
                remaining_chars: created.char_limit - created.chars_synthesized,
            });
        }
        if (strUrl.endsWith('/rpc/release_reading_ai_chunk')) {
            const reqBody = JSON.parse(init.body);
            releaseCalls.push(reqBody);
            const existing = unlocks.get(reqBody.p_chapter_hash);
            if (existing && reqBody.p_refund_unlock) {
                diamonds += existing.diamond_cost;
                unlocks.delete(reqBody.p_chapter_hash);
            }
            return Response.json({ released: true, refunded: Boolean(reqBody.p_refund_unlock) });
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

    const post = (payload) => ttsHandler({
        request: new Request('https://voca.study/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(payload),
        }),
        env,
        data: { parsedBody: payload },
    });

    // 0. Quote scales by chapterChars (15,000 chars -> 2 diamonds) and rejects > 48,000 chars
    const q2 = await (await post({ mode: 'reading', provider: 'elevenlabs', quoteOnly: true, text: '猫だ', lang: 'ja', chapterKey: 'book1:long', chapterChars: 15000 })).json();
    assert.equal(q2.diamondCost, 2);
    assert.equal(q2.canGenerate, true);
    assert.equal(q2.charLimit, 24000);

    const qTooLong = await (await post({ mode: 'reading', provider: 'elevenlabs', quoteOnly: true, text: '猫だ', lang: 'ja', chapterKey: 'book1:huge', chapterChars: 60000 })).json();
    assert.equal(qTooLong.canGenerate, false);
    assert.equal(qTooLong.reason, 'CHAPTER_TOO_LONG');

    // Mismatched expectedDiamondCost rejected with 409 before charging
    const priceMismatchRes = await post({
        mode: 'reading', provider: 'elevenlabs', text: '猫だ', lang: 'ja',
        chapterKey: 'book1:long', chapterChars: 15000, expectedDiamondCost: 1, turnstileToken: 'valid-ts-token',
    });
    assert.equal(priceMismatchRes.status, 409);
    assert.equal((await priceMismatchRes.json()).error, 'DIAMOND_PRICE_CHANGED');

    // 1. First chunk of chapter verifies Turnstile and charges 1 diamond
    const res1 = await post({
        mode: 'reading', provider: 'elevenlabs', text: '猫だ', lang: 'ja',
        chapterKey: 'book1:0', chapterChars: 4000, expectedDiamondCost: 1, turnstileToken: 'valid-ts-token',
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.engine, 'elevenlabs');
    assert.equal(data1.wordTimings.length, 2);
    assert.equal(data1.diamonds, 9);
    assert.equal(data1.diamondCost, 1);

    // 2. Second chunk of the SAME chapterKey skips Turnstile and costs 0 extra diamonds
    const res2 = await post({ mode: 'reading', provider: 'elevenlabs', text: '犬だ', lang: 'ja', chapterKey: 'book1:0', chapterChars: 4000 });
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.diamonds, 9);
    assert.equal(data2.diamondCost, 0);
    assert.equal(turnstileChecks, 1, 'Unlocked chapter chunks must skip Turnstile');
    assert.equal(releaseCalls.length, 0);

    // 3. Upstream failure on a fresh chapter charge triggers atomic release + diamond refund
    failUpstream = true;
    const failRes = await post({
        mode: 'reading', provider: 'elevenlabs', text: '「助けて」', lang: 'ja',
        chapterKey: 'book1:1', chapterChars: 3000, expectedDiamondCost: 1, turnstileToken: 'valid-ts-token-2',
    });
    assert.equal(failRes.status, 503);
    const failData = await failRes.json();
    assert.equal(failData.reason, 'missing_permissions');
    assert.equal(releaseCalls.length, 1);
    assert.equal(releaseCalls[0].p_user_id, userId);
    assert.equal(releaseCalls[0].p_refund_unlock, true);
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
        if (strUrl.includes('/rest/v1/reading_ai_chapter_unlocks?')) {
            return Response.json([]);
        }
        if (strUrl.includes('/challenges.cloudflare.com/turnstile/')) {
            return Response.json({ success: true });
        }
        if (strUrl.endsWith('/rpc/authorize_reading_ai_chunk')) {
            chargeCalls++;
            return Response.json({ allowed: true, fresh_charge: true, charge_job_id: 'tts:1', diamond_cost: 1, diamonds: 9, char_limit: 12000, remaining_chars: 11999 });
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

    // quoteOnly returns cached:true, diamondCost:0 for single-chunk cached chapter without charging or Turnstile
    const quoteBody = { ...cachedBody, quoteOnly: true };
    const quoteRes = await ttsHandler({ request: makeReq(quoteBody), env, data: { parsedBody: quoteBody } });
    assert.equal(quoteRes.status, 200);
    const quoteJson = await quoteRes.json();
    assert.equal(quoteJson.cached, true);
    assert.equal(quoteJson.unlocked, true);
    assert.equal(quoteJson.diamondCost, 0);
    assert.equal(quoteJson.canGenerate, true);

    const second = await ttsHandler({ request: makeReq(cachedBody), env, data: { parsedBody: cachedBody } });
    assert.equal(second.status, 200);
    assert.equal(second.headers.get('X-Cache'), 'HIT');
    const secondData = await second.json();
    assert.equal(secondData.audioBase64, btoa('cached-mp3'));
    assert.equal(secondData.diamondCost, 0);
    assert.equal(chargeCalls, 1, 'R2 cache hit must not charge diamonds');
    assert.equal(elevenLabsCalls, 1, 'R2 cache hit must not re-call ElevenLabs');

    // Logical slot ('female') resolves to the same voice ID and hits the same R2 cache entry
    const slotBody = { ...cachedBody, voice: 'female' };
    const slotHit = await ttsHandler({ request: makeReq(slotBody), env, data: { parsedBody: slotBody } });
    assert.equal(slotHit.status, 200);
    assert.equal(slotHit.headers.get('X-Cache'), 'HIT');
    assert.equal(slotHit.headers.get('X-TTS-Voice'), 'EXAVITQu4vr4xnSDxMaL');

    // Logical slot ('male') resolves to Liam's voice ID
    const maleQuote = { ...cachedBody, voice: 'male', quoteOnly: true };
    const maleRes = await ttsHandler({ request: makeReq(maleQuote), env, data: { parsedBody: maleQuote } });
    assert.equal(maleRes.status, 200);
    assert.equal((await maleRes.json()).cached, false);

    // Invalid slot rejected with 400
    const badVoice = { ...cachedBody, voice: 'robot', quoteOnly: true };
    const badRes = await ttsHandler({ request: makeReq(badVoice), env, data: { parsedBody: badVoice } });
    assert.equal(badRes.status, 400);
});

test('ElevenLabs reading quoteOnly is rate-limited per user', async (t) => {
    const userId = '11111111-1111-4111-8111-111111111194';
    invalidateUserTokenCache(userId);
    const token = makeAuthToken(userId);
    t.mock.method(globalThis, 'fetch', async (url) => {
        const strUrl = String(url);
        if (strUrl.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        if (strUrl.endsWith('/rpc/get_user_access_state')) {
            return Response.json({ id: userId, subscription_tier: 'free', diamonds: 10 });
        }
        if (strUrl.includes('/rest/v1/reading_ai_chapter_unlocks?')) {
            return Response.json([]);
        }
        throw new Error(`Unexpected fetch: ${url}`);
    });
    const env = {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key',
        ELEVENLABS_API_KEY: 'el-test-key',
    };
    const payload = {
        mode: 'reading',
        provider: 'elevenlabs',
        quoteOnly: true,
        voice: 'female',
        text: 'テスト',
        lang: 'ja',
        chapterKey: 'rate:1',
        chapterChars: 1000,
    };
    const makeReq = () => new Request('https://voca.study/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
    });

    let status = 200;
    for (let i = 0; i < 61; i++) {
        const res = await ttsHandler({ request: makeReq(), env, data: { parsedBody: payload } });
        status = res.status;
    }
    assert.equal(status, 429, '61st free-tier quoteOnly request within window must be rate-limited');
});
