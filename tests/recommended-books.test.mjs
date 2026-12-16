import test from 'node:test';
import assert from 'node:assert/strict';

import { onRequest } from '../functions-src/api/recommended-books.js';
import { CURATED_BOOKS } from '../functions-src/data/recommended-books.js';

function makeContext(query = '', env = {}) {
  return {
    request: new Request(`https://voca.study/api/recommended-books${query}`, {
      method: 'GET',
      headers: { 'CF-Connecting-IP': '203.0.113.50' },
    }),
    env,
  };
}

test('GET /api/recommended-books returns real covers across all 5 languages', async () => {
  for (const lang of ['ja', 'ko', 'zh', 'en', 'vi']) {
    const res = await onRequest(makeContext(`?lang=${lang}`));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.language, lang);
    assert.ok(data.books.length >= 4, `Expected >= 4 books for ${lang}, got ${data.books.length}`);
    for (const book of data.books) {
      assert.equal(book.language, lang);
      assert.ok(book.coverUrl.startsWith('https://'), `Missing coverUrl for ${book.id}`);
      assert.ok(book.sourceUrl.startsWith('https://'), `Missing sourceUrl for ${book.id}`);
      assert.equal('content' in book, false, 'Catalog must never include book prose');
    }
  }
});

test('GET /api/recommended-books supports level, category, query, and pagination', async () => {
  const res = await onRequest(makeContext('?lang=ja&category=fantasy&level=N3&limit=2&offset=0'));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.books.length, 2);
  assert.equal(data.hasMore, true);
  assert.ok(data.books.every((b) => b.category === 'fantasy' && b.level === 'N3'));

  const searchRes = await onRequest(makeContext('?lang=ko&q=%ED%99%8D%EA%B8%B8%EB%8F%99'));
  assert.equal(searchRes.status, 200);
  const searchData = await searchRes.json();
  assert.equal(searchData.books.length, 1);
  assert.equal(searchData.books[0].id, 'wikisource_ko_hong_gildong');
});

test('GET /api/recommended-books queries D1 when VOCAB_DB has rows', async () => {
  const fakeDb = {
    prepare() {
      return {
        bind() {
          return {
            async all() {
              return {
                results: [
                  {
                    id: 'd1_book_1',
                    title: 'D1 Test Novel',
                    author: 'Author',
                    language: 'ja',
                    level: 'N4',
                    category: 'fantasy',
                    source_label: 'Syosetsu',
                    source_url: 'https://ncode.syosetu.com/n0000aa/1/',
                    cover_url: 'https://covers.openlibrary.org/b/id/1-L.jpg',
                    starter_id: null,
                  },
                ],
              };
            },
          };
        },
      };
    },
  };

  const res = await onRequest(makeContext('?lang=ja', { VOCAB_DB: fakeDb }));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.source, 'cloudflare:d1');
  assert.equal(data.books.length, 1);
  assert.equal(data.books[0].id, 'd1_book_1');
});

test('GET /api/recommended-books validates language, category, and level', async () => {
  assert.equal((await onRequest(makeContext('?lang=xx'))).status, 400);
  assert.equal((await onRequest(makeContext('?lang=ja&category=pirate'))).status, 400);
  assert.equal((await onRequest(makeContext('?lang=ja&level=DROP%20TABLE'))).status, 400);
  assert.ok(CURATED_BOOKS.every((b) => b.coverUrl.startsWith('https://')));
});
