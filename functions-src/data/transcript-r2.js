/**
 * R2 Transcript Storage Utilities
 * Provides read/write operations for permanent transcript storage in R2
 * 
 * Object key format:
 * - Native transcripts: transcripts/{videoId}/{lang}.json
 * - AI transcripts:     transcripts/{videoId}/{lang}.ai.json
 *
 * Metadata includes: source, timestamp, segmentCount
 */

import { contradictsNativeLanguage, normalizeLanguageCode } from '../utils/transcript-utils.js';

const DEBUG = false;
const log = (...args) => DEBUG && console.log('[R2 Transcripts]', ...args);

export function getTranscriptKey(videoId, lang, isAI = false) {
    const cleanLang = normalizeLanguageCode(lang) || lang;
    return isAI
        ? `transcripts/${videoId}/${cleanLang}.ai.json`
        : `transcripts/${videoId}/${cleanLang}.json`;
}

const R2_COMPACT_VERSION = 2;
const TOKEN_OPT_FIELDS = ['baseForm', 'reading', 'romanization', 'pinyin', 'particle'];
const RESERVED_V2_KEYS = new Set(['v', 's', 'p', 'k', 'w', 'segments', 'wordTimings']);

const toMs = (value) => {
    const num = Number(value);
    return Number.isFinite(num) ? Math.round(num * 1000) : 0;
};

function encodeTokenV2(tok, posMap, posTable) {
    if (!tok || typeof tok !== 'object') return [''];
    let posIdx = null;
    if (tok.partOfSpeech) {
        posIdx = posMap.get(tok.partOfSpeech);
        if (posIdx === undefined) {
            posIdx = posTable.length;
            posMap.set(tok.partOfSpeech, posIdx);
            posTable.push(tok.partOfSpeech);
        }
    }
    const flags = (tok.isPunctuation ? 1 : 0) | (tok.hasKanji ? 2 : 0);
    const ruby = Array.isArray(tok.rubyParts) && tok.rubyParts.length
        ? tok.rubyParts.map(r => (r?.reading != null ? [r?.text ?? '', r.reading] : (r?.text ?? '')))
        : null;
    const tuple = [
        tok.surface ?? '',
        flags || null,
        posIdx,
        ...TOKEN_OPT_FIELDS.map(f => tok[f] ?? null),
        ruby
    ];
    while (tuple.length > 1 && tuple[tuple.length - 1] == null) tuple.pop();
    return tuple;
}

function decodeTokenV2(arr, posTable) {
    if (!Array.isArray(arr)) return { surface: '' };
    const tok = { surface: arr[0] ?? '' };
    const flags = arr[1] || 0;
    const posIdx = arr[2];
    if (Number.isInteger(posIdx) && posIdx >= 0 && posIdx < posTable.length) tok.partOfSpeech = posTable[posIdx];
    for (let i = 0; i < TOKEN_OPT_FIELDS.length; i++) {
        if (arr[i + 3] != null) tok[TOKEN_OPT_FIELDS[i]] = arr[i + 3];
    }
    if (Array.isArray(arr[8])) {
        tok.rubyParts = arr[8].map(r => (Array.isArray(r) ? { text: r[0] ?? '', reading: r[1] } : { text: r ?? '' }));
    }
    if (flags & 1) tok.isPunctuation = true;
    if (flags & 2) tok.hasKanji = true;
    return tok;
}

/**
 * Encode a canonical v1 transcript or translation object into the compact v2 columnar format.
 * Preserves all canonical fields losslessly (timestamps rounded to integer ms, deduplicated wordTimings).
 */
export function encodeR2PayloadV2(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.segments) || !data.segments.length) {
        return data;
    }

    const isTranslation = 'sourceLang' in data || 'targetLang' in data ||
        (!('language' in data) && data.segments.some(s => s && Object.prototype.hasOwnProperty.call(s, 'translation')));

    const useTokenDict = !isTranslation && data.segments.some(s =>
        Array.isArray(s?.tokens) && s.tokens.some(t => t && (t.rubyParts?.length || t.reading || t.pinyin))
    );

    const posMap = new Map();
    const posTable = [];
    const tokMap = new Map();
    const tokTable = [];

    const encodeSegTokens = (tokens) => {
        if (!Array.isArray(tokens) || !tokens.length) return null;
        return tokens.map(t => {
            const enc = encodeTokenV2(t, posMap, posTable);
            if (!useTokenDict) return enc;
            const key = JSON.stringify(enc);
            let idx = tokMap.get(key);
            if (idx === undefined) {
                idx = tokTable.length;
                tokMap.set(key, idx);
                tokTable.push(enc);
            }
            return idx;
        });
    };

    const out = { v: R2_COMPACT_VERSION };
    for (const [k, val] of Object.entries(data)) {
        if (!RESERVED_V2_KEYS.has(k) && val !== undefined) out[k] = val;
    }

    const ds = [];
    const d = [];
    const t = [];
    const r = isTranslation ? [] : null;
    const segK = isTranslation ? null : [];
    let hasAnyTokens = false;
    let prevStart = 0;

    for (const seg of data.segments) {
        const startMs = toMs(seg?.start);
        const durMs = toMs(seg?.duration);
        ds.push(startMs - prevStart);
        prevStart = startMs;
        d.push(durMs);
        t.push(seg?.text ?? '');
        if (r) {
            r.push(seg?.translation ?? null);
        } else if (segK) {
            const encToks = encodeSegTokens(seg?.tokens);
            if (encToks) hasAnyTokens = true;
            segK.push(encToks || []);
        }
    }

    if (posTable.length) out.p = posTable;
    if (useTokenDict && tokTable.length) out.k = tokTable;
    out.s = {
        ds,
        d,
        t,
        ...(r ? { r } : {}),
        ...(hasAnyTokens ? { k: segK } : {})
    };

    if (!isTranslation && Array.isArray(data.wordTimings) && data.wordTimings.length) {
        const wDs = [];
        const wD = [];
        const wT = [];
        let prevW = 0;
        for (const w of data.wordTimings) {
            const startMs = toMs(w?.start);
            const endMs = toMs(w?.end);
            wDs.push(startMs - prevW);
            prevW = startMs;
            wD.push(Math.max(0, endMs - startMs));
            wT.push(w?.text || w?.word || '');
        }
        out.w = { ds: wDs, d: wD, t: wT };
    }

    return out;
}

/**
 * Decode a v2 compact R2 payload back into the canonical v1 object shape.
 * Passes existing v1 payloads through untouched for 100% backward compatibility.
 */
export function decodeR2Payload(data) {
    if (!data || typeof data !== 'object' || data.v !== R2_COMPACT_VERSION || !data.s || !Array.isArray(data.s.ds)) {
        return data;
    }

    const posTable = Array.isArray(data.p) ? data.p : [];
    const rawTokDict = Array.isArray(data.k) ? data.k : null;

    const { ds, d, t, r, k } = data.s;
    const hasTranslations = Array.isArray(r);
    const len = ds.length;
    const segments = new Array(len);
    let accMs = 0;

    for (let i = 0; i < len; i++) {
        const delta = Number(ds[i]);
        const dur = Number(d?.[i]);
        accMs += Number.isFinite(delta) ? delta : 0;
        const seg = {
            start: accMs / 1000,
            duration: (Number.isFinite(dur) ? dur : 0) / 1000,
            text: typeof t?.[i] === 'string' ? t[i] : ''
        };
        if (hasTranslations) {
            seg.translation = r[i] ?? null;
        }
        if (Array.isArray(k) && Array.isArray(k[i]) && k[i].length) {
            seg.tokens = rawTokDict
                ? k[i].map(idx => (Number.isInteger(idx) && idx >= 0 && idx < rawTokDict.length
                    ? decodeTokenV2(rawTokDict[idx], posTable)
                    : { surface: '' }))
                : k[i].map(entry => decodeTokenV2(entry, posTable));
        }
        segments[i] = seg;
    }

    let wordTimings;
    if (data.w && Array.isArray(data.w.ds)) {
        const wLen = data.w.ds.length;
        wordTimings = new Array(wLen);
        let wAccMs = 0;
        for (let i = 0; i < wLen; i++) {
            const delta = Number(data.w.ds[i]);
            const dur = Number(data.w.d?.[i]);
            wAccMs += Number.isFinite(delta) ? delta : 0;
            const durMs = Number.isFinite(dur) ? dur : 0;
            wordTimings[i] = {
                text: typeof data.w.t?.[i] === 'string' ? data.w.t[i] : '',
                start: wAccMs / 1000,
                end: (wAccMs + durMs) / 1000
            };
        }
    }

    const out = { ...data, segments };
    delete out.v;
    delete out.s;
    delete out.p;
    delete out.k;
    delete out.w;
    if (wordTimings) out.wordTimings = wordTimings;
    return out;
}

export function readRawTranscriptObject(object) {
    if (object.httpMetadata?.contentEncoding !== 'gzip') return object.json();
    return new Response(object.body.pipeThrough(new globalThis.DecompressionStream('gzip'))).json();
}

export async function readTranscriptObject(object) {
    return decodeR2Payload(await readRawTranscriptObject(object));
}

export async function putTranscriptObject(bucket, key, data, options, gzip, compact = false) {
    const payload = compact ? encodeR2PayloadV2(data) : data;
    const json = JSON.stringify(payload);
    if (!gzip) return bucket.put(key, json, options);
    const stream = new Blob([json]).stream().pipeThrough(new globalThis.CompressionStream('gzip'));
    const bytes = await new Response(stream).arrayBuffer();
    return bucket.put(key, bytes, {
        ...options,
        httpMetadata: { ...options.httpMetadata, contentEncoding: 'gzip' }
    });
}

/**
 * Get transcript from R2 bucket
 * @param {R2Bucket} bucket - R2 bucket binding
 * @param {string} videoId - YouTube video ID
 * @param {string} lang - Language code
 * @param {boolean|{preferAI?: boolean, isAI?: boolean}} [options] - Options or isAI flag
 * @returns {Promise<{segments: Array, source: string, language: string, trackLanguage?: string, publishedAt: number, key: string} | null>}
 */
export async function getTranscriptFromR2(bucket, videoId, lang, options = {}) {
    if (!bucket) return null;

    const cleanLang = normalizeLanguageCode(lang) || lang;
    const isAI = typeof options === 'boolean'
        ? options
        : Boolean(options?.preferAI || options?.isAI);
    const preferCachedAi = typeof options === 'object' && Boolean(options?.preferCachedAi);

    const primaryKey = getTranscriptKey(videoId, cleanLang, isAI || preferCachedAi);

    const fetchObject = async (key) => {
        try {
            const object = await bucket.get(key);
            if (!object) {
                log('R2 miss:', key);
                return null;
            }

            const data = await readTranscriptObject(object);
            if (!Array.isArray(data?.segments) || !data.segments.length ||
                data.segments.some(cue => typeof cue?.text !== 'string' ||
                    !Number.isFinite(cue.start) || cue.start < 0 ||
                    !Number.isFinite(cue.duration) || cue.duration < 0)) {
                log('R2 hit but empty:', key);
                return null;
            }

            const source = object.customMetadata?.source || data.source || 'r2';
            const language = normalizeLanguageCode(data.language || cleanLang);
            if (language !== cleanLang || contradictsNativeLanguage(data.segments, language)) {
                console.warn(JSON.stringify({ event: 'transcript_cache_language_rejected', videoId, language, source }));
                return null;
            }

            log('R2 hit:', key, `(${data.segments.length} segments)`);
            return {
                segments: data.segments,
                wordTimings: source === 'ai' && Array.isArray(data.wordTimings) ? data.wordTimings : undefined,
                source,
                language,
                trackLanguage: data.trackLanguage,
                publishedAt: Number.isFinite(data.timestamp) ? data.timestamp : 0,
                key
            };
        } catch (err) {
            console.error('[R2 Transcripts] Read error:', err.message);
            return null;
        }
    };

    // 1. Fetch primary target track (either .ai.json or .json)
    const primary = await fetchObject(primaryKey);
    if (primary) return primary;

    // 2. Fallback handling for backward compatibility with existing R2 objects:
    // If AI was requested, check if legacy .json holds a transcript with source === 'ai'
    if (isAI) {
        const legacyKey = getTranscriptKey(videoId, cleanLang, false);
        const legacy = await fetchObject(legacyKey);
        if (legacy && legacy.source === 'ai') {
            return legacy;
        }
    } else if (preferCachedAi) {
        const nativeKey = getTranscriptKey(videoId, cleanLang, false);
        const nativeFallback = await fetchObject(nativeKey);
        if (nativeFallback) {
            return nativeFallback;
        }
    } else {
        // If native was requested, but no native track exists in R2,
        // check if an AI track is available as fallback
        const aiKey = getTranscriptKey(videoId, cleanLang, true);
        const aiFallback = await fetchObject(aiKey);
        if (aiFallback) {
            return aiFallback;
        }
    }

    return null;
}

/**
 * Save transcript to R2 bucket
 * @param {R2Bucket} bucket - R2 bucket binding
 * @param {string} videoId - YouTube video ID
 * @param {string} lang - Language code
 * @param {Array} segments - Transcript segments
 * @param {string} source - Source of transcript (youtube, supadata, ai, etc.)
 * @param {object|null} guard - Optional AI job guard
 * @param {string|null} trackLanguage - Optional track language identifier
 * @param {Array|null} wordTimings - Optional provider word times on the video timeline
 */
export async function saveTranscriptToR2(bucket, videoId, lang, segments, source, guard = null, trackLanguage = null, wordTimings = null, gzip = false, compact = false) {
    if (!bucket || !videoId || !segments?.length) return false;

    const cleanLang = normalizeLanguageCode(lang) || lang;
    const isAI = source === 'ai';
    const key = getTranscriptKey(videoId, cleanLang, isAI);

    try {
        const conditional = guard || trackLanguage;
        const current = conditional ? await bucket.head(key) : null;
        if (guard && Number(current?.customMetadata?.jobCreatedAt || 0) > guard.createdAt) {
            throw new Error('Newer transcript exists');
        }
        if (trackLanguage && current?.customMetadata?.source === 'ai') return false;

        const data = {
            videoId,
            language: cleanLang,
            ...(trackLanguage ? { trackLanguage } : {}),
            ...(isAI && wordTimings?.length ? { wordTimings } : {}),
            segments,
            source,
            timestamp: Date.now()
        };

        const written = await putTranscriptObject(bucket, key, data, {
            ...(conditional ? { onlyIf: current ? { etagMatches: current.etag } : { etagDoesNotMatch: '*' } } : {}),
            httpMetadata: {
                contentType: 'application/json'
            },
            customMetadata: {
                source,
                ...(guard ? { jobId: guard.jobId, jobCreatedAt: String(guard.createdAt) } : {}),
                segmentCount: String(segments.length),
                timestamp: String(Date.now())
            }
        }, gzip, compact);

        if (guard && written === null) throw new Error('Transcript changed during ingestion');
        if (conditional && written === null) return false;
        log('R2 save success:', key, `(${segments.length} segments)`);
        return true;
    } catch (err) {
        console.error('[R2 Transcripts] Write error:', err.message);
        return false;
    }
}
