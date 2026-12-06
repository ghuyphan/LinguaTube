import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';

import {
    encodeR2PayloadV2,
    decodeR2Payload,
    getTranscriptFromR2,
    saveTranscriptToR2,
    putTranscriptObject
} from '../functions-src/data/transcript-r2.js';
import { getTranslation, saveTranslation } from '../functions-src/utils/translation-cache.js';
import { enrichPublishedTranscript } from '../functions-src/services/transcript-enrichment.js';

function createMockR2Bucket() {
    const store = new Map();
    let seq = 0;

    function toUint8Array(value) {
        if (typeof value === 'string') return Buffer.from(value, 'utf8');
        if (value instanceof ArrayBuffer) return new Uint8Array(value);
        if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
        throw new Error('Unsupported mock R2 value type');
    }

    function makeObject(entry) {
        return {
            key: entry.key,
            etag: entry.etag,
            httpMetadata: entry.httpMetadata,
            customMetadata: entry.customMetadata,
            get body() {
                return new Blob([entry.bytes]).stream();
            },
            async json() {
                return JSON.parse(Buffer.from(entry.bytes).toString('utf8'));
            }
        };
    }

    return {
        store,
        async head(key) {
            const entry = store.get(key);
            if (!entry) return null;
            return {
                key: entry.key,
                etag: entry.etag,
                httpMetadata: entry.httpMetadata,
                customMetadata: entry.customMetadata
            };
        },
        async get(key) {
            const entry = store.get(key);
            return entry ? makeObject(entry) : null;
        },
        async put(key, value, options = {}) {
            const existing = store.get(key);
            const onlyIf = options.onlyIf;
            if (onlyIf instanceof Headers) {
                if (onlyIf.get('If-None-Match') === '*' && existing) return null;
            } else if (onlyIf && typeof onlyIf === 'object') {
                if (onlyIf.etagMatches && existing?.etag !== onlyIf.etagMatches) return null;
                if (onlyIf.etagDoesNotMatch === '*' && existing) return null;
            }
            const entry = {
                key,
                bytes: toUint8Array(value),
                etag: `etag-${++seq}`,
                httpMetadata: { ...(options.httpMetadata || {}) },
                customMetadata: { ...(options.customMetadata || {}) }
            };
            store.set(key, entry);
            return { etag: entry.etag };
        }
    };
}

function readRawStoredJson(bucket, key) {
    const entry = bucket.store.get(key);
    assert.ok(entry, `Expected key ${key} in mock R2`);
    const buf = Buffer.from(entry.bytes);
    const decoded = entry.httpMetadata?.contentEncoding === 'gzip' ? zlib.gunzipSync(buf) : buf;
    return JSON.parse(decoded.toString('utf8'));
}

test('v1 backward compatibility: getTranscriptFromR2 reads v1 plain JSON and v1 gzip unchanged', async () => {
    const bucket = createMockR2Bucket();
    const v1Segments = [
        { start: 1.25, duration: 2.4, text: 'Hello everyone, welcome back to the channel.' },
        { start: 3.8, duration: 1.9, text: 'Today we are testing backward compatibility.' }
    ];

    assert.equal(await saveTranscriptToR2(bucket, 'vid_v1_plain', 'en', v1Segments, 'supadata', null, 'en', null, false, false), true);
    assert.equal(await saveTranscriptToR2(bucket, 'vid_v1_gzip', 'en', v1Segments, 'supadata', null, 'en', null, true, false), true);

    assert.equal(readRawStoredJson(bucket, 'transcripts/vid_v1_plain/en.json').v, undefined);
    assert.equal(readRawStoredJson(bucket, 'transcripts/vid_v1_gzip/en.json').v, undefined);

    const plainLoaded = await getTranscriptFromR2(bucket, 'vid_v1_plain', 'en');
    const gzipLoaded = await getTranscriptFromR2(bucket, 'vid_v1_gzip', 'en');

    assert.deepEqual(plainLoaded.segments, v1Segments);
    assert.deepEqual(gzipLoaded.segments, v1Segments);
    assert.equal(plainLoaded.source, 'supadata');
    assert.equal(gzipLoaded.trackLanguage, 'en');
});

test('v2 JA AI transcript: lossless round-trip with wordTimings, rubyParts, token dict, and deduplicated word/text', async () => {
    const bucket = createMockR2Bucket();
    const segments = [
        {
            start: 8.39,
            duration: 1.319,
            text: '思い出した！',
            tokens: [
                {
                    surface: '思い出した',
                    baseForm: '思い出す',
                    reading: 'おもいだした',
                    romanization: 'omoidashita',
                    partOfSpeech: '動詞',
                    hasKanji: true,
                    rubyParts: [
                        { text: '思', reading: 'おも' },
                        { text: 'い' },
                        { text: '出', reading: 'だ' },
                        { text: 'した' }
                    ]
                },
                { surface: '！', isPunctuation: true }
            ]
        },
        {
            start: 10.125,
            duration: 2.05,
            text: '思い出した！',
            tokens: [
                {
                    surface: '思い出した',
                    baseForm: '思い出す',
                    reading: 'おもいだした',
                    romanization: 'omoidashita',
                    partOfSpeech: '動詞',
                    hasKanji: true,
                    rubyParts: [
                        { text: '思', reading: 'おも' },
                        { text: 'い' },
                        { text: '出', reading: 'だ' },
                        { text: 'した' }
                    ]
                },
                { surface: '！', isPunctuation: true }
            ]
        }
    ];
    const wordTimings = [
        { word: '思い出した', text: '思い出した', start: 8.534, end: 9.409 },
        { word: '思い出した', text: '思い出した', start: 10.2, end: 11.8 }
    ];

    const ok = await saveTranscriptToR2(bucket, 'vid_ja_ai', 'ja', segments, 'ai', null, null, wordTimings, true, true);
    assert.equal(ok, true);

    const rawStored = readRawStoredJson(bucket, 'transcripts/vid_ja_ai/ja.ai.json');
    assert.equal(rawStored.v, 2);
    assert.ok(Array.isArray(rawStored.k), 'CJK transcript with rubyParts/reading should use token dictionary');
    assert.equal(rawStored.k.length, 2, 'Duplicate tokens across cues should be interned once');
    assert.deepEqual(rawStored.w, {
        ds: [8534, 1666],
        d: [875, 1600],
        t: ['思い出した', '思い出した']
    });

    const loaded = await getTranscriptFromR2(bucket, 'vid_ja_ai', 'ja', { preferAI: true });
    assert.ok(loaded);
    assert.equal(loaded.source, 'ai');
    assert.deepEqual(loaded.segments, segments);
    assert.deepEqual(loaded.wordTimings, [
        { text: '思い出した', start: 8.534, end: 9.409 },
        { text: '思い出した', start: 10.2, end: 11.8 }
    ]);
    // Mutating one decoded token must not alias another cue's token
    loaded.segments[0].tokens[0].surface = 'mutated';
    assert.equal(loaded.segments[1].tokens[0].surface, '思い出した');
});

test('v2 multilingual transcripts: EN (no token dict), ZH (pinyin + ruby), KO (particle)', async () => {
    const enPayload = {
        videoId: 'vid_en',
        language: 'en',
        source: 'youtube_captions',
        timestamp: 1700000000000,
        segments: [
            {
                start: 0,
                duration: 3.303,
                text: '15 minutes from Seoul,',
                tokens: [
                    { surface: '15', partOfSpeech: 'Value' },
                    { surface: 'minutes', partOfSpeech: 'Noun', baseForm: 'minute' },
                    { surface: ',', isPunctuation: true }
                ]
            }
        ]
    };
    const enV2 = encodeR2PayloadV2(enPayload);
    assert.equal(enV2.v, 2);
    assert.equal(enV2.k, undefined, 'Non-CJK tokens should omit token dict for optimal gzip');
    assert.deepEqual(decodeR2Payload(enV2), enPayload);

    const zhPayload = {
        videoId: 'vid_zh',
        language: 'zh',
        source: 'youtube_captions',
        timestamp: 1700000000000,
        segments: [
            {
                start: 20.666,
                duration: 4.6,
                text: '大家好',
                tokens: [
                    { surface: '大家', pinyin: 'dà jiā', rubyParts: [{ text: '大', reading: 'dà' }, { text: '家', reading: 'jiā' }] },
                    { surface: '好', pinyin: 'hǎo', rubyParts: [{ text: '好', reading: 'hǎo' }] }
                ]
            }
        ]
    };
    const zhV2 = encodeR2PayloadV2(zhPayload);
    assert.ok(Array.isArray(zhV2.k));
    assert.deepEqual(decodeR2Payload(zhV2), zhPayload);

    const koPayload = {
        videoId: 'vid_ko',
        language: 'ko',
        source: 'youtube_captions',
        timestamp: 1700000000000,
        segments: [
            {
                start: 1.238,
                duration: 5.941,
                text: '제가 지금',
                tokens: [
                    { surface: '제가', baseForm: '제', particle: '가', romanization: 'jega' },
                    { surface: '지금', romanization: 'jigeum' }
                ]
            }
        ]
    };
    const koV2 = encodeR2PayloadV2(koPayload);
    assert.deepEqual(decodeR2Payload(koV2), koPayload);
});

test('v2 dual translations & cross-format saveTranslation merge (v2 canonical + v1 existing + sub-ms float)', async () => {
    const bucket = createMockR2Bucket();
    const canonicalSegments = [
        { start: 1.234, duration: 2.5, text: 'こんにちは皆さん' },
        { start: 4.0, duration: 2.1, text: '今日はいい天気ですね' }
    ];

    // Store canonical transcript as v2 + gzip
    assert.equal(await saveTranscriptToR2(bucket, 'vid_tr', 'ja', canonicalSegments, 'supadata', null, 'ja', null, true, true), true);

    // Seed an existing v1 plain translation with cue 0 already translated
    await putTranscriptObject(bucket, 'translations/vid_tr/ja-en.json', {
        videoId: 'vid_tr',
        sourceLang: 'ja',
        targetLang: 'en',
        source: 'lingva',
        quality: 50,
        timestamp: Date.now(),
        segments: [
            { start: 1.234, duration: 2.5, text: 'こんにちは皆さん', translation: 'Hello everyone' },
            { start: 4.0, duration: 2.1, text: '今日はいい天気ですね', translation: null }
        ]
    }, { httpMetadata: { contentType: 'application/json' }, customMetadata: { source: 'lingva' } }, false, false);

    // Incoming batch has sub-ms float drift (1.2340000000000002) and translates cue 1
    const incoming = [
        { start: 1.2340000000000002, duration: 2.5, text: 'こんにちは皆さん', translation: null },
        { start: 4.0, duration: 2.1, text: '今日はいい天気ですね', translation: 'Nice weather today' }
    ];
    const saved = await saveTranslation(bucket, 'vid_tr', 'ja', 'en', incoming, 100, 'lingva', {
        requireCanonical: true,
        gzip: true,
        compact: true
    });
    assert.ok(saved, 'Cross-format merge with v2 canonical and sub-ms float should succeed');
    assert.equal(saved.validCount, 2);
    assert.equal(saved.quality, 100);

    const rawStored = readRawStoredJson(bucket, 'translations/vid_tr/ja-en.json');
    assert.equal(rawStored.v, 2);
    assert.deepEqual(rawStored.s.r, ['Hello everyone', 'Nice weather today']);

    const loaded = await getTranslation(bucket, 'vid_tr', 'ja', 'en');
    assert.ok(loaded);
    assert.equal(loaded.quality, 100);
    assert.deepEqual(loaded.segments, [
        { start: 1.234, duration: 2.5, text: 'こんにちは皆さん', translation: 'Hello everyone' },
        { start: 4.0, duration: 2.1, text: '今日はいい天気ですね', translation: 'Nice weather today' }
    ]);
});

test('enrichPublishedTranscript preserves v2 format even when compact=false and rejects ETag conflicts', async () => {
    const bucket = createMockR2Bucket();
    const rawEnSegments = [
        { start: 0.5, duration: 2.2, text: 'Learning languages with videos is fun.' },
        { start: 3.0, duration: 2.0, text: 'Practice every single day.' }
    ];

    assert.equal(await saveTranscriptToR2(bucket, 'vid_enrich', 'en', rawEnSegments, 'supadata', null, 'en', null, true, true), true);
    // Calling without compact=true must still preserve existing v2 format
    const enrichedOk = await enrichPublishedTranscript(bucket, 'vid_enrich', 'en', 5000, false, {});
    assert.equal(enrichedOk, true);

    const rawStored = readRawStoredJson(bucket, 'transcripts/vid_enrich/en.json');
    assert.equal(rawStored.v, 2);
    assert.equal(rawStored.tokensEnriched, true);

    const loaded = await getTranscriptFromR2(bucket, 'vid_enrich', 'en');
    assert.ok(loaded.segments[0].tokens?.length > 0);
    assert.equal(loaded.segments[0].text, rawEnSegments[0].text);

    // ETag conflict during enrichment write returns false without overwriting newer object
    assert.equal(await saveTranscriptToR2(bucket, 'vid_conflict', 'en', rawEnSegments, 'supadata', null, 'en', null, true, true), true);
    const origPut = bucket.put.bind(bucket);
    bucket.put = async (key, value, options) => {
        if (options?.onlyIf?.etagMatches) return null;
        return origPut(key, value, options);
    };
    const conflictOk = await enrichPublishedTranscript(bucket, 'vid_conflict', 'en', 5000, false, {}, true);
    assert.equal(conflictOk, false);
});

test('v1 plain/gzip translation reads, v2 plain round-trip, and AI guard conditional writes', async () => {
    const bucket = createMockR2Bucket();
    const trPayload = {
        videoId: 'vid_v1_tr',
        sourceLang: 'ja',
        targetLang: 'en',
        source: 'lingva',
        quality: 100,
        timestamp: Date.now(),
        segments: [
            { start: 1.0, duration: 2.0, text: 'おはようございます', translation: 'Good morning' }
        ]
    };
    await putTranscriptObject(bucket, 'translations/vid_v1_tr/ja-en.json', trPayload, {
        httpMetadata: { contentType: 'application/json' },
        customMetadata: { source: 'lingva' }
    }, false, false);
    const plainTr = await getTranslation(bucket, 'vid_v1_tr', 'ja', 'en');
    assert.deepEqual(plainTr?.segments, trPayload.segments);

    await putTranscriptObject(bucket, 'translations/vid_v1_tr/ja-en.json', trPayload, {
        httpMetadata: { contentType: 'application/json' },
        customMetadata: { source: 'lingva' }
    }, true, false);
    const gzipTr = await getTranslation(bucket, 'vid_v1_tr', 'ja', 'en');
    assert.deepEqual(gzipTr?.segments, trPayload.segments);

    // v2 plain (gzip=false, compact=true) + AI job guard rejection on stale createdAt
    const aiSegs = [{ start: 0.5, duration: 1.5, text: 'Hello world from AI.' }];
    assert.equal(await saveTranscriptToR2(bucket, 'vid_ai_guard', 'en', aiSegs, 'ai', { jobId: 'job2', createdAt: 200 }, null, [{ text: 'Hello', start: 0.5, end: 1.0 }], false, true), true);
    assert.equal(readRawStoredJson(bucket, 'transcripts/vid_ai_guard/en.ai.json').v, 2);
    assert.equal(await saveTranscriptToR2(bucket, 'vid_ai_guard', 'en', aiSegs, 'ai', { jobId: 'job1', createdAt: 100 }, null, null, false, true), false);
    const aiLoaded = await getTranscriptFromR2(bucket, 'vid_ai_guard', 'en', { preferAI: true });
    assert.deepEqual(aiLoaded?.segments, aiSegs);
    assert.deepEqual(aiLoaded?.wordTimings, [{ text: 'Hello', start: 0.5, end: 1.0 }]);
});

test('v2 codec edge cases: transcript with translation:undefined, non-finite/negative timestamps, null tokens, prototype indices, VI tokens, ruby isolation', () => {
    // 1. Transcript carrying translation: undefined on a segment must NOT misclassify as translation or drop metadata/tokens/wordTimings
    const transcriptWithNullTrans = {
        videoId: 'vid_edge',
        language: 'vi',
        source: 'ai',
        customMeta: 'keep-me',
        timestamp: 1700000000000,
        segments: [
            {
                start: 5.0,
                duration: 2.0,
                text: 'Xin chào',
                translation: undefined,
                tokens: [
                    { surface: 'Xin chào', baseForm: 'xin chào', partOfSpeech: 'Interjection' },
                    null
                ]
            },
            {
                // Non-monotonic start (negative delta) + Infinity + rubyParts with empty reading & null entry
                start: 2.5,
                duration: -1.0,
                text: 'Quay lại',
                tokens: [
                    { surface: '漢', reading: 'かん', rubyParts: [{ text: '漢', reading: '' }, null] },
                    { surface: '漢', reading: 'かん', rubyParts: [{ text: '漢', reading: '' }, null] }
                ]
            }
        ],
        wordTimings: [
            { text: 'Xin', start: Infinity, end: NaN },
            { text: 'chào', start: 5.5, end: 6.0 }
        ]
    };

    const v2 = encodeR2PayloadV2(transcriptWithNullTrans);
    assert.equal(v2.v, 2);
    assert.equal(v2.language, 'vi');
    assert.equal(v2.customMeta, 'keep-me');
    assert.ok(v2.w, 'wordTimings must be preserved');
    assert.equal(v2.s.r, undefined, 'Transcript must not emit translation column s.r');

    const dec = decodeR2Payload(JSON.parse(JSON.stringify(v2)));
    assert.equal(dec.customMeta, 'keep-me');
    assert.equal(dec.segments[0].start, 5.0);
    assert.equal(dec.segments[1].start, 2.5, 'Negative delta must round-trip accurately');
    assert.equal(dec.segments[1].duration, -1.0, 'Negative duration must not be silently masked');
    assert.deepEqual(dec.wordTimings, [
        { text: 'Xin', start: 0, end: 0 },
        { text: 'chào', start: 5.5, end: 6.0 }
    ]);
    // Verify rubyParts mutation isolation between identical interned tokens
    dec.segments[1].tokens[0].rubyParts[0].text = 'CHANGED';
    assert.equal(dec.segments[1].tokens[1].rubyParts[0].text, '漢');

    // 2. Corrupted v2 payload with prototype key ("toString"), out-of-bounds dict index, and non-numeric delta
    const corrupted = {
        v: 2,
        p: ['Noun'],
        k: [['ok', null, 'toString']],
        s: { ds: ['bad', 1000], d: [null, 500], t: ['a', 'b'], k: [[0, 99, 'constructor'], []] }
    };
    const safeDec = decodeR2Payload(corrupted);
    assert.equal(safeDec.segments[0].start, 0);
    assert.equal(safeDec.segments[1].start, 1);
    assert.equal(safeDec.segments[0].tokens[0].partOfSpeech, undefined, 'Prototype keys must never resolve on posTable');
    assert.deepEqual(safeDec.segments[0].tokens[1], { surface: '' });
    assert.deepEqual(safeDec.segments[0].tokens[2], { surface: '' });

    // 3. Empty segments and unknown future version pass through untouched
    const empty = { videoId: 'e', segments: [] };
    assert.equal(encodeR2PayloadV2(empty), empty);
    const future = { v: 3, s: { ds: [0] } };
    assert.equal(decodeR2Payload(future), future);
});

test('v2 gzip size is meaningfully smaller than v1 gzip on multi-cue AI transcript with wordTimings', () => {
    const segments = [];
    const wordTimings = [];
    for (let i = 0; i < 150; i++) {
        const start = Number((i * 2.5).toFixed(3));
        const duration = 2.1;
        segments.push({
            start,
            duration,
            text: `思い出した！これはテストの文です。(${i})`,
            tokens: [
                {
                    surface: '思い出した',
                    baseForm: '思い出す',
                    reading: 'おもいだした',
                    romanization: 'omoidashita',
                    partOfSpeech: '動詞',
                    rubyParts: [{ text: '思', reading: 'おも' }, { text: 'い' }, { text: '出', reading: 'だ' }, { text: 'した' }]
                },
                { surface: '！', isPunctuation: true },
                { surface: 'これ', partOfSpeech: '代名詞', romanization: 'kore' },
                { surface: 'は', partOfSpeech: '助詞', romanization: 'wa' },
                { surface: 'テスト', partOfSpeech: '名詞', romanization: 'tesuto' }
            ]
        });
        wordTimings.push(
            { word: '思い出した', text: '思い出した', start: Number((start + 0.1).toFixed(3)), end: Number((start + 0.8).toFixed(3)) },
            { word: 'これは', text: 'これは', start: Number((start + 0.85).toFixed(3)), end: Number((start + 1.2).toFixed(3)) },
            { word: 'テスト', text: 'テスト', start: Number((start + 1.25).toFixed(3)), end: Number((start + 1.9).toFixed(3)) }
        );
    }
    const v1 = { videoId: 'bench', language: 'ja', source: 'ai', timestamp: 1700000000000, segments, wordTimings };
    const v2 = encodeR2PayloadV2(v1);

    const gzV1 = zlib.gzipSync(Buffer.from(JSON.stringify(v1), 'utf8')).length;
    const gzV2 = zlib.gzipSync(Buffer.from(JSON.stringify(v2), 'utf8')).length;

    assert.ok(gzV2 < gzV1 * 0.6, `Expected v2 gzip (${gzV2} B) to be <60% of v1 gzip (${gzV1} B)`);
});
