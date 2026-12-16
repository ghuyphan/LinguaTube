/**
 * Shared utilities for Cloudflare Pages Functions
 */

/**
 * Common CORS headers for API responses
 */
export const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

const ALLOWED_ORIGIN_PATTERNS = [
    /^https:\/\/voca\.study$/,
    /^https:\/\/app\.voca\.study$/,
    /^https:\/\/[a-z0-9-]+\.voca\.pages\.dev$/,
    /^http:\/\/localhost:(?:4200|3000|3001|8788)$/,
    /^http:\/\/127\.0.0\.1:(?:4200|3000|3001|8788)$/
];

/**
 * Determine allowed CORS origin based on request Origin header
 * @param {string|null} origin
 * @returns {string}
 */
export function getAllowedOrigin(origin) {
    if (!origin) return '*';
    if (ALLOWED_ORIGIN_PATTERNS.some(p => p.test(origin))) {
        return origin;
    }
    return 'https://voca.study';
}

/**
 * Create a JSON response with proper headers
 * @param {any} data - Response data to serialize
 * @param {number} status - HTTP status code (default: 200)
 * @param {object} extraHeaders - Additional headers to include
 * @param {Request} [request] - Incoming request to validate origin
 * @returns {Response}
 */
export function jsonResponse(data, status = 200, extraHeaders = {}, request = null) {
    let origin = '*';
    if (request && typeof request.headers?.get === 'function') {
        const reqOrigin = request.headers.get('Origin');
        if (reqOrigin) origin = getAllowedOrigin(reqOrigin);
    }
    const headers = new Headers({
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        ...extraHeaders
    });
    if (origin !== '*') {
        const existingVary = headers.get('Vary');
        if (!existingVary) headers.set('Vary', 'Origin');
        else if (!existingVary.toLowerCase().includes('origin')) headers.set('Vary', `${existingVary}, Origin`);
    }
    return new Response(JSON.stringify(data), { status, headers });
}

/**
 * Handle CORS preflight OPTIONS requests
 * @param {string[]|Request} methodsOrRequest - Allowed HTTP methods or Request object
 * @param {string[]|Request} [maybeMethods] - Allowed HTTP methods or Request object
 * @returns {Response}
 */
export function handleOptions(methodsOrRequest = ['GET', 'POST', 'OPTIONS'], maybeMethods) {
    let methods = ['GET', 'POST', 'OPTIONS'];
    let origin = '*';

    if (methodsOrRequest && typeof methodsOrRequest.headers?.get === 'function') {
        const reqOrigin = methodsOrRequest.headers.get('Origin');
        if (reqOrigin) origin = getAllowedOrigin(reqOrigin);
        if (Array.isArray(maybeMethods)) methods = maybeMethods;
    } else if (Array.isArray(methodsOrRequest)) {
        methods = methodsOrRequest;
        if (maybeMethods && typeof maybeMethods.headers?.get === 'function') {
            const reqOrigin = maybeMethods.headers.get('Origin');
            if (reqOrigin) origin = getAllowedOrigin(reqOrigin);
        }
    }

    return new Response(null, {
        headers: {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': methods.join(', '),
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Range',
            'Access-Control-Max-Age': '86400',
            'Vary': 'Origin'
        }
    });
}


/**
 * Standard error response - sanitizes messages in production
 */
export function errorResponse(message, status = 500) {
    // Log full error for debugging
    console.error(`[Error ${status}]`, message);

    // Don't leak internal details for server errors
    const safeMessage = status >= 500
        ? 'Internal server error'
        : sanitizeMessage(message);

    return jsonResponse({ error: safeMessage }, status);
}

/**
 * Remove sensitive info from error messages
 */
function sanitizeMessage(message) {
    if (typeof message !== 'string') return 'Unknown error';

    return message
        .replace(/\/[^\s]*\.(js|ts)/g, '[file]')  // Remove file paths
        .replace(/at\s+.+\(.+\)/g, '')             // Remove stack traces
        .replace(/Bearer\s+[^\s]+/g, 'Bearer [redacted]')
        .slice(0, 200);
}

/**
 * Sanitize word input for dictionary lookups
 * Prevents injection and limits length
 * @param {string} word - Raw word input
 * @returns {string|null} - Sanitized word or null if invalid
 */
export function sanitizeWord(word) {
    if (!word || typeof word !== 'string') return null;

    return word
        .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
        .replace(/[<>"\\`]/g, '')        // Remove potential injection chars (preserve ' for contractions and pinyin)
        .trim()
        .slice(0, 100); // Limit length
}

/**
 * Sanitize video ID
 * @param {string} id - Raw video ID
 * @returns {string|null} - Sanitized ID or null if invalid
 */
export function sanitizeVideoId(id) {
    if (!id || typeof id !== 'string') return null;
    const trimmed = id.trim();
    // YouTube IDs are strictly 11 chars: alphanumeric, dash, underscore
    return /^[a-zA-Z0-9_-]{11}$/.test(trimmed) ? trimmed : null;
}

/**
 * Canonical learning languages supported across Voca backend routes & utilities.
 */
export const SUPPORTED_LEARNING_LANGUAGES = ['ja', 'zh', 'ko', 'en', 'vi'];
export const SUPPORTED_LEARNING_LANGUAGE_SET = new Set(SUPPORTED_LEARNING_LANGUAGES);

/**
 * Validate and sanitize language code for learning
 * @param {string} lang - Language code
 * @param {string[]|Set<string>} allowed - Allowed language codes (default: learning languages only)
 * @returns {string|null} - Valid language or null
 */
export function sanitizeLanguage(lang, allowed = SUPPORTED_LEARNING_LANGUAGES) {
    if (!lang || typeof lang !== 'string') return null;
    const cleaned = lang.toLowerCase().trim().slice(0, 10);
    const base = cleaned.split(/[-_]/)[0];
    const has = typeof allowed?.has === 'function'
        ? (val) => allowed.has(val)
        : (val) => allowed.includes(val);
    if (has(base)) return base;
    if (has(cleaned)) return cleaned;
    return null;
}


/**
 * Validate text input length
 * @param {string} text - Text to validate
 * @param {number} maxLength - Maximum allowed length in characters (default: 10000)
 * @returns {{valid: boolean, error?: string}}
 */
export function validateTextLength(text, maxLength = 10000) {
    if (!text || typeof text !== 'string') {
        return { valid: false, error: 'Missing or invalid text field' };
    }
    if (text.length > maxLength) {
        return { valid: false, error: `Text too long (max ${maxLength} characters)` };
    }
    return { valid: true };
}

/**
 * Validate batch/array size
 * @param {Array} items - Array to validate
 * @param {number} maxSize - Maximum allowed items (default: 100)
 * @returns {{valid: boolean, error?: string}}
 */
export function validateBatchSize(items, maxSize = 100) {
    if (!Array.isArray(items)) {
        return { valid: false, error: 'Items must be an array' };
    }
    if (items.length === 0) {
        return { valid: false, error: 'Items array cannot be empty' };
    }
    if (items.length > maxSize) {
        return { valid: false, error: `Too many items (max ${maxSize})` };
    }
    return { valid: true };
}


// ============================================================================
// Input Validation
// ============================================================================

/**
 * Validate request body against a schema
 * @param {object} body - Request body to validate
 * @param {object} schema - Schema definition
 *   Format: { fieldName: { type: 'string'|'array'|'number', required: boolean, maxLength?: number, pattern?: RegExp } }
 * @returns {{ valid: true } | { valid: false, errors: string[] }}
 */
export function validateBody(body, schema) {
    const errors = [];

    for (const [field, rules] of Object.entries(schema)) {
        const value = body?.[field];

        // Check required fields
        if (rules.required && (value === undefined || value === null)) {
            errors.push(`Missing required field: ${field}`);
            continue;
        }

        // Skip optional fields that are not present
        if (value === undefined || value === null) continue;

        // Type validation
        if (rules.type === 'string' && typeof value !== 'string') {
            errors.push(`Field '${field}' must be a string`);
        } else if (rules.type === 'array' && !Array.isArray(value)) {
            errors.push(`Field '${field}' must be an array`);
        } else if (rules.type === 'number' && typeof value !== 'number') {
            errors.push(`Field '${field}' must be a number`);
        } else if (rules.type === 'boolean' && typeof value !== 'boolean') {
            errors.push(`Field '${field}' must be a boolean`);
        }

        // String-specific validations
        if (rules.type === 'string' && typeof value === 'string') {
            if (rules.maxLength && value.length > rules.maxLength) {
                errors.push(`Field '${field}' exceeds max length of ${rules.maxLength}`);
            }
            if (rules.pattern && !rules.pattern.test(value)) {
                errors.push(`Field '${field}' has invalid format`);
            }
        }

        // Array-specific validations
        if (rules.type === 'array' && Array.isArray(value)) {
            if (value.length === 0 && rules.required) {
                errors.push(`Field '${field}' cannot be empty`);
            }
            if (rules.maxLength && value.length > rules.maxLength) {
                errors.push(`Field '${field}' exceeds max length of ${rules.maxLength}`);
            }
        }
    }

    return errors.length === 0 ? { valid: true } : { valid: false, errors };
}

// ============================================================================
// Structured Error Logging
// ============================================================================

/**
 * Log error with structured JSON format for better observability
 * @param {string} context - Error context (e.g. 'Transcript', 'Dict')
 * @param {Error} error - Error object
 * @param {object} metadata - Additional metadata to include
 */
export function logError(context, error, metadata = {}) {
    const stackLines = error.stack?.split('\n').slice(0, 3).join('\n') || '';
    console.error(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        context,
        message: error.message || String(error),
        stack: stackLines,
        ...metadata
    }));
}

/**
 * Generate a consistent hash for a string (SHA-256)
 * @param {string} message - String to hash
 * @returns {Promise<string>} - Hex string of hash
 */
export async function sha256(message) {
    if (!message) return '';
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Efficiently retrieve JSON body from context without duplicate parsing
 * Uses middleware-parsed body if available, otherwise falls back to request.json()
 * @param {Object} context - Cloudflare execution context or Request
 * @returns {Promise<any>}
 */
export async function getRequestJson(context) {
    if (context?.data?.parsedBody !== undefined) {
        return context.data.parsedBody;
    }
    const req = context?.request || context;
    if (typeof req?.json === 'function') {
        return await req.json();
    }
    return null;
}

