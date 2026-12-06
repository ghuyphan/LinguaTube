#!/usr/bin/env node
/**
 * Enrich & Upload Synchronized Subtitles
 * 1. Tokenizes cues using Kuromoji / Intl.Segmenter
 * 2. Generates dual-language translations (VI & EN)
 * 3. Saves to server/transcripts_cache/
 * 4. Uploads to Cloudflare R2
 * 5. Re-grades video level and updates Cloudflare D1
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { enrichSegmentsWithTokens } from '../functions-src/utils/tokenizer.js';
import { scoreVideoTranscript } from '../functions-src/utils/video-grader.js';
import { translateBatch } from '../functions-src/providers/lingva.js';

function parseArgs() {
    const args = process.argv.slice(2);
    const parsed = {};
    for (let i = 0; i < args.length; i++) {
        if (args[i].startsWith('--')) {
            if (args[i].includes('=')) {
                const eqIdx = args[i].indexOf('=');
                const key = args[i].slice(2, eqIdx);
                parsed[key] = args[i].slice(eqIdx + 1);
            } else {
                const key = args[i].slice(2);
                parsed[key] = args[i + 1];
                i++;
            }
        }
    }
    return parsed;
}


async function main() {
    const args = parseArgs();
    const videoId = args['video-id'];
    const lang = args['lang'] || 'ja';
    const cuesFile = args['cues'];
    const source = args['source'] || 'human_aligned';
    const category = args['category'] || 'education';
    let title = args['title'];
    let channel = args['channel'];
    let duration = args['duration'] ? parseInt(args['duration'], 10) : null;
    const trans1File = args['trans1'];
    const trans2File = args['trans2'];

    if (!videoId || !cuesFile) {
        console.error('Usage: node scripts/enrich_and_upload.js --video-id <id> --cues <cues.json> [--lang ja] [--category education]');
        process.exit(1);
    }

    if (!title || !channel || !duration) {
        try {
            console.log(`[${videoId}] Fetching video metadata via yt-dlp...`);
            const metaRaw = execSync(`/tmp/voca_whisper/bin/yt-dlp "https://www.youtube.com/watch?v=${videoId}" --dump-json --skip-download`, { 
                encoding: 'utf8', 
                maxBuffer: 50 * 1024 * 1024, 
                stdio: ['pipe', 'pipe', 'ignore'] 
            });
            const meta = JSON.parse(metaRaw);
            title = title || meta.title || `Video ${videoId}`;
            channel = channel || meta.uploader || meta.channel || 'YouTube';
            duration = duration || Math.round(meta.duration || 0);
        } catch (e) {
            console.warn(`[${videoId}] Could not fetch metadata via yt-dlp:`, e.message);
            try {
                const d1Raw = execSync(`npx wrangler d1 execute linguatube-vocab --remote --json --command="SELECT title, channel, duration_seconds FROM video_languages WHERE video_id='${videoId}';"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
                const row = JSON.parse(d1Raw)?.[0]?.results?.[0];
                if (row?.title && !row.title.startsWith('Video ')) {
                    title = title || row.title;
                    channel = channel || row.channel;
                    duration = duration || row.duration_seconds;
                }
            } catch {}
            title = title || `Video ${videoId}`;
            channel = channel || 'YouTube';
            duration = duration || 300;
        }
    }

    const parsedJson = JSON.parse(fs.readFileSync(cuesFile, 'utf8'));
    const rawCues = Array.isArray(parsedJson) ? parsedJson : (parsedJson.segments || []);
    console.log(`[${videoId}] Loaded ${rawCues.length} raw cues`);

    // 1. Morphological Tokenization
    console.log(`[${videoId}] Tokenizing segments with ${lang}...`);
    const cleanText = (t) => (t || '')
        .replace(/&lt;\/?(?:i|b|u|c|font|ruby|rt)[^&]*?&gt;/gi, '')
        .replace(/<\/?(?:i|b|u|c|font|ruby|rt)[^>]*?>/gi, '')
        .replace(/&lt;.*?&gt;/gi, '')
        .replace(/<.*?>/gi, '')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();

    const segmentsToTokenize = rawCues
        .map(c => ({
            start: c.start !== undefined ? c.start : (c.startTime !== undefined ? c.startTime : 0),
            duration: c.duration !== undefined ? c.duration : (c.endTime !== undefined ? (c.endTime - c.startTime) : 3),
            text: cleanText(c.text),
            ...(c.wordTimings ? { wordTimings: c.wordTimings } : {})
        }))
        .filter(c => c.text.length > 0);

    const enrichedSegments = await enrichSegmentsWithTokens(segmentsToTokenize, lang, { kuromojiTimeoutMs: 60000 });
    console.log(`[${videoId}] Successfully enriched ${enrichedSegments.length} segments`);

    // 2. Determine target translation languages
    let target1 = 'vi';
    let target2 = 'en';
    if (lang === 'vi') {
        target1 = 'en';
        target2 = 'ja';
    } else if (lang === 'en') {
        target1 = 'vi';
        target2 = 'ja';
    }

    console.log(`[${videoId}] Preparing dual translations: ${target1} and ${target2}...`);
    let trans1, trans2;
    if (trans1File && fs.existsSync(trans1File)) {
        console.log(`[${videoId}] Loading target1 translations from ${trans1File}`);
        trans1 = JSON.parse(fs.readFileSync(trans1File, 'utf8'));
    } else {
        trans1 = await translateBatch(enrichedSegments.map(s => s.text), lang, target1, { deadline: Date.now() + 180000 });
    }

    if (trans2File && fs.existsSync(trans2File)) {
        console.log(`[${videoId}] Loading target2 translations from ${trans2File}`);
        trans2 = JSON.parse(fs.readFileSync(trans2File, 'utf8'));
    } else {
        trans2 = await translateBatch(enrichedSegments.map(s => s.text), lang, target2, { deadline: Date.now() + 180000 });
    }

    // 3. Build data structures
    const now = Date.now();
    const allWordTimings = [];
    for (const c of rawCues) {
        if (Array.isArray(c.wordTimings)) {
            for (const wt of c.wordTimings) {
                allWordTimings.push({
                    text: wt.text || wt.word || '',
                    start: Number(wt.start) || 0,
                    end: Number(wt.end) || 0
                });
            }
        }
    }

    const primaryPayload = {
        videoId,
        language: lang,
        source: 'ai',
        provider: 'qwen3_asr',
        timestamp: now,
        segments: enrichedSegments,
        wordTimings: allWordTimings
    };

    const payload1 = {
        source,
        sourceLanguage: lang,
        targetLanguage: target1,
        timestamp: now,
        segments: enrichedSegments.map((s, idx) => ({
            start: s.start,
            duration: s.duration,
            text: s.text,
            translation: trans1[idx] || s.text
        }))
    };

    const payload2 = {
        source,
        sourceLanguage: lang,
        targetLanguage: target2,
        timestamp: now,
        segments: enrichedSegments.map((s, idx) => ({
            start: s.start,
            duration: s.duration,
            text: s.text,
            translation: trans2[idx] || s.text
        }))
    };

    // 4. Save to local cache
    const cacheDir = path.resolve('server/transcripts_cache');
    fs.mkdirSync(cacheDir, { recursive: true });

    const primaryCache = path.join(cacheDir, `${videoId}_${lang}.json`);
    const cache1 = path.join(cacheDir, `${videoId}_${lang}_${target1}.json`);
    const cache2 = path.join(cacheDir, `${videoId}_${lang}_${target2}.json`);

    fs.writeFileSync(primaryCache, JSON.stringify(primaryPayload, null, 2), 'utf8');
    fs.writeFileSync(cache1, JSON.stringify(payload1, null, 2), 'utf8');
    fs.writeFileSync(cache2, JSON.stringify(payload2, null, 2), 'utf8');
    console.log(`[${videoId}] Saved cache files to ${cacheDir}`);

    // 5. Upload to Cloudflare R2
    console.log(`[${videoId}] Uploading to Cloudflare R2...`);
    execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/${lang}.json -f "${primaryCache}" --remote`, { stdio: 'pipe' });
    execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/${lang}.ai.json -f "${primaryCache}" --remote`, { stdio: 'pipe' });
    execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/${lang}-${target1}.json -f "${cache1}" --remote`, { stdio: 'pipe' });
    execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/${lang}-${target2}.json -f "${cache2}" --remote`, { stdio: 'pipe' });
    console.log(`[${videoId}] R2 upload complete!`);

    // 6. Grade level score
    console.log(`[${videoId}] Scoring video transcript for ${lang}...`);
    const grade = scoreVideoTranscript(enrichedSegments, lang);
    console.log(`[${videoId}] Grade result:`, JSON.stringify(grade));

    const levelsJson = JSON.stringify({
        [lang]: {
            level: grade.level,
            tier: grade.tier,
            score: grade.score,
            confidence: 0.85,
            method: 'server_linguistics',
            language: lang,
            isProvisional: false,
            updatedAt: Math.floor(now / 1000),
            speechRateCpm: grade.speechRateCpm,
            speechRateUnit: 'cpm',
            grammarCount: grade.grammarCount,
            breakdown: grade.breakdown || {}
        }
    });

    // 7. Update Cloudflare D1
    console.log(`[${videoId}] Updating Cloudflare D1 video_languages...`);
    const escapedTitle = title.replace(/'/g, "''");
    const escapedChannel = channel.replace(/'/g, "''");
    const updateSql = `
        INSERT INTO video_languages 
        (video_id, title, channel, duration_seconds, available_languages, sub_languages, primary_language, category, levels, ai_languages, created_at, updated_at)
        VALUES (
            '${videoId}',
            '${escapedTitle}',
            '${escapedChannel}',
            ${duration || 0},
            '["${lang}"]',
            '["${lang}","${target1}","${target2}"]',
            '${lang}',
            '${category}',
            '${levelsJson.replace(/'/g, "''")}',
            '["${lang}"]',
            strftime('%s', 'now'),
            strftime('%s', 'now')
        )
        ON CONFLICT(video_id) DO UPDATE SET
            title = COALESCE(excluded.title, video_languages.title),
            channel = COALESCE(excluded.channel, video_languages.channel),
            duration_seconds = COALESCE(excluded.duration_seconds, video_languages.duration_seconds),
            sub_languages = excluded.sub_languages,
            primary_language = excluded.primary_language,
            category = excluded.category,
            levels = excluded.levels,
            ai_languages = '["${lang}"]',
            updated_at = strftime('%s', 'now');
    `;
    const tmpSqlFile = path.join(cacheDir, `update_${videoId}.sql`);
    fs.writeFileSync(tmpSqlFile, updateSql.trim(), 'utf8');
    execSync(`npx wrangler d1 execute linguatube-vocab --remote -y --file="${tmpSqlFile}"`, { stdio: 'pipe' });
    console.log(`[${videoId}] D1 updated successfully! Done.`);
    process.exit(0);
}

main().catch(err => {
    console.error('Fatal error in enrich_and_upload:', err);
    process.exit(1);
});
