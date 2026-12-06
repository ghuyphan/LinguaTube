#!/usr/bin/env node
/**
 * Apply Production Upgrade for YOASOBI - Idol (ZRtdQ81jPUQ)
 * 1. Takes aligned cues with wordTimings from /tmp/idol_aligned_production.json
 * 2. Morphologically enriches with Kuromoji (Furigana rubyParts, romaji, POS)
 * 3. Binds the 76 human-curated Oshi-no-Ko lore translations (VI and EN)
 * 4. Writes local cache files in server/transcripts_cache/
 * 5. Uploads to Cloudflare R2:
 *    - transcripts/ZRtdQ81jPUQ/ja.json
 *    - transcripts/ZRtdQ81jPUQ/ja.ai.json
 *    - translations/ZRtdQ81jPUQ/ja-vi.json
 *    - translations/ZRtdQ81jPUQ/ja-en.json
 * 6. Updates Cloudflare D1 video_languages
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { enrichSegmentsWithTokens } from '../functions-src/utils/tokenizer.js';

const videoId = 'ZRtdQ81jPUQ';
const sourceLang = 'ja';

// 1. Read translations from scripts/upgrade_yoasobi_idol.mjs
const upgradeCode = fs.readFileSync('scripts/upgrade_yoasobi_idol.mjs', 'utf8');
const viMatch = upgradeCode.match(/const viTranslations = (\[[\s\S]*?\]);/);
const enMatch = upgradeCode.match(/const enTranslations = (\[[\s\S]*?\]);/);

if (!viMatch || !enMatch) {
  throw new Error("Could not extract translations from upgrade_yoasobi_idol.mjs");
}

const viTranslations = eval(viMatch[1]);
const enTranslations = eval(enMatch[1]);

if (viTranslations.length !== 76 || enTranslations.length !== 76) {
  throw new Error(`Translations length mismatch: vi=${viTranslations.length}, en=${enTranslations.length}`);
}

// 2. Load aligned cues from /tmp/idol_aligned_production.json
const rawAligned = fs.readFileSync('/tmp/idol_aligned_production.json', 'utf8');
const alignedCues = JSON.parse(rawAligned);

if (alignedCues.length !== 76) {
  throw new Error(`Aligned cues length mismatch: expected 76, got ${alignedCues.length}`);
}

console.log(`[${videoId}] Loaded ${alignedCues.length} aligned cues and 76 curated translations.`);

async function run() {
  // 3. Tokenize cues with Kuromoji
  console.log(`[${videoId}] Enriching cues with Kuromoji tokens...`);
  const segmentsToTokenize = alignedCues.map(c => ({
    start: c.start,
    duration: c.duration,
    text: c.text,
    wordTimings: c.wordTimings
  }));

  const enrichedSegments = await enrichSegmentsWithTokens(segmentsToTokenize, 'ja', { kuromojiTimeoutMs: 60000 });
  console.log(`[${videoId}] Successfully enriched ${enrichedSegments.length} segments with Kuromoji.`);

  // Validate invariants
  const allWordTimings = [];
  for (let i = 0; i < enrichedSegments.length; i++) {
    const s = enrichedSegments[i];
    if (!s.wordTimings || s.wordTimings.length === 0) {
      throw new Error(`Segment ${i} missing wordTimings!`);
    }
    if (!s.tokens || s.tokens.length === 0) {
      throw new Error(`Segment ${i} missing tokens!`);
    }
    allWordTimings.push(...s.wordTimings);

    if (i > 0) {
      const prev = enrichedSegments[i - 1];
      const prevEnd = prev.start + prev.duration;
      if (s.start < prev.start + 0.25) {
        throw new Error(`Monotonicity violation between segment ${i-1} and ${i}`);
      }
      if (prevEnd > s.start) {
        throw new Error(`Display overlap violation: segment ${i-1} end ${prevEnd} > segment ${i} start ${s.start}`);
      }
    }
  }

  const now = Date.now();

  // Construct transcript payload
  const transcriptPayload = {
    videoId,
    language: sourceLang,
    source: 'native',
    provider: 'voca_qwen3_aligner',
    timestamp: now,
    segments: enrichedSegments,
    wordTimings: allWordTimings
  };

  // Construct translation payloads
  const viSegments = enrichedSegments.map((s, idx) => ({
    start: s.start,
    duration: s.duration,
    text: s.text,
    translation: viTranslations[idx]
  }));

  const enSegments = enrichedSegments.map((s, idx) => ({
    start: s.start,
    duration: s.duration,
    text: s.text,
    translation: enTranslations[idx]
  }));

  const viPayload = {
    videoId,
    sourceLang,
    targetLang: 'vi',
    sourceLanguage: sourceLang,
    targetLanguage: 'vi',
    segments: viSegments,
    source: 'human_curated',
    quality: 100,
    timestamp: now
  };

  const enPayload = {
    videoId,
    sourceLang,
    targetLang: 'en',
    sourceLanguage: sourceLang,
    targetLanguage: 'en',
    segments: enSegments,
    source: 'human_curated',
    quality: 100,
    timestamp: now
  };

  // 4. Save to local cache
  const cacheDir = path.join(process.cwd(), 'server', 'transcripts_cache');
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  const jaFile = path.join(cacheDir, `${videoId}_ja.json`);
  const viFile = path.join(cacheDir, `${videoId}_ja_vi.json`);
  const enFile = path.join(cacheDir, `${videoId}_ja_en.json`);

  fs.writeFileSync(jaFile, JSON.stringify(transcriptPayload, null, 2), 'utf8');
  fs.writeFileSync(viFile, JSON.stringify(viPayload, null, 2), 'utf8');
  fs.writeFileSync(enFile, JSON.stringify(enPayload, null, 2), 'utf8');
  console.log(`[${videoId}] Wrote updated cache files to ${cacheDir}`);

  // 5. Upload to Cloudflare R2
  console.log(`[${videoId}] Uploading transcripts to Cloudflare R2...`);
  execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/ja.json --file="${jaFile}" --remote`, { stdio: 'inherit' });
  execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/ja.ai.json --file="${jaFile}" --remote`, { stdio: 'inherit' });

  console.log(`[${videoId}] Uploading dual subtitle translations to Cloudflare R2...`);
  execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/ja-vi.json --file="${viFile}" --remote`, { stdio: 'inherit' });
  execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/ja-en.json --file="${enFile}" --remote`, { stdio: 'inherit' });

  // 6. Update Cloudflare D1
  console.log(`[${videoId}] Updating Cloudflare D1 video_languages...`);
  const sql = `UPDATE video_languages SET sub_languages = '["ja","vi","en"]', ai_languages = '[]', category = 'music', updated_at = strftime('%s','now') WHERE video_id = '${videoId}';`;
  execSync(`npx wrangler d1 execute linguatube-vocab --remote --command="${sql}"`, { stdio: 'inherit' });

  console.log(`[${videoId}] Upgrade and upload completely successful!`);
}

run().catch(err => {
  console.error("FATAL ERROR:", err);
  process.exit(1);
});
