/**
 * Dynamic Open Graph & Twitter Card metadata resolver for canonical voca.study share links:
 * - /r/:code                 -> Referral invite card + redirect to app.voca.study/invite/:code
 * - /video?id=...            -> YouTube video thumbnail, title & level from D1
 * - /explore?playlist=...    -> Shared playlist metadata via anon Supabase RPC
 * - /learner/:uuid           -> Public learner profile metadata via anon Supabase RPC
 */

const DEFAULT_ORIGIN = 'https://voca.study';
const APP_ORIGIN = 'https://app.voca.study';
const DEFAULT_IMAGE = `${DEFAULT_ORIGIN}/og-image.png?v=voca2`;
const REFERRAL_IMAGE = `${DEFAULT_ORIGIN}/og-referral.png`;
const PROFILE_IMAGE = `${DEFAULT_ORIGIN}/og-profile.png`;
const DEFAULT_SUPABASE_URL = 'https://edbkvzviqeulwzcnrrlb.supabase.co';

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const PLAYLIST_KEY_RE = /^[a-zA-Z0-9_-]{1,150}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REFERRAL_CODE_RE = /^(?:VOCA-)?[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4,8}$/;

const EXPLICIT_CRAWLER_RE =
  /(?:bot|crawler|spider|scraper|preview|unfurl|opengraph|metatags|iframely|facebookexternalhit|facebot|slack-imgproxy|line-poker|kakaotalk-scrap|embedly|vkshare|curl|wget|python|node-fetch|axios|got\/|okhttp|go-http)/i;

const APP_PREVIEW_FETCHER_RE =
  /(?:whatsapp|viber|snapchat|zalo|telegram|discord|slack|linkedin|pinterest|twitter|imessage)/i;

const BROWSER_ENGINE_RE = /(?:AppleWebKit\/|Gecko\/|Firefox\/|Chrome\/)/i;

const LEGACY_BROWSER_UA_RE =
  /\b(?:iPhone|iPad|iPod|Android|Mobile|Version\/\d+.*Safari)\b/i;

const STATIC_EXT_RE =
  /\.(?:js|mjs|cjs|css|map|png|jpg|jpeg|gif|webp|avif|svg|ico|json|webmanifest|wasm|xml|txt|woff|woff2|ttf|otf|mp3|mp4|webm|pdf)$/i;

const ALLOWED_IMAGE_HOSTS = new Set([
  'i.ytimg.com',
  'img.youtube.com',
  'voca.study',
  'app.voca.study',
]);

const ALLOWED_AVATAR_HOSTS = new Set([
  'voca.study',
  'app.voca.study',
  'lh3.googleusercontent.com',
  'avatars.githubusercontent.com',
]);

const DYNAMIC_OG_CARD_PREFIX = `${DEFAULT_ORIGIN}/api/og/card?`;

const YT_HQDEFAULT_RE = /^https:\/\/i\.ytimg\.com\/vi\/[a-zA-Z0-9_-]{11}\/hqdefault\.jpg$/;

export function isSocialCrawler(userAgent) {
  if (!userAgent || typeof userAgent !== 'string') return false;
  if (EXPLICIT_CRAWLER_RE.test(userAgent)) return true;
  if (APP_PREVIEW_FETCHER_RE.test(userAgent) && !BROWSER_ENGINE_RE.test(userAgent)) {
    return true;
  }
  return false;
}

export function isBrowserNavigation(request) {
  const userAgent = request.headers.get('User-Agent') || '';
  if (isSocialCrawler(userAgent)) return false;

  const fetchMode = request.headers.get('Sec-Fetch-Mode');
  const fetchDest = request.headers.get('Sec-Fetch-Dest');
  if (fetchMode === 'navigate' || fetchDest === 'document') {
    return true;
  }

  // Legacy mobile browsers and in-app WebViews (e.g. Safari < 16.4) omit
  // Sec-Fetch-* headers but send a browser engine UA with Accept: text/html.
  if (!fetchMode && !fetchDest) {
    const accept = request.headers.get('Accept') || '';
    if (
      accept.includes('text/html') &&
      BROWSER_ENGINE_RE.test(userAgent) &&
      LEGACY_BROWSER_UA_RE.test(userAgent)
    ) {
      return true;
    }
  }
  return false;
}

export function isStaticAssetPath(pathname) {
  return STATIC_EXT_RE.test(pathname || '');
}

export function normalizeReferralCode(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/\s+/g, '').toUpperCase();
  if (!REFERRAL_CODE_RE.test(cleaned)) return null;
  return cleaned.startsWith('VOCA-') ? cleaned : `VOCA-${cleaned}`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateText(value, maxLen) {
  const clean = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}\u2026`;
}

function getAllowedSupabaseHost(supabaseUrl) {
  try {
    return new URL(supabaseUrl || DEFAULT_SUPABASE_URL).hostname;
  } catch {
    return new URL(DEFAULT_SUPABASE_URL).hostname;
  }
}

function safeImageUrl(candidate, fallback = DEFAULT_IMAGE, supabaseUrl = DEFAULT_SUPABASE_URL) {
  if (!candidate || typeof candidate !== 'string') return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return fallback;
    if (
      ALLOWED_IMAGE_HOSTS.has(parsed.hostname) ||
      parsed.hostname === getAllowedSupabaseHost(supabaseUrl)
    ) {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function safeAvatarUrl(candidate, supabaseUrl = DEFAULT_SUPABASE_URL) {
  if (!candidate || typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/avatars/') || trimmed.startsWith('/assets/avatars/')) {
    return `${DEFAULT_ORIGIN}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) {
      return null;
    }
    if (
      ALLOWED_AVATAR_HOSTS.has(parsed.hostname) ||
      parsed.hostname === getAllowedSupabaseHost(supabaseUrl)
    ) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function inferImageMeta(imageUrl) {
  if (
    imageUrl === DEFAULT_IMAGE ||
    imageUrl === REFERRAL_IMAGE ||
    imageUrl === PROFILE_IMAGE ||
    (typeof imageUrl === 'string' && imageUrl.startsWith(DYNAMIC_OG_CARD_PREFIX))
  ) {
    return { imageType: 'image/png', imageWidth: 1200, imageHeight: 630 };
  }
  if (YT_HQDEFAULT_RE.test(imageUrl)) {
    return { imageType: 'image/jpeg', imageWidth: 480, imageHeight: 360 };
  }
  return { imageType: null, imageWidth: null, imageHeight: null };
}

function extractLevelLabel(rawLevels, primaryLang) {
  if (!rawLevels) return null;
  let parsed = rawLevels;
  if (typeof rawLevels === 'string') {
    try {
      parsed = JSON.parse(rawLevels);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const pick = (entry) => {
    if (typeof entry === 'string' && entry.trim()) return entry.trim();
    if (entry && typeof entry === 'object' && typeof entry.label === 'string' && entry.label.trim()) {
      return entry.label.trim();
    }
    return null;
  };
  if (primaryLang && parsed[primaryLang]) {
    const label = pick(parsed[primaryLang]);
    if (label) return label;
  }
  for (const val of Object.values(parsed)) {
    const label = pick(val);
    if (label) return label;
  }
  return null;
}

async function callAnonSupabaseRpc(env, fnName, params, { timeoutMs = 2500, fetchImpl = fetch } = {}) {
  const anonKey = env?.SUPABASE_ANON_KEY;
  if (!anonKey) return null;
  const baseUrl = (env?.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, '');
  try {
    const response = await fetchImpl(`${baseUrl}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'manual',
    });
    if (!response.ok) return null;
    const text = await response.text();
    if (!text.trim() || text.trim() === 'null') return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function resolveReferralRoute(url) {
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length === 0 || (segments[0] !== 'r' && segments[0] !== 'invite')) {
    return null;
  }
  if (segments.length > 2) return null;

  const code = segments.length === 2 ? normalizeReferralCode(segments[1]) : null;
  if (!code) {
    return {
      kind: 'referral',
      code: null,
      title: 'You\u2019re invited to Voca \u2014 Get +5 Bonus Diamonds',
      description:
        'Watch YouTube with interactive subtitles, dictionary lookups, and SRS flashcards. Save 3 words to unlock +5 bonus diamonds.',
      image: REFERRAL_IMAGE,
      imageAlt: 'You\u2019re invited to Voca \u2014 +5 Bonus Diamonds',
      url: `${DEFAULT_ORIGIN}/`,
      redirectTo: `${APP_ORIGIN}/`,
    };
  }

  return {
    kind: 'referral',
    code,
    title: 'You\u2019re invited to Voca \u2014 Get +5 Bonus Diamonds',
    description: `Use invite code ${code} on Voca and save 3 words to unlock +5 bonus AI subtitle diamonds for both of you.`,
    image: REFERRAL_IMAGE,
    imageAlt: `Voca invite code ${code} \u2014 +5 Bonus Diamonds`,
    url: `${DEFAULT_ORIGIN}/r/${code}`,
    redirectTo: `${APP_ORIGIN}/invite/${code}`,
  };
}

export async function resolveReferralOg(url, env, { fetchImpl = fetch } = {}) {
  const base = resolveReferralRoute(url);
  if (!base || !base.code) return base;

  const card = await callAnonSupabaseRpc(
    env,
    'get_public_referral_card',
    { p_code: base.code },
    { timeoutMs: 2000, fetchImpl },
  );
  if (!card || typeof card !== 'object') {
    return base;
  }

  const rawName = typeof card.name === 'string' ? card.name.trim() : '';
  const inviterName = rawName ? truncateText(rawName, 40) : null;
  if (!inviterName) return base;

  const inviterAvatar = safeAvatarUrl(card.avatarUrl, env?.SUPABASE_URL);
  const dynamicImage = `${DEFAULT_ORIGIN}/api/og/card?kind=referral&code=${encodeURIComponent(base.code)}`;
  return {
    ...base,
    inviterName,
    inviterAvatar,
    title: `${inviterName} invited you to Voca \u2014 Get +5 Bonus Diamonds`,
    description: `${inviterName} shared invite code ${base.code}. Watch YouTube with interactive subtitles and save 3 words to unlock +5 bonus diamonds for both of you.`,
    image: dynamicImage,
    ...inferImageMeta(dynamicImage),
    imageAlt: `${inviterName} invited you to Voca \u2014 +5 Bonus Diamonds`,
  };
}

async function resolveVideoOg(url, env) {
  const segments = url.pathname.split('/').filter(Boolean);
  const rawId =
    segments.length === 2 ? segments[1] : url.searchParams.get('id') || url.searchParams.get('v');
  if (!rawId || !VIDEO_ID_RE.test(rawId)) return null;

  const thumb = `https://i.ytimg.com/vi/${rawId}/hqdefault.jpg`;
  const canonical = `${DEFAULT_ORIGIN}/video?id=${rawId}`;

  let row = null;
  if (env?.VOCAB_DB) {
    try {
      row = await env.VOCAB_DB.prepare(
        'SELECT title, channel, levels, primary_language, embed_blocked FROM video_languages WHERE video_id = ?',
      )
        .bind(rawId)
        .first();
    } catch {
      row = null;
    }
  }

  if (row && !row.embed_blocked && typeof row.title === 'string' && row.title.trim()) {
    const title = truncateText(row.title, 78);
    const channel = typeof row.channel === 'string' ? truncateText(row.channel, 42) : '';
    const level = extractLevelLabel(row.levels, row.primary_language);
    const parts = [
      channel,
      level,
      'Watch with interactive subtitles, dictionary & SRS flashcards on Voca.',
    ].filter(Boolean);

    return {
      kind: 'video',
      title: `${title} \u2014 Study on Voca`,
      description: truncateText(parts.join(' \u00b7 '), 180),
      image: thumb,
      ...inferImageMeta(thumb),
      imageAlt: title,
      url: canonical,
    };
  }

  return {
    kind: 'video',
    title: 'Watch & Study on Voca',
    description:
      'Learn languages from this YouTube video with interactive dual subtitles, dictionary lookups, and spaced repetition on Voca.',
    image: thumb,
    ...inferImageMeta(thumb),
    imageAlt: 'Study YouTube video on Voca',
    url: canonical,
  };
}

async function resolvePlaylistOg(url, env, fetchImpl) {
  const key = url.searchParams.get('playlist');
  if (!key || !PLAYLIST_KEY_RE.test(key)) return null;

  const playlist = await callAnonSupabaseRpc(
    env,
    'get_shared_playlist',
    { p_share_key: key },
    { fetchImpl },
  );
  if (!playlist || typeof playlist !== 'object' || !playlist.title) return null;

  const title = truncateText(playlist.title, 76);
  const videoCount = Number.isFinite(Number(playlist.video_count))
    ? Number(playlist.video_count)
    : Array.isArray(playlist.video_ids)
      ? playlist.video_ids.length
      : 0;
  const level = typeof playlist.level === 'string' ? playlist.level.trim() : '';
  const desc = typeof playlist.description === 'string' ? truncateText(playlist.description, 110) : '';
  const summaryParts = [
    videoCount > 0 ? `${videoCount} ${videoCount === 1 ? 'video' : 'videos'}` : '',
    level,
    desc || 'Interactive subtitles & SRS vocabulary on Voca.',
  ].filter(Boolean);

  const firstVideoId =
    Array.isArray(playlist.video_ids) &&
    typeof playlist.video_ids[0] === 'string' &&
    VIDEO_ID_RE.test(playlist.video_ids[0])
      ? playlist.video_ids[0]
      : null;
  const fallbackThumb = firstVideoId
    ? `https://i.ytimg.com/vi/${firstVideoId}/hqdefault.jpg`
    : DEFAULT_IMAGE;

  const image = safeImageUrl(playlist.thumbnail, fallbackThumb, env?.SUPABASE_URL);

  return {
    kind: 'playlist',
    title: `${title} \u2014 Voca Study Playlist`,
    description: truncateText(summaryParts.join(' \u00b7 '), 180),
    image,
    ...inferImageMeta(image),
    imageAlt: title,
    url: `${DEFAULT_ORIGIN}/explore?playlist=${encodeURIComponent(key)}`,
  };
}

async function resolveLearnerOg(url, env, fetchImpl) {
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length !== 2 || segments[0] !== 'learner' || !UUID_RE.test(segments[1])) {
    return null;
  }
  const learnerId = segments[1];
  const profile = await callAnonSupabaseRpc(
    env,
    'get_shared_learner_profile',
    { p_user_id: learnerId },
    { fetchImpl },
  );
  if (!profile || typeof profile !== 'object') return null;

  const rawName = typeof profile.name === 'string' ? profile.name.trim() : '';
  const name = truncateText(rawName || 'Voca Learner', 48);
  const level = Number.isFinite(Number(profile.level)) ? Number(profile.level) : 1;
  const streak = Number.isFinite(Number(profile.currentStreak)) ? Number(profile.currentStreak) : 0;
  const mastered = Number.isFinite(Number(profile.wordsMastered))
    ? Number(profile.wordsMastered)
    : 0;

  const stats = [
    `Level ${level}`,
    streak > 0 ? `${streak}-day streak` : '',
    mastered > 0 ? `${mastered} words mastered` : '',
    'Learn languages from YouTube on Voca.',
  ].filter(Boolean);

  const dynamicProfileImage = `${DEFAULT_ORIGIN}/api/og/card?kind=learner&id=${encodeURIComponent(learnerId)}`;

  return {
    kind: 'learner',
    title: `${name} on Voca`,
    description: truncateText(stats.join(' \u00b7 '), 180),
    image: dynamicProfileImage,
    ...inferImageMeta(dynamicProfileImage),
    imageAlt: `${name} \u2014 Voca learner profile`,
    url: `${DEFAULT_ORIGIN}/learner/${learnerId}`,
  };
}

export async function resolveOgMetadata(url, env, { fetchImpl = fetch } = {}) {
  const referral = await resolveReferralOg(url, env, { fetchImpl });
  if (referral) return referral;

  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  if (segments[0] === 'explore' && url.searchParams.has('playlist')) {
    return resolvePlaylistOg(url, env, fetchImpl);
  }
  if (segments[0] === 'video') {
    if (url.searchParams.has('playlist') && !url.searchParams.has('id') && !url.searchParams.has('v') && segments.length === 1) {
      return resolvePlaylistOg(url, env, fetchImpl);
    }
    return resolveVideoOg(url, env);
  }
  if (segments[0] === 'learner' && segments.length === 2) {
    return resolveLearnerOg(url, env, fetchImpl);
  }

  return null;
}

function replaceMetaTag(html, attrName, attrValue, newContent) {
  const escapedContent = escapeHtml(newContent);
  const escapedAttr = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `<meta\\s+[^>]*${attrName}=["']${escapedAttr}["'][^>]*>`,
    'i',
  );
  const replacement = `<meta ${attrName}="${attrValue}" content="${escapedContent}">`;
  if (pattern.test(html)) {
    return html.replace(pattern, () => replacement);
  }
  return html.replace(/<\/head>/i, () => `  ${replacement}\n</head>`);
}

function removeMetaTag(html, attrName, attrValue) {
  const escapedAttr = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `[ \\t]*<meta\\s+[^>]*${attrName}=["']${escapedAttr}["'][^>]*>\\r?\\n?`,
    'ig',
  );
  return html.replace(pattern, '');
}

export function rewriteHtmlWithOg(html, meta) {
  if (!meta) return html;
  let out = html;
  const safeTitle = escapeHtml(meta.title);
  const safeUrl = escapeHtml(meta.url);
  const inferred = inferImageMeta(meta.image);
  const imageType = meta.imageType !== undefined ? meta.imageType : inferred.imageType;
  const imageWidth = meta.imageWidth !== undefined ? meta.imageWidth : inferred.imageWidth;
  const imageHeight = meta.imageHeight !== undefined ? meta.imageHeight : inferred.imageHeight;

  if (/<title>[\s\S]*?<\/title>/i.test(out)) {
    out = out.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${safeTitle}</title>`);
  } else {
    out = out.replace(/<\/head>/i, () => `  <title>${safeTitle}</title>\n</head>`);
  }
  if (/<link\s+[^>]*rel=["']canonical["'][^>]*>/i.test(out)) {
    out = out.replace(
      /<link\s+[^>]*rel=["']canonical["'][^>]*>/i,
      () => `<link rel="canonical" href="${safeUrl}">`,
    );
  }

  out = replaceMetaTag(out, 'name', 'description', meta.description);
  out = replaceMetaTag(out, 'property', 'og:title', meta.title);
  out = replaceMetaTag(out, 'property', 'og:description', meta.description);
  out = replaceMetaTag(out, 'property', 'og:url', meta.url);
  out = replaceMetaTag(out, 'property', 'og:image', meta.image);
  out = replaceMetaTag(out, 'property', 'og:image:secure_url', meta.image);
  out = imageType
    ? replaceMetaTag(out, 'property', 'og:image:type', imageType)
    : removeMetaTag(out, 'property', 'og:image:type');
  out = imageWidth
    ? replaceMetaTag(out, 'property', 'og:image:width', String(imageWidth))
    : removeMetaTag(out, 'property', 'og:image:width');
  out = imageHeight
    ? replaceMetaTag(out, 'property', 'og:image:height', String(imageHeight))
    : removeMetaTag(out, 'property', 'og:image:height');
  out = replaceMetaTag(out, 'property', 'og:image:alt', meta.imageAlt || meta.title);
  out = replaceMetaTag(out, 'name', 'twitter:card', 'summary_large_image');
  out = replaceMetaTag(out, 'name', 'twitter:title', meta.title);
  out = replaceMetaTag(out, 'name', 'twitter:description', meta.description);
  out = replaceMetaTag(out, 'name', 'twitter:image', meta.image);
  out = replaceMetaTag(out, 'name', 'twitter:image:alt', meta.imageAlt || meta.title);
  return out;
}

function buildReferralOgMetaTags(meta) {
  const title = escapeHtml(meta.title);
  const desc = escapeHtml(meta.description);
  const image = escapeHtml(meta.image);
  const imageAlt = escapeHtml(meta.imageAlt || meta.title);
  const url = escapeHtml(meta.url);

  return `  <title>${title}</title>
  <meta name="description" content="${desc}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Voca">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:secure_url" content="${image}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${imageAlt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${desc}">
  <meta name="twitter:image" content="${image}">
  <meta name="twitter:image:alt" content="${imageAlt}">`;
}

export function buildReferralCrawlerHtml(meta) {
  const redirectTo = escapeHtml(meta.redirectTo || `${APP_ORIGIN}/`);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
${buildReferralOgMetaTags(meta)}
</head>
<body>
  <p><a href="${redirectTo}">Open Voca</a></p>
</body>
</html>`;
}

export function buildReferralAndroidHandoffHtml(meta) {
  const redirectUrl = meta.redirectTo || `${APP_ORIGIN}/`;
  const redirectTo = escapeHtml(redirectUrl);
  const code = meta.code ? escapeHtml(meta.code) : '';
  const inviterName = meta.inviterName ? escapeHtml(meta.inviterName) : '';
  const inviterAvatar = meta.inviterAvatar ? escapeHtml(meta.inviterAvatar) : '';
  const stampSrc = inviterAvatar || `${DEFAULT_ORIGIN}/landing/saigon.webp`;
  const intentPath = meta.code ? `invite/${encodeURIComponent(meta.code)}` : 'explore';
  const androidIntentHref = escapeHtml(
    `intent://${intentPath}#Intent;scheme=voca;package=com.voca.voca_flutter;S.browser_fallback_url=${encodeURIComponent(redirectUrl)};end`,
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
${buildReferralOgMetaTags(meta)}
  <style>
    :root { color-scheme: light dark; --bg: #F4E8EC; --paper: #FAF4F6; --card: #FFFFFF; --text: #291A20; --muted: #69545C; --border: #E9DCE1; --rose: #BD4262; --rose-ink: #FFFFFF; --rose-soft: #FFE1E8; --pill-bg: #E6F7F5; --pill-border: #B6E6E1; --pill-ink: #00504B; }
    @media (prefers-color-scheme: dark) { :root { --bg: #141213; --paper: #1D181A; --card: #272024; --text: #F7EFF2; --muted: #C2B2B9; --border: #3A3035; --rose: #E878A1; --rose-ink: #240914; --rose-soft: #3D1F2C; --pill-bg: #15343D; --pill-border: #235461; --pill-ink: #9DE3F5; } }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100svh; display: grid; place-items: center; padding: 24px; background: var(--bg); color: var(--text); font-family: "Nunito", ui-rounded, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    main { position: relative; width: 100%; max-width: 404px; background: var(--paper); border: 1.5px solid var(--border); border-radius: 28px; padding: 30px 24px 26px; text-align: center; box-shadow: 0 18px 42px rgba(41, 26, 32, 0.10); }
    .stamp { position: relative; width: 104px; height: 104px; margin: 4px auto 18px; padding: 8px; background: var(--card); border: 2px dashed var(--border); border-radius: 20px; transform: rotate(-3deg); box-shadow: 0 10px 24px rgba(41, 26, 32, 0.10); }
    .tape { position: absolute; top: -11px; left: 50%; width: 58px; height: 18px; margin-left: -29px; background: rgba(255, 198, 214, 0.85); border-radius: 3px; transform: rotate(5deg); }
    .stamp img { width: 100%; height: 100%; object-fit: cover; border-radius: ${inviterAvatar ? '999px' : '12px'}; display: block; }
    .pill { display: inline-block; padding: 6px 14px; border-radius: 999px; background: var(--pill-bg); border: 1px solid var(--pill-border); color: var(--pill-ink); font-size: 13px; font-weight: 800; margin-bottom: 12px; }
    h1 { margin: 0 0 10px; font-size: 24px; line-height: 1.2; font-weight: 800; }
    h1 .name { color: var(--rose); display: block; }
    p { margin: 0 0 18px; font-size: 14px; line-height: 1.5; color: var(--muted); }
    .code { display: inline-block; padding: 10px 18px; background: var(--card); border-radius: 14px; border: 1.5px dashed var(--rose); color: var(--rose); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 18px; font-weight: 800; letter-spacing: 0.08em; margin-bottom: 20px; }
    .actions { display: grid; gap: 10px; }
    a.btn { display: flex; align-items: center; justify-content: center; min-height: 48px; padding: 12px 18px; border-radius: 14px; font-size: 15px; font-weight: 800; text-decoration: none; }
    a.primary { background: var(--rose); color: var(--rose-ink); }
    a.secondary { background: var(--card); color: var(--text); border: 1.5px solid var(--border); }
  </style>
</head>
<body>
  <main>
    <div class="stamp">
      <div class="tape" aria-hidden="true"></div>
      <img src="${stampSrc}" alt="" width="88" height="88" referrerpolicy="no-referrer">
    </div>
    <div class="pill">+5 Bonus Diamonds</div>
    <h1>${inviterName ? `<span class="name">${inviterName}</span>invited you to Voca` : 'You\u2019re invited to Voca'}</h1>
    <p>Open Voca to apply this invite code and save 3 words to unlock +5 bonus diamonds for both of you.</p>
    ${code ? `<div class="code">${code}</div>` : ''}
    <div class="actions">
      <a class="btn primary" href="${androidIntentHref}">Open in Voca App</a>
      <a class="btn secondary" href="${redirectTo}">Continue on Web</a>
    </div>
  </main>
</body>
</html>`;
}
