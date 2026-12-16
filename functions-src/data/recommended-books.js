/**
 * Curated Recommended Books Catalog (Metadata + Official Public Links Only)
 *
 * Mirrors video-info-db.js for Mode 2 (Read & Speak):
 * - Stores ONLY public catalog metadata (title, author, language, level,
 *   category, cover URL, official reading URL). Never hosts copyrighted text.
 * - Queries Cloudflare D1 (`recommended_books`) when available and populated,
 *   with an automatic fallback to the curated baseline catalog.
 */

import { sha256 } from '../utils/utils.js';

export const VALID_BOOK_CATEGORIES = new Set(['fantasy', 'classic', 'mystery']);

export const CURATED_BOOKS = [
  // Japanese (ja) — Official free Syosetsu web novels & Aozora Bunko classics
  {
    id: 'syosetu_n9636x',
    title: '薬屋のひとりごと',
    author: '日向夏',
    language: 'ja',
    level: 'N2',
    category: 'mystery',
    sourceLabel: 'Syosetsu',
    sourceUrl: 'https://ncode.syosetu.com/n9636x/1/',
    coverUrl: 'https://covers.openlibrary.org/b/id/11202569-L.jpg',
    starterId: null,
    popularity: 100,
  },
  {
    id: 'syosetu_n4830bu',
    title: '本好きの下剋上',
    author: '香月美夜',
    language: 'ja',
    level: 'N3',
    category: 'fantasy',
    sourceLabel: 'Syosetsu',
    sourceUrl: 'https://ncode.syosetu.com/n4830bu/1/',
    coverUrl: 'https://covers.openlibrary.org/b/id/9344581-L.jpg',
    starterId: null,
    popularity: 98,
  },
  {
    id: 'syosetu_n6316bn',
    title: '転生したらスライムだった件',
    author: '伏瀬',
    language: 'ja',
    level: 'N3',
    category: 'fantasy',
    sourceLabel: 'Syosetsu',
    sourceUrl: 'https://ncode.syosetu.com/n6316bn/1/',
    coverUrl: 'https://covers.openlibrary.org/b/id/13221094-L.jpg',
    starterId: null,
    popularity: 96,
  },
  {
    id: 'syosetu_n9669bk',
    title: '無職転生',
    author: '理不尽な孫の手',
    language: 'ja',
    level: 'N3',
    category: 'fantasy',
    sourceLabel: 'Syosetsu',
    sourceUrl: 'https://ncode.syosetu.com/n9669bk/1/',
    coverUrl: 'https://covers.openlibrary.org/b/id/8817903-L.jpg',
    starterId: null,
    popularity: 94,
  },
  {
    id: 'syosetu_n2267be',
    title: 'Re:ゼロから始める異世界生活',
    author: '長月達平',
    language: 'ja',
    level: 'N2',
    category: 'fantasy',
    sourceLabel: 'Syosetsu',
    sourceUrl: 'https://ncode.syosetu.com/n2267be/1/',
    coverUrl: 'https://covers.openlibrary.org/b/id/15150641-L.jpg',
    starterId: null,
    popularity: 92,
  },
  {
    id: 'starter_ja_rashomon',
    title: '羅生門',
    author: '芥川龍之介',
    language: 'ja',
    level: 'N2',
    category: 'classic',
    sourceLabel: 'Aozora Bunko',
    sourceUrl: 'https://www.aozora.gr.jp/cards/000879/files/127_15260.html',
    coverUrl: 'https://covers.openlibrary.org/b/id/661413-L.jpg',
    starterId: 'starter_ja_rashomon',
    popularity: 90,
  },
  {
    id: 'starter_ja_wagahai_neko',
    title: '吾輩は猫である',
    author: '夏目漱石',
    language: 'ja',
    level: 'N1',
    category: 'classic',
    sourceLabel: 'Aozora Bunko',
    sourceUrl: 'https://www.aozora.gr.jp/cards/000148/files/789_14547.html',
    coverUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d9/Ich_der_Kater_2.jpg',
    starterId: 'starter_ja_wagahai_neko',
    popularity: 88,
  },
  {
    id: 'aozora_ginga',
    title: '銀河鉄道の夜',
    author: '宮沢賢治',
    language: 'ja',
    level: 'N3',
    category: 'fantasy',
    sourceLabel: 'Aozora Bunko',
    sourceUrl: 'https://www.aozora.gr.jp/cards/000081/files/456_15050.html',
    coverUrl: 'https://covers.openlibrary.org/b/id/2129441-L.jpg',
    starterId: null,
    popularity: 86,
  },
  {
    id: 'aozora_ningen_shikkaku',
    title: '人間失格',
    author: '太宰治',
    language: 'ja',
    level: 'N2',
    category: 'classic',
    sourceLabel: 'Aozora Bunko',
    sourceUrl: 'https://www.aozora.gr.jp/cards/000035/files/301_14912.html',
    coverUrl: 'https://covers.openlibrary.org/b/id/13190147-L.jpg',
    starterId: null,
    popularity: 82,
  },
  {
    id: 'aozora_botchan',
    title: '坊っちゃん',
    author: '夏目漱石',
    language: 'ja',
    level: 'N2',
    category: 'classic',
    sourceLabel: 'Aozora Bunko',
    sourceUrl: 'https://www.aozora.gr.jp/cards/000148/files/752_14964.html',
    coverUrl: 'https://covers.openlibrary.org/b/id/15715335-L.jpg',
    starterId: null,
    popularity: 80,
  },

  // Korean (ko) — Public-domain Korean classics with verified real covers
  {
    id: 'wikisource_ko_sonagi',
    title: '소나기',
    author: '황순원',
    language: 'ko',
    level: 'TOPIK3',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://ko.wikisource.org/wiki/%EC%86%8C%EB%82%98%EA%B8%B0_(%ED%99%A9%EC%88%9C%EC%9B%90)',
    coverUrl: 'https://covers.openlibrary.org/b/id/10808292-L.jpg',
    starterId: null,
    popularity: 95,
  },
  {
    id: 'wikisource_ko_hong_gildong',
    title: '홍길동전',
    author: '허균',
    language: 'ko',
    level: 'TOPIK4',
    category: 'fantasy',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://ko.wikisource.org/wiki/%ED%99%8D%EA%B8%B8%EB%8F%99%EC%A0%84',
    coverUrl: 'https://covers.openlibrary.org/b/id/11663415-L.jpg',
    starterId: null,
    popularity: 90,
  },
  {
    id: 'wikisource_ko_chunhyang',
    title: '춘향전',
    author: '작자 미상',
    language: 'ko',
    level: 'TOPIK4',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://ko.wikisource.org/wiki/%EC%B6%98%ED%96%A5%EC%A0%84',
    coverUrl: 'https://covers.openlibrary.org/b/id/10018658-L.jpg',
    starterId: null,
    popularity: 86,
  },
  {
    id: 'wikisource_ko_guunmong',
    title: '구운몽',
    author: '김만중',
    language: 'ko',
    level: 'TOPIK5',
    category: 'fantasy',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://ko.wikisource.org/wiki/%EA%B5%AC%EC%9A%B4%EB%AA%BD',
    coverUrl: 'https://covers.openlibrary.org/b/id/2970294-L.jpg',
    starterId: null,
    popularity: 82,
  },
  {
    id: 'wikisource_ko_simcheong',
    title: '심청전',
    author: '작자 미상',
    language: 'ko',
    level: 'TOPIK3',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://ko.wikisource.org/wiki/%EC%8B%AC%EC%B2%AD%EC%A0%84',
    coverUrl: 'https://covers.openlibrary.org/b/id/5718999-L.jpg',
    starterId: null,
    popularity: 78,
  },

  // Chinese (zh) — Public-domain Chinese classics with verified real covers
  {
    id: 'wikisource_zh_xiyouji',
    title: '西遊記',
    author: '吳承恩',
    language: 'zh',
    level: 'HSK5',
    category: 'fantasy',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://zh.wikisource.org/wiki/%E8%A5%BF%E9%81%8A%E8%A8%98/%E7%AC%AC001%E5%9B%9E',
    coverUrl: 'https://covers.openlibrary.org/b/id/8246231-L.jpg',
    starterId: null,
    popularity: 95,
  },
  {
    id: 'wikisource_zh_sanguo',
    title: '三國演義',
    author: '羅貫中',
    language: 'zh',
    level: 'HSK6',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://zh.wikisource.org/wiki/%E4%B8%89%E5%9C%8B%E6%BC%94%E7%BE%A9/%E7%AC%AC001%E5%9B%9E',
    coverUrl: 'https://covers.openlibrary.org/b/id/10484622-L.jpg',
    starterId: null,
    popularity: 90,
  },
  {
    id: 'wikisource_zh_nahan',
    title: '吶喊・狂人日記',
    author: '魯迅',
    language: 'zh',
    level: 'HSK5',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://zh.wikisource.org/wiki/%E7%8B%82%E4%BA%BA%E6%97%A5%E8%A8%98',
    coverUrl: 'https://covers.openlibrary.org/b/id/9817465-L.jpg',
    starterId: null,
    popularity: 86,
  },
  {
    id: 'wikisource_zh_hongloumeng',
    title: '紅樓夢',
    author: '曹雪芹',
    language: 'zh',
    level: 'HSK6',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://zh.wikisource.org/wiki/%E7%B4%85%E6%A8%93%E5%A4%A2/%E7%AC%AC001%E5%9B%9E',
    coverUrl: 'https://covers.openlibrary.org/b/id/6655966-L.jpg',
    starterId: null,
    popularity: 82,
  },
  {
    id: 'wikisource_zh_luotuo',
    title: '駱駝祥子',
    author: '老舍',
    language: 'zh',
    level: 'HSK5',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://zh.wikisource.org/wiki/%E9%A7%B1%E9%A7%9D%E7%A5%A5%E5%AD%90',
    coverUrl: 'https://covers.openlibrary.org/b/id/13498082-L.jpg',
    starterId: null,
    popularity: 78,
  },

  // English (en) — Public-domain classics with verified real covers
  {
    id: 'starter_en_alice',
    title: 'Alice in Wonderland',
    author: 'Lewis Carroll',
    language: 'en',
    level: 'B1',
    category: 'fantasy',
    sourceLabel: 'Project Gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/11.html.images',
    coverUrl: 'https://covers.openlibrary.org/b/id/10527843-L.jpg',
    starterId: 'starter_en_alice',
    popularity: 98,
  },
  {
    id: 'gutenberg_sherlock',
    title: 'The Adventures of Sherlock Holmes',
    author: 'Arthur Conan Doyle',
    language: 'en',
    level: 'B1',
    category: 'mystery',
    sourceLabel: 'Project Gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/1661.html.images',
    coverUrl: 'https://covers.openlibrary.org/b/id/6717853-L.jpg',
    starterId: null,
    popularity: 95,
  },
  {
    id: 'gutenberg_pride',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    language: 'en',
    level: 'B2',
    category: 'classic',
    sourceLabel: 'Project Gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/1342.html.images',
    coverUrl: 'https://covers.openlibrary.org/b/id/14348537-L.jpg',
    starterId: null,
    popularity: 90,
  },
  {
    id: 'gutenberg_gatsby',
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    language: 'en',
    level: 'B2',
    category: 'classic',
    sourceLabel: 'Project Gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/64317.html.images',
    coverUrl: 'https://covers.openlibrary.org/b/id/10590366-L.jpg',
    starterId: null,
    popularity: 88,
  },
  {
    id: 'gutenberg_frankenstein',
    title: 'Frankenstein',
    author: 'Mary Shelley',
    language: 'en',
    level: 'B2',
    category: 'fantasy',
    sourceLabel: 'Project Gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/84.html.images',
    coverUrl: 'https://covers.openlibrary.org/b/id/12356249-L.jpg',
    starterId: null,
    popularity: 84,
  },

  // Vietnamese (vi) — Public-domain Vietnamese classics with verified real covers
  {
    id: 'wikisource_vi_sodo',
    title: 'Số Đỏ',
    author: 'Vũ Trọng Phụng',
    language: 'vi',
    level: 'B2',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://vi.wikisource.org/wiki/S%E1%BB%91_%C4%91%E1%BB%8F',
    coverUrl: 'https://covers.openlibrary.org/b/id/307962-L.jpg',
    starterId: null,
    popularity: 95,
  },
  {
    id: 'wikisource_vi_kieu',
    title: 'Truyện Kiều',
    author: 'Nguyễn Du',
    language: 'vi',
    level: 'C1',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://vi.wikisource.org/wiki/Truy%E1%BB%87n_Ki%E1%BB%81u',
    coverUrl: 'https://covers.openlibrary.org/b/id/159535-L.jpg',
    starterId: null,
    popularity: 90,
  },
  {
    id: 'wikisource_vi_chipheo',
    title: 'Chí Phèo',
    author: 'Nam Cao',
    language: 'vi',
    level: 'B1',
    category: 'classic',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://vi.wikisource.org/wiki/Ch%C3%AD_Ph%C3%A8o',
    coverUrl: 'https://covers.openlibrary.org/b/id/8484392-L.jpg',
    starterId: null,
    popularity: 86,
  },
  {
    id: 'wikisource_vi_demen',
    title: 'Dế Mèn Phiêu Lưu Ký',
    author: 'Tô Hoài',
    language: 'vi',
    level: 'A2',
    category: 'fantasy',
    sourceLabel: 'Wikisource',
    sourceUrl: 'https://vi.wikisource.org/wiki/D%E1%BA%BF_M%C3%A8n_phi%C3%AAu_l%C6%B0u_k%C3%BD',
    coverUrl: 'https://covers.openlibrary.org/b/id/15611154-L.jpg',
    starterId: null,
    popularity: 88,
  },
];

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

function filterCuratedBooks({ lang, level, category, query, limit, offset }) {
  const lowerQ = (query || '').toLowerCase();
  const upperLevel = (level || '').toUpperCase();
  const filtered = CURATED_BOOKS.filter((book) => {
    if (book.language !== lang) return false;
    if (upperLevel && book.level.toUpperCase() !== upperLevel) return false;
    if (category && book.category !== category) return false;
    if (lowerQ) {
      const hay = `${book.title} ${book.author || ''} ${book.sourceLabel}`.toLowerCase();
      if (!hay.includes(lowerQ)) return false;
    }
    return true;
  }).sort((a, b) => (b.popularity - a.popularity) || a.id.localeCompare(b.id));

  const slice = filtered.slice(offset, offset + limit).map(mapBookRow);
  return {
    books: slice,
    hasMore: offset + slice.length < filtered.length,
    source: 'curated',
  };
}

/**
 * Fetches recommended book metadata from D1 (`recommended_books`) with
 * seamless fallback to `CURATED_BOOKS` when the table is not yet seeded.
 */
export async function getRecommendedBooks(
  db,
  { lang = 'ja', level = '', category = '', query = '', limit = 24, offset = 0 } = {}
) {
  if (db) {
    try {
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
      if (rows.length > 0 || offset > 0) {
        const hasMore = rows.length > limit;
        return {
          books: rows.slice(0, limit).map(mapBookRow),
          hasMore,
          source: 'cloudflare:d1',
        };
      }
    } catch {
      // Table may not exist yet in local/test DBs — fall back cleanly to curated baseline.
    }
  }
  return filterCuratedBooks({ lang, level, category, query, limit, offset });
}

const WIKISOURCE_DEFAULTS = {
  ja: { level: 'N2', category: 'classic' },
  ko: { level: 'TOPIK4', category: 'classic' },
  zh: { level: 'HSK5', category: 'classic' },
  en: { level: 'B2', category: 'classic' },
  vi: { level: 'B1', category: 'classic' },
};

/**
 * Classifies an extracted public URL from known reading domains into a canonical
 * D1 `recommended_books` metadata row (zero prose). Returns null for unknown hosts.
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
  if (host === 'ncode.syosetu.com') {
    const m = /^\/(n[0-9a-z]+)(?:\/\d+)?\/?$/i.exec(path);
    if (!m) return null;
    const code = m[1].toLowerCase();
    entry = {
      id: `syosetu_${code}`,
      language: 'ja',
      level: 'N3',
      category: 'fantasy',
      sourceLabel: 'Syosetsu',
      sourceUrl: `https://ncode.syosetu.com/${code}/1/`,
    };
  } else if (host === 'kakuyomu.jp') {
    const m = /^\/works\/(\d+)/.exec(path);
    if (!m) return null;
    entry = {
      id: `kakuyomu_${m[1]}`,
      language: 'ja',
      level: 'N3',
      category: 'fantasy',
      sourceLabel: 'Kakuyomu',
      sourceUrl: parsed.toString(),
    };
  } else if (host === 'www.aozora.gr.jp' || host === 'aozora.gr.jp') {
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
      sourceLabel: 'Gutenberg',
      sourceUrl: parsed.toString(),
    };
  } else if (host === 'www3.nhk.or.jp' && path.startsWith('/news/easy/')) {
    const hash = (await sha256(`${host}${path}`)).slice(0, 12);
    entry = {
      id: `nhk_easy_${hash}`,
      language: 'ja',
      level: 'N4',
      category: 'classic',
      sourceLabel: 'NHK Easy',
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
 * Best-effort auto-upsert for novels extracted from known reading domains.
 * Never overwrites curated metadata; bumps popularity and fills blank author/cover.
 */
export async function upsertDiscoveredBook(db, extracted) {
  if (!db || !extracted?.sourceUrl) return false;
  const book = await classifyKnownReadingBook(extracted);
  if (!book) return false;
  try {
    await db
      .prepare(
        `INSERT INTO recommended_books
           (id, title, author, language, level, category, source_label, source_url, cover_url, starter_id, popularity)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1)
         ON CONFLICT(id) DO UPDATE SET
           popularity = popularity + 1,
           author = CASE WHEN author IS NULL OR author = '' THEN excluded.author ELSE author END,
           cover_url = CASE WHEN cover_url = '' THEN excluded.cover_url ELSE cover_url END`
      )
      .bind(
        book.id,
        book.title,
        book.author,
        book.language,
        book.level,
        book.category,
        book.sourceLabel,
        book.sourceUrl,
        book.coverUrl
      )
      .run();
    return true;
  } catch {
    return false;
  }
}
