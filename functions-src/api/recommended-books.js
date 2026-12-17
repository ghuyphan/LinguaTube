/**
 * Recommended Books API (Cloudflare Pages Function)
 * Mirrors /api/recommended-videos for Mode 2 (Read & Speak):
 * returns public metadata + official reading links + real book covers (zero hosted prose).
 *
 * Route: GET /api/recommended-books?lang=ja&level=N3&category=fantasy&q=...&limit=24&offset=0
 */

import { jsonResponse, handleOptions, sanitizeLanguage } from '../utils/utils.js';
import {
  consumeRateLimit,
  getClientIdentifier,
  rateLimitResponse,
} from '../middlewares/rate-limiter.js';
import {
  getRecommendedBooks,
  VALID_BOOK_CATEGORIES,
} from '../data/recommended-books.js';

const RATE_LIMIT_CONFIG = {
  max: 120,
  windowSeconds: 60,
  keyPrefix: 'recommended_books',
};

const LEVEL_REGEX = /^[A-Za-z0-9]{1,10}$/;

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return handleOptions(['GET', 'OPTIONS'], request);
  }
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405, {}, request);
  }

  const rateLimit = await consumeRateLimit(
    env?.TRANSCRIPT_CACHE,
    getClientIdentifier(request),
    RATE_LIMIT_CONFIG,
    context
  );
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit.resetAt);

  const url = new URL(request.url);
  const rawLang = url.searchParams.get('lang') || 'ja';
  const lang = sanitizeLanguage(rawLang);
  if (!lang) {
    return jsonResponse({ error: 'Unsupported language' }, 400, {}, request);
  }

  const rawLevel = (url.searchParams.get('level') || '').trim();
  const level = rawLevel && rawLevel.toLowerCase() !== 'all' ? rawLevel : '';
  if (level && !LEVEL_REGEX.test(level)) {
    return jsonResponse({ error: 'Invalid level filter' }, 400, {}, request);
  }

  const rawCategory = (url.searchParams.get('category') || '').trim().toLowerCase();
  const category = rawCategory && rawCategory !== 'all' ? rawCategory : '';
  if (category && !VALID_BOOK_CATEGORIES.has(category)) {
    return jsonResponse({ error: 'Invalid category filter' }, 400, {}, request);
  }

  const query = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const rawLimit = Number.parseInt(url.searchParams.get('limit') || '24', 10);
  const rawOffset = Number.parseInt(url.searchParams.get('offset') || '0', 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 24;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

  let books;
  let hasMore;
  let source;
  try {
    ({ books, hasMore, source } = await getRecommendedBooks(env?.VOCAB_DB, {
      lang,
      level,
      category,
      query,
      limit,
      offset,
    }));
  } catch (error) {
    console.error('[RecommendedBooks] D1 retrieval failed:', error?.message || error);
    return jsonResponse(
      { success: false, error: 'Recommended books temporarily unavailable' },
      503,
      { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Retry-After': '5' },
      request
    );
  }

  return jsonResponse(
    {
      success: true,
      language: lang,
      level: level || undefined,
      category: category || undefined,
      query: query || undefined,
      count: books.length,
      offset,
      hasMore,
      books,
      source,
    },
    200,
    { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' },
    request
  );
}
