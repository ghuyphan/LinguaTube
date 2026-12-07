/**
 * POST /api/video-unplayable
 * Verifies a reported YouTube embed block (100/101/150) server-side and delists it from recommendations.
 */

import { jsonResponse, sanitizeVideoId, getRequestJson } from '../utils/utils.js';
import { consumeRateLimit, getClientIdentifier, rateLimitResponse } from '../middlewares/rate-limiter.js';
import { markVideoEmbedBlocked } from '../data/video-info-db.js';
import { readBoundedBody } from '../utils/response-body.js';
import { SimpleLRUCache } from '../utils/cache-manager.js';

const RATE_LIMIT = { max: 10, windowSeconds: 60, keyPrefix: 'video_unplayable' };
const VIDEO_COOLDOWN_MS = 5 * 60 * 1000;
const memCheckedVideos = new SimpleLRUCache(500, VIDEO_COOLDOWN_MS);
const REPORTABLE_CODES = new Set([100, 101, 150]);
// Never match country restrictions ("available in your country") or generic "Video unavailable"
// (which YouTube embed also serves for geo-blocked IPs).
const BLOCK_PATTERNS = [
    [/Playback on other websites has been disabled|restricted from playback on certain sites/i, 'embed_disabled'],
    [/This video is private|This video has been removed|due to a copyright claim|account associated with this video has been terminated/i, 'video_unavailable'],
    [/Sign in to confirm your age|This video may be inappropriate for some users/i, 'age_restricted'],
];

async function verifyBlocked(videoId, fetchImpl = fetch) {
    try {
        const signal = AbortSignal.timeout(4000);
        const res = await fetchImpl(`https://www.youtube.com/embed/${videoId}?hl=en`, {
            headers: { 'Referer': 'https://voca.study/', 'Accept-Language': 'en-US' },
            signal, redirect: 'manual'
        });
        if (res.status === 404) {
            void res.body?.cancel?.().catch(() => {});
            return 'not_found';
        }
        if (!res.ok) {
            void res.body?.cancel?.().catch(() => {});
            return null;
        }
        const html = new TextDecoder().decode(await readBoundedBody(res, signal, 1024 * 1024));
        for (const [pattern, reason] of BLOCK_PATTERNS) {
            if (pattern.test(html)) return reason;
        }
        return null;
    } catch {
        return null;
    }
}

export async function onRequestPost(context) {
    const { request, env } = context;
    const rate = await consumeRateLimit(env?.TRANSCRIPT_CACHE, getClientIdentifier(request), RATE_LIMIT, context);
    if (!rate.allowed) return rateLimitResponse(rate.resetAt);

    let body;
    try { body = await getRequestJson(context); } catch { return jsonResponse({ error: 'Invalid JSON' }, 400); }

    const videoId = sanitizeVideoId(body?.videoId);
    if (!videoId) return jsonResponse({ error: 'Invalid videoId' }, 400);

    const code = body?.errorCode != null ? Number(body.errorCode) : null;
    if (code !== null && !REPORTABLE_CODES.has(code)) {
        return jsonResponse({ success: true, videoId, delisted: false }, 200, { 'Cache-Control': 'no-store' });
    }

    if (env?.VOCAB_DB) {
        const known = await env.VOCAB_DB.prepare('SELECT embed_blocked FROM video_languages WHERE video_id=?')
            .bind(videoId)
            .first();
        if (!known || known.embed_blocked === 1) {
            return jsonResponse({ success: true, videoId, delisted: false }, 200, { 'Cache-Control': 'no-store' });
        }
    }

    if (memCheckedVideos.get(videoId)) {
        return jsonResponse({ success: true, videoId, delisted: false }, 200, { 'Cache-Control': 'no-store' });
    }

    const reason = await verifyBlocked(videoId, context._fetchImpl);
    if (!reason) {
        memCheckedVideos.set(videoId, true);
        return jsonResponse({ success: true, videoId, delisted: false }, 200, { 'Cache-Control': 'no-store' });
    }

    const delisted = env?.VOCAB_DB ? await markVideoEmbedBlocked(env.VOCAB_DB, videoId, true, reason) : false;
    return jsonResponse({ success: true, videoId, delisted, reason }, 200, { 'Cache-Control': 'no-store' });
}
