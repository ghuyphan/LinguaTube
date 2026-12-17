/**
 * Ephemeral Reading URL Extractor API (Cloudflare Pages Function)
 * Route: POST /api/reading/extract
 *
 * Mirrors Home's paste-link flow for Mode 2 (Read & Speak):
 * - Accepts a public http/https novel or article URL.
 * - Fetches on demand with strict SSRF checks, Shift_JIS/UTF-8 decoding,
 *   and ruby (<rt>/<rp>) stripping.
 * - Uses Edge Cache (24h TTL) to avoid redundant upstream fetches; responds with Cache-Control: private, no-store.
 */

import {
  jsonResponse,
  handleOptions,
  getRequestJson,
  sha256,
} from '../../utils/utils.js';
import { getEdgeCacheJson, putEdgeCacheJson } from '../../utils/edge-cache.js';
import {
  isPublicDomainReadingHost,
  upsertDiscoveredBook,
} from '../../data/recommended-books.js';
import { readBoundedBody } from '../../utils/response-body.js';
import { validateAuthToken, getUserTier } from '../../middlewares/auth.js';
import {
  consumeRateLimit,
  getClientIdentifier,
  rateLimitResponse,
  getRateLimitHeaders,
  getTieredConfig,
} from '../../middlewares/rate-limiter.js';

const RATE_LIMIT_CONFIG = {
  max: { anonymous: 30, free: 120, pro: 600, premium: 1200 },
  windowSeconds: 3600,
  keyPrefix: 'reading-extract',
};

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };
const EXTRACT_CACHE_TTL_SECONDS = 24 * 3600;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_CONTENT_CHARS = 150000;
const MAX_REDIRECTS = 3;

const HTML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
};

export function validatePublicHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host.includes('[') || host.includes(':')) return null;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa') ||
    !host.includes('.')
  ) {
    return null;
  }

  // Block raw IPv4 private, loopback, link-local, CGNAT, and obfuscated numeric hosts.
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return null;
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return null;
    }
  }

  return parsed.toString();
}

export function decodeHtmlEntities(text) {
  if (!text) return '';
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : full;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : full;
    }
    return HTML_ENTITIES[entity.toLowerCase()] ?? full;
  });
}

function stripTags(html) {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/[\t\r\n ]+/g, ' ')
    .trim();
}

function decodeHtmlBytes(bytes, contentTypeHeader = '') {
  const headerMatch = /charset\s*=\s*["']?([a-zA-Z0-9_-]+)/i.exec(contentTypeHeader);
  let charset = headerMatch ? headerMatch[1].toLowerCase() : '';
  if (!charset) {
    // Peek first 2 KB as ASCII to inspect <meta charset=...> (Aozora Bunko uses Shift_JIS)
    const headAscii = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
    const metaMatch = /charset\s*=\s*["']?([a-zA-Z0-9_-]+)/i.exec(headAscii);
    if (metaMatch) charset = metaMatch[1].toLowerCase();
  }
  const normalized =
    charset === 'sjis' || charset === 'shift_jis' || charset === 'shift-jis' || charset === 'x-sjis' || charset === 'cp932'
      ? 'shift_jis'
      : (charset === 'euc-jp' || charset === 'euc_jp' ? 'euc-jp' : 'utf-8');
  try {
    return new TextDecoder(normalized, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

function extractBalancedTag(html, openTagRegex) {
  const match = openTagRegex.exec(html);
  if (!match) return null;
  const tagName = match[1].toLowerCase();
  const startIdx = match.index + match[0].length;
  const tagScan = new RegExp(`<(\\/?)${tagName}\\b[^>]*>`, 'gi');
  tagScan.lastIndex = startIdx;
  let depth = 1;
  let next;
  while ((next = tagScan.exec(html)) !== null) {
    if (next[1] === '/') {
      depth -= 1;
      if (depth === 0) return html.slice(startIdx, next.index);
    } else if (!next[0].endsWith('/>')) {
      depth += 1;
    }
  }
  return html.slice(startIdx);
}

function resolveSafeUrl(rawHref, baseUrl) {
  if (!rawHref) return null;
  try {
    const resolved = new URL(decodeHtmlEntities(rawHref.trim()), baseUrl).toString();
    return validatePublicHttpUrl(resolved);
  } catch {
    return null;
  }
}

function extractMetaContent(html, attrName, attrValue) {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(`<meta\\b[^>]*${attrName}\\s*=\\s*["']${escaped}["'][^>]*content\\s*=\\s*["']([^"']+)["'][^>]*>`, 'i');
  const re2 = new RegExp(`<meta\\b[^>]*content\\s*=\\s*["']([^"']+)["'][^>]*${attrName}\\s*=\\s*["']${escaped}["'][^>]*>`, 'i');
  const hit = re1.exec(html) || re2.exec(html);
  return hit ? decodeHtmlEntities(hit[1]).trim() : null;
}

export function extractArticleFromHtml(html, pageUrl) {
  const safeHtml = typeof html === 'string' ? html : '';

  // 1. Metadata: title, author, coverUrl, nextChapterUrl
  const titleCandidates = [
    extractBalancedTag(safeHtml, /<(p|div|h1|h2)\b[^>]*class=["'][^"']*(?:p-novel__title|novel_subtitle|widget-episodeTitle)[^"']*["'][^>]*>/i),
    extractBalancedTag(safeHtml, /<(h1)\b[^>]*>/i),
    extractMetaContent(safeHtml, 'property', 'og:title'),
    extractBalancedTag(safeHtml, /<(title)\b[^>]*>/i),
  ];
  const title =
    titleCandidates.map((t) => (t ? stripTags(t) : '')).find((t) => t.length > 0) ||
    new URL(pageUrl).hostname;

  const authorCandidates = [
    extractBalancedTag(safeHtml, /<(div|span|a|p)\b[^>]*class=["'][^"']*(?:p-novel__author|novel_writername|author)[^"']*["'][^>]*>/i),
    extractMetaContent(safeHtml, 'name', 'author'),
  ];
  const author =
    authorCandidates.map((a) => (a ? stripTags(a) : '')).find((a) => a.length > 0 && a.length <= 80) ||
    null;

  const rawCover =
    extractMetaContent(safeHtml, 'property', 'og:image') ||
    extractMetaContent(safeHtml, 'name', 'twitter:image');
  const coverUrl = resolveSafeUrl(rawCover, pageUrl);

  let nextChapterUrl = null;
  const extractHref = (tag) => /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || null;
  const nextTagPatterns = [
    /<link\b(?=[^>]*\brel\s*=\s*["']next["'])[^>]*>/i,
    /<a\b(?=[^>]*\bclass\s*=\s*["'][^"']*c-pager__item--next[^"']*["'])[^>]*>/i,
    /<a\b(?=[^>]*\bid\s*=\s*["']contentMain-readNextEpisode["'])[^>]*>/i,
    /<a\b(?=[^>]*\brel\s*=\s*["']next["'])[^>]*>/i,
  ];
  for (const pat of nextTagPatterns) {
    const m = pat.exec(safeHtml);
    if (m) {
      nextChapterUrl = resolveSafeUrl(extractHref(m[0]), pageUrl);
      if (nextChapterUrl) break;
    }
  }
  if (!nextChapterUrl) {
    const labelMatch = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>\s*(?:次へ|次の話|次話|Next\s*Chapter)\b/i.exec(safeHtml);
    if (labelMatch?.[1]) {
      nextChapterUrl = resolveSafeUrl(labelMatch[1], pageUrl);
    }
  }

  // 2. Main prose body selection (Syosetsu, Kakuyomu, Aozora Bunko, NHK Easy, Wikisource, Gutenberg, generic)
  const containerPatterns = [
    /<(div)\b[^>]*id=["']novel_honbun["'][^>]*>/i,
    /<(div)\b[^>]*class=["'][^"']*(?:p-novel__body|js-novel-text|widget-episodeBody|main_text|mw-parser-output)[^"']*["'][^>]*>/i,
    /<(div)\b[^>]*id=["']js-article-body["'][^>]*>/i,
    /<(article)\b[^>]*>/i,
    /<(main)\b[^>]*>/i,
    /<(body)\b[^>]*>/i,
  ];

  let bodyHtml = safeHtml;
  for (const pat of containerPatterns) {
    const candidate = extractBalancedTag(safeHtml, pat);
    if (candidate && stripTags(candidate).length > 80) {
      bodyHtml = candidate;
      break;
    }
  }

  // 3. Remove ruby readings (<rt>, <rp>) and non-prose elements so tokenizers see clean text
  let cleaned = bodyHtml
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|svg|nav|header|footer|aside|rt|rp|button|form)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|section|article|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  cleaned = decodeHtmlEntities(cleaned);
  const paragraphs = cleaned
    .split(/\n+/)
    .map((line) => line.replace(/[\t\r ]+/g, ' ').trim())
    .filter((line) => line.length > 0);

  const content = paragraphs.join('\n\n').slice(0, MAX_CONTENT_CHARS);

  const pageTitleTag = extractBalancedTag(safeHtml, /<(title)\b[^>]*>/i);
  const rawPageTitle = pageTitleTag ? stripTags(pageTitleTag) : '';
  const seriesTitle = rawPageTitle.includes(' - ')
    ? rawPageTitle.split(' - ')[0].trim()
    : (extractMetaContent(safeHtml, 'property', 'og:title') || rawPageTitle);

  return {
    title: title.slice(0, 120),
    bookTitle: (seriesTitle || title).slice(0, 120),
    author,
    coverUrl,
    content,
    sourceUrl: pageUrl,
    nextChapterUrl,
  };
}

async function fetchPublicPage(initialUrl, signal) {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8,ko;q=0.7,zh;q=0.7,vi;q=0.6',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel().catch(() => {});
      const location = res.headers.get('location');
      const nextUrl = resolveSafeUrl(location, currentUrl);
      if (!nextUrl) throw new Error('Blocked unsafe redirect');
      currentUrl = nextUrl;
      continue;
    }

    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      const err = new Error(`Upstream page returned HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }

    const contentType = res.headers.get('content-type') || '';
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml') &&
      !contentType.includes('text/plain')
    ) {
      await res.body?.cancel().catch(() => {});
      const err = new Error('URL does not point to a readable text or HTML page');
      err.status = 415;
      throw err;
    }

    const bytes = await readBoundedBody(res, signal, MAX_HTML_BYTES);
    const decoded = decodeHtmlBytes(bytes, contentType);
    return { html: decoded, finalUrl: currentUrl, isPlainText: contentType.includes('text/plain') };
  }
  throw new Error('Too many redirects');
}

export async function onRequest(context) {
  const { request, env } = context;
  const reply = (data, status = 200, extra = {}) =>
    jsonResponse(data, status, { ...PRIVATE_NO_STORE, ...extra }, request);

  if (request.method === 'OPTIONS') {
    return handleOptions(['POST', 'OPTIONS'], request);
  }
  if (request.method !== 'POST') {
    return reply({ error: 'Method not allowed' }, 405);
  }

  const body = await getRequestJson(context).catch(() => null);
  const validUrl = validatePublicHttpUrl(body?.url);
  if (!validUrl) {
    return reply({ error: 'Invalid or unsupported URL' }, 400);
  }

  const isPublicDomain = isPublicDomainReadingHost(validUrl);
  const cacheKey = isPublicDomain ? `reading-extract/v1/${await sha256(validUrl)}` : null;
  if (cacheKey) {
    const cached = await getEdgeCacheJson(cacheKey);
    if (cached && typeof cached.content === 'string' && cached.content.length >= 15) {
      return reply(cached, 200, { 'X-Cache': 'HIT' });
    }
  }

  const authResult = await validateAuthToken(request, env, { accessState: 'cached' });
  if (authResult.response) return authResult.response;
  const tier = authResult.valid ? getUserTier(authResult.user) : 'anonymous';
  const rateCheck = await consumeRateLimit(
    null,
    getClientIdentifier(request, authResult),
    getTieredConfig(RATE_LIMIT_CONFIG, tier),
    context
  );
  if (!rateCheck.allowed) return rateLimitResponse(rateCheck.resetAt);

  try {
    const signal = AbortSignal.timeout(10000);
    const { html, finalUrl, isPlainText } = await fetchPublicPage(validUrl, signal);
    const extracted = isPlainText
      ? {
          title: new URL(finalUrl).hostname,
          author: null,
          coverUrl: null,
          content: html.replace(/\r\n/g, '\n').trim().slice(0, MAX_CONTENT_CHARS),
          sourceUrl: finalUrl,
          nextChapterUrl: null,
        }
      : extractArticleFromHtml(html, finalUrl);

    if (!extracted.content || extracted.content.length < 15) {
      return reply({ error: 'No readable text found on this page' }, 422);
    }

    const { bookTitle, ...publicPayload } = extracted;
    if (cacheKey && isPublicDomainReadingHost(finalUrl)) {
      putEdgeCacheJson(cacheKey, publicPayload, EXTRACT_CACHE_TTL_SECONDS, context);
    }
    if (env?.VOCAB_DB && isPublicDomainReadingHost(finalUrl)) {
      const p = upsertDiscoveredBook(env.VOCAB_DB, { ...publicPayload, bookTitle });
      if (context.waitUntil) context.waitUntil(p);
      else await p;
    }
    return reply(
      publicPayload,
      200,
      { 'X-Cache': 'MISS', ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt) }
    );
  } catch (error) {
    // Use 422 instead of 502 so Cloudflare's zone on voca.study does not
    // overwrite the JSON error (and strip CORS headers) with "error code: 502".
    const status = error?.status === 415 ? 415 : 422;
    const payload = { error: error?.message || 'Could not extract page' };
    if (typeof error?.status === 'number') payload.upstreamStatus = error.status;
    return reply(payload, status);
  }
}
