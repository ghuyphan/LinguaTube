/**
 * Recommended Books Catalog Data Layer (Cloudflare D1 `recommended_books`)
 *
 * Mirrors video-info-db.js for Mode 2 (Read & Speak):
 * - All book entries live in Cloudflare D1 (`VOCAB_DB.recommended_books`), seeded
 *   via `db/migrations/d1/20261217_recommended_books.sql` — zero hardcoded book lists.
 * - Stores ONLY public catalog metadata (title, author, language, level,
 *   category, cover URL, official public-domain URL). Never hosts prose.
 */

import { sha256 } from '../utils/utils.js';

export const VALID_BOOK_CATEGORIES = new Set(['fantasy', 'classic', 'mystery']);

function mapBookRow(row) {
  return {
    id: row.id,
    title: row.title,
    author: row.author || null,
    language: row.language,
    level: row.level,
    category: row.category,
    sourceLabel: row.source_label ?? row.sourceLabel ?? '',
    sourceUrl: row.source_url ?? row.sourceUrl ?? '',
    coverUrl: row.cover_url ?? row.coverUrl ?? '',
    starterId: row.starter_id ?? row.starterId ?? null,
  };
}

/**
 * Fetches recommended book metadata directly from Cloudflare D1 (`recommended_books`).
 * Throws if D1 is unavailable so the API responds with 503 (matching /api/recommended-videos).
 */
export async function getRecommendedBooks(
  db,
  { lang = 'ja', level = '', category = '', query = '', limit = 24, offset = 0 } = {}
) {
  if (!db) {
    throw new Error('D1 database binding (VOCAB_DB) unavailable');
  }

  const clauses = ['language = ?'];
  const params = [lang];
  if (level) {
    clauses.push('UPPER(level) = ?');
    params.push(level.toUpperCase());
  }
  if (category) {
    clauses.push('category = ?');
    params.push(category);
  }
  if (query) {
    const like = `%${query}%`;
    clauses.push('(title LIKE ? OR author LIKE ? OR source_label LIKE ?)');
    params.push(like, like, like);
  }

  const sql = `SELECT id, title, author, language, level, category, source_label, source_url, cover_url, starter_id
               FROM recommended_books
               WHERE ${clauses.join(' AND ')}
               ORDER BY popularity DESC, id ASC
               LIMIT ? OFFSET ?`;

  const result = await db
    .prepare(sql)
    .bind(...params, limit + 1, offset)
    .all();
  const rows = Array.isArray(result?.results) ? result.results : [];
  const hasMore = rows.length > limit;
  return {
    books: rows.slice(0, limit).map(mapBookRow),
    hasMore,
    source: 'cloudflare:d1',
  };
}

const WIKISOURCE_DEFAULTS = {
  ja: { level: 'N2', category: 'classic' },
  ko: { level: 'TOPIK4', category: 'classic' },
  zh: { level: 'HSK5', category: 'classic' },
  en: { level: 'B2', category: 'classic' },
  vi: { level: 'B1', category: 'classic' },
};

/**
 * Returns true only for known public-domain library hosts eligible for
 * server-side Edge Caching and curated catalog popularity tracking.
 */
export function isPublicDomainReadingHost(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  return (
    host === 'www.aozora.gr.jp' ||
    host === 'aozora.gr.jp' ||
    host === 'www.gutenberg.org' ||
    host === 'gutenberg.org' ||
    /^(ja|ko|zh|en|vi)\.wikisource\.org$/.test(host)
  );
}

/**
 * Classifies an extracted public-domain URL into a canonical D1 `recommended_books`
 * metadata row (zero prose). Returns null for third-party / commercial hosts.
 */
export async function classifyKnownReadingBook({
  sourceUrl,
  title,
  bookTitle,
  author,
  coverUrl,
}) {
  let parsed;
  try {
    parsed = new URL(sourceUrl);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;
  const cleanTitle = (bookTitle || title || '').trim().slice(0, 120);
  if (!cleanTitle) return null;

  let entry = null;
  if (host === 'www.aozora.gr.jp' || host === 'aozora.gr.jp') {
    const m = /^\/cards\/(\d+)\/files\/([0-9_]+)\.html$/i.exec(path);
    if (!m) return null;
    entry = {
      id: `aozora_${m[1]}_${m[2]}`,
      language: 'ja',
      level: 'N2',
      category: 'classic',
      sourceLabel: 'Aozora Bunko',
      sourceUrl: parsed.toString(),
    };
  } else if (/^(ja|ko|zh|en|vi)\.wikisource\.org$/.test(host) && path.startsWith('/wiki/')) {
    const lang = host.split('.')[0];
    const hash = (await sha256(`${host}${path}`)).slice(0, 12);
    entry = {
      id: `wikisource_${lang}_${hash}`,
      language: lang,
      ...WIKISOURCE_DEFAULTS[lang],
      sourceLabel: 'Wikisource',
      sourceUrl: parsed.toString(),
    };
  } else if (host === 'www.gutenberg.org' || host === 'gutenberg.org') {
    const m = /\/(?:ebooks|files|cache\/epub)\/(\d+)/i.exec(path);
    if (!m) return null;
    entry = {
      id: `gutenberg_${m[1]}`,
      language: 'en',
      level: 'B2',
      category: 'classic',
      sourceLabel: 'Project Gutenberg',
      sourceUrl: parsed.toString(),
    };
  }

  if (!entry) return null;
  return {
    ...entry,
    title: cleanTitle,
    author: author ? String(author).trim().slice(0, 80) : null,
    coverUrl: coverUrl ? String(coverUrl).trim().slice(0, 500) : '',
  };
}

/**
 * Best-effort popularity bump & blank-metadata backfill for already-curated D1 books.
 * Never auto-inserts unmoderated user-pasted URLs into the public catalog.
 */
export async function upsertDiscoveredBook(db, extracted) {
  if (!db || !extracted?.sourceUrl) return false;
  const book = await classifyKnownReadingBook(extracted);
  if (!book) return false;
  try {
    const res = await db
      .prepare(
        `UPDATE recommended_books
         SET popularity = popularity + 1,
             author = CASE WHEN author IS NULL OR author = '' THEN ? ELSE author END,
             cover_url = CASE WHEN cover_url = '' THEN ? ELSE cover_url END,
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(book.author, book.coverUrl, book.id)
      .run();
    return typeof res?.meta?.changes === 'number'
      ? res.meta.changes > 0
      : Boolean(res?.success);
  } catch {
    return false;
  }
}
