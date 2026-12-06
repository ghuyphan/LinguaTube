#!/usr/bin/env node
/**
 * Voca Multi-Language Fast-Track Batch Onboarder (scripts/batch_native_onboard.mjs)
 * ---------------------------------------------------------------------------------
 * Expands YouTube playlists, channel URLs, or explicit video IDs from a spec JSON,
 * skips videos already dual-subbed in D1 (`sub_languages >= 2`), extracts clean
 * MANUAL captions via `fetch_native_subs.mjs`, reuses 1:1 human target CC where
 * available + `--auto-translate` for remaining target pairs, and publishes through
 * `verify_and_publish.js --native-only --publish`.
 *
 * Usage:
 *   node scripts/batch_native_onboard.mjs --spec=/tmp/batch_spec.json [--concurrency=3] [--refresh-d1]
 */

import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const YTDLP_BIN = '/tmp/voca_whisper/bin/yt-dlp';
const D1_DB = 'linguatube-vocab';

function parseArgs() {
    const args = {};
    for (const a of process.argv.slice(2)) {
        if (!a.startsWith('--')) continue;
        const eq = a.indexOf('=');
        if (eq !== -1) args[a.slice(2, eq)] = a.slice(eq + 1);
        else args[a.slice(2)] = true;
    }
    return args;
}

function extractWranglerJson(raw) {
    const start = raw.indexOf('[');
    const end = raw.lastIndexOf(']');
    if (start === -1 || end === -1) return null;
    return JSON.parse(raw.slice(start, end + 1));
}

async function fetchD1State() {
    const { stdout } = await execFileAsync('npx', [
        '-y', 'wrangler@4.166.0', 'd1', 'execute', D1_DB, '--remote',
        '--command', 'SELECT video_id, primary_language, category, sub_languages FROM video_languages;',
        '--json'
    ], { maxBuffer: 50 * 1024 * 1024 });
    const parsed = extractWranglerJson(stdout);
    const rows = parsed?.[0]?.results || [];
    const byId = new Map();
    const counts = {};
    for (const r of rows) {
        let subs = [];
        try { subs = JSON.parse(r.sub_languages || '[]'); } catch { subs = []; }
        byId.set(r.video_id, {
            lang: r.primary_language,
            category: r.category || 'general',
            subCount: Array.isArray(subs) ? subs.length : 0
        });
        if (r.primary_language && Array.isArray(subs) && subs.length >= 2) {
            counts[r.primary_language] = (counts[r.primary_language] || 0) + 1;
        }
    }
    return { byId, counts };
}

async function expandSource(src) {
    if (Array.isArray(src.ids) && src.ids.length > 0) {
        return src.ids.map(id => ({ id, title: '' }));
    }
    if (!src.url) return [];
    const scanLimit = Math.max((src.limit || 15) * 4, 40);
    const { stdout } = await execFileAsync(YTDLP_BIN, [
        '--flat-playlist',
        '--dump-single-json',
        '--playlist-end', String(scanLimit),
        '--no-warnings',
        src.url
    ], { maxBuffer: 50 * 1024 * 1024 });
    const data = JSON.parse(stdout);
    const entries = Array.isArray(data?.entries) ? data.entries : (data?.id ? [data] : []);
    return entries
        .filter(e => e?.id && /^[a-zA-Z0-9_-]{11}$/.test(e.id))
        .filter(e => !e.duration || (e.duration >= 50 && e.duration <= 3600))
        .map(e => ({ id: e.id, title: e.title || '' }));
}

async function processOneVideo({ id, lang, category, titleHint, allowAudioMismatch, skipAutoTranslate }) {
    // 1. Fetch manual subtitles
    const fetchArgs = [
        'scripts/fetch_native_subs.mjs',
        `--video-id=${id}`,
        `--lang=${lang}`,
        ...(allowAudioMismatch ? ['--allow-audio-mismatch'] : [])
    ];
    let fetchInfo;
    try {
        const { stdout } = await execFileAsync('node', fetchArgs, { maxBuffer: 20 * 1024 * 1024 });
        const jsonLine = stdout.trim().split('\n').filter(l => l.startsWith('{')).pop();
        fetchInfo = JSON.parse(jsonLine);
    } catch (err) {
        const msg = (err.stderr || err.stdout || err.message || '').trim().split('\n').pop();
        return { ok: false, id, lang, stage: 'fetch', reason: msg };
    }

    // 2. Verify & publish native-only (+ human CC when 1:1, and optional --auto-translate)
    const pubArgs = [
        'scripts/verify_and_publish.js',
        `--video-id=${id}`,
        `--lang=${lang}`,
        '--native-only',
        ...(skipAutoTranslate ? [] : ['--auto-translate']),
        ...(category ? [`--category=${category}`] : []),
        '--publish'
    ];
    for (const ht of fetchInfo.humanTargets || []) {
        pubArgs.push(`--trans=${ht.tgt}:${ht.file}`);
    }

    try {
        await execFileAsync('node', pubArgs, { maxBuffer: 30 * 1024 * 1024 });
        // Clean intermediate _native.json temp files
        for (const ht of fetchInfo.humanTargets || []) {
            try { fs.unlinkSync(ht.file); } catch {}
        }
        return {
            ok: true,
            id,
            lang,
            category,
            cues: fetchInfo.cueCount,
            title: fetchInfo.title || titleHint,
            humanTargets: (fetchInfo.humanTargets || []).map(h => h.tgt)
        };
    } catch (err) {
        for (const ht of fetchInfo.humanTargets || []) {
            try { fs.unlinkSync(ht.file); } catch {}
        }
        const msg = (err.stderr || err.stdout || err.message || '').trim().split('\n').slice(-3).join(' | ');
        return { ok: false, id, lang, stage: 'publish', reason: msg };
    }
}

async function runPool(items, concurrency, fn) {
    const results = [];
    let idx = 0;
    const worker = async () => {
        while (idx < items.length) {
            const cur = items[idx++];
            results.push(await fn(cur));
        }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
    return results;
}

async function main() {
    const args = parseArgs();
    if (!args.spec || !fs.existsSync(args.spec)) {
        console.error('Usage: node scripts/batch_native_onboard.mjs --spec=<path.json> [--concurrency=3]');
        process.exit(1);
    }
    const spec = JSON.parse(fs.readFileSync(args.spec, 'utf8'));
    const concurrency = Math.max(1, Math.min(5, Number(args.concurrency || 3)));
    const skipAutoTranslate = Boolean(args['skip-auto-translate']);
    const { byId, counts } = await fetchD1State();
    console.log('[Batch] Current D1 dual-sub counts:', JSON.stringify(counts), skipAutoTranslate ? '(skip-auto-translate ON)' : '');

    const queue = [];
    const seen = new Set();
    const sourceTargets = new Map();
    const sourceSuccesses = new Map();
    for (let si = 0; si < spec.length; si++) {
        const src = spec[si];
        const sourceId = `src_${si}`;
        const lang = src.lang;
        const category = src.category;
        const limit = Number(src.limit || 20);
        const queueCap = Array.isArray(src.ids) ? src.ids.length : Math.max(limit * 2, limit + 6);
        const allowExistingSingleSub = Boolean(src.upgradeExisting);
        let candidates = [];
        try {
            candidates = await expandSource(src);
        } catch (err) {
            console.warn(`[Batch] Failed expanding ${src.label || src.url}: ${err.message}`);
            continue;
        }
        sourceTargets.set(sourceId, limit);
        sourceSuccesses.set(sourceId, 0);
        let picked = 0;
        for (const c of candidates) {
            if (picked >= queueCap) break;
            if (seen.has(c.id)) continue;
            const existing = byId.get(c.id);
            const minExistingSubs = skipAutoTranslate ? 1 : 2;
            if (existing && existing.subCount >= minExistingSubs && !src.force) continue;
            if (existing && existing.subCount < minExistingSubs && !allowExistingSingleSub && src.skipAllExisting) continue;
            seen.add(c.id);
            queue.push({ id: c.id, lang, category, titleHint: c.title, allowAudioMismatch: Boolean(src.allowAudioMismatch), skipAutoTranslate, sourceId, sourceLabel: src.label || src.url || 'ids' });
            picked++;
        }
        console.log(`[Batch] Source '${src.label || category}' (${lang}/${category}): queued ${picked}/${candidates.length} candidates (target=${limit})`);
    }

    if (queue.length === 0) {
        console.log('[Batch] Nothing to process.');
        return;
    }

    console.log(`[Batch] Processing ${queue.length} candidates with concurrency=${concurrency}...`);
    let done = 0;
    let passed = 0;
    const summary = { succeeded: [], failed: [] };

    await runPool(queue, concurrency, async (item) => {
        if ((sourceSuccesses.get(item.sourceId) || 0) >= (sourceTargets.get(item.sourceId) || Infinity)) {
            done++;
            return;
        }
        const res = await processOneVideo(item);
        done++;
        if (res.ok) {
            passed++;
            sourceSuccesses.set(item.sourceId, (sourceSuccesses.get(item.sourceId) || 0) + 1);
            summary.succeeded.push(res);
            console.log(`[${done}/${queue.length}] ✅ ${res.id} (${res.lang}/${res.category}, ${res.cues} cues, humanCC=[${res.humanTargets.join(',')}]) — ${res.title}`);
        } else {
            summary.failed.push(res);
            console.log(`[${done}/${queue.length}] ❌ ${res.id} (${res.lang}/${item.category}) [${res.stage}]: ${res.reason.slice(0, 180)}`);
        }
    });

    console.log(`\n=== BATCH COMPLETE: ${passed}/${queue.length} succeeded, ${summary.failed.length} failed ===`);
    if (args['report-out']) {
        fs.writeFileSync(args['report-out'], JSON.stringify(summary, null, 2), 'utf8');
    }
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
