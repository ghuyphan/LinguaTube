import { requireVideoEligibility, videoEligibilityEnabled, videoEligibilityFailure } from '../../services/video-metadata.service.js';
/**
 * Batch Tokenization API (Cloudflare Function)
 * Tokenizes multiple texts at once and caches as single entry per video
 * - Reduces KV writes from ~200 to 1 per video
 */

import {
    consumeRateLimit,
    getClientIdentifier,
    rateLimitResponse,
    getRateLimitHeaders,
    getTieredConfig
} from '../../middlewares/rate-limiter.js';
import { validateAuthToken, getUserTier } from '../../middlewares/auth.js';
import {
    sha256,
    jsonResponse,
    handleOptions,
    errorResponse,
    sanitizeVideoId,
    validateBatchSize,
    validateBody,
    getRequestJson,
    SUPPORTED_LEARNING_LANGUAGE_SET
} from '../../utils/utils.js';
import { tokenize, isTokenizerReady, getKuromojiTokenizer, isKuromojiSafeToken } from '../../utils/tokenizer.js';
import { SimpleLRUCache, writeKvJson } from '../../utils/cache-manager.js';

// Tiered rate limiting - anonymous: 60/hr, free: 150/hr, pro: 1500/hr, premium: 2000/hr
const RATE_LIMIT_CONFIG = {
    max: { anonymous: 60, free: 150, pro: 1500, premium: 2000 },
    windowSeconds: 3600,
    keyPrefix: 'tokenize'
};
const MAX_BATCH_SIZE = 800;
const TOKEN_CACHE_TTL_SECONDS = 7 * 24 * 3600;
const MAX_KV_CACHE_BYTES = 2 * 1024 * 1024;

// L1 warm-isolate LRU cache (0ms) backed by L2 Cloudflare KV (7-day TTL)
const MAX_MEM_BATCH_VIDEOS = 100;
const memTokenBatchCache = new SimpleLRUCache(MAX_MEM_BATCH_VIDEOS, TOKEN_CACHE_TTL_SECONDS * 1000);
const inFlightBatches = new Map();

function isValidTokensArray(tokens, expectedLength) {
    if (!Array.isArray(tokens) || tokens.length !== expectedLength) return false;
    for (let i = 0; i < tokens.length; i++) {
        if (!Array.isArray(tokens[i])) return false;
        for (const t of tokens[i]) {
            if (!t || typeof t.surface !== 'string') return false;
        }
    }
    return true;
}

export async function onRequest(context) {
    const { request, params, env } = context;
    const lang = params.lang;
    const strict = videoEligibilityEnabled(env);
    const cacheControl = strict ? 'private, no-store' : 'public, max-age=604800';
    const TOKEN_CACHE = env.TRANSCRIPT_CACHE;

    if (request.signal?.aborted) {
        return new Response(JSON.stringify({ error: 'Request aborted' }), {
            status: 499,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    if (request.method === 'OPTIONS') {
        return handleOptions(['POST', 'OPTIONS']);
    }

    if (!SUPPORTED_LEARNING_LANGUAGE_SET.has(lang)) {
        return jsonResponse(
            { error: `Language "${lang}" not supported` },
            400
        );
    }

    if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    try {
        const body = await getRequestJson(context).catch(() => null);

        // Schema-based validation for security
        const validation = validateBody(body, {
            videoId: { type: 'string', required: true, maxLength: 20 },
            texts: { type: 'array', required: true, maxLength: MAX_BATCH_SIZE }
        });
        if (!validation.valid) {
            return jsonResponse({ error: 'Invalid request', details: validation.errors }, 400);
        }

        const videoId = sanitizeVideoId(body.videoId);
        const texts = body.texts;

        // Validate batch size
        const batchValidation = validateBatchSize(texts, MAX_BATCH_SIZE);
        if (!batchValidation.valid) {
            return jsonResponse({ error: batchValidation.error }, 400);
        }

        // Validate individual string items to protect Worker memory during tokenization
        for (let i = 0; i < texts.length; i++) {
            const t = texts[i];
            if (typeof t !== 'string') {
                return jsonResponse({ error: `Text at index ${i} must be a string` }, 400);
            }
            if (t.length > 2000) {
                return jsonResponse({ error: `Text at index ${i} exceeds maximum length of 2000 characters` }, 400);
            }
        }

        if (!videoId) {
            return jsonResponse({ error: 'Missing or invalid "videoId"' }, 400);
        }

        if (request.signal?.aborted) {
            return new Response(JSON.stringify({ error: 'Request aborted' }), {
                status: 499,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        if (strict && texts.reduce((characters, text) => characters + text.length, 0) > 64000) {
            return jsonResponse({ error: 'Tokenization batch is too large' }, 413);
        }

        const textsHash = await sha256(JSON.stringify(texts));
        let assetGeneration = 0;
        let rateCheck = null;
        let tier = 'anonymous';

        if (strict) {
            // Rate-limit BEFORE eligibility checks so callers cannot burn YouTube API quota.
            const authResult = await validateAuthToken(request, env, { accessState: 'cached' });
            if (authResult.response) return authResult.response;
            tier = authResult.valid ? getUserTier(authResult.user) : 'anonymous';
            const rateLimitConfig = getTieredConfig(RATE_LIMIT_CONFIG, tier);
            rateCheck = await consumeRateLimit(TOKEN_CACHE, getClientIdentifier(request, authResult), rateLimitConfig, context);
            if (!rateCheck.allowed) return rateLimitResponse(rateCheck.resetAt);

            const eligibility = await requireVideoEligibility(context, videoId);
            assetGeneration = eligibility?.assets?.generation ?? 0;
        }

        // Check cache - include hash of texts & generation to differentiate subtitle versions
        const cacheKey = `tokens:${lang === 'ja' ? 'v8' : 'v7'}:${lang}:${videoId}:g${assetGeneration}:${textsHash}`;

        // 1. Check warm in-memory cache (0 KV ops, < 0.1ms) — never serve fallback entries
        const memHit = memTokenBatchCache.get(cacheKey);
        if (memHit) {
            if (memHit.isFallback || !isValidTokensArray(memHit.tokens, texts.length)) {
                memTokenBatchCache.delete(cacheKey);
            } else {
                return jsonResponse(memHit, 200, {
                    'Cache-Control': cacheControl,
                    'X-Cache': 'HIT-MEM'
                });
            }
        }

        // 2. Check KV cache before running CPU-heavy tokenization
        if (TOKEN_CACHE && !request.signal?.aborted) {
            try {
                const cached = await TOKEN_CACHE.get(cacheKey, 'json');
                if (cached && !cached.isFallback && isValidTokensArray(cached.tokens, texts.length)) {
                    console.log(`[Tokenize Batch] Cache hit for ${videoId} (hash: ${textsHash})`);
                    const entry = { ...cached, cachedAt: Date.now() };
                    memTokenBatchCache.set(cacheKey, entry);
                    return jsonResponse(entry, 200, {
                        'Cache-Control': cacheControl,
                        'X-Cache': 'HIT'
                    });
                } else if (cached && !cached.isFallback) {
                    console.log(`[Tokenize Batch] Cache mismatch or corrupt for ${videoId}`);
                }
            } catch {
                // Cache read failed, continue
            }
        }

        // 3. Cache MISS (non-strict): Check auth and consume per-caller rate limit quota
        if (!rateCheck) {
            const authResult = await validateAuthToken(request, env, { accessState: 'cached' });
            if (authResult.response) return authResult.response;
            tier = authResult.valid ? getUserTier(authResult.user) : 'anonymous';
            const rateLimitConfig = getTieredConfig(RATE_LIMIT_CONFIG, tier);
            rateCheck = await consumeRateLimit(TOKEN_CACHE, getClientIdentifier(request, authResult), rateLimitConfig, context);
            if (!rateCheck.allowed) return rateLimitResponse(rateCheck.resetAt);
        }

        if (request.signal?.aborted) {
            return new Response(JSON.stringify({ error: 'Request aborted' }), {
                status: 499,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // 4. Re-check L1 cache after async KV/auth/rate-limit awaits, then deduplicate in-flight work
        const warmedHit = memTokenBatchCache.get(cacheKey);
        if (warmedHit && !warmedHit.isFallback && isValidTokensArray(warmedHit.tokens, texts.length)) {
            return jsonResponse(warmedHit, 200, {
                'Cache-Control': cacheControl,
                'X-Cache': 'HIT-MEM',
                ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt)
            });
        }

        let inFlight = inFlightBatches.get(cacheKey);
        if (!inFlight) {
            if (inFlightBatches.size >= 8) {
                return jsonResponse({ error: 'Tokenizer busy' }, 503, { 'Retry-After': '2' });
            }
            inFlight = (async () => {
                console.log(`[Tokenize Batch] Tokenizing ${texts.length} texts for ${videoId} (${lang}) [tier: ${tier}]`);

                const tokenOpts = { assets: env?.ASSETS, requestUrl: request.url };
                if (lang === 'ja') {
                    let timer;
                    try {
                        tokenOpts.kuromojiTokenizer = await Promise.race([
                            getKuromojiTokenizer(tokenOpts),
                            new Promise(resolve => { timer = setTimeout(() => resolve(null), 10000); })
                        ]).catch(() => null);
                    } finally {
                        if (timer) clearTimeout(timer);
                    }
                }
                const allTokens = await Promise.all(
                    texts.map(text => tokenize(text, lang, tokenOpts))
                );
                const missingJaPos = lang === 'ja' && allTokens.some(line =>
                    line.some(t => isKuromojiSafeToken(t) && !t.partOfSpeech)
                );
                const isFallback = !isTokenizerReady(lang) || missingJaPos;

                const computed = {
                    tokens: allTokens,
                    cachedAt: Date.now(),
                    isFallback
                };

                if (!isFallback && isValidTokensArray(computed.tokens, texts.length)) {
                    memTokenBatchCache.set(cacheKey, computed);
                    writeKvJson(TOKEN_CACHE, cacheKey, computed, {
                        ttlSeconds: TOKEN_CACHE_TTL_SECONDS,
                        maxBytes: MAX_KV_CACHE_BYTES,
                        context
                    });
                }

                return computed;
            })();
            inFlightBatches.set(cacheKey, inFlight);
            inFlight.finally(() => {
                if (inFlightBatches.get(cacheKey) === inFlight) {
                    inFlightBatches.delete(cacheKey);
                }
            }).catch(() => {});
        }

        const result = await inFlight;
        if (request.signal?.aborted) {
            return new Response(JSON.stringify({ error: 'Request aborted' }), {
                status: 499,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return jsonResponse(result, 200, {
            'Cache-Control': result.isFallback ? 'no-store' : cacheControl,
            ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt)
        });

    } catch (error) {
        const failure = videoEligibilityFailure(error, jsonResponse);
        if (failure) return failure;
        console.error(`[Tokenize Batch ${lang.toUpperCase()}] Error:`, error);
        return errorResponse(error.message);
    }
}

