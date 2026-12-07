/**
 * Global API Middleware for Cloudflare Pages Functions
 * Intercepts all /api/* requests for bot defense and security
 */

import { checkBot } from '../middlewares/bot-defense.js';
import { jsonResponse, handleOptions } from '../utils/utils.js';

const API_SECURITY_HEADERS = {
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
};

function withSecurityHeaders(response) {
    if (!(response instanceof Response)) return response;
    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(API_SECURITY_HEADERS)) {
        if (!headers.has(k)) headers.set(k, v);
    }
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}

export async function onRequest(context) {
    return withSecurityHeaders(await handleApiMiddleware(context));
}

async function handleApiMiddleware(context) {
    const { request, next } = context;

    if (request.method === 'OPTIONS') {
        return handleOptions(['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'], request);
    }

    const path = new URL(request.url).pathname.replace(/\/$/, '');
    // The Scribe endpoint bounds and authenticates its raw payload before parsing.
    if (path === '/api/elevenlabs-webhook') return next();
    // Public OG image proxy must remain fetchable by social preview crawlers.
    const skipBotCheck = [
        '/api/payment/webhook',
        '/api/payment/revenuecat-webhook',
        '/api/gladia-webhook',
        '/api/internal/reconcile',
        '/api/heal-levels',
        '/api/og/card',
    ].includes(path);
    if (!skipBotCheck) {
        const botCheck = checkBot(request);
        if (botCheck.isBot) {
            return jsonResponse({ error: 'Access denied: automated requests not allowed', code: 'BOT_DETECTED' }, 403);
        }
    }
    // Enforce actual streamed bytes as well as Content-Length before JSON parsing.
    // This also applies to callbacks, whose authentication is enforced by their handlers.
    const maxBytes = 2 * 1024 * 1024;
    if (Number(request.headers.get('Content-Length')) > maxBytes) return jsonResponse({ error: 'Request too large' }, 413);
    if (!request.body) {
        // Maintenance endpoints intentionally accept authenticated no-body calls.
        const optionalBody = ['/api/internal/reconcile', '/api/heal-levels'].includes(path);
        if (['POST', 'PUT', 'PATCH'].includes(request.method) && !optionalBody) {
            return jsonResponse({ error: 'JSON object body required' }, 400);
        }
        return next();
    }
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > maxBytes) {
                await reader.cancel();
                return jsonResponse({ error: 'Request too large' }, 413);
            }
            chunks.push(value);
        }
    } finally { reader.releaseLock(); }
    // HTTP ingress may expose Content-Length: 0 as a stream even on GET/HEAD.
    // Fetch Request construction forbids forwarding a body for these methods.
    if (request.method === 'GET' || request.method === 'HEAD') {
        if (size > 0) return jsonResponse({ error: 'Request body not allowed for GET or HEAD' }, 400);
        return next(new Request(request, { body: null }));
    }
    const body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    // HTTP adapters can expose an absent POST body as a zero-byte stream.
    const emptyMaintenance = size === 0 && ['/api/internal/reconcile', '/api/heal-levels'].includes(path);
    // API body handlers consume JSON objects. Reject malformed/scalar payloads
    // before they become 500s or accidentally select a default mutation.
    // Forward the original bytes unchanged for webhook signature verification.
    let parsedBody;
    if (['POST', 'PUT', 'PATCH'].includes(request.method) && !emptyMaintenance) {
        try {
            parsedBody = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
            if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) throw new Error('Object required');
        } catch {
            return jsonResponse({ error: 'Invalid JSON object' }, 400);
        }
    }
    context.data = context.data || {};
    if (parsedBody !== undefined) {
        context.data.parsedBody = parsedBody;
    }
    return next(new Request(request, { body }));
}
