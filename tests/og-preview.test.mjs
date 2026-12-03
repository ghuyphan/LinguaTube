import test from 'node:test';
import assert from 'node:assert/strict';

import { onRequest } from '../functions-src/_middleware.js';
import { handleOgCardProxy } from '../functions-src/api/og/card.js';
import {
  buildReferralAndroidHandoffHtml,
  isBrowserNavigation,
  isSocialCrawler,
  normalizeReferralCode,
  resolveOgMetadata,
  resolveReferralOg,
  rewriteHtmlWithOg,
} from '../functions-src/services/og-preview.service.js';

// Mirrors the real src/index.html structure (no static <title>, PNG 1200x630 defaults)
const SAMPLE_INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="description" content="Default description">
  <link rel="canonical" href="https://voca.study/">
  <meta property="og:title" content="Default OG Title">
  <meta property="og:description" content="Default OG Desc">
  <meta property="og:url" content="https://voca.study/">
  <meta property="og:image" content="https://voca.study/og-image.png?v=fox">
  <meta property="og:image:secure_url" content="https://voca.study/og-image.png?v=fox">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Default Alt">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Default Twitter Title">
  <meta name="twitter:description" content="Default Twitter Desc">
  <meta name="twitter:image" content="https://voca.study/og-image.png?v=fox">
  <meta name="twitter:image:alt" content="Default Alt">
</head>
<body><app-root></app-root></body>
</html>`;

function mockNext(html = SAMPLE_INDEX_HTML, { status = 200, headers = {} } = {}) {
  let called = 0;
  const fn = async () => {
    called++;
    return new Response(html, {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        ...headers,
      },
    });
  };
  return { next: fn, getCalls: () => called };
}

test('isSocialCrawler detects preview bots and does not misclassify in-app browsers', () => {
  for (const ua of [
    'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
    'TelegramBot (like TwitterBot)',
    'facebookexternalhit/1.1',
    'facebookexternalhit/1.1;line-poker/1.0',
    'facebookexternalhit/1.1;kakaotalk-scrap/1.0',
    'Twitterbot/1.0',
    'ZaloPC-Web-Preview',
    'WhatsApp/2.24.0 A',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0',
  ]) {
    assert.equal(isSocialCrawler(ua), true, ua);
  }
  for (const ua of [
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 Zalo/24.05.01',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 Line/14.5.0',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 KAKAOTALK 10.6.0',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 LinkedInApp',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Twitter for iPhone',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Safari/605.1.15',
    '',
  ]) {
    assert.equal(isSocialCrawler(ua), false, ua);
  }
});

test('isBrowserNavigation handles modern, in-app, and legacy mobile browsers while keeping crawlers/checkers false', () => {
  assert.equal(
    isBrowserNavigation(
      new Request('https://voca.study/r/7k2m', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 Zalo/24.05.01',
          'Sec-Fetch-Mode': 'navigate',
        },
      }),
    ),
    true,
  );
  assert.equal(
    isBrowserNavigation(
      new Request('https://voca.study/r/7k2m', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 Version/15.6.6 Mobile/15E148 Safari/604.1',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      }),
    ),
    true,
  );
  assert.equal(
    isBrowserNavigation(
      new Request('https://voca.study/r/7k2m', {
        headers: { 'User-Agent': 'Mozilla/5.0 Chrome/126.0' },
      }),
    ),
    false,
  );
});

test('normalizeReferralCode validates Crockford alphabet and prefix', () => {
  assert.equal(normalizeReferralCode('7k2m'), 'VOCA-7K2M');
  assert.equal(normalizeReferralCode('voca-9m4p'), 'VOCA-9M4P');
  assert.equal(normalizeReferralCode('VOCA-0000'), null);
  assert.equal(normalizeReferralCode('BAD!'), null);
});

test('/r/:code redirects browsers, serves Android handoff (including Zalo/LINE in-app browsers), and serves OG HTML to crawlers', async () => {
  const { next: humanNext, getCalls: humanCalls } = mockNext();
  const humanRes = await onRequest({
    request: new Request('https://voca.study/r/7k2m', {
      headers: {
        'User-Agent': 'Mozilla/5.0 Chrome/126.0',
        'Sec-Fetch-Mode': 'navigate',
      },
    }),
    env: {},
    next: humanNext,
  });
  assert.equal(humanRes.status, 302);
  assert.equal(humanRes.headers.get('Location'), 'https://app.voca.study/invite/VOCA-7K2M');
  assert.equal(humanRes.headers.get('Vary'), 'User-Agent, Sec-Fetch-Mode, Sec-Fetch-Dest, Accept');
  assert.equal(humanRes.headers.get('X-Frame-Options'), 'SAMEORIGIN');
  assert.match(humanRes.headers.get('Content-Security-Policy') || '', /default-src 'none'/);
  assert.match(humanRes.headers.get('Strict-Transport-Security') || '', /preload/);
  assert.equal(humanCalls(), 0);

  // Legacy Safari without Sec-Fetch-* still redirects cleanly when Accept includes text/html
  const legacyIosRes = await onRequest({
    request: new Request('https://voca.study/r/7k2m', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 Version/15.6.6 Mobile/15E148 Safari/604.1',
        Accept: 'text/html,application/xhtml+xml',
      },
    }),
    env: {},
    next: mockNext().next,
  });
  assert.equal(legacyIosRes.status, 302);
  assert.equal(legacyIosRes.headers.get('Location'), 'https://app.voca.study/invite/VOCA-7K2M');

  // Preview tools (even without a known bot UA) omit Sec-Fetch-Mode and get OG HTML
  const { next: botNext, getCalls: botCalls } = mockNext();
  const botRes = await onRequest({
    request: new Request('https://voca.study/r/VOCA-7K2M', {
      headers: { 'User-Agent': 'OpenGraph.xyz' },
    }),
    env: {},
    next: botNext,
  });
  assert.equal(botRes.status, 200);
  assert.equal(botCalls(), 0);
  const html = await botRes.text();
  assert.match(html, /og-referral\.png/);
  assert.match(html, /VOCA-7K2M/);
  assert.match(html, /summary_large_image/);

  // Android in-app browsers (e.g. Zalo/LINE) receive the 1-tap intent:// handoff card
  const { next: androidNext, getCalls: androidCalls } = mockNext();
  const androidRes = await onRequest({
    request: new Request('https://voca.study/invite/7k2m', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 Zalo/24.05.01',
        'Sec-Fetch-Mode': 'navigate',
      },
    }),
    env: {},
    next: androidNext,
  });
  assert.equal(androidRes.status, 200);
  assert.equal(androidCalls(), 0);
  assert.match(androidRes.headers.get('Content-Security-Policy') || '', /style-src 'unsafe-inline'/);
  const androidHtml = await androidRes.text();
  assert.match(androidHtml, /intent:\/\/invite\/VOCA-7K2M#Intent;scheme=voca;package=com\.voca\.voca_flutter;S\.browser_fallback_url=https%3A%2F%2Fapp\.voca\.study%2Finvite%2FVOCA-7K2M;end/);
  assert.match(androidHtml, /https:\/\/app\.voca\.study\/invite\/VOCA-7K2M/);
  assert.match(androidHtml, /Open in Voca App/);

  // Invalid or missing code redirects to app root even on Android (no misleading invite card)
  for (const ua of [
    'Mozilla/5.0 Chrome/126.0',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
  ]) {
    const invalidRes = await onRequest({
      request: new Request('https://voca.study/r/not-valid-code!', {
        headers: {
          'User-Agent': ua,
          'Sec-Fetch-Mode': 'navigate',
        },
      }),
      env: {},
      next: mockNext().next,
    });
    assert.equal(invalidRes.status, 302);
    assert.equal(invalidRes.headers.get('Location'), 'https://app.voca.study/');
  }
});

test('/video rewrites OG metadata, inserts <title>, updates image meta for crawlers, and skips D1 for human navigations', async () => {
  let dbCalls = 0;
  const db = {
    prepare: () => ({
      bind: (videoId) => ({
        first: async () => {
          dbCalls++;
          return videoId === 'dQw4w9WgXcQ'
            ? {
                title: 'Japanese Vlog <Tokyo> & "Food"',
                channel: 'Nihongo Channel',
                levels: JSON.stringify({ ja: { label: 'N3' } }),
                primary_language: 'ja',
                embed_blocked: 0,
              }
            : null;
        },
      }),
    }),
  };

  // Human browser navigation bypasses D1 and keeps index.html no-cache headers
  const { next: humanNext, getCalls: humanCalls } = mockNext();
  const humanRes = await onRequest({
    request: new Request('https://voca.study/video?id=dQw4w9WgXcQ', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Safari/605.1.15',
        'Sec-Fetch-Mode': 'navigate',
      },
    }),
    env: { VOCAB_DB: db },
    next: humanNext,
  });
  assert.equal(humanCalls(), 1);
  assert.equal(dbCalls, 0);
  assert.equal(humanRes.headers.get('Cache-Control'), 'no-cache, no-store, must-revalidate');

  // Spoofed-UA OG checker (no Sec-Fetch-*) gets rewritten OG tags + inserted <title> + JPEG dimensions
  const { next: botNext } = mockNext();
  const botRes = await onRequest({
    request: new Request('https://voca.study/video?id=dQw4w9WgXcQ', {
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/126.0' },
    }),
    env: { VOCAB_DB: db },
    next: botNext,
  });
  assert.equal(dbCalls, 1);
  assert.equal(botRes.headers.get('Vary'), 'User-Agent, Sec-Fetch-Mode, Sec-Fetch-Dest, Accept');
  const html = await botRes.text();
  assert.match(html, /<title>Japanese Vlog &lt;Tokyo&gt; &amp; &quot;Food&quot; — Study on Voca<\/title>/);
  assert.match(html, /Nihongo Channel · N3/);
  assert.match(html, /https:\/\/i\.ytimg\.com\/vi\/dQw4w9WgXcQ\/hqdefault\.jpg/);
  assert.match(html, /<meta property="og:image:type" content="image\/jpeg">/);
  assert.match(html, /<meta property="og:image:width" content="480">/);
  assert.match(html, /<meta property="og:image:height" content="360">/);

  // Non-200 HTML responses are never rewritten or marked publicly cacheable
  const { next: errNext } = mockNext('<html><head></head><body>Error</body></html>', { status: 500 });
  const errRes = await onRequest({
    request: new Request('https://voca.study/video?id=dQw4w9WgXcQ', {
      headers: { 'User-Agent': 'Discordbot/2.0' },
    }),
    env: { VOCAB_DB: db },
    next: errNext,
  });
  assert.equal(errRes.status, 500);
  assert.equal(errRes.headers.get('Cache-Control'), 'no-cache, no-store, must-revalidate');
});

test('/explore?playlist= resolves playlists via anon RPC, pins Supabase image host, and strips unknown image dimensions', async () => {
  const meta = await resolveOgMetadata(
    new URL('https://voca.study/explore?playlist=share_abc123'),
    { SUPABASE_ANON_KEY: 'anon-fixture', SUPABASE_URL: 'https://voca.supabase.co' },
    {
      fetchImpl: async (url, init) => {
        assert.equal(url, 'https://voca.supabase.co/rest/v1/rpc/get_shared_playlist');
        assert.deepEqual(JSON.parse(init.body), { p_share_key: 'share_abc123' });
        return new Response(
          JSON.stringify({
            title: 'JLPT N3 Immersion Pack',
            description: 'Everyday Tokyo conversations',
            level: 'N3',
            video_count: 12,
            video_ids: ['dQw4w9WgXcQ'],
            thumbnail: 'https://evil-tenant.supabase.co/storage/v1/object/public/pixel.png',
          }),
          { status: 200 },
        );
      },
    },
  );
  assert.equal(meta.title, 'JLPT N3 Immersion Pack — Voca Study Playlist');
  assert.match(meta.description, /12 videos · N3/);
  assert.equal(meta.image, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  assert.equal(meta.imageType, 'image/jpeg');
  assert.equal(meta.imageWidth, 480);
  assert.equal(meta.imageHeight, 360);

  // Configured Supabase host thumbnail is accepted, and stale PNG/1200x630 tags are stripped
  const customThumbMeta = await resolveOgMetadata(
    new URL('https://voca.study/explore?playlist=share_custom'),
    { SUPABASE_ANON_KEY: 'anon-fixture', SUPABASE_URL: 'https://voca.supabase.co' },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            title: 'Custom Cover Pack',
            video_count: 3,
            video_ids: ['dQw4w9WgXcQ'],
            thumbnail: 'https://voca.supabase.co/storage/v1/object/public/covers/cover.webp',
          }),
          { status: 200 },
        ),
    },
  );
  assert.equal(customThumbMeta.image, 'https://voca.supabase.co/storage/v1/object/public/covers/cover.webp');
  const rewrittenCustom = rewriteHtmlWithOg(SAMPLE_INDEX_HTML, customThumbMeta);
  assert.equal(rewrittenCustom.includes('og:image:type'), false);
  assert.equal(rewrittenCustom.includes('og:image:width'), false);
  assert.equal(rewrittenCustom.includes('og:image:height'), false);
});

test('/learner/:uuid resolves public profiles with PNG 1200x630 metadata and returns null for private profiles', async () => {
  const uid = '1f68cd12-df07-4d85-8000-123456789abc';
  const pubMeta = await resolveOgMetadata(
    new URL(`https://voca.study/learner/${uid}`),
    { SUPABASE_ANON_KEY: 'anon-fixture', SUPABASE_URL: 'https://supabase.test' },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            id: uid,
            name: 'Mina K.',
            level: 14,
            currentStreak: 21,
            wordsMastered: 340,
          }),
          { status: 200 },
        ),
    },
  );
  assert.equal(pubMeta.title, 'Mina K. on Voca');
  assert.match(pubMeta.description, /Level 14 · 21-day streak · 340 words mastered/);
  assert.equal(pubMeta.image, `https://voca.study/api/og/card?kind=learner&id=${uid}`);
  assert.equal(pubMeta.imageType, 'image/png');
  assert.equal(pubMeta.imageWidth, 1200);
  assert.equal(pubMeta.imageHeight, 630);

  const privMeta = await resolveOgMetadata(
    new URL(`https://voca.study/learner/${uid}`),
    { SUPABASE_ANON_KEY: 'anon-fixture', SUPABASE_URL: 'https://supabase.test' },
    { fetchImpl: async () => new Response('null', { status: 200 }) },
  );
  assert.equal(privMeta, null);
});

test('/r/:code personalizes OG card & Android handoff only for public profiles and falls back for private ones', async () => {
  const pubMeta = await resolveReferralOg(
    new URL('https://voca.study/r/7k2m'),
    { SUPABASE_ANON_KEY: 'anon-fixture', SUPABASE_URL: 'https://supabase.test' },
    {
      fetchImpl: async (url, init) => {
        assert.equal(url, 'https://supabase.test/rest/v1/rpc/get_public_referral_card');
        assert.deepEqual(JSON.parse(init.body), { p_code: 'VOCA-7K2M' });
        return new Response(
          JSON.stringify({
            code: 'VOCA-7K2M',
            name: 'Anh Thơ',
            avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
            level: 12,
            currentStreak: 18,
          }),
          { status: 200 },
        );
      },
    },
  );
  assert.equal(pubMeta.title, 'Anh Thơ invited you to Voca — Get +5 Bonus Diamonds');
  assert.equal(pubMeta.image, 'https://voca.study/api/og/card?kind=referral&code=VOCA-7K2M');
  assert.equal(pubMeta.imageWidth, 1200);
  assert.equal(pubMeta.imageHeight, 630);
  const handoff = buildReferralAndroidHandoffHtml(pubMeta);
  assert.match(handoff, /Anh Thơ/);
  assert.match(handoff, /https:\/\/lh3\.googleusercontent\.com\/a\/photo/);

  const privMeta = await resolveReferralOg(
    new URL('https://voca.study/r/7k2m'),
    { SUPABASE_ANON_KEY: 'anon-fixture', SUPABASE_URL: 'https://supabase.test' },
    { fetchImpl: async () => new Response('null', { status: 200 }) },
  );
  assert.equal(privMeta.title, 'You’re invited to Voca — Get +5 Bonus Diamonds');
  assert.equal(privMeta.image, 'https://voca.study/og-referral.png');
  assert.equal(privMeta.inviterName, undefined);
});

test('/api/og/card proxies dynamic PNGs and falls back to static scrapbook PNG when upstream returns 404', async () => {
  const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const okRes = await handleOgCardProxy(
    {
      request: new Request('https://voca.study/api/og/card?kind=referral&code=7k2m'),
      env: { SUPABASE_URL: 'https://supabase.test' },
    },
    {
      fetchImpl: async (url) => {
        assert.equal(url, 'https://supabase.test/functions/v1/og-card?kind=referral&code=VOCA-7K2M');
        return new Response(fakePng, { status: 200, headers: { 'Content-Type': 'image/png' } });
      },
    },
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get('Content-Type'), 'image/png');
  assert.deepEqual(new Uint8Array(await okRes.arrayBuffer()), fakePng);

  const fallbackRes = await handleOgCardProxy(
    {
      request: new Request('https://voca.study/api/og/card?kind=referral&code=7k2m'),
      env: {
        SUPABASE_URL: 'https://supabase.test',
        ASSETS: {
          fetch: async (req) => {
            assert.equal(new URL(req.url).pathname, '/og-referral.png');
            return new Response(fakePng, { status: 200, headers: { 'Content-Type': 'image/png' } });
          },
        },
      },
    },
    {
      fetchImpl: async () => new Response('Not Found', { status: 404 }),
    },
  );
  assert.equal(fallbackRes.status, 200);
  assert.equal(fallbackRes.headers.get('Content-Type'), 'image/png');
});

test('rewriteHtmlWithOg escapes HTML safely and /api/* requests pass through untouched', async () => {
  const rewritten = rewriteHtmlWithOg(SAMPLE_INDEX_HTML, {
    title: 'Bad "><script>alert(1)</script>',
    description: 'Safe & sound',
    image: 'https://voca.study/og-referral.png',
    imageAlt: 'Alt "quote"',
    url: 'https://voca.study/r/VOCA-7K2M',
  });
  assert.equal(rewritten.includes('<script>alert(1)</script>'), false);
  assert.match(rewritten, /<title>Bad &quot;&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/title>/);

  const { next, getCalls } = mockNext();
  await onRequest({
    request: new Request('https://voca.study/api/video-info?videoId=dQw4w9WgXcQ', {
      headers: { 'User-Agent': 'Discordbot/2.0' },
    }),
    env: {},
    next,
  });
  assert.equal(getCalls(), 1);
});
