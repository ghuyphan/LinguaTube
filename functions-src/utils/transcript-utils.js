/**
 * Transcript cleaning utilities for Cloudflare Functions
 * Handles deduplication, merging, and timing fixes for YouTube and Whisper transcripts
 */

// Minimum gap between cues to consider them separate (in seconds)
const MIN_CUE_GAP = 0.5;
// Minimum duration for a cue (in seconds)
const MIN_CUE_DURATION = 0.5;
// Maximum duration for a single cue (prevents overly long subtitles, standard 5s)
const MAX_CUE_DURATION = 5.0;

/**
 * Clean cue text: decode HTML entities, strip tags, and remove sound annotations
 * @param {string} rawText
 * @returns {string}
 */
export function cleanCueText(rawText) {
    if (!rawText || typeof rawText !== 'string') return '';
    return rawText
        .replace(/<[^>]+>/g, '') // Strip HTML/VTT tags
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&nbsp;/g, ' ')
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
        .replace(/\[(?:Music|音楽|Applause|Laughter|Musique|Música)\]/gi, '')
        .replace(/[♪♫♬♩]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Clean transcript segments:
 * 1. Clean cue text & entities
 * 2. Sort by start time
 * 3. Remove duplicates at same timestamp
 * 4. Merge overlapping/similar segments
 * 5. Filter out invalid/empty segments
 * 6. Split overly long run-on segments at sentence, discourse, and length boundaries
 * 7. Apply proper timing without overlaps
 * 
 * @param {Array<{text: string, start: number, duration: number}>} segments - Raw transcript segments
 * @returns {Array<{text: string, start: number, duration: number}>} Cleaned segments
 */
export function cleanTranscriptSegments(segments) {
    if (!segments?.length) return [];

    // Step 1: Clean cue text
    const textCleaned = segments.map(seg => ({
        ...seg,
        text: cleanCueText(seg.text)
    })).filter(seg => seg.text.length > 0);

    // Step 2: Sort by start time
    const sorted = [...textCleaned].sort((a, b) => a.start - b.start);

    // Step 3: Group segments at same/very close timestamps
    const grouped = groupByTimestamp(sorted);

    // Step 4: Pick best segment from each group & merge overlaps
    const merged = mergeGroups(grouped);

    // Step 5: Filter out invalid segments
    const filtered = merged.filter(seg => seg.text?.trim().length > 0);

    // Step 6: Split run-on speech segments into natural subtitle chunks (3-tier)
    const splitSegments = splitRunOnSegments(filtered);

    // Step 7: Apply sticky timing with caps and overlap prevention
    return applyTiming(splitSegments);
}

/**
 * Group segments that start at the same time (within MIN_CUE_GAP)
 */
function groupByTimestamp(segments) {
    const groups = [];
    let currentGroup = [];
    let groupStart = -1;

    for (const seg of segments) {
        if (groupStart === -1 || Math.abs(seg.start - groupStart) <= MIN_CUE_GAP) {
            currentGroup.push(seg);
            if (groupStart === -1) groupStart = seg.start;
        } else {
            if (currentGroup.length > 0) {
                groups.push(currentGroup);
            }
            currentGroup = [seg];
            groupStart = seg.start;
        }
    }

    if (currentGroup.length > 0) {
        groups.push(currentGroup);
    }

    return groups;
}

/**
 * Pick best segment from each timestamp group (no cross-group merging)
 */
function mergeGroups(groups) {
    const result = [];

    for (const group of groups) {
        if (group.length === 1) {
            result.push({ ...group[0] });
            continue;
        }

        // Multiple segments at same timestamp - pick the best one (longest text)
        const best = group.reduce((a, b) => {
            const scoreA = (a.text?.trim().length || 0) + (a.duration * 10);
            const scoreB = (b.text?.trim().length || 0) + (b.duration * 10);
            return scoreB > scoreA ? b : a;
        });

        result.push({ ...best });
    }

    return result;
}

// Regex constants for 3-tier splitting
const CJK_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9f\uac00-\ud7af]/;
const CJK_MAJOR_PUNCT_REGEX = /(?<=[。！？!?\n])\s*/;
const LATIN_MAJOR_PUNCT_REGEX = /(?<=[.!?\n])\s+/;
const CJK_MINOR_PUNCT_REGEX = /(?<=[、，,;；:：])\s*/;
const LATIN_MINOR_PUNCT_REGEX = /(?<=[,;:])\s+/;
// Level 2: CJK discourse / clause connectors (lookahead split)
const CJK_DISCOURSE_REGEX = /(?=(?:而且|但是|所以|然后|如果|因为|就是|可是|不过|虽然|那么|首先|第二|就算|终于|这样子|对我来说|另外|其实|总之|只要|比如|けど|から|ので|のに|そして|しかし|また|だから|ただし))/;
const JA_PARTICLE_REGEX = /(?<=[はがをにでへとからまで])(?=[^\s])/;

function packParts(segments, maxLen, separator = '') {
    const parts = [];
    let buf = '';
    for (const seg of segments) {
        if (buf && (buf.length + separator.length + seg.length > maxLen)) {
            parts.push(buf);
            buf = seg;
        } else {
            buf = buf ? `${buf}${separator}${seg}` : seg;
        }
    }
    if (buf) parts.push(buf);
    return parts;
}

function chunkByLength(text, isCJK, maxLen) {
    if (!text || text.length <= maxLen) return [text];
    if (isCJK) {
        const chunks = [];
        const targetLen = Math.min(maxLen, 22);
        let rem = text;
        while (rem.length > targetLen) {
            const spaceIdx = rem.lastIndexOf(' ', targetLen);
            const cutIdx = spaceIdx > 12 ? spaceIdx : targetLen;
            chunks.push(rem.slice(0, cutIdx).trim());
            rem = rem.slice(cutIdx).trim();
        }
        if (rem.length > 0) chunks.push(rem);
        return chunks.length > 0 ? chunks : [text];
    }
    const chunks = packParts(text.split(/\s+/), maxLen, ' ');
    return chunks.length > 0 ? chunks : [text];
}

/**
 * Sub-chunk a piece of text that has no punctuation using discourse markers or length boundaries.
 * Guarantees every resulting part respects maxLen unless a single unbroken token exceeds it.
 * @param {string} text
 * @param {boolean} isCJK
 * @param {number} maxLen
 * @returns {string[]}
 */
function chunkUnpunctuatedText(text, isCJK, maxLen) {
    if (!text || text.length <= maxLen) return [text];

    if (isCJK) {
        const discourseParts = text.split(CJK_DISCOURSE_REGEX).map(p => p.trim()).filter(Boolean);
        const stage1 = discourseParts.length > 1 ? packParts(discourseParts, maxLen) : [text];
        const stage2 = [];
        for (const piece of stage1) {
            if (piece.length <= maxLen) {
                stage2.push(piece);
                continue;
            }
            const particleParts = piece.split(JA_PARTICLE_REGEX).map(p => p.trim()).filter(Boolean);
            const packed = particleParts.length > 1 ? packParts(particleParts, maxLen) : [piece];
            for (const sub of packed) {
                stage2.push(...chunkByLength(sub, true, maxLen));
            }
        }
        return stage2.length > 0 ? stage2 : [text];
    }

    return chunkByLength(text, false, maxLen);
}

/**
 * Intelligently split overly long run-on speech segments into natural sentence cues (3-tier)
 * @param {Array<{text: string, start: number, duration: number}>} segments
 * @returns {Array<{text: string, start: number, duration: number}>}
 */
export function splitRunOnSegments(segments) {
    if (!segments?.length) return [];

    const result = [];
    for (const segment of segments) {
        const text = segment.text?.trim() || '';
        if (!text) continue;

        const isCJK = CJK_REGEX.test(text);
        const maxLen = isCJK ? 22 : 48;

        // If short enough and duration reasonable, keep as-is
        if (text.length <= maxLen && segment.duration <= 4.5) {
            result.push({
                ...segment,
                text
            });
            continue;
        }

        // Tier 1: Major sentence boundaries
        const majorParts = isCJK
            ? text.split(CJK_MAJOR_PUNCT_REGEX).map(p => p.trim()).filter(Boolean)
            : text.split(LATIN_MAJOR_PUNCT_REGEX).map(p => p.trim()).filter(Boolean);

        // Tier 2: Commas & clauses
        const refinedParts = [];
        for (const p of (majorParts.length > 0 ? majorParts : [text])) {
            if (p.length > maxLen) {
                const subParts = isCJK
                    ? p.split(CJK_MINOR_PUNCT_REGEX).map(s => s.trim()).filter(Boolean)
                    : p.split(LATIN_MINOR_PUNCT_REGEX).map(s => s.trim()).filter(Boolean);
                if (subParts.length > 1) {
                    refinedParts.push(...subParts);
                } else {
                    refinedParts.push(p);
                }
            } else {
                refinedParts.push(p);
            }
        }

        // Tier 3: Unpunctuated CJK discourse & length fallback
        const finalParts = [];
        for (const part of (refinedParts.length > 0 ? refinedParts : [text])) {
            if (part.length > maxLen) {
                finalParts.push(...chunkUnpunctuatedText(part, isCJK, maxLen));
            } else {
                finalParts.push(part);
            }
        }

        if (finalParts.length <= 1) {
            result.push({
                ...segment,
                text: finalParts[0] || text
            });
            continue;
        }

        // Proportionally interpolate timestamps based on character count
        const totalChars = finalParts.reduce((sum, p) => sum + p.length, 0);
        if (totalChars === 0) {
            result.push(segment);
            continue;
        }

        const totalDuration = segment.duration || (MIN_CUE_DURATION * finalParts.length);
        const segmentEnd = segment.start + totalDuration;
        // Scale proportionally inside [segment.start, segmentEnd] so split cues never overshoot
        // the next segment's start time and invert monotonic ordering.
        const rawDurations = finalParts.map(part =>
            Math.max(0.05, totalDuration * (part.length / totalChars))
        );
        const rawSum = rawDurations.reduce((sum, d) => sum + d, 0);
        const scale = rawSum > 0 ? totalDuration / rawSum : 1;

        let currentStart = segment.start;
        for (let i = 0; i < finalParts.length; i++) {
            const part = finalParts[i];
            const isLast = i === finalParts.length - 1;
            const partDuration = isLast
                ? Math.max(0.05, segmentEnd - currentStart)
                : Math.max(0.05, rawDurations[i] * scale);

            result.push({
                text: part,
                start: Math.round(currentStart * 100) / 100,
                duration: Math.round(Math.min(partDuration, MAX_CUE_DURATION) * 100) / 100
            });

            currentStart = Math.min(segmentEnd, currentStart + partDuration);
        }
    }

    return result;
}

/**
 * Apply sticky timing with duration caps without cue overlapping
 */
function applyTiming(segments) {
    return segments.map((segment, index) => {
        let duration;

        if (index < segments.length - 1) {
            // Sticky: extend to next segment's start time, but cap it
            const nextStart = segments[index + 1].start;
            const gap = nextStart - segment.start;
            if (gap > 0) {
                duration = Math.min(gap, MAX_CUE_DURATION);
            } else {
                duration = MIN_CUE_DURATION;
            }
        } else {
            // Last segment: use actual duration capped
            duration = Math.min(segment.duration, MAX_CUE_DURATION);
        }

        // Ensure minimum duration, but never exceed nextStart if gap is positive
        if (index < segments.length - 1) {
            const nextStart = segments[index + 1].start;
            const gap = nextStart - segment.start;
            if (gap > 0 && duration > gap) {
                duration = gap;
            }
        }

        if (duration < 0.3) {
            duration = 0.3;
        }

        return {
            text: segment.text.trim(),
            start: segment.start,
            duration: Math.round(duration * 100) / 100
        };
    });
}

const LANGUAGE_ALIASES = Object.assign(Object.create(null), {
    ja: 'ja', japanese: 'ja', jpn: 'ja', jp: 'ja',
    ko: 'ko', korean: 'ko', kor: 'ko', kr: 'ko',
    zh: 'zh', chinese: 'zh', cmn: 'zh', mandarin: 'zh', yue: 'zh', zho: 'zh', chi: 'zh', cn: 'zh',
    en: 'en', english: 'en', eng: 'en',
    ru: 'ru', russian: 'ru', rus: 'ru',
    vi: 'vi', vietnamese: 'vi', vie: 'vi', vn: 'vi'
});

/**
 * Normalize language codes from Gladia or external providers to canonical 2-letter codes
 * (e.g. 'cmn', 'mandarin', 'chinese', 'zh-CN' -> 'zh')
 * @param {string} lang
 * @returns {string}
 */
export function normalizeLanguageCode(lang) {
    if (!lang || typeof lang !== 'string') return '';
    const clean = lang.trim().toLowerCase().split('-')[0].split('_')[0];
    return LANGUAGE_ALIASES[clean] || clean;
}

export const SCRIPT_REGEX = Object.freeze({
    kana: /[\u3040-\u309F\u30A0-\u30FF]/u,
    hangul: /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/u,
    han: /[\u4E00-\u9FFF]/u,
    bopomofo: /[\u3100-\u312F]/u,
    cyrillic: /[\u0400-\u04FF]/u,
    latin: /[a-zA-Z]/,
    vietnameseSpecific: /[ăđơưĂĐƠƯảãạằắẳẵặầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộờớởỡợùúủũụừứửữựỷỹỵ]/i,
    vietnameseAny: /[àáèéìíòóùúýăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵđảãạ]/iu,
    nonLatin: /[\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/u,
    otherNonTarget: /[\u0400-\u04FF\u0600-\u06FF\u0E00-\u0E7F\u0900-\u097F]/u,
});

const NATIVE_SCRIPTS = {
    ja: /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/u,
    zh: /[\u4E00-\u9FFF\u3100-\u312F]/u,
    ko: /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\u4E00-\u9FFF]/u,
    vi: SCRIPT_REGEX.vietnameseAny,
    ru: SCRIPT_REGEX.cyrillic,
};

const ENGLISH_FUNCTION_WORDS_REGEX = /\b(?:the|you|your|and|with|this|that|were|have|never|know|what|when|want|will|are|don't|we're|gonna)\b/g;

function sampleCueTexts(segments, maxSamples = 32) {
    if (!Array.isArray(segments) || !segments.length) return [];
    const count = Math.min(segments.length, maxSamples);
    const texts = [];
    for (let i = 0; i < count; i++) {
        const index = Math.floor(i * (segments.length - 1) / Math.max(count - 1, 1));
        const cue = cleanCueText(segments[index]?.text?.slice?.(0, 512));
        if (cue) texts.push(cue);
    }
    return texts;
}

// Reject clear script/language contradictions (including non-Latin or Vietnamese saved under 'en').
// Short, romanized, and mixed tracks without strong contradiction stay inconclusive.
export function contradictsNativeLanguage(segments, language) {
    const normLang = normalizeLanguageCode(language);
    if (!Array.isArray(segments) || !segments.length) return false;
    const cues = sampleCueTexts(segments);
    if (!cues.length) return false;

    if (normLang === 'en') {
        let alphabeticCues = 0;
        let englishWordCues = 0;
        let foreignScriptCues = 0;
        let foreignChars = 0;
        let latinChars = 0;
        for (const cue of cues) {
            if (!/\p{L}/u.test(cue)) continue;
            alphabeticCues++;
            if (ENGLISH_FUNCTION_WORDS_REGEX.test(cue.toLowerCase())) englishWordCues++;
            ENGLISH_FUNCTION_WORDS_REGEX.lastIndex = 0;
            const cueForeign = cue.match(new RegExp(`${SCRIPT_REGEX.nonLatin.source}|${SCRIPT_REGEX.vietnameseSpecific.source}`, 'gu'));
            const cueLatin = cue.match(/[a-zA-Z]/g);
            if (cueForeign?.length) {
                foreignScriptCues++;
                foreignChars += cueForeign.length;
            }
            if (cueLatin?.length) latinChars += cueLatin.length;
        }
        return alphabeticCues > 0 &&
            foreignScriptCues >= Math.max(1, Math.ceil(alphabeticCues * 0.4)) &&
            (foreignScriptCues > englishWordCues || foreignChars * 2 >= Math.max(latinChars, 40));
    }

    if (!Object.hasOwn(NATIVE_SCRIPTS, normLang)) return false;
    const expectedScript = NATIVE_SCRIPTS[normLang];
    const englishWords = new Set();
    let englishCues = 0;
    let alphabeticCues = 0;
    let conflictingCues = 0;

    for (const cue of cues) {
        if (!/\p{L}/u.test(cue)) continue;
        alphabeticCues++;
        const matchesExpected = normLang === 'zh'
            ? expectedScript.test(cue) && !SCRIPT_REGEX.kana.test(cue) && !SCRIPT_REGEX.hangul.test(cue)
            : expectedScript.test(cue);
        if (matchesExpected) return false;

        if (SCRIPT_REGEX.nonLatin.test(cue)) conflictingCues++;
        const words = cue.toLowerCase().match(ENGLISH_FUNCTION_WORDS_REGEX);
        if (words) {
            englishCues++;
            for (const word of words) englishWords.add(word);
        }
    }
    if (englishCues >= 3 && englishWords.size >= 5) return true;
    return alphabeticCues >= 2 && conflictingCues >= Math.ceil(alphabeticCues * 0.6);
}

/** Infer dominant transcript language directly from segment character scripts. */
export function inferTranscriptScriptLanguage(segments) {
    const cues = sampleCueTexts(segments);
    let alphabetic = 0, hangul = 0, kana = 0, han = 0, vi = 0, cyrillic = 0, latin = 0;
    let hanChars = 0, latinChars = 0;
    for (const cue of cues) {
        if (!/\p{L}/u.test(cue)) continue;
        alphabetic++;
        if (SCRIPT_REGEX.hangul.test(cue)) hangul++;
        if (SCRIPT_REGEX.kana.test(cue)) kana++;
        if (SCRIPT_REGEX.han.test(cue) && !SCRIPT_REGEX.kana.test(cue) && !SCRIPT_REGEX.hangul.test(cue)) {
            han++;
            hanChars += (cue.match(/[\u4E00-\u9FFF]/gu) || []).length;
        }
        if (SCRIPT_REGEX.vietnameseSpecific.test(cue)) vi++;
        if (SCRIPT_REGEX.cyrillic.test(cue)) cyrillic++;
        if (SCRIPT_REGEX.latin.test(cue) && !SCRIPT_REGEX.nonLatin.test(cue) && !SCRIPT_REGEX.vietnameseSpecific.test(cue)) {
            latin++;
            latinChars += (cue.match(/[a-zA-Z]/g) || []).length;
        }
    }
    if (!alphabetic) return null;
    if (hangul > 0 && hangul >= kana) return 'ko';
    if (kana > 0) return 'ja';
    if (han > 0 && (han >= latin || hanChars * 2 >= latinChars)) return 'zh';
    if (vi > 0 && vi * 3 >= alphabetic) return 'vi';
    if (cyrillic > 0 && cyrillic >= latin) return 'ru';
    if (latin > 0) return 'en';
    return null;
}

/**
 * Resolve final AI transcript language: trust provider detection unless the transcribed
 * segment script contradicts it (e.g. Gladia labeling Chinese lyrics as 'en').
 */
export function resolveIngestedLanguage(segments, detectedLang, requestedLang) {
    const normDetected = normalizeLanguageCode(detectedLang);
    const normRequested = normalizeLanguageCode(requestedLang);
    if (normDetected && !contradictsNativeLanguage(segments, normDetected)) {
        return normDetected;
    }
    if (normRequested && !contradictsNativeLanguage(segments, normRequested)) {
        return normRequested;
    }
    return inferTranscriptScriptLanguage(segments) || normRequested || normDetected;
}

const NO_SPACE_CJK_CHAR = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9f]/;
const CLOSING_PUNCT_START = /^[,.;:!?。、！？，；：」』”"')\]}]/;
const OPENING_PUNCT_END = /[「『“"(\[{]$/;

function parseFiniteTime(value) {
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && value.trim() !== '') return Number(value);
    return NaN;
}

function needsSpaceBetween(prevText, nextText, spaced) {
    if (!prevText) return false;
    if (typeof spaced === 'boolean') return spaced;
    if (CLOSING_PUNCT_START.test(nextText) || OPENING_PUNCT_END.test(prevText)) return false;
    return !(NO_SPACE_CJK_CHAR.test(prevText[prevText.length - 1]) && NO_SPACE_CJK_CHAR.test(nextText[0]));
}

/**
 * Group a word timing stream into readable subtitle cues with boundaries locked to word timestamps.
 * Shared by ElevenLabs Scribe and Gladia v2 word-level transcription outputs.
 *
 * @param {Array<{text?: string, word?: string, start: number, end: number, spaced?: boolean}>} words
 * @returns {{ segments: Array<{start: number, duration: number, text: string}>, wordTimings: Array<{text: string, start: number, end: number}> }}
 */
export function buildSegmentsFromWords(words) {
    const segments = [];
    const wordTimings = [];
    if (!Array.isArray(words) || words.length === 0) {
        return { segments, wordTimings };
    }

    let cue = null;
    const flush = () => {
        if (cue) {
            segments.push({
                start: cue.start,
                duration: Math.max(0.1, cue.end - cue.start),
                text: cue.text
            });
        }
        cue = null;
    };

    for (const word of words) {
        const rawText = typeof word?.text === 'string' ? word.text : (typeof word?.word === 'string' ? word.word : '');
        const text = rawText.trim();
        const start = parseFiniteTime(word?.start);
        const end = parseFiniteTime(word?.end);
        if (!text || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start) continue;

        wordTimings.push({ text, start, end });

        if (cue) {
            const maxChars = NO_SPACE_CJK_CHAR.test(cue.text) ? 32 : 72;
            const sepLen = needsSpaceBetween(cue.text, text, word.spaced) ? 1 : 0;
            if (start - cue.end >= 0.8 || end - cue.start > 6 || cue.text.length + sepLen + text.length > maxChars) {
                flush();
            }
        }
        if (!cue) cue = { start, end, text: '' };
        cue.text += (needsSpaceBetween(cue.text, text, word.spaced) ? ' ' : '') + text;
        cue.end = Math.max(cue.end, end);

        if (/[。！？.!?][」』”"]?$/.test(text)) flush();
    }
    flush();

    return { segments, wordTimings };
}

/**
 * Extract normalized word timings from the primary populated source in a Gladia v2 payload.
 * Picks the first source containing valid words to avoid double-counting across utterances/sentences.
 *
 * @param {Object} resultData
 * @returns {Array<{text: string, start: number, end: number}>}
 */
export function extractGladiaWordTimings(resultData) {
    if (!resultData) return [];

    const res = resultData.result || resultData.payload?.result || resultData;
    const transcription = res.transcription || {};
    const wordSources = [
        transcription.utterances,
        transcription.sentences,
        res.sentences?.results,
        res.sentences,
        res.utterances
    ];

    for (const source of wordSources) {
        if (!Array.isArray(source) || source.length === 0) continue;
        const collected = [];
        for (const item of source) {
            if (!Array.isArray(item?.words)) continue;
            for (const w of item.words) {
                const rawText = typeof w?.word === 'string' ? w.word : (typeof w?.text === 'string' ? w.text : '');
                const text = rawText.trim();
                const start = parseFiniteTime(w?.start);
                const end = parseFiniteTime(w?.end);
                if (!text || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start) continue;
                collected.push({ text, start, end });
            }
        }
        if (collected.length > 0) return collected;
    }

    return [];
}

/**
 * Extract segments and optional wordTimings from a Gladia v2 payload.
 * When per-word timestamps are present, groups cues directly from words so cue boundaries
 * remain locked to wordTimings; otherwise falls back to sentence/utterance extraction.
 *
 * @param {Object} resultData
 * @returns {{ segments: Array<{start: number, duration: number, text: string}>, wordTimings: Array<{text: string, start: number, end: number}> | undefined }}
 */
export function extractGladiaResult(resultData) {
    const words = extractGladiaWordTimings(resultData);
    if (words.length > 0) {
        return buildSegmentsFromWords(words);
    }
    return {
        segments: extractGladiaSegments(resultData),
        wordTimings: undefined
    };
}

/**
 * Robustly extract segments from Gladia v2 response schemas.
 * Gladia V2 returns `item.sentence` for semantic sentences (not `item.text`),
 * and `item.text` for standard utterances.
 * 
 * Handles result.transcription.sentences, result.sentences,
 * result.sentences.results, result.transcription.utterances,
 * result.utterances, and subtitles.
 * 
 * @param {Object} resultData - Raw Gladia response or webhook payload
 * @returns {Array<{id: number, text: string, start: number, duration: number}>}
 */
export function extractGladiaSegments(resultData) {
    if (!resultData) return [];

    const res = resultData.result || resultData.payload?.result || resultData;
    const transcription = res.transcription || {};

    let rawItems = [];

    if (Array.isArray(transcription.sentences) && transcription.sentences.length > 0) {
        rawItems = transcription.sentences;
    } else if (Array.isArray(res.sentences) && res.sentences.length > 0) {
        rawItems = res.sentences;
    } else if (Array.isArray(res.sentences?.results) && res.sentences.results.length > 0) {
        rawItems = res.sentences.results;
    } else if (Array.isArray(transcription.utterances) && transcription.utterances.length > 0) {
        rawItems = transcription.utterances;
    } else if (Array.isArray(res.utterances) && res.utterances.length > 0) {
        rawItems = res.utterances;
    } else if (Array.isArray(transcription.subtitles) && transcription.subtitles.length > 0) {
        rawItems = transcription.subtitles;
    } else if (Array.isArray(res.subtitles) && res.subtitles.length > 0) {
        rawItems = res.subtitles;
    }

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
        const fullText = transcription.full_transcript || res.full_transcript;
        if (typeof fullText === 'string' && fullText.trim()) {
            return [{
                id: 0,
                text: fullText.trim(),
                start: 0,
                duration: 5.0
            }];
        }
        return [];
    }

    return rawItems.map((item, index) => {
        // Gladia sentences use item.sentence; utterances use item.text; fallback to item.transcript
        const text = (item.sentence || item.text || item.transcript || '').trim();
        const start = typeof item.start === 'number' ? item.start : (parseFloat(item.start) || 0);
        const end = typeof item.end === 'number' ? item.end : (parseFloat(item.end) || (start + (parseFloat(item.duration) || 2)));
        const duration = Math.max(0.5, end - start);

        return {
            id: index,
            text,
            start: Math.round(start * 100) / 100,
            duration: Math.round(duration * 100) / 100
        };
    }).filter(s => s.text.length > 0);
}

/**
 * Extract detected language code from Gladia v2 response
 * @param {Object} resultData 
 * @param {string} defaultLang 
 * @returns {string}
 */
export function extractGladiaDetectedLanguage(resultData, defaultLang = 'ja') {
    if (!resultData) return defaultLang;
    const res = resultData.result || resultData.payload?.result || resultData;
    const transcription = res.transcription || {};

    const rawLang = transcription.languages?.[0] ||
                    res.languages?.[0] ||
                    transcription.language ||
                    res.language ||
                    defaultLang;

    return normalizeLanguageCode(rawLang) || defaultLang;
}

/**
 * Adjust availableLanguages to ensure accurate partitioning between native and AI tracks.
 * When a transcript has source 'ai', its language MUST be in ai and NOT in native.
 *
 * @param {{ native?: string[], ai?: string[] } | null | undefined} availableLanguages
 * @param {string} language
 * @param {string} source - e.g. 'ai', 'supadata', 'youtube'
 * @returns {{ native: string[], ai: string[] }}
 */
export function adjustAvailableLanguages(availableLanguages, language, source) {
    const norm = normalizeLanguageCode(language);
    const currentNative = (availableLanguages?.native || []).map(normalizeLanguageCode).filter(Boolean);
    const currentAi = (availableLanguages?.ai || []).map(normalizeLanguageCode).filter(Boolean);

    if (!norm) {
        return {
            native: Array.from(new Set(currentNative)),
            ai: Array.from(new Set(currentAi))
        };
    }

    if (source === 'ai') {
        return {
            native: Array.from(new Set(currentNative)),
            ai: Array.from(new Set([...currentAi, norm]))
        };
    }

    return {
        native: Array.from(new Set([...currentNative, norm])),
        ai: Array.from(new Set(currentAi))
    };
}


