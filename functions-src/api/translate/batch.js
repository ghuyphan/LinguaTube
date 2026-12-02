import { SimpleLRUCache, writeKvJson } from '../../utils/cache-manager.js';
import { TRANSLATION_RATE_LIMIT } from '../../middlewares/rate-limiter.js';
/**
 * Batch Translation API (Cloudflare Function)
 * Translates multiple texts at once for efficiency
 * Route: POST /api/translate/batch
 */

import { jsonResponse, errorResponse, validateBody, sha256, sanitizeLanguage, validateBatchSize, getRequestJson } from '../../utils/utils.js';
import {
    consumeRateLimitUnits,
    getClientIdentifier,
    rateLimitResponse,
    getRateLimitHeaders,
    getTieredConfig
} from '../../middlewares/rate-limiter.js';
import { translateBatch } from '../../providers/lingva.js';
import { validateAuthToken, getUserTier } from '../../middlewares/auth.js';
import { translationsMatchLanguage } from '../../utils/translation-cache.js';

const MAX_BATCH_SIZE = 80;
const BATCH_CACHE_TTL_SECONDS = 3 * 24 * 3600;
const MAX_KV_BATCH_BYTES = 256 * 1024;

// L1 warm-isolate LRU caches backed by L2 Cloudflare KV for full batches
const memPhraseCache = new SimpleLRUCache(1000, 24 * 3600 * 1000);

function getFromMemCache(source, target, text) {
    const key = `${source}:${target}:${text}`;
    return memPhraseCache.get(key) || null;
}

function setInMemCache(source, target, text, translation) {
    if (!text || !translation) return;
    const key = `${source}:${target}:${text}`;
    memPhraseCache.set(key, translation);
}

const memBatchCache = new SimpleLRUCache(200, BATCH_CACHE_TTL_SECONDS * 1000);
const inFlightBatches = new Map();

export async function onRequestPost(context) {
    const { request, env } = context;
    const deadline = Date.now() + 20000;
    try {
        const body = await getRequestJson(context);

        // Schema-based validation for security
        const validation = validateBody(body, {
            texts: { type: 'array', required: true, maxLength: MAX_BATCH_SIZE },
            source: { type: 'string', required: true, maxLength: 5 },
            target: { type: 'string', required: true, maxLength: 5 }
        });
        if (!validation.valid) {
            return jsonResponse({ error: 'Invalid request', details: validation.errors }, 400);
        }

        const texts = body.texts;
        const source = sanitizeLanguage(body.source, ['ja', 'zh', 'ko', 'en', 'vi', 'ru', 'auto']);
        const target = sanitizeLanguage(body.target, ['ja', 'zh', 'ko', 'en', 'vi', 'ru']);

        if (!source || !target) {
            return jsonResponse({ error: 'Invalid source or target language' }, 400);
        }

        // Validate batch size
        const batchValidation = validateBatchSize(texts, MAX_BATCH_SIZE);
        if (!batchValidation.valid) {
            return jsonResponse({ error: batchValidation.error }, 400);
        }

        // Validate individual string items to prevent memory exhaustion & upstream 414s
        for (let i = 0; i < texts.length; i++) {
            const t = texts[i];
            if (typeof t !== 'string') {
                return jsonResponse({ error: `Text at index ${i} must be a string` }, 400);
            }
            if (t.length > 1500) {
                return jsonResponse({ error: `Text at index ${i} exceeds maximum length of 1500 characters` }, 400);
            }
        }

        if (source === target || texts.every(text => !text.trim())) return jsonResponse({ translations: texts });

        // 1. Check Batch-Level Cache (In-Memory first, then KV read fallback)
        // Cache hits incur ZERO rate limit quota deduction!
        let batchKey = null;

        if (texts.length > 0) {
            try {
                const batchSignature = JSON.stringify(texts);
                const batchHash = await sha256(batchSignature);
                batchKey = `trbatch:v2:${source}:${target}:${batchHash}`;

                // Check warm memory cache (0 KV ops, < 0.1ms)
                const memHit = memBatchCache.get(batchKey);
                if (memHit && Array.isArray(memHit) && memHit.length === texts.length) {
                    return jsonResponse({ translations: memHit }, 200, {
                        'X-Cache': 'HIT-MEM'
                    });
                }

                // Check KV read fallback for existing entries
                if (env.TRANSCRIPT_CACHE) {
                    const cachedBatch = await env.TRANSCRIPT_CACHE.get(batchKey, 'json');
                    if (cachedBatch && Array.isArray(cachedBatch.translations) && cachedBatch.translations.length === texts.length) {
                        memBatchCache.set(batchKey, cachedBatch.translations);
                        return jsonResponse({ translations: cachedBatch.translations }, 200, {
                            'X-Cache': 'HIT'
                        });
                    }
                }
            } catch (err) {
                console.warn('[Translate Batch] Batch cache read failed:', err?.message || err);
            }
        }

        // Authorize and meter each miss independently, even when provider work is shared.
        const uniqueTexts = new Set(texts.map(text => text.trim()).filter(Boolean));
        const translationMap = new Map();
        const uncachedTexts = [];
        for (const text of uniqueTexts) {
            const cached = getFromMemCache(source, target, text);
            if (cached) translationMap.set(text, cached);
            else uncachedTexts.push(text);
        }
        const consumeAmount = uncachedTexts.length;
        const authResult = consumeAmount ? await validateAuthToken(request, env, { accessState: 'cached' }) : { valid: false };
        if (authResult.response) return authResult.response;
        const tier = authResult.valid ? getUserTier(authResult.user) : 'anonymous';
        const rateCheck = await consumeRateLimitUnits(
            env.TRANSCRIPT_CACHE, getClientIdentifier(request, authResult),
            getTieredConfig(TRANSLATION_RATE_LIMIT, tier), consumeAmount, context
        );
        if (!rateCheck.allowed) return rateLimitResponse(rateCheck.resetAt);

        // Re-check L1 cache after async KV/auth/rate-limit awaits before starting upstream work
        const warmedBatch = batchKey && memBatchCache.get(batchKey);
        if (warmedBatch && Array.isArray(warmedBatch) && warmedBatch.length === texts.length) {
            return jsonResponse({ translations: warmedBatch }, 200, {
                'X-Cache': 'HIT-MEM',
                ...(consumeAmount ? getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt) : {})
            });
        }

        const existing = batchKey && inFlightBatches.get(batchKey);
        if (existing) {
            return jsonResponse({ translations: await existing }, 200, {
                'X-Cache': 'HIT-INFLIGHT',
                ...(consumeAmount ? getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt) : {})
            });
        }
        const run = async () => {
            // 3. Translate only uncached items
            if (uncachedTexts.length > 0) {
                const batchResults = await translateBatch(uncachedTexts, source, target, { deadline });

                uncachedTexts.forEach((text, i) => {
                    const result = typeof batchResults[i] === 'string' ? batchResults[i].trim() : '';
                    if (!result || /<[\s]*\/?t\b/i.test(result)) return;
                    if (source !== target && result === text.trim()) return;
                    translationMap.set(text, result);
                });
            }

            // Map results back to original text sequence
            let translations = texts.map(text => {
                if (!text || !text.trim()) return text;
                return translationMap.get(text.trim()) || (source === target ? text : null);
            });

            // Reject poisoned batches (e.g. provider returned wrong script) before caching
            const translatable = translations.filter(t => typeof t === 'string' && /\p{L}/u.test(t));
            const matchesTarget = translatable.length < 3 ||
                translationsMatchLanguage(translatable.map(translation => ({ translation })), target);
            if (matchesTarget) {
                for (const [text, result] of translationMap.entries()) {
                    setInMemCache(source, target, text, result);
                }
            } else {
                translations = texts.map(text => (!text || !text.trim()) ? text : null);
            }

            // 4. Persist validated batches to L1 memory + L2 KV (best-effort via waitUntil)
            // Note: Permanent full-transcript caching is handled by Cloudflare R2 via dual-subtitles.js
            const allSucceeded = matchesTarget && translations.every(t => typeof t === 'string' && t.length > 0);
            if (batchKey && allSucceeded) {
                memBatchCache.set(batchKey, translations);
                writeKvJson(env.TRANSCRIPT_CACHE, batchKey, { translations, cachedAt: Date.now() }, {
                    ttlSeconds: BATCH_CACHE_TTL_SECONDS,
                    maxBytes: MAX_KV_BATCH_BYTES,
                    context
                });
            }

            return translations;
        };

        const pending = run();
        if (batchKey && inFlightBatches.size < 100) {
            inFlightBatches.set(batchKey, pending);
        }
        try {
            return jsonResponse({ translations: await pending }, 200, {
                'X-Cache': consumeAmount ? 'MISS' : 'HIT-MEM',
                ...(consumeAmount ? getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt) : {})
            });
        } finally {
            if (inFlightBatches.get(batchKey) === pending) inFlightBatches.delete(batchKey);
        }

    } catch (error) {
        console.error('[Translate Batch] Error:', error);
        return errorResponse(error.message);
    }
}


