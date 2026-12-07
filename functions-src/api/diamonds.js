/**
 * Diamond Credits API (Cloudflare Function)
 * Returns current diamond status, max diamonds, next regeneration timestamp, and interval.
 */

import { validateAuthToken } from '../middlewares/auth.js';
import { getClientIdentifier, consumeRateLimit, rateLimitResponse } from '../middlewares/rate-limiter.js';
import { CacheManager } from '../utils/cache-manager.js';
import { DiamondService } from '../services/diamond.service.js';
import { jsonResponse, handleOptions } from '../utils/utils.js';

const RATE_LIMIT_CONFIG = {
    max: 60,
    windowSeconds: 60,
    keyPrefix: 'diamonds_api'
};

export async function onRequestGet(context) {
    const { request, env } = context;

    try {
        const authResult = await validateAuthToken(request, env);
        if (authResult.response) return authResult.response;
        const clientId = getClientIdentifier(request, authResult);
        const user = authResult.valid ? authResult.user : null;

        const cache = env.TRANSCRIPT_CACHE;
        const rateCheck = await consumeRateLimit(cache, clientId, RATE_LIMIT_CONFIG, context);
        if (!rateCheck.allowed) {
            return rateLimitResponse(rateCheck.resetAt);
        }

        const cacheManager = new CacheManager(cache);
        const diamondService = new DiamondService(cacheManager);

        const status = await diamondService.getDiamonds(clientId, user, env, context);

        return jsonResponse({
            success: true,
            diamonds: status.diamonds,
            maxDiamonds: status.maxDiamonds,
            nextRegenAt: status.nextRegenAt,
            regenIntervalMs: status.regenIntervalMs,
            tier: status.tier,
            maxVideoDurationSec: status.maxVideoDurationSec,
            detectedCountry: request.cf?.country || request.headers.get('cf-ipcountry') || null
        }, 200, {
            'Cache-Control': 'no-store, no-cache, must-revalidate'
        });
    } catch (err) {
        console.error('[Diamonds API] Error fetching diamond status:', err.message);
        const unavailable = err?.message === 'DIAMOND_BALANCE_UNAVAILABLE';
        return jsonResponse({
            success: false,
            error: unavailable ? 'Diamond balance temporarily unavailable' : 'Failed to retrieve diamond credits'
        }, unavailable ? 503 : 500, unavailable ? { 'Cache-Control': 'no-store', 'Retry-After': '15' } : {});
    }
}
