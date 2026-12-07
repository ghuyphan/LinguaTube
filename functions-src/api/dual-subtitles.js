import { requireVideoEligibility, videoEligibilityEnabled, videoEligibilityFailure } from '../services/video-metadata.service.js';
/**
 * Dual Subtitles API
 * Generates and caches dual subtitles for a video
 * Route: POST /api/dual-subtitles
 */

import { jsonResponse, errorResponse, validateBody, logError, sanitizeVideoId, sanitizeLanguage, sha256, getRequestJson } from '../utils/utils.js';
import {
    consumeRateLimit,
    consumeRateLimitUnits,
    getClientIdentifier,
    rateLimitResponse,
    getRateLimitHeaders,
    getTieredConfig,
    TRANSLATION_RATE_LIMIT
} from '../middlewares/rate-limiter.js';
import { validateAuthToken, getUserTier } from '../middlewares/auth.js';
import { translateBatch } from '../providers/lingva.js';
import { getTranslation, saveTranslation, recordTranslation, translationsMatchLanguage, SUPPORTED_TRANSLATION_TARGETS } from '../utils/translation-cache.js';
import { getTranscriptFromR2 } from '../data/transcript-r2.js';
import { SimpleLRUCache } from '../utils/cache-manager.js';

// Tiered rate limiting - anonymous: 5/hr, free: 15/hr, pro: 60/hr, premium: 120/hr
const RATE_LIMIT_CONFIG = {
    max: { anonymous: 5, free: 15, pro: 60, premium: 120 },
    windowSeconds: 3600,
    keyPrefix: 'dual-subs'
};

const READ_RATE_LIMIT = { max: 60, windowSeconds: 60, keyPrefix: 'dual-subs-read' };

function consumeSubtitleRead(context) {
    return consumeRateLimit(context.env.TRANSCRIPT_CACHE, getClientIdentifier(context.request), READ_RATE_LIMIT, context);
}

// Batch size optimized for Lingva/GTX chunking with Workers Paid CPU headroom
const BATCH_SIZE = 40;
const TIMEOUT_MS = 25000; // 25s total timeout (CF limit is 30s)
const QUALITY_THRESHOLD = 0.8; // 80% success rate required for caching

// Short negative cache (20s) for R2 translation misses across warm isolates
const memDualMissCache = new SimpleLRUCache(500, 20 * 1000);
const dualMissKey = (videoId, generation, sourceLang, targetLang) =>
    `${videoId}:${generation ?? ''}:${sourceLang}:${targetLang}`;

// Cache-Control headers
const CACHE_HEADERS = {
    HIT: 'private, max-age=86400, stale-while-revalidate=3600',  // 24h + 1h SWR
    FRESH: 'private, max-age=3600',                               // 1h for fresh translations
    PARTIAL: 'no-store'                                          // Don't cache partial/failed
};

export async function onRequestGet(context) {
    const { request, env } = context;
    try {
        const url = new URL(request.url);
        const videoId = url.searchParams.get('videoId');
        const rawSourceLang = url.searchParams.get('sourceLang') || url.searchParams.get('source');
        const rawTargetLang = url.searchParams.get('targetLang') || url.searchParams.get('target');

        const cleanVideoId = sanitizeVideoId(videoId);
        const sourceLang = sanitizeLanguage(rawSourceLang);
        const targetLang = sanitizeLanguage(rawTargetLang, SUPPORTED_TRANSLATION_TARGETS);

        if (!cleanVideoId || !sourceLang || !targetLang) {
            return jsonResponse({ error: 'Missing or invalid parameters' }, 400);
        }

        const readQuota = await consumeSubtitleRead(context);
        if (!readQuota.allowed) return rateLimitResponse(readQuota.resetAt);

        const assets = videoEligibilityEnabled(env)
            ? (await requireVideoEligibility(context, cleanVideoId)).assets : null;
        const missKey = dualMissKey(cleanVideoId, assets?.generation, sourceLang, targetLang);
        if (memDualMissCache.get(missKey)) {
            return jsonResponse({
                videoId: cleanVideoId,
                sourceLang,
                targetLang,
                segments: [],
                cached: false
            }, 200, { 'Cache-Control': 'no-store' });
        }
        const r2 = assets ? assets.bucket : env.TRANSCRIPT_STORAGE;
        const cached = await getTranslation(r2, cleanVideoId, sourceLang, targetLang);
        if (cached) {
            return jsonResponse({
                videoId: cleanVideoId,
                sourceLang,
                targetLang,
                segments: cached.segments,
                cached: true,
                quality: cached.quality || 100,
                timestamp: cached.timestamp
            }, 200, { 'Cache-Control': videoEligibilityEnabled(env) ? 'private, no-store' : CACHE_HEADERS.HIT });
        }

        if (r2) memDualMissCache.set(missKey, true);
        return jsonResponse({
            videoId: cleanVideoId,
            sourceLang,
            targetLang,
            segments: [],
            cached: false
        }, 200, { 'Cache-Control': 'no-store' });
    } catch (error) {
        const failure = videoEligibilityFailure(error, jsonResponse);
        if (failure) return failure;
        logError('Dual Subtitles GET', error);
        return errorResponse('Failed to check dual subtitles cache', 500);
    }
}

export async function onRequestPost(context) {
    let body;
    try { body = await getRequestJson(context); }
    catch { return jsonResponse({ error: 'Invalid JSON body' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return jsonResponse({ error: 'Invalid request' }, 400);
    return handlePost(context, body);
}

async function persistTranslatedSegments({ env, r2, db, waitUntil, videoId, generation, sourceLang, targetLang, segments, quality, canonicalSegments = null }) {
    memDualMissCache.delete(dualMissKey(videoId, generation, sourceLang, targetLang));
    const persist = async () => {
        const saved = await saveTranslation(r2, videoId, sourceLang, targetLang, segments, quality, 'lingva', {
            requireCanonical: true,
            canonicalSegments,
            gzip: env.TRANSLATION_GZIP_WRITES === 'true',
            compact: env.TRANSLATION_COMPACT_WRITES === 'true'
        });
        if (saved?.validCount && db) await recordTranslation(db, videoId, sourceLang, targetLang, saved.validCount);
    };
    if (waitUntil) waitUntil(persist().catch(() => {}));
    else await persist();
}

async function coalesceTranslation(_stampedeKey, task) {
    return await task();
}

const TRANSLATABLE_REGEX = /[\p{L}\p{N}]/u;

function canonicalCueKey(seg, idx) {
    return JSON.stringify([
        Number.isFinite(seg?.start) ? Math.round(seg.start * 1000) : `idx:${idx}`,
        seg?.text || ''
    ]);
}

async function handleChunkPost(context, { env, request, r2, db, waitUntil, cleanVideoId, sourceLang, targetLang, assets, chunkIndex, chunkSize, forceRefresh }) {
    const canonicalTrack = await getTranscriptFromR2(r2, cleanVideoId, sourceLang);
    const canonicalSegments = canonicalTrack?.segments || null;
    if (!canonicalSegments) {
        return jsonResponse({ error: 'Canonical transcript not found in storage', code: 'CANONICAL_NOT_FOUND' }, 404, { 'Cache-Control': 'no-store' });
    }

    const offset = chunkIndex * chunkSize;
    const totalSegments = canonicalSegments.length;
    const chunkBase = canonicalSegments.slice(offset, offset + chunkSize);
    if (!chunkBase.length) {
        return jsonResponse({
            videoId: cleanVideoId,
            sourceLang,
            targetLang,
            segments: [],
            chunkIndex,
            chunkSize,
            offset,
            totalSegments,
            cached: true,
            quality: 100,
            timestamp: Date.now()
        }, 200, { 'Cache-Control': videoEligibilityEnabled(env) ? 'private, no-store' : CACHE_HEADERS.HIT });
    }

    // Check existing R2 translation cache for this slice
    const existingMap = new Map();
    let cachedTimestamp = Date.now();
    if (!forceRefresh) {
        const cached = await getTranslation(r2, cleanVideoId, sourceLang, targetLang);
        if (cached?.segments?.length) {
            cachedTimestamp = cached.timestamp || cachedTimestamp;
            cached.segments.forEach((seg, idx) => {
                const tr = typeof seg?.translation === 'string' ? seg.translation.trim() : '';
                if (tr && (sourceLang === targetLang || tr !== (seg?.text || '').trim())) {
                    existingMap.set(canonicalCueKey(seg, idx), tr);
                }
            });
        }
    }

    const prefilled = chunkBase.map((seg, i) => {
        const key = canonicalCueKey(seg, offset + i);
        const existing = existingMap.get(key) || null;
        const text = typeof seg?.text === 'string' ? seg.text : '';
        const nonTranslatable = !TRANSLATABLE_REGEX.test(text.trim());
        const translation = existing || (sourceLang === targetLang ? text : (nonTranslatable ? text : null));
        return {
            start: seg.start,
            duration: seg.duration,
            text,
            translation
        };
    });

    const missingIndices = [];
    for (let i = 0; i < prefilled.length; i++) {
        if (!prefilled[i].translation && TRANSLATABLE_REGEX.test(prefilled[i].text.trim())) {
            missingIndices.push(i);
        }
    }

    if (missingIndices.length === 0) {
        return jsonResponse({
            videoId: cleanVideoId,
            sourceLang,
            targetLang,
            segments: prefilled,
            chunkIndex,
            chunkSize,
            offset,
            totalSegments,
            cached: true,
            quality: 100,
            timestamp: cachedTimestamp
        }, 200, { 'Cache-Control': videoEligibilityEnabled(env) ? 'private, no-store' : CACHE_HEADERS.HIT });
    }

    // Auth & unit-based rate limit (mirrors /api/translate/batch so full videos don't hit legacy 5/hr request cap)
    const authResult = await validateAuthToken(request, env, { accessState: 'cached' });
    if (authResult.response) return authResult.response;
    const tier = authResult.valid ? getUserTier(authResult.user) : 'anonymous';
    const clientId = getClientIdentifier(request, authResult);
    const rateCheck = await consumeRateLimitUnits(
        env.TRANSCRIPT_CACHE,
        clientId,
        getTieredConfig(TRANSLATION_RATE_LIMIT, tier),
        missingIndices.length,
        context
    );
    if (!rateCheck.allowed) {
        return rateLimitResponse(rateCheck.resetAt);
    }

    // Coalesce concurrent upstream translations for the same canonical chunk
    const stampedeKey = await sha256(JSON.stringify([
        cleanVideoId, assets?.generation, sourceLang, targetLang, 'chunk', offset, chunkSize, Boolean(forceRefresh)
    ]));
    const result = await coalesceTranslation(stampedeKey, async () => {
        const startTime = Date.now();
        const translatedMissing = await translateBatch(
            missingIndices.map(idx => prefilled[idx].text),
            sourceLang,
            targetLang,
            { deadline: startTime + TIMEOUT_MS, maxSubrequests: 28 }
        );

        const resultSegments = prefilled.map(seg => ({ ...seg }));
        const failedIndices = [];
        missingIndices.forEach((segIdx, pos) => {
            const tr = typeof translatedMissing[pos] === 'string' ? translatedMissing[pos].trim() : '';
            const isValid = tr && !/<[\s]*\/?t\b/i.test(tr) && (sourceLang === targetLang || tr !== resultSegments[segIdx].text.trim());
            if (isValid) resultSegments[segIdx].translation = tr;
            else failedIndices.push(segIdx);
        });

        const translatableSegments = resultSegments.filter(s => TRANSLATABLE_REGEX.test((s.text || '').trim()));
        const translatedNow = translatableSegments.filter(s => s.translation);
        const matchesTarget = translatedNow.length < 3 || translationsMatchLanguage(translatedNow, targetLang);
        if (!matchesTarget) {
            missingIndices.forEach(segIdx => {
                resultSegments[segIdx].translation = null;
                if (!failedIndices.includes(segIdx)) failedIndices.push(segIdx);
            });
        }
        const successCount = translatableSegments.filter(s => s.translation).length;
        const successRate = translatableSegments.length > 0 ? successCount / translatableSegments.length : 1;
        const quality = Math.round(successRate * 100);
        const shouldCache = matchesTarget && successRate >= QUALITY_THRESHOLD;

        if (shouldCache) {
            await persistTranslatedSegments({ env, r2, db, waitUntil, videoId: cleanVideoId, generation: assets?.generation, sourceLang, targetLang, segments: resultSegments, quality, canonicalSegments });
        }

        const response = {
            videoId: cleanVideoId,
            sourceLang,
            targetLang,
            segments: resultSegments,
            chunkIndex,
            chunkSize,
            offset,
            totalSegments,
            cached: false,
            quality,
            failedSegments: failedIndices.length,
            timestamp: Date.now()
        };
        if (failedIndices.length > 0 && failedIndices.length <= 20) response.failedIndices = failedIndices;
        return { response, cacheControl: shouldCache ? CACHE_HEADERS.FRESH : CACHE_HEADERS.PARTIAL };
    });

    if (!result) return jsonResponse({ error: 'Subtitle translation busy' }, 503, { 'Retry-After': '2' });
    return jsonResponse(result.response, 200, {
        'Cache-Control': videoEligibilityEnabled(env) ? 'private, no-store' : result.cacheControl,
        ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt)
    });
}

async function handlePost(context, body) {
    const { request, env } = context;
    const waitUntil = context.waitUntil?.bind(context);
    let cleanVideoId = null;
    let sourceLang = null;
    let targetLang = null;

    try {

        const isOnlyCache = Boolean(body?.onlyCache);
        const isChunkRequest = body?.chunkIndex !== undefined && body?.chunkIndex !== null;

        // Schema-based validation for security
        const validation = validateBody(body, {
            videoId: { type: 'string', required: true, maxLength: 20 },
            sourceLang: { type: 'string', required: true, maxLength: 5 },
            targetLang: { type: 'string', required: true, maxLength: 5 },
            segments: { type: 'array', required: !isOnlyCache && !isChunkRequest, maxLength: 2500 },
            chunkIndex: { type: 'number', required: false },
            chunkSize: { type: 'number', required: false },
            forceRefresh: { type: 'boolean', required: false },
            onlyCache: { type: 'boolean', required: false },
            saveOnly: { type: 'boolean', required: false },
            onlySave: { type: 'boolean', required: false }
        });
        if (!validation.valid) {
            return jsonResponse({ error: 'Invalid request', details: validation.errors }, 400);
        }

        const { videoId, sourceLang: rawSourceLang, targetLang: rawTargetLang, segments, chunkIndex, chunkSize, forceRefresh, onlyCache, saveOnly, onlySave } = body;
        cleanVideoId = sanitizeVideoId(videoId);
        sourceLang = sanitizeLanguage(rawSourceLang);
        targetLang = sanitizeLanguage(rawTargetLang, SUPPORTED_TRANSLATION_TARGETS);

        if (!cleanVideoId || !sourceLang || !targetLang) {
            return jsonResponse({ error: 'Invalid video ID or language format' }, 400);
        }

        if (isChunkRequest) {
            if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > 5000) {
                return jsonResponse({ error: 'Invalid chunkIndex' }, 400);
            }
            if (chunkSize !== undefined && (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > BATCH_SIZE)) {
                return jsonResponse({ error: `Invalid chunkSize (1-${BATCH_SIZE})` }, 400);
            }
        }

        if (!onlyCache && !isChunkRequest && segments.some(seg => !seg || typeof seg.text !== 'string' || seg.text.length > 1500 ||
            typeof seg.start !== 'number' || !Number.isFinite(seg.start) || seg.start < 0 ||
            typeof seg.duration !== 'number' || !Number.isFinite(seg.duration) || seg.duration < 0 ||
            (seg.translation != null && (typeof seg.translation !== 'string' || seg.translation.length > 5000)))) {
            return jsonResponse({ error: 'Invalid subtitle cue' }, 400);
        }

        if (!saveOnly && !onlySave) {
            const readQuota = await consumeSubtitleRead(context);
            if (!readQuota.allowed) return rateLimitResponse(readQuota.resetAt);
        }

        const assets = videoEligibilityEnabled(env)
            ? (await requireVideoEligibility(context, cleanVideoId)).assets : null;
        const r2 = assets ? assets.bucket : env.TRANSCRIPT_STORAGE;
        const db = env.VOCAB_DB;

        // Server-side canonical chunk mode: translates fixed R2 transcript slices and persists verified translations to R2
        if (isChunkRequest && !onlyCache && !saveOnly && !onlySave) {
            return await handleChunkPost(context, {
                env,
                request,
                r2,
                db,
                waitUntil,
                cleanVideoId,
                sourceLang,
                targetLang,
                assets,
                chunkIndex,
                chunkSize: chunkSize ?? BATCH_SIZE,
                forceRefresh
            });
        }

        // 1. Check Cache (skip if forceRefresh or saveOnly)
        if (!forceRefresh && !saveOnly && !onlySave) {
            const cached = await getTranslation(r2, cleanVideoId, sourceLang, targetLang);
            if (cached) {
                return jsonResponse({
                    videoId: cleanVideoId,
                    sourceLang,
                    targetLang,
                    segments: cached.segments,
                    cached: true,
                    quality: cached.quality || 100,
                    timestamp: cached.timestamp
                }, 200, { 'Cache-Control': videoEligibilityEnabled(env) ? 'private, no-store' : CACHE_HEADERS.HIT });
            }
        }

        // 1.5. If onlyCache is requested and no cache found, return early
        if (onlyCache) {
            return jsonResponse({
                videoId: cleanVideoId,
                sourceLang,
                targetLang,
                segments: [],
                cached: false
            }, 200, { 'Cache-Control': 'no-store' });
        }

        // 2. Auth & Rate Limit
        const authResult = await validateAuthToken(request, env, { accessState: 'cached' });
        if (authResult.response) return authResult.response;
        if (saveOnly || onlySave) {
            if (!authResult.valid) {
                return jsonResponse({ error: 'Authentication required to save subtitles' }, 401);
            }
            // Compatibility acknowledgement for clients that already keep their own translations.
            return jsonResponse({ success: true, videoId: cleanVideoId, sourceLang, targetLang,
                saved: false, cached: false }, 200, { 'Cache-Control': 'no-store' });
        }

        const tier = authResult.valid ? getUserTier(authResult.user) : 'anonymous';
        const rateLimitConfig = getTieredConfig(RATE_LIMIT_CONFIG, tier);
        const clientId = getClientIdentifier(request, authResult);
        const rateCheck = await consumeRateLimit(env.TRANSCRIPT_CACHE, clientId, rateLimitConfig, context);
        if (!rateCheck.allowed) {
            return rateLimitResponse(rateCheck.resetAt);
        }

        // Live full-transcript translation guard: prevent Cloudflare Worker timeouts on large payloads
        if (segments.length > BATCH_SIZE) {
            return jsonResponse({
                error: `Live translation in /api/dual-subtitles is capped at ${BATCH_SIZE} cues to avoid worker timeouts. Stream upcoming cues via /api/translate/batch.`,
                maxBatchSize: BATCH_SIZE
            }, 400);
        }

        // Coalesce concurrent upstream translation work across callers after auth/rate-limit checks
        const stampedeKey = await sha256(JSON.stringify([cleanVideoId, assets?.generation, sourceLang, targetLang, segments, Boolean(forceRefresh)]));
        const result = await coalesceTranslation(stampedeKey, async () => {
            const translatedTexts = await translateBatch(segments.map(s => s.text), sourceLang, targetLang, {
                deadline: Date.now() + TIMEOUT_MS
            });
            const failedIndices = [];
            const resultSegments = segments.map((seg, i) => {
                const tr = typeof translatedTexts[i] === 'string' ? translatedTexts[i].trim() : '';
                const isValid = tr && !/<[\s]*\/?t\b/i.test(tr) && (sourceLang === targetLang || tr !== (seg.text || '').trim());
                if (!isValid) failedIndices.push(i);
                return { ...seg, translation: isValid ? tr : null };
            });

            const successCount = resultSegments.filter(s => s.translation).length;
            const successRate = resultSegments.length > 0 ? successCount / resultSegments.length : 1;
            const quality = Math.round(successRate * 100);
            const shouldCache = successRate >= QUALITY_THRESHOLD;

            if (shouldCache) {
                await persistTranslatedSegments({ env, r2, db, waitUntil, videoId: cleanVideoId, generation: assets?.generation, sourceLang, targetLang, segments: resultSegments, quality });
            }

            const response = {
                videoId: cleanVideoId,
                sourceLang,
                targetLang,
                segments: resultSegments,
                cached: false,
                quality,
                failedSegments: failedIndices.length,
                timestamp: Date.now()
            };
            if (failedIndices.length > 0 && failedIndices.length <= 20) response.failedIndices = failedIndices;
            return { response, cacheControl: shouldCache ? CACHE_HEADERS.FRESH : CACHE_HEADERS.PARTIAL };
        });

        if (!result) return jsonResponse({ error: 'Subtitle translation busy' }, 503, { 'Retry-After': '2' });
        return jsonResponse(result.response, 200, {
            'Cache-Control': videoEligibilityEnabled(env) ? 'private, no-store' : result.cacheControl,
            ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt)
        });

    } catch (error) {
        const failure = videoEligibilityFailure(error, jsonResponse);
        if (failure) return failure;
        logError('Dual Subtitles', error);
        return errorResponse(error.message);
    }
}

