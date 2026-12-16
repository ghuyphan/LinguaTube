/**
 * Ephemeral Reading Batch Tokenization API (Cloudflare Pages Function)
 * Route: POST /api/tokenize-reading/:lang
 *
 * Mode 2 (Light Novel / Web Article Reading):
 * - No YouTube videoId or video eligibility requirement.
 * - Zero KV reads/writes and zero warm-isolate token caching.
 * - Always responds with Cache-Control: private, no-store.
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
    jsonResponse,
    handleOptions,
    errorResponse,
    getRequestJson,
    sha256,
    SUPPORTED_LEARNING_LANGUAGE_SET
} from '../../utils/utils.js';
import { getEdgeCacheJson, putEdgeCacheJson } from '../../utils/edge-cache.js';
import { tokenize, isTokenizerReady, getKuromojiTokenizer, isKuromojiSafeToken } from '../../utils/tokenizer.js';

const RATE_LIMIT_CONFIG = {
    max: { anonymous: 40, free: 120, pro: 600, premium: 1500 },
    windowSeconds: 3600,
    keyPrefix: 'tokenize-reading'
};

const MAX_BATCH_SIZE = 60;
const MAX_ITEM_LENGTH = 1500;
const MAX_TOTAL_CHARS = 16000;
const MAX_IN_FLIGHT = 8;
const EDGE_CACHE_TTL_SECONDS = 30 * 24 * 3600;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

let inFlightRequests = 0;

export async function onRequest(context) {
    const { request, params, env } = context;
    const lang = params?.lang;
    const reply = (data, status = 200, extra = {}) =>
        jsonResponse(data, status, { ...PRIVATE_NO_STORE, ...extra }, request);

    if (request.signal?.aborted) return reply({ error: 'Request aborted' }, 499);
    if (request.method === 'OPTIONS') return handleOptions(['POST', 'OPTIONS'], request);
    if (!SUPPORTED_LEARNING_LANGUAGE_SET.has(lang)) return reply({ error: `Language "${lang}" not supported` }, 400);
    if (request.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);

    try {
        const body = await getRequestJson(context).catch(() => null);
        const texts = body?.texts;
        if (!Array.isArray(texts) || texts.length === 0) {
            return reply({ error: 'Invalid request: non-empty "texts" array is required' }, 400);
        }
        if (texts.length > MAX_BATCH_SIZE) {
            return reply({ error: `Too many items (max ${MAX_BATCH_SIZE})` }, 413);
        }

        let totalChars = 0;
        for (let i = 0; i < texts.length; i++) {
            const t = texts[i];
            if (typeof t !== 'string') return reply({ error: `Text at index ${i} must be a string` }, 400);
            if (t.length > MAX_ITEM_LENGTH) {
                return reply({ error: `Text at index ${i} exceeds maximum length of ${MAX_ITEM_LENGTH} characters` }, 400);
            }
            totalChars += t.length;
            if (totalChars > MAX_TOTAL_CHARS) {
                return reply({ error: `Tokenization batch exceeds maximum size of ${MAX_TOTAL_CHARS} characters` }, 413);
            }
        }

        const cacheKey = `reading-tok/v1/${lang}/${await sha256(JSON.stringify(texts))}`;
        const cached = await getEdgeCacheJson(cacheKey);
        if (cached && Array.isArray(cached.tokens) && cached.tokens.length === texts.length) {
            return reply(cached, 200, { 'X-Cache': 'HIT' });
        }

        const authResult = await validateAuthToken(request, env, { accessState: 'cached' });
        if (authResult.response) return authResult.response;
        const tier = authResult.valid ? getUserTier(authResult.user) : 'anonymous';
        const rateCheck = await consumeRateLimit(
            null,
            getClientIdentifier(request, authResult),
            getTieredConfig(RATE_LIMIT_CONFIG, tier),
            context
        );
        if (!rateCheck.allowed) return rateLimitResponse(rateCheck.resetAt);
        if (request.signal?.aborted) return reply({ error: 'Request aborted' }, 499);

        if (inFlightRequests >= MAX_IN_FLIGHT) {
            return reply({ error: 'Tokenizer busy' }, 503, { 'Retry-After': '2' });
        }

        inFlightRequests += 1;
        try {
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

            const allTokens = await Promise.all(texts.map(text => tokenize(text, lang, tokenOpts)));
            if (request.signal?.aborted) return reply({ error: 'Request aborted' }, 499);

            const missingJaPos = lang === 'ja' && allTokens.some(line =>
                line.some(t => isKuromojiSafeToken(t) && !t.partOfSpeech)
            );
            const isFallback = !isTokenizerReady(lang) || missingJaPos;
            const payload = { tokens: allTokens, isFallback };
            if (!isFallback) {
                putEdgeCacheJson(cacheKey, payload, EDGE_CACHE_TTL_SECONDS, context);
            }
            return reply(
                payload,
                200,
                { 'X-Cache': 'MISS', ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt) }
            );
        } finally {
            inFlightRequests = Math.max(0, inFlightRequests - 1);
        }
    } catch (error) {
        console.error(`[Tokenize Reading ${String(lang).toUpperCase()}] Error:`, error);
        return errorResponse(error.message);
    }
}
