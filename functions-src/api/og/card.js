/**
 * Dynamic Personalized Open Graph Card Proxy + Edge Cache.
 *
 * GET /api/og/card?kind=referral&code=VOCA-XXXX
 * GET /api/og/card?kind=learner&id=<uuid>
 *
 * Proxies to Supabase Edge Function `og-card` (which renders 1200x630 Warm Rose
 * Scrapbook PNGs via Satori + resvg) and caches at Cloudflare's edge.
 * Automatically falls back to static Warm Rose Scrapbook PNGs (/og-referral.png
 * or /og-profile.png) whenever a profile is private or upstream is unavailable,
 * so social link previews never break.
 */

import { normalizeReferralCode } from '../../services/og-preview.service.js';
import { jsonResponse } from '../../utils/utils.js';

const DEFAULT_SUPABASE_URL = 'https://edbkvzviqeulwzcnrrlb.supabase.co';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'cross-origin',
};

async function serveStaticFallback(request, env, fallbackPath) {
  const fallbackUrl = new URL(fallbackPath, request.url);
  if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
    const assetRes = await env.ASSETS.fetch(new Request(fallbackUrl.toString(), { method: request.method }));
    if (assetRes.ok) {
      const headers = new Headers(assetRes.headers);
      headers.set('Content-Type', 'image/png');
      headers.set('Cache-Control', 'public, max-age=300, s-maxage=300');
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
      return new Response(request.method === 'HEAD' ? null : assetRes.body, {
        status: 200,
        headers,
      });
    }
  }
  return new Response(null, {
    status: 302,
    headers: {
      ...SECURITY_HEADERS,
      Location: fallbackUrl.toString(),
      'Cache-Control': 'public, max-age=300',
    },
  });
}

export async function handleOgCardProxy(context, { fetchImpl = fetch, cacheStorage = null } = {}) {
  const { request, env } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, SECURITY_HEADERS, request);
  }

  const url = new URL(request.url);
  const kind = (url.searchParams.get('kind') || '').toLowerCase();
  let upstreamQuery = '';
  let fallbackPath = '/og-image.png';

  if (kind === 'referral') {
    const code = normalizeReferralCode(url.searchParams.get('code'));
    if (!code) {
      return serveStaticFallback(request, env, '/og-referral.png');
    }
    upstreamQuery = `kind=referral&code=${encodeURIComponent(code)}`;
    fallbackPath = '/og-referral.png';
  } else if (kind === 'learner') {
    const id = (url.searchParams.get('id') || '').trim();
    if (!UUID_RE.test(id)) {
      return serveStaticFallback(request, env, '/og-profile.png');
    }
    upstreamQuery = `kind=learner&id=${encodeURIComponent(id)}`;
    fallbackPath = '/og-profile.png';
  } else {
    return jsonResponse({ error: 'Invalid card kind' }, 400, SECURITY_HEADERS, request);
  }

  const edgeCache = cacheStorage ?? (typeof caches !== 'undefined' ? caches.default : null);
  const cacheKey = new Request(`https://voca.study/api/og/card?${upstreamQuery}`, { method: 'GET' });

  if (edgeCache) {
    try {
      const hit = await edgeCache.match(cacheKey);
      if (hit) {
        if (request.method === 'HEAD') {
          return new Response(null, { status: hit.status, headers: hit.headers });
        }
        return hit;
      }
    } catch {
      // Ignore cache API errors and fetch upstream.
    }
  }

  const supabaseBase = (env?.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, '');
  const upstreamUrl = `${supabaseBase}/functions/v1/og-card?${upstreamQuery}`;

  try {
    const res = await fetchImpl(upstreamUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(4500),
      redirect: 'manual',
    });
    const contentType = (res.headers.get('Content-Type') || '').toLowerCase();
    if (res.ok && contentType.startsWith('image/png')) {
      const pngBody = await res.arrayBuffer();
      if (pngBody.byteLength > 0) {
        const headers = {
          ...SECURITY_HEADERS,
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
        };
        const response = new Response(pngBody, { status: 200, headers });
        if (edgeCache) {
          const putPromise = edgeCache.put(cacheKey, response.clone()).catch(() => {});
          if (typeof context.waitUntil === 'function') context.waitUntil(putPromise);
        }
        return request.method === 'HEAD'
          ? new Response(null, { status: 200, headers })
          : response;
      }
    }
  } catch {
    // Fall through to static Warm Rose Scrapbook card.
  }

  return serveStaticFallback(request, env, fallbackPath);
}

export function onRequest(context) {
  return handleOgCardProxy(context);
}
