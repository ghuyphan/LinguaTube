/**
 * payOS Payment Provider
 * Generates VietQR payment requests and verifies incoming webhooks using HMAC-SHA256
 */

/**
 * Compute HMAC-SHA256 signature using Web Crypto API (Cloudflare Worker & modern Node.js compatible)
 */
export async function computeHmacSha256(dataString, secretKey) {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secretKey);
    const cryptoKey = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    );
    const signature = await crypto.subtle.sign(
        'HMAC',
        cryptoKey,
        encoder.encode(dataString)
    );
    return Array.from(new Uint8Array(signature))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

/**
 * Sort keys and build query string for payOS signature calculation
 */
export function buildPayOsSignatureData(data) {
    if (!data || typeof data !== 'object') return '';
    const sortedKeys = Object.keys(data).filter(k => k !== 'signature').sort();
    return sortedKeys
        .map(key => {
            let val = data[key];
            if (val === null || val === undefined) val = '';
            if (typeof val === 'object') {
                val = JSON.stringify(val);
            }
            return `${key}=${val}`;
        })
        .join('&');
}

function constantTimeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const aLower = a.toLowerCase();
    const bLower = b.toLowerCase();
    if (aLower.length !== bLower.length) return false;
    let diff = 0;
    for (let i = 0; i < aLower.length; i++) {
        diff |= aLower.charCodeAt(i) ^ bLower.charCodeAt(i);
    }
    return diff === 0;
}

/**
 * Verify incoming webhook signature
 */
export async function verifyWebhookSignature(webhookBody, checksumKey) {
    if (!webhookBody || !checksumKey) return false;
    const { data, signature } = webhookBody;
    if (!data || !signature) return false;

    const signatureData = buildPayOsSignatureData(data);
    const expectedSignature = await computeHmacSha256(signatureData, checksumKey);
    return constantTimeEqual(expectedSignature, signature);
}

const PAYMENT_REQUESTS = 'https://api-merchant.payos.vn/v2/payment-requests';

function providerHeaders(env) {
    if (!env.PAYOS_CLIENT_ID || !env.PAYOS_API_KEY) throw new Error('payOS credentials are not configured');
    return { 'x-client-id': env.PAYOS_CLIENT_ID, 'x-api-key': env.PAYOS_API_KEY };
}

/** Recover the hosted link when the create response was lost. */
export async function getPayOsPaymentLink(env, orderCode, amount) {
    const response = await fetch(`${PAYMENT_REQUESTS}/${orderCode}`, {
        headers: providerHeaders(env),
        signal: AbortSignal.timeout(3500),
        redirect: 'manual'
    });
    if (!response.ok) throw new Error(`payOS lookup HTTP ${response.status}`);
    const result = await response.json();
    const info = result?.data;
    if (result?.code !== '00' || info?.orderCode !== orderCode || info.amount !== amount ||
        typeof info.id !== 'string' || !/^[a-f0-9]{32}$/i.test(info.id) || typeof info.status !== 'string') {
        throw new Error('Invalid payOS lookup result');
    }
    const checkoutUrl = `https://pay.payos.vn/web/${info.id}`;
    return { checkoutUrl, status: info.status };
}

/**
 * Create a payment request via payOS API
 * @param {Object} env - Cloudflare environment bindings
 * @param {Object} params - { orderCode, amount, description, returnUrl, cancelUrl }
 */
export async function createPayOsPaymentLink(env, params) {
    const { orderCode, amount, description, returnUrl, cancelUrl, expiredAt } = params;
    const headers = providerHeaders(env);
    const checksumKey = env.PAYOS_CHECKSUM_KEY;

    if (!checksumKey) {
        throw new Error('payOS credentials are not configured');
    }

    // Build data for payOS signature
    const requestData = {
        amount,
        cancelUrl: cancelUrl || 'https://voca.study/video',
        description,
        orderCode,
        returnUrl: returnUrl || 'https://voca.study/video'
    };

    const signatureData = buildPayOsSignatureData(requestData);
    const signature = await computeHmacSha256(signatureData, checksumKey);

    const payload = {
        ...requestData,
        ...(expiredAt === undefined ? {} : { expiredAt }),
        signature
    };

    const response = await fetch(PAYMENT_REQUESTS, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...headers
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
        redirect: 'manual'
    });

    if (!response.ok) {
        throw new Error(`payOS API error ${response.status}`);
    }

    const resData = await response.json();
    if (resData.code !== '00') {
        throw new Error(`payOS payment creation failed: ${resData.desc || resData.code}`);
    }

    const data = resData.data || {};
    const bin = data.bin || '';
    const accountNumber = data.accountNumber || '';
    const accountName = data.accountName || '';
    const checkoutUrl = data.checkoutUrl || '';
    const rawQr = data.qrCode || '';

    // Convert raw payOS EMVCo string to an image or use standard VietQR image
    let qrImageUrl = '';
    if (bin && accountNumber) {
        qrImageUrl = `https://img.vietqr.io/image/${bin}-${accountNumber}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(description)}&accountName=${encodeURIComponent(accountName)}`;
    } else if (rawQr.startsWith('http://') || rawQr.startsWith('https://')) {
        qrImageUrl = rawQr;
    } else if (rawQr) {
        qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&data=${encodeURIComponent(rawQr)}`;
    }

    return {
        orderCode,
        amount,
        description,
        accountNumber,
        accountName,
        bin,
        checkoutUrl,
        qrCode: qrImageUrl,
        rawQr,
        status: data.status || 'PENDING'
    };
}
