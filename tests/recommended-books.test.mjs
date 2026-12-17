import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { onRequest } from '../functions-src/api/recommended-books.js';
import { isPublicDomainReadingHost } from '../functions-src/data/recommended-books.js';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'db/migrations/d1/20261217_recommended_books.sql'
);

function createSeededD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(MIGRATION_PATH, 'utf8'));
  return {
    sqlite,
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      return {
        bind(...args) {
          return {
            async all() {
              return { results: stmt.all(...args) };
            },
            async run() {
              const res = stmt.run(...args);
              return { success: true, meta: { changes: Number(res.changes || 0) } };
            },
          };
        },
      };
    },
  };
}

function makeContext(query = '', env = {}) {
  return {
    request: new Request(`https://voca.study/api/recommended-books${query}`, {
      method: 'GET',
      headers: { 'CF-Connecting-IP': '203.0.113.50' },
    }),
    env,
  };
}

test('D1 migration seeds 10 verified public-domain books per language with real covers', async () => {
  const db = createSeededD1();
  const seenIds = new Set();

  for (const lang of ['ja', 'ko', 'zh', 'en', 'vi']) {
    const res = await onRequest(makeContext(`?lang=${lang}`, { VOCAB_DB: db }));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.source, 'cloudflare:d1');
    assert.equal(data.language, lang);
    assert.equal(data.books.length, 10, `Expected 10 D1 books for ${lang}, got ${data.books.length}`);
    for (const book of data.books) {
      assert.ok(!seenIds.has(book.id), `Duplicate book id ${book.id}`);
      seenIds.add(book.id);
      assert.equal(book.language, lang);
      assert.ok(book.coverUrl.startsWith('https://'), `Missing coverUrl for ${book.id}`);
      assert.ok(isPublicDomainReadingHost(book.sourceUrl), `Non-public-domain URL for ${book.id}: ${book.sourceUrl}`);
      assert.equal('content' in book, false, 'Catalog must never include book prose');
    }
  }
  db.sqlite.close();
});

test('GET /api/recommended-books supports level, category, query, and pagination from D1', async () => {
  const db = createSeededD1();

  const res = await onRequest(
    makeContext('?lang=ja&category=fantasy&level=N3&limit=2&offset=0', { VOCAB_DB: db })
  );
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.books.length, 2);
  assert.equal(data.hasMore, true);
  assert.ok(data.books.every((b) => b.category === 'fantasy' && b.level === 'N3'));

  const searchRes = await onRequest(
    makeContext('?lang=ko&q=%ED%99%8D%EA%B8%B8%EB%8F%99', { VOCAB_DB: db })
  );
  assert.equal(searchRes.status, 200);
  const searchData = await searchRes.json();
  assert.equal(searchData.books.length, 1);
  assert.equal(searchData.books[0].id, 'wikisource_ko_hong_gildong');

  db.sqlite.close();
});

test('GET /api/recommended-books validates params and returns 503 when D1 is unavailable', async () => {
  assert.equal((await onRequest(makeContext('?lang=xx'))).status, 400);
  assert.equal((await onRequest(makeContext('?lang=ja&category=pirate'))).status, 400);
  assert.equal((await onRequest(makeContext('?lang=ja&level=DROP%20TABLE'))).status, 400);

  const unavailable = await onRequest(makeContext('?lang=ja', {}));
  assert.equal(unavailable.status, 503);
  assert.match(unavailable.headers.get('Cache-Control') || '', /no-store/);
});
