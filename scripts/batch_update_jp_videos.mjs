#!/usr/bin/env node
/**
 * Batch Update Japanese Videos with Qwen3-ASR (Apple Silicon Metal GPU)
 * Automatically processes all non-music, non-news Japanese videos in catalog.
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const TARGET_VIDEOS = [
    { video_id: "AQdI1o2D32I", duration: 349, category: "education", title: "Fuku (Wipe) and Fuku (Blow) | Complete Beginner Comprehensible Input" },
    { video_id: "GUqFU5u7rLQ", duration: 381, category: "education", title: "Japanese Listening Practice With A Story #1 | Family [Beginner Level 1]" },
    { video_id: "-x5KQXpb3zU", duration: 571, category: "conversation", title: "日本人は雨の日、何して過ごす？☔ 梅雨のお話｜やさしい日本語Podcast" },
    { video_id: "q8MosKYDcws", duration: 677, category: "education", title: "【Japanese listening】How was your childhood? /using causative and causative passive" },
    { video_id: "5ZeHtRKHl7Y", duration: 800, category: "education", title: "東京Vlog／Tokyo Vlog 【飲食店やホテルの会話】" },
    { video_id: "lXcXkOa5LAU", duration: 820, category: "education", title: "【N5】Easy Japanese Conversation Podcast with @OkkeiJapanese" },
    { video_id: "mI2v6iatf6Y", duration: 851, category: "general", title: "【Everyday Japanese Listening】My ideal house🏡" },
    { video_id: "ufNTZZ2zX2E", duration: 865, category: "conversation", title: "ため口で話す / Casual talk in Japanese - Feeling behind in life-【日本語リスニング】" },
    { video_id: "FerhHlgUn7U", duration: 889, category: "vlog", title: "傷つくことについて Japanese Listening Practice N3・N2 level" },
    { video_id: "J_1p8pCcFPU", duration: 942, category: "education", title: "EP017 (N2-N1)| Natural Japanese Speaking Style | 自然な話し方" },
    { video_id: "kIDaXEnkjmk", duration: 1050, category: "vlog", title: "【日本語散歩Vlog♯7】留学するか悩んでいる人に伝えたいこと" },
    { video_id: "C3oPjuudXas", duration: 1082, category: "vlog", title: "Japanese Listening Practice | Supermarket and Christmas in Japan" },
    { video_id: "wiQAOCBnn-c", duration: 1102, category: "general", title: "SURPRISING Her with Fluent Japanese on OmeTV" },
    { video_id: "ROQByxjyXK4", duration: 1109, category: "education", title: "🇯🇵🎮Learn Japanese with Video Games (Fast Food Simulator EP01) Beginner Japanese Comprehensible Input" },
    { video_id: "r-AqwakzKCA", duration: 1415, category: "conversation", title: "新年に乾杯！今年の目標やチャンネルの方針、いけちゃんの本名など雑談とウーバーイーツ" },
    { video_id: "SmxSCZzV7j0", duration: 1460, category: "conversation", title: "自然な日本語ってなに？ Japanese Listening Practice N3・N2向け Ep.622" },
    { video_id: "45hezvxF6Hs", duration: 1501, category: "education", title: "Can you understand my Japanese? / N5 & N4 Japanese Listening Practice! #132" },
    { video_id: "uQXSk38j4bo", duration: 1794, category: "vlog", title: "折りたたみ歴6年のマニアが、iPhone DuoとGalaxy Z Fold8を100点満点で比較してみた" },
    { video_id: "qtGGWRp3x0A", duration: 2148, category: "education", title: "【N4-N3】30Mins Easy Japanese Conversation with @am_japanese / \"Hobbies\"" },
    { video_id: "iny_YVuvdo4", duration: 2501, category: "vlog", title: "個人的に受け取らないこと Japanese Listening Practice N2・N1 level" },
    { video_id: "FTdgoQYoeG0", duration: 2983, category: "vlog", title: "ゆる晩酌Vlog / お酒飲みながら恋愛トーク🍺" },
    { video_id: "mRhTIGH37U4", duration: 3733, category: "vlog", title: "Myuk がライブ配信中！" },
    { video_id: "hZ5OBji7_dw", duration: 3829, category: "education", title: "1 Hour Easy Japanese Listening 🇯🇵 | Learn N5 Grammar Naturally" },
    { video_id: "HWdaevrnCnQ", duration: 4302, category: "vlog", title: "乗り放題きっぷで四国一周！お得に旅する3日間【バースデイきっぷ】" },
    { video_id: "Tz47jQTM7Xw", duration: 4625, category: "anime_drama", title: "NAGASAKI 1945 アンゼラスの鐘 [Raw Anime] (Movie - 2005)" }
];

async function run() {
    const total = TARGET_VIDEOS.length;
    console.log(`=== Starting Batch Update for ${total} Japanese Videos with Qwen3-ASR ===\n`);

    const results = {
        succeeded: [],
        failed: []
    };

    for (let i = 0; i < total; i++) {
        const item = TARGET_VIDEOS[i];
        const { video_id, category, title, duration } = item;
        const progress = `[${i + 1}/${total}]`;
        const startTs = Date.now();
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
            const escapedTitle = title.replace(/"/g, '\\"');
            execSync(
                `node scripts/enrich_and_upload.js --video-id="${video_id}" --cues="${cuesFile}" --lang="ja" --category="${category}" --title="${escapedTitle}" --duration="${duration}"`,
                { stdio: 'inherit' }
            );

            const elapsedSec = Math.round((Date.now() - startTs) / 1000);
            console.log(`\n✅ ${progress} ${video_id} COMPLETED in ${elapsedSec}s!`);
            results.succeeded.push({ video_id, duration, elapsedSec });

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
    console.log(`Failed: ${results.failed.length}`);
    console.log(`======================================================`);

    fs.writeFileSync('/tmp/voca_batch_results.json', JSON.stringify(results, null, 2), 'utf8');
}

run();
