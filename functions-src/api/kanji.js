import { readBoundedBody } from '../utils/response-body.js';
import { coalesceCacheFetch, SimpleLRUCache } from '../utils/cache-manager.js';
import { withDictionaryUpstream } from '../providers/dictionary-upstream.js';
import {
    extractUniqueKanji, getKanjiEntries, recordKanjiHits, upsertKanjiEntries
} from '../data/dict-db.js';
/**
 * Optimized Kanji Breakdown & Stroke Order API (Cloudflare Function)
 * Endpoint: GET /api/kanji?query={query}&lang={optionalLanguage}
 *
 * Supports:
 * - Single Kanji character: ?query=食 (or ?char=食)
 * - Compound words / okurigana: ?query=食べる or ?query=時間 (extracts all constituent kanji)
 *
 * Tiered cache: Worker RAM -> 30-day Regional Edge Cache -> Durable per-character D1 (DICT_DB) -> Jotoba.
 */

import { authenticateIdentity } from '../middlewares/auth.js';
import { jsonResponse, sanitizeWord } from '../utils/utils.js';
import {
    consumeRateLimit, getClientIdentifier, rateLimitResponse, getRateLimitHeaders
} from '../middlewares/rate-limiter.js';

const RATE_LIMIT_CONFIG = { max: 120, windowSeconds: 3600, keyPrefix: 'kanji' };
const POSITIVE_CACHE_CONTROL = 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400';

// In-memory positive kanji LRU cache across warm Worker isolates
const memPosKanjiCache = new SimpleLRUCache(1000, 24 * 60 * 60 * 1000);

function scheduleBackground(context, promise) {
    const safe = Promise.resolve(promise).catch(() => {});
    context.waitUntil?.(safe);
}

function cacheKanjiResult(context, regional, cacheUrl, query, result) {
    if (!result.kanji.length) return;
    memPosKanjiCache.set(query, result);
    if (regional) {
        scheduleBackground(context, regional.put(cacheUrl, Response.json(result, {
            headers: { 'Cache-Control': 'public, max-age=2592000' }
        })));
    }
}

async function fetchJotobaKanji(upstreamQuery) {
    const signal = AbortSignal.timeout(5000);
    return withDictionaryUpstream('jotoba', signal, async fetchUpstream => {
        const jotobaRes = await fetchUpstream('https://jotoba.de/api/search/kanji', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Referer': 'https://jotoba.de/'
            },
            body: JSON.stringify({
                query: upstreamQuery,
                language: 'English'
            })
        });

        if (!jotobaRes.ok) throw new Error('Kanji provider unavailable');
        const data = JSON.parse(new TextDecoder().decode(await readBoundedBody(jotobaRes, signal, 2 * 1024 * 1024)));
        if (!Array.isArray(data?.kanji)) throw new Error('Malformed kanji response');
        return data.kanji.map(formatKanji);
    });
}

export async function onRequestGet(context) {
    const { request, env } = context;

    const url = new URL(request.url);
    const query = sanitizeWord(url.searchParams.get('query') || url.searchParams.get('char') || url.searchParams.get('word'));

    if (!query) {
        return jsonResponse({ error: 'Missing logic parameter: query (or char/word)' }, 400, {}, request);
    }

    // Fast-path: in-memory positive cache check (< 0.1ms)
    const memHit = memPosKanjiCache.get(query);
    if (memHit) {
        return jsonResponse(memHit, 200, {
            'X-Cache': 'HIT-MEMORY',
            'Cache-Control': POSITIVE_CACHE_CONTROL
        }, request);
    }

    // Regional Edge Cache API check (survives cold isolates)
    const cacheUrl = new URL(`/api/kanji?query=${encodeURIComponent(query)}`, url.origin);
    let regional;
    try {
        regional = await globalThis.caches?.open('kanji-v1');
        const edgeHit = await regional?.match(cacheUrl);
        if (edgeHit?.ok) {
            const saved = await edgeHit.json();
            if (Array.isArray(saved?.kanji) && saved.kanji.length > 0) {
                memPosKanjiCache.set(query, saved);
                return jsonResponse(saved, 200, {
                    'X-Cache': 'HIT-EDGE',
                    'Cache-Control': POSITIVE_CACHE_CONTROL
                }, request);
            }
        }
    } catch { /* Fall through to D1 / upstream lookup. */ }

    // Rate limiting
    const authResult = await authenticateIdentity(request, env);
    if (authResult.response) return authResult.response;
    const clientId = getClientIdentifier(request, authResult);
    const rateCheck = await consumeRateLimit(env?.TRANSCRIPT_CACHE, clientId, RATE_LIMIT_CONFIG, context);
    if (!rateCheck.allowed) {
        return rateLimitResponse(rateCheck.resetAt);
    }

    const dictDb = env?.DICT_DB;

    try {
        const pending = coalesceCacheFetch(`kanji:${query}`, async () => {
            const requested = extractUniqueKanji(query);
            const d1Hits = requested.length > 0 && dictDb
                ? await getKanjiEntries(dictDb, requested)
                : new Map();
            const missing = requested.filter(literal => !d1Hits.has(literal));

            // Tier 3: Full per-character D1 hit (0 Jotoba calls)
            if (requested.length > 0 && missing.length === 0) {
                const kanjiList = requested.map(literal => d1Hits.get(literal));
                const payload = { query, count: kanjiList.length, kanji: kanjiList, timestamp: Date.now() };
                cacheKanjiResult(context, regional, cacheUrl, query, payload);
                scheduleBackground(context, recordKanjiHits(dictDb, requested));
                return { payload, cacheStatus: 'HIT-D1' };
            }

            // Tier 4: Fetch only missing characters (or original non-Han query) from Jotoba
            const upstreamQuery = requested.length > 0 ? missing.join('') : query;
            const fetched = await fetchJotobaKanji(upstreamQuery);

            let kanjiList;
            if (d1Hits.size > 0) {
                const fetchedByLiteral = new Map(fetched.map(item => [item.literal, item]));
                kanjiList = requested
                    .map(literal => d1Hits.get(literal) || fetchedByLiteral.get(literal))
                    .filter(Boolean);
            } else {
                kanjiList = fetched;
            }

            const now = Date.now();
            const payload = { query, count: kanjiList.length, kanji: kanjiList, timestamp: now };
            cacheKanjiResult(context, regional, cacheUrl, query, payload);

            if (dictDb) {
                if (fetched.length > 0) scheduleBackground(context, upsertKanjiEntries(dictDb, fetched, { now }));
                if (d1Hits.size > 0) scheduleBackground(context, recordKanjiHits(dictDb, [...d1Hits.keys()]));
            }

            return { payload, cacheStatus: d1Hits.size > 0 ? 'HIT-D1-PARTIAL' : 'MISS' };
        });
        context.waitUntil?.(pending.catch(() => {}));
        const { payload: responsePayload, cacheStatus } = await pending;

        return jsonResponse(responsePayload, 200, {
            'X-Cache': cacheStatus,
            'Cache-Control': responsePayload.count ? POSITIVE_CACHE_CONTROL : 'public, max-age=60, s-maxage=60',
            ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt)
        }, request);

    } catch (err) {
        return jsonResponse({ error: 'Kanji provider unavailable' }, ['TimeoutError', 'AbortError'].includes(err.name) ? 504 : 502, { 'Cache-Control': 'no-store' }, request);
    }
}

function formatKanji(item) {
    const literal = item.literal || '';
    return {
        literal,
        meanings: Array.isArray(item.meanings) ? item.meanings : [],
        grade: typeof item.grade === 'number' ? item.grade : null,
        stroke_count: typeof item.stroke_count === 'number' ? item.stroke_count : 0,
        frequency: typeof item.frequency === 'number' ? item.frequency : null,
        jlpt: typeof item.jlpt === 'number' ? item.jlpt : null,
        onyomi: Array.isArray(item.onyomi) ? item.onyomi : [],
        kunyomi: Array.isArray(item.kunyomi) ? item.kunyomi : [],
        chinese: Array.isArray(item.chinese) ? item.chinese : [],
        korean_r: Array.isArray(item.korean_r) ? item.korean_r : [],
        korean_h: Array.isArray(item.korean_h) ? item.korean_h : [],
        radical: item.radical || null,
        parts: Array.isArray(item.parts) ? item.parts : [],
        stroke_order_svg: literal ? `https://jotoba.de/resource/kanji/animation/${encodeURIComponent(literal)}` : null,
        stroke_frames_svg: literal ? `https://jotoba.de/resource/kanji/frames/${encodeURIComponent(literal)}` : null
    };
}

export const onRequest = onRequestGet;
