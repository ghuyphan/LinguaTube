#!/usr/bin/env node
/**
 * Batch Upgrade AI Subtitle Videos with Qwen3-ASR (Apple Silicon Metal GPU)
 * Upgrades all AI-subtitled videos to have word-level timestamps (wordTimings),
 * matching the Bad Day (ElevenLabs) structure, with fine-tuned acoustic timing.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const DB_NAME = 'linguatube-vocab';
const PYTHON_PATH = '/tmp/voca_whisper/bin/python3';
const PIPELINE_SCRIPT = path.resolve('scripts/qwen_acoustic_pipeline.py');
const ENRICH_SCRIPT = path.resolve('scripts/enrich_and_upload.js');
const TRACKING_FILE = path.resolve('scripts/upgraded_word_timings.json');

function loadUpgradedSet() {
  if (fs.existsSync(TRACKING_FILE)) {
    try {
      const arr = JSON.parse(fs.readFileSync(TRACKING_FILE, 'utf8'));
      return new Set(arr);
    } catch {}
  }
  return new Set();
}

function saveUpgradedSet(set) {
  fs.writeFileSync(TRACKING_FILE, JSON.stringify(Array.from(set), null, 2), 'utf8');
}

function getCandidateVideos() {
  const cmd = `npx wrangler d1 execute ${DB_NAME} --remote --json --command="SELECT video_id, title, channel, primary_language, category, duration_seconds, sub_languages, ai_languages FROM video_languages WHERE ai_languages IS NOT NULL AND ai_languages != '[]' AND ai_languages != '' ORDER BY duration_seconds ASC"`;
  const out = execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] });
  const rows = JSON.parse(out)[0].results;

  return rows.map(v => {
    let lang = v.primary_language;
    if (!lang) {
      try {
        const ai = JSON.parse(v.ai_languages || '[]');
        lang = ai[0];
      } catch {}
    }
    // Specific overrides
    if (v.video_id === 'LRqKVggwhpk') lang = 'en';
    if (v.video_id === 'GfS1_DEvsVg') lang = 'ja';
    if (v.video_id === 'V6SrjHDisDs') lang = 'zh';
    if (v.video_id === 'kYzdQ_tBdaI') lang = 'zh';

    return {
      ...v,
      resolved_lang: lang || 'ja',
      category: v.category || 'general'
    };
  });
}

async function processVideo(video, index, total, upgradedSet) {
  const vid = video.video_id;
  const lang = video.resolved_lang;
  const cat = video.category;
  const cuesPath = `/tmp/cues_${vid}.json`;

  const m = Math.floor((video.duration_seconds || 0) / 60);
  const s = (video.duration_seconds || 0) % 60;
  const durStr = `${m}:${s < 10 ? '0' : ''}${s}`;

  console.log(`\n======================================================`);
  console.log(`[${index + 1}/${total}] Processing ${vid} (${durStr}) [${lang}]`);
  console.log(`Title: ${video.title || 'Untitled'}`);
  console.log(`======================================================`);

  try {
    // 1. Run Qwen3 acoustic pipeline
    console.log(`[${vid}] Step 1: Extracting acoustic word timestamps via Qwen3-ASR (Metal GPU)...`);
    const qwenCmd = `${PYTHON_PATH} ${PIPELINE_SCRIPT} --video-id "${vid}" --lang "${lang}" --out-cues "${cuesPath}"`;
    execSync(qwenCmd, { stdio: 'inherit' });

    if (!fs.existsSync(cuesPath) || fs.statSync(cuesPath).size < 20) {
      throw new Error(`Cues file was not generated or is empty: ${cuesPath}`);
    }

    // 2. Run enrich & upload
    console.log(`[${vid}] Step 2: Enriching with wordTimings, tokens, dual translations, R2 upload & D1...`);
    const enrichCmd = `node ${ENRICH_SCRIPT} --video-id "${vid}" --lang "${lang}" --cues "${cuesPath}" --category "${cat}"`;
    execSync(enrichCmd, { stdio: 'inherit' });

    // 3. Clean up cues file
    try {
      fs.unlinkSync(cuesPath);
    } catch {}

    upgradedSet.add(vid);
    saveUpgradedSet(upgradedSet);

    console.log(`[${vid}] ✅ Upgrade completed successfully with wordTimings!`);
    return { success: true, video_id: vid };
  } catch (err) {
    console.error(`[${vid}] ❌ Failed:`, err.message);
    return { success: false, video_id: vid, error: err.message };
  }
}

async function main() {
  const upgradedSet = loadUpgradedSet();
  // Ensure bad day (9n3T9f0uul0) and test video (vULntXmZRuw) are already marked
  upgradedSet.add('9n3T9f0uul0');
  upgradedSet.add('vULntXmZRuw');
  saveUpgradedSet(upgradedSet);

  const allVideos = getCandidateVideos();
  // Filter out already upgraded and videos > 60 mins (e.g. 120 min movie)
  const pendingVideos = allVideos.filter(v => !upgradedSet.has(v.video_id) && (v.duration_seconds || 0) <= 3600);

  console.log(`Total candidate AI videos: ${allVideos.length}`);
  console.log(`Already upgraded with wordTimings: ${upgradedSet.size}`);
  console.log(`Pending for upgrade: ${pendingVideos.length}`);

  const results = [];
  for (let i = 0; i < pendingVideos.length; i++) {
    const res = await processVideo(pendingVideos[i], i, pendingVideos.length, upgradedSet);
    results.push(res);
  }

  console.log(`\n================ BATCH UPGRADE COMPLETE ================`);
  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);
  console.log(`Total processed: ${results.length}`);
  console.log(`Successful: ${successful.length}`);
  console.log(`Failed: ${failed.length}`);
  if (failed.length > 0) {
    console.log('Failed videos:\n', failed.map(f => `${f.video_id}: ${f.error}`).join('\n'));
  }
}

main().catch(err => {
  console.error('Fatal error in batch runner:', err);
  process.exit(1);
});
