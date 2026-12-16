import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions-src/api/translate/batch.js';
import { resetTranslationProviderState } from '../functions-src/providers/lingva.js';

function createKvSpy(seed = {}) {
    const store = new Map(Object.entries(seed));
    const reads = [];
    const writes = [];
    return {
        reads,
        writes,
        async get(key, type) {
            reads.push(key);
            const raw = store.get(key);
            if (!raw) return null;
            return type === 'json' ? JSON.parse(raw) : raw;
        },
        async put(key, value) {
            writes.push({ key, value });
            store.set(key, value);
        },
    };
}

test('POST /api/translate/batch with private: true skips KV read/write and returns private no-store', async t => {
    resetTranslationProviderState();
    const kv = createKvSpy();

    t.mock.method(globalThis, 'fetch', async () => {
        // Mock Google Translate gtx single-batch tagged response
        const translated = '<t id="0">A cat sleeps in the garden.</t>\n<t id="1">Good morning.</t>';
        return Response.json([[[translated, null, null, null]]]);
    });

    const body = {
        texts: ['猫が庭で寝ている。', 'おはようございます。'],
        source: 'ja',
        target: 'en',
        private: true,
    };

    const request = new Request('https://voca.study/api/translate/batch', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'CF-Connecting-IP': '198.51.100.77',
        },
        body: JSON.stringify(body),
    });

    const waitUntilPromises = [];
    const res = await onRequestPost({
        request,
        env: { TRANSCRIPT_CACHE: kv },
        data: { parsedBody: body },
        waitUntil: (p) => waitUntilPromises.push(p),
    });
    await Promise.all(waitUntilPromises);

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(res.headers.get('X-Cache'), 'BYPASS');

    const data = await res.json();
    assert.deepEqual(data.translations, ['A cat sleeps in the garden.', 'Good morning.']);
    assert.equal(kv.reads.length, 0, 'Private reading translation must skip KV reads');
    assert.equal(kv.writes.length, 0, 'Private reading translation must skip KV writes');
});

test('POST /api/translate/batch rejects non-boolean private flag with 400', async () => {
    const body = {
        texts: ['hello'],
        source: 'en',
        target: 'ja',
        private: 'yes',
    };
    const request = new Request('https://voca.study/api/translate/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const res = await onRequestPost({
        request,
        env: {},
        data: { parsedBody: body },
    });
    assert.equal(res.status, 400);
});
