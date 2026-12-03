import { serviceRoleRequest } from '../../services/supabase-rest.js';
/**
 * Create Payment Order Endpoint
 * POST /api/payment/create-order
 */

import { validateAuthToken, unauthorizedResponse } from '../../middlewares/auth.js';
import { consumeRateLimit, getClientIdentifier, rateLimitResponse } from '../../middlewares/rate-limiter.js';
import { createPayOsPaymentLink, getPayOsPaymentLink } from '../../providers/payos.js';
import { jsonResponse, getRequestJson } from '../../utils/utils.js';

const RATE_LIMIT_CONFIG = { max: 10, windowSeconds: 600, keyPrefix: 'pay_order' };

export const PLANS = {
    pro_1m: {
        id: 'pro_1m',
        name: 'Ung ho Voca Supporter 1T',
        tier: 'pro',
        amount: 47000,
        durationDays: 30,
        diamonds: 10
    },
    pro_1y: {
        id: 'pro_1y',
        name: 'Ung ho Voca Supporter 1N',
        tier: 'pro',
        amount: 429000,
        durationDays: 365,
        diamonds: 10
    },
    premium_1m: {
        id: 'premium_1m',
        name: 'Ung ho Voca Founder 1T',
        tier: 'premium',
        amount: 114000,
        durationDays: 30,
        diamonds: 25
    },
    premium_1y: {
        id: 'premium_1y',
        name: 'Ung ho Voca Founder 1N',
        tier: 'premium',
        amount: 949000,
        durationDays: 365,
        diamonds: 25
    }
};

export function isValidRedirectUrl(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return false;
    try {
        const u = new URL(urlStr);
        if (u.username || u.password) return false;
        if (u.protocol === 'voca:') {
            return !u.port && /^[a-z0-9-]+$/i.test(u.hostname);
        }
        if (u.protocol === 'https:' && !u.port && (u.hostname === 'voca.study' || u.hostname.endsWith('.voca.study'))) {
            return true;
        }
        if ((u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) {
            return true;
        }
        return false;
    } catch {
        return false;
    }
}

export async function onRequestPost(context) {
    const { request, env } = context;

    try {
        const authResult = await validateAuthToken(request, env);
        if (authResult.response) return authResult.response;
        if (!authResult.valid || !authResult.user) {
            return unauthorizedResponse('Please sign in to support Voca');
        }

        const clientId = getClientIdentifier(request, authResult);
        const rateLimit = await consumeRateLimit(env.TRANSCRIPT_CACHE, clientId, RATE_LIMIT_CONFIG, context);
        if (!rateLimit.allowed) {
            return rateLimitResponse(rateLimit.resetAt);
        }

        const body = (await getRequestJson(context)) || {};
        const planId = body.planId || 'pro_1m';
        const plan = Object.hasOwn(PLANS, planId) ? PLANS[planId] : null;
        if (!plan) return jsonResponse({ error: 'Unknown plan' }, 400);

        const returnUrl = isValidRedirectUrl(body.returnUrl) ? body.returnUrl : 'https://voca.study/video';
        const cancelUrl = isValidRedirectUrl(body.cancelUrl) ? body.cancelUrl : 'https://voca.study/video';

        for (let attempt = 0; attempt < 2; attempt++) {
            const random = crypto.getRandomValues(new Uint32Array(1))[0];
            const reservation = await serviceRoleRequest(env, 'rpc/reserve_payos_checkout', {
                method: 'POST',
                body: {
                    p_user_id: authResult.user.id, p_plan_id: plan.id, p_tier: plan.tier,
                    p_amount: plan.amount, p_order_code: 10000000 + (random % 90000000)
                }
            });
            if (!reservation) continue; // A proposed order code was already assigned.
            const { orderCode, amount, expiresAt, isNew, canSubmit } = reservation;
            const description = `V${orderCode}`;
            let payment = null;

            if (!isNew) {
                try {
                    payment = await getPayOsPaymentLink(env, orderCode, amount);
                } catch (error) {
                    // Only the current reservation holder may retry creation, using the same order code.
                    if (!canSubmit) throw error;
                }
            }
            if (!payment && canSubmit) {
                try {
                    payment = await createPayOsPaymentLink(env, {
                        orderCode, amount, description, returnUrl, cancelUrl, expiredAt: expiresAt
                    });
                    if (!payment.checkoutUrl) throw new Error('payOS checkout URL missing');
                } catch {
                    payment = await getPayOsPaymentLink(env, orderCode, amount);
                }
            }
            if (!payment) throw new Error('Checkout reservation is busy');
            if (['CANCELLED', 'EXPIRED'].includes(payment.status)) {
                await serviceRoleRequest(env,
                    `orders?order_code=eq.${orderCode}&user_id=eq.${authResult.user.id}&status=eq.PENDING`, {
                        method: 'PATCH', prefer: 'return=minimal', body: { checkout_expires_at: null }
                    }
                );
                continue;
            }

            return jsonResponse({
                success: true, orderCode, plan: plan.id, amount, description,
                accountNumber: payment.accountNumber || '',
                accountName: payment.accountName || '',
                bin: payment.bin || '',
                checkoutUrl: payment.checkoutUrl,
                qrCode: payment.qrCode || '',
                isMock: payment.isMock || false
            }, 200, { 'Cache-Control': 'no-store' });
        }
        throw new Error('Checkout reservation unavailable');
    } catch (err) {
        console.error('[Payment API] Create order error:', err.message);
        return jsonResponse({ error: 'Checkout temporarily unavailable' }, 503, { 'Retry-After': '2', 'Cache-Control': 'no-store' });
    }
}
