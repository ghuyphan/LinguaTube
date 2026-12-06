#!/usr/bin/env node
/**
 * Master Song Synchronization Orchestrator
 * Usage: node scripts/sync_song.js <videoId> [lang] [lyricsFile]
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const videoId = process.argv[2];
const lang = process.argv[3] || 'ja';
let lyricsFile = process.argv[4];

if (!videoId) {
    console.error('Usage: node scripts/sync_song.js <videoId> [lang] [lyricsFile]');
    process.exit(1);
}

const workDir = `/tmp/sync_${videoId}`;
fs.mkdirSync(workDir, { recursive: true });

// 1. If lyricsFile not provided, try to extract from YouTube description
if (!lyricsFile || !fs.existsSync(lyricsFile)) {
    const autoLyricsPath = path.join(workDir, 'lyrics.txt');
    if (!fs.existsSync(autoLyricsPath)) {
        console.log(`[${videoId}] Extracting video description from YouTube...`);
        const jsonOut = execSync(
            `/tmp/voca_whisper/bin/yt-dlp --extractor-args "youtube:player_client=android" --dump-json "https://www.youtube.com/watch?v=${videoId}"`,
            { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
        );
        const info = JSON.parse(jsonOut);
        const desc = info.description || '';

        // Try to locate lyric block in description (often delimited by --, ==, or after 作詞/Lyrics)
        let lyricBlock = '';
        const lines = desc.split('\n');
        
        // Find lines that look like lyrics
        const dashIndices = [];
        lines.forEach((l, idx) => {
            if (/^[-=ー~_]{2,}$/.test(l.trim())) dashIndices.push(idx);
        });

        if (dashIndices.length >= 2) {
            lyricBlock = lines.slice(dashIndices[0] + 1, dashIndices[1]).join('\n');
        }

        if (!lyricBlock || lyricBlock.trim().length < 50) {
            console.error(`[${videoId}] Could not auto-extract lyrics from description. Please provide lyricsFile explicitly.`);
            process.exit(1);
        }

        fs.writeFileSync(autoLyricsPath, lyricBlock.trim(), 'utf8');
        lyricsFile = autoLyricsPath;
        console.log(`[${videoId}] Auto-extracted lyrics saved to ${lyricsFile}`);
    } else {
        lyricsFile = autoLyricsPath;
    }
}

// 2. Run forced acoustic alignment
const cuesFile = path.join(workDir, 'cues.json');
console.log(`[${videoId}] Running forced acoustic alignment with Qwen3-ASR (Apple Silicon MLX Metal GPU)...`);
execSync(
    `/tmp/voca_whisper/bin/python3 scripts/align_audio.py --video-id="${videoId}" --lang="${lang}" --lyrics-file="${lyricsFile}" --out-cues="${cuesFile}"`,
    { stdio: 'inherit' }
);

// 3. Run tokenization, translation, R2 upload & D1 grading
console.log(`[${videoId}] Running tokenization, translations, R2 upload & D1 grading...`);
execSync(
    `node scripts/enrich_and_upload.js --video-id="${videoId}" --lang="${lang}" --cues="${cuesFile}"`,
    { stdio: 'inherit' }
);

console.log(`[${videoId}] 🎉 ALL PIPELINE STAGES COMPLETED SUCCESSFULLY!`);
