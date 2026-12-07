import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { getRecommendedVideosFromCloudflare, getRelatedVideosFromCloudflare, indexPendingVideoSearchText, saveVideoCategory, detectLevelFromMetadata } from '../functions-src/data/video-info-db.js';
import { rankVideos, rankRelatedVideos, declusterChannels, normalizeRecommendationContext, getDeterministicJitter } from '../functions-src/services/recommendation.service.js';
import { detectVideoCategory } from '../functions-src/services/category.service.js';
import { inferSpokenLanguage } from '../functions-src/services/video-language.service.js';
import { onRequestGet, onRequestPost } from '../functions-src/api/recommended-videos.js';
import { onRequestPost as onRelatedPost } from '../functions-src/api/related-videos.js';

// Exercise real SQLite SQL when available; no new package or runtime dependency.
let DatabaseSync;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* Node 20 runs ranking/input tests. */ }
function catalog(count = 400) {
    return Array.from({ length: count }, (_, i) => ({ video_id: `video_${String(i).padStart(4, '0')}`,
        title: `Japanese lesson ${i}`, channel: `Channel ${i % 20}`, channel_avatar: 'avatar',
        duration_seconds: 300, levels: JSON.stringify({ ja: 'N3' }), available_languages: '["ja"]',
        sub_languages: '["ja"]', category: 'education', updated_at: 10000 - i }));
}
const CATALOG_INDEX_MIGRATION = fs.readFileSync(
    new URL('../db/migrations/d1/20261120_video_catalog_index.sql', import.meta.url),
    'utf8'
);

function database(t, rows) {
    const sqlite = new DatabaseSync(':memory:');
    t.after(() => sqlite.close());
    sqlite.exec(`CREATE TABLE video_languages (video_id TEXT PRIMARY KEY, title TEXT, channel TEXT,
        channel_avatar TEXT, duration_seconds INTEGER, levels TEXT, available_languages TEXT,
        sub_languages TEXT, category TEXT, updated_at INTEGER, tags TEXT DEFAULT '[]', category_source TEXT)`);
    sqlite.exec(CATALOG_INDEX_MIGRATION);
    sqlite.exec(fs.readFileSync(new URL('../db/migrations/d1/20261120_video_search_text.sql', import.meta.url), 'utf8'));
    sqlite.exec(fs.readFileSync(new URL('../db/migrations/d1/20261123_video_region_availability.sql', import.meta.url), 'utf8'));
    const insert = sqlite.prepare(`INSERT INTO video_languages
        (video_id, title, channel, channel_avatar, duration_seconds, levels, available_languages, sub_languages, category, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const row of rows) insert.run(...Object.values(row));
    let calls = 0;
    return {
        sqlite,
        get calls() { return calls; },
        prepare(sql) {
            const bind = (...args) => ({
                async all() {
                    if (!sql.includes('SELECT video_id, levels')) calls++;
                    return { results: sqlite.prepare(sql).all(...args), success: true };
                },
                async run() {
                    const { changes } = sqlite.prepare(sql).run(...args);
                    return { success: true, meta: { changes } };
                }
            });
            return { bind, ...bind() };
        },
        async batch(statements) {
            return Promise.all(statements.map(statement => statement.run()));
        }
    };
}
const options = { skip: !DatabaseSync };

test('fixed catalog pagination has zero duplicates across page sizes and refresh flags', options, async t => {
    const db = database(t, catalog());
    const ids = [];
    const start = performance.now();
    for (let offset = 0; offset < 200; offset += 24) {
        const page = await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, null, offset === 0, offset, null,
            { sessionSeed: 1111, includePage: true });
        ids.push(...page.videos.map(v => v.videoId));
        assert.equal(page.hasMore, offset + page.videos.length < 200);
    }
    assert.equal(ids.length, 200);
    assert.equal(new Set(ids).size, 200);
    const first50 = await getRecommendedVideosFromCloudflare(db, null, 'ja', 50, null, false, 0, null, { sessionSeed: 1111 });
    assert.deepEqual(ids.slice(0, 50), first50.map(v => v.videoId));
    const beyond = await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, null, false, 200, null,
        { sessionSeed: 1111, includePage: true });
    assert.deepEqual(beyond, { videos: [], hasMore: false });
    t.diagnostic(JSON.stringify({ fixture: '400 videos / 200 candidate window', returned: ids.length,
        unique: new Set(ids).size, duplicates: ids.length - new Set(ids).size,
        databaseQueries: db.calls, elapsedMs: Math.round((performance.now() - start) * 100) / 100 }));
});

test('older matching levels, string/object metadata, categories and escaped search remain eligible', options, async t => {
    const rows = catalog();
    rows.forEach((row, i) => { row.levels = JSON.stringify({ ja: i < 200 ? 'N1' : (i % 2 ? { level: 'N5' } : { tier: 'BEGINNER' }) }); });
    rows[200].title = '100% Japanese_ lesson';
    const db = database(t, rows);
    const beginner = await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, 'beginner', false, 0, null, { sessionSeed: 1 });
    assert.equal(beginner.length, 24);
    assert.ok(beginner.every(v => v.tier === 'beginner' && Number(v.videoId.slice(6)) >= 200));
    const exact = await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, 'beginner', false, 0, '100% Japanese_', { category: 'education' });
    assert.equal(exact.length, 1);
    const wrongCategory = await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, null, false, 0, null, { category: 'music' });
    assert.deepEqual(wrongCategory, []);
});

test('bounded concurrent R2 verification preserves ordering and skips malformed metadata', options, async t => {
    const rows = catalog(10);
    rows.forEach(row => { row.sub_languages = '[]'; });
    rows[0].levels = '{broken';
    const db = database(t, rows);
    let probes = 0;
    const r2 = { async head(key) { probes++; await new Promise(resolve => setTimeout(resolve, key.includes('0001') ? 3 : 0)); return {}; } };
    const first = await getRecommendedVideosFromCloudflare(db, r2, 'ja', 50, null, false, 0, null, { sessionSeed: 42 });
    assert.equal(probes, 10);
    assert.equal(first.length, 10);
    const second = await getRecommendedVideosFromCloudflare(db, r2, 'ja', 50, null, false, 0, null, { sessionSeed: 42 });
    assert.deepEqual(first, second);
    await assert.rejects(getRecommendedVideosFromCloudflare(db, { async head() { throw Error('outage'); } }, 'ja'), /verification unavailable/);
    const incomplete = database(t, catalog(11).map(row => ({...row,sub_languages:'[]'})));
    const partial = await getRecommendedVideosFromCloudflare(incomplete, r2, 'ja');
    assert.equal(partial.length, 10);
    await assert.rejects(
        getRecommendedVideosFromCloudflare(incomplete, { async head() { return null; } }, 'ja'),
        /verification budget exceeded/
    );
});

test('favorites-only and tier-only contexts bypass generic memory cache', options, async t => {
    const db = database(t, catalog(10));
    const url = 'https://example.test/api/recommended-videos?lang=ja&seed=7654';
    const env = { VOCAB_DB: db };
    const generic = await onRequestGet({ request: new Request(url), env });
    assert.equal(generic.status, 200);
    for (const context of [{ favorites: ['video_0001'] }, { dominantTier: 'beginner' }]) {
        const response = await onRequestPost({ request: new Request(url, { method: 'POST', body: JSON.stringify({ context }) }), env });
        assert.equal(response.headers.get('X-Cache'), 'BYPASS-PERSONALIZED');
        assert.equal(response.headers.get('X-Candidate-Cache'), 'HIT');
        assert.equal((await response.json()).source, 'cloudflare:personalized');
    }
});

test('API rejects malformed/oversized input and reports database failures as 503', async () => {
    for (const [body, status] of [['{', 400], [JSON.stringify({ lang: [] }), 400], [JSON.stringify({ q: 'x'.repeat(70000) }), 413]]) {
        const response = await onRequestPost({ request: new Request('https://example.test/api/recommended-videos', { method: 'POST', body }), env: {} });
        assert.equal(response.status, status);
    }
    const response = await onRequestGet({ request: new Request('https://example.test/api/recommended-videos?seed=987654'),
        env: { VOCAB_DB: { prepare() { throw Error('database offline'); } } } });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).success, false);
});

test('context collections are bounded and progress rejects nonfinite/non-numeric values', () => {
    const context = normalizeRecommendationContext({ watched: Array.from({ length: 500 }, (_, i) => `v${i}`),
        inProgress: { valid: 120, bad: '50', infinite: Infinity, negative: -10 },
        topChannels: Array.from({ length: 20 }, (_, i) => `c${i}`), vocabWords: ['猫', 'cat', 'cat'] });
    assert.equal(context.watched.length, 200);
    assert.equal(context.topChannels.length, 10);
    assert.deepEqual(context.inProgress, { valid: 100 });
    assert.deepEqual(context.vocabWords, ['猫', 'cat']);
});

test('multilingual matching respects word boundaries and known difficulty', () => {
    const titles = ['concatenate', 'A cat learns', '猫の生活', '中文学习', '한국어 공부'];
    const candidates = titles.map((title, i) => ({ videoId: `v${i}`, title, channel: `c${i}`, duration: 300, tier: 'intermediate' }));
    const ranked = rankVideos(candidates, { context: { vocabWords: ['cat', '猫', '中文', '한국어', 'CAT'] } });
    assert.equal(ranked.find(v => v.videoId === 'v0').matchedWords, undefined);
    assert.deepEqual(ranked.find(v => v.videoId === 'v1').matchedWords, ['cat']);
    assert.ok(ranked.filter(v => v.matchedWords).length === 4);
    const levels = ['advanced', 'beginner', 'elementary'].map((tier, i) => ({ videoId: `l${i}`, channel: `c${i}`, tier }));
    assert.deepEqual(rankVideos(levels, { context: { dominantTier: 'beginner' } }).map(v => v.tier), ['beginner', 'elementary', 'advanced']);
});

test('spacing checks every emitted creator and retains within-creator order', () => {
    const candidates = ['A', 'A', 'B', 'B', 'B', 'C', 'C'].map((channel, i) => ({ channel, videoId: String(i) }));
    const result = declusterChannels(candidates);
    for (let i = 1; i < result.length; i++) {
        if (result[i].channel === result[i - 1].channel) assert.ok(result.slice(i).every(v => v.channel === result[i].channel));
    }
    for (const channel of ['A', 'B', 'C']) assert.deepEqual(result.filter(v => v.channel === channel), candidates.filter(v => v.channel === channel));
});

test('scan safety limit reports incomplete discovery instead of a false empty feed', options, async t => {
    const rows = catalog(4001).map(row => ({ ...row, levels: '{"ja":"N1"}' }));
    const db = database(t, rows);
    await assert.rejects(getRecommendedVideosFromCloudflare(db, null, 'ja', 24, 'beginner'), /scan budget exceeded/);
    assert.equal(db.calls, 20);
});

test('rankVideos with search query prioritizes exact title match and disables serendipity jitter', () => {
    const candidates = [
        { videoId: 'v1', title: 'Japanese News Today', channel: 'DocuChannel', duration: 300 },
        { videoId: 'v2', title: 'Documentary on Tokyo', channel: 'NHK', duration: 300 },
        { videoId: 'v3', title: 'Documentary', channel: 'BBC', duration: 300 },
        { videoId: 'v4', title: 'Random Cooking Show', channel: 'Chef', duration: 300 },
    ];
    const ranked = rankVideos(candidates, { query: 'Documentary', sessionSeed: 99999 });
    assert.equal(ranked[0].videoId, 'v3');
    assert.equal(ranked[1].videoId, 'v2');
    assert.equal(ranked[2].videoId, 'v1');
    assert.equal(ranked[3].videoId, 'v4');
});

test('keyword discovery admits older exact titles before filling its window', options, async t => {
    const rows = catalog(202).map((row, i) => ({
        ...row,
        title: i === 200 ? 'lesson' : i === 201 ? 'Lesson primer' : `Japanese lesson ${i}`
    }));
    const db = database(t, rows);
    const ids = [];
    for (let offset = 0; offset < 200; offset += 50) {
        const page = await getRecommendedVideosFromCloudflare(db, null, 'ja', 50, null, false,
            offset, 'lesson', { includePage: true });
        ids.push(...page.videos.map(video => video.videoId));
        assert.equal(page.hasMore, offset < 150);
    }
    assert.equal(ids[0], rows[200].video_id);
    assert.ok(ids.includes(rows[201].video_id));
    assert.equal(new Set(ids).size, 200);
});

test('normalized search matches width, composed accents and kana across catalog fields', options, async t => {
    const rows = catalog(3).map((row, i) => ({ ...row,
        title: ['Ｒａｍｅｎ', 'Japanese ramen lesson', 'Japanese food'][i],
        channel: i === 2 ? 'CA\u0300 PHE\u0302' : row.channel
    }));
    const db = database(t, rows);
    await db.prepare('UPDATE video_languages SET tags = ? WHERE video_id = ?')
        .bind(JSON.stringify(['ハ\u309aン', '１００％＿']), rows[2].video_id).run();
    const search = async (query, offset = 0) => getRecommendedVideosFromCloudflare(
        db, null, 'ja', 1, null, false, offset, query, { includePage: true });

    // A row still pending normalization remains searchable by its original title.
    assert.equal((await search('Ｒａｍｅｎ')).videos[0].title, 'Ｒａｍｅｎ');
    assert.equal(await indexPendingVideoSearchText(db), 3);
    assert.equal(await indexPendingVideoSearchText(db), 0);
    for (const query of ['ramen', 'ＲＡＭＥＮ']) {
        const first = await search(query);
        assert.equal(first.videos[0].title, 'Ｒａｍｅｎ');
        assert.equal(first.hasMore, true);
        const next = await search(query, 1);
        assert.equal(next.videos[0].title, 'Japanese ramen lesson');
        assert.equal(next.hasMore, false);
    }
    for (const query of ['cà phê', 'パン', '100%_']) {
        assert.equal((await search(query)).videos[0].videoId, rows[2].video_id);
    }
    assert.deepEqual((await search('100xyz')).videos, []);
    const longTerm = '日本語'.repeat(15);
    await db.prepare('UPDATE video_languages SET title = ? WHERE video_id = ?')
        .bind(longTerm, rows[2].video_id).run();
    assert.equal((await search(longTerm)).videos[0].title, longTerm);
});

test('metadata changes invalidate search text and a concurrent write stays pending', options, async t => {
    const [row] = catalog(1);
    const db = database(t, [row]);
    const setTitle = title => db.prepare('UPDATE video_languages SET title = ? WHERE video_id = ?')
        .bind(title, row.video_id).run();
    const search = query => getRecommendedVideosFromCloudflare(db, null, 'ja', 12, null, false, 0, query);
    assert.equal(await indexPendingVideoSearchText(db), 1);
    await setTitle('Ｍｏｃｈｉ');
    assert.deepEqual(await search(row.title), []);
    const batch = db.batch.bind(db);
    db.batch = async statements => {
        await setTitle('Ｄａｎｇｏ');
        return batch(statements);
    };
    assert.equal(await indexPendingVideoSearchText(db), 0);
    db.batch = batch;
    assert.equal(await indexPendingVideoSearchText(db), 1);
    assert.deepEqual(await search('mochi'), []);
    assert.equal((await search('dango'))[0].title, 'Ｄａｎｇｏ');
});

test('keyword search reports incomplete scans as retryable', options, async t => {
    const rows = catalog(4001).map((row, i) => ({
        ...row,
        levels: JSON.stringify({ ja: i === 4000 ? 'N5' : 'N3' })
    }));
    const db = database(t, rows);
    const response = await onRequestGet({
        request: new Request('https://voca.study/api/recommended-videos?lang=ja&tier=beginner&q=lesson'),
        env: { VOCAB_DB: db }
    });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('Retry-After'), '5');
    assert.equal(db.calls, 20);
});

test('keyword level filtering precedes page exhaustion', options, async t => {
    const rows = catalog(5).map((row, i) => ({ ...row,
        levels: JSON.stringify({ ja: i < 4 ? 'HSK 3' : 'HSK 4' })
    }));
    const db = database(t, rows);
    const response = await onRequestGet({
        request: new Request('https://voca.study/api/recommended-videos?lang=ja&tier=intermediate&level=HSK%204&q=lesson&limit=1'),
        env: { VOCAB_DB: db }
    });
    assert.equal(response.status, 200);
    const page = await response.json();
    assert.deepEqual(page.videos.map(video => video.videoId), ['video_0004']);
    assert.equal(page.hasMore, false);
});

test('search mode does not fail on sparse candidate sets under 200 items', options, async t => {
    const rows = catalog(4001).map((row, i) => ({
        ...row,
        title: i < 5 ? `Documentary Episode ${i}` : 'Unrelated Video',
        levels: '{"ja":"N5"}'
    }));
    const db = database(t, rows);
    const result = await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, null, false, 0, 'Documentary');
    assert.ok(result.length >= 5);
    assert.ok(result.every(v => v.title.includes('Documentary')));
});


test('creator diversity never promotes completed or much lower scoring videos', () => {
    const fresh = ['a1', 'a2', 'a3'].map(videoId => ({videoId, channel: 'A', title: 'Lesson', duration: 300}));
    const completed = {videoId: 'done', channel: 'B', title: 'Lesson', duration: 300};
    const ranked = rankVideos([...fresh, completed], {context: {watched: ['done']}});
    assert.deepEqual(ranked.map(v => v.videoId), ['a1', 'a2', 'a3', 'done']);
    assert.equal(ranked.at(-1).isCompleted, true);
    const spaced = rankVideos([...fresh, {...completed, videoId: 'low', duration: 30}]);
    assert.equal(spaced.at(-1).videoId, 'low');
});

test('learner safety wins over creator and vocabulary bonuses on browse feeds', () => {
    const ranked = rankVideos([
        {videoId: 'hard', channel: 'Favorite', title: '猫', tier: 'advanced', duration: 300},
        {videoId: 'fit', channel: 'Other', title: 'Lesson', tier: 'beginner', duration: 300},
    ], {context: {dominantTier: 'beginner', topChannels: ['Favorite'], vocabWords: ['猫']}});
    assert.deepEqual(ranked.map(v => v.videoId), ['fit', 'hard']);
    assert.equal(ranked[1].difficultyGap, 4);
    assert.ok(ranked.every(v => Number.isFinite(v.recommendationScore)));
});

test('search retains exact-match relevance even for completed or difficult videos', () => {
    const ranked = rankVideos([
        {videoId: 'exact', title: 'Japanese cooking lesson tips', tier: 'advanced', channel: 'A'},
        {videoId: 'other', title: 'Other', tier: 'beginner', channel: 'Japanese cooking lesson tips'},
    ], {query: 'Japanese cooking lesson tips', context: {watched: ['exact'], dominantTier: 'beginner'}});
    assert.equal(ranked[0].videoId, 'exact');
});


test('public candidate cache reuses discovery across personalized pages without sharing learner results', options, async t => {
    const db = database(t, catalog());
    const first = await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, null, false, 0, null,
        {sessionSeed: 123, context: {watched: ['video_0000']}});
    first[0].languages.push('private');
    first[0].title = 'mutated';
    for (let offset = 24; offset < 120; offset += 24) {
        await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, null, false, offset, null,
            {sessionSeed: 123, context: {watched: ['video_0000']}});
    }
    assert.equal(db.calls, 1);
    const secondUser = await getRecommendedVideosFromCloudflare(db, null, 'ja', 50, null, false, 0, null,
        {sessionSeed: 456, context: {favorites: ['video_0000']}});
    assert.equal(db.calls, 1);
    assert.equal(secondUser.find(v => v.videoId === 'video_0000').isCompleted, false);
    assert.ok(secondUser.every(v => !v.languages.includes('private') && v.title !== 'mutated'));
});

test('candidate cache honors expiry, refresh, filters and storage binding ownership', options, async t => {
    let now = Date.now();
    t.mock.method(Date, 'now', () => now);
    const db = database(t, catalog());
    const get = (r2 = null, opts = {}, tier = null, category = null) =>
        getRecommendedVideosFromCloudflare(db, r2, 'ja', 24, tier, false, 0, null, {...opts, category});
    await get();
    await get();
    assert.equal(db.calls, 1);
    now += 15001;
    await get();
    assert.equal(db.calls, 2);
    await get(null, {isRefresh: true});
    assert.equal(db.calls, 3);
    await get({}, {});
    assert.equal(db.calls, 4);
    await get(null, {}, 'intermediate');
    assert.equal(db.calls, 5);
    await get(null, {}, null, 'education');
    assert.equal(db.calls, 6);
    const other = database(t, catalog());
    await getRecommendedVideosFromCloudflare(other, null, 'ja');
    assert.equal(other.calls, 1);
});

test('search candidates bypass shared cache and failed discovery is retried', options, async t => {
    const backing = database(t, catalog());
    let offline = true;
    const db = {prepare(sql) { if (offline) throw Error('offline'); return backing.prepare(sql); }};
    await assert.rejects(getRecommendedVideosFromCloudflare(db, null, 'ja'), /offline/);
    offline = false;
    await getRecommendedVideosFromCloudflare(db, null, 'ja');
    assert.equal(backing.calls, 1);
    for (let i = 0; i < 2; i++) await getRecommendedVideosFromCloudflare(db, null, 'ja', 24, null, false, 0, 'Japanese');
    assert.equal(backing.calls, 3);
});

test('candidate cache retains at most twenty filter keys per database binding', options, async t => {
    const db = database(t, catalog(1));
    for (let i = 0; i < 21; i++) await getRecommendedVideosFromCloudflare(db, null, 'ja', 12, null, false, 0, null, {category: `category_${i}`});
    assert.equal(db.calls, 21);
    await getRecommendedVideosFromCloudflare(db, null, 'ja', 12, null, false, 0, null, {category: 'category_0'});
    assert.equal(db.calls, 22);
});

test('full 5-tier Krashen curve favors i-1 review over i-3 basics and guards beginner feeds from ungraded videos', () => {
    const candidates = [
        { videoId: 'easy', channel: 'A', title: 'ABC Alphabet', tier: 'beginner', duration: 300 },
        { videoId: 'review', channel: 'B', title: 'Grammar Review', tier: 'intermediate', duration: 300 },
        { videoId: 'stretch', channel: 'C', title: 'Advanced News', tier: 'advanced', duration: 300 },
        { videoId: 'fit', channel: 'D', title: 'Upper Intermediate Talk', tier: 'upper_intermediate', duration: 300 },
    ];
    const rankedUpper = rankVideos(candidates, { context: { dominantTier: 'upper_intermediate' } });
    assert.deepEqual(rankedUpper.map(v => v.videoId), ['fit', 'stretch', 'review', 'easy']);

    const beginnerFeed = rankVideos([
        { videoId: 'ungraded', channel: 'A', title: 'Misc Video', duration: 300 },
        { videoId: 'verified', channel: 'B', title: 'N5 Lesson', tier: 'beginner', duration: 300 },
    ], { context: { dominantTier: 'beginner' } });
    assert.deepEqual(beginnerFeed.map(v => v.videoId), ['verified', 'ungraded']);
});

test('2-slot channel anti-clustering prevents two creators from alternating exclusively', () => {
    const candidates = ['A', 'A', 'B', 'B', 'C', 'C'].map((channel, i) => ({
        channel,
        videoId: `v${i}`,
        recommendationScore: 50 - i * 0.5
    }));
    const result = declusterChannels(candidates);
    assert.deepEqual(result.map(v => v.channel), ['A', 'B', 'C', 'A', 'B', 'C']);
});

test('vocabulary notebook overlap and search scoring inspect creator tags as well as titles', () => {
    const candidates = [
        { videoId: 'plain', channel: 'Ch1', title: 'Daily Vlog #12', duration: 300 },
        { videoId: 'tagged', channel: 'Ch2', title: 'Morning Routine', tags: ['料理', 'cooking'], duration: 300 }
    ];
    const vocabRanked = rankVideos(candidates, { context: { vocabWords: ['料理'] } });
    assert.equal(vocabRanked[0].videoId, 'tagged');
    assert.deepEqual(vocabRanked[0].matchedWords, ['料理']);

    const searchRanked = rankVideos(candidates, { query: 'cooking' });
    assert.equal(searchRanked[0].videoId, 'tagged');
});

test('discoverRecommendationCandidates filters out videos whose spoken language differs from requested feed', options, async t => {
    const db = database(t, [
        {
            video_id: 'lemon_ja',
            title: '【女性が歌う】Lemon/米津玄師(Full Covered by コバソロ & 春茶)',
            channel: 'kobasolo',
            channel_avatar: null,
            duration_seconds: 256,
            levels: '{}',
            available_languages: '["ja","en","zh","ko"]',
            sub_languages: '["ja","en","zh","ko"]',
            category: 'music',
            updated_at: 2000
        },
        {
            video_id: 'gangnam_ko',
            title: 'PSY - GANGNAM STYLE(강남스타일) M/V',
            channel: 'officialpsy',
            channel_avatar: null,
            duration_seconds: 253,
            levels: '{}',
            available_languages: '["ko","ja","en","zh"]',
            sub_languages: '["ko","ja","en","zh"]',
            category: 'music',
            updated_at: 1990
        },
        {
            video_id: 'love_trial_en',
            title: 'Love Trial (English Cover) 恋愛裁判 | feat. Amanda Lee',
            channel: 'Amanda Lee',
            channel_avatar: null,
            duration_seconds: 225,
            levels: '{}',
            available_languages: '["en","ja","zh"]',
            sub_languages: '["en","ja","zh"]',
            category: 'music',
            updated_at: 1980
        },
        {
            video_id: 'cover_vi_ja',
            title: 'Đừng Làm Trái Tim Anh Đau - Sơn Tùng M-TP | Cover Tiếng Nhật | Japanese Ver',
            channel: 'Rin',
            channel_avatar: null,
            duration_seconds: 240,
            levels: '{}',
            available_languages: '["ja"]',
            sub_languages: '["ja"]',
            category: 'music',
            updated_at: 1970
        },
        {
            video_id: 'ted_en',
            title: 'The Power of Habit | TED Talk',
            channel: 'TED',
            channel_avatar: null,
            duration_seconds: 700,
            levels: '{}',
            available_languages: '["en","zh","ko"]',
            sub_languages: '["en","zh","ko"]',
            category: 'education',
            updated_at: 1960
        }
    ]);

    const jaFeed = await getRecommendedVideosFromCloudflare(db, null, 'ja', 20, null, false, 0, null);
    assert.deepEqual(jaFeed.map(v => v.videoId).sort(), ['cover_vi_ja', 'lemon_ja']);

    const koFeed = await getRecommendedVideosFromCloudflare(db, null, 'ko', 20, null, false, 0, null);
    assert.deepEqual(koFeed.map(v => v.videoId), ['gangnam_ko']);

    const enFeed = await getRecommendedVideosFromCloudflare(db, null, 'en', 20, null, false, 0, null);
    assert.deepEqual(enFeed.map(v => v.videoId).sort(), ['love_trial_en', 'ted_en']);

    const zhFeed = await getRecommendedVideosFromCloudflare(db, null, 'zh', 20, null, false, 0, null);
    assert.deepEqual(zhFeed, []);
});

test('inferSpokenLanguage prioritizes official audio language over translated titles', () => {
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'en-US',
        title: '【日本語字幕】TED Talk Summary',
        subLanguages: ['ja', 'en']
    }), 'en');
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'zh-Hans',
        title: 'Chinese Podcast EP10',
        subLanguages: ['zh', 'en']
    }), 'zh');
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'vi',
        title: 'Nhạc Việt',
        subLanguages: ['vi', 'ja']
    }), 'vi');
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'th',
        title: 'Thai Vlog',
        subLanguages: ['th', 'en']
    }), 'other');
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'en',
        defaultLanguage: 'vi',
        title: 'BẮC BLING (BẮC NINH) | OFFICIAL MV',
        channel: 'Hòa Minzy'
    }), 'vi');
});

test('spoken language uses speech evidence and native captions independently of translations', () => {
    assert.equal(inferSpokenLanguage({
        primaryLanguage: 'vi',
        defaultAudioLanguage: 'vi',
        title: '[Pinyin + Vietsub] Khách Mời 嘉宾',
        aiLanguages: ['zh-CN'],
        subLanguages: ['zh', 'vi', 'en']
    }), 'zh');
    assert.equal(inferSpokenLanguage({
        primaryLanguage: 'vi',
        title: 'Doraemon The Short Movie 2001 - Cố Lên! Jaian!!',
        availableLanguages: ['ja'],
        subLanguages: ['ja', 'vi', 'en']
    }), 'ja');
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'vi',
        title: 'Doraemon [S4] - Bản Lồng Tiếng',
        availableLanguages: ['vi']
    }), 'vi');
    assert.equal(inferSpokenLanguage({
        title: 'Bài hát tiếng Việt | Vietsub',
        subLanguages: ['vi', 'en']
    }), null);
    assert.equal(inferSpokenLanguage({
        primaryLanguage: 'vi',
        aiLanguages: ['ja', 'vi']
    }), null);
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'vi',
        availableLanguages: ['vi'],
        aiLanguages: ['ja']
    }), null);
    assert.equal(inferSpokenLanguage({
        primaryLanguage: 'vi',
        availableLanguages: ['vi'],
        aiLanguages: ['ja']
    }), null);
});

test('Home and More Videos use the spoken language and retain translated subtitle options', options, async t => {
    const rows = catalog(4);
    rows[0].title = '[Pinyin + Vietsub] Khách Mời 嘉宾';
    rows[0].available_languages = '[]';
    rows[0].sub_languages = '["zh","vi","en"]';
    rows[1].title = 'Doraemon - Cố Lên! Jaian!!';
    rows[1].sub_languages = '["ja","vi","en"]';
    rows[2].title = 'Doraemon - Bản Lồng Tiếng';
    rows[2].available_languages = '["vi"]';
    rows[2].sub_languages = '["vi"]';
    rows[3].title = 'Bài hát | Vietsub';
    rows[3].available_languages = '[]';
    rows[3].sub_languages = '["vi"]';
    const db = database(t, rows);
    db.sqlite.exec(`
        ALTER TABLE video_languages ADD COLUMN primary_language TEXT;
        ALTER TABLE video_languages ADD COLUMN ai_languages TEXT;
        UPDATE video_languages SET primary_language = 'vi' WHERE video_id IN ('video_0000', 'video_0001', 'video_0002');
        UPDATE video_languages SET ai_languages = '["zh"]' WHERE video_id = 'video_0000';
    `);

    for (const load of [
        lang => getRecommendedVideosFromCloudflare(db, null, lang),
        async lang => (await getRelatedVideosFromCloudflare(db, null, lang)).videos
    ]) {
        const vi = await load('vi');
        assert.deepEqual(vi.map(v => v.videoId), ['video_0002']);
        const zh = await load('zh');
        assert.deepEqual(zh.map(v => v.videoId), ['video_0000']);
        assert.ok(zh[0].languages.includes('vi'));
        assert.deepEqual((await load('ja')).map(v => v.videoId), ['video_0001']);
    }
});

test('small numeric seeds and distinct string seeds disperse rankings instead of colliding', options, async () => {
    const candidates = Array.from({ length: 12 }, (_, i) => ({
        videoId: `vid_${i}`,
        channel: `Ch_${i}`,
        title: `Video ${i}`,
        category: i % 2 === 0 ? 'vlog' : 'education',
        duration: 300,
        updatedAt: 5000 - i
    }));

    const order = seed => rankVideos(globalThis.structuredClone(candidates), { sessionSeed: seed }).map(v => v.videoId);
    assert.notDeepEqual(order(1), order(2));
    assert.notDeepEqual(order(101), order(202));
    assert.notDeepEqual(order('alpha'), order('beta'));

    // Jitter spans across [-amp, +amp) even for adjacent seeds 1 and 2
    const diffs = candidates.map(c => Math.abs(getDeterministicJitter(c.videoId, 1, 12) - getDeterministicJitter(c.videoId, 2, 12)));
    assert.ok(diffs.some(d => d > 2), `Expected SplitMix32 jitter delta > 2 pts, got max ${Math.max(...diffs)}`);

    // HTTP endpoint preserves distinct non-numeric string seeds across requests
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`CREATE TABLE video_languages (video_id TEXT PRIMARY KEY, title TEXT, channel TEXT,
        channel_avatar TEXT, duration_seconds INTEGER, levels TEXT, available_languages TEXT,
        sub_languages TEXT, category TEXT, updated_at INTEGER, tags TEXT DEFAULT '[]')`);
    const insert = sqlite.prepare(`INSERT INTO video_languages
        (video_id, title, channel, channel_avatar, duration_seconds, levels, available_languages, sub_languages, category, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const c of candidates) {
        insert.run(c.videoId, `Japanese ${c.title}`, c.channel, null, 300, '{"ja":"N4"}', '["ja"]', '["ja"]', c.category, c.updatedAt);
    }
    const db = {
        prepare(sql) {
            return { bind(...args) { return { async all() { return { results: sqlite.prepare(sql).all(...args), success: true }; } }; } };
        }
    };
    const fetchOrder = async seed => {
        const res = await onRequestGet({
            request: new Request(`https://voca.study/api/recommended-videos?lang=ja&limit=12&seed=${encodeURIComponent(seed)}`),
            env: { VOCAB_DB: db }
        });
        assert.equal(res.status, 200);
        return (await res.json()).videos.map(v => v.videoId);
    };
    try {
        assert.notDeepEqual(await fetchOrder('alpha'), await fetchOrder('beta'));
        assert.notDeepEqual(await fetchOrder('1'), await fetchOrder('2'));
    } finally {
        sqlite.close();
    }
});

test('browse mode spaces dominant music videos while preserving category filter and learner priority', () => {
    const candidates = [
        ...Array.from({ length: 6 }, (_, i) => ({
            videoId: `m${i}`, channel: `MusicCh${i}`, title: `Song ${i}`, category: 'music', duration: 240, updatedAt: 9000 - i
        })),
        { videoId: 'v1', channel: 'VlogCh', title: 'Tokyo Vlog', category: 'vlog', duration: 600, updatedAt: 8500 },
        { videoId: 'c1', channel: 'ConvCh', title: 'Japanese Podcast', category: 'conversation', duration: 600, updatedAt: 8400 },
        { videoId: 'e1', channel: 'EduCh', title: 'Grammar Lesson', category: 'education', duration: 600, updatedAt: 8300 },
    ];

    const browse = rankVideos(globalThis.structuredClone(candidates), { language: 'ja' });
    // Consecutive music items are broken up by comparable non-music categories
    assert.equal(browse[0].category, 'music');
    assert.notEqual(browse[1].category, 'music');
    assert.notEqual(browse[3].category, 'music');
    assert.ok(browse.slice(0, 6).filter(v => v.category === 'music').length <= 3);

    // Explicit category=music keeps pure order without trying to space away music
    const musicOnly = rankVideos(
        globalThis.structuredClone(candidates.filter(c => c.category === 'music')),
        { language: 'ja', category: 'music' }
    );
    assert.equal(musicOnly.length, 6);

    // Completed videos stay strictly demoted behind uncompleted ones regardless of category
    const withCompleted = rankVideos([
        { videoId: 'm_done', channel: 'M1', title: 'Song Done', category: 'music', duration: 240, updatedAt: 9999 },
        { videoId: 'm_fresh', channel: 'M2', title: 'Song Fresh', category: 'music', duration: 240, updatedAt: 9000 },
        { videoId: 'v_fresh', channel: 'V1', title: 'Vlog Fresh', category: 'vlog', duration: 600, updatedAt: 8500 },
    ], { language: 'ja', context: { watched: ['m_done'] } });
    assert.equal(withCompleted.at(-1).videoId, 'm_done');
});

test('detectVideoCategory classifies music, anime_drama, conversation, and education accurately', () => {
    assert.equal(detectVideoCategory({ title: 'YOASOBI / THE FIRST TAKE', channel: 'THE FIRST TAKE' }), 'music');
    assert.equal(detectVideoCategory({ title: 'IVE M/V Official', channel: 'STARSHIP' }), 'music');
    assert.equal(detectVideoCategory({ title: '【Ref:rain】色づく世界の明日から【AMV/MAD】', channel: 'MARCO' }), 'anime_drama');
    assert.equal(detectVideoCategory({ title: 'Japanese Listening Practice #12', channel: 'Yuyu Podcast' }), 'conversation');
    assert.equal(detectVideoCategory({ title: 'JLPT N3 Complete Grammar Course', channel: 'Nihongo' }), 'education');
    assert.equal(detectVideoCategory({ title: 'Learn Japanese with a song & daily news', channel: 'Teacher', youtubeCategoryId: '27' }), 'education');
    assert.equal(detectVideoCategory({ title: '大山版ドラえもん　第1443話　カードテレビ電話', channel: 'ドラちゃん', youtubeCategoryId: '22' }), 'anime_drama');
    assert.equal(detectVideoCategory({ title: 'Doraemon The Short Movie 2001', channel: 'Huy Huy', youtubeCategoryId: '22' }), 'anime_drama');
    assert.equal(detectVideoCategory({ title: '[Vietsub + Kara] Muốn gặp anh', channel: 'Yeran', youtubeCategoryId: '22' }), 'music');
    assert.equal(detectVideoCategory({ title: 'a vlog to improve your vietnamese!', channel: 'Actually Understand', tags: ['listening practice'], youtubeCategoryId: '22' }), 'vlog');
});

test('candidate discovery lazily classifies general rows, searches tags cleanly, caches targetTier, and recovers without throwing on partial scans', options, async t => {
    const rows = [
        ...catalog(3999).map(row => ({ ...row, levels: '{"ja":"N1"}', category: 'education' })),
        {
            video_id: 'lazy_music_01',
            title: 'YOASOBI / THE FIRST TAKE',
            channel: 'THE FIRST TAKE',
            channel_avatar: 'av',
            duration_seconds: 240,
            levels: '{"overall":"N4"}',
            available_languages: '["ja"]',
            sub_languages: '["ja"]',
            category: 'general',
            updated_at: 20000
        }
    ];
    const db = database(t, rows);
    const music = await getRecommendedVideosFromCloudflare(db, null, 'ja', 12, 'elementary', false, 0, null, { category: 'music' });
    assert.deepEqual(music.map(v => v.videoId), ['lazy_music_01']);

    // Subsequent targetTier browse hits candidate cache with zero extra SQL queries.
    const callsAfterFirst = db.calls;
    await getRecommendedVideosFromCloudflare(db, null, 'ja', 12, 'elementary', false, 0, null, { category: 'music' });
    assert.equal(db.calls, callsAfterFirst);

    // Partial results found before exhausting maxScans return instead of failing with scan budget exceeded.
    const partial = await getRecommendedVideosFromCloudflare(db, null, 'ja', 12, 'elementary', false, 0, null);
    assert.deepEqual(partial.map(v => v.videoId), ['lazy_music_01']);

    // saveVideoCategory clears stale candidate cache on the same db handle.
    await saveVideoCategory(db, 'lazy_music_01', 'vlog');
    const refreshedMusic = await getRecommendedVideosFromCloudflare(db, null, 'ja', 12, 'elementary', false, 0, null, { category: 'music' });
    assert.deepEqual(refreshedMusic, []);

    // Search honors creator tags on D1 rows and still degrades cleanly if tags column is absent.
    const dbWithTaggedSql = database(t, [{
        video_id: 'tagged_01', title: 'Morning Routine', channel: 'Ch1', channel_avatar: 'av',
        duration_seconds: 300, levels: '{"ja":"N5"}', available_languages: '["ja"]', sub_languages: '["ja"]',
        category: 'vlog', updated_at: 100
    }]);
    const sqliteRaw = new DatabaseSync(':memory:');
    t.after(() => sqliteRaw.close());
    sqliteRaw.exec(`CREATE TABLE video_languages (video_id TEXT PRIMARY KEY, title TEXT, channel TEXT,
        channel_avatar TEXT, duration_seconds INTEGER, levels TEXT, available_languages TEXT,
        sub_languages TEXT, category TEXT, updated_at INTEGER, tags TEXT DEFAULT '[]')`);
    sqliteRaw.prepare(`INSERT INTO video_languages VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        'tagged_01', 'Morning Routine', 'Ch1', 'av', 300, '{"ja":"N5"}', '["ja"]', '["ja"]', 'vlog', 100, '["cooking","ramen"]'
    );
    const taggedDb = {
        prepare(sql) { return { bind(...args) { return { async all() { return { results: sqliteRaw.prepare(sql).all(...args), success: true }; } }; } }; }
    };
    const byTag = await getRecommendedVideosFromCloudflare(taggedDb, null, 'ja', 12, null, false, 0, 'ramen');
    assert.deepEqual(byTag.map(v => v.videoId), ['tagged_01']);

    // Minimal schema without a tags column still succeeds via fallback.
    const legacySqlite = new DatabaseSync(':memory:');
    t.after(() => legacySqlite.close());
    legacySqlite.exec(`CREATE TABLE video_languages (video_id TEXT PRIMARY KEY, title TEXT, channel TEXT,
        channel_avatar TEXT, duration_seconds INTEGER, levels TEXT, available_languages TEXT,
        sub_languages TEXT, category TEXT, updated_at INTEGER)`);
    legacySqlite.prepare('INSERT INTO video_languages VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        'legacy_01', 'Ramen Guide', 'Ch1', 'av', 300, '{"ja":"N5"}', '["ja"]', '["ja"]', 'vlog', 100
    );
    const legacyDb = {
        prepare(sql) { return { bind(...args) { return { async all() { return { results: legacySqlite.prepare(sql).all(...args), success: true }; } }; } }; }
    };
    const legacySearch = await getRecommendedVideosFromCloudflare(legacyDb, null, 'ja', 12, null, false, 0, 'Ramen');
    assert.deepEqual(legacySearch.map(v => v.videoId), ['legacy_01']);
    void dbWithTaggedSql;
});

test('language normalization, metadata level alignment, ranking guards, and POST param fallbacks hold', options, async t => {
    assert.deepEqual(detectLevelFromMetadata('Intermediate Story', 'Teacher', 'zh'), { lang: 'zh', level: 'HSK 3' });
    assert.deepEqual(detectLevelFromMetadata('Intermediate Story', 'KBS', 'ko'), { lang: 'ko', level: 'TOPIK 3' });
    assert.equal(normalizeRecommendationContext({ dominantTier: 'upper-intermediate' }).dominantTier, 'upper_intermediate');
    assert.equal(normalizeRecommendationContext({ dominantTier: 'TOPIK II' }).dominantTier, 'advanced');

    // Completed video never gets resume (+10) bonus, NFKC channel matches, and ungraded loses to verified intermediate.
    const ranked = rankVideos([
        { videoId: 'done_partial', channel: 'Other', title: 'News 1', tier: 'intermediate', duration: 300 },
        { videoId: 'verified_fit', channel: 'Other', title: 'Lesson 2', tier: 'intermediate', duration: 300 },
        { videoId: 'ungraded_item', channel: 'Other', title: 'Misc 3', duration: 300 },
        { videoId: 'nfkc_channel', channel: 'ＮＨＫ', title: 'News 4', tier: 'intermediate', duration: 300 }
    ], {
        context: {
            watched: ['done_partial'],
            inProgress: { done_partial: 40 },
            topChannels: ['nhk'],
            dominantTier: 'intermediate'
        }
    });
    assert.deepEqual(ranked.map(v => v.videoId), ['nfkc_channel', 'verified_fit', 'ungraded_item', 'done_partial']);
    const doneEntry = ranked.find(v => v.videoId === 'done_partial');
    assert.equal(doneEntry.isCompleted, true);
    assert.equal(doneEntry.resumeProgress, undefined);

    // POST accepts body.force, body.seed, en-US normalization, and falls back past whitespace body.q to URL ?query=.
    const db = database(t, [{
        video_id: 'en_01', title: 'English Documentary', channel: 'BBC', channel_avatar: 'av',
        duration_seconds: 300, levels: '{"en":"B2"}', available_languages: '["en-US"]', sub_languages: '["en-US"]',
        category: 'education', updated_at: 500
    }]);
    const res = await onRequestPost({
        request: new Request('https://example.test/api/recommended-videos?query=Documentary', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lang: 'en-US', tier: 'upper-intermediate', q: '   ', force: true, seed: 'custom-seed' })
        }),
        env: { VOCAB_DB: db }
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.language, 'en');
    assert.equal(json.tier, 'upper_intermediate');
    assert.equal(json.query, 'Documentary');
    assert.equal(json.source, 'cloudflare:refresh');
    assert.deepEqual(json.videos.map(v => v.videoId), ['en_01']);
});

test('related-videos strictly excludes current, excludeIds, and >=85% watched while demoting older inProgress', options, async t => {
    const rows = [
        { video_id: 'vid_cur', title: 'YOASOBI - 夜に駆ける', channel: 'YOASOBI', channel_avatar: 'av', duration_seconds: 250, levels: '{"ja":"N3"}', available_languages: '["ja"]', sub_languages: '["ja"]', category: 'music', updated_at: 9000 },
        { video_id: 'vid_prev_session', title: 'YOASOBI - アイドル', channel: 'YOASOBI', channel_avatar: 'av', duration_seconds: 240, levels: '{"ja":"N3"}', available_languages: '["ja"]', sub_languages: '["ja"]', category: 'music', updated_at: 8900 },
        { video_id: 'vid_completed', title: 'YOASOBI - 群青', channel: 'YOASOBI', channel_avatar: 'av', duration_seconds: 240, levels: '{"ja":"N3"}', available_languages: '["ja"]', sub_languages: '["ja"]', category: 'music', updated_at: 8800 },
        { video_id: 'vid_started_same', title: 'YOASOBI - 怪物', channel: 'YOASOBI', channel_avatar: 'av', duration_seconds: 240, levels: '{"ja":"N3"}', available_languages: '["ja"]', sub_languages: '["ja"]', category: 'music', updated_at: 8700 },
        { video_id: 'vid_fresh_same', title: 'YOASOBI - 祝福', channel: 'YOASOBI Official', channel_avatar: 'av', duration_seconds: 240, levels: '{"ja":"N3"}', available_languages: '["ja"]', sub_languages: '["ja"]', category: 'music', updated_at: 8600 },
        { video_id: 'vid_fresh_other', title: 'Japanese Podcast Ep 1', channel: 'Podcast Ch', channel_avatar: 'av', duration_seconds: 400, levels: '{"ja":"N3"}', available_languages: '["ja"]', sub_languages: '["ja"]', category: 'conversation', updated_at: 8500 }
    ];
    const db = database(t, rows);
    const req = (body) => onRelatedPost({
        request: new Request('https://example.test/api/related-videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }),
        env: { VOCAB_DB: db }
    });

    const res1 = await req({
        lang: 'ja',
        limit: 16,
        offset: 0,
        sessionSeed: 42,
        currentVideo: { videoId: 'vid_cur', title: 'YOASOBI - 夜に駆ける', channel: 'YOASOBI', category: 'music', tier: 'N3' },
        excludeIds: ['vid_prev_session'],
        context: {
            watched: ['vid_completed'],
            inProgress: { vid_started_same: 35 }
        }
    });
    assert.equal(res1.status, 200);
    const json1 = await res1.json();
    assert.equal(json1.source, 'cloudflare:related');
    // Current, session-excluded, and >=85% completed videos never appear; unseen same-artist ranks before started.
    assert.deepEqual(json1.videos.map(v => v.videoId), ['vid_fresh_same', 'vid_fresh_other', 'vid_started_same']);
    assert.equal(json1.videos.at(-1).resumeProgress, 35);

    // Warm candidate cache hit incurs zero extra D1 discovery calls.
    const callsAfterFirst = db.calls;
    const res2 = await req({
        lang: 'ja',
        currentVideo: { videoId: 'vid_cur', title: 'YOASOBI - 夜に駆ける', channel: 'YOASOBI', category: 'music', tier: 'N3' }
    });
    assert.equal(res2.status, 200);
    assert.equal(res2.headers.get('X-Candidate-Cache'), 'HIT');
    assert.equal(db.calls, callsAfterFirst);

    // Invalid currentVideo fails with 400 and missing DB fails with 503.
    const bad = await req({ currentVideo: 'bad' });
    assert.equal(bad.status, 400);
    const offline = await onRelatedPost({
        request: new Request('https://example.test/api/related-videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lang: 'ja', currentVideo: { videoId: 'vid_cur' } })
        }),
        env: {}
    });
    assert.equal(offline.status, 503);

    // rankRelatedVideos preserves difficultyGap >= 2 safety and CJK/tag/category similarity.
    const similarity = rankRelatedVideos([
        { videoId: 'hard_same', title: '日本語ポッドキャスト', channel: 'Suzuka', category: 'conversation', tier: 'advanced', duration: 300 },
        { videoId: 'fit_music', title: 'Hit Song MV', channel: 'Other', category: 'music', tier: 'elementary', duration: 300 },
        { videoId: 'fit_conv', title: '日本語リスニング', channel: 'Bite Size', category: 'conversation', tier: 'intermediate', tags: ['daily'], duration: 300 }
    ], {
        currentVideo: { videoId: 'seed', title: '日本語ポッドキャスト #1', channel: 'Suzuka', category: 'conversation', tier: 'N4', tags: ['daily'] },
        context: { dominantTier: 'elementary' }
    });
    assert.deepEqual(similarity.map(v => v.videoId), ['fit_conv', 'fit_music', 'hard_same']);
    void getRelatedVideosFromCloudflare;
});

test('inferSpokenLanguage recovers non-English lessons from YouTube Studio en default and balances CJK script checks', () => {
    // V6SrjHDisDs regression: defaultAudioLanguage='en' + verified zh track + HSK/Chinese cue -> zh
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'en',
        defaultLanguage: 'en',
        title: 'Slow Chinese Listening Practice for Beginners (HSK1-3)',
        channel: 'ShuoshuoChinese说说中文',
        subLanguages: ['zh'],
        aiLanguages: ['zh']
    }), 'zh');

    // jP0D3gcqe5Q regression: English walkthrough with 'Chinese' in title and translated ja sub -> still en
    assert.equal(inferSpokenLanguage({
        defaultAudioLanguage: 'en',
        defaultLanguage: 'en',
        title: 'The ENTIRE Chinese Hell Walkthrough in 10 Minutes',
        channel: 'Jade Rabbit Hole',
        subLanguages: ['ja']
    }), 'en');

    // Heavy Hanzi Chinese title with stray Japanese tag or decorative の stays zh; Kanji+的 Japanese stays ja
    assert.equal(inferSpokenLanguage({
        title: '我們一起去吃飯吧！超好吃的夜市美食推薦',
        tags: ['の'],
        availableLanguages: ['zh', 'ja']
    }), 'zh');
    assert.equal(inferSpokenLanguage({
        title: '圧倒的感謝',
        availableLanguages: ['ja']
    }), 'ja');
});

test('country eligibility applies before the candidate cap and partitions Home and related caches', options, async t => {
    const db = database(t, catalog(203));
    db.sqlite.prepare("UPDATE video_languages SET title = 'Doraemon episode' WHERE video_id = 'video_0000'").run();
    db.sqlite.prepare("UPDATE video_languages SET region_restriction = ? WHERE updated_at >= 9801")
        .run(JSON.stringify({ allowed: ['JP'] }));
    db.sqlite.prepare("UPDATE video_languages SET region_restriction = ? WHERE video_id = 'video_0200'")
        .run(JSON.stringify({ blocked: ['JP'] }));
    db.sqlite.prepare("UPDATE video_languages SET region_restriction = ? WHERE video_id = 'video_0202'")
        .run(JSON.stringify({ allowed: [] }));

    const env = { VOCAB_DB: db };
    const home = (country, params = '') => {
        const request = new Request(`https://example.test/api/recommended-videos?lang=ja&seed=1${params}`, {
            headers: { 'CF-IPCountry': country }
        });
        return onRequestGet({ request, env });
    };
    const related = async country => {
        const request = new Request('https://example.test/api/related-videos', {
            method: 'POST',
            headers: { 'CF-IPCountry': country },
            body: JSON.stringify({ lang: 'ja', currentVideo: { videoId: 'other-video' } })
        });
        return onRelatedPost({ request, env });
    };
    const ids = async response => (await response.json()).videos.map(video => video.videoId).sort();
    const japan = await home('JP');
    assert.equal(japan.headers.get('X-Candidate-Cache'), 'MISS');
    assert.ok((await ids(japan)).every(id => Number(id.slice(6)) < 200));

    const vietnam = await home('VN', '&limit=1');
    assert.equal(vietnam.headers.get('X-Candidate-Cache'), 'MISS');
    assert.equal((await vietnam.clone().json()).hasMore, true);
    const first = await ids(vietnam);
    const next = await home('VN', '&limit=1&offset=1');
    assert.equal(next.headers.get('X-Candidate-Cache'), 'HIT');
    assert.equal((await next.clone().json()).hasMore, false);
    assert.deepEqual([...first, ...await ids(next)].sort(), ['video_0200', 'video_0201']);

    assert.deepEqual(await ids(await related('VN')), ['video_0200', 'video_0201']);
    assert.deepEqual(await ids(await home('VN', '&q=Doraemon')), []);
    assert.deepEqual(await ids(await home('JP', '&q=Doraemon')), ['video_0000']);
    assert.deepEqual(await ids(await home('XX')), ['video_0201']);
});

test('rankVideos boosts newly created unfinished videos without overriding difficulty or search', () => {
    const now = Date.UTC(2026, 10, 27, 12, 0, 0);
    const day = 86400;
    const sec = Math.floor(now / 1000);
    const base = { duration: 300, tier: 'intermediate' };
    const candidates = [
        { ...base, videoId: 'old', title: 'Lesson', channel: 'Ch1', createdAt: sec - 30 * day, updatedAt: sec },
        { ...base, videoId: 'fortnight', title: 'Lesson', channel: 'Ch2', createdAt: sec - 10 * day },
        { ...base, videoId: 'week', title: 'Lesson', channel: 'Ch6', createdAt: sec - 5 * day },
        { ...base, videoId: 'fresh', title: 'Lesson', channel: 'Ch3', createdAt: sec - 2 * day },
        { ...base, videoId: 'fresh_movie', title: 'Movie', channel: 'Ch7', duration: 6600, createdAt: sec },
        { ...base, videoId: 'fresh_done', title: 'Lesson', channel: 'Ch4', createdAt: sec - day },
        { ...base, videoId: 'fresh_hard', title: 'Lesson', channel: 'Ch5', tier: 'advanced', createdAt: sec - day }
    ];
    const ranked = rankVideos(candidates, { now, context: { watched: ['fresh_done'], dominantTier: 'intermediate' } });
    assert.deepEqual(ranked.map(v => v.videoId), ['fresh', 'week', 'fresh_movie', 'fortnight', 'old', 'fresh_hard', 'fresh_done']);
    const scoreOf = id => ranked.find(v => v.videoId === id).recommendationScore;
    assert.equal(scoreOf('fresh') - scoreOf('old'), 18);
    assert.equal(scoreOf('week') - scoreOf('old'), 12);
    assert.equal(scoreOf('fortnight') - scoreOf('old'), 6);
    assert.ok(scoreOf('fresh_movie') > scoreOf('old'));

    const searchRanked = rankVideos(candidates, { now, query: 'Lesson' });
    assert.equal(
        searchRanked.find(v => v.videoId === 'fresh').recommendationScore,
        searchRanked.find(v => v.videoId === 'old').recommendationScore
    );
});

test('inferSpokenLanguage recovers non-English learner podcasts from stored en primaryLanguage', () => {
    assert.equal(inferSpokenLanguage({
        primaryLanguage: 'en',
        title: 'Japanese Podcast for beginners / Ep1 Self-introduction (Genki 1 level)',
        channel: 'Japanese with Shun',
        availableLanguages: ['ja']
    }), 'ja');
    assert.equal(inferSpokenLanguage({
        primaryLanguage: 'en',
        title: 'Learn Chinese Through Vlogs | Navigating China’s Food Streets',
        channel: 'Lala Chinese 啦啦的中文课',
        availableLanguages: ['zh']
    }), 'zh');
    assert.equal(inferSpokenLanguage({
        primaryLanguage: 'en',
        title: 'The ENTIRE Chinese Hell Walkthrough in 10 Minutes',
        channel: 'Jade Rabbit Hole',
        subLanguages: ['ja']
    }), 'en');
});

test('rankRelatedVideos hydrates currentVideo metadata, prioritizes next episode, and nudges fresh uploads', () => {
    const now = Date.UTC(2026, 10, 27, 12, 0, 0);
    const sec = Math.floor(now / 1000);
    const day = 86400;
    const pool = [
        { videoId: 'cur', title: '大山版ドラえもん 第1420話 テスト', channel: 'ドラちゃん', category: 'anime_drama', tier: 'elementary', tags: ['doraemon'], duration: 500 },
        { videoId: 'ep_prev', title: '大山版ドラえもん 第1419話 前回', channel: 'ドラちゃん', category: 'anime_drama', tier: 'elementary', duration: 500, createdAt: sec - 30 * day },
        { videoId: 'ep_next', title: '大山版ドラえもん 第1421話 次回', channel: 'ドラちゃん', category: 'anime_drama', tier: 'elementary', duration: 500, createdAt: sec - 30 * day },
        { videoId: 'ep_next2', title: '大山版ドラえもん 第1422話 次々回', channel: 'ドラちゃん', category: 'anime_drama', tier: 'elementary', duration: 500, createdAt: sec - 30 * day },
        { videoId: 'ep_far', title: '大山版ドラえもん 第1450話 遠い', channel: 'ドラちゃん', category: 'anime_drama', tier: 'elementary', duration: 500, createdAt: sec - 30 * day },
        { videoId: 'anime_fresh', title: '別のアニメ', channel: 'ChA', category: 'anime_drama', tier: 'elementary', duration: 500, createdAt: sec - day },
        { videoId: 'anime_old', title: '別のアニメ2', channel: 'ChB', category: 'anime_drama', tier: 'elementary', duration: 500, createdAt: sec - 30 * day },
        { videoId: 'music_vid', title: 'J-Pop Song', channel: 'ChC', category: 'music', tier: 'elementary', duration: 300, createdAt: sec - day }
    ];
    // Omit category/tags/title from currentVideo to verify candidate-pool hydration
    const ranked = rankRelatedVideos(pool, { currentVideo: { videoId: 'cur' }, now });
    assert.equal(ranked[0].videoId, 'ep_next');
    assert.ok(ranked.findIndex(v => v.videoId === 'ep_next2') < ranked.findIndex(v => v.videoId === 'ep_far'));
    assert.ok(ranked.findIndex(v => v.videoId === 'ep_far') < ranked.findIndex(v => v.videoId === 'ep_prev'));
    assert.ok(ranked.findIndex(v => v.videoId === 'anime_fresh') < ranked.findIndex(v => v.videoId === 'anime_old'));
    assert.equal(ranked.at(-1).videoId, 'music_vid');
});
