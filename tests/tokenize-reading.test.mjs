import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions-src/api/tokenize-reading/[lang].js';

function createKvSpy() {
    const writes = [];
    const reads = [];
    return {
        writes,
        reads,
        async get(key) {
            reads.push(key);
            return null;
        },
        async put(key, value) {
            writes.push({ key, value });
        },
    };
}

function makeContext({ lang = 'ja', method = 'POST', body, ip = '203.0.113.10', kv }) {
    const request = new Request(`https://voca.study/api/tokenize-reading/${lang}`, {
        method,
        headers: {
            'Content-Type': 'application/json',
            'CF-Connecting-IP': ip,
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return {
        request,
        params: { lang },
        env: {
            VIDEO_ELIGIBILITY: 'true',
            TRANSCRIPT_CACHE: kv,
        },
        data: body !== undefined ? { parsedBody: body } : {},
    };
}

test('POST /api/tokenize-reading/:lang works without videoId, enforces private no-store, and writes zero KV entries', async () => {
    const kv = createKvSpy();
    const res = await onRequest(makeContext({
        lang: 'ja',
        body: { texts: ['猫が庭で寝ている。', '「おはようございます」'] },
        ip: '203.0.113.11',
        kv,
    }));

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
    const data = await res.json();
    assert.equal(Array.isArray(data.tokens), true);
    assert.equal(data.tokens.length, 2);
    assert.equal(data.tokens[0].length > 0, true);
    assert.equal(kv.writes.length, 0, 'Must never write novel text to KV');
    assert.equal(kv.reads.length, 0, 'Must never read shared KV token cache');
});

test('POST /api/tokenize-reading/:lang rejects batches over 60 items with 413', async () => {
    const kv = createKvSpy();
    const texts = Array.from({ length: 61 }, (_, i) => `Sentence ${i}`);
    const res = await onRequest(makeContext({
        lang: 'en',
        body: { texts },
        ip: '203.0.113.12',
        kv,
    }));

    assert.equal(res.status, 413);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(kv.writes.length, 0);
});

test('POST /api/tokenize-reading/:lang rejects batches exceeding 16000 total chars with 413', async () => {
    const kv = createKvSpy();
    const texts = Array.from({ length: 12 }, () => 'あ'.repeat(1400)); // 16,800 chars
    const res = await onRequest(makeContext({
        lang: 'ja',
        body: { texts },
        ip: '203.0.113.13',
        kv,
    }));

    assert.equal(res.status, 413);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
});

test('POST /api/tokenize-reading/:lang rejects single item over 1500 chars with 400', async () => {
    const kv = createKvSpy();
    const res = await onRequest(makeContext({
        lang: 'en',
        body: { texts: ['a'.repeat(1501)] },
        ip: '203.0.113.14',
        kv,
    }));

    assert.equal(res.status, 400);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
});

test('POST /api/tokenize-reading/:lang rejects unsupported language and non-POST methods', async () => {
    const kv = createKvSpy();
    const badLang = await onRequest(makeContext({
        lang: 'xx',
        body: { texts: ['hello'] },
        ip: '203.0.113.15',
        kv,
    }));
    assert.equal(badLang.status, 400);

    const badMethod = await onRequest(makeContext({
        lang: 'en',
        method: 'GET',
        ip: '203.0.113.15',
        kv,
    }));
    assert.equal(badMethod.status, 405);
});
