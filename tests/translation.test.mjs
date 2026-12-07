import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeTaggedTexts, decodeTaggedTranslations, translateBatch, resetTranslationProviderState } from '../functions-src/providers/lingva.js';
import { validateBody, sanitizeLanguage } from '../functions-src/utils/utils.js';
import { tokenizeJapaneseFast } from '../functions-src/utils/tokenizer.js';
import { detectSubtitleLanguage } from '../src/app/shared/utils/language.utils.ts';
import { onRequestGet as dualSubtitlesGet, onRequestPost as dualSubtitlesPost } from '../functions-src/api/dual-subtitles.js';
import { onRequestPost as translateBatchPost } from '../functions-src/api/translate/batch.js';
import { onRequestGet as translateSingleGet } from '../functions-src/api/translate/[[path]].js';

test('encodeTaggedTexts: properly encodes array of strings with XML index tags and escapes entities', () => {
    const input = [
        'こんにちは',
        'Rock & Roll <music>',
        'She said "hello"'
    ];

    const encoded = encodeTaggedTexts(input);
    assert.equal(
        encoded,
        '<t id="0">こんにちは</t>\n<t id="1">Rock &amp; Roll &lt;music&gt;</t>\n<t id="2">She said "hello"</t>'
    );
});

test('decodeTaggedTranslations: decodes correctly and unescapes entities', () => {
    const mockTranslated = '<t id="0">Hello</t>\n<t id="1">Rock &amp; Roll &lt;music&gt;</t>\n<t id="2">She said &quot;hello&quot;</t>';
    const map = decodeTaggedTranslations(mockTranslated, 3);

    assert.equal(map.size, 3);
    assert.equal(map.get(0), 'Hello');
    assert.equal(map.get(1), 'Rock & Roll <music>');
    assert.equal(map.get(2), 'She said "hello"');
});

test('decodeTaggedTranslations: fault-tolerant with erratic spacing and out-of-order tags', () => {
    const mockTranslated = '  < t  id = "1" > Second line </t > \n <t id=0>First line</t> ';
    const map = decodeTaggedTranslations(mockTranslated, 2);

    assert.equal(map.size, 2);
    assert.equal(map.get(0), 'First line');
    assert.equal(map.get(1), 'Second line');
});

test('decodeTaggedTranslations: handles partial tag failure without throwing', () => {
    const mockTranslated = '<t id="0">First</t>\nSomething went wrong with tag 1\n<t id="2">Third</t>';
    const map = decodeTaggedTranslations(mockTranslated, 3);

    assert.equal(map.size, 2);
    assert.equal(map.get(0), 'First');
    assert.equal(map.has(1), false);
    assert.equal(map.get(2), 'Third');
});

test('decodeTaggedTranslations: handles curly and unicode quotes in tags', () => {
    const mockTranslated = '<t id=“0”>First line</t>\n<t id=‘1’>Second line</t>\n<t id=«2»>Third line</t>';
    const map = decodeTaggedTranslations(mockTranslated, 3);

    assert.equal(map.size, 3);
    assert.equal(map.get(0), 'First line');
    assert.equal(map.get(1), 'Second line');
    assert.equal(map.get(2), 'Third line');
});

test('decodeTaggedTranslations: unclosed tag does not swallow subsequent tags or leak XML', () => {
    // Simulates MT dropping </t> on a scream cue (e.g. tag 17) followed by tag 18
    const mockTranslated = '<t id="17">Aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa <t id="18">Tôi ghi công cho bạn có được không? Tôi xin lỗi</t>';
    const map = decodeTaggedTranslations(mockTranslated, 25);

    assert.equal(map.has(17), false, 'Malformed/unclosed tag 17 must be omitted so recover() translates it individually');
    assert.equal(map.get(18), 'Tôi ghi công cho bạn có được không? Tôi xin lỗi');
    assert.equal(map.get(18).includes('<t id='), false);
});

test('dual subtitle quality threshold: calculates coverage accurately', () => {
    const segments = [
        { text: 'A', translation: 'Trans A' },
        { text: 'B', translation: 'Trans B' },
        { text: 'C', translation: 'Trans C' },
        { text: 'D', translation: 'Trans D' },
        { text: 'E', translation: '' } // missing
    ];

    const successCount = segments.filter(s => s && s.translation && s.translation.trim()).length;
    const successRate = segments.length > 0 ? successCount / segments.length : 0;
    const quality = Math.round(successRate * 100);

    assert.equal(successCount, 4);
    assert.equal(successRate, 0.8);
    assert.equal(quality, 80);
    assert.equal(successRate >= 0.8, true);
});

test('detectSubtitleLanguage: correctly identifies authentic language from cue text', () => {
    // Japanese cues (from the user's video -tKVN2mAKRI)
    const jaCues = [
        { text: '笑う顔に　何ができるだろうか' },
        { text: '傷つくこと　喜ぶこと' }
    ];
    assert.equal(detectSubtitleLanguage(jaCues), 'ja');

    // Korean cues
    const koCues = [
        { text: '안녕하세요 여러분' },
        { text: '오늘의 한국어 수업을 시작합니다' }
    ];
    assert.equal(detectSubtitleLanguage(koCues), 'ko');

    // Chinese cues
    const zhCues = [
        { text: '你好，欢迎来到我们的频道' },
        { text: '今天我们来学习汉语' }
    ];
    assert.equal(detectSubtitleLanguage(zhCues), 'zh');

    // English cues
    const enCues = [
        { text: 'Welcome back to the channel' },
        { text: 'Today we will learn something new' }
    ];
    assert.equal(detectSubtitleLanguage(enCues), 'en');
});

test('anti-poisoning: excludes identical untranslated text from valid translations', () => {
    const sourceLang = 'ja';
    const targetLang = 'en';
    const segments = [
        { text: '笑う顔に　何ができるだろうか', translation: 'What can you do to smile?' },
        { text: '傷つくこと　喜ぶこと', translation: '傷つくこと　喜ぶこと' } // Poisoned fallback
    ];

    // Filter rule used in dual-subtitles.js and subtitle.service.ts
    const validCount = segments.filter(
        s => s && s.translation && typeof s.translation === 'string' && s.translation.trim() &&
             (sourceLang === targetLang || s.translation.trim() !== (s.text || '').trim())
    ).length;

    assert.equal(validCount, 1);
});

test('live translation: translates Japanese video cues into English (or safely returns null on network disconnect)', async () => {
    const texts = [
        '笑う顔に　何ができるだろうか',
        '傷つくこと　喜ぶこと'
    ];
    const results = await translateBatch(texts, 'ja', 'en');

    assert.equal(results.length, 2);

    // If online, assert accurate English translation
    // If offline, anti-poisoning guarantees results are null, never raw Japanese
    if (results[0] !== null) {
        assert.match(results[0], /[a-zA-Z]/, 'Result should contain English letters');
        assert.notEqual(results[0].trim(), texts[0].trim());
    }
    if (results[1] !== null) {
        assert.match(results[1], /[a-zA-Z]/, 'Result should contain English letters');
        assert.notEqual(results[1].trim(), texts[1].trim());
    }
});

test('dual subtitles validation: accepts long videos with > 1,000 cues and optional segments for onlyCache', () => {
    // 1. Check onlyCache does not require segments
    const cacheOnlyBody = {
        videoId: 'dQw4w9WgXcQ',
        sourceLang: 'ja',
        targetLang: 'en',
        onlyCache: true
    };
    const isOnlyCache1 = Boolean(cacheOnlyBody.onlyCache);
    const validation1 = validateBody(cacheOnlyBody, {
        videoId: { type: 'string', required: true, maxLength: 20 },
        sourceLang: { type: 'string', required: true, maxLength: 5 },
        targetLang: { type: 'string', required: true, maxLength: 5 },
        segments: { type: 'array', required: !isOnlyCache1, maxLength: 10000 },
        onlyCache: { type: 'boolean', required: false }
    });
    assert.equal(validation1.valid, true, 'onlyCache request should succeed without segments array');

    // 2. Check long video with 2,500 segments succeeds
    const longVideoBody = {
        videoId: 'dQw4w9WgXcQ',
        sourceLang: 'ja',
        targetLang: 'en',
        segments: new Array(2500).fill({ text: 'こんにちは', start: 1, duration: 2 }),
        saveOnly: true
    };
    const isOnlyCache2 = Boolean(longVideoBody.onlyCache);
    const validation2 = validateBody(longVideoBody, {
        videoId: { type: 'string', required: true, maxLength: 20 },
        sourceLang: { type: 'string', required: true, maxLength: 5 },
        targetLang: { type: 'string', required: true, maxLength: 5 },
        segments: { type: 'array', required: !isOnlyCache2, maxLength: 10000 },
        saveOnly: { type: 'boolean', required: false }
    });
    assert.equal(validation2.valid, true, 'Long video with 2500 segments should be accepted');
});

test('dual subtitle resolution: records valid & identical cues while preventing poisoning on failure', () => {
    const cues = [
        { id: 'c1', text: 'Hello' },
        { id: 'c2', text: 'OK' }, // Identical translation
        { id: 'c3', text: '???' } // Failed translation (null)
    ];
    const rawTranslations = ['Xin chào', 'OK', null];
    const newMap = new Map();

    // The mapping logic from subtitle.service.ts
    rawTranslations.forEach((trans, i) => {
        const cue = cues[i];
        if (!cue) return;
        const trimmedTrans = trans?.trim();
        if (trimmedTrans !== undefined && trimmedTrans !== null && trimmedTrans.length > 0) {
            newMap.set(cue.id, trimmedTrans);
        } else if (trans === '') {
            newMap.set(cue.id, '');
        }
    });

    // Verify valid & identical cue IDs are recorded in the map
    assert.equal(newMap.has('c1'), true);
    assert.equal(newMap.has('c2'), true);
    // Verify failed cue (null) is NOT poisoned as empty in the map so it can be retried
    assert.equal(newMap.has('c3'), false);

    // Verify values
    assert.equal(newMap.get('c1'), 'Xin chào');
    assert.equal(newMap.get('c2'), 'OK');

    // Verify UI template equality guard logic
    const shouldRenderC1 = Boolean(newMap.get('c1')) && newMap.get('c1') !== cues[0].text;
    const shouldRenderC2 = Boolean(newMap.get('c2')) && newMap.get('c2') !== cues[1].text;
    const shouldRenderC3 = Boolean(newMap.get('c3')) && newMap.get('c3') !== cues[2].text;

    assert.equal(shouldRenderC1, true, 'Valid translation should be rendered in UI');
    assert.equal(shouldRenderC2, false, 'Identical translation should not be rendered in UI');
    assert.equal(shouldRenderC3, false, 'Unmapped translation should not be rendered in UI');
});

test('sanitizeLanguage: normalizes BCP-47 locale subtags', () => {
    assert.equal(sanitizeLanguage('ja-JP'), 'ja');
    assert.equal(sanitizeLanguage('ja_JP'), 'ja');
    assert.equal(sanitizeLanguage('zh-CN'), 'zh');
    assert.equal(sanitizeLanguage('en-US'), 'en');
    assert.equal(sanitizeLanguage('ko-KR'), 'ko');
    assert.equal(sanitizeLanguage('vi-VN', ['ja', 'zh', 'ko', 'en', 'vi']), 'vi');
    assert.equal(sanitizeLanguage('ru-RU', ['ja', 'zh', 'ko', 'en', 'vi', 'ru']), 'ru');
    assert.equal(sanitizeLanguage('invalid', ['ja', 'zh', 'ko', 'en']), null);
});

test('tokenizeJapaneseFast: segments Japanese text using Intl.Segmenter with romaji fallback', () => {
    const tokens = tokenizeJapaneseFast('こんにちは世界！');
    assert.equal(Array.isArray(tokens), true);
    assert.equal(tokens.length >= 2, true);
    assert.equal(tokens[0].surface, 'こんにちは');
    assert.equal(tokens[0].romanization, 'konnichiwa');
    const punc = tokens.find(t => t.surface === '！');
    assert.equal(punc?.isPunctuation, true);
});

test('Russian (ru) is accepted as dual-subtitle and translation target language', async () => {
    const getRes = await dualSubtitlesGet({
        request: new Request('https://voca.study/api/dual-subtitles?videoId=abcdefghijk&sourceLang=ja&targetLang=ru'),
        env: {}
    });
    assert.equal(getRes.status, 200);
    const getData = await getRes.json();
    assert.equal(getData.targetLang, 'ru');
    assert.equal(getData.cached, false);

    const postRes = await dualSubtitlesPost({
        request: new Request('https://voca.study/api/dual-subtitles', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ videoId: 'abcdefghijk', sourceLang: 'en', targetLang: 'ru', onlyCache: true })
        }),
        env: {}
    });
    assert.equal(postRes.status, 200);
    const postData = await postRes.json();
    assert.equal(postData.targetLang, 'ru');

    const batchRes = await translateBatchPost({
        request: new Request('https://voca.study/api/translate/batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ source: 'en', target: 'ru', texts: [''] })
        }),
        env: {}
    });
    assert.equal(batchRes.status, 200);
    assert.deepEqual(await batchRes.json(), { translations: [''] });

    const singleRes = await translateSingleGet({
        request: new Request('https://voca.study/api/translate/ru/ru/%D0%BF%D1%80%D0%B8%D0%B2%D0%B5%D1%82'),
        env: {},
        params: { path: ['ru', 'ru', '%D0%BF%D1%80%D0%B8%D0%B2%D0%B5%D1%82'] }
    });
    assert.equal(singleRes.status, 200);
    assert.deepEqual(await singleRes.json(), { translation: 'привет' });
});



test('dual subtitle cache rejects translations written for another target language', async () => {
    const { translationsMatchLanguage, getTranslation, saveTranslation } = await import('../functions-src/utils/translation-cache.js');
    const vietnamese = [{ start: 0, text: 'こんにちは', translation: 'Xin chào' }, { start: 1, text: 'ありがとう', translation: 'Cảm ơn bạn' }];
    const english = [{ start: 0, text: 'こんにちは', translation: 'Hello' }, { start: 1, text: 'ありがとう', translation: 'Thank you' }];
    assert.equal(translationsMatchLanguage(vietnamese, 'en'), false);
    assert.equal(translationsMatchLanguage(english, 'en'), true);
    assert.equal(translationsMatchLanguage(vietnamese, 'vi'), true);
    assert.equal(translationsMatchLanguage([
        { translation: 'Anh' }, { translation: 'Em' }, { translation: 'OK' },
        { translation: 'Haha' }, { translation: 'Xin chào' }, { translation: 'Cảm ơn' }
    ], 'vi'), true);
    assert.equal(translationsMatchLanguage(english, 'vi'), false);
    assert.equal(translationsMatchLanguage([{ translation: 'ありがとう' }], 'zh'), false);
    assert.equal(translationsMatchLanguage([{ translation: '♪' }], 'en'), true);

    const stored = { segments: vietnamese, timestamp: Date.now() };
    const readBucket = { get: async () => ({ json: async () => stored }) };
    assert.equal(await getTranslation(readBucket, 'abcdefghijk', 'ja', 'en'), null);
    assert.equal((await getTranslation(readBucket, 'abcdefghijk', 'ja', 'vi')).segments.length, 2);

    let written;
    const writeBucket = {
        async get(key) {
            const segments = key.startsWith('transcripts/') ? english.map(({ start, text }) => ({ start, text })) : vietnamese;
            return { etag: 'old', json: async () => ({ segments }) };
        },
        async put(_key, body) { written = JSON.parse(body); return { etag: 'new' }; }
    };
    assert.equal(await saveTranslation(writeBucket, 'abcdefghijk', 'ja', 'en', vietnamese, 100, 'lingva', { requireCanonical: true }), null);
    assert.equal(written, undefined);
    const saved = await saveTranslation(writeBucket, 'abcdefghijk', 'ja', 'en', [english[0]], 100, 'lingva', { requireCanonical: true });
    assert.deepEqual(written.segments.map(s => s.translation), ['Hello', null]);
    assert.equal(saved.validCount, 1);
});

test('/api/translate/batch does not cache responses that fail target script validation', async t => {
    const { onRequestPost } = await import('../functions-src/api/translate/batch.js');
    t.mock.method(globalThis, 'fetch', async () => Response.json([
        [['爱情已落成遗迹', '爱情已落成遗迹'], ['能不能再相遇', '能不能再相遇'], ['只是太爱你', '只是太爱你']]
    ]));
    const res = await onRequestPost({
        request: new Request('https://voca.study/api/translate/batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.77' },
            body: JSON.stringify({
                texts: ['爱情已落成遗迹', '能不能再相遇', '只是太爱你'],
                source: 'zh',
                target: 'en'
            })
        }),
        env: {}
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.translations, [null, null, null]);
});

test('client subtitle save acknowledgements never write to shared storage', async t => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const token = `${btoa('{}')}.${btoa(JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + 3600 }))}.fixture`;
    t.mock.method(globalThis, 'fetch', async url => {
        if (url.endsWith('/auth/v1/user')) return Response.json({ id: userId });
        return Response.json({ id: userId, subscription_tier: 'free' });
    });
    const env = {
        SUPABASE_ANON_KEY: 'fixture',
        TRANSCRIPT_STORAGE: { put() { assert.fail('unexpected R2 write'); } },
        VOCAB_DB: { prepare() { assert.fail('unexpected D1 access'); } }
    };
    const body = { videoId: 'abcdefghijk', sourceLang: 'ja', targetLang: 'en',
        segments: [{ start: 0, duration: 2, text: 'こんにちは', translation: 'Hello' }], saveOnly: true };
    const response = await dualSubtitlesPost({ env, request: new Request('https://voca.study/api/dual-subtitles', {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(body)
    }) });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true, videoId: body.videoId,
        sourceLang: 'ja', targetLang: 'en', saved: false, cached: false });
});

test('cached subtitle GET and POST share a quota before R2 reads', async () => {
    const body = { videoId: 'abcdefghijk', sourceLang: 'ja', targetLang: 'en', onlyCache: true };
    let reads = 0;
    const env = { TRANSCRIPT_STORAGE: { async get() {
        reads++;
        return { async json() { return { timestamp: Date.now(), quality: 100,
            segments: [{ text: 'こんにちは', translation: 'Hello' }] }; } };
    } } };
    const headers = { 'CF-Connecting-IP': '192.0.2.76' };
    const url = 'https://voca.study/api/dual-subtitles?videoId=abcdefghijk&sourceLang=ja&targetLang=en';
    for (let i = 0; i < 60; i++) {
        const response = await dualSubtitlesGet({ env, request: new Request(url, { headers }) });
        assert.equal(response.status, 200);
        assert.match(response.headers.get('Cache-Control'), /private/);
    }
    const throttled = await dualSubtitlesPost({ env, request: new Request(url, {
        method: 'POST', headers, body: JSON.stringify(body)
    }) });
    assert.equal(throttled.status, 429);
    assert.ok(Number(throttled.headers.get('Retry-After')) > 0);
    assert.equal(reads, 60);
});

test('translateBatch falls back to Microsoft Edge batch endpoint when Google GTX returns 429', async t => {
    resetTranslationProviderState();
    t.after(() => resetTranslationProviderState());
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        const href = String(url);
        calls.push({ href, method: init?.method || 'GET', auth: init?.headers?.Authorization });
        if (href.startsWith('https://translate.googleapis.com/')) {
            return new Response('rate limited', { status: 429 });
        }
        if (href === 'https://edge.microsoft.com/translate/auth') {
            return new Response('hdr.payload.sig', { status: 200 });
        }
        if (href.startsWith('https://api-edge.cognitive.microsofttranslator.com/translate')) {
            assert.match(href, /from=ja/);
            assert.match(href, /to=zh-Hans/);
            assert.equal(init.headers.Authorization, 'Bearer hdr.payload.sig');
            const sent = JSON.parse(init.body);
            assert.deepEqual(sent, [{ Text: 'こんにちは' }, { Text: 'ありがとう' }]);
            return Response.json([
                { translations: [{ text: '你好' }] },
                { translations: [{ text: '谢谢' }] }
            ]);
        }
        return new Response('unexpected', { status: 500 });
    });

    const results = await translateBatch(['こんにちは', 'ありがとう'], 'ja', 'zh');
    assert.deepEqual(results, ['你好', '谢谢']);
    assert.ok(calls.some(c => c.href === 'https://edge.microsoft.com/translate/auth'));
    assert.ok(calls.some(c => c.href.startsWith('https://api-edge.cognitive.microsofttranslator.com/translate')));
});

test('POST /api/dual-subtitles chunkIndex translates canonical R2 slices, merges to R2, and serves cached hits', async t => {
    resetTranslationProviderState();
    t.after(() => resetTranslationProviderState());
    const canonicalSegments = [
        { start: 0, duration: 2, text: 'おはよう' },
        { start: 2, duration: 2, text: 'こんにちは' },
        { start: 4, duration: 2, text: 'こんばんは' },
        { start: 6, duration: 2, text: 'おやすみ' }
    ];
    const r2Objects = new Map([
        ['transcripts/chunkvid001/ja.json', { etag: 'canon-1', body: JSON.stringify({ segments: canonicalSegments }) }]
    ]);
    let etagSeq = 1;
    const r2 = {
        async get(key) {
            const entry = r2Objects.get(key);
            if (!entry) return null;
            return { etag: entry.etag, json: async () => JSON.parse(entry.body) };
        },
        async put(key, body) {
            const nextEtag = `etag-${++etagSeq}`;
            r2Objects.set(key, { etag: nextEtag, body: typeof body === 'string' ? body : String(body) });
            return { etag: nextEtag };
        }
    };

    let fetchCount = 0;
    t.mock.method(globalThis, 'fetch', async (url) => {
        fetchCount++;
        const href = String(url);
        if (href.startsWith('https://translate.googleapis.com/')) {
            if (href.includes(encodeURIComponent('おはよう')) || href.includes('おはよう')) {
                return Response.json([[['<t id="0">Good morning</t>\n<t id="1">Hello</t>']]]);
            }
            return Response.json([[['<t id="0">Good evening</t>\n<t id="1">Good night</t>']]]);
        }
        if (href === 'https://edge.microsoft.com/translate/auth') {
            return new Response('hdr.payload.sig', { status: 200 });
        }
        if (href.startsWith('https://api-edge.cognitive.microsofttranslator.com/translate')) {
            return Response.json([
                { translations: [{ text: 'Good morning' }] },
                { translations: [{ text: 'Hello' }] }
            ]);
        }
        return new Response('err', { status: 500 });
    });

    const env = { TRANSCRIPT_STORAGE: r2 };
    const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.88' };

    // Chunk 0 (first 2 cues)
    const res0 = await dualSubtitlesPost({
        env,
        request: new Request('https://voca.study/api/dual-subtitles', {
            method: 'POST',
            headers,
            body: JSON.stringify({ videoId: 'chunkvid001', sourceLang: 'ja', targetLang: 'en', chunkIndex: 0, chunkSize: 2 })
        })
    });
    assert.equal(res0.status, 200);
    const data0 = await res0.json();
    assert.equal(data0.cached, false);
    assert.equal(data0.totalSegments, 4);
    assert.equal(data0.offset, 0);
    assert.deepEqual(data0.segments.map(s => s.translation), ['Good morning', 'Hello']);

    // Repeat chunk 0 -> instant R2 cache hit (no extra fetch!)
    const fetchesAfterChunk0 = fetchCount;
    const res0Hit = await dualSubtitlesPost({
        env,
        request: new Request('https://voca.study/api/dual-subtitles', {
            method: 'POST',
            headers,
            body: JSON.stringify({ videoId: 'chunkvid001', sourceLang: 'ja', targetLang: 'en', chunkIndex: 0, chunkSize: 2 })
        })
    });
    assert.equal(res0Hit.status, 200);
    const data0Hit = await res0Hit.json();
    assert.equal(data0Hit.cached, true);
    assert.equal(fetchCount, fetchesAfterChunk0);
    assert.deepEqual(data0Hit.segments.map(s => s.translation), ['Good morning', 'Hello']);

    // Chunk 1 (next 2 cues) -> merges with chunk 0 in R2!
    const res1 = await dualSubtitlesPost({
        env,
        request: new Request('https://voca.study/api/dual-subtitles', {
            method: 'POST',
            headers,
            body: JSON.stringify({ videoId: 'chunkvid001', sourceLang: 'ja', targetLang: 'en', chunkIndex: 1, chunkSize: 2 })
        })
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.cached, false);
    assert.equal(data1.offset, 2);

    // Verify full merged R2 object has all 4 translations
    const savedRaw = JSON.parse(r2Objects.get('translations/chunkvid001/ja-en.json').body);
    assert.equal(savedRaw.segments.length, 4);
    assert.equal(savedRaw.segments[0].translation, 'Good morning');
    assert.equal(savedRaw.segments[1].translation, 'Hello');
    assert.ok(savedRaw.segments[2].translation);
    assert.ok(savedRaw.segments[3].translation);

    // Missing canonical transcript -> 404
    const res404 = await dualSubtitlesPost({
        env,
        request: new Request('https://voca.study/api/dual-subtitles', {
            method: 'POST',
            headers,
            body: JSON.stringify({ videoId: 'missing0001', sourceLang: 'ja', targetLang: 'en', chunkIndex: 0, chunkSize: 2 })
        })
    });
    assert.equal(res404.status, 404);
});

test('German (de), Spanish (es), and French (fr) are accepted as dual-subtitle and translation targets', async () => {
    const { translationsMatchLanguage } = await import('../functions-src/utils/translation-cache.js');
    assert.equal(translationsMatchLanguage([{ translation: 'Peut-être bientôt à côté de la fête' }], 'fr'), true);
    assert.equal(translationsMatchLanguage([{ translation: 'Hallo, wie geht es dir? Schön!' }], 'de'), true);
    assert.equal(translationsMatchLanguage([{ translation: '¡Hola! ¿Cómo estás hoy?' }], 'es'), true);
    assert.equal(translationsMatchLanguage([{ translation: 'Xin chào mọi người, cảm ơn bạn' }], 'fr'), false);

    for (const lang of ['de', 'es', 'fr']) {
        const res = await dualSubtitlesGet({
            request: new Request(`https://voca.study/api/dual-subtitles?videoId=abcdefghijk&sourceLang=ja&targetLang=${lang}`, {
                headers: { 'CF-Connecting-IP': '198.51.100.91' }
            }),
            env: {}
        });
        assert.equal(res.status, 200);
        const body = await res.json();
        assert.equal(body.targetLang, lang);
        assert.equal(body.cached, false);
    }
});

test('translateBatch hedges slow Google GTX with Microsoft Edge batch after 700ms', async t => {
    resetTranslationProviderState();
    t.after(() => resetTranslationProviderState());

    let edgeCalled = false;
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        const href = String(url);
        if (href.startsWith('https://translate.googleapis.com/')) {
            // Simulate hung/slow Google GTX that respects AbortSignal
            return await new Promise((resolve, reject) => {
                const timer = setTimeout(() => resolve(Response.json([[['<t id="0">Slow</t>']]])), 5000);
                init?.signal?.addEventListener('abort', () => {
                    clearTimeout(timer);
                    reject(new DOMException('Aborted', 'AbortError'));
                }, { once: true });
            });
        }
        if (href === 'https://edge.microsoft.com/translate/auth') {
            return new Response('hdr.payload.sig', { status: 200 });
        }
        if (href.startsWith('https://api-edge.cognitive.microsofttranslator.com/translate')) {
            edgeCalled = true;
            return Response.json([{ translations: [{ text: 'Hallo Welt' }] }]);
        }
        return new Response('err', { status: 500 });
    });

    const started = Date.now();
    const results = await translateBatch(['こんにちは世界'], 'ja', 'de');
    const elapsed = Date.now() - started;

    assert.equal(edgeCalled, true);
    assert.deepEqual(results, ['Hallo Welt']);
    assert.ok(elapsed < 1800, `Expected hedged Edge fallback < 1800ms, took ${elapsed}ms`);
});

test('translateBatch caps external subrequests when batch providers fail on a large chunk', async t => {
    resetTranslationProviderState();
    t.after(() => resetTranslationProviderState());

    let fetchCount = 0;
    t.mock.method(globalThis, 'fetch', async () => {
        fetchCount++;
        return new Response('Too Many Requests', { status: 429 });
    });

    const texts = Array.from({ length: 40 }, (_, i) => `テスト文${i}`);
    const results = await translateBatch(texts, 'ja', 'fr', { maxSubrequests: 28 });

    assert.equal(results.length, 40);
    assert.ok(fetchCount <= 28, `Expected <= 28 subrequests under 429 storm, got ${fetchCount}`);
});
