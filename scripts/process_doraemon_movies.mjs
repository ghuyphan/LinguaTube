#!/usr/bin/env node
/**
 * Process Full Doraemon Movies locally on Apple Silicon Metal GPU (Qwen3-ASR)
 * 1. fB5wx0c1TiY: 映画ドラえもん のび太の南極カチコチ大冒険 (2017) - 100.9m
 * 2. Kc5SzceuWgk: 映画ドラえもん 新・のび太の日本誕生 (2016) - 103.9m
 */

import { execSync } from 'child_process';
import fs from 'fs';

const movies = [
  {
    video_id: 'fB5wx0c1TiY',
    title: '映画ドラえもん のび太の南極カチコチ大冒険',
    channel: 'Parid',
    duration: 6054,
    category: 'anime_drama'
  },
  {
    video_id: 'Kc5SzceuWgk',
    title: '映画ドラえもん 新・のび太の日本誕生',
    channel: 'jinm',
    duration: 6235,
    category: 'anime_drama'
  }
];

async function main() {
  console.log(`=== Processing ${movies.length} Doraemon Theatrical Movies on Apple Silicon GPU ===\n`);

  for (let i = 0; i < movies.length; i++) {
    const movie = movies[i];
    const { video_id, title, channel, duration, category } = movie;
    const progress = `[${i + 1}/${movies.length}]`;
    const startTs = Date.now();

    console.log(`\n======================================================`);
    console.log(`${progress} Movie: ${video_id} (~${Math.round(duration / 60)} min) - "${title}"`);
    console.log(`======================================================`);

    const cuesFile = `/tmp/cues_${video_id}.json`;

    try {
      // Step 1: Transcribe & Chunk via Qwen3-ASR on Apple Silicon Metal GPU
      console.log(`${progress} Transcribing audio on Apple Silicon GPU (Qwen3-ASR 1.7B)...`);
      execSync(
        `/tmp/voca_whisper/bin/python3 scripts/qwen_process_video.py --video-id="${video_id}" --lang="ja" --model="Qwen/Qwen3-ASR-1.7B" --out-cues="${cuesFile}"`,
        { stdio: 'inherit' }
      );

      if (!fs.existsSync(cuesFile)) {
        throw new Error(`Cues file was not generated: ${cuesFile}`);
      }

      const cuesData = JSON.parse(fs.readFileSync(cuesFile, 'utf8'));
      console.log(`${progress} Generated ${cuesData.length} clean cues!`);

      // Step 2: Enrich with Kuromoji, initial translations, R2 upload & D1 registration
      console.log(`${progress} Tokenizing with Kuromoji & registering in R2 and D1...`);
      const escapedTitle = title.replace(/"/g, '\\"');
      const escapedChannel = channel.replace(/"/g, '\\"');
      execSync(
        `node scripts/enrich_and_upload.js --video-id="${video_id}" --cues="${cuesFile}" --lang="ja" --category="${category}" --title="${escapedTitle}" --channel="${escapedChannel}" --duration="${duration}"`,
        { stdio: 'inherit' }
      );

      const elapsedMin = ((Date.now() - startTs) / 60000).toFixed(1);
      console.log(`\n✅ ${progress} ${video_id} ("${title}") COMPLETED in ${elapsedMin} minutes!`);
    } catch (err) {
      console.error(`\n❌ ${progress} ${video_id} FAILED:`, err.message);
    }
  }

  console.log(`\n=== All Movies Processed on Device! ===`);
}

main();
