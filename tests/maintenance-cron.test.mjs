import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { runMaintenance } from '../workers/maintenance-cron/src/index.js';

test('maintenance-cron: fetch rejects public HTTP traffic with 404', async () => {
    const res = await worker.fetch();
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
});

test('maintenance-cron: invokes reconcile and heal-levels independently with bearer auth', async t => {
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        calls.push({ url, method: init.method, auth: init.headers.Authorization, redirect: init.redirect, hasSignal: init.signal instanceof AbortSignal });
        if (url.includes('/api/internal/reconcile')) {
            return Response.json({ success: true, callbacks: 1, refunds: 0 });
        }
        return Response.json({ success: true, processed: 2, pending: 0 });
    });

    const outcome = await runMaintenance({
        TARGET_ORIGIN: 'https://voca.study',
        BACKEND_MAINTENANCE_SECRET: 'test-secret'
    }, '*/5 * * * *');

    assert.equal(outcome.ok, true);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls.map(c => c.url).sort(), [
        'https://voca.study/api/heal-levels?action=reconcile',
        'https://voca.study/api/internal/reconcile'
    ]);
    for (const call of calls) {
        assert.equal(call.method, 'POST');
        assert.equal(call.auth, 'Bearer test-secret');
        assert.equal(call.redirect, 'manual');
        assert.equal(call.hasSignal, true);
    }
});

test('maintenance-cron: isolates partial failures so the sibling task still completes', async t => {
    t.mock.method(globalThis, 'fetch', async url => {
        if (url.includes('/api/internal/reconcile')) {
            return Response.json({ error: 'temporary' }, { status: 503 });
        }
        return Response.json({ success: true, processed: 1 });
    });

    const outcome = await runMaintenance({
        TARGET_ORIGIN: 'https://voca.study',
        BACKEND_MAINTENANCE_SECRET: 'test-secret'
    });

    assert.equal(outcome.ok, false);
    assert.equal(outcome.results.find(r => r.name === 'reconcile')?.ok, false);
    assert.equal(outcome.results.find(r => r.name === 'reconcile')?.status, 503);
    assert.equal(outcome.results.find(r => r.name === 'heal_levels')?.ok, true);
});

test('maintenance-cron: refuses missing secret or unsafe TARGET_ORIGIN without network calls', async t => {
    let called = 0;
    t.mock.method(globalThis, 'fetch', async () => {
        called++;
        return Response.json({ success: true });
    });

    const noSecret = await runMaintenance({ TARGET_ORIGIN: 'https://voca.study' });
    assert.equal(noSecret.ok, false);
    assert.equal(noSecret.reason, 'missing_secret');

    const unsafeOrigins = ['http://voca.study', 'https://localhost', 'https://127.0.0.1', 'https://10.0.0.1', 'not-a-url'];
    for (const origin of unsafeOrigins) {
        const res = await runMaintenance({ TARGET_ORIGIN: origin, BACKEND_MAINTENANCE_SECRET: 'secret' });
        assert.equal(res.ok, false);
        assert.equal(res.reason, 'invalid_target_origin');
    }
    assert.equal(called, 0);
});
