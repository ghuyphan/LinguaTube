/**
 * Video Info D1/KV Helpers
 * Two-tier caching for video language discovery
 * 
 * Pattern:
 * - KV: Fast cache with 24hr TTL (temporary)
 * - D1: Persistent storage (video_languages, no_transcript_cache)
 */

import { normalizeMatchKey, rankVideos, rankRelatedVideos } from '../services/recommendation.service.js';
import { detectVideoCategory } from '../services/category.service.js';
import { inferSpokenLanguage, normalizePrimaryLanguage } from '../services/video-language.service.js';
import { normalizeLanguageCode } from '../utils/transcript-utils.js';
import { SUPPORTED_LEARNING_LANGUAGE_SET } from '../utils/utils.js';
import { playbackAvailability } from '../services/video-playback.service.js';
import { videoAssetPrefix } from './video-assets.js';
import { SimpleLRUCache } from '../utils/cache-manager.js';

// D1 cleanup threshold (7 days)
const NO_TRANSCRIPT_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

// Only public, verified catalog metadata is shared. Learner context and ranked
// responses are never retained here. Weak binding ownership isolates environments.
const recommendationCandidates = new WeakMap();
const dbsWithoutTagsColumn = new WeakSet();
const dbsWithoutCatalogIndex = new WeakSet();
const dbsWithoutSearchText = new WeakSet();
const videoViewDedupeCaches = new WeakMap();
const VIDEO_VIEW_DEDUPE_CACHE_SIZE = 2000;
const VIDEO_VIEW_DEDUPE_TTL_MS = 60 * 60 * 1000;
const VIDEO_VIEW_DEDUPE_RETENTION_DAYS = 3;
const RECOMMENDATION_CANDIDATE_TTL_MS = 15_000;
const EDGE_CANDIDATE_TTL_SECONDS = 60;
const MAX_RECOMMENDATION_CANDIDATE_KEYS = 20;
let candidateReadVersion = 0;
let catalogCacheEpoch = 0;

function invalidateRecommendationCache(db) {
    catalogCacheEpoch++;
    recommendationCandidates.delete(db);
}


// ============================================================================
// Video Languages (D1)
// ============================================================================

function parseLevelMap(raw) {
    try {
        const value = JSON.parse(raw || '{}');
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch { return {}; }
}

function readCatalogLevels(raw) {
    const levels = {};
    for (const [key, value] of Object.entries(parseLevelMap(raw))) {
        if (key.endsWith('_meta')) continue;
        const language = normalizeLanguageCode(key);
        if (!SUPPORTED_LEARNING_LANGUAGE_SET.has(language) && language !== 'overall') continue;
        if (levels[language] && key !== language) continue;
        const level = typeof value === 'string' ? value : value?.level || value?.tier;
        if (typeof level !== 'string' || !level.trim() || level.trim().toLowerCase() === 'null') continue;
        const tier = labelToTier(level) || 'intermediate';
        levels[language] = {
            ...(typeof value === 'string' ? { confidence: 0.8, method: 'metadata' } : value),
            level,
            tier,
            language,
            isProvisional: language === 'overall' || value?.isProvisional === true
                || (typeof value?.language === 'string' && normalizeLanguageCode(value.language) !== language)
        };
    }
    return levels;
}

/**
 * Parse and normalize a raw SQLite/D1 row from video_languages
 * @param {Object|null} row
 * @returns {Object|null}
 */
export function parseVideoLanguageRow(row) {
    if (!row) return null;

    const levels = readCatalogLevels(row.levels);

    let parsedTags = [];
    try {
        if (row.tags) parsedTags = JSON.parse(row.tags);
    } catch { }
    if (!Array.isArray(parsedTags)) parsedTags = [];

    return {
        availableLanguages: JSON.parse(row.available_languages || '[]'),
        subLanguages: JSON.parse(row.sub_languages || '[]'),
        aiLanguages: JSON.parse(row.ai_languages || '[]'),
        hasAutoCaptions: !!row.has_auto_captions,
        durationSeconds: row.duration_seconds,
        durationSource: row.duration_source || 'unverified',
        title: row.title,
        channel: row.channel,
        channelAvatar: row.channel_avatar || null,
        levels,
        category: row.category || 'general',
        categorySource: row.category_source || null,
        metadataSource: row.metadata_source || null,
        primaryLanguage: normalizePrimaryLanguage(row.primary_language),
        embedBlocked: !!row.embed_blocked,
        regionRestriction: row.region_restriction || null,
        tags: parsedTags,
        viewCount: Math.max(0, Math.trunc(Number(row.view_count) || 0))
    };
}

/**
 * Get video language info from D1
 * @param {D1Database} db
 * @param {string} videoId
 * @returns {Promise<{availableLanguages: string[], subLanguages: string[], hasAutoCaptions: boolean, durationSeconds: number, title: string, channel: string, levels: Record<string, string>} | null>}
 */
export async function getVideoLanguages(db, videoId) {
    if (!db || !videoId) return null;

    try {
        const row = await db.prepare(`
            SELECT * FROM video_languages WHERE video_id = ?
        `).bind(videoId).first();

        return parseVideoLanguageRow(row);
    } catch (err) {
        console.error('[VideoInfoDB] getVideoLanguages error:', err.message);
        return null;
    }
}

/**
 * Save video language info to D1
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string[]} languages - Available language codes (from YouTube)
 * @param {number} [duration] - Duration in seconds
 * @param {string} [title] - Video title
 * @param {string} [channel] - Channel name
 * @param {boolean} [hasAutoCaptions] - Whether video has auto-captions
 * @param {Record<string, string>} [levels] - Difficulty levels by language
 * @param {string} [channelAvatar] - Channel avatar URL
 * @param {string[]} [subLanguages] - Verified subtitle languages actually saved on our server
 * @param {string} [category] - Video category (anime_drama, music, news, conversation, vlog, education, general)
 * @param {string[]} [tags] - Extracted creator tags
 */
export async function saveVideoLanguages(db, videoId, languages, duration = null, title = null, channel = null, hasAutoCaptions = false, levels = null, channelAvatar = null, subLanguages = null, category = null, tags = null, assetGeneration = null) {
    if (!db || !videoId) return;

    try {
        const incomingLevels = levels || {};
        let existingSubLangs = [];
        let existingCategory = null;
        let existingTags = [];
        const existing = await getVideoLanguages(db, videoId);
        const resolvedTitle = (title && typeof title === 'string' && title.trim()) ? title.trim() : (existing?.title || null);
        const resolvedChannel = (channel && typeof channel === 'string' && channel.trim()) ? channel.trim() : (existing?.channel || null);
        const resolvedAvatar = channelAvatar || existing?.channelAvatar || null;

        // Missing public details are hydrated through the official metadata endpoint;
        // caption persistence must not trigger an unrelated oEmbed/scraping request.

        if (existing?.subLanguages?.length) {
            existingSubLangs = existing.subLanguages;
        }

        existingCategory = existing?.category;
        existingTags = existing?.tags || [];

        const mergedSubs = subLanguages !== null 
            ? Array.from(new Set([...existingSubLangs, ...subLanguages]))
            : existingSubLangs;

        const mergedTags = tags !== null
            ? Array.from(new Set([...existingTags, ...tags]))
            : existingTags;

        let resolvedCategory = category;
        if (!resolvedCategory || resolvedCategory === 'general') {
            if (existingCategory && existingCategory !== 'general') {
                resolvedCategory = existingCategory;
            } else {
                resolvedCategory = detectVideoCategory({
                    title: resolvedTitle || '',
                    channel: resolvedChannel || '',
                    tags: mergedTags
                });
            }
        }

function mergeJsonArraySql(column, emptyExpr = `video_languages.${column}`) {
    return `CASE
      WHEN excluded.${column} IS NULL OR excluded.${column} = '[]' THEN ${emptyExpr}
      WHEN video_languages.${column} IS NULL OR json_valid(video_languages.${column}) != 1 OR json_type(video_languages.${column}) != 'array' OR video_languages.${column} = '[]' THEN excluded.${column}
      ELSE (
        SELECT json_group_array(value) FROM (
          SELECT value FROM json_each(video_languages.${column})
          UNION ALL
          SELECT value FROM json_each(excluded.${column})
          WHERE value NOT IN (SELECT value FROM json_each(video_languages.${column}))
        )
      )
    END`;
}

        const cleanLanguages = Array.from(new Set((languages || []).filter(Boolean)));
        await db.prepare(`
            INSERT INTO video_languages 
            (video_id, available_languages, sub_languages, has_auto_captions, duration_seconds, title, channel, channel_avatar, levels, category, tags, created_at, updated_at)
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%s', 'now'), strftime('%s', 'now')
            WHERE ${assetGeneration == null ? '1' : `COALESCE((
                SELECT CASE WHEN embed_blocked=0 THEN asset_generation ELSE -1 END
                FROM video_languages WHERE video_id=?
            ),0)=?`}
            ON CONFLICT(video_id) DO UPDATE SET
              available_languages = ${mergeJsonArraySql('available_languages')},
              sub_languages = ${mergeJsonArraySql('sub_languages')},
              has_auto_captions = excluded.has_auto_captions,
              duration_seconds = CASE WHEN video_languages.duration_source IN ('client_player','youtube_data_api') THEN video_languages.duration_seconds ELSE COALESCE(excluded.duration_seconds, video_languages.duration_seconds) END,
              duration_source = CASE WHEN video_languages.duration_source IN ('client_player','youtube_data_api') OR excluded.duration_seconds IS NULL THEN video_languages.duration_source ELSE 'unverified' END,
              title = CASE WHEN video_languages.metadata_source='youtube_data_api' THEN video_languages.title ELSE COALESCE(excluded.title, video_languages.title) END,
              channel = CASE WHEN video_languages.metadata_source='youtube_data_api' THEN video_languages.channel ELSE COALESCE(excluded.channel, video_languages.channel) END,
              channel_avatar = COALESCE(excluded.channel_avatar, video_languages.channel_avatar),
              levels = json_patch(
                CASE WHEN json_valid(video_languages.levels) THEN video_languages.levels ELSE '{}' END,
                (SELECT json_group_object(incoming.key, json(excluded.levels -> incoming.key))
                 FROM json_each(excluded.levels) AS incoming
                 WHERE NOT EXISTS (
                    SELECT 1
                    FROM json_each(CASE WHEN json_valid(video_languages.levels) THEN video_languages.levels ELSE '{}' END) AS stored
                    WHERE stored.key = incoming.key
                 ))
              ),
              category = CASE WHEN video_languages.category_source IN ('manual','legacy') OR video_languages.metadata_source='youtube_data_api' THEN video_languages.category WHEN excluded.category IS NOT NULL AND excluded.category != 'general' THEN excluded.category ELSE COALESCE(video_languages.category, excluded.category, 'general') END,
              tags = CASE WHEN video_languages.metadata_source='youtube_data_api' THEN video_languages.tags ELSE (${mergeJsonArraySql('tags', "COALESCE(video_languages.tags, '[]')")}) END,
              updated_at = strftime('%s', 'now')
        `).bind(
            videoId,
            JSON.stringify(cleanLanguages),
            JSON.stringify(mergedSubs),
            hasAutoCaptions ? 1 : 0,
            duration,
            resolvedTitle,
            resolvedChannel,
            resolvedAvatar,
            JSON.stringify(incomingLevels),
            resolvedCategory || 'general',
            JSON.stringify(mergedTags),
            ...(assetGeneration == null ? [] : [videoId, assetGeneration])
        ).run();
        invalidateRecommendationCache(db);
    } catch (err) {
        console.error('[VideoInfoDB] saveVideoLanguages error:', err.message);
    }
}

/**
 * Update video category explicitly in D1
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string} category
 */
export async function saveVideoCategory(db, videoId, category, assetGeneration = null) {
    if (!db || !videoId || !category) return false;
    try {
        const result = await db.prepare(`
            UPDATE video_languages
            SET category = ?, category_source='manual', updated_at = strftime('%s', 'now')
            WHERE video_id = ?
            ${assetGeneration == null ? '' : 'AND asset_generation=? AND embed_blocked=0'}
        `).bind(category, videoId, ...(assetGeneration == null ? [] : [assetGeneration])).run();
        if (assetGeneration != null && !result.meta?.changes) return false;
        invalidateRecommendationCache(db);
        return true;
    } catch (err) {
        console.error('[VideoInfoDB] saveVideoCategory error:', err.message);
        return false;
    }
}

export async function markVideoEmbedBlocked(db, videoId, blocked = true, reason = null) {
    if (!db || !videoId) return false;
    const nextBlocked = blocked ? 1 : 0;
    const nextReason = blocked ? (reason || 'embed_disabled') : null;
    const nowMs = Date.now();
    try {
        const res = await db.prepare(`
            UPDATE video_languages
            SET embed_blocked = ?,
                embed_blocked_reason = ?,
                region_checked_at = MAX(COALESCE(region_checked_at, 0), ?)
            WHERE video_id = ?
              AND (embed_blocked != ? OR embed_blocked_reason IS NOT ?)
        `).bind(nextBlocked, nextReason, nowMs, videoId, nextBlocked, nextReason).run();
        const changed = (res.meta?.changes ?? 0) > 0;
        if (changed) invalidateRecommendationCache(db);
        return changed;
    } catch (err) {
        console.error('[VideoInfoDB] markVideoEmbedBlocked error:', err.message);
        return false;
    }
}

/**
 * Add a verified transcript language to sub_languages in D1 (merges & deduplicates)
 * Supports multiple languages (e.g. ["en", "ja"])
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string} lang
 */
async function appendLanguageColumn(db, videoId, column, lang, assetGeneration = null) {
    if (!db || !videoId || !lang) return;
    if (column !== 'sub_languages' && column !== 'ai_languages') return;
    const cleanLang = normalizeLanguageCode(lang);
    if (!cleanLang) return;

    try {
        for (let attempt = 0; attempt < 3; attempt++) {
            const row = await db.prepare(`
                SELECT ${column} FROM video_languages WHERE video_id = ?
                ${assetGeneration == null ? '' : 'AND asset_generation=? AND embed_blocked=0'}
            `).bind(videoId, ...(assetGeneration == null ? [] : [assetGeneration])).first();
            if (!row && assetGeneration != null) return;

            const rawCurrent = row ? row[column] : null;
            let current = [];
            if (rawCurrent) {
                try { current = JSON.parse(rawCurrent); } catch { }
            }
            if (!Array.isArray(current)) current = [];

            if (current.includes(cleanLang)) {
                return;
            }

            const next = JSON.stringify([...current, cleanLang]);
            const result = row
                ? await db.prepare(`
                    UPDATE video_languages
                    SET ${column} = ?, updated_at = strftime('%s', 'now')
                    WHERE video_id = ? AND ${column} IS ?
                    ${assetGeneration == null ? '' : 'AND asset_generation=? AND embed_blocked=0'}
                `).bind(next, videoId, rawCurrent, ...(assetGeneration == null ? [] : [assetGeneration])).run()
                : await db.prepare(`
                    INSERT INTO video_languages (video_id, available_languages, ${column})
                    VALUES (?, '[]', ?)
                    ON CONFLICT(video_id) DO NOTHING
                `).bind(videoId, next).run();

            if (result?.meta?.changes === 0) {
                continue;
            }
            if (column === 'sub_languages') {
                invalidateRecommendationCache(db);
            }
            return;
        }
    } catch (err) {
        console.error(`[VideoInfoDB] ${column} update error:`, err.message);
    }
}

/**
 * Add a verified transcript language to sub_languages in D1 (merges & deduplicates)
 * Supports multiple languages (e.g. ["en", "ja"])
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string} lang
 */
export async function addSubLanguage(db, videoId, lang) {
    return appendLanguageColumn(db, videoId, 'sub_languages', lang);
}

/**
 * Add an AI-generated transcript language to ai_languages in D1 (merges & deduplicates)
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string} lang
 */
export async function addAiLanguage(db, videoId, lang, assetGeneration) {
    return appendLanguageColumn(db, videoId, 'ai_languages', lang, assetGeneration);
}

/**
 * Save or update a single language level in D1 (Zero KV writes - Rule 2)
 * @param {D1Database} db
 * @param {KVNamespace|null} [_kv] - Unused; preserved for signature compatibility
 * @param {string} videoId
 * @param {string} language
 * @param {string} level - e.g. "JLPT N4", "HSK 2"
 * @param {number} [confidence] - Assessment confidence (0.0 to 1.0)
 * @param {string} [method] - Assessment method ('metadata' | 'linguistics')
 * @param {object} [details] - Diagnostic details (score, tier, grammarCount, speechRateCpm, breakdown)
 */
export async function saveVideoLevel(db, _kv, videoId, language, level, confidence = 0.8, method = 'linguistics', details = null, assetGeneration = null) {
    language = normalizeLanguageCode(language);
    if (!db || !videoId || !SUPPORTED_LEARNING_LANGUAGE_SET.has(language) || !level) return null;

    try {
        for (let attempt = 0; attempt < 3; attempt++) {
            const row = await db.prepare(`
                SELECT levels, sub_languages, available_languages, title, channel
                    ${assetGeneration == null ? '' : ', asset_generation, embed_blocked'}
                FROM video_languages WHERE video_id = ?
            `).bind(videoId).first();
            if (assetGeneration != null && (row?.embed_blocked || (row?.asset_generation ?? 0) !== assetGeneration)) return null;

            const currentLevels = readCatalogLevels(row?.levels);
            const write = async () => {
                const rawLevels = parseLevelMap(row?.levels);
                rawLevels[language] = currentLevels[language];
                delete rawLevels[`${language}_meta`];
                const serialized = JSON.stringify(rawLevels);
                const result = row
                    ? await db.prepare(`
                        UPDATE video_languages SET levels = ?, updated_at = strftime('%s', 'now')
                        WHERE video_id = ? AND levels IS ? AND sub_languages IS ?
                          AND title IS ? AND channel IS ?
                          ${assetGeneration == null ? '' : 'AND asset_generation=? AND embed_blocked=0'}
                    `).bind(serialized, videoId, row.levels, row.sub_languages, row.title, row.channel,
                        ...(assetGeneration == null ? [] : [assetGeneration])).run()
                    : await db.prepare(`
                        INSERT INTO video_languages (levels, video_id, available_languages)
                        VALUES (?, ?, '[]') ON CONFLICT(video_id) DO NOTHING
                    `).bind(serialized, videoId).run();
                if (result.success === false) return null;
                if (result.meta?.changes === 0) return undefined;
                invalidateRecommendationCache(db);
                return currentLevels;
            };

            // Prevent cross-language catalog level contamination:
            // If the video already has known sub_languages and method is client linguistics,
            // reject submissions for unrelated languages (e.g. English CEFR for a Japanese video)
            if (method === 'linguistics') {
                let subLangs = [];
                if (row?.sub_languages) {
                    try { subLangs = JSON.parse(row.sub_languages); } catch {}
                }
                if (Array.isArray(subLangs) && subLangs.length > 0) {
                    if (!subLangs.map(normalizeLanguageCode).includes(language)) {
                        return currentLevels;
                    }
                }
            }

            const isForceUpdate = Boolean(details?.forceUpdate);

            // Creator Title Ground-Truth Priority:
            // Video creators explicitly declaring target proficiency in the title (e.g. "JLPT N5 Listening Practice")
            // represents authoritative pedagogical intent (confidence 0.95).
            const titleMeta = detectLevelFromMetadata(row?.title || '', row?.channel || '', language);
            const hasTitleGroundTruth = titleMeta && titleMeta.lang === language;

            const existing = currentLevels[language];
            if (details?.onlyIfMissing && existing && !existing.isProvisional) {
                return currentLevels;
            }
            const existingConf = existing?.confidence ?? (existing ? 0.8 : 0);
            const existingScore = existing?.score;
            const existingMethod = existing?.method;

            if (existingConf >= 0.90 && (!isForceUpdate || method === 'linguistics')) {
                return currentLevels;
            }

            // If title metadata is detected, anchor to creator intent unless administrative forceUpdate is provided.
            // Linguistic cue estimation must never overwrite authoritative creator intent.
            if (hasTitleGroundTruth && (!isForceUpdate || method === 'linguistics')) {
                const authoritativeTier = labelToTier(titleMeta.level) || 'intermediate';
                const authoritativeScore = levelToScore(titleMeta.level);

                const levelData = {
                    level: titleMeta.level,
                    tier: authoritativeTier,
                    score: authoritativeScore,
                    confidence: 0.95,
                    method: 'metadata',
                    language,
                    isProvisional: false,
                    updatedAt: Math.floor(Date.now() / 1000)
                };
                if (typeof details?.grammarCount === 'number') levelData.grammarCount = details.grammarCount;
                if (typeof details?.speechRateCpm === 'number') levelData.speechRateCpm = details.speechRateCpm;
                if (details?.breakdown && typeof details.breakdown === 'object') levelData.breakdown = details.breakdown;

                currentLevels[language] = levelData;

                const saved = await write();
                if (saved !== undefined) return saved;
                continue;
            }

            const tier = labelToTier(level) || 'intermediate';
            const score = normalizeLevelScore(
                typeof details?.score === 'number' && Number.isFinite(details.score)
                    ? details.score : levelToScore(level), language);

            // Cap client-submitted confidence to 0.85 max to prevent permanent poisoning
            let safeConfidence = Math.min(1.0, Math.max(0.0, confidence));
            if (method === 'linguistics') {
                safeConfidence = Math.min(0.85, safeConfidence);
            }

            // For community linguistic submissions, blend score using EMA (60% existing + 40% new).
            // Authoritative server-side heuristics apply directly without inheriting stale historical estimates.
            let finalScore = score;
            if (method === 'linguistics' && !isForceUpdate && existingScore !== null && Number.isFinite(existingScore) && existingConf >= 0.75) {
                finalScore = normalizeLevelScore(Math.round(((0.60 * normalizeLevelScore(existingScore, language)) + (0.40 * score)) * 10) / 10, language);
            }

            // Reconcile level and tier directly from finalScore instead of trusting raw incoming strings
            const resolvedLevel = isForceUpdate ? level : scoreToLevelLabel(finalScore, language);
            const resolvedTier = isForceUpdate ? tier : scoreToTier(finalScore, language);

            const levelData = {
                level: resolvedLevel,
                tier: resolvedTier,
                score: finalScore,
                confidence: isForceUpdate ? safeConfidence : Math.max(safeConfidence, existingConf > 0.8 ? existingConf : safeConfidence),
                method: isForceUpdate ? method : (existingMethod || method),
                language,
                isProvisional: false,
                updatedAt: Math.floor(Date.now() / 1000)
            };
            if (typeof details?.grammarCount === 'number') levelData.grammarCount = details.grammarCount;
            if (typeof details?.speechRateCpm === 'number') levelData.speechRateCpm = details.speechRateCpm;
            if (details?.breakdown && typeof details.breakdown === 'object') levelData.breakdown = details.breakdown;

            currentLevels[language] = levelData;

            const saved = await write();
            if (saved !== undefined) return saved;
        }
        return null;
    } catch (err) {
        console.error('[VideoInfoDB] saveVideoLevel error:', err.message);
        return null;
    }
}

/**
 * Fast-path metadata regex level detection with expanded multilingual keyword support
 * @param {string} title
 * @param {string} channel
 * @param {string|null} [targetLang]
 * @returns {{lang: string, level: string} | null}
 */
export function detectLevelFromMetadata(title = '', channel = '', targetLang = null) {
    const text = `${title} ${channel}`;
    const cleanTarget = targetLang ? targetLang.toLowerCase().trim().split('-')[0].split('_')[0] : null;

    const checkJa = (explicitOnly = false) => {
        const jlptMatch = text.match(/\b(?:JLPT\s*)?N([1-5])\b/i) || text.match(/(?:JLPT|日本語能力試験)?\s*([NＮ][1-5１-５])/i);
        if (jlptMatch) {
            const num = jlptMatch[1].replace('Ｎ', 'N').replace(/[１-５]/, m => String.fromCharCode(m.charCodeAt(0) - 0xFEE0)).replace('N', '');
            return { lang: 'ja', level: `JLPT N${num}` };
        }
        if (explicitOnly) return null;
        if (/中上級|trung cao cấp|\bupper[\s-]intermediate\b/i.test(text)) return { lang: 'ja', level: 'JLPT N2' };
        if (/上級|cao cấp|\badvanced\b/i.test(text)) return { lang: 'ja', level: 'JLPT N1' };
        if (/中級|trung cấp|\bintermediate\b/i.test(text)) return { lang: 'ja', level: 'JLPT N3' };
        if (/初中級|\belementary\b/i.test(text)) return { lang: 'ja', level: 'JLPT N4' };
        if (/初級|入門|sơ cấp|nhập môn|\bbeginners?\b/i.test(text)) return { lang: 'ja', level: 'JLPT N5' };
        return null;
    };

    const checkZh = (explicitOnly = false) => {
        const hskMatch = text.match(/\bHSK\s*([1-6])\b/i);
        if (hskMatch) return { lang: 'zh', level: `HSK ${hskMatch[1]}` };
        if (explicitOnly) return null;
        if (/中高级|中高級|\bupper[\s-]intermediate\b/i.test(text)) return { lang: 'zh', level: 'HSK 4' };
        if (/高级|高級|\badvanced\b/i.test(text)) return { lang: 'zh', level: 'HSK 5' };
        if (/中级|中級|\bintermediate\b/i.test(text)) return { lang: 'zh', level: 'HSK 3' };
        if (/初级|初級|\belementary\b/i.test(text)) return { lang: 'zh', level: 'HSK 2' };
        if (/入门|入門|\bbeginners?\b/i.test(text)) return { lang: 'zh', level: 'HSK 1' };
        return null;
    };

    const checkKo = (explicitOnly = false) => {
        const topikMatch = text.match(/\bTOPIK\s*([1-6]|I{1,2})\b/i);
        if (topikMatch) return { lang: 'ko', level: `TOPIK ${topikMatch[1]}` };
        if (explicitOnly) return null;
        if (/고급|\badvanced\b/i.test(text)) return { lang: 'ko', level: 'TOPIK 5' };
        if (/중고급|\bupper[\s-]intermediate\b/i.test(text)) return { lang: 'ko', level: 'TOPIK 4' };
        if (/중급|\bintermediate\b/i.test(text)) return { lang: 'ko', level: 'TOPIK 3' };
        if (/초급|\belementary\b/i.test(text)) return { lang: 'ko', level: 'TOPIK 2' };
        if (/입문|\bbeginners?\b/i.test(text)) return { lang: 'ko', level: 'TOPIK 1' };
        return null;
    };

    const checkEn = (explicitOnly = false) => {
        const cefrMatch = text.match(/\b(?:CEFR\s*([A-C][1-2])|([A-C][1-2])\s*level)\b/i);
        if (cefrMatch && !/\bVietnamese\b|ti[eế]ng\s*vi[eệ]t/i.test(text)) {
            return { lang: 'en', level: `CEFR ${(cefrMatch[1] || cefrMatch[2]).toUpperCase()}` };
        }
        if (explicitOnly) return null;
        if (/\bupper[\s-]intermediate\b/i.test(text)) return { lang: 'en', level: 'CEFR B2' };
        if (/\b(?:for\s+)?intermediate\b/i.test(text)) return { lang: 'en', level: 'CEFR B1' };
        if (/\b(?:for\s+)?elementary\b/i.test(text)) return { lang: 'en', level: 'CEFR A2' };
        if (/\b(?:for\s+)?beginners?\b/i.test(text)) return { lang: 'en', level: 'CEFR A1' };
        if (/\b(?:advanced|fluent)\b/i.test(text)) return { lang: 'en', level: 'CEFR C1' };
        return null;
    };

    const checkVi = (explicitOnly = false) => {
        const bacMatch = text.match(/\bb[ậâ]c\s*([1-6])\b/i);
        if (bacMatch) {
            return { lang: 'vi', level: LEVEL_SCALES.vi[Number(bacMatch[1]) - 1] };
        }
        const cefrMatch = text.match(/\b(?:CEFR\s*([A-C][1-2])|([A-C][1-2])\s*level)\b/i);
        if (cefrMatch && (cleanTarget === 'vi' || /\bVietnamese\b|ti[eế]ng\s*vi[eệ]t/i.test(text))) {
            return { lang: 'vi', level: `CEFR ${(cefrMatch[1] || cefrMatch[2]).toUpperCase()}` };
        }
        if (explicitOnly) return null;
        if (/trung cao c[aấ]p|\bupper[\s-]intermediate\b/i.test(text)) return { lang: 'vi', level: 'CEFR B2' };
        if (/cao c[aấ]p|\b(?:advanced|fluent)\b/i.test(text)) return { lang: 'vi', level: 'CEFR C1' };
        if (/trung c[aấ]p|\b(?:for\s+)?intermediate\b/i.test(text)) return { lang: 'vi', level: 'CEFR B1' };
        if (/c[oơ]\s*b[aả]n|\b(?:for\s+)?elementary\b/i.test(text)) return { lang: 'vi', level: 'CEFR A2' };
        if (/s[oơ]\s*c[aấ]p|nh[aậ]p\s*m[oô]n|\b(?:for\s+)?beginners?\b/i.test(text)) return { lang: 'vi', level: 'CEFR A1' };
        return null;
    };

    const checks = { ja: checkJa, zh: checkZh, ko: checkKo, en: checkEn, vi: checkVi };
    const targetCheck = Object.hasOwn(checks, cleanTarget) ? checks[cleanTarget] : null;
    const explicit = targetCheck?.(true) ||
        checkJa(true) || checkZh(true) || checkKo(true) || checkEn(true) || checkVi(true);
    if (explicit) return !targetCheck || explicit.lang === cleanTarget ? explicit : null;

    const namedLanguage =
        /\bJapanese\b|日本語/i.test(text) ? 'ja' :
        /\b(?:Mandarin|Chinese)\b|中文|汉语|漢語/i.test(text) ? 'zh' :
        /\bKorean\b|한국어|조선말/i.test(text) ? 'ko' :
        /\bVietnamese\b|ti[eế]ng\s*vi[eệ]t/i.test(text) ? 'vi' :
        /\bEnglish\b/i.test(text) ? 'en' : null;
    if (namedLanguage) {
        return !targetCheck || namedLanguage === cleanTarget ? checks[namedLanguage]() : null;
    }
    if (targetCheck) return targetCheck();

    return checkJa() || checkZh() || checkKo() || checkEn() || checkVi();
}

/**
 * Maps a proficiency level label to a standardized tier
 * @param {string} label - e.g. "JLPT N4", "HSK 2", "CEFR B1"
 * @returns {'beginner' | 'elementary' | 'intermediate' | 'upper_intermediate' | 'advanced' | null}
 */
export function labelToTier(label = '') {
    if (!label) return null;
    if (typeof label === 'object') {
        label = label.tier || label.level || '';
    }
    if (typeof label !== 'string' || !label) return null;
    const clean = label.trim();
    const upper = clean.toUpperCase();

    // Direct tier names (including snake_case and camelCase)
    const normalizedTier = upper.replace(/[-_\s]/g, '');
    if (normalizedTier === 'UPPERINTERMEDIATE') return 'upper_intermediate';
    if (['BEGINNER', 'ELEMENTARY', 'INTERMEDIATE', 'ADVANCED'].includes(normalizedTier)) {
        return normalizedTier.toLowerCase();
    }

    // 1. Beginner
    if (
        /\b(?:JLPT\s*)?N5\b/i.test(clean) ||
        /\bHSK\s*1\b/i.test(clean) ||
        /\bTOPIK\s*(?:1|I)\b/i.test(clean) ||
        /\bCEFR\s*A1\b/i.test(clean) ||
        /\bA1\b/i.test(clean) ||
        upper.includes('BEGINNER') ||
        upper.includes('SƠ CẤP') ||
        upper.includes('NHẬP MÔN') ||
        /入門|初級|초급\s*1|입문/.test(clean)
    ) {
        return 'beginner';
    }

    // 2. Elementary
    if (
        /\b(?:JLPT\s*)?N4\b/i.test(clean) ||
        /\bHSK\s*2\b/i.test(clean) ||
        /\bTOPIK\s*2\b/i.test(clean) ||
        /\bCEFR\s*A2\b/i.test(clean) ||
        /\bA2\b/i.test(clean) ||
        upper.includes('ELEMENTARY') ||
        /초급\s*2|초급/.test(clean)
    ) {
        return 'elementary';
    }

    // 3. Upper Intermediate (Check BEFORE intermediate to prevent substring collisions)
    if (
        /\b(?:JLPT\s*)?N2\b/i.test(clean) ||
        /\bHSK\s*5\b/i.test(clean) ||
        /\bTOPIK\s*5\b/i.test(clean) ||
        /\bCEFR\s*B2\b/i.test(clean) ||
        /\bB2\b/i.test(clean) ||
        upper.includes('UPPER') ||
        upper.includes('TRUNG CAO CẤP') ||
        /中上級|中高级|中高級|중고급/.test(clean)
    ) {
        return 'upper_intermediate';
    }

    // 4. Advanced
    if (
        /\b(?:JLPT\s*)?N1\b/i.test(clean) ||
        /\bHSK\s*6\b/i.test(clean) ||
        /\bTOPIK\s*(?:6|II)\b/i.test(clean) ||
        /\bCEFR\s*C[12]\b/i.test(clean) ||
        /\bC[12]\b/i.test(clean) ||
        upper.includes('ADVANCED') ||
        upper.includes('CAO CẤP') ||
        upper.includes('FLUENT') ||
        /上級|高级|高級|고급/.test(clean)
    ) {
        return 'advanced';
    }

    // 5. Intermediate
    if (
        /\b(?:JLPT\s*)?N3\b/i.test(clean) ||
        /\bHSK\s*[34]\b/i.test(clean) ||
        /\bTOPIK\s*[34]\b/i.test(clean) ||
        /\bCEFR\s*B1\b/i.test(clean) ||
        /\bB1\b/i.test(clean) ||
        upper.includes('INTERMEDIATE') ||
        upper.includes('TRUNG CẤP') ||
        /中級|中级|중급/.test(clean)
    ) {
        return 'intermediate';
    }

    return 'intermediate';
}

/** Normalize diagnostic scores before classification, blending or storage. */
export function normalizeLevelScore(score, lang) {
    const cleanLang = (lang || '').toLowerCase().trim().split('-')[0].split('_')[0];
    return Math.min(cleanLang === 'ja' ? 5 : 6, Math.max(1, Number.isFinite(score) ? score : 1));
}

const LEVEL_SCALES = {
    ja: ['JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1'],
    zh: ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6'],
    ko: ['TOPIK 1', 'TOPIK 2', 'TOPIK 3', 'TOPIK 4', 'TOPIK 5', 'TOPIK 6'],
    en: ['CEFR A1', 'CEFR A2', 'CEFR B1', 'CEFR B2', 'CEFR C1', 'CEFR C2'],
    vi: ['CEFR A1', 'CEFR A2', 'CEFR B1', 'CEFR B2', 'CEFR C1', 'CEFR C2']
};

/** Representative score for an explicit level, including the six-level scales. */
export function levelToScore(level) {
    const clean = String(level || '').trim().toUpperCase();
    const jlpt = clean.match(/^(?:JLPT\s*)?N([1-5])$/);
    if (jlpt) return 6 - Number(jlpt[1]);
    const numbered = clean.match(/^(?:HSK|TOPIK|B[ẬÂ]C)\s*([1-6])/);
    if (numbered) return Number(numbered[1]);
    if (/^TOPIK\s*II$/.test(clean)) return 6;
    if (/^TOPIK\s*I$/.test(clean)) return 1;
    const cefr = clean.replace(/^CEFR\s*/, '');
    const index = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].indexOf(cefr);
    if (index >= 0) return index + 1;
    return { beginner: 1, elementary: 2, intermediate: 3, upper_intermediate: 4, advanced: 5 }[labelToTier(level)] || 3;
}

/**
 * Maps numeric score (1.0 to 5.0/6.0) to calibrated standard language level label
 * @param {number} score
 * @param {string} lang
 * @returns {string}
 */
export function scoreToLevelLabel(score, lang) {
    const clamped = normalizeLevelScore(score, lang);
    const cleanLang = (lang || '').toLowerCase().trim().split('-')[0].split('_')[0];
    const scale = LEVEL_SCALES[cleanLang];
    if (!scale) return `Level ${Math.round(clamped)}`;

    const cutoffs = cleanLang === 'ja' ? [1.85, 2.75, 3.70, 4.60] : [1.85, 2.85, 3.85, 4.85, 5.85];
    const idx = cutoffs.findIndex(limit => clamped < limit);
    return scale[idx === -1 ? scale.length - 1 : idx];
}

/**
 * Maps numeric score to standard tier
 * @param {number} score
 * @param {string} lang
 * @returns {'beginner' | 'elementary' | 'intermediate' | 'upper_intermediate' | 'advanced'}
 */
export function scoreToTier(score, lang) {
    return labelToTier(scoreToLevelLabel(score, lang));
}

/**
 * Add a single language to available languages (incremental)
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string} lang
 */
export async function addVideoLanguage(db, videoId, lang) {
    return addVideoLanguages(db, videoId, [lang]);
}

/**
 * Add multiple languages to available languages (merge)
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string[]} languages
 */
export async function addVideoLanguages(db, videoId, languages) {
    if (!db || !videoId || !languages?.length) return;

    try {
        const existing = await getVideoLanguages(db, videoId);
        const existingLangs = existing?.availableLanguages || [];

        // Merge and deduplicate
        const merged = [...new Set([...existingLangs, ...languages])];

        // Only save if we actually added something
        if (merged.length > existingLangs.length) {
            await saveVideoLanguages(
                db,
                videoId,
                merged,
                existing?.durationSeconds,
                existing?.title,
                existing?.channel,
                existing?.hasAutoCaptions
            );
        }
    } catch (err) {
        console.error('[VideoInfoDB] addVideoLanguages error:', err.message);
    }
}

/**
 * Get video duration from D1 (for server-side validation)
 * @param {D1Database} db
 * @param {string} videoId
 * @returns {Promise<number | null>} Duration in seconds or null
 */
export async function getVideoDuration(db, videoId) {
    if (!db || !videoId) return null;

    try {
        const row = await db.prepare(`
            SELECT duration_seconds FROM video_languages WHERE video_id = ?
        `).bind(videoId).first();

        return row?.duration_seconds || null;
    } catch {
        return null;
    }
}

// ============================================================================
// No Transcript Cache (D1 + KV)
// ============================================================================

/**
 * Check if we know a video has no transcript for given language/source
 * Saves to D1 to preserve the 1,000 writes/day KV limit
 * @param {D1Database} db
 * @param {KVNamespace} [kv] - Unused, kept for backwards compatibility
 * @param {string} videoId
 * @param {string} lang
 * @param {string} source - 'youtube' or 'ai'
 * @returns {Promise<boolean>}
 */
export async function isNoTranscript(db, kv, videoId, lang, source) {
    if (!db) return false;

    try {
        const row = await db.prepare(`
            SELECT 1 FROM no_transcript_cache
            WHERE video_id = ? AND (language = ? OR language = '*') AND source = ?
              AND created_at >= strftime('%s', 'now') - ?
        `).bind(videoId, lang, source, NO_TRANSCRIPT_MAX_AGE_SECONDS).first();

        return Boolean(row);
    } catch {
        return false;
    }
}

/**
 * Mark a video as having no transcript for given language/source
 * Saves to D1 to preserve the 1,000 writes/day KV limit
 * @param {D1Database} db
 * @param {KVNamespace} [kv] - Unused, kept for backwards compatibility
 * @param {string} videoId
 * @param {string} lang
 * @param {string} source - 'youtube' or 'ai'
 */
export async function markNoTranscript(db, kv, videoId, lang, source) {
    if (!db) return;

    try {
        await db.prepare(`
            INSERT INTO no_transcript_cache (video_id, language, source)
            VALUES (?, ?, ?)
            ON CONFLICT(video_id, language, source) DO UPDATE SET created_at = strftime('%s', 'now')
        `).bind(videoId, lang, source).run();
    } catch { }
}

/**
 * Delete a negative cache entry from no_transcript_cache in D1
 * Called when a transcript is successfully fetched or forceRefresh is requested
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string} [lang]
 * @param {string} [source]
 */
export async function deleteNoTranscript(db, videoId, lang = null, source = null) {
    if (!db || !videoId) return;

    try {
        if (lang && source) {
            await db.prepare(`
                DELETE FROM no_transcript_cache 
                WHERE video_id = ? AND (language = ? OR language = '*') AND source = ?
            `).bind(videoId, lang, source).run();
        } else if (lang) {
            await db.prepare(`
                DELETE FROM no_transcript_cache 
                WHERE video_id = ? AND (language = ? OR language = '*')
            `).bind(videoId, lang).run();
        } else {
            await db.prepare(`
                DELETE FROM no_transcript_cache 
                WHERE video_id = ?
            `).bind(videoId).run();
        }
    } catch { }
}

/**
 * Cleanup old no_transcript_cache entries (older than 7 days)
 * Call opportunistically, not via cron
 * @param {D1Database} db
 */
export async function cleanupOldNoTranscriptEntries(db) {
    if (!db) return;

    try {
        await db.prepare(`
            DELETE FROM no_transcript_cache 
            WHERE created_at < strftime('%s', 'now') - ?
        `).bind(NO_TRANSCRIPT_MAX_AGE_SECONDS).run();
    } catch {
        // Non-blocking
    }
}

// ============================================================================
// Recommended Videos Discovery (Cloudflare D1 + R2)
// ============================================================================

function parseCatalogArray(value) {
    try {
        const parsed = JSON.parse(value || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export async function indexPendingVideoSearchText(db) {
    const pending = await db.prepare(`
        SELECT video_id, title, channel, tags FROM video_languages
        WHERE search_title IS NULL AND TRIM(title) <> '' AND TRIM(channel) <> ''
        ORDER BY video_id LIMIT 50
    `).all();
    if (pending.success === false) throw new Error('Pending video search metadata unavailable');
    if (!pending.results.length) return 0;

    const update = db.prepare(`
        UPDATE video_languages
        SET search_title = ?, search_channel = ?, search_tags = ?
        WHERE video_id = ? AND search_title IS NULL AND title IS ? AND channel IS ? AND tags IS ?
    `);
    const results = await db.batch(pending.results.map(row => {
        const searchTags = parseCatalogArray(row.tags).map(normalizeMatchKey).filter(Boolean).join(' ');
        // A concurrent metadata change must leave the row pending for the next batch.
        return update.bind(normalizeMatchKey(row.title), normalizeMatchKey(row.channel),
            searchTags, row.video_id, row.title, row.channel, row.tags);
    }));
    return results.reduce((count, result) => {
        if (result.success === false) throw new Error('Video search metadata indexing failed');
        return count + (result.meta?.changes ?? 0);
    }, 0);
}

// Apply the newest observations atomically. Timestamp-only checks do not
// rebuild the catalog or invalidate recommendation candidates.
export async function saveVideoAvailabilityChecks(db, checks) {
    if (!checks.length) return 0;
    const latest = new Map();
    for (const check of checks) {
        const previous = latest.get(check.videoId);
        if (!previous || previous.checkedAt < check.checkedAt) {
            latest.set(check.videoId, check);
        }
    }

    const payload = JSON.stringify([...latest.values()].map(
        ({ videoId, restriction, blockReason, checkedAt }) => ({
            videoId, restriction, blockReason, checkedAt
        })
    ));
    const observations = `
        WITH observations AS (
            SELECT value ->> '$.videoId' AS id,
                   value ->> '$.checkedAt' AS checked_at,
                   json_type(value, '$.restriction') IS NOT NULL AS has_restriction,
                   value ->> '$.restriction' AS restriction,
                   json_type(value, '$.blockReason') IS NOT NULL AS has_block,
                   value ->> '$.blockReason' AS reason
            FROM json_each(?)
        )
        UPDATE video_languages
    `;
    const newer = `
        FROM observations
        WHERE video_languages.video_id = observations.id
          AND (region_checked_at IS NULL OR region_checked_at < checked_at)
    `;
    const [blocks, regions, timestamps] = await db.batch([
        db.prepare(`${observations}
            SET embed_blocked = (reason IS NOT NULL),
                embed_blocked_reason = reason,
                region_restriction = CASE WHEN has_restriction THEN restriction ELSE region_restriction END,
                region_checked_at = checked_at
            ${newer} AND has_block
              AND (embed_blocked_reason IS NOT 'embed_disabled' OR reason = 'video_unavailable')
              AND (embed_blocked IS NOT (reason IS NOT NULL) OR embed_blocked_reason IS NOT reason)
        `).bind(payload),
        db.prepare(`${observations}
            SET region_restriction = restriction, region_checked_at = checked_at
            ${newer} AND has_restriction AND region_restriction IS NOT restriction
        `).bind(payload),
        db.prepare(`${observations} SET region_checked_at = checked_at ${newer}`).bind(payload)
    ]);
    if ([blocks, regions, timestamps].some(result => result.success === false)) {
        throw new Error('Video availability write failed');
    }
    const eligibilityChanges = (blocks.meta?.changes ?? 0) + (regions.meta?.changes ?? 0);
    if (eligibilityChanges) invalidateRecommendationCache(db);
    return eligibilityChanges + (timestamps.meta?.changes ?? 0);
}

// Warm candidate caches contain ranking inputs, not current playback permission.
export async function filterCurrentVideoAvailability(db, videos, country) {
    if (!videos.length) return videos;
    const { results } = await db.prepare(`SELECT video_id, embed_blocked, region_restriction
        FROM video_languages WHERE video_id IN (SELECT value FROM json_each(?))`)
        .bind(JSON.stringify(videos.map(video => video.videoId))).all();
    const allowed = new Set(results.filter(row => playbackAvailability(row, country) === 'available')
        .map(row => row.video_id));
    return videos.filter(video => allowed.has(video.videoId));
}

/**
 * Collect a fixed discovery window before ranking. Offset, page size and seed
 * never change candidate membership. Metadata scans and R2 probes are bounded.
 */
async function loadRecommendationCandidates(db, r2, lang, targetTier, category, cleanQuery, options = {}) {
    if (!db || !lang) throw new Error('Recommendation database unavailable');
    const { metrics, isRefresh, waitUntil, country = null, useAssetGenerations = false } = options;
    if (cleanQuery) {
        if (metrics) metrics.candidateCache = 'BYPASS-SEARCH';
        return {
            videos: await discoverRecommendationCandidates(db, r2, lang, targetTier, category, cleanQuery, options),
            fromCache: false
        };
    }
    const key = JSON.stringify([lang, targetTier, category || null, country, useAssetGenerations]);
    let cache = recommendationCandidates.get(db);
    if (!cache) {
        cache = new SimpleLRUCache(MAX_RECOMMENDATION_CANDIDATE_KEYS, RECOMMENDATION_CANDIDATE_TTL_MS);
        recommendationCandidates.set(db, cache);
    }
    const cached = cache.get(key);
    const version = ++candidateReadVersion;
    const epoch = catalogCacheEpoch;
    if (!isRefresh && cached && cached.r2 === r2 && cached.epoch === epoch) {
        if (metrics) metrics.candidateCache = 'HIT';
        return { videos: cached.videos, fromCache: true };
    }
    const edge = typeof caches !== 'undefined' ? caches.default : null;
    const edgeKey = 'https://voca.study/__internal/rec-pool/v5/' + [epoch, lang, targetTier || 'all', category || 'all', country || 'unknown', useAssetGenerations]
        .map(encodeURIComponent).join('/');
    const store = videos => {
        if (catalogCacheEpoch !== epoch || (cache.get(key)?.version ?? 0) > version) return;
        cache.set(key, { r2, videos, version, epoch });
    };
    if (!isRefresh && edge) {
        try {
            const hit = await edge.match(edgeKey);
            const videos = hit?.ok ? await hit.json() : null;
            if (Array.isArray(videos) && catalogCacheEpoch === epoch && (cache.get(key)?.version ?? 0) <= version) {
                store(videos);
                if (metrics) metrics.candidateCache = 'HIT';
                return { videos, fromCache: true };
            }
        } catch { /* Retry through D1. */ }
    }
    if (metrics) metrics.candidateCache = 'MISS';
    const videos = await discoverRecommendationCandidates(db, r2, lang, targetTier, category, '', options);
    store(videos);
    if (!isRefresh && edge && waitUntil && catalogCacheEpoch === epoch && cache.get(key)?.videos === videos) {
        waitUntil(edge.put(edgeKey, new Response(JSON.stringify(videos), {
            headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${EDGE_CANDIDATE_TTL_SECONDS}` }
        })).catch(error => console.warn('[Recommendations] Candidate cache write failed:', error.message)));
    }
    return { videos, fromCache: false };
}

async function selectRecommendationPage(db, r2, rawLang, limit, offset, defaultLimit, candidateParams, rankFn, rankOptions, options = {}) {
    const lang = normalizeLanguageCode(rawLang);
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || defaultLimit, 1), 50);
    const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);
    const { filterAvailability = false, country = null, includePage = false } = options || {};
    const { videos: rawCandidates, fromCache } = await loadRecommendationCandidates(
        db, r2, lang, candidateParams.targetTier, candidateParams.category, candidateParams.cleanQuery, { ...options, country }
    );
    const candidates = filterAvailability && fromCache
        ? await filterCurrentVideoAvailability(db, rawCandidates, country)
        : rawCandidates;
    const ranked = rankFn(candidates, { language: lang, ...rankOptions });
    const videos = globalThis.structuredClone(ranked.slice(safeOffset, safeOffset + safeLimit));
    return includePage ? { videos, hasMore: safeOffset + videos.length < ranked.length } : videos;
}

export async function getRecommendedVideosFromCloudflare(db, r2, rawLang, limit = 12, tier = null, _shuffle = false, offset = 0, query = null, options = {}) {
    const targetTier = tier ? labelToTier(tier) : null;
    const cleanQuery = typeof query === 'string' ? query.trim().slice(0, 100) : '';
    const { context = null, sessionSeed = null, category = null, excludeIds = [] } = options || {};
    return selectRecommendationPage(
        db, r2, rawLang, limit, offset, 12,
        { targetTier, category, cleanQuery },
        rankVideos,
        { tier: targetTier, context, sessionSeed, query: cleanQuery, category, excludeIds },
        options
    );
}

/**
 * Retrieve and rank "More Videos" related to the currently playing video,
 * reusing the 15s public language candidate pool with zero extra D1 scans on cache hits.
 */
export async function getRelatedVideosFromCloudflare(db, r2, rawLang, limit = 16, offset = 0, options = {}) {
    const { currentVideo = {}, excludeIds = [], context = null, sessionSeed = null } = options || {};
    return selectRecommendationPage(
        db, r2, rawLang, limit, offset, 16,
        { targetTier: null, category: null, cleanQuery: '' },
        rankRelatedVideos,
        { currentVideo, excludeIds, context, sessionSeed },
        { ...options, includePage: true }
    );
}

async function discoverRecommendationCandidates(db, r2, lang, targetTier, category, cleanQuery,
    { level: selectedLevel, country, metrics, useAssetGenerations }) {
    const candidates = new Map();
    const batchSize = 200;
    const maxScans = 20;
    let cursor = null;
    let exhausted = false;
    let probes = 0;
    let verificationIncomplete = false;
    const levelBadge = value => normalizeMatchKey(value)
        .match(/\b(?:jlpt\s*)?n[1-5]\b|\b(?:hsk\s*[1-6]|topik\s*(?:[1-6]|i{1,2})|(?:cefr\s*)?[abc][12])\b/)?.[0]
        .replace(/^(?:jlpt|cefr)\s*/, '').replace(/\s+/g, '') || null;
    const requestedBadge = cleanQuery ? levelBadge(selectedLevel) : null;
    const normalizedQuery = normalizeMatchKey(cleanQuery);
    const terms = cleanQuery.split(/\s+/).filter(Boolean).slice(0, 3)
        .map(term => [term, normalizeMatchKey(term)]);
    const queryBatch = async (withTags, useCatalogIndex, withSearchText) => {
        let sql;
        const bindings = [];
        const alias = useCatalogIndex ? 'v.' : '';
        // Pending catalog rows retain the previous literal matching semantics.
        const match = (field, rawValue, normalizedValue, kind) => {
            const column = `${alias}${field}`;
            const raw = field === 'title' ? `LOWER(TRIM(${column}))` : `LOWER(${column})`;
            let text = raw;
            let needle = 'LOWER(?)';
            bindings.push(rawValue);
            if (withSearchText) {
                const indexed = `${alias}search_${field}`;
                text = `COALESCE(${indexed}, ${raw})`;
                if (rawValue !== normalizedValue) {
                    needle = `CASE WHEN ${indexed} IS NULL THEN LOWER(?) ELSE ? END`;
                    bindings.push(normalizedValue);
                }
            }
            // INSTR matches punctuation literally and avoids D1's LIKE pattern length limit.
            if (kind === 'exact') return `${text} = ${needle}`;
            return `INSTR(${text}, ${needle}) ${kind === 'prefix' ? '= 1' : '> 0'}`;
        };
        let projection = `${alias}*`;
        if (cleanQuery) {
            const exact = match('title', cleanQuery, normalizedQuery, 'exact');
            const prefix = match('title', cleanQuery, normalizedQuery, 'prefix');
            projection += `, CASE WHEN ${exact} THEN 2 WHEN ${prefix} THEN 1 ELSE 0 END AS search_priority`;
        }
        if (useCatalogIndex) {
            sql = `SELECT ${projection}
                FROM video_language_catalog c
                JOIN video_languages v ON v.video_id = c.video_id
                WHERE c.language = ?
                AND (v.duration_seconds IS NULL OR v.duration_seconds = 0 OR v.duration_seconds BETWEEN 20 AND 14400)
                AND v.title IS NOT NULL AND TRIM(v.title) != ''
                AND v.channel IS NOT NULL AND TRIM(v.channel) != ''`;
            bindings.push(lang);
            if (category && category !== 'all') {
                sql += " AND (c.category = ? OR c.category = 'general')";
                bindings.push(category);
            }
        } else {
            // Fallback for unmigrated D1 instances without video_language_catalog.
            sql = `SELECT ${projection}
                FROM video_languages
                WHERE (sub_languages LIKE ? OR ((sub_languages IS NULL OR sub_languages = '[]') AND available_languages LIKE ?))
                AND (duration_seconds IS NULL OR duration_seconds = 0 OR duration_seconds BETWEEN 20 AND 14400)
                AND title IS NOT NULL AND TRIM(title) != ''
                AND channel IS NOT NULL AND TRIM(channel) != ''`;
            bindings.push(`%${lang}%`, `%${lang}%`);
            if (category && category !== 'all') {
                sql += " AND (category = ? OR category IS NULL OR category = 'general')";
                bindings.push(category);
            }
        }
        if (cleanQuery) {
            const fields = withTags ? ['title', 'channel', 'tags'] : ['title', 'channel'];
            for (const [raw, normalized] of terms) {
                const clauses = fields.map(field => match(field, raw, normalized, 'contains'));
                sql += ` AND (${clauses.join(' OR ')})`;
            }
        }
        if (cursor) {
            if (cleanQuery) {
                sql += ' AND (search_priority < ? OR (search_priority = ? AND ';
                bindings.push(cursor.priority, cursor.priority);
            } else {
                sql += ' AND ';
            }
            if (useCatalogIndex) {
                sql += '(c.updated_at < ? OR (c.updated_at = ? AND c.video_id > ?))';
            } else {
                sql += '(COALESCE(updated_at, 0) < ? OR (COALESCE(updated_at, 0) = ? AND video_id > ?))';
            }
            bindings.push(cursor.time, cursor.time, cursor.id);
            if (cleanQuery) sql += '))';
        }
        const order = useCatalogIndex ? 'c.updated_at DESC, c.video_id ASC'
            : 'COALESCE(updated_at, 0) DESC, video_id ASC';
        sql += ` ORDER BY ${cleanQuery ? 'search_priority DESC, ' : ''}${order} LIMIT ?`;
        bindings.push(batchSize);
        return db.prepare(sql).bind(...bindings).all();
    };

    for (let scan = 0; scan < maxScans && candidates.size < 200; scan++) {
        let result;
        let tryTags = Boolean(cleanQuery) && !dbsWithoutTagsColumn.has(db);
        let tryCatalogIndex = !dbsWithoutCatalogIndex.has(db);
        let trySearchText = Boolean(cleanQuery) && !dbsWithoutSearchText.has(db);
        while (true) {
            try {
                result = await queryBatch(tryTags, tryCatalogIndex, trySearchText);
                break;
            } catch (err) {
                const msg = err?.message || '';
                if (tryCatalogIndex && /no such table.*video_language_catalog/i.test(msg)) {
                    dbsWithoutCatalogIndex.add(db);
                    tryCatalogIndex = false;
                    continue;
                }
                if (trySearchText && /no such column.*search_(title|channel|tags)/i.test(msg)) {
                    dbsWithoutSearchText.add(db);
                    trySearchText = false;
                    continue;
                }
                if (tryTags && /no such column/i.test(msg)) {
                    dbsWithoutTagsColumn.add(db);
                    tryTags = false;
                    continue;
                }
                throw err;
            }
        }
        if (result.success === false || !Array.isArray(result.results)) throw new Error('Recommendation query failed');
        if (metrics) {
            metrics.discoveryQueries = (metrics.discoveryQueries || 0) + 1;
            if (Number.isFinite(result.meta?.rows_read)) metrics.rowsRead = (metrics.rowsRead || 0) + result.meta.rows_read;
        }
        const rows = result.results;
        exhausted = rows.length < batchSize;
        if (!rows.length) break;
        const last = rows[rows.length - 1];
        cursor = { time: last.updated_at || 0, id: last.video_id, priority: last.search_priority };

        const eligible = [];
        for (const row of rows) {
            if (candidates.has(row.video_id) || playbackAvailability(row, country) !== 'available') continue;
            const parsedCatalogLevels = readCatalogLevels(row.levels);
            const catalogLevel = parsedCatalogLevels[lang] || parsedCatalogLevels.overall;
            let level = catalogLevel || null;
            if (!level) {
                const detected = detectLevelFromMetadata(row.title, row.channel, lang);
                if (detected?.lang === lang) level = detected.level;
            }
            const videoTier = level ? labelToTier(level) : null;
            if (targetTier && videoTier !== targetTier) continue;
            const badge = requestedBadge && levelBadge(typeof level === 'string' ? level : level?.level);
            if (badge && badge !== requestedBadge) continue;
            const tags = parseCatalogArray(row.tags).filter(t => typeof t === 'string' && t.trim());
            const resolvedCategory = row.category && row.category !== 'general'
                ? row.category
                : detectVideoCategory({ title: row.title, channel: row.channel, tags });
            if (category && category !== 'all' && resolvedCategory !== category) continue;
            const aiLanguages = parseCatalogArray(row.ai_languages);
            const availableLanguages = parseCatalogArray(row.available_languages);
            const rawSubLanguages = parseCatalogArray(row.sub_languages);
            const languages = [...new Set(rawSubLanguages.map(normalizeLanguageCode).filter(Boolean))];
            const inferredLang = inferSpokenLanguage({
                primaryLanguage: row.primary_language,
                title: row.title,
                channel: row.channel,
                tags,
                aiLanguages,
                availableLanguages
            });
            if (inferredLang !== lang) continue;
            eligible.push({ row, level, catalogLevel, videoTier, languages, tags, inferredLang, resolvedCategory });
        }

        // Preserve metadata order after concurrent probes, independent of I/O completion order.
        for (let i = 0; i < eligible.length && candidates.size < 200;) {
            const group = eligible.slice(i, i + Math.min(8, 200 - candidates.size));
            i += group.length;
            const verified = await Promise.all(group.map(async item => {
                if (item.languages.includes(lang)) return item;
                if (!r2 || probes >= 10) { verificationIncomplete = true; return null; }
                probes++;
                try {
                    const generation = useAssetGenerations ? item.row.asset_generation : 0;
                    const prefix = videoAssetPrefix('transcripts', item.row.video_id, generation);
                    let hasTranscript = Boolean(await r2.head(`${prefix}${lang}.json`));
                    if (!hasTranscript && probes < 10) {
                        probes++;
                        hasTranscript = Boolean(await r2.head(`${prefix}${lang}.ai.json`));
                    } else if (!hasTranscript) {
                        verificationIncomplete = true;
                    }
                    if (!hasTranscript) return null;
                    item.languages.push(lang);
                    return item;
                } catch { throw new Error('Recommendation transcript verification unavailable'); }
            }));
            for (const item of verified) {
                if (!item || candidates.size >= 200) continue;
                const { row, level, catalogLevel, videoTier, languages, tags, inferredLang, resolvedCategory } = item;
                candidates.set(row.video_id, {
                    videoId: row.video_id, title: row.title, channel: row.channel,
                    channelAvatar: row.channel_avatar || null,
                    duration: row.duration_seconds || 0,
                    embeddable: true,
                    playbackAvailability: 'available',
                    thumbnail: `https://i.ytimg.com/vi/${row.video_id}/mqdefault.jpg`,
                    languages: [...new Set(languages.filter(l => SUPPORTED_LEARNING_LANGUAGE_SET.has(l)))],
                    level: typeof level === 'string' ? level : level?.level,
                    levels: catalogLevel ? { [lang]: catalogLevel } : undefined,
                    tier: videoTier || undefined,
                    category: resolvedCategory,
                    primaryLanguage: inferredLang,
                    ...(tags.length ? { tags } : {}),
                    viewCount: Math.max(0, Math.trunc(Number(row.view_count) || 0)),
                    ...(row.created_at ? { createdAt: row.created_at } : {}),
                    updatedAt: row.updated_at || 0
                });
            }
        }
        if (exhausted) break;
    }
    if (verificationIncomplete && candidates.size === 0) throw new Error('Recommendation transcript verification budget exceeded');
    if (!exhausted && candidates.size < 200 && (cleanQuery || candidates.size === 0)) {
        throw new Error('Recommendation scan budget exceeded');
    }
    return [...candidates.values()];
}

/**
 * Record a deduplicated qualified view for an existing catalog video.
 * Deduplicates per (video_id, viewer_key, UTC day) in D1 with a warm-isolate LRU
 * short-circuit so repeat calls avoid D1 and never burn Cloudflare KV writes.
 * Updating view_count intentionally leaves updated_at untouched.
 *
 * @param {D1Database} db
 * @param {string} videoId
 * @param {string} viewerKey
 * @param {Object} [options]
 * @param {number} [options.nowSeconds]
 * @param {Function} [options.waitUntil]
 * @param {number} [options.pruneRoll]
 * @returns {Promise<{counted: boolean, viewCount: number|null}>}
 */
export async function recordVideoView(db, videoId, viewerKey, options = {}) {
    if (!db || !videoId || !viewerKey) {
        return { counted: false, viewCount: null };
    }
    const nowSeconds = Number.isFinite(options.nowSeconds)
        ? Math.floor(options.nowSeconds)
        : Math.floor(Date.now() / 1000);
    const viewDay = Math.floor(nowSeconds / 86400);

    let dedupeCache = videoViewDedupeCaches.get(db);
    if (!dedupeCache) {
        dedupeCache = new SimpleLRUCache(VIDEO_VIEW_DEDUPE_CACHE_SIZE, VIDEO_VIEW_DEDUPE_TTL_MS);
        videoViewDedupeCaches.set(db, dedupeCache);
    }
    const cacheKey = `${viewDay}:${videoId}:${viewerKey}`;
    if (dedupeCache.has(cacheKey)) {
        return { counted: false, viewCount: null };
    }

    const insertRes = await db.prepare(`
        INSERT OR IGNORE INTO video_view_dedupe (video_id, viewer_key, view_day)
        SELECT ?, ?, ?
        WHERE EXISTS (SELECT 1 FROM video_languages WHERE video_id = ?)
    `).bind(videoId, viewerKey, viewDay, videoId).run();

    dedupeCache.set(cacheKey, true);

    if ((insertRes?.meta?.changes ?? 0) !== 1) {
        return { counted: false, viewCount: null };
    }

    const updated = await db.prepare(`
        UPDATE video_languages
        SET view_count = view_count + 1
        WHERE video_id = ?
        RETURNING view_count
    `).bind(videoId).first();

    const pruneRoll = Number.isFinite(options.pruneRoll) ? options.pruneRoll : Math.random();
    if (pruneRoll < 0.01) {
        const pruneCutoff = viewDay - VIDEO_VIEW_DEDUPE_RETENTION_DAYS;
        const prunePromise = db.prepare('DELETE FROM video_view_dedupe WHERE view_day < ?')
            .bind(pruneCutoff)
            .run()
            .catch(err => console.warn('[VideoView] Dedupe prune failed:', err?.message));
        if (typeof options.waitUntil === 'function') {
            options.waitUntil(prunePromise);
        }
    }

    const viewCount = updated && Number.isFinite(Number(updated.view_count))
        ? Math.max(0, Math.trunc(Number(updated.view_count)))
        : null;
    return { counted: true, viewCount };
}

