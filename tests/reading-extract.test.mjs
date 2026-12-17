import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validatePublicHttpUrl,
  extractArticleFromHtml,
  onRequest,
} from '../functions-src/api/reading/extract.js';
import {
  classifyKnownReadingBook,
  upsertDiscoveredBook,
} from '../functions-src/data/recommended-books.js';

test('validatePublicHttpUrl blocks SSRF, private IPs, and non-HTTP schemes', () => {
  assert.equal(validatePublicHttpUrl('https://ncode.syosetu.com/n9636x/1/'), 'https://ncode.syosetu.com/n9636x/1/');
  assert.equal(validatePublicHttpUrl('http://127.0.0.1/admin'), null);
  assert.equal(validatePublicHttpUrl('http://169.254.169.254/latest/meta-data/'), null);
  assert.equal(validatePublicHttpUrl('http://10.0.0.1/'), null);
  assert.equal(validatePublicHttpUrl('http://localhost:8080/'), null);
  assert.equal(validatePublicHttpUrl('http://[::1]/'), null);
  assert.equal(validatePublicHttpUrl('file:///etc/passwd'), null);
  assert.equal(validatePublicHttpUrl('javascript:alert(1)'), null);
});

test('extractArticleFromHtml strips <rt>/<rp> furigana, extracts Syosetsu prose & next chapter', () => {
  const html = `
    <html>
      <head>
        <meta property="og:image" content="https://example.com/cover.jpg" />
        <title>Test Novel</title>
      </head>
      <body>
        <h1 class="p-novel__title">第一章 旅立ち</h1>
        <div class="p-novel__author">テスト作者</div>
        <div class="p-novel__body">
          <p><ruby>魔法使い<rp>(</rp><rt>まほうつかい</rt><rp>)</rp></ruby>は静かに旅を続けた。</p>
          <p>「おはようございます」と彼女は微笑んだ。これは十分に長い本文のテスト文章です。物語はここから始まります。</p>
        </div>
        <a href="/n9636x/2/" class="c-pager__item c-pager__item--next">次へ</a>
      </body>
    </html>
  `;

  const out = extractArticleFromHtml(html, 'https://ncode.syosetu.com/n9636x/1/');
  assert.equal(out.title, '第一章 旅立ち');
  assert.equal(out.author, 'テスト作者');
  assert.equal(out.coverUrl, 'https://example.com/cover.jpg');
  assert.equal(out.nextChapterUrl, 'https://ncode.syosetu.com/n9636x/2/');
  assert.ok(out.content.includes('魔法使いは静かに旅を続けた。'));
  assert.ok(!out.content.includes('まほうつかい'));
});

test('POST /api/reading/extract rejects unsafe URLs with 400 and private no-store header', async () => {
  const req = new Request('https://voca.study/api/reading/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.10' },
    body: JSON.stringify({ url: 'http://192.168.1.1/' }),
  });
  const res = await onRequest({ request: req, env: {} });
  assert.equal(res.status, 400);
  assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
});

test('classifyKnownReadingBook recognizes public-domain hosts and ignores commercial/unknown hosts', async () => {
  const aozora = await classifyKnownReadingBook({
    sourceUrl: 'https://www.aozora.gr.jp/cards/000035/files/1567_14913.html',
    title: '走れメロス',
    bookTitle: '走れメロス',
    author: '太宰治',
    coverUrl: 'https://example.com/melos.jpg',
  });
  assert.equal(aozora.id, 'aozora_000035_1567_14913');
  assert.equal(aozora.language, 'ja');
  assert.equal(aozora.sourceLabel, 'Aozora Bunko');

  const syo = await classifyKnownReadingBook({
    sourceUrl: 'https://ncode.syosetu.com/n9669bk/12/',
    title: '第12話',
  });
  assert.equal(syo, null);

  const unknown = await classifyKnownReadingBook({
    sourceUrl: 'https://random-blog.example.com/post/1',
    title: 'My Blog Post',
  });
  assert.equal(unknown, null);
});

test('upsertDiscoveredBook updates existing curated public-domain books without inserting unmoderated URLs', async () => {
  const rows = new Map([
    [
      'gutenberg_345',
      {
        id: 'gutenberg_345',
        title: 'Dracula',
        author: 'Bram Stoker',
        cover_url: '',
        popularity: 10,
      },
    ],
  ]);
  const mockDb = {
    prepare() {
      return {
        bind(author, coverUrl, id) {
          return {
            async run() {
              const existing = rows.get(id);
              if (!existing) return { success: true, meta: { changes: 0 } };
              existing.popularity += 1;
              if (!existing.author && author) existing.author = author;
              if (!existing.cover_url && coverUrl) existing.cover_url = coverUrl;
              return { success: true, meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };

  // Commercial / unapproved URL must not be inserted or bumped
  assert.equal(await upsertDiscoveredBook(mockDb, {
    sourceUrl: 'https://kakuyomu.jp/works/16817330667519070884/episodes/123',
    title: '第1話',
    bookTitle: '未承認小説',
    author: '作者A',
    coverUrl: '',
  }), false);
  assert.equal(rows.has('kakuyomu_16817330667519070884'), false);

  // Curated public-domain book gets popularity bump + blank cover backfill without overwriting title/author
  assert.equal(await upsertDiscoveredBook(mockDb, {
    sourceUrl: 'https://www.gutenberg.org/ebooks/345.html.images',
    title: 'Dracula (Edition 2)',
    bookTitle: 'Other Title',
    author: 'Other Author',
    coverUrl: 'https://example.com/dracula.jpg',
  }), true);
  const row = rows.get('gutenberg_345');
  assert.equal(row.popularity, 11);
  assert.equal(row.title, 'Dracula');
  assert.equal(row.author, 'Bram Stoker');
  assert.equal(row.cover_url, 'https://example.com/dracula.jpg');
});

test('POST /api/reading/extract returns 422 with CORS headers when upstream blocks with 403', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('Forbidden', { status: 403 });
  try {
    const req = new Request('https://voca.study/api/reading/extract', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://app.voca.study',
        'CF-Connecting-IP': '203.0.113.11',
      },
      body: JSON.stringify({ url: 'https://kakuyomu.jp/works/123/episodes/456' }),
    });
    const res = await onRequest({ request: req, env: {} });
    assert.equal(res.status, 422);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://app.voca.study');
    const body = await res.json();
    assert.equal(body.upstreamStatus, 403);
    assert.match(body.error, /403/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
