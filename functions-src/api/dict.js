/** GET /api/dict?word={word}&from={learningLang}&to={uiLang} */
import { authenticateIdentity } from '../middlewares/auth.js';
import { jsonResponse, sanitizeWord, sanitizeLanguage, SUPPORTED_LEARNING_LANGUAGES } from '../utils/utils.js';
import {
    consumeRateLimit, getClientIdentifier, rateLimitResponse, getRateLimitHeaders
} from '../middlewares/rate-limiter.js';
import { CacheManager, coalesceCacheFetch } from '../utils/cache-manager.js';
import { DictionaryProvider } from '../providers/dictionary-apis.js';
import { TranslationProvider } from '../providers/lingva.js';
import { DictionaryService } from '../services/dict.service.js';
import {
    getDictEntry, isPersistableDictLookup, recordDictHit, upsertDictEntry
} from '../data/dict-db.js';

const CACHE_VERSION = 'v7';
const RATE_LIMIT_CONFIG = { max: 100, windowSeconds: 3600, keyPrefix: 'dict' };
const SECOND = 1000;
const DAY = 86400;
const STALE_EDGE_TTL = 300;
const cacheManager = new CacheManager(null);
const dictService = new DictionaryService(new DictionaryProvider(), new TranslationProvider());
const remaining = result => Math.max(0, (result.expiresAt - Date.now()) / SECOND);

function scheduleBackground(context, promise) {
    const safe = Promise.resolve(promise).catch(() => {});
    context.waitUntil?.(safe);
}

function putRegionalCache(regional, cacheUrl, { entries, source, timestamp, expiresAt }, ttl) {
    if (!regional) return Promise.resolve();
    return regional.put(cacheUrl, Response.json({ entries, source, timestamp, expiresAt }, {
        headers: { 'Cache-Control': `public, max-age=${ttl}` }
    })).catch(() => {});
}

export async function onRequestGet(context) {
    const { request, env } = context;
    const url = new URL(request.url);
    const word = sanitizeWord(url.searchParams.get('word'));
    const from = sanitizeLanguage(url.searchParams.get('from'));
    const to = sanitizeLanguage(url.searchParams.get('to'), [...SUPPORTED_LEARNING_LANGUAGES, 'ru']);

    if (!word) return jsonResponse({ error: 'Missing logic parameter: word' }, 400);
    if (!from) return jsonResponse({ error: 'Invalid or missing "from" parameter.' }, 400);
    if (!to) return jsonResponse({ error: 'Invalid or missing "to" parameter.' }, 400);

    const authResult = await authenticateIdentity(request, env);
    if (authResult.response) return authResult.response;
    const clientId = getClientIdentifier(request, authResult);
    const rateCheck = await consumeRateLimit(env.TRANSCRIPT_CACHE, clientId, RATE_LIMIT_CONFIG, context);
    if (!rateCheck.allowed) return rateLimitResponse(rateCheck.resetAt);

    const query = new URLSearchParams({ word, from, to });
    const cacheKey = `dict:${CACHE_VERSION}:${query}`;
    const cacheUrl = new URL(`/api/dict?${query}`, url.origin);
    const dictDb = env?.DICT_DB;
    let regional;

    try {
        const pending = cacheManager.getOrFetch(context, cacheKey, async () => {
            try {
                regional = await globalThis.caches?.open(`dictionary-${CACHE_VERSION}`);
                const response = await regional?.match(cacheUrl);
                if (response) {
                    const saved = await response.json();
                    if (Array.isArray(saved.entries) && remaining(saved) > 0) return { ...saved, regionalHit: true };
                }
            } catch { /* The upstream path is still available if regional caching fails. */ }

            // Tier 3: Durable D1 dictionary lookup (survives cold colos, evictions, and upstream outages)
            const d1Hit = await getDictEntry(dictDb, { from, to, word });
            if (d1Hit) {
                const now = Date.now();
                const ttl = d1Hit.isStale ? STALE_EDGE_TTL : 7 * DAY;
                const result = {
                    entries: d1Hit.entries,
                    source: d1Hit.source,
                    timestamp: d1Hit.timestamp,
                    expiresAt: now + ttl * SECOND,
                    d1Hit: true,
                    d1Stale: d1Hit.isStale
                };
                scheduleBackground(context, putRegionalCache(regional, cacheUrl, result, ttl));
                scheduleBackground(context, recordDictHit(dictDb, { from, to, word }));
                return result;
            }

            // Tier 4: Live upstream providers + translation fallback
            const lookup = await dictService.fetchWithFallback(word, from, to);
            if (lookup.outcome === 'unavailable') throw new Error('Dictionary providers unavailable');

            const { entries, source } = lookup;
            const timestamp = Date.now();
            const persistable = isPersistableDictLookup(lookup);
            const ttl = persistable ? 7 * DAY : 60;
            const result = { entries, source, timestamp, expiresAt: timestamp + ttl * SECOND };
            scheduleBackground(context, putRegionalCache(regional, cacheUrl, result, ttl));
            if (persistable && dictDb) {
                scheduleBackground(context, upsertDictEntry(dictDb, { from, to, word, entries, source, now: timestamp }));
            }
            return result;
        }, { ttlForData: remaining });
        // The shared lookup has its own deadline. A disconnected caller cannot abort other readers.
        context.waitUntil?.(pending.catch(() => {}));
        const { data: result, cached } = await pending;
        if (!cached && result.d1Stale && dictDb) {
            scheduleBackground(context, coalesceCacheFetch(`dict-refresh:${cacheKey}`, async () => {
                const refreshed = await dictService.fetchWithFallback(word, from, to);
                if (!isPersistableDictLookup(refreshed)) return;
                const refreshedAt = Date.now();
                const freshResult = {
                    entries: refreshed.entries,
                    source: refreshed.source,
                    timestamp: refreshedAt,
                    expiresAt: refreshedAt + 7 * DAY * SECOND
                };
                await Promise.all([
                    upsertDictEntry(dictDb, { from, to, word, entries: refreshed.entries, source: refreshed.source, now: refreshedAt }),
                    putRegionalCache(regional, cacheUrl, freshResult, 7 * DAY),
                    cacheManager.set(cacheKey, freshResult, 7 * DAY)
                ]);
            }));
        }
        const { source, entries, timestamp } = result;
        const ttl = Math.floor(remaining(result));
        const cacheHeader = cached && !entries.length ? 'NEG'
            : cached ? 'HIT'
            : result.regionalHit ? 'HIT-EDGE'
            : result.d1Stale ? 'HIT-D1-STALE'
            : result.d1Hit ? 'HIT-D1'
            : 'MISS';
        return jsonResponse({ word, from, to, source, entries, ...(entries.length ? { timestamp } : {}) }, 200, {
            'X-Cache': cacheHeader,
            'Cache-Control': `public, max-age=${Math.min(DAY, ttl)}, s-maxage=${ttl}`,
            ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt)
        });
    } catch {
        return jsonResponse({ error: 'Dictionary providers unavailable' }, 503, { 'Cache-Control': 'no-store' });
    }
}

export const onRequest = onRequestGet;
