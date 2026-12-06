#!/usr/bin/env node
/**
 * Voca Unified Subtitle Verifier & Publisher (scripts/verify_and_publish.js)
 * --------------------------------------------------------------------------
 * Single canonical verification & publishing gate for Voca subtitles and dual translations.
 *
 * Enforces ALL backend & Flutter contracts before touching Cloudflare R2 / D1:
 *  1. Morphological token enrichment (Kuromoji / Intl.Segmenter) if any segment lacks tokens.
 *  2. Exact Flutter `subtitleWordRanges` simulation (0 dropped cues, 0 collapsed words <0.10s, 0 cue collisions).
 *  3. Exact Flutter `matchesSubtitleSource` verification (±0.25s start, ±0.5s duration) against translations.
 *  4. Anti-poisoning translation validation (script match, no source-text copying, numeric quality=100, fresh timestamp).
 *  5. Canonical R2 key enforcement:
 *       - Native track:  transcripts/{videoId}/{lang}.json       (source="human_aligned", NO wordTimings)
 *       - AI track:      transcripts/{videoId}/{lang}.ai.json    (source="ai", WITH wordTimings)
 *       - Translations:  translations/{videoId}/{lang}-{tgt}.json (HYPHENATED, never underscores!)
 *  6. Non-destructive D1 sync: merges into `video_languages.ai_languages` & `sub_languages`,
 *     updates `translation_meta`, and optionally re-grades difficulty (`--grade`).
 *
 * Usage:
 *   node scripts/verify_and_publish.js \
 *     --video-id=Opp9nqiN5m0 --lang=ja \
 *     --ai=server/transcripts_cache/Opp9nqiN5m0_ja.ai.json \
 *     --trans=en:server/transcripts_cache/Opp9nqiN5m0_ja_en.json \
 *     --trans=vi:server/transcripts_cache/Opp9nqiN5m0_ja_vi.json \
 *     --sync-native --publish
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import https from 'https';
import { execFileSync } from 'child_process';
import { encodeR2PayloadV2 } from '../functions-src/data/transcript-r2.js';
import { enrichSegmentsWithTokens } from '../functions-src/utils/tokenizer.js';
import { translationsMatchLanguage } from '../functions-src/utils/translation-cache.js';
import { scoreVideoTranscript } from '../functions-src/utils/video-grader.js';
import { translateText, encodeTaggedTexts, decodeTaggedTranslations } from '../functions-src/providers/lingva.js';
import { detectVideoCategory, VALID_CATEGORIES } from '../functions-src/services/category.service.js';
import { labelToTier } from '../functions-src/data/video-info-db.js';

function defaultTargetLanguages(sourceLang) {
    if (sourceLang === 'en') return ['vi', 'ja'];
    if (sourceLang === 'vi') return ['en', 'ja'];
    return ['vi', 'en'];
}

const CACHED_WRANGLER_JS = '/Users/huyphan/.npm/_npx/32026684e21afda6/node_modules/wrangler/bin/wrangler.js';
const WRANGLER_BIN = fs.existsSync(CACHED_WRANGLER_JS) ? process.execPath : 'npx';
const WRANGLER_BASE_ARGS = fs.existsSync(CACHED_WRANGLER_JS) ? [CACHED_WRANGLER_JS] : ['-y', 'wrangler@4.166.0'];
const R2_BUCKET = 'linguatube-transcripts';
const D1_DB = 'linguatube-vocab';
const MIN_WORD_FLOOR_VERIFY = 0.099; // allows 0.100s after 3-decimal rounding

function parseArgs() {
    const args = { trans: [] };
    const argv = process.argv.slice(2);
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (!a.startsWith('--')) continue;
        const eq = a.indexOf('=');
        let key, val;
        if (eq !== -1) {
            key = a.slice(2, eq);
            val = a.slice(eq + 1);
        } else {
            key = a.slice(2);
            if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
                val = argv[++i];
            } else {
                val = true;
            }
        }
        if (key === 'trans') {
            args.trans.push(val);
        } else {
            args[key] = val;
        }
    }
    return args;
}

/** Exact port of Flutter `_normalizeAlign` in voca_flutter/lib/state/player_state.dart */
function normalizeAlign(input) {
    let out = '';
    for (const ch of input || '') {
        let cp = ch.codePointAt(0);
        if (cp >= 0xFF01 && cp <= 0xFF5E) cp -= 0xFEE0;
        if (cp <= 0x7F) {
            if (cp >= 0x41 && cp <= 0x5A) cp += 0x20;
            if ((cp >= 0x30 && cp <= 0x39) || (cp >= 0x61 && cp <= 0x7A)) {
                out += String.fromCodePoint(cp);
            }
            continue;
        }
        if (!/[\s\p{P}\p{S}]/u.test(ch)) {
            out += ch.toLowerCase();
        }
    }
    return out;
}

const LEAKED_MARKUP_RE = /<\/?t(?:\s+[^>]*)?>|&lt;\/?t(?:\s+[^&]*)?&gt;/i;
const PLACEHOLDER_RE = /(?:__?(?:TODO|TRANSLATE|UNTRANSLATED|PLACEHOLDER)__?|\[(?:Music|Applause|Laughter|inaudible)\]|\bundefined\b|\[object Object\])/i;

function toStringList(value) {
    if (Array.isArray(value)) return value.map(v => String(v || '').trim()).filter(Boolean);
    if (typeof value === 'string' && value.trim()) return [value.trim()];
    return [];
}

/**
 * Loads an optional proper-noun / terminology glossary JSON file into normalized entries.
 * Supports `{ "sourceTerm": { "vi": "...", "en": "...", "forbidden": [...] } }` or `{ "terms": [...] }`.
 */
function loadGlossary(glossaryPath) {
    if (!glossaryPath) return [];
    if (!fs.existsSync(glossaryPath)) {
        throw new Error(`Glossary file not found: ${glossaryPath}`);
    }
    const raw = JSON.parse(fs.readFileSync(glossaryPath, 'utf8'));
    const entries = [];
    if (Array.isArray(raw?.terms || raw)) {
        for (const item of raw?.terms || raw) {
            const source = String(item?.source || '').trim();
            if (!source) continue;
            entries.push({ source, item });
        }
    } else if (raw && typeof raw === 'object') {
        for (const [source, item] of Object.entries(raw)) {
            if (!source.trim() || ['_meta', 'context_notes', 'series'].includes(source) || !item || typeof item !== 'object') continue;
            entries.push({ source: source.trim(), item });
        }
    }
    return entries.map(({ source, item }) => {
        const expected = {};
        for (const [key, val] of Object.entries(item)) {
            if (['source', 'forbidden', 'aliases', 'ja_aliases'].includes(key)) continue;
            const list = toStringList(val);
            if (list.length > 0) expected[key.toLowerCase()] = list;
        }
        return { source, expected, forbidden: toStringList(item.forbidden) };
    });
}

const CJK_SCRIPT_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const PURE_KATAKANA_RE = /^[\p{Script=Katakana}ー]+$/u;

function termMatches(haystack, needle) {
    if (!haystack || !needle) return false;
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (PURE_KATAKANA_RE.test(needle)) {
        return new RegExp(`(?<![\\p{Script=Katakana}ー])${escaped}(?![\\p{Script=Katakana}ー])`, 'u').test(haystack);
    }
    if (CJK_SCRIPT_RE.test(needle)) {
        return haystack.toLowerCase().includes(needle.toLowerCase());
    }
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'ui').test(haystack);
}

/**
 * Verifies proper-noun spelling consistency and catches forbidden mistranslations across cues.
 * Uses a ±1 adjacent-cue window for expected names so clause splits across cues do not false-fail.
 */
function auditGlossary(sourceSegments, tgtLang, builtSegments, glossaryEntries) {
    if (!glossaryEntries?.length) return [];
    const issues = [];
    for (let i = 0; i < sourceSegments.length; i++) {
        const srcText = sourceSegments[i]?.text || '';
        const curTr = builtSegments[i]?.translation || '';
        const windowTr = [
            builtSegments[i - 1]?.translation,
            curTr,
            builtSegments[i + 1]?.translation
        ].filter(Boolean).join(' ');

        for (const term of glossaryEntries) {
            if (!termMatches(srcText, term.source)) continue;
            for (const bad of term.forbidden) {
                if (termMatches(curTr, bad)) {
                    issues.push(`Glossary (${tgtLang}) Cue ${i + 1} has forbidden term '${bad}' for '${term.source}'`);
                }
            }
            const allowed = term.expected[tgtLang];
            if (allowed?.length && !allowed.some(exp => termMatches(windowTr, exp))) {
                issues.push(`Glossary (${tgtLang}) Cue ${i + 1} missing expected '${allowed.join('/')}' for '${term.source}'`);
            }
        }
    }
    return issues;
}

/** Exact port of Flutter `matchesSubtitleSource` in voca_flutter/lib/utils/subtitle_track_identity.dart */
function normSourceText(text) {
    return (text || '').trim().replace(/\s+/g, ' ');
}

function matchesSubtitleSource(source, cached) {
    return (
        normSourceText(source.text) === normSourceText(cached.text) &&
        Math.abs(source.start - cached.start) <= 0.25 &&
        Math.abs(source.duration - cached.duration) <= 0.5
    );
}

/** Exact port of Flutter `subtitleWordRanges` in voca_flutter/lib/state/player_state.dart */
function verifyFlutterWordRanges(segments, topLevelWords) {
    const words = topLevelWords || [];
    const dropped = [];
    for (let ci = 0; ci < segments.length; ci++) {
        const cue = segments[ci];
        const normCue = normalizeAlign(cue.text);
        if (!normCue) continue;
        const margin = 0.5;
        const winStart = cue.start - margin;
        const winEnd = cue.start + cue.duration + margin;
        const winWords = words.filter(w => w.start >= winStart && w.start < winEnd);

        let matched = false;
        for (let s = 0; s < winWords.length; s++) {
            let off = 0;
            for (let i = s; i < winWords.length; i++) {
                if (off === normCue.length) break;
                const sp = normalizeAlign(winWords[i].text);
                if (!sp) continue;
                if (!normCue.startsWith(sp, off)) break;
                off += sp.length;
            }
            if (off === normCue.length) {
                matched = true;
                break;
            }
        }
        if (!matched) {
            dropped.push({ cueIndex: ci + 1, text: cue.text, start: cue.start, duration: cue.duration });
        }
    }
    return dropped;
}

function extractWranglerJson(raw) {
    const start = raw.indexOf('[');
    const end = raw.lastIndexOf(']');
    if (start === -1 || end === -1) return null;
    return JSON.parse(raw.slice(start, end + 1));
}

function runD1Query(sql) {
    const out = execFileSync(WRANGLER_BIN, [...WRANGLER_BASE_ARGS, 'd1', 'execute', D1_DB, '--remote', '--command', sql, '--json'], {
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe']
    });
    return extractWranglerJson(out);
}

function runD1(sql) {
    const tmpFile = path.join(os.tmpdir(), `voca_d1_${process.pid}_${Date.now()}.sql`);
    fs.writeFileSync(tmpFile, sql, 'utf8');
    try {
        const out = execFileSync(WRANGLER_BIN, [...WRANGLER_BASE_ARGS, 'd1', 'execute', D1_DB, '--remote', `--file=${tmpFile}`, '--json'], {
            encoding: 'utf8',
            stdio: ['pipe', 'pipe', 'pipe']
        });
        return extractWranglerJson(out);
    } finally {
        try { fs.unlinkSync(tmpFile); } catch {}
    }
}

function r2Put(key, localFile, { gzip = false, compact = false } = {}) {
    if (!gzip && !compact) {
        execFileSync(WRANGLER_BIN, [...WRANGLER_BASE_ARGS, 'r2', 'object', 'put', `${R2_BUCKET}/${key}`, `--file=${localFile}`, '--content-type=application/json', '--remote'], {
            stdio: 'inherit'
        });
        return;
    }
    const rawBuf = compact
        ? Buffer.from(JSON.stringify(encodeR2PayloadV2(JSON.parse(fs.readFileSync(localFile, 'utf8')))), 'utf8')
        : fs.readFileSync(localFile);
    const outBuf = gzip ? zlib.gzipSync(rawBuf) : rawBuf;
    const tmpFile = path.join(os.tmpdir(), `voca_r2_${process.pid}_${Date.now()}_${path.basename(localFile)}${gzip ? '.gz' : ''}`);
    fs.writeFileSync(tmpFile, outBuf);
    try {
        const putArgs = [...WRANGLER_BASE_ARGS, 'r2', 'object', 'put', `${R2_BUCKET}/${key}`, `--file=${tmpFile}`, '--content-type=application/json'];
        if (gzip) putArgs.push('--content-encoding=gzip');
        putArgs.push('--remote');
        execFileSync(WRANGLER_BIN, putArgs, { stdio: 'inherit' });
    } finally {
        try { fs.unlinkSync(tmpFile); } catch {}
    }
}

function checkYouTubeOEmbed(videoId) {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
    return new Promise((resolve) => {
        const req = https.get(url, { timeout: 10000, headers: { 'User-Agent': 'Voca-VerifyPublish/1.0' } }, (res) => {
            let body = '';
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => {
                if (res.statusCode === 200) {
                    try {
                        const data = JSON.parse(body);
                        resolve({ ok: true, status: 200, title: data.title, author: data.author_name, authorUrl: data.author_url });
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

function fetchYtDlpMetadata(videoId) {
    const attempts = [
        ['--extractor-args', 'youtube:player_client=android', `https://www.youtube.com/watch?v=${videoId}`, '--dump-json', '--skip-download'],
        [`https://www.youtube.com/watch?v=${videoId}`, '--dump-json', '--skip-download']
    ];
    let lastErr;
    for (const cliArgs of attempts) {
        try {
            const metaRaw = execFileSync('/tmp/voca_whisper/bin/yt-dlp', cliArgs, {
                encoding: 'utf8',
                maxBuffer: 50 * 1024 * 1024,
                stdio: ['pipe', 'pipe', 'ignore']
            });
            return JSON.parse(metaRaw.trim().split('\n')[0]);
        } catch (e) {
            lastErr = e;
        }
    }
    throw lastErr;
}

const CLI_MOZHI_GOOGLE = [
    'https://mozhi.adminforge.de',
    'https://mozhi.catsarch.com'
];
const CLI_MOZHI_DDG = [
    'https://mozhi.adminforge.de',
    'https://mozhi.ducks.party',
    'https://mozhi.catsarch.com'
];
const cliCooldowns = new Map();

async function fetchMozhi(host, engine, sl, tl, text) {
    const key = `${host}:${engine}`;
    if ((cliCooldowns.get(key) || 0) > Date.now()) throw new Error('cooling_down');
    const body = new URLSearchParams({ engine, from: sl, to: tl, text });
    let res;
    try {
        res = await fetch(`${host}/api/translate`, {
            method: 'POST',
            headers: {
                'User-Agent': 'Mozilla/5.0',
                'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
                Accept: 'application/json'
            },
            body,
            signal: AbortSignal.timeout(6000)
        });
    } catch (err) {
        cliCooldowns.set(key, Date.now() + 15000);
        throw err;
    }
    if (!res.ok) {
        if (res.status === 429 || res.status >= 500) cliCooldowns.set(key, Date.now() + 20000);
        throw new Error(`Mozhi HTTP ${res.status}`);
    }
    const data = await res.json();
    const out = typeof data?.['translated-text'] === 'string' ? data['translated-text'].trim() : '';
    if (!out) {
        cliCooldowns.set(key, Date.now() + 15000);
        throw new Error('Empty Mozhi response');
    }
    return out;
}

async function fetchGtxDirect(q, sl, tl, client = 'gtx') {
    const key = `gtx:${client}`;
    if ((cliCooldowns.get(key) || 0) > Date.now()) throw new Error('cooling_down');
    const body = new URLSearchParams({ client, sl, tl, dt: 't', q });
    const res = await fetch('https://translate.googleapis.com/translate_a/single', {
        method: 'POST',
        headers: { 'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', Accept: 'application/json' },
        body,
        signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) {
        if (res.status === 429 || res.status === 403) cliCooldowns.set(key, Date.now() + 300000);
        const err = new Error(`GTX HTTP ${res.status}`);
        err.status = res.status;
        throw err;
    }
    const data = await res.json();
    return Array.isArray(data?.[0]) ? data[0].map(item => item?.[0] || '').join('') : '';
}

async function autoTranslateBatchCli(texts, source, target) {
    if (!texts?.length) return [];
    if (source === target) return [...texts];
    const results = texts.map(t => (t?.trim() ? null : t));
    const chunks = [];
    let chunk = [];
    let size = 0;
    texts.forEach((t, idx) => {
        if (!t?.trim()) return;
        const len = t.trim().length + 22;
        if ((size + len > 1500 || chunk.length >= 20) && chunk.length > 0) {
            chunks.push(chunk);
            chunk = [];
            size = 0;
        }
        chunk.push({ text: t.trim(), idx });
        size += len;
    });
    if (chunk.length) chunks.push(chunk);

    let hostIdx = 0;
    for (let ci = 0; ci < chunks.length; ci++) {
        const items = chunks[ci];
        const tagged = encodeTaggedTexts(items.map(i => i.text));
        let translatedTagged = null;

        // 1. Direct GTX (skip immediately if cooling down)
        for (const client of ['gtx', 'dict-chrome-ex']) {
            try {
                translatedTagged = await fetchGtxDirect(tagged, source, target, client);
                if (translatedTagged) break;
            } catch {}
        }

        // 2. Mozhi Google hosts (preserves <t id="...">)
        if (!translatedTagged) {
            for (let m = 0; m < CLI_MOZHI_GOOGLE.length; m++) {
                const host = CLI_MOZHI_GOOGLE[(hostIdx + m) % CLI_MOZHI_GOOGLE.length];
                try {
                    translatedTagged = await fetchMozhi(host, 'google', source, target, tagged);
                    if (translatedTagged) {
                        hostIdx++;
                        break;
                    }
                } catch {}
            }
        }

        if (translatedTagged) {
            const decoded = decodeTaggedTranslations(translatedTagged, items.length);
            const lines = translatedTagged.split(/\n+/).map(l => l.trim()).filter(Boolean);
            items.forEach((item, localIdx) => {
                const lineFallback = (decoded.size === 0 && lines.length === items.length && lines[localIdx] && !/<[\s]*\/?t\b/i.test(lines[localIdx]))
                    ? lines[localIdx]
                    : null;
                results[item.idx] = decoded.get(localIdx) || lineFallback || null;
            });
        }

        // 3. Mozhi DuckDuckGo numbered-batch fallback (immune to newline merging!)
        const missingItems = items.filter(it => !results[it.idx]);
        if (missingItems.length > 1) {
            const numberedJoined = missingItems.map((it, idx) => `(${idx}) ${it.text.replace(/\s+/g, ' ').trim()}`).join('\n');
            for (let m = 0; m < CLI_MOZHI_DDG.length; m++) {
                const host = CLI_MOZHI_DDG[(hostIdx + m) % CLI_MOZHI_DDG.length];
                try {
                    const ddgOut = await fetchMozhi(host, 'duckduckgo', source, target, numberedJoined);
                    const decMap = new Map();
                    const re = /(?:^|\s)[\(（](\d+)[\)）]\s*([\s\S]*?)(?=(?:\s[\(（]\d+[\)）]\s)|$)/g;
                    let match;
                    while ((match = re.exec(ddgOut)) !== null) {
                        const localIdx = parseInt(match[1], 10);
                        const val = match[2].trim();
                        if (localIdx >= 0 && localIdx < missingItems.length && val) {
                            decMap.set(localIdx, val);
                        }
                    }
                    if (decMap.size > 0) {
                        for (const [localIdx, val] of decMap.entries()) {
                            results[missingItems[localIdx].idx] = val;
                        }
                        hostIdx++;
                        if (decMap.size === missingItems.length) break;
                    }
                } catch {}
            }
        }

        // 4. Individual single-line recovery (max 3 concurrent, 2 rounds)
        for (let round = 0; round < 2; round++) {
            const stillMissing = items.filter(it => !results[it.idx]);
            if (stillMissing.length === 0) break;
            let cursor = 0;
            await Promise.all(Array.from({ length: Math.min(3, stillMissing.length) }, async (_, w) => {
                while (cursor < stillMissing.length) {
                    const it = stillMissing[cursor++];
                    for (let m = 0; m < CLI_MOZHI_DDG.length; m++) {
                        const host = CLI_MOZHI_DDG[(hostIdx + w + m) % CLI_MOZHI_DDG.length];
                        try {
                            const out = await fetchMozhi(host, 'duckduckgo', source, target, it.text);
                            if (out) { results[it.idx] = out; break; }
                        } catch {}
                    }
                    if (!results[it.idx]) {
                        try {
                            const fb = await translateText(it.text, source, target, { deadline: Date.now() + 8000 });
                            if (fb?.trim()) results[it.idx] = fb.trim();
                        } catch {}
                    }
                }
            }));
            if (items.some(it => !results[it.idx])) {
                await new Promise(r => setTimeout(r, 1000));
            }
        }

        await new Promise(r => setTimeout(r, 80));
    }
    return results;
}

async function resolveChannelAvatar(channelUrl, oembedAuthorUrl) {
    const urls = [channelUrl, oembedAuthorUrl].filter(u => typeof u === 'string' && u.startsWith('http'));
    for (const targetUrl of urls) {
        try {
            const pageRes = await fetch(targetUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                    'Accept': 'text/html'
                },
                signal: AbortSignal.timeout(6000)
            });
            if (!pageRes.ok) continue;
            const html = await pageRes.text();
            const match = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i)
                || html.match(/<link\s+rel=["']image_src["']\s+href=["']([^"']+)["']/i);
            if (match?.[1] && (match[1].includes('ggpht.com') || match[1].includes('googleusercontent.com'))) {
                return match[1];
            }
        } catch {}
    }
    return null;
}

async function main() {
    const args = parseArgs();
    const videoId = args['video-id'];
    const lang = (args.lang || 'ja').toLowerCase();
    const nativeOnly = Boolean(args['native-only']) || (Boolean(args.native) && !args.ai);
    const aiFile = typeof args.ai === 'string'
        ? args.ai
        : path.join('server', 'transcripts_cache', `${videoId}_${lang}.ai.json`);
    const nativeFile = typeof args.native === 'string'
        ? args.native
        : path.join('server', 'transcripts_cache', `${videoId}_${lang}.json`);
    const inputFile = nativeOnly ? nativeFile : aiFile;
    const syncNative = nativeOnly ? true : Boolean(args['sync-native']);
    const publish = Boolean(args.publish);
    const regrade = args['no-grade'] ? false : (Boolean(args.grade) || Boolean(args.level) || publish);
    const upsert = args['no-upsert'] ? false : (Boolean(args.upsert) || publish);
    const autoTranslate = Boolean(args['auto-translate']);
    const explicitCategory = typeof args.category === 'string' ? args.category.toLowerCase().trim() : null;
    if (explicitCategory && !VALID_CATEGORIES.has(explicitCategory)) {
        console.error(`[${videoId}] FAIL: Invalid --category '${explicitCategory}'. Valid values: ${[...VALID_CATEGORIES].join(', ')}`);
        process.exit(1);
    }
    const explicitLevel = typeof args.level === 'string' && args.level.trim() ? args.level.trim() : null;
    const primaryLangOverride = typeof args['primary-lang'] === 'string' ? args['primary-lang'].toLowerCase().trim() : null;
    const keepPrimaryLang = Boolean(args['keep-primary-lang']);
    const transSource = args['trans-source'] || (autoTranslate ? 'lingva' : 'official_lyrics');

    if (autoTranslate) {
        const providedTgts = new Set(args.trans.map(s => s.split(':')[0].toLowerCase()));
        for (const tgt of defaultTargetLanguages(lang)) {
            if (!providedTgts.has(tgt)) {
                args.trans.push(`${tgt}:auto`);
            }
        }
    }

    if (!videoId || !fs.existsSync(inputFile)) {
        console.error(`Usage: node scripts/verify_and_publish.js --video-id=<ID> --lang=<LANG> [--ai=<path>|--native=<path>|--native-only] [--trans=<tgt>:<path>|--auto-translate] [--glossary=<path>] [--category=<cat>] [--level=<lvl>] [--primary-lang=<lang>] [--sync-native] [--publish]`);
        process.exit(1);
    }
    const glossaryEntries = typeof args.glossary === 'string' ? loadGlossary(args.glossary) : [];
    if (autoTranslate && transSource === 'lingva') {
        console.warn(`[${videoId}] Note: --auto-translate uses Lingva/Google GTX MT.`);
    }

    const aiData = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
    const rawSegments = aiData.segments || [];
    const segments = nativeOnly
        ? rawSegments
            .filter(s => s && typeof s.text === 'string' && s.text.trim() && Number.isFinite(Number(s.start)))
            .map(s => ({
                start: Math.max(0, Number(Number(s.start).toFixed(3))),
                duration: Math.max(0.1, Number((Number(s.duration) || 1.5).toFixed(3))),
                text: s.text.replace(/\s+/g, ' ').trim(),
                ...(Array.isArray(s.tokens) && s.tokens.length ? { tokens: s.tokens } : {})
            }))
            .sort((a, b) => a.start - b.start)
        : rawSegments;
    if (nativeOnly) {
        for (let i = 0; i < segments.length - 1; i++) {
            const cur = segments[i];
            const nextStart = segments[i + 1].start;
            if (cur.start + cur.duration > nextStart) {
                cur.duration = Math.max(0.05, Number((nextStart - cur.start).toFixed(3)));
            }
        }
    }
    if (!segments.length) {
        console.error(`[${videoId}] FAIL: Track has 0 segments.`);
        process.exit(1);
    }

    // 1. Auto-enrich missing tokens
    const needsTokens = segments.some(s => !Array.isArray(s.tokens) || s.tokens.length === 0);
    if (needsTokens) {
        console.log(`[${videoId}] Enriching missing morphological tokens (${lang})...`);
        const enriched = await enrichSegmentsWithTokens(segments, lang, {
            allowFallback: false,
            kuromojiTimeoutMs: 60000
        });
        if (!enriched) {
            console.error(`[${videoId}] FAIL: Tokenizer failed to enrich segments.`);
            process.exit(1);
        }
        for (let i = 0; i < segments.length; i++) {
            segments[i].tokens = enriched[i].tokens || [];
        }
    }

    // Rebuild canonical top-level wordTimings from segments
    const allWords = [];
    for (const seg of segments) {
        for (const w of seg.wordTimings || []) {
            allWords.push({
                word: w.word || w.text || '',
                text: w.text || w.word || '',
                start: Number(w.start),
                end: Number(w.end)
            });
        }
    }

    // 2. Hard Invariant Checks
    const errors = [];
    let collapsed = 0;
    let outOfBounds = 0;
    let collisions = 0;
    let emptyTokens = 0;

    for (let i = 0; i < segments.length; i++) {
        const c = segments[i];
        if (!Number.isFinite(c.start) || c.start < 0 || !Number.isFinite(c.duration) || c.duration <= 0) {
            errors.push(`Cue ${i + 1} has invalid start/duration (${c.start}, ${c.duration})`);
        }
        if (i < segments.length - 1) {
            const cEnd = c.start + c.duration;
            if (cEnd > segments[i + 1].start + 0.015) {
                collisions++;
            }
        }
        if (lang === 'ja' && (!Array.isArray(c.tokens) || c.tokens.length === 0)) {
            emptyTokens++;
        }
        if (lang === 'ja' && /(?:[^\d\s],[^\d\s]){2,}/.test(c.text || '')) {
            errors.push(`Cue ${i + 1} ('${c.text}') appears to be a leaked --context prompt chain`);
        }
        const cw = c.wordTimings || [];
        if (!nativeOnly) {
            if (cw.length === 0) {
                errors.push(`Cue ${i + 1} ('${c.text}') has 0 wordTimings`);
            } else {
                if (cw[0].start < c.start - 0.02 || cw[cw.length - 1].end > c.start + c.duration + 0.02) {
                    outOfBounds++;
                }
                for (const w of cw) {
                    if (w.end - w.start < MIN_WORD_FLOOR_VERIFY) collapsed++;
                }
            }
        }
    }

    const flutterDropped = nativeOnly ? [] : verifyFlutterWordRanges(segments, allWords);

    if (collapsed > 0) errors.push(`${collapsed} collapsed words (<0.10s)`);
    if (collisions > 0) errors.push(`${collisions} cue boundary collisions`);
    if (outOfBounds > 0) errors.push(`${outOfBounds} cues have words outside [start, start+duration]`);
    if (emptyTokens > 0) errors.push(`${emptyTokens} Japanese cues missing Kuromoji tokens`);
    if (flutterDropped.length > 0) {
        errors.push(`Flutter subtitleWordRanges dropped ${flutterDropped.length}/${segments.length} cues (first: Cue ${flutterDropped[0].cueIndex} '${flutterDropped[0].text}')`);
    }

    const now = Date.now();
    const canonicalAiPayload = nativeOnly ? null : {
        videoId,
        language: lang,
        source: 'ai',
        provider: aiData.provider || 'qwen3_fa_ultra_localhead',
        timestamp: now,
        segments,
        wordTimings: allWords
    };

    // 3. Build clean native track (strictly NO wordTimings, exact synced boundaries!)
    const canonicalNativePayload = {
        videoId,
        language: lang,
        source: nativeOnly ? (aiData.source || 'youtube_captions') : 'human_aligned',
        timestamp: now,
        segments: segments.map(s => ({
            start: s.start,
            duration: s.duration,
            text: s.text,
            tokens: s.tokens || []
        }))
    };

    // 4. Validate & normalize dual translations
    const validatedTranslations = [];
    for (const spec of args.trans) {
        const colon = spec.indexOf(':');
        if (colon === -1) {
            errors.push(`Invalid --trans format '${spec}' (expected <targetLang>:<filePath>)`);
            continue;
        }
        const tgtLang = spec.slice(0, colon).toLowerCase();
        const transPath = spec.slice(colon + 1);
        let list = [];
        let effectiveTransSource = transSource;
        if (transPath === 'auto') {
            console.log(`[${videoId}] Auto-translating ${segments.length} cues (${lang} -> ${tgtLang})...`);
            list = await autoTranslateBatchCli(
                segments.map(s => s.text),
                lang,
                tgtLang
            );
            // Individual recovery retry for any empty/mirrored/source-script-leaked cue
            const leakCheck = lang === 'zh' ? /[\u4E00-\u9FFF]/ : (lang === 'ko' ? /[\uAC00-\uD7AF]/ : (lang === 'ja' ? /[\u3040-\u30FF]/ : null));
            for (let i = 0; i < list.length; i++) {
                const srcT = segments[i].text.trim();
                const curT = typeof list[i] === 'string' ? list[i].trim() : '';
                const needsRetry = !curT
                    || (tgtLang !== lang && curT === srcT && srcT.length > 3)
                    || (tgtLang !== lang && leakCheck && leakCheck.test(curT));
                if (needsRetry) {
                    try {
                        const retried = await translateText(srcT, lang, tgtLang, { deadline: Date.now() + 10000 });
                        if (typeof retried === 'string' && retried.trim() && !(leakCheck && leakCheck.test(retried))) {
                            list[i] = retried.trim();
                        }
                    } catch {}
                }
            }
            effectiveTransSource = args['trans-source'] || 'lingva';
        } else {
            effectiveTransSource = args['trans-source'] || (nativeOnly ? 'youtube_captions' : 'official_lyrics');
            if (!fs.existsSync(transPath)) {
                errors.push(`Translation file not found: ${transPath}`);
                continue;
            }
            const raw = JSON.parse(fs.readFileSync(transPath, 'utf8'));
            list = Array.isArray(raw)
                ? raw.map(x => (typeof x === 'string' ? x : x?.translation))
                : (raw.segments || []).map(x => x?.translation);
        }

        if (list.length !== segments.length) {
            errors.push(`Translation (${tgtLang}) count ${list.length} != cues count ${segments.length}`);
            continue;
        }

        const isVocalization = (str) => /^(?:(?:na|la|oh|ah|ooh|uh|mm|hm|yeah|hey|ay|da|do|ba|sha|whoa|ha)[\s,\-!?.~'"]*)+$/i.test((str || '').trim());
        const isAlreadyTargetAscii = (str) => tgtLang === 'en' && /^[A-Za-z0-9\s.,!?'"’\-~♪]+$/.test((str || '').trim());
        const isMirrorExemptToken = (str) => {
            const t = (str || '').trim();
            if (!t) return true;
            if (/^[\d\s.,!?%$€¥₩₫+\-–—:~'"()[\]/♪♫#@&*]+$/.test(t)) return true;
            if (/^(?:ok|okay|wow|hey|hi|hello|bye|yeah|yes|no|oh|ah|uh|hmm|haha|lol|ai|tv|pc|vr|ar|gdp|dna|ceo|usa|uk|ted|un|hsk|jlpt|topik)[.!?,~]*$/i.test(t)) return true;
            if (lang === 'en' && t.length <= 32 && t.split(/\s+/).length <= 3 && !/\b(?:the|is|are|was|were|have|has|had|this|that|what|where|when|how|which|because|with|from|into|about|they|you|your|and|for|not|but)\b/i.test(t)) return true;
            return t.length <= 12 && /^[A-Z0-9._\-!?,]+$/.test(t);
        };
        const sourceScriptLeakRe = (() => {
            if (tgtLang === lang) return null;
            if (lang === 'ja' && (tgtLang === 'en' || tgtLang === 'vi')) return /[\u3040-\u30FF]/;
            if (lang === 'ko' && (tgtLang === 'en' || tgtLang === 'vi' || tgtLang === 'ja')) return /[\uAC00-\uD7AF\u1100-\u11FF]/;
            if (lang === 'zh' && (tgtLang === 'en' || tgtLang === 'vi')) return /[\u4E00-\u9FFF]/;
            return null;
        })();
        let missing = 0;
        let mirrored = 0;
        let dirtyArtifacts = 0;
        let scriptLeaks = 0;
        const builtSegments = segments.map((s, idx) => {
            const tr = typeof list[idx] === 'string' ? list[idx].trim() : '';
            if (!tr) missing++;
            else {
                if (tgtLang !== lang && tr === s.text.trim() && !isVocalization(s.text) && !isAlreadyTargetAscii(s.text) && !isMirrorExemptToken(s.text)) mirrored++;
                if (LEAKED_MARKUP_RE.test(tr) || PLACEHOLDER_RE.test(tr)) dirtyArtifacts++;
                if (sourceScriptLeakRe && sourceScriptLeakRe.test(tr)) scriptLeaks++;
            }
            return {
                start: s.start,
                duration: s.duration,
                text: s.text,
                translation: tr
            };
        });

        if (missing > 0) errors.push(`Translation (${tgtLang}) has ${missing} empty cues`);
        const maxAllowedMirrors = (nativeOnly && transPath === 'auto') ? Math.max(3, Math.floor(segments.length * 0.015)) : 0;
        if (mirrored > maxAllowedMirrors) {
            errors.push(`Translation (${tgtLang}) has ${mirrored} untranslated mirrored cues`);
        } else if (mirrored > 0) {
            console.warn(`[${videoId}] Note: ${mirrored} short/proper-noun cues mirrored in ${tgtLang} (within ${maxAllowedMirrors} tolerance).`);
        }
        if (dirtyArtifacts > 0) errors.push(`Translation (${tgtLang}) has ${dirtyArtifacts} cues with leaked <t> markup or placeholder/noise artifacts`);
        if (scriptLeaks > 0) errors.push(`Translation (${tgtLang}) has ${scriptLeaks} cues containing untranslated ${lang} script characters`);
        let glossaryIssueCount = 0;
        if (glossaryEntries.length > 0) {
            const gIssues = auditGlossary(segments, tgtLang, builtSegments, glossaryEntries);
            glossaryIssueCount = gIssues.length;
            errors.push(...gIssues);
        }
        const scriptOk = translationsMatchLanguage(builtSegments, tgtLang) && scriptLeaks === 0;
        if (!translationsMatchLanguage(builtSegments, tgtLang)) {
            errors.push(`Translation (${tgtLang}) FAILED backend translationsMatchLanguage() script check`);
        }

        // Verify 100% Flutter matchesSubtitleSource compatibility against both AI and native tracks
        const aiMatchCount = nativeOnly ? segments.length : segments.filter((s, idx) => matchesSubtitleSource(s, builtSegments[idx])).length;
        const natMatchCount = canonicalNativePayload.segments.filter((s, idx) => matchesSubtitleSource(s, builtSegments[idx])).length;
        if (aiMatchCount !== segments.length || natMatchCount !== segments.length) {
            errors.push(`Translation (${tgtLang}) Flutter matchesSubtitleSource mismatch (AI=${aiMatchCount}, Native=${natMatchCount})`);
        }

        validatedTranslations.push({
            tgtLang,
            scriptOk,
            glossaryIssueCount,
            payload: {
                videoId,
                sourceLang: lang,
                targetLang: tgtLang,
                sourceLanguage: lang,
                targetLanguage: tgtLang,
                source: effectiveTransSource,
                quality: 100, // MUST be numeric 0-100 for backend/client
                timestamp: now,
                segments: builtSegments
            }
        });
    }

    console.log(`\n=== VERIFY REPORT [${videoId} / ${lang}] (${nativeOnly ? 'native-only' : 'ai-aligned'}) ===`);
    console.log(`  Cues: ${segments.length} | Words: ${allWords.length}`);
    if (!nativeOnly) {
        console.log(`  Collapsed (<0.10s): ${collapsed} | Collisions: ${collisions} | Out-of-bounds: ${outOfBounds}`);
        console.log(`  Flutter subtitleWordRanges dropped: ${flutterDropped.length}/${segments.length}`);
    } else {
        console.log(`  Collisions: ${collisions}`);
    }
    console.log(`  Missing JA tokens: ${emptyTokens}`);
    for (const vt of validatedTranslations) {
        const glossaryNote = glossaryEntries.length > 0
            ? `, glossary=${glossaryEntries.length} terms (${vt.glossaryIssueCount === 0 ? 'OK' : `${vt.glossaryIssueCount} issues`})`
            : '';
        const scriptNote = vt.scriptOk ? 'OK' : 'FAIL';
        console.log(`  Dual Sub (${lang}->${vt.tgtLang}): ${vt.payload.segments.length}/${segments.length} verified (quality=100, matchesSubtitleSource=100%, script=${scriptNote}${glossaryNote})`);
    }

    if (errors.length > 0) {
        console.error('\n❌ VERIFICATION FAILED:');
        for (const e of errors) console.error('  -', e);
        process.exit(1);
    }
    console.log('✅ ALL CHECKS PASSED!\n');

    // Write verified canonical artifacts to local cache
    const cacheDir = path.resolve('server/transcripts_cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    const aiOut = path.join(cacheDir, `${videoId}_${lang}.ai.json`);
    if (!nativeOnly && canonicalAiPayload) {
        fs.writeFileSync(aiOut, JSON.stringify(canonicalAiPayload, null, 2), 'utf8');
    }

    const natOut = path.join(cacheDir, `${videoId}_${lang}.json`);
    if (syncNative) {
        fs.writeFileSync(natOut, JSON.stringify(canonicalNativePayload, null, 2), 'utf8');
    }

    const transOutFiles = [];
    for (const vt of validatedTranslations) {
        const outPath = path.join(cacheDir, `${videoId}_${lang}_${vt.tgtLang}.json`);
        fs.writeFileSync(outPath, JSON.stringify(vt.payload, null, 2), 'utf8');
        transOutFiles.push({ tgtLang: vt.tgtLang, outPath, count: vt.payload.segments.length });
    }

    if (!publish) {
        console.log('Dry-run complete (pass --publish to upload to R2 and sync D1).');
        return;
    }

    // 5. Embeddability Gate before touching R2/D1
    let oembedOk = false;
    let oembedAuthorUrl = null;
    if (!args['skip-embed-check']) {
        const oembed = await checkYouTubeOEmbed(videoId);
        if (oembed.status === 401 || oembed.status === 403) {
            console.error(`[${videoId}] FAIL: YouTube oEmbed returned HTTP ${oembed.status} (embed blocked). Refusing to publish into catalog.`);
            process.exit(1);
        } else if (!oembed.ok) {
            console.warn(`[${videoId}] Warning: YouTube oEmbed check returned HTTP ${oembed.status || 'network_err'}; proceeding cautiously.`);
        } else {
            oembedOk = true;
            oembedAuthorUrl = oembed.authorUrl || null;
            console.log(`[${videoId}] Embeddability verified (YouTube oEmbed HTTP 200).`);
        }
    }

    // 6. Upload to CANONICAL R2 Keys
    // Transcripts & translations: v2 compact + gzip by default (readers support v1/v2 plain/gzip); override with --no-gzip / --no-compact.
    const gzipTranscripts = args['no-gzip'] ? false : true;
    const gzipTranslations = args['no-gzip'] ? false : true;
    const compactR2 = args['no-compact'] ? false : true;
    console.log(`[${videoId}] Uploading to Cloudflare R2 (canonical keys, compact=${compactR2}, gzip transcripts=${gzipTranscripts}, translations=${gzipTranslations})...`);
    if (!nativeOnly) {
        r2Put(`transcripts/${videoId}/${lang}.ai.json`, aiOut, { gzip: gzipTranscripts, compact: compactR2 });
    }
    if (syncNative) {
        r2Put(`transcripts/${videoId}/${lang}.json`, natOut, { gzip: gzipTranscripts, compact: compactR2 });
    }
    for (const tf of transOutFiles) {
        // CRITICAL: Backend reads HYPHENATED key translations/{videoId}/{src}-{tgt}.json!
        r2Put(`translations/${videoId}/${lang}-${tf.tgtLang}.json`, tf.outPath, { gzip: gzipTranslations, compact: compactR2 });
    }

    // 7. Non-destructive D1 Sync (merge JSON arrays, category, primary_language, tags, levels, translation_meta, avatar, views)
    console.log(`[${videoId}] Syncing Cloudflare D1 (video_languages + translation_meta)...`);
    const safeId = videoId.replace(/'/g, "''");
    const existingRes = runD1Query(`SELECT video_id, title, channel, channel_avatar, view_count, duration_seconds, duration_source, available_languages, sub_languages, ai_languages, primary_language, category, category_source, tags, levels, embed_blocked FROM video_languages WHERE video_id = '${safeId}'`);
    const rawRow = existingRes?.[0]?.results?.[0];
    const row = rawRow && rawRow.video_id === videoId ? rawRow : null;

    const mergeJsonArray = (jsonStr, additions) => {
        let arr = [];
        try { arr = JSON.parse(jsonStr || '[]'); } catch { arr = []; }
        if (!Array.isArray(arr)) arr = [];
        const set = new Set(arr.filter(Boolean));
        for (const a of additions) if (a) set.add(a);
        return JSON.stringify([...set]);
    };

    const parseJsonArray = (jsonStr) => {
        try {
            const parsed = JSON.parse(jsonStr || '[]');
            return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
        } catch {
            return [];
        }
    };

    const newAvailableLangs = mergeJsonArray(row?.available_languages, [lang]);
    const newAiLangs = nativeOnly
        ? mergeJsonArray(row?.ai_languages, [])
        : mergeJsonArray(row?.ai_languages, [lang]);
    const newSubLangs = mergeJsonArray(row?.sub_languages, [lang, ...transOutFiles.map(t => t.tgtLang)]);

    const needsMetaLookup = !row
        || !row.title || /^Video\s+/i.test(row.title)
        || !row.channel || row.channel === 'YouTube'
        || !row.duration_seconds
        || !row.view_count
        || parseJsonArray(row.tags).length === 0
        || (!explicitCategory && (!row.category || row.category === 'general'));

    let ytMeta = aiData.ytMeta || null;
    if (!ytMeta && needsMetaLookup && (!args.title || !args.channel || !args.duration || !explicitCategory || !row?.view_count)) {
        try {
            ytMeta = fetchYtDlpMetadata(videoId);
        } catch (e) {
            console.warn(`[${videoId}] Metadata lookup fallback:`, e.message);
        }
    }

    const title = args.title || (row?.title && !/^Video\s+/i.test(row.title) ? row.title : null) || ytMeta?.title || row?.title || `Video ${videoId}`;
    const channel = args.channel || (row?.channel && row.channel !== 'YouTube' ? row.channel : null) || ytMeta?.channel || ytMeta?.uploader || row?.channel || 'YouTube';
    const duration = (args.duration ? parseInt(args.duration, 10) : 0) || row?.duration_seconds || Math.round(ytMeta?.duration || 0);
    const durationSource = row?.duration_source || (ytMeta?.duration ? 'yt_dlp' : null);
    const viewCount = Math.max(0, Math.trunc(Number(row?.view_count || ytMeta?.view_count || args['view-count'] || 0)));
    const channelAvatar = row?.channel_avatar || args['channel-avatar'] || (await resolveChannelAvatar(ytMeta?.channel_url || ytMeta?.uploader_url, oembedAuthorUrl));

    const existingTags = parseJsonArray(row?.tags);
    const ytTags = Array.isArray(ytMeta?.tags) ? ytMeta.tags.filter(t => typeof t === 'string' && t.trim()).slice(0, 50) : [];
    const mergedTagsJson = existingTags.length > 0 ? JSON.stringify(existingTags) : JSON.stringify(ytTags);

    let resolvedCategory = explicitCategory;
    let resolvedCategorySource = explicitCategory ? 'manual' : (row?.category_source || null);
    if (!resolvedCategory) {
        if (row?.category && VALID_CATEGORIES.has(row.category) && row.category !== 'general') {
            resolvedCategory = row.category;
        } else {
            const detected = detectVideoCategory({
                title,
                channel,
                genre: Array.isArray(ytMeta?.categories) ? ytMeta.categories[0] : null,
                tags: JSON.parse(mergedTagsJson)
            });
            resolvedCategory = VALID_CATEGORIES.has(detected) ? detected : 'general';
            if (resolvedCategory !== 'general') {
                resolvedCategorySource = ytMeta?.categories?.length ? 'official_mapping' : 'auto';
            }
        }
    }

    const resolvedPrimaryLang = primaryLangOverride || (keepPrimaryLang && row?.primary_language ? row.primary_language : lang);

    const buildLevelEntry = () => {
        const grade = scoreVideoTranscript(segments, lang);
        const levelStr = explicitLevel || grade.level;
        const tierStr = labelToTier(levelStr) || grade.tier;
        return {
            level: levelStr,
            tier: tierStr,
            score: grade.score,
            confidence: explicitLevel ? 0.95 : 0.85,
            method: explicitLevel ? 'manual_curated' : 'server_linguistics',
            language: lang,
            isProvisional: false,
            updatedAt: Math.floor(now / 1000),
            speechRateCpm: grade.speechRateCpm,
            speechRateUnit: 'cpm',
            grammarCount: grade.grammarCount,
            breakdown: grade.breakdown || {}
        };
    };

    const esc = (v) => String(v || '').replace(/'/g, "''");
    const sqlStatements = [];

    let levelsObj = {};
    try { levelsObj = JSON.parse(row?.levels || '{}'); } catch { levelsObj = {}; }
    if (!levelsObj || typeof levelsObj !== 'object' || Array.isArray(levelsObj)) levelsObj = {};
    if (regrade || !levelsObj[lang]) {
        levelsObj[lang] = buildLevelEntry();
    }
    const levelsSqlVal = `'${esc(JSON.stringify(levelsObj))}'`;
    const categorySourceSqlVal = resolvedCategorySource ? `'${esc(resolvedCategorySource)}'` : 'NULL';
    const durationSourceSqlVal = durationSource ? `'${esc(durationSource)}'` : 'NULL';
    const channelAvatarSqlVal = channelAvatar ? `'${esc(channelAvatar)}'` : 'NULL';

    if (row) {
        sqlStatements.push(
            `UPDATE video_languages SET ` +
            `title = '${esc(title)}', ` +
            `channel = '${esc(channel)}', ` +
            `channel_avatar = COALESCE(channel_avatar, ${channelAvatarSqlVal}), ` +
            `view_count = CASE WHEN view_count > 0 THEN view_count ELSE ${viewCount} END, ` +
            `duration_seconds = ${duration || 'NULL'}, ` +
            `duration_source = COALESCE(duration_source, ${durationSourceSqlVal}), ` +
            `available_languages = '${esc(newAvailableLangs)}', ` +
            `ai_languages = '${esc(newAiLangs)}', ` +
            `sub_languages = '${esc(newSubLangs)}', ` +
            `primary_language = '${esc(resolvedPrimaryLang)}', ` +
            `category = '${esc(resolvedCategory)}', ` +
            `category_source = ${categorySourceSqlVal}, ` +
            `tags = '${esc(mergedTagsJson)}', ` +
            `levels = ${levelsSqlVal}, ` +
            `embed_blocked = ${oembedOk ? 0 : 'COALESCE(embed_blocked, 0)'}, ` +
            `updated_at = strftime('%s', 'now') ` +
            `WHERE video_id = '${safeId}';`
        );
    } else if (upsert) {
        sqlStatements.push(
            `INSERT INTO video_languages (` +
            `video_id, title, channel, channel_avatar, view_count, duration_seconds, duration_source, available_languages, sub_languages, primary_language, category, category_source, tags, levels, ai_languages, embed_blocked, created_at, updated_at` +
            `) VALUES (` +
            `'${safeId}', '${esc(title)}', '${esc(channel)}', ${channelAvatarSqlVal}, ${viewCount}, ${duration || 'NULL'}, ${durationSourceSqlVal}, '${esc(newAvailableLangs)}', '${esc(newSubLangs)}', '${esc(resolvedPrimaryLang)}', '${esc(resolvedCategory)}', ${categorySourceSqlVal}, '${esc(mergedTagsJson)}', ${levelsSqlVal}, '${esc(newAiLangs)}', 0, strftime('%s', 'now'), strftime('%s', 'now')` +
            `);`
        );
    } else {
        console.warn(`[${videoId}] Note: row not found in video_languages; pass --upsert to insert new catalog entry.`);
    }

    for (const tf of transOutFiles) {
        sqlStatements.push(
            `INSERT OR REPLACE INTO translation_meta (video_id, source_lang, target_lang, segment_count, created_at) VALUES ('${safeId}', '${esc(lang)}', '${esc(tf.tgtLang)}', ${tf.count}, strftime('%s', 'now'));`
        );
    }

    const d1WriteRes = runD1(sqlStatements.join('\n'));
    const d1Success = Array.isArray(d1WriteRes) && d1WriteRes.every(r => r?.success !== false);
    if (!d1Success) {
        console.error(`[${videoId}] FAIL: D1 write returned unsuccessful result:`, JSON.stringify(d1WriteRes));
        process.exit(1);
    }
    console.log(`[${videoId}] 🚀 Published & synced (${row ? 'updated' : (upsert ? 'inserted' : 'translation_meta only')})! category=${resolvedCategory} (${resolvedCategorySource || 'none'}), primary_language=${resolvedPrimaryLang}, level=${levelsObj[lang]?.level || 'none'}, ai_languages=${newAiLangs}, sub_languages=${newSubLangs}`);
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
