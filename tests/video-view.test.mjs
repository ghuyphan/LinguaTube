import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

import { onRequestPost } from '../functions-src/api/video-view.js';
import {
    getRecommendedVideosFromCloudflare,
    parseVideoLanguageRow,
    recordVideoView
} from '../functions-src/data/video-info-db.js';
import { rankRelatedVideos, rankVideos } from '../functions-src/services/recommendation.service.js';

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
        }
    };
}

function setupTestDb() {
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
    sqlite.exec(fs.readFileSync(path.resolve('db/migrations/d1/20261120_video_catalog_index.sql'), 'utf8'));
    sqlite.exec(fs.readFileSync(path.resolve('db/migrations/d1/20261122_add_embed_blocked.sql'), 'utf8'));
    sqlite.exec(fs.readFileSync(path.resolve('db/migrations/d1/20261123_video_region_availability.sql'), 'utf8'));
    sqlite.exec(fs.readFileSync(path.resolve('db/migrations/d1/20261201_video_view_count.sql'), 'utf8'));
    return { sqlite, db: createD1Adapter(sqlite) };
}

describe('POST /api/video-view & recordVideoView', () => {
    it('increments view_count for an existing video without altering updated_at', async () => {
        const { sqlite, db } = setupTestDb();
        sqlite.prepare(`
            INSERT INTO video_languages (video_id, available_languages, sub_languages, title, channel, duration_seconds, updated_at)
            VALUES ('dQw4w9WgXcQ', '["ja"]', '["ja"]', 'Test Video', 'Test Channel', 240, 1700000000)
        `).run();

        const req = new Request('https://voca.study/api/video-view', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'CF-Connecting-IP': '203.0.113.10',
                'User-Agent': 'VocaFlutter/1.0'
            },
            body: JSON.stringify({ videoId: 'dQw4w9WgXcQ' })
        });
        const res = await onRequestPost({ request: req, env: { VOCAB_DB: db } });
        assert.equal(res.status, 200);
        const body = await res.json();
        assert.equal(body.success, true);
        assert.equal(body.videoId, 'dQw4w9WgXcQ');
        assert.equal(body.counted, true);
        assert.equal(body.viewCount, 1);

        const row = sqlite.prepare('SELECT view_count, updated_at FROM video_languages WHERE video_id = ?').get('dQw4w9WgXcQ');
        assert.equal(row.view_count, 1);
        assert.equal(row.updated_at, 1700000000);
        assert.equal(parseVideoLanguageRow(row).viewCount, 1);
    });

    it('deduplicates same viewer on the same UTC day and increments on next day or new viewer', async () => {
        const { sqlite, db } = setupTestDb();
        sqlite.prepare(`
            INSERT INTO video_languages (video_id, available_languages, sub_languages, title, channel, duration_seconds, updated_at)
            VALUES ('clU8c2fpk2s', '["ja"]', '["ja"]', 'Dedupe Video', 'Channel', 300, 1700000000)
        `).run();

        const day1 = 20000 * 86400 + 100;
        const day2 = 20001 * 86400 + 100;

        const first = await recordVideoView(db, 'clU8c2fpk2s', 'u:viewer-a', { nowSeconds: day1, pruneRoll: 1 });
        assert.deepEqual(first, { counted: true, viewCount: 1 });

        const dupSameDay = await recordVideoView(db, 'clU8c2fpk2s', 'u:viewer-a', { nowSeconds: day1 + 60, pruneRoll: 1 });
        assert.deepEqual(dupSameDay, { counted: false, viewCount: null });

        const otherViewer = await recordVideoView(db, 'clU8c2fpk2s', 'u:viewer-b', { nowSeconds: day1 + 120, pruneRoll: 1 });
        assert.deepEqual(otherViewer, { counted: true, viewCount: 2 });

        const nextDay = await recordVideoView(db, 'clU8c2fpk2s', 'u:viewer-a', { nowSeconds: day2, pruneRoll: 1 });
        assert.deepEqual(nextDay, { counted: true, viewCount: 3 });

        const row = sqlite.prepare('SELECT view_count FROM video_languages WHERE video_id = ?').get('clU8c2fpk2s');
        assert.equal(row.view_count, 3);
    });

    it('ignores unknown videoId without writing dedupe rows', async () => {
        const { sqlite, db } = setupTestDb();
        const result = await recordVideoView(db, 'unknown1234', 'g:viewer-x', { pruneRoll: 1 });
        assert.deepEqual(result, { counted: false, viewCount: null });
        const dedupeCount = sqlite.prepare('SELECT COUNT(*) AS c FROM video_view_dedupe').get().c;
        assert.equal(dedupeCount, 0);
    });

    it('rejects invalid videoId with 400 and exposes viewCount in recommended-videos', async () => {
        const { sqlite, db } = setupTestDb();
        const badReq = new Request('https://voca.study/api/video-view', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.11' },
            body: JSON.stringify({ videoId: 'bad!' })
        });
        const badRes = await onRequestPost({ request: badReq, env: { VOCAB_DB: db } });
        assert.equal(badRes.status, 400);

        sqlite.prepare(`
            INSERT INTO video_languages (video_id, available_languages, sub_languages, title, channel, duration_seconds, view_count, updated_at)
            VALUES ('abcDEF12345', '["ja"]', '["ja"]', '日本語レッスン', 'Voca Sensei', 300, 42, 1700000000)
        `).run();

        const { videos } = await getRecommendedVideosFromCloudflare(db, null, 'ja', 12, null, false, 0, null, {
            includePage: true
        });
        assert.equal(videos.length, 1);
        assert.equal(videos[0].videoId, 'abcDEF12345');
        assert.equal(videos[0].viewCount, 42);
    });

    it('prunes expired dedupe rows when pruneRoll triggers', async () => {
        const { sqlite, db } = setupTestDb();
        sqlite.prepare(`
            INSERT INTO video_languages (video_id, available_languages, sub_languages, title, channel, duration_seconds, updated_at)
            VALUES ('prune123456', '["ja"]', '["ja"]', 'Prune Video', 'Channel', 300, 1700000000)
        `).run();
        sqlite.prepare(`
            INSERT INTO video_view_dedupe (video_id, viewer_key, view_day)
            VALUES ('prune123456', 'u:old', 19990)
        `).run();

        const waitPromises = [];
        await recordVideoView(db, 'prune123456', 'u:new', {
            nowSeconds: 20000 * 86400,
            pruneRoll: 0,
            waitUntil: p => waitPromises.push(p)
        });
        await Promise.all(waitPromises);

        const remaining = sqlite.prepare('SELECT viewer_key FROM video_view_dedupe WHERE video_id = ?').all('prune123456');
        assert.deepEqual(remaining.map(r => r.viewer_key), ['u:new']);
    });
});

describe('Recommendation popularity boost', () => {
    it('gives a log-scaled capped boost in rankVideos without overpowering freshRecent or completed demotion', () => {
        const now = 20000 * 86400 * 1000;
        const oldCreated = 19900 * 86400;
        const freshCreated = 19999 * 86400;

        const ranked = rankVideos([
            { videoId: 'vZero000001', title: 'Zero Views', channel: 'Chan A', duration: 300, createdAt: oldCreated, viewCount: 0, updatedAt: 100 },
            { videoId: 'vPop0000002', title: 'Popular Old', channel: 'Chan B', duration: 300, createdAt: oldCreated, viewCount: 5000, updatedAt: 100 },
            { videoId: 'vFresh00003', title: 'Fresh New', channel: 'Chan C', duration: 300, createdAt: freshCreated, viewCount: 0, updatedAt: 100 },
            { videoId: 'vDone000004', title: 'Completed Popular', channel: 'Chan D', duration: 300, createdAt: oldCreated, viewCount: 100000, updatedAt: 100 }
        ], {
            context: { watched: ['vDone000004'] },
            now
        });

        const byId = Object.fromEntries(ranked.map(v => [v.videoId, v]));
        // Popular boost is capped at +12, so Fresh (+18) beats Popular Old (+12), which beats Zero (+0).
        assert.equal(byId.vPop0000002.recommendationScore - byId.vZero000001.recommendationScore, 12);
        assert.ok(byId.vFresh00003.recommendationScore > byId.vPop0000002.recommendationScore);
        // Completed videos remain demoted at the bottom and receive no popularity boost.
        assert.equal(ranked[ranked.length - 1].videoId, 'vDone000004');
    });

    it('applies smaller (+6 cap) popularity tie-breaker in rankRelatedVideos without overriding channel similarity', () => {
        const currentVideo = { videoId: 'cur00000001', title: 'Daily Vlog', channel: 'Tokyo Life', category: 'vlog' };
        const ranked = rankRelatedVideos([
            { videoId: 'sameChan001', title: 'Another Day', channel: 'Tokyo Life', category: 'vlog', duration: 300, viewCount: 0, updatedAt: 100 },
            { videoId: 'otherPop002', title: 'Random Vlog', channel: 'Other Creator', category: 'vlog', duration: 300, viewCount: 10000, updatedAt: 100 },
            { videoId: 'otherZero03', title: 'Quiet Vlog', channel: 'Third Creator', category: 'vlog', duration: 300, viewCount: 0, updatedAt: 100 }
        ], { currentVideo });

        const byId = Object.fromEntries(ranked.map(v => [v.videoId, v]));
        assert.equal(ranked[0].videoId, 'sameChan001');
        assert.equal(byId.otherPop002.recommendationScore - byId.otherZero03.recommendationScore, 6);
    });
});
