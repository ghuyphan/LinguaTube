import { putTranscriptObject, readTranscriptObject } from '../data/transcript-r2.js';
/**
 * R2 Translation Cache Utilities
 * Provides read/write operations for dual subtitle translations in R2
 * 
 * Object key format: translations/{videoId}/{sourceLang}-{targetLang}.json
 * 
 * D1 Migration Required:
 * -----------------------
 * CREATE TABLE IF NOT EXISTS translation_meta (
 *     video_id TEXT NOT NULL,
 *     source_lang TEXT NOT NULL,
 *     target_lang TEXT NOT NULL,
 *     segment_count INTEGER,
 *     created_at INTEGER DEFAULT (strftime('%s', 'now')),
 *     PRIMARY KEY (video_id, source_lang, target_lang)
 * );
 */

import { SCRIPT_REGEX } from './transcript-utils.js';

const DEBUG = false;
const log = (...args) => DEBUG && console.log('[R2 Translations]', ...args);

// Cache configuration
const CACHE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
const CACHE_VERSION = '2';

// Single source of truth for Edge translation target languages
export const SUPPORTED_TRANSLATION_TARGETS = Object.freeze([
    'ja', 'zh', 'ko', 'en', 'vi', 'ru', 'de', 'es', 'fr'
]);

// Excludes strictly Vietnamese letters while allowing French/Spanish/German diacritics (â/ê/ô/é/ä/ö/ü/ñ)
const STRICTLY_VIETNAMESE_REGEX = /[ăằắẳẵặầấẩẫậềếểễệồốổỗộơờớởỡợưừứửữựđảãạẻẽẹỉĩịỏõọủũụỷỹỵ]/iu;
const isWesternLatin = text =>
    SCRIPT_REGEX.latin.test(text) && !SCRIPT_REGEX.nonLatin.test(text) && !STRICTLY_VIETNAMESE_REGEX.test(text);

// Script checks only: enough to reject a cache written in another target language.
const TARGET_SCRIPT = {
    ja: text => SCRIPT_REGEX.kana.test(text) || SCRIPT_REGEX.han.test(text),
    zh: text => SCRIPT_REGEX.han.test(text) && !SCRIPT_REGEX.kana.test(text),
    ko: text => SCRIPT_REGEX.hangul.test(text),
    ru: text => SCRIPT_REGEX.cyrillic.test(text),
    en: text => SCRIPT_REGEX.latin.test(text) && !SCRIPT_REGEX.vietnameseAny.test(text) && !SCRIPT_REGEX.nonLatin.test(text),
    de: isWesternLatin,
    es: isWesternLatin,
    fr: isWesternLatin
};

/** True unless most translated segments are written in a script other than tgtLang's. */
export function translationsMatchLanguage(segments, tgtLang) {
    const texts = segments
        .map(seg => typeof seg === 'string' ? seg : seg?.translation)
        .filter(text => typeof text === 'string' && /\p{L}/u.test(text));
    if (!texts.length) return true;
    if (tgtLang === 'vi') {
        const isPureLatin = text => SCRIPT_REGEX.latin.test(text) && !SCRIPT_REGEX.nonLatin.test(text);
        return texts.filter(isPureLatin).length >= texts.length * 0.7 &&
            texts.filter(text => SCRIPT_REGEX.vietnameseAny.test(text)).length >= texts.length * 0.2;
    }
    const matches = TARGET_SCRIPT[tgtLang];
    return !matches || texts.filter(matches).length >= texts.length * 0.7;
}

// ============================================================================
// D1 Metadata Functions
// ============================================================================

/**
 * Record that a translation exists (for fast lookups without R2)
 * @param {D1Database} db - D1 database binding
 * @param {string} videoId - YouTube video ID
 * @param {string} srcLang - Source language code
 * @param {string} tgtLang - Target language code
 * @param {number} segmentCount - Number of translated segments
 */
export async function recordTranslation(db, videoId, srcLang, tgtLang, segmentCount) {
    if (!db || !videoId || !srcLang || !tgtLang) return;

    try {
        await db.prepare(`
            INSERT OR REPLACE INTO translation_meta 
            (video_id, source_lang, target_lang, segment_count, created_at)
            VALUES (?, ?, ?, ?, strftime('%s', 'now'))
        `).bind(videoId, srcLang, tgtLang, segmentCount).run();

        log('D1 record saved:', videoId, `${srcLang}-${tgtLang}`);
    } catch (err) {
        console.error('[D1 Translations] recordTranslation error:', err.message);
    }
}

// ============================================================================
// Cache Freshness
// ============================================================================

/**
 * Check if cached translation is still fresh
 * @param {Object} cached - Cached translation object with timestamp
 * @param {number} maxAgeMs - Maximum age in milliseconds (default: 90 days)
 * @returns {boolean}
 */
export function isTranslationFresh(cached, maxAgeMs = CACHE_MAX_AGE_MS) {
    if (!cached?.timestamp) return false;
    return Date.now() - cached.timestamp < maxAgeMs;
}

// ============================================================================
// R2 Cache Operations
// ============================================================================

/**
 * Get cached translation from R2
 * @param {R2Bucket} bucket - R2 bucket binding
 * @param {string} videoId - YouTube video ID
 * @param {string} srcLang - Source language code
 * @param {string} tgtLang - Target language code
 * @returns {Promise<{segments: Array, source: string, timestamp: number} | null>}
 */
export async function getTranslation(bucket, videoId, srcLang, tgtLang) {
    if (!bucket || !videoId || !srcLang || !tgtLang) return null;

    const key = `translations/${videoId}/${srcLang}-${tgtLang}.json`;

    try {
        const object = await bucket.get(key);

        if (!object) {
            log('Cache miss:', key);
            return null;
        }

        const data = await readTranscriptObject(object);

        if (!data?.segments?.length) {
            log('Cache hit but empty:', key);
            return null;
        }

        // Check freshness - return null if stale (90 days)
        if (!isTranslationFresh(data)) {
            log('Cache stale:', key, `(age: ${Math.round((Date.now() - data.timestamp) / (24 * 60 * 60 * 1000))} days)`);
            return null;
        }

        // Invalidate poisoned caches where translations mirror source text or leak internal protocol tags
        if (Array.isArray(data.segments)) {
            data.segments.forEach(s => {
                if (s && typeof s.translation === 'string' && /<[\s]*\/?t\b/i.test(s.translation)) {
                    s.translation = null;
                }
            });
        }

        if (srcLang !== tgtLang) {
            const identicalCount = data.segments.filter(s => s && s.translation && s.text && s.translation.trim() === s.text.trim()).length;
            if (identicalCount > data.segments.length * 0.3) {
                log('Cache poisoned with untranslated text:', key);
                return null;
            }
            if (!translationsMatchLanguage(data.segments, tgtLang)) {
                log('Cache poisoned with another target language:', key);
                return null;
            }
            data.segments.forEach(s => {
                if (s && s.translation && s.text && s.translation.trim() === s.text.trim()) {
                    s.translation = null;
                }
            });
        }

        log('Cache hit:', key, `(${data.segments.length} segments)`);
        return {
            segments: data.segments,
            source: object.customMetadata?.source || 'lingva',
            timestamp: data.timestamp,
            quality: data.quality
        };

    } catch (err) {
        console.error('[R2 Translations] Read error:', err.message);
        return null;
    }
}

/**
 * Save translation to R2
 * @param {R2Bucket} bucket - R2 bucket binding
 * @param {string} videoId - YouTube video ID
 * @param {string} srcLang - Source language code
 * @param {string} tgtLang - Target language code
 * @param {Array} segments - Translated segments
 * @param {number} quality - Translation quality percentage (0-100)
 * @param {string} source - Translation provider (default: lingva)
 */
export async function saveTranslation(bucket, videoId, srcLang, tgtLang, segments, quality = 100, source = 'lingva', { requireCanonical = false, canonicalSegments = null, gzip = false, compact = false } = {}) {
    if (!bucket || !videoId || !segments?.length) return null;
    if (!translationsMatchLanguage(segments, tgtLang)) return null;

    const key = `translations/${videoId}/${srcLang}-${tgtLang}.json`;
    const now = Date.now();

    try {
        for (let attempt = 0; attempt < 5; attempt++) {
            // R2 ETag conditional writes protect against concurrent Read-Modify-Write races across requests/isolates.
            const existingObject = await bucket.get(key);
                const existingData = existingObject ? await readTranscriptObject(existingObject) : null;
                const cueKey = (seg, idx) => JSON.stringify([
                    Number.isFinite(seg?.start) ? Math.round(seg.start * 1000) : `idx:${idx}`,
                    seg?.text || ''
                ]);
                const matches = (known) => segments.every((seg, idx) => known.has(cueKey(seg, idx)));
                const loadCanon = async (suffix) => {
                    const obj = await bucket.get(`transcripts/${videoId}/${srcLang}${suffix}`);
                    const segs = obj ? (await readTranscriptObject(obj))?.segments : null;
                    return segs?.length ? { segs, known: new Set(segs.map(cueKey)) } : null;
                };
                let canon = Array.isArray(canonicalSegments) && canonicalSegments.length
                    ? { segs: canonicalSegments, known: new Set(canonicalSegments.map(cueKey)) }
                    : null;
                if (!canon) {
                    canon = await loadCanon('.json');
                    if (!canon || !matches(canon.known)) {
                        const aiCanon = await loadCanon('.ai.json');
                        if (aiCanon && matches(aiCanon.known)) canon = aiCanon;
                    }
                }
                const canonical = canon?.segs || null;
                if (requireCanonical && !canonical?.length) return null;
                const incoming = new Map(segments.map((seg, idx) => [cueKey(seg, idx), seg]));
                const base = canonical || (existingData?.segments?.length ? existingData.segments : segments);
                const known = canon?.known || new Set(base.map(cueKey));
                if ((canonical || existingData?.segments?.length) && !matches(known)) return null;
                const existingByCue = new Map();
                // Never merge into translations written for a different target language.
                const reusable = existingData?.segments?.length && translationsMatchLanguage(existingData.segments, tgtLang)
                    ? existingData.segments : [];
                for (const [idx, seg] of reusable.entries()) {
                    if (typeof seg?.translation === 'string' && seg.translation.trim()) {
                        existingByCue.set(cueKey(seg, idx), seg.translation.trim());
                    }
                }
                const finalSegments = base.map((seg, idx) => {
                    const next = incoming.get(cueKey(seg, idx));
                    let value = typeof next?.translation === 'string' ? next.translation.trim() : '';
                    if (/<[\s]*\/?t\b/i.test(value)) value = '';
                    const valid = value && (srcLang === tgtLang || value !== (seg.text || '').trim());
                    const existing = existingByCue.get(cueKey(seg, idx));
                    const cleanExisting = (existing && !/<[\s]*\/?t\b/i.test(existing)) ? existing : null;
                    return { ...seg, translation: (valid ? value : '') || cleanExisting || null };
                });
                const validCount = finalSegments.filter(s => typeof s.translation === 'string' && s.translation.trim() &&
                    (srcLang === tgtLang || s.translation.trim() !== (s.text || '').trim())).length;
                const computedQuality = finalSegments.length ? Math.round(validCount / finalSegments.length * 100) : quality;
                const data = { videoId, sourceLang: srcLang, targetLang: tgtLang, segments: finalSegments,
                    source, quality: computedQuality, timestamp: now };
                const saved = await putTranscriptObject(bucket, key, data, {
                    onlyIf: existingObject ? { etagMatches: existingObject.etag } : new Headers({ 'If-None-Match': '*' }),
                    httpMetadata: { contentType: 'application/json' },
                    customMetadata: { source, segmentCount: String(finalSegments.length), translatedCount: String(validCount),
                        timestamp: String(now), expiresAt: String(now + CACHE_MAX_AGE_MS), version: CACHE_VERSION }
                }, gzip, compact);
                if (saved === null) continue;
                return { segments: finalSegments, quality: computedQuality, validCount, totalCount: finalSegments.length };
            }
        console.warn('[R2 Translations] Conditional save contention exhausted');
        return null;
    } catch (err) {
        console.error('[R2 Translations] Write error:', err.message);
        return null;
    }
}


