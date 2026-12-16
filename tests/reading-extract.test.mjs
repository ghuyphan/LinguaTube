import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validatePublicHttpUrl,
  extractArticleFromHtml,
  onRequest,
} from '../functions-src/api/reading/extract.js';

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
