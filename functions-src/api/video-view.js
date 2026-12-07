/**
 * POST /api/video-view
 * Records a qualified per-viewer UTC-day view for an existing catalog video.
 */

import { jsonResponse, sanitizeVideoId, getRequestJson } from '../utils/utils.js';
import { consumeRateLimit, getClientIdentifier, rateLimitResponse } from '../middlewares/rate-limiter.js';
import { authenticateIdentity } from '../middlewares/auth.js';
import { recordVideoView } from '../data/video-info-db.js';

const RATE_LIMIT = { max: 60, windowSeconds: 60, keyPrefix: 'video_view' };

async function sha256Hex(input) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

async function resolveViewerKey(request, env) {
    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
        try {
            const auth = await authenticateIdentity(request, env);
            const rawUserId = auth?.valid ? (auth.userId || auth.user?.id) : null;
            const userId = typeof rawUserId === 'string'
                ? rawUserId.trim()
                : '';
            if (userId) {
                return `u:${(await sha256Hex(`user:${userId}`)).slice(0, 24)}`;
            }
        } catch {
            // Fall back to anonymous client fingerprint if token verification fails.
        }
    }
    const clientIp = getClientIdentifier(request) || 'unknown';
    const userAgent = (request.headers.get('User-Agent') || '').slice(0, 128);
    return `g:${(await sha256Hex(`guest:${clientIp}:${userAgent}`)).slice(0, 24)}`;
}

export async function onRequestPost(context) {
    const { request, env } = context;
    const rate = await consumeRateLimit(env?.TRANSCRIPT_CACHE, getClientIdentifier(request), RATE_LIMIT, context);
    if (!rate.allowed) return rateLimitResponse(rate.resetAt);

    let body;
    try {
        body = await getRequestJson(context);
    } catch {
        return jsonResponse({ error: 'Invalid JSON' }, 400);
    }

    const videoId = sanitizeVideoId(body?.videoId);
    if (!videoId) {
        return jsonResponse({ error: 'Invalid videoId' }, 400);
    }

    const db = env?.VOCAB_DB;
    if (!db) {
        return jsonResponse({ success: false, error: 'Database unavailable' }, 503, {
            'Cache-Control': 'no-store',
            'Retry-After': '15'
        });
    }

    try {
        const viewerKey = await resolveViewerKey(request, env);
        const result = await recordVideoView(db, videoId, viewerKey, {
            waitUntil: context.waitUntil?.bind(context)
        });
        return jsonResponse({
            success: true,
            videoId,
            counted: result.counted,
            ...(result.viewCount !== null ? { viewCount: result.viewCount } : {})
        }, 200, { 'Cache-Control': 'no-store' });
    } catch (error) {
        console.warn('[VideoView] Failed to record view:', { videoId, error: error?.message });
        return jsonResponse({ success: false, error: 'Failed to record view' }, 503, {
            'Cache-Control': 'no-store',
            'Retry-After': '15'
        });
    }
}
