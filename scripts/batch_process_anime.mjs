#!/usr/bin/env node
/**
 * Batch Process Anime Episodes (Shin-chan & Atashin'chi) with Qwen3-ASR (Apple Silicon Metal GPU)
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const QUEUE_FILE = 'scripts/anime_batch_queue.json';

async function run() {
    if (!fs.existsSync(QUEUE_FILE)) {
        console.error(`Queue file not found: ${QUEUE_FILE}`);
        process.exit(1);
    }

    const videos = JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8'));
    const total = videos.length;
    console.log(`=== Starting Batch Processing for ${total} Anime Episodes with Qwen3-ASR ===\n`);

    // Check existing videos in D1 to allow seamless resume
    const existingIds = new Set();
    try {
        console.log(`Checking existing Japanese videos in D1...`);
        const d1Json = execSync(
            `npx wrangler d1 execute linguatube-vocab --remote --json --command="SELECT video_id FROM video_languages WHERE primary_language = 'ja';"`,
            { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
        );
        const rows = JSON.parse(d1Json)?.[0]?.results || [];
        rows.forEach(r => existingIds.add(r.video_id));
        console.log(`Found ${existingIds.size} already processed Japanese videos in D1.\n`);
    } catch (e) {
        console.warn(`Could not fetch existing IDs from D1:`, e.message);
    }

    const results = {
        succeeded: [],
        skipped: [],
        failed: []
    };

    for (let i = 0; i < total; i++) {
        const item = videos[i];
        const { video_id, category = 'anime_drama', title, duration, channel } = item;
        const progress = `[${i + 1}/${total}]`;
        const startTs = Date.now();

        if (existingIds.has(video_id)) {
            console.log(`⏩ ${progress} Skipping ${video_id} - already exists in D1`);
            results.skipped.push(video_id);
            continue;
        }

        console.log(`\n======================================================`);
        console.log(`${progress} Processing: ${video_id} (~${Math.round(duration / 60)}m) - "${title}"`);
        console.log(`======================================================`);

        const cuesFile = `/tmp/cues_${video_id}.json`;

        try {
            // Step 1: Transcribe & Chunk via Qwen3-ASR on Apple Silicon Metal GPU
            console.log(`${progress} Running Qwen3-ASR transcription on Metal GPU...`);
            execSync(
                `/tmp/voca_whisper/bin/python3 scripts/qwen_process_video.py --video-id="${video_id}" --lang="ja" --out-cues="${cuesFile}"`,
                { stdio: 'inherit' }
            );

            if (!fs.existsSync(cuesFile)) {
                throw new Error(`Cues file was not generated: ${cuesFile}`);
            }

            // Step 2: Enrich with Kuromoji, translate dual sub, upload to R2, update D1
            console.log(`${progress} Running Kuromoji tokenization & dual upload...`);
            const escapedTitle = (title || `Anime - ${video_id}`).replace(/"/g, '\\"');
            const escapedChannel = (channel || 'YouTube').replace(/"/g, '\\"');
            execSync(
                `node scripts/enrich_and_upload.js --video-id="${video_id}" --cues="${cuesFile}" --lang="ja" --category="${category}" --title="${escapedTitle}" --channel="${escapedChannel}" --duration="${duration}"`,
                { stdio: 'inherit' }
            );

            const elapsedSec = Math.round((Date.now() - startTs) / 1000);
            console.log(`\n✅ ${progress} ${video_id} COMPLETED in ${elapsedSec}s!`);
            results.succeeded.push({ video_id, title, duration, elapsedSec });

            // Clean up cues
            if (fs.existsSync(cuesFile)) {
                fs.unlinkSync(cuesFile);
            }
        } catch (err) {
            console.error(`\n❌ ${progress} ${video_id} FAILED:`, err.message);
            results.failed.push({ video_id, error: err.message });
        }
    }

    console.log(`\n======================================================`);
    console.log(`=== Batch Summary ===`);
    console.log(`Total: ${total}`);
    console.log(`Succeeded: ${results.succeeded.length}`);
    console.log(`Skipped: ${results.skipped.length}`);
    console.log(`Failed: ${results.failed.length}`);
    console.log(`======================================================`);

    fs.writeFileSync('/tmp/anime_batch_results.json', JSON.stringify(results, null, 2), 'utf8');
}

run();
