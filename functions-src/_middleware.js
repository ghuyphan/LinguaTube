/**
 * Root Cloudflare Pages Middleware for voca.study.
 *
 * 1. Handles /r/:code and /invite/:code referral links:
 *    - Social link crawlers / OG previewers receive a tailored 200 HTML Open Graph card.
 *    - Android browser navigations with a valid code receive a 1-tap intent:// handoff card
 *      (with automatic web fallback).
 *    - Desktop/iOS browsers (and invalid/bare referral paths) redirect (302) straight to
 *      https://app.voca.study/invite/:code (or https://app.voca.study/).
 * 2. Rewrites Open Graph / Twitter metadata for crawlers and OG previewers visiting canonical
 *    share routes (/video, /explore?playlist=..., /learner/:uuid) with zero overhead for human
 *    browser navigations.
 */

import {
  buildReferralAndroidHandoffHtml,
  buildReferralCrawlerHtml,
  isBrowserNavigation,
  isStaticAssetPath,
  resolveOgMetadata,
  resolveReferralOg,
  resolveReferralRoute,
  rewriteHtmlWithOg,
} from './services/og-preview.service.js';

const PREVIEW_SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https://voca.study https://app.voca.study https://edbkvzviqeulwzcnrrlb.supabase.co https://lh3.googleusercontent.com https://avatars.githubusercontent.com; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

const PREVIEW_VARY = 'User-Agent, Sec-Fetch-Mode, Sec-Fetch-Dest, Accept';

export async function onRequest(context) {
  const { request, env, next } = context;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return next();
  }

  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/') || isStaticAssetPath(url.pathname)) {
    return next();
  }

  const userAgent = request.headers.get('User-Agent') || '';
  const browserNavigation = isBrowserNavigation(request);

  // 1. Canonical referral short link (/r/:code or /invite/:code)
  // - Crawlers / OG preview tools receive the tailored 200 HTML Open Graph card.
  // - Android browsers with a valid code receive a 1-tap handoff card with an Android
  //   intent:// link (with automatic web fallback) and a "Continue on Web" button.
  // - Desktop/iOS browsers (and invalid/missing codes) redirect (302) to app.voca.study.
  const referralBase = resolveReferralRoute(url);
  if (referralBase) {
    if (!browserNavigation) {
      const referral = (await resolveReferralOg(url, env).catch(() => null)) || referralBase;
      const body = request.method === 'HEAD' ? null : buildReferralCrawlerHtml(referral);
      return new Response(body, {
        status: 200,
        headers: {
          ...PREVIEW_SECURITY_HEADERS,
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=300, s-maxage=600',
          Vary: PREVIEW_VARY,
        },
      });
    }
    const isAndroidBrowser = /\bAndroid\b/i.test(userAgent);
    if (isAndroidBrowser && referralBase.code) {
      const referral = (await resolveReferralOg(url, env).catch(() => null)) || referralBase;
      const body = request.method === 'HEAD' ? null : buildReferralAndroidHandoffHtml(referral);
      return new Response(body, {
        status: 200,
        headers: {
          ...PREVIEW_SECURITY_HEADERS,
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          Vary: PREVIEW_VARY,
        },
      });
    }
    return new Response(null, {
      status: 302,
      headers: {
        ...PREVIEW_SECURITY_HEADERS,
        Location: referralBase.redirectTo,
        'Cache-Control': 'no-store',
        Vary: PREVIEW_VARY,
      },
    });
  }

  // 2. Dynamic OG rewriting for crawlers & OG preview checkers on canonical share routes
  // (/video, /explore?playlist=, /learner/:uuid). Human browser navigations bypass D1/RPC
  // lookups and preserve index.html's no-cache headers.
  if (browserNavigation) {
    return next();
  }

  const [meta, response] = await Promise.all([
    resolveOgMetadata(url, env).catch(() => null),
    next(),
  ]);

  if (!meta || !response.ok) return response;

  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('text/html')) return response;

  const html = await response.text();
  const rewritten = rewriteHtmlWithOg(html, meta);
  const headers = new Headers(response.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'public, max-age=300, s-maxage=600');
  headers.set('Vary', PREVIEW_VARY);
  headers.delete('Content-Length');
  headers.delete('ETag');

  return new Response(request.method === 'HEAD' ? null : rewritten, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
