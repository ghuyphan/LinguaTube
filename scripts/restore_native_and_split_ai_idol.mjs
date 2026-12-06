#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const videoId = 'ZRtdQ81jPUQ';
const sourceLang = 'ja';

// 1. Load current AI-upgraded file & original refined file
const currentFile = path.resolve('server/transcripts_cache', `${videoId}_ja.json`);
const refinedFile = '/tmp/refined_cues.json';

const currentData = JSON.parse(fs.readFileSync(currentFile, 'utf8'));
const refinedCues = JSON.parse(fs.readFileSync(refinedFile, 'utf8'));

if (currentData.segments.length !== 76 || refinedCues.length !== 76) {
  throw new Error(`Length mismatch: current=${currentData.segments.length}, refined=${refinedCues.length}`);
}

// 2. Build Native Payload (clean original human-aligned track, NO wordTimings)
const nativeSegments = refinedCues.map((r, i) => ({
  start: r.orig_start,
  duration: r.orig_duration,
  text: r.text,
  tokens: currentData.segments[i].tokens
}));

const nativePayload = {
  videoId,
  language: sourceLang,
  source: 'human_aligned',
  timestamp: 1794891724961,
  segments: nativeSegments
};

// 3. Build AI Payload (upgraded acoustic forced alignment WITH wordTimings)
const aiSegments = currentData.segments.map(s => ({
  start: s.start,
  duration: s.duration,
  text: s.text,
  wordTimings: s.wordTimings,
  tokens: s.tokens
}));

const allWordTimings = currentData.wordTimings || [];

const aiPayload = {
  videoId,
  language: sourceLang,
  source: 'ai',
  provider: 'qwen3_asr',
  timestamp: Date.now(),
  segments: aiSegments,
  wordTimings: allWordTimings
};

// 4. Save to server/transcripts_cache/
const cacheDir = path.resolve('server/transcripts_cache');
const nativeCache = path.join(cacheDir, `${videoId}_ja.json`);
const aiCache = path.join(cacheDir, `${videoId}_ja.ai.json`);

fs.writeFileSync(nativeCache, JSON.stringify(nativePayload, null, 2), 'utf8');
fs.writeFileSync(aiCache, JSON.stringify(aiPayload, null, 2), 'utf8');
console.log(`Saved native cache to ${nativeCache}`);
console.log(`Saved AI cache to ${aiCache}`);

// 5. Upload to Cloudflare R2
console.log(`Uploading native track to R2: transcripts/${videoId}/ja.json...`);
execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/ja.json --file="${nativeCache}" --remote`, { stdio: 'inherit' });

console.log(`Uploading AI track to R2: transcripts/${videoId}/ja.ai.json...`);
execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/ja.ai.json --file="${aiCache}" --remote`, { stdio: 'inherit' });

// 6. Update Cloudflare D1 video_languages
console.log(`Updating Cloudflare D1 video_languages...`);
const sql = `UPDATE video_languages SET available_languages = '["ja"]', ai_languages = '["ja"]', sub_languages = '["ja","vi","en"]', category = 'music', updated_at = strftime('%s','now') WHERE video_id = '${videoId}';`;
const sqlFile = path.join(cacheDir, `update_ai_${videoId}.sql`);
fs.writeFileSync(sqlFile, sql, 'utf8');
execSync(`npx wrangler d1 execute linguatube-vocab --remote -y --file="${sqlFile}"`, { stdio: 'inherit' });

console.log('Successfully separated Native and AI subtitle tracks for Idol in R2 & D1!');
