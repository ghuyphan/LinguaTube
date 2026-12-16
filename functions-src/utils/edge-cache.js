/**
 * Minimal Cloudflare Edge Cache (`caches.default`) + optional R2 JSON helper.
 * Safely no-ops in Node.js test environments where `caches` is absent.
 */

const CACHE_ORIGIN = 'https://cache.voca.internal/';

function getEdgeCache() {
  return typeof caches !== 'undefined' && caches?.default ? caches.default : null;
}

function track(task, context) {
  const safe = task.catch(() => {});
  if (typeof context?.waitUntil === 'function') context.waitUntil(safe);
}

export async function getEdgeCacheJson(keyPath, { r2, r2Key, ttlSeconds = 2592000, context } = {}) {
  const edge = getEdgeCache();
  if (edge) {
    try {
      const hit = await edge.match(new Request(`${CACHE_ORIGIN}${keyPath}`));
      if (hit) return await hit.json();
    } catch { /* miss */ }
  }
  if (r2 && r2Key) {
    try {
      const obj = await r2.get(r2Key);
      if (obj) {
        const parsed = await obj.json();
        if (parsed) putEdgeCacheJson(keyPath, parsed, ttlSeconds, context);
        return parsed;
      }
    } catch { /* miss */ }
  }
  return null;
}

export function putEdgeCacheJson(keyPath, payload, ttlSeconds, context, { r2, r2Key } = {}) {
  const json = JSON.stringify(payload);
  const edge = getEdgeCache();
  if (edge) {
    const req = new Request(`${CACHE_ORIGIN}${keyPath}`);
    const res = new Response(json, {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttlSeconds}` },
    });
    track(edge.put(req, res), context);
  }
  if (r2 && r2Key) {
    track(r2.put(r2Key, json, { httpMetadata: { contentType: 'application/json' } }), context);
  }
}
