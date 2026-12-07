const IS_CLOUDFLARE_WORKER =
    globalThis.navigator?.userAgent === 'Cloudflare-Workers' ||
    typeof globalThis.WebSocketPair !== 'undefined' ||
    Boolean(globalThis.process?.versions?.workerd);

const TEST_FALLBACK_SUPABASE_URL = (!IS_CLOUDFLARE_WORKER && globalThis.process?.versions?.node)
    ? 'https://edbkvzviqeulwzcnrrlb.supabase.co'
    : '';

/** Bounded server-only Supabase REST calls. Mutations are never retried implicitly. */
export async function serviceRoleRequest(env, path, { method = 'GET', body, prefer, timeoutMs = 5000 } = {}) {
    const rawUrl = env?.SUPABASE_URL || TEST_FALLBACK_SUPABASE_URL;
    if (!env?.SUPABASE_SERVICE_ROLE_KEY || !rawUrl) throw new Error('Supabase service unavailable');
    const baseUrl = rawUrl.replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/rest/v1/${path}`, {
        method,
        headers: {
            apikey: env.SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
            'Content-Type': 'application/json',
            ...(prefer ? { Prefer: prefer } : {})
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'manual'
    });
    if (!response.ok) throw new Error(`Supabase service HTTP ${response.status}`);
    if (response.status === 204) return null;
    const text = await response.text();
    if (!text.trim()) return null;
    try { return JSON.parse(text); } catch { throw new Error('Invalid Supabase service response'); }
}
