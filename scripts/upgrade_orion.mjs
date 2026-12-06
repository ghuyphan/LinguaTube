#!/usr/bin/env node
/**
 * Upgrade Subtitles & Translations for Orion (Acoustic Arrange) - Sangatsu no Lion (ver. Marie☆FD)
 * Video ID: knUMag0Iu0g
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { scoreVideoTranscript } from '../functions-src/utils/video-grader.js';

const videoId = 'knUMag0Iu0g';
const sourceLang = 'ja';
const category = 'music';
const title = "オリオン (Orion – Acoustic Arrange) Sangatsu no Lion | ver. Marie☆FD";
const channel = "Marie☆FD";
const duration = 289;

const enrichedFile = '/tmp/orion_enriched.json';
const viTransFile = '/tmp/orion_vi_translations.json';
const enTransFile = '/tmp/orion_en_translations.json';

const enriched = JSON.parse(fs.readFileSync(enrichedFile, 'utf8'));
const viTranslations = JSON.parse(fs.readFileSync(viTransFile, 'utf8'));
const enTranslations = JSON.parse(fs.readFileSync(enTransFile, 'utf8'));

if (enriched.length !== 53 || viTranslations.length !== 53 || enTranslations.length !== 53) {
  throw new Error(`Length mismatch: enriched=${enriched.length}, vi=${viTranslations.length}, en=${enTranslations.length}`);
}

console.log(`[${videoId}] Loaded ${enriched.length} enriched Japanese segments with 53 VI and EN translations.`);

// Ensure wordTimings on each segment has both word and text
const allWordTimings = [];
for (const seg of enriched) {
  if (Array.isArray(seg.wordTimings)) {
    seg.wordTimings = seg.wordTimings.map(wt => ({
      word: wt.word || wt.text || '',
      text: wt.text || wt.word || '',
      start: Number(wt.start) || 0,
      end: Number(wt.end) || 0
    }));
    for (const wt of seg.wordTimings) {
      allWordTimings.push({ ...wt });
    }
  }
}

console.log(`[${videoId}] Preserved ${allWordTimings.length} total word timings across cues.`);

const now = Date.now();

const primaryPayload = {
  videoId,
  language: sourceLang,
  source: 'ai',
  provider: 'qwen3_asr',
  timestamp: now,
  segments: enriched,
  wordTimings: allWordTimings
};

const viPayload = {
  videoId,
  sourceLanguage: sourceLang,
  targetLanguage: 'vi',
  source: 'human_curated',
  quality: 100,
  timestamp: now,
  segments: enriched.map((s, idx) => ({
    start: s.start,
    duration: s.duration,
    text: s.text,
    translation: viTranslations[idx]
  }))
};

const enPayload = {
  videoId,
  sourceLanguage: sourceLang,
  targetLanguage: 'en',
  source: 'human_curated',
  quality: 100,
  timestamp: now,
  segments: enriched.map((s, idx) => ({
    start: s.start,
    duration: s.duration,
    text: s.text,
    translation: enTranslations[idx]
  }))
};

// 1. Write to local cache
const cacheDir = path.resolve('server/transcripts_cache');
fs.mkdirSync(cacheDir, { recursive: true });

const primaryCache = path.join(cacheDir, `${videoId}_${sourceLang}.json`);
const viCache = path.join(cacheDir, `${videoId}_${sourceLang}_vi.json`);
const enCache = path.join(cacheDir, `${videoId}_${sourceLang}_en.json`);

fs.writeFileSync(primaryCache, JSON.stringify(primaryPayload, null, 2), 'utf8');
fs.writeFileSync(viCache, JSON.stringify(viPayload, null, 2), 'utf8');
fs.writeFileSync(enCache, JSON.stringify(enPayload, null, 2), 'utf8');
console.log(`[${videoId}] Saved cache files to ${cacheDir}`);

// 2. Upload to Cloudflare R2
console.log(`[${videoId}] Uploading transcripts and translations to Cloudflare R2...`);
execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/ja.json -f "${primaryCache}" --remote`, { stdio: 'inherit' });
execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/ja.ai.json -f "${primaryCache}" --remote`, { stdio: 'inherit' });
execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/ja-vi.json -f "${viCache}" --remote`, { stdio: 'inherit' });
execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/ja-en.json -f "${enCache}" --remote`, { stdio: 'inherit' });
console.log(`[${videoId}] Successfully uploaded 4 R2 objects!`);

// 3. Re-grade video transcript
console.log(`[${videoId}] Scoring video transcript...`);
const grade = scoreVideoTranscript(enriched, sourceLang);
console.log(`[${videoId}] Grade:`, JSON.stringify(grade));

const levelsJson = JSON.stringify({
  [sourceLang]: {
    level: grade.level,
    tier: grade.tier,
    score: grade.score,
    confidence: 0.85,
    method: 'server_linguistics',
    language: sourceLang,
    isProvisional: false,
    updatedAt: Math.floor(now / 1000),
    speechRateCpm: grade.speechRateCpm,
    speechRateUnit: 'cpm',
    grammarCount: grade.grammarCount,
    breakdown: grade.breakdown || {}
  }
});

// 4. Update Cloudflare D1
console.log(`[${videoId}] Updating Cloudflare D1 video_languages...`);
const updateSql = `
  INSERT INTO video_languages 
  (video_id, title, channel, duration_seconds, available_languages, sub_languages, primary_language, category, levels, ai_languages, created_at, updated_at)
  VALUES (
      '${videoId}',
      '${title.replace(/'/g, "''")}',
      '${channel.replace(/'/g, "''")}',
      ${duration},
      '["${sourceLang}"]',
      '["${sourceLang}","vi","en"]',
      '${sourceLang}',
      '${category}',
      '${levelsJson.replace(/'/g, "''")}',
      '["${sourceLang}"]',
      strftime('%s', 'now'),
      strftime('%s', 'now')
  )
  ON CONFLICT(video_id) DO UPDATE SET
      title = excluded.title,
      channel = excluded.channel,
      duration_seconds = excluded.duration_seconds,
      sub_languages = excluded.sub_languages,
      primary_language = excluded.primary_language,
      category = excluded.category,
      levels = excluded.levels,
      ai_languages = excluded.ai_languages,
      updated_at = strftime('%s', 'now');
`;

const tmpSqlFile = path.join(cacheDir, `update_${videoId}.sql`);
fs.writeFileSync(tmpSqlFile, updateSql.trim(), 'utf8');
execSync(`npx wrangler d1 execute linguatube-vocab --remote -y --file="${tmpSqlFile}"`, { stdio: 'inherit' });
console.log(`[${videoId}] D1 updated successfully! Done.`);
