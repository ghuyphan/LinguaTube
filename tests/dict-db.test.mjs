import test from 'node:test';
import assert from 'node:assert/strict';

import { onRequest as dictionary } from '../functions-src/api/dict.js';
import { onRequest as kanji } from '../functions-src/api/kanji.js';
import {
    DICT_SCHEMA_VERSION,
    KANJI_SCHEMA_VERSION,
    extractUniqueKanji,
    freshTtlMsForSource,
    getDictEntry,
    getKanjiEntries,
    isPersistableDictLookup,
    normalizeDictWordKey,
    qualityRankForLookup,
    recordDictHit,
    recordKanjiHits,
    upsertDictEntry,
    upsertKanjiEntries
} from '../functions-src/data/dict-db.js';

/** Lightweight faithful in-memory D1 fake supporting the exact dict_entries & kanji_entries SQL. */
function createFakeDictDb() {
    const dictRows = new Map();
    const kanjiRows = new Map();
    let dictReads = 0;
    let kanjiReads = 0;

    function execute(sql, params) {
        const normalized = sql.replace(/\s+/g, ' ').trim();

        if (normalized.startsWith('SELECT entries_json, source, schema_version, updated_at FROM dict_entries')) {
            dictReads++;
            const [from, to, wordKey] = params;
            const row = dictRows.get(`${from}\0${to}\0${wordKey}`) || null;
            return { first: row, results: row ? [row] : [] };
        }

        if (normalized.startsWith('INSERT INTO dict_entries')) {
            const [from, to, wordKey, entriesJson, source, qualityRank, schemaVersion, updatedAt] = params;
            const key = `${from}\0${to}\0${wordKey}`;
            const prev = dictRows.get(key);
            if (!prev) {
                dictRows.set(key, {
                    from_lang: from,
                    to_lang: to,
                    word_key: wordKey,
                    entries_json: entriesJson,
                    source,
                    quality_rank: qualityRank,
                    schema_version: schemaVersion,
                    hit_count: 1,
                    updated_at: updatedAt
                });
            } else {
                const shouldUpdate = schemaVersion > prev.schema_version
                    || (schemaVersion === prev.schema_version && qualityRank > prev.quality_rank)
                    || (schemaVersion === prev.schema_version && qualityRank === prev.quality_rank && updatedAt >= prev.updated_at);
                if (shouldUpdate) {
                    dictRows.set(key, {
                        ...prev,
                        entries_json: entriesJson,
                        source,
                        quality_rank: qualityRank,
                        schema_version: schemaVersion,
                        updated_at: updatedAt
                    });
                }
            }
            return { success: true };
        }

        if (normalized.startsWith('UPDATE dict_entries SET hit_count = hit_count + 1')) {
            const [from, to, wordKey] = params;
            const key = `${from}\0${to}\0${wordKey}`;
            const prev = dictRows.get(key);
            if (prev) prev.hit_count += 1;
            return { success: true };
        }

        if (normalized.startsWith('SELECT literal, data_json, schema_version FROM kanji_entries')) {
            kanjiReads++;
            const results = [];
            for (const literal of params) {
                const row = kanjiRows.get(literal);
                if (row) results.push(row);
            }
            return { results };
        }

        if (normalized.startsWith('INSERT INTO kanji_entries')) {
            const [literal, dataJson, schemaVersion, updatedAt] = params;
            const prev = kanjiRows.get(literal);
            if (!prev) {
                kanjiRows.set(literal, {
                    literal,
                    data_json: dataJson,
                    schema_version: schemaVersion,
                    hit_count: 1,
                    updated_at: updatedAt
                });
            } else {
                const shouldUpdate = schemaVersion > prev.schema_version
                    || (schemaVersion === prev.schema_version && updatedAt >= prev.updated_at);
                if (shouldUpdate) {
                    kanjiRows.set(literal, {
                        ...prev,
                        data_json: dataJson,
                        schema_version: schemaVersion,
                        updated_at: updatedAt
                    });
                }
            }
            return { success: true };
        }

        if (normalized.startsWith('UPDATE kanji_entries SET hit_count = hit_count + 1')) {
            for (const literal of params) {
                const prev = kanjiRows.get(literal);
                if (prev) prev.hit_count += 1;
            }
            return { success: true };
        }

        throw new Error(`Unexpected SQL in fake D1: ${normalized}`);
    }

    return {
        dictRows,
        kanjiRows,
        get dictReads() { return dictReads; },
        get kanjiReads() { return kanjiReads; },
        prepare(sql) {
            return {
                bind(...params) {
                    return {
                        _run: () => execute(sql, params),
                        async first() { return execute(sql, params).first ?? null; },
                        async all() { return { results: execute(sql, params).results ?? [] }; },
                        async run() { return execute(sql, params); }
                    };
                }
            };
        },
        async batch(stmts) {
            return stmts.map(stmt => stmt._run());
        }
    };
}

function makeContext(path, { db, pending = [] } = {}) {
    return {
        request: new Request(`https://voca.study${path}`, {
            headers: { 'CF-Connecting-IP': '198.51.100.42' }
        }),
        env: { DICT_DB: db },
        waitUntil(promise) { pending.push(Promise.resolve(promise)); }
    };
}

function naverResponse(word, definition) {
    return Response.json({
        searchResultMap: {
            searchResultListMap: {
                WORD: {
                    items: [{
                        expEntry: word,
                        languageCode: 'ENEN',
                        meansCollector: [{ means: [{ value: definition }] }]
                    }]
                }
            }
        }
    });
}

function jotobaKanjiResponse(literals) {
    return Response.json({
        kanji: literals.map(literal => ({
            literal,
            meanings: [`meaning-${literal}`],
            grade: 2,
            stroke_count: 10,
            frequency: 100,
            jlpt: 4,
            onyomi: ['オン'],
            kunyomi: ['くん'],
            chinese: ['shi'],
            korean_r: ['si'],
            korean_h: ['시'],
            radical: literal,
            parts: [literal]
        }))
    });
}

test('dict-db: normalization, quality gating, rank/timestamp guards, and freshness TTLs', async () => {
    assert.equal(normalizeDictWordKey('  US\t  '), 'US');
    assert.notEqual(normalizeDictWordKey('US'), normalizeDictWordKey('us'));
    assert.equal(normalizeDictWordKey('e\u0301'), '\u00e9');

    assert.equal(freshTtlMsForSource('jisho'), 365 * 86_400_000);
    assert.equal(freshTtlMsForSource('jotoba+translated'), 365 * 86_400_000);
    assert.equal(freshTtlMsForSource('naver'), 30 * 86_400_000);
    assert.equal(freshTtlMsForSource('glosbe+translated'), 30 * 86_400_000);

    const nativeEntries = [{ word: 'test', definitions: ['trial'], definitionLanguage: 'en', definitionKind: 'native' }];
    const translatedEntries = [{ word: 'test', definitions: ['thử'], definitionLanguage: 'vi', definitionKind: 'translated' }];
    const fallbackEntries = [{ word: 'test', definitions: ['[EN] trial'], definitionLanguage: 'en', definitionKind: 'fallback' }];

    assert.equal(qualityRankForLookup('open_seed', nativeEntries), 100);
    assert.equal(qualityRankForLookup('naver', nativeEntries), 50);
    assert.equal(qualityRankForLookup('jisho+translated', translatedEntries), 20);

    assert.equal(isPersistableDictLookup({ outcome: 'found', source: 'naver', entries: nativeEntries }), true);
    assert.equal(isPersistableDictLookup({ outcome: 'found', source: 'naver', entries: fallbackEntries }), false);
    assert.equal(isPersistableDictLookup({ outcome: 'found', source: 'none', entries: [] }), false);
    assert.equal(isPersistableDictLookup({ outcome: 'unavailable', source: 'naver', entries: nativeEntries }), false);
    assert.equal(isPersistableDictLookup({
        outcome: 'found',
        source: 'naver',
        entries: [{ word: 'huge', definitions: ['x'.repeat(70 * 1024)], definitionKind: 'native' }]
    }), false);

    const db = createFakeDictDb();
    const t0 = 1_700_000_000_000;

    // Native write succeeds
    assert.equal(await upsertDictEntry(db, { from: 'en', to: 'vi', word: 'apple', entries: nativeEntries, source: 'naver', now: t0 }), true);
    await recordDictHit(db, { from: 'en', to: 'vi', word: 'apple' });
    assert.equal(db.dictRows.get('en\0vi\0apple').hit_count, 2);

    // Lower-rank translated write cannot clobber native entry
    await upsertDictEntry(db, { from: 'en', to: 'vi', word: 'apple', entries: translatedEntries, source: 'jisho+translated', now: t0 + 1000 });
    assert.equal(db.dictRows.get('en\0vi\0apple').source, 'naver');
    assert.equal(db.dictRows.get('en\0vi\0apple').hit_count, 2);

    // Older equal-rank write cannot clobber newer entry
    await upsertDictEntry(db, { from: 'en', to: 'vi', word: 'apple', entries: [{ word: 'apple', definitions: ['stale'], definitionKind: 'native' }], source: 'glosbe', now: t0 - 1000 });
    assert.equal(db.dictRows.get('en\0vi\0apple').source, 'naver');

    // Higher-rank open_seed upgrades native entry while preserving hit_count
    await upsertDictEntry(db, { from: 'en', to: 'vi', word: 'apple', entries: [{ word: 'apple', definitions: ['quả táo'], definitionKind: 'native' }], source: 'open_seed', now: t0 - 500 });
    assert.equal(db.dictRows.get('en\0vi\0apple').source, 'open_seed');
    assert.equal(db.dictRows.get('en\0vi\0apple').hit_count, 2);

    // Freshness checks
    const freshOpen = await getDictEntry(db, { from: 'en', to: 'vi', word: 'apple', now: t0 + 200 * 86_400_000 });
    assert.equal(freshOpen.isStale, false);
    const staleOpen = await getDictEntry(db, { from: 'en', to: 'vi', word: 'apple', now: t0 + 366 * 86_400_000 });
    assert.equal(staleOpen.isStale, true);
});

test('dict-db: kanji extraction cap, deduplication, and fail-open behavior', async () => {
    assert.deepEqual(extractUniqueKanji('食べる・時間・食べる'), ['食', '時', '間']);
    assert.equal(extractUniqueKanji('hello ひらがな カタカナ').length, 0);
    assert.equal(extractUniqueKanji('一二三四五六七八九十百千万億兆日月火水木金土山川田人').length, 24);

    const db = createFakeDictDb();
    await upsertKanjiEntries(db, [
        { literal: '時', meanings: ['time'] },
        { literal: 'not-kanji', meanings: ['ignored'] },
        { literal: '時', meanings: ['duplicate'] }
    ], { now: 1000 });
    assert.equal(db.kanjiRows.size, 1);
    assert.equal(db.kanjiRows.get('時').schema_version, KANJI_SCHEMA_VERSION);

    await recordKanjiHits(db, ['時']);
    assert.equal(db.kanjiRows.get('時').hit_count, 2);

    // Updating preserves hit_count
    await upsertKanjiEntries(db, [{ literal: '時', meanings: ['time', 'hour'] }], { now: 2000 });
    assert.equal(db.kanjiRows.get('時').hit_count, 2);
    assert.deepEqual((await getKanjiEntries(db, ['時'])).get('時').meanings, ['time', 'hour']);

    // Broken DB fails open
    const brokenDb = { prepare() { throw new Error('D1 down'); } };
    assert.equal(await getDictEntry(brokenDb, { from: 'en', to: 'en', word: 'hello' }), null);
    assert.equal(await upsertDictEntry(brokenDb, { from: 'en', to: 'en', word: 'hello', entries: [{ definitions: ['hi'], definitionKind: 'native' }], source: 'naver' }), false);
    assert.equal((await getKanjiEntries(brokenDb, ['時'])).size, 0);
    assert.equal(await upsertKanjiEntries(brokenDb, [{ literal: '時', meanings: ['time'] }]), false);
});

test('/api/dict: writes through to D1, serves HIT-D1 without upstream calls, and skips non-persistable results', async t => {
    const db = createFakeDictDb();
    let fetchCalls = 0;

    t.mock.method(globalThis, 'fetch', async () => {
        fetchCalls++;
        return naverResponse('d1persisted', 'saved to d1');
    });

    // 1. Cold miss fetches upstream and writes through to D1
    const pending1 = [];
    const res1 = await dictionary(makeContext('/api/dict?word=d1persisted&from=en&to=en', { db, pending: pending1 }));
    await Promise.all(pending1);
    assert.equal(res1.status, 200);
    assert.equal(res1.headers.get('X-Cache'), 'MISS');
    assert.equal(fetchCalls, 1);
    assert.equal(db.dictRows.has('en\0en\0d1persisted'), true);

    // 2. Seed a different word directly in D1 (bypassing RAM cache) and fail upstream fetch to prove D1 serves it
    const now = Date.now();
    await upsertDictEntry(db, {
        from: 'en',
        to: 'en',
        word: 'd1onlyword',
        entries: [{ word: 'd1onlyword', definitions: ['from durable d1'], definitionLanguage: 'en', definitionKind: 'native' }],
        source: 'jisho',
        now
    });
    t.mock.method(globalThis, 'fetch', async () => {
        fetchCalls++;
        throw new Error('upstream should not be called');
    });

    const beforeCalls = fetchCalls;
    const pending2 = [];
    const res2 = await dictionary(makeContext('/api/dict?word=d1onlyword&from=en&to=en', { db, pending: pending2 }));
    await Promise.all(pending2);
    assert.equal(res2.status, 200);
    assert.equal(res2.headers.get('X-Cache'), 'HIT-D1');
    assert.equal(fetchCalls, beforeCalls);
    assert.equal((await res2.json()).entries[0].definitions[0], 'from durable d1');
    assert.equal(db.dictRows.get('en\0en\0d1onlyword').hit_count, 2);

    // 3. Clean empty result is NOT written to D1
    t.mock.method(globalThis, 'fetch', async url => Response.json(String(url).includes('naver') ? { searchResultMap: { searchResultListMap: {} } } : []));
    const pending3 = [];
    const res3 = await dictionary(makeContext('/api/dict?word=d1neverempty&from=en&to=en', { db, pending: pending3 }));
    await Promise.all(pending3);
    assert.equal(res3.status, 200);
    assert.equal(db.dictRows.has('en\0en\0d1neverempty'), false);

    // 4. Outage returns 503 and does not pollute D1
    t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
    const res4 = await dictionary(makeContext('/api/dict?word=d1outage&from=en&to=en', { db }));
    assert.equal(res4.status, 503);
    assert.equal(db.dictRows.has('en\0en\0d1outage'), false);
});

test('/api/dict: stale proprietary entry survives upstream outage and coalesces background refresh', async t => {
    const db = createFakeDictDb();
    const staleTimestamp = Date.now() - 35 * 86_400_000;

    // Seed stale entry for outage survival check
    await upsertDictEntry(db, {
        from: 'en',
        to: 'en',
        word: 'staleoutage',
        entries: [{ word: 'staleoutage', definitions: ['cached meaning'], definitionLanguage: 'en', definitionKind: 'native' }],
        source: 'naver',
        now: staleTimestamp
    });

    t.mock.method(globalThis, 'fetch', async () => { throw new Error('upstream 429'); });
    const pendingOutage = [];
    const outageRes = await dictionary(makeContext('/api/dict?word=staleoutage&from=en&to=en', { db, pending: pendingOutage }));
    await Promise.all(pendingOutage);
    assert.equal(outageRes.status, 200);
    assert.equal(outageRes.headers.get('X-Cache'), 'HIT-D1-STALE');
    assert.equal((await outageRes.json()).entries[0].definitions[0], 'cached meaning');
    assert.equal(db.dictRows.get('en\0en\0staleoutage').updated_at, staleTimestamp);

    // Seed another stale entry to verify coalesced background refresh succeeds
    await upsertDictEntry(db, {
        from: 'en',
        to: 'en',
        word: 'stalerefresh',
        entries: [{ word: 'stalerefresh', definitions: ['old meaning'], definitionLanguage: 'en', definitionKind: 'native' }],
        source: 'naver',
        now: staleTimestamp
    });

    let refreshCalls = 0;
    t.mock.method(globalThis, 'fetch', async () => {
        refreshCalls++;
        await new Promise(resolve => setTimeout(resolve, 15));
        return naverResponse('stalerefresh', 'fresh meaning');
    });

    const pendingA = [];
    const pendingB = [];
    const [resA, resB] = await Promise.all([
        dictionary(makeContext('/api/dict?word=stalerefresh&from=en&to=en', { db, pending: pendingA })),
        dictionary(makeContext('/api/dict?word=stalerefresh&from=en&to=en', { db, pending: pendingB }))
    ]);
    await Promise.all([...pendingA, ...pendingB]);

    assert.equal(resA.status, 200);
    assert.equal(resB.status, 200);
    assert.equal(resA.headers.get('X-Cache'), 'HIT-D1-STALE');
    assert.equal(refreshCalls, 1);
    const updatedRow = db.dictRows.get('en\0en\0stalerefresh');
    assert.equal(JSON.parse(updatedRow.entries_json)[0].definitions[0], 'fresh meaning');
    assert.ok(updatedRow.updated_at > staleTimestamp);
    assert.equal(updatedRow.schema_version, DICT_SCHEMA_VERSION);
});

test('/api/kanji: per-character deduplication, partial Jotoba fetch, outage survival, and fail-open', async t => {
    const db = createFakeDictDb();
    const upstreamQueries = [];

    t.mock.method(globalThis, 'fetch', async (_url, options) => {
        const body = JSON.parse(options.body);
        upstreamQueries.push(body.query);
        return jotobaKanjiResponse(extractUniqueKanji(body.query));
    });

    // 1. Compound '図書' misses D1 -> fetches both from Jotoba and persists per character
    const p1 = [];
    const r1 = await kanji(makeContext(`/api/kanji?query=${encodeURIComponent('図書')}`, { db, pending: p1 }));
    await Promise.all(p1);
    assert.equal(r1.status, 200);
    assert.equal(r1.headers.get('X-Cache'), 'MISS');
    assert.deepEqual(upstreamQueries, ['図書']);
    assert.equal(db.kanjiRows.has('図'), true);
    assert.equal(db.kanjiRows.has('書'), true);

    // 2. Compound '書館' hits '書' in D1 and fetches ONLY '館' from Jotoba
    const p2 = [];
    const r2 = await kanji(makeContext(`/api/kanji?query=${encodeURIComponent('書館')}`, { db, pending: p2 }));
    await Promise.all(p2);
    assert.equal(r2.status, 200);
    assert.equal(r2.headers.get('X-Cache'), 'HIT-D1-PARTIAL');
    assert.deepEqual(upstreamQueries, ['図書', '館']);
    const body2 = await r2.json();
    assert.deepEqual(body2.kanji.map(k => k.literal), ['書', '館']);
    assert.equal(db.kanjiRows.get('書').hit_count, 2);
    assert.equal(db.kanjiRows.has('館'), true);

    // 3. Brand-new compound '館図' (never queried before, not in RAM) resolves 100% from D1 even if Jotoba is offline
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
    const p3 = [];
    const r3 = await kanji(makeContext(`/api/kanji?query=${encodeURIComponent('館図')}`, { db, pending: p3 }));
    await Promise.all(p3);
    assert.equal(r3.status, 200);
    assert.equal(r3.headers.get('X-Cache'), 'HIT-D1');
    const body3 = await r3.json();
    assert.deepEqual(body3.kanji.map(k => k.literal), ['館', '図']);

    // 4. Failing D1 fails open to Jotoba
    t.mock.method(globalThis, 'fetch', async () => jotobaKanjiResponse(['森']));
    const brokenDb = { prepare() { throw new Error('D1 unreachable'); } };
    const r4 = await kanji(makeContext(`/api/kanji?query=${encodeURIComponent('森')}`, { db: brokenDb }));
    assert.equal(r4.status, 200);
    assert.equal(r4.headers.get('X-Cache'), 'MISS');
    assert.deepEqual((await r4.json()).kanji.map(k => k.literal), ['森']);
});
