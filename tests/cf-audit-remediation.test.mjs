import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

import { onRequest as apiMiddleware } from '../functions-src/api/_middleware.js';
import maintenanceWorker from '../workers/maintenance-cron/src/index.js';
import { onRequestPost as videoViewPost } from '../functions-src/api/video-view.js';
import { onRequestPost as elevenLabsWebhookPost } from '../functions-src/api/elevenlabs-webhook.js';
import { onRequestPost as gladiaWebhookPost } from '../functions-src/api/gladia-webhook.js';
import { onRequestPost as videoUnplayablePost } from '../functions-src/api/video-unplayable.js';
import { handleOgCardProxy } from '../functions-src/api/og/card.js';
import { onRequestGet as singleTranslateGet } from '../functions-src/api/translate/[[path]].js';
import { generateDerivedWebhookToken, verifyDerivedWebhookToken } from '../functions-src/utils/svix-verifier.js';
import { expireStalledAsrJobs } from '../functions-src/data/transcript-db.js';
import { recoverGladiaBatch } from '../functions-src/services/gladia-recovery.js';
import { DiamondService } from '../functions-src/services/diamond.service.js';
import { resetTranslationProviderState, translateBatch } from '../functions-src/providers/lingva.js';
import { getAllowedOrigin } from '../functions-src/utils/utils.js';
import { getNextApiKey, markKeyRateLimited } from '../functions-src/utils/api-key-rotator.js';

function createD1Adapter(sqlite) {
    return {
        prepare(sql) {
            const stmt = sqlite.prepare(sql);
            const build = (args) => ({
                bind: (...next) => build(next),
                first: async () => stmt.get(...args) ?? null,
                all: async () => ({ success: true, results: stmt.all(...args), meta: { rows_read: 1 } }),
                run: async () => ({ success: true, meta: { changes: stmt.run(...args).changes } })
            });
            return build([]);
        },
        async batch(stmts) {
            return Promise.all(stmts.map(s => s.run()));
        }
    };
}

describe('Cloudflare Audit Remediation (Phases 1-3)', () => {
    it('P0 #1: _middleware exempts /api/heal-levels from User-Agent bot check while blocking non-exempt routes', async () => {
        const healReq = new Request('https://voca.study/api/heal-levels?action=reconcile', {
            method: 'POST',
            headers: { Authorization: 'Bearer test-secret' }
        });
        let nextCalled = false;
        const healRes = await apiMiddleware({
            request: healReq,
            next: async () => { nextCalled = true; return new Response('ok', { status: 200 }); }
        });
        assert.equal(healRes.status, 200);
        assert.equal(nextCalled, true);

        const blockedReq = new Request('https://voca.study/api/recommended-videos', { method: 'GET' });
        const blockedRes = await apiMiddleware({
            request: blockedReq,
            next: async () => new Response('should not run', { status: 200 })
        });
        assert.equal(blockedRes.status, 403);
        const blockedBody = await blockedRes.json();
        assert.equal(blockedBody.code, 'BOT_DETECTED');
    });

    it('P0 #1: maintenance-cron sends User-Agent and throws in scheduled() when a task fails', async t => {
        const seenHeaders = [];
        t.mock.method(globalThis, 'fetch', async (_url, init) => {
            seenHeaders.push(init?.headers || {});
            return new Response('upstream error', { status: 500 });
        });
        await assert.rejects(
            () => maintenanceWorker.scheduled(
                { cron: '*/5 * * * *' },
                { BACKEND_MAINTENANCE_SECRET: 'secret-123', TARGET_ORIGIN: 'https://voca.study' }
            ),
            /Maintenance cron failed/
        );
        assert.ok(seenHeaders.length >= 2);
        for (const h of seenHeaders) {
            assert.equal(h['User-Agent'], 'VocaMaintenanceCron/1.0');
        }
    });

    it('P0 #2: POST /api/video-view deduplicates authenticated users across different IPs using auth.valid/userId', async t => {
        const sqlite = new DatabaseSync(':memory:');
        sqlite.exec(`
            CREATE TABLE video_languages (
                video_id TEXT PRIMARY KEY,
                available_languages TEXT NOT NULL DEFAULT '[]',
                sub_languages TEXT DEFAULT '[]',
                ai_languages TEXT DEFAULT '[]',
                has_auto_captions INTEGER DEFAULT 0,
                duration_seconds INTEGER DEFAULT 120,
                title TEXT,
                channel TEXT,
                channel_avatar TEXT,
                levels TEXT DEFAULT '{}',
                category TEXT DEFAULT 'education',
                tags TEXT DEFAULT '[]',
                primary_language TEXT DEFAULT 'ja',
                created_at INTEGER DEFAULT 1000,
                updated_at INTEGER DEFAULT 1000
            );
        `);
        sqlite.exec(fs.readFileSync(path.resolve('db/migrations/d1/20261201_video_view_count.sql'), 'utf8'));
        sqlite.prepare(`INSERT INTO video_languages (video_id, title) VALUES ('dQw4w9WgXcQ', 'Test Video')`).run();
        const db = createD1Adapter(sqlite);

        // Mock Supabase /auth/v1/user for HS256 token verification
        const payload = Buffer.from(JSON.stringify({
            sub: 'user-abc-123',
            exp: Math.floor(Date.now() / 1000) + 3600,
            email: 'learner@voca.study'
        })).toString('base64url');
        const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
        const token = `${header}.${payload}.sig`;

        t.mock.method(globalThis, 'fetch', async () => Response.json({
            id: 'user-abc-123',
            email: 'learner@voca.study'
        }));

        const env = {
            VOCAB_DB: db,
            SUPABASE_URL: 'https://test.supabase.co',
            SUPABASE_ANON_KEY: 'anon-key'
        };

        const req1 = new Request('https://voca.study/api/video-view', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
                'CF-Connecting-IP': '198.51.100.10',
                'User-Agent': 'Device-A'
            },
            body: JSON.stringify({ videoId: 'dQw4w9WgXcQ' })
        });
        const res1 = await videoViewPost({ request: req1, env });
        assert.equal(res1.status, 200);
        assert.equal((await res1.json()).viewCount, 1);

        // Same user from a different IP + User-Agent on the same UTC day must deduplicate
        const req2 = new Request('https://voca.study/api/video-view', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
                'CF-Connecting-IP': '203.0.113.99',
                'User-Agent': 'Device-B'
            },
            body: JSON.stringify({ videoId: 'dQw4w9WgXcQ' })
        });
        const res2 = await videoViewPost({ request: req2, env });
        assert.equal(res2.status, 200);
        const body2 = await res2.json();
        assert.equal(body2.counted, false);

        const row = sqlite.prepare("SELECT view_count FROM video_languages WHERE video_id = 'dQw4w9WgXcQ'").get();
        assert.equal(row.view_count, 1);

        const dedupeRows = sqlite.prepare('SELECT viewer_key FROM video_view_dedupe').all();
        assert.equal(dedupeRows.length, 1);
        assert.ok(dedupeRows[0].viewer_key.startsWith('u:'));
    });

    it('P1 #4: Gladia webhook fails closed on Svix when GLADIA_WEBHOOK_SECRET is configured and does not fall back to ?token=', async () => {
        const apiKey = 'gladia-master-key';
        const jobId = 'job_0123456789abcdef';
        const videoId = 'dQw4w9WgXcQ';
        const lang = 'ja';
        const validToken = await generateDerivedWebhookToken(apiKey, jobId, videoId, lang);

        assert.equal(await verifyDerivedWebhookToken(apiKey, jobId, videoId, lang, validToken), true);
        // Swapped argument order must be rejected
        assert.equal(await verifyDerivedWebhookToken(validToken, apiKey, jobId, videoId, lang), false);

        const req = new Request(
            `https://voca.study/api/gladia-webhook?token=${validToken}&jobId=${jobId}&videoId=${videoId}&lang=${lang}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'done', id: 'provider-1' })
            }
        );
        const res = await gladiaWebhookPost({
            request: req,
            env: {
                GLADIA_WEBHOOK_SECRET: ['whsec', Buffer.from('fixture-svix-signing-key-for-unit-test').toString('base64')].join('_'),
                GLADIA_API_KEY: apiKey
            }
        });
        assert.equal(res.status, 401);
    });

    it('P1 #5: ElevenLabs webhook rejects missing/expired signature (401) and >12MiB Content-Length (413) before reading body', async () => {
        let bodyRead = false;
        const makeGuardedStream = () => new ReadableStream(
            { pull() { bodyRead = true; throw new Error('Body must not be read'); } },
            { highWaterMark: 0 }
        );

        const reqNoSig = new Request('https://voca.study/api/elevenlabs-webhook', {
            method: 'POST',
            body: makeGuardedStream(),
            duplex: 'half'
        });
        const res401 = await elevenLabsWebhookPost({
            request: reqNoSig,
            env: { ELEVENLABS_WEBHOOK_SECRET: 'test-secret' }
        });
        assert.equal(res401.status, 401);
        assert.equal(bodyRead, false);

        const nowSec = Math.floor(Date.now() / 1000);
        const dummyDigest = 'a'.repeat(64);
        const reqTooLarge = new Request('https://voca.study/api/elevenlabs-webhook', {
            method: 'POST',
            headers: {
                'elevenlabs-signature': `t=${nowSec},v0=${dummyDigest}`,
                'Content-Length': String(13 * 1024 * 1024)
            },
            body: makeGuardedStream(),
            duplex: 'half'
        });
        const res413 = await elevenLabsWebhookPost({
            request: reqTooLarge,
            env: { ELEVENLABS_WEBHOOK_SECRET: 'test-secret' }
        });
        assert.equal(res413.status, 413);
        assert.equal(bodyRead, false);
    });

    it('P1 #6: expireStalledAsrJobs expires stalled Gladia jobs in submitting and accepted states', async () => {
        const sqlite = new DatabaseSync(':memory:');
        const now = Math.floor(Date.now() / 1000);
        sqlite.exec(`
            CREATE TABLE ai_transcription_jobs (
                id TEXT PRIMARY KEY,
                asr_provider TEXT NOT NULL,
                status TEXT NOT NULL,
                gladia_job_id TEXT,
                submission_state TEXT,
                submission_started_at INTEGER,
                charge_status TEXT NOT NULL,
                refund_status TEXT NOT NULL,
                ingestion_lease_until INTEGER,
                error_code TEXT,
                error_message TEXT,
                created_at INTEGER NOT NULL,
                updated_at INTEGER,
                completed_at INTEGER
            );
            CREATE TABLE gladia_callback_inbox (
                id INTEGER PRIMARY KEY,
                job_id TEXT NOT NULL,
                status TEXT NOT NULL
            );
        `);
        // 1. Stalled Gladia submitting job (25 min old -> expires)
        sqlite.prepare(`INSERT INTO ai_transcription_jobs (id, asr_provider, status, gladia_job_id, submission_state, submission_started_at, charge_status, refund_status, created_at)
            VALUES ('job_gladia_sub', 'gladia', 'queued', NULL, 'submitting', ?, 'confirmed', 'none', ?)`).run(now - 25 * 60, now - 25 * 60);
        // 2. Stalled Gladia accepted job (95 min old -> expires)
        sqlite.prepare(`INSERT INTO ai_transcription_jobs (id, asr_provider, status, gladia_job_id, submission_state, submission_started_at, charge_status, refund_status, created_at)
            VALUES ('job_gladia_acc', 'gladia', 'processing', 'g_123', 'accepted', ?, 'confirmed', 'none', ?)`).run(now - 95 * 60, now - 95 * 60);
        // 3. Fresh Gladia accepted job (10 min old -> must stay active)
        sqlite.prepare(`INSERT INTO ai_transcription_jobs (id, asr_provider, status, gladia_job_id, submission_state, submission_started_at, charge_status, refund_status, created_at)
            VALUES ('job_gladia_ok', 'gladia', 'processing', 'g_456', 'accepted', ?, 'confirmed', 'none', ?)`).run(now - 10 * 60, now - 10 * 60);

        const expired = await expireStalledAsrJobs(createD1Adapter(sqlite));
        const expiredIds = expired.map(r => r.id).sort();
        assert.deepEqual(expiredIds, ['job_gladia_acc', 'job_gladia_sub']);

        const active = sqlite.prepare("SELECT status, refund_status FROM ai_transcription_jobs WHERE id = 'job_gladia_ok'").get();
        assert.equal(active.status, 'processing');
        assert.equal(active.refund_status, 'none');
    });

    it('P1 #8: POST /api/video-unplayable skips outbound YouTube fetch for uncataloged videos', async () => {
        const sqlite = new DatabaseSync(':memory:');
        sqlite.exec(`
            CREATE TABLE video_languages (
                video_id TEXT PRIMARY KEY,
                embed_blocked INTEGER NOT NULL DEFAULT 0
            );
        `);
        let fetchCalled = false;
        const res = await videoUnplayablePost({
            request: new Request('https://voca.study/api/video-unplayable', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.22' },
                body: JSON.stringify({ videoId: 'dQw4w9WgXcQ', errorCode: 150 })
            }),
            env: { VOCAB_DB: createD1Adapter(sqlite) },
            _fetchImpl: async () => { fetchCalled = true; return new Response('ok'); }
        });
        assert.equal(res.status, 200);
        assert.equal((await res.json()).delisted, false);
        assert.equal(fetchCalled, false);
    });

    it('P2: og/card calls context.waitUntil with bound context, translate/[[path]] caps 1500 chars, CORS tightens preview regex, api-key-rotator reads KV cooldown on cold isolate', async () => {
        // 1. og/card waitUntil binding
        let waitUntilThis = null;
        const fakeCtx = {
            request: new Request('https://voca.study/api/og/card?kind=learner&id=00000000-0000-4000-8000-000000000001', { method: 'GET' }),
            env: { SUPABASE_URL: 'https://test.supabase.co' },
            waitUntil(p) {
                waitUntilThis = this;
                return p;
            }
        };
        const fakeCache = {
            async match() { return null; },
            async put() {}
        };
        const ogRes = await handleOgCardProxy(fakeCtx, {
            fetchImpl: async () => new Response(new Uint8Array([137, 80, 78, 71]), {
                status: 200,
                headers: { 'Content-Type': 'image/png' }
            }),
            cacheStorage: fakeCache
        });
        assert.equal(ogRes.status, 200);
        assert.equal(waitUntilThis, fakeCtx);

        // 2. translate/[[path]] 1500-char cap
        const longText = 'a'.repeat(1501);
        const transRes = await singleTranslateGet({
            request: new Request(`https://voca.study/api/translate/en/vi/${longText}`),
            env: {},
            params: { path: ['en', 'vi', longText] }
        });
        assert.equal(transRes.status, 400);

        // 3. CORS preview regex rejects multi-label subdomains
        assert.equal(getAllowedOrigin('https://abc123.voca.pages.dev'), 'https://abc123.voca.pages.dev');
        assert.equal(getAllowedOrigin('https://evil.sub.voca.pages.dev'), 'https://voca.study');

        // 4. api-key-rotator checks KV cooldown on cold isolate and negative-caches healthy keys
        let kvReads = 0;
        const kvStore = new Map();
        const kv = {
            async get(k) { kvReads++; return kvStore.get(k) ?? null; },
            async put(k, v) { kvStore.set(k, v); }
        };
        await markKeyRateLimited(kv, 'coldtest', 'secret-key-one', 60);
        const kvEntryKey = [...kvStore.keys()][0].replace('coldtest:', 'coldtest2:');
        kvStore.set(kvEntryKey, String(Date.now()));
        const selected = await getNextApiKey(kv, 'coldtest2', ['secret-key-one', 'secret-key-two']);
        assert.equal(selected, 'secret-key-two');
        const readsAfterCold = kvReads;
        // Second warm call should hit in-memory cooldown + healthy negative cache (0 extra KV reads)
        const selected2 = await getNextApiKey(kv, 'coldtest2', ['secret-key-one', 'secret-key-two']);
        assert.equal(selected2, 'secret-key-two');
        assert.equal(kvReads, readsAfterCold);
    });

    it('Review P0 #1: recoverGladiaBatch dead-letters 12th failure without violating gladia_callback_inbox CHECK constraint', async () => {
        const sqlite = new DatabaseSync(':memory:');
        sqlite.exec(`
            CREATE TABLE ai_transcription_jobs (id TEXT PRIMARY KEY, asr_provider TEXT DEFAULT 'gladia', status TEXT DEFAULT 'queued');
        `);
        sqlite.exec(fs.readFileSync(path.resolve('db/migrations/d1/20261024_gladia_inbox.sql'), 'utf8'));
        sqlite.prepare(`INSERT INTO ai_transcription_jobs (id) VALUES ('job_deadletter')`).run();
        sqlite.prepare(`
            INSERT INTO gladia_callback_inbox (job_id, provider_job_id, outcome, status, attempts, next_attempt)
            VALUES ('job_deadletter', 'prov_bad', 'done', 'pending', 11, 0)
        `).run();
        // Delete job reference or force failure by omitting TRANSCRIPT_STORAGE/provider
        const db = createD1Adapter(sqlite);
        const firstRun = await recoverGladiaBatch({ VOCAB_DB: db }, 25, Date.now() + 5000);
        assert.equal(firstRun.selected, 1);
        assert.equal(firstRun.confirmed, 0);

        const row = sqlite.prepare(`SELECT status, attempts FROM gladia_callback_inbox WHERE job_id = 'job_deadletter'`).get();
        assert.equal(row.status, 'pending');
        assert.equal(row.attempts, 12);

        // Subsequent batch must NOT select the dead-lettered row
        const secondRun = await recoverGladiaBatch({ VOCAB_DB: db }, 25, Date.now() + 5000);
        assert.equal(secondRun.selected, 0);
    });

    it('Review P1 #5: DiamondService.consumeDiamond catches DIAMOND_BALANCE_UNAVAILABLE instead of leaking job locks', async t => {
        t.mock.method(globalThis, 'fetch', async () => new Response('down', { status: 503 }));
        const service = new DiamondService(null);
        const res = await service.consumeDiamond(
            'client-1',
            1,
            { id: 'user-no-diamonds' },
            { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srv-key' }
        );
        assert.equal(res.success, false);
        assert.equal(res.reason, 'database_update_failed');
        assert.equal(res.diamonds, 0);
    });

    it('Review P1 #6: lingva translateBatch enforces maxSubrequests budget even on 500 errors', async t => {
        resetTranslationProviderState();
        let fetchCount = 0;
        t.mock.method(globalThis, 'fetch', async () => {
            fetchCount++;
            return new Response('server error', { status: 500 });
        });
        await translateBatch(
            ['one', 'two', 'three', 'four', 'five', 'six'],
            'ja',
            'en',
            { deadline: Date.now() + 5000, maxSubrequests: 4 }
        );
        assert.ok(fetchCount <= 4, `Expected <= 4 subrequests, got ${fetchCount}`);
        resetTranslationProviderState();
    });
});
