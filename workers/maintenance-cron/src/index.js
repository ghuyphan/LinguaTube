const MAINTENANCE_TASKS = [
    { name: 'reconcile', path: '/api/internal/reconcile' },
    { name: 'heal_levels', path: '/api/heal-levels?action=reconcile' }
];
const REQUEST_TIMEOUT_MS = 25_000;
const MAX_SUMMARY_BYTES = 2048;

function parseTargetOrigin(raw) {
    if (!raw || typeof raw !== 'string') return null;
    try {
        const url = new URL(raw);
        if (url.protocol !== 'https:' || url.username || url.password) return null;
        const host = url.hostname.toLowerCase();
        if (
            host === 'localhost' ||
            host === '127.0.0.1' ||
            host === '::1' ||
            host === '[::1]' ||
            host.endsWith('.local') ||
            /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|169\.254\.)/.test(host)
        ) {
            return null;
        }
        return url.origin;
    } catch {
        return null;
    }
}

async function readBoundedSummary(response) {
    if (!response?.body) return null;
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
        while (total < MAX_SUMMARY_BYTES) {
            const { done, value } = await reader.read();
            if (done) break;
            const remaining = MAX_SUMMARY_BYTES - total;
            const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
            chunks.push(slice);
            total += slice.byteLength;
        }
    } finally {
        await reader.cancel().catch(() => {});
    }
    if (total === 0) return null;
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
    }
    const text = new TextDecoder().decode(bytes);
    try {
        return JSON.parse(text);
    } catch {
        return text.slice(0, 200);
    }
}

async function invokeTask(origin, secret, task) {
    const started = Date.now();
    try {
        const response = await fetch(`${origin}${task.path}`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${secret}`,
                Accept: 'application/json',
                'User-Agent': 'VocaMaintenanceCron/1.0'
            },
            redirect: 'manual',
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
        const summary = await readBoundedSummary(response);
        const ok = response.status >= 200 && response.status < 300;
        return {
            name: task.name,
            ok,
            status: response.status,
            elapsedMs: Date.now() - started,
            summary
        };
    } catch (error) {
        return {
            name: task.name,
            ok: false,
            status: 0,
            elapsedMs: Date.now() - started,
            error: error instanceof Error ? error.message : String(error)
        };
    }
}

export async function runMaintenance(env, cron = null) {
    const secret = typeof env?.BACKEND_MAINTENANCE_SECRET === 'string'
        ? env.BACKEND_MAINTENANCE_SECRET.trim()
        : '';
    const origin = parseTargetOrigin(env?.TARGET_ORIGIN || 'https://voca.study');

    if (!secret || !origin) {
        const reason = !secret ? 'missing_secret' : 'invalid_target_origin';
        console.error(JSON.stringify({ event: 'maintenance_cron_misconfigured', cron, reason }));
        return { ok: false, reason, results: [] };
    }

    const started = Date.now();
    const results = await Promise.all(
        MAINTENANCE_TASKS.map(task => invokeTask(origin, secret, task))
    );
    const ok = results.every(result => result.ok);
    const payload = {
        event: 'maintenance_cron_run',
        cron,
        ok,
        elapsedMs: Date.now() - started,
        results
    };
    if (ok) console.log(JSON.stringify(payload));
    else console.error(JSON.stringify(payload));
    return { ok, results };
}

export default {
    fetch() {
        return new Response('Not Found', {
            status: 404,
            headers: { 'Cache-Control': 'no-store' }
        });
    },
    async scheduled(controller, env) {
        const outcome = await runMaintenance(env, controller?.cron ?? null);
        if (!outcome.ok) {
            throw new Error(`Maintenance cron failed: ${outcome.reason || 'task_error'}`);
        }
    }
};
