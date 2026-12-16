/**
 * Minimal Cloudflare Edge Cache (`caches.default`) JSON helper.
 * Zero KV/R2 ops; safely no-ops in Node.js test environments where `caches` is absent.
 */

const CACHE_ORIGIN = 'https://cache.voca.internal/';

function getEdgeCache() {
  return typeof caches !== 'undefined' && caches?.default ? caches.default : null;
}

export async function getEdgeCacheJson(keyPath) {
  const edge = getEdgeCache();
  if (!edge) return null;
  try {
    const hit = await edge.match(new Request(`${CACHE_ORIGIN}${keyPath}`));
    if (!hit) return null;
    return await hit.json();
  } catch {
    return null;
  }
}

export function putEdgeCacheJson(keyPath, payload, ttlSeconds, context) {
  const edge = getEdgeCache();
  if (!edge) return;
  const req = new Request(`${CACHE_ORIGIN}${keyPath}`);
  const res = new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${ttlSeconds}`,
    },
  });
  const task = edge.put(req, res).catch(() => {});
  if (typeof context?.waitUntil === 'function') {
    context.waitUntil(task);
  }
}
