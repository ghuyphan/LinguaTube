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
        <a class="c-pager__item--next" href="/n9636x/2/">次へ</a>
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

test('classifyKnownReadingBook normalizes known reading domains and ignores unknown hosts', async () => {
  const syo = await classifyKnownReadingBook({
    sourceUrl: 'https://ncode.syosetu.com/n9669bk/12/',
    title: '第12話',
    bookTitle: '無職転生',
    author: '理不尽な孫の手',
    coverUrl: 'https://example.com/mushoku.jpg',
  });
  assert.equal(syo.id, 'syosetu_n9669bk');
  assert.equal(syo.sourceUrl, 'https://ncode.syosetu.com/n9669bk/1/');
  assert.equal(syo.title, '無職転生');
  assert.equal(syo.language, 'ja');
  assert.equal(syo.sourceLabel, 'Syosetsu');

  const unknown = await classifyKnownReadingBook({
    sourceUrl: 'https://random-blog.example.com/post/1',
    title: 'My Blog Post',
  });
  assert.equal(unknown, null);
});

test('upsertDiscoveredBook inserts new book and bumps popularity without overwriting curated metadata', async () => {
  const rows = new Map();
  const mockDb = {
    prepare() {
      return {
        bind(id, title, author, language, level, category, sourceLabel, sourceUrl, coverUrl) {
          return {
            async run() {
              const existing = rows.get(id);
              if (existing) {
                existing.popularity += 1;
                if (!existing.author && author) existing.author = author;
                if (!existing.cover_url && coverUrl) existing.cover_url = coverUrl;
              } else {
                rows.set(id, {
                  id, title, author, language, level, category,
                  source_label: sourceLabel, source_url: sourceUrl, cover_url: coverUrl, popularity: 1,
                });
              }
              return { success: true };
            },
          };
        },
      };
    },
  };

  assert.equal(await upsertDiscoveredBook(mockDb, {
    sourceUrl: 'https://kakuyomu.jp/works/16817330667519070884/episodes/123',
    title: '第1話',
    bookTitle: '異世界テスト小説',
    author: '作者A',
    coverUrl: '',
  }), true);
  assert.equal(rows.get('kakuyomu_16817330667519070884').popularity, 1);

  assert.equal(await upsertDiscoveredBook(mockDb, {
    sourceUrl: 'https://kakuyomu.jp/works/16817330667519070884/episodes/456',
    title: '第2話',
    bookTitle: '別のタイトル',
    author: '別の作者',
    coverUrl: 'https://example.com/cover.jpg',
  }), true);
  const row = rows.get('kakuyomu_16817330667519070884');
  assert.equal(row.popularity, 2);
  assert.equal(row.title, '異世界テスト小説');
  assert.equal(row.author, '作者A');
  assert.equal(row.cover_url, 'https://example.com/cover.jpg');
});
