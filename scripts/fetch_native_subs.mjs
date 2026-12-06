#!/usr/bin/env node
/**
 * Voca Native YouTube Manual Caption Extractor (scripts/fetch_native_subs.mjs)
 * ----------------------------------------------------------------------------
 * Fetches clean MANUAL YouTube subtitles (never auto-generated ASR) via yt-dlp,
 * verifies YouTube embeddability (oEmbed HTTP 200), cleans HTML/stage noise and
 * overlapping cue boundaries, validates source-script fidelity, optionally extracts
 * 1:1 human target translations when timestamps match `matchesSubtitleSource`,
 * and writes canonical `server/transcripts_cache/{videoId}_{lang}.json`.
 *
 * Usage:
 *   node scripts/fetch_native_subs.mjs --video-id=<ID> --lang=<ja|en|zh|ko|vi> [--targets=vi,en]
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import https from 'https';
import { execFileSync } from 'child_process';
import { translationsMatchLanguage } from '../functions-src/utils/translation-cache.js';

const YTDLP_BIN = '/tmp/voca_whisper/bin/yt-dlp';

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

function defaultTargets(lang) {
    if (lang === 'en') return ['vi', 'ja'];
    if (lang === 'vi') return ['en', 'ja'];
    return ['vi', 'en'];
}

const LANG_PREFERENCES = {
    ja: ['ja', 'ja-JP', 'ja-orig'],
    en: ['en', 'en-US', 'en-GB', 'en-CA', 'en-AU', 'en-orig'],
    zh: ['zh-Hans', 'zh-CN', 'zh', 'zh-SG', 'zh-Hant', 'zh-TW', 'zh-HK'],
    ko: ['ko', 'ko-KR', 'ko-orig'],
    vi: ['vi', 'vi-VN', 'vi-orig']
};

function pickManualTrack(subtitlesMap, lang) {
    if (!subtitlesMap || typeof subtitlesMap !== 'object') return null;
    const keys = Object.keys(subtitlesMap);
    const prefs = LANG_PREFERENCES[lang] || [lang];
    for (const p of prefs) {
        const hit = keys.find(k => k.toLowerCase() === p.toLowerCase());
        if (hit) return hit;
    }
    // Fallback to any variant starting with `${lang}-` except auto-translated pairs
    const prefixHit = keys.find(k => k.toLowerCase().startsWith(`${lang}-`) && !/-orig$/i.test(k));
    return prefixHit || null;
}

function checkOEmbed(videoId) {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
    return new Promise((resolve) => {
        const req = https.get(url, { timeout: 10000, headers: { 'User-Agent': 'Voca-NativeSubs/1.0' } }, (res) => {
            let body = '';
            res.on('data', c => { body += c; });
            res.on('end', () => {
                if (res.statusCode === 200) {
                    try {
                        const d = JSON.parse(body);
                        resolve({ ok: true, status: 200, title: d.title, author: d.author_name, authorUrl: d.author_url });
                        return;
                    } catch {}
                }
                resolve({ ok: false, status: res.statusCode || 0 });
            });
        });
        req.on('error', () => resolve({ ok: false, status: 0 }));
        req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0 }); });
    });
}

function decodeHtmlEntities(str) {
    return str
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&nbsp;/gi, ' ')
        .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
        .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

const NOISE_ONLY_RE = /^(?:[\[\(]\s*(?:music|applause|laughter|cheering|sigh|groan|inaudible|silence|sound\s*effect[s]?|sfx|nhạc|vỗ tay|tiếng cười|âm nhạc|음악|박수|웃음|音楽|拍手|笑い|音乐|掌声)[^\]\)]*[\]\)]|[♪♫♩♬\s.,!?~\-–—_*]+)$/iu;

function cleanCueText(raw) {
    if (!raw) return '';
    let s = decodeHtmlEntities(String(raw));
    s = s.replace(/<[^>]+>/g, ' ');
    s = s.replace(/[\u200B\u200C\u200D\uFEFF]/g, '');
    s = s.replace(/[♪♫♩♬]/g, ' ');
    // Strip inline stage markers at ends or standalone lines like [Music] / (Applause)
    s = s.replace(/[\[\(]\s*(?:music|applause|laughter|cheering|inaudible|nhạc|vỗ tay|음악|音楽|音乐)\s*[\]\)]/gi, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    if (!s || NOISE_ONLY_RE.test(s)) return '';
    return s;
}

function parseJson3(filePath) {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const events = Array.isArray(data?.events) ? data.events : [];
    const rawCues = [];
    for (const ev of events) {
        if (!Array.isArray(ev?.segs) || !Number.isFinite(ev.tStartMs)) continue;
        const joined = ev.segs.map(s => s?.utf8 || '').join('');
        const text = cleanCueText(joined);
        if (!text) continue;
        const start = Math.max(0, Number((ev.tStartMs / 1000).toFixed(3)));
        const durSec = Number.isFinite(ev.dDurationMs) && ev.dDurationMs > 0
            ? ev.dDurationMs / 1000
            : 2.0;
        rawCues.push({
            start,
            duration: Math.max(0.15, Number(durSec.toFixed(3))),
            text
        });
    }
    rawCues.sort((a, b) => a.start - b.start);

    // Deduplicate identical consecutive lines and trim overlaps
    const deduped = [];
    for (const cur of rawCues) {
        const prev = deduped.at(-1);
        if (prev && prev.text === cur.text && Math.abs(cur.start - prev.start) < 0.25) {
            prev.duration = Math.max(prev.duration, Number((cur.start + cur.duration - prev.start).toFixed(3)));
            continue;
        }
        deduped.push({ ...cur });
    }
    for (let i = 0; i < deduped.length - 1; i++) {
        const cur = deduped[i];
        const nextStart = deduped[i + 1].start;
        if (cur.start + cur.duration > nextStart) {
            cur.duration = Number((nextStart - cur.start).toFixed(3));
        }
    }
    return deduped.filter(c => c.duration >= 0.12 && c.text.length > 0);
}

const SOURCE_SCRIPT_CHECK = {
    ja: segs => {
        const hits = segs.filter(s => /[\u3040-\u30FF]/.test(s.text)).length;
        return hits >= Math.max(3, segs.length * 0.25);
    },
    ko: segs => {
        const hits = segs.filter(s => /[\uAC00-\uD7AF]/.test(s.text)).length;
        return hits >= Math.max(4, segs.length * 0.45);
    },
    zh: segs => {
        const han = segs.filter(s => /\p{Script=Han}/u.test(s.text) && !/[\u3040-\u30FF]/.test(s.text)).length;
        return han >= Math.max(4, segs.length * 0.45);
    },
    vi: segs => {
        const viChars = segs.filter(s => /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(s.text)).length;
        return viChars >= Math.max(4, segs.length * 0.35);
    },
    en: segs => {
        const latin = segs.filter(s => /[A-Za-z]{2,}/.test(s.text) && !/[\u3040-\u30FF\uAC00-\uD7AF]/.test(s.text)).length;
        return latin >= Math.max(4, segs.length * 0.65);
    }
};

function canPairOneToOne(srcSegments, tgtSegments, tgtLang) {
    if (!tgtSegments || tgtSegments.length !== srcSegments.length) return false;
    for (let i = 0; i < srcSegments.length; i++) {
        const a = srcSegments[i];
        const b = tgtSegments[i];
        if (Math.abs(a.start - b.start) > 0.25 || Math.abs(a.duration - b.duration) > 0.5) {
            return false;
        }
        if (!b.text.trim()) return false;
    }
    return translationsMatchLanguage(tgtSegments.map(s => s.text), tgtLang);
}

/**
 * Merge over-fragmented creator/Whisper micro-chunks (e.g. 2-4 word scrolling pieces)
 * into readable clause/sentence cues so learners see natural sentences and MT translates cleanly.
 */
function mergeFragmentedCuesIfNeeded(segments, lang) {
    if (!segments.length) return segments;
    const isCjk = lang === 'ja' || lang === 'zh';
    const terminalRe = isCjk ? /[。？！!?]$/ : /[.?!。？！]$/;
    const lengths = segments.map(s => isCjk ? s.text.length : s.text.split(/\s+/).filter(Boolean).length).sort((a, b) => a - b);
    const medianLen = lengths[Math.floor(lengths.length / 2)] || 0;
    const pctTerminal = segments.filter(s => terminalRe.test(s.text)).length / segments.length;

    const looksFragmented = isCjk
        ? (medianLen <= 9 && pctTerminal < 0.35 && segments.length > 60)
        : (medianLen <= 4 && pctTerminal < 0.35 && segments.length > 60);
    if (!looksFragmented) return segments;

    const maxChars = isCjk ? 38 : 80;
    const maxDur = 6.0;
    const maxGap = 0.45;
    const joiner = isCjk ? '' : ' ';

    const merged = [];
    let cur = { ...segments[0] };
    for (let i = 1; i < segments.length; i++) {
        const nxt = segments[i];
        const curEnd = cur.start + cur.duration;
        const gap = nxt.start - curEnd;
        const combinedText = `${cur.text}${joiner}${nxt.text}`.replace(/\s+/g, ' ').trim();
        const combinedDur = Number((nxt.start + nxt.duration - cur.start).toFixed(3));
        const shouldStop = terminalRe.test(cur.text) || gap > maxGap || combinedText.length > maxChars || combinedDur > maxDur;
        if (!shouldStop) {
            cur.text = combinedText;
            cur.duration = combinedDur;
        } else {
            merged.push(cur);
            cur = { ...nxt };
        }
    }
    merged.push(cur);
    return merged;
}

async function main() {
    const args = parseArgs();
    const videoId = args['video-id'];
    const lang = (args.lang || '').toLowerCase();
    const targets = typeof args.targets === 'string'
        ? args.targets.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
        : defaultTargets(lang);
    const outDir = path.resolve(args['out-dir'] || 'server/transcripts_cache');

    if (!videoId || !lang) {
        console.error('Usage: node scripts/fetch_native_subs.mjs --video-id=<ID> --lang=<ja|en|zh|ko|vi> [--targets=vi,en]');
        process.exit(1);
    }

    const oembed = await checkOEmbed(videoId);
    if (!oembed.ok) {
        console.error(JSON.stringify({ ok: false, videoId, reason: `oembed_failed_${oembed.status}` }));
        process.exit(2);
    }

    const metaRaw = execFileSync(YTDLP_BIN, [
        '--skip-download', '--dump-json', '--no-warnings',
        `https://www.youtube.com/watch?v=${videoId}`
    ], { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] });
    const meta = JSON.parse(metaRaw.trim().split('\n')[0]);

    if (meta.is_live || meta.live_status === 'is_live' || meta.live_status === 'is_upcoming') {
        console.error(JSON.stringify({ ok: false, videoId, reason: 'live_or_upcoming' }));
        process.exit(2);
    }
    const dur = Math.round(meta.duration || 0);
    if (dur < 45 || dur > 2400) {
        console.error(JSON.stringify({ ok: false, videoId, reason: `duration_out_of_range_${dur}` }));
        process.exit(2);
    }

    const declaredAudio = typeof meta.language === 'string' ? meta.language.trim().toLowerCase().split(/[-_]/)[0] : '';
    const normDeclared = (declaredAudio === 'cmn' || declaredAudio === 'yue' || declaredAudio === 'zho') ? 'zh' : declaredAudio;
    const STRICT_LANGS = new Set(['ja', 'en', 'ko', 'zh', 'vi', 'es', 'fr', 'de', 'th', 'id', 'ru', 'pt', 'it', 'hi', 'ar']);
    if (!args['allow-audio-mismatch'] && normDeclared && STRICT_LANGS.has(normDeclared) && normDeclared !== lang) {
        console.error(JSON.stringify({ ok: false, videoId, reason: `spoken_lang_mismatch_${meta.language}` }));
        process.exit(2);
    }

    const srcKey = pickManualTrack(meta.subtitles, lang);
    if (!srcKey) {
        console.error(JSON.stringify({ ok: false, videoId, reason: `no_manual_${lang}_track`, manualKeys: Object.keys(meta.subtitles || {}) }));
        process.exit(3);
    }

    const wantedKeys = [srcKey];
    const targetKeyMap = {};
    for (const tgt of targets) {
        if (tgt === lang) continue;
        const k = pickManualTrack(meta.subtitles, tgt);
        if (k) {
            wantedKeys.push(k);
            targetKeyMap[tgt] = k;
        }
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `voca_sub_${videoId}_`));
    try {
        execFileSync(YTDLP_BIN, [
            '--skip-download',
            '--write-subs',
            '--sub-langs', wantedKeys.join(','),
            '--sub-format', 'json3',
            '-o', path.join(tmpDir, '%(id)s.%(ext)s'),
            `https://www.youtube.com/watch?v=${videoId}`
        ], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });

        const srcPath = path.join(tmpDir, `${videoId}.${srcKey}.json3`);
        if (!fs.existsSync(srcPath)) {
            console.error(JSON.stringify({ ok: false, videoId, reason: 'missing_downloaded_json3' }));
            process.exit(3);
        }

        const rawSegments = parseJson3(srcPath);
        const totalChars = rawSegments.reduce((n, s) => n + s.text.length, 0);
        if (rawSegments.length < 8 || totalChars < 80) {
            console.error(JSON.stringify({ ok: false, videoId, reason: `too_few_cues_${rawSegments.length}` }));
            process.exit(4);
        }
        const sortedDurs = rawSegments.map(s => s.duration).sort((a, b) => a - b);
        const medianDur = sortedDurs[Math.floor(sortedDurs.length / 2)] || 0;
        if (medianDur < 0.45 && rawSegments.length > dur * 0.8) {
            console.error(JSON.stringify({ ok: false, videoId, reason: `scrolling_karaoke_noise_median_${medianDur}` }));
            process.exit(4);
        }
        const scriptChecker = SOURCE_SCRIPT_CHECK[lang];
        if (scriptChecker && !scriptChecker(rawSegments)) {
            console.error(JSON.stringify({ ok: false, videoId, reason: `script_mismatch_${lang}` }));
            process.exit(4);
        }

        // First test 1:1 target alignment against original segments
        let segments = rawSegments;
        const humanTargets = [];
        const autoTargets = [];
        const matchedTargets = [];
        for (const tgt of targets) {
            if (tgt === lang) continue;
            const k = targetKeyMap[tgt];
            const tgtPath = k ? path.join(tmpDir, `${videoId}.${k}.json3`) : null;
            if (tgtPath && fs.existsSync(tgtPath)) {
                const tgtSegs = parseJson3(tgtPath);
                if (canPairOneToOne(rawSegments, tgtSegs, tgt)) {
                    matchedTargets.push({ tgt, tgtSegs, trackKey: k });
                    continue;
                }
            }
            autoTargets.push(tgt);
        }

        // Only merge fragmented micro-cues when NO 1:1 human target track depends on raw cue indices
        if (matchedTargets.length === 0) {
            segments = mergeFragmentedCuesIfNeeded(rawSegments, lang);
        }

        fs.mkdirSync(outDir, { recursive: true });
        const nativeOut = path.join(outDir, `${videoId}_${lang}.json`);
        fs.writeFileSync(nativeOut, JSON.stringify({
            videoId,
            language: lang,
            source: 'youtube_captions',
            trackKey: srcKey,
            timestamp: Date.now(),
            ytMeta: {
                title: meta.title || null,
                channel: meta.channel || meta.uploader || null,
                duration: dur,
                view_count: meta.view_count || 0,
                channel_url: meta.channel_url || null,
                uploader_url: meta.uploader_url || null,
                categories: Array.isArray(meta.categories) ? meta.categories : [],
                tags: Array.isArray(meta.tags) ? meta.tags.slice(0, 50) : []
            },
            segments
        }, null, 2), 'utf8');

        for (const m of matchedTargets) {
            const outFile = path.join(outDir, `${videoId}_${lang}_${m.tgt}_native.json`);
            fs.writeFileSync(outFile, JSON.stringify(
                m.tgtSegs.map((s, i) => ({
                    start: segments[i].start,
                    duration: segments[i].duration,
                    text: segments[i].text,
                    translation: s.text
                })),
                null,
                2
            ), 'utf8');
            humanTargets.push({ tgt: m.tgt, file: outFile, trackKey: m.trackKey });
        }

        console.log(JSON.stringify({
            ok: true,
            videoId,
            lang,
            srcKey,
            title: meta.title,
            channel: meta.channel || meta.uploader,
            duration: dur,
            cueCount: segments.length,
            nativeOut,
            humanTargets,
            autoTargets
        }));
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
}

main().catch(err => {
    console.error(JSON.stringify({ ok: false, error: err?.message || String(err) }));
    process.exit(1);
});
