#!/usr/bin/env node
/**
 * Upgrade & Regenerate Subtitles for:
 * [Vietsub + Kara] Muốn gặp anh (想见你) & Someday or one day - Từ Vi & Triệu Thần Lâm
 * Video ID: WjhU0mBaol0
 *
 * Generates:
 * 1. transcripts/WjhU0mBaol0/zh.json (with Pinyin & rubyParts tokens)
 * 2. transcripts/WjhU0mBaol0/zh.ai.json (matching user's request: "maybe still keep it as ai tag")
 * 3. translations/WjhU0mBaol0/zh-vi.json (poetic Vietnamese lyrics matching on-screen subber Yeran)
 * 4. translations/WjhU0mBaol0/zh-en.json (poetic English lyrics)
 *
 * Updates Cloudflare D1:
 * - primary_language = 'zh'
 * - category = 'music'
 * - available_languages = '["zh"]'
 * - sub_languages = '["zh","vi","en"]'
 * - ai_languages = '["zh"]' (preserves AI tag)
 * - levels = graded Chinese proficiency
 *
 * Cleans up stale R2 objects:
 * - transcripts/WjhU0mBaol0/en.ai.json
 * - translations/WjhU0mBaol0/en-vi.json
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { enrichSegmentsWithTokens } from '../functions-src/utils/tokenizer.js';
import { scoreVideoTranscript } from '../functions-src/utils/video-grader.js';

const videoId = 'WjhU0mBaol0';
const lang = 'zh';
const category = 'music';
const title = '[Vietsub + Kara] Muốn gặp anh (想见你) & Someday or one day - Từ Vi & Triệu Thần Lâm';
const channel = 'Yeran';
const duration = 214;

const rawSegments = [
  // Verse 1 (Từ Vi - female solo)
  { start: 30.39, duration: 3.92, text: "当爱情遗落成遗迹", vi: "Khi tình yêu hoá thành di tích", en: "When love fades into ancient ruins" },
  { start: 34.71, duration: 3.12, text: "用象形刻画成回忆", vi: "Dùng tượng hình khắc nên hồi ức xưa", en: "Carving hieroglyphs into memories" },
  { start: 38.31, duration: 5.28, text: "想念几个世纪 才是刻骨铭心", vi: "Một nỗi nhớ kéo dài cả ngàn năm, mới trở nên khắc cốt ghi tâm", en: "Longing for centuries to truly be unforgettable" },
  { start: 44.92, duration: 3.92, text: "若能回到冰河时期", vi: "Giá như có thể trở lại Kỷ băng hà", en: "If only we could return to the Ice Age" },
  { start: 49.24, duration: 3.04, text: "多想把你抱紧处理", vi: "Rất muốn ôm chặt anh vào lòng", en: "How I wish I could hold you tight in my arms" },
  { start: 52.76, duration: 2.16, text: "你的笑多疗愈", vi: "Nụ cười của anh là liều thuốc chữa lành", en: "Your smile is so healing" },
  { start: 55.56, duration: 2.56, text: "让人生也苏醒", vi: "Khiến cho cuộc đời em chợt bừng tỉnh", en: "Waking up my whole life" },
  { start: 58.51, duration: 2.48, text: "失去你的风景", vi: "Khung cảnh thiếu vắng bóng anh", en: "The scenery without you" },
  { start: 61.15, duration: 3.76, text: "像座废墟 像失落文明", vi: "Tựa như tàn tích, tựa như nền văn minh thất lạc", en: "Is like a ruin, like a lost civilization" },
  { start: 65.79, duration: 4.32, text: "能否一场奇迹 一线生机", vi: "Có thể xuất hiện kỳ tích, dù chỉ là một tia hy vọng được không?", en: "Could there be a miracle, a glimmer of hope?" },
  { start: 70.35, duration: 5.44, text: "能不能又再一次相遇", vi: "Liệu ta có thể gặp lại nhau thêm một lần nữa?", en: "Could we meet each other once again?" },

  // Chorus 1 (Từ Vi - female solo)
  { start: 78.58, duration: 2.56, text: "想见你 只想见你", vi: "Muốn gặp anh, chỉ muốn gặp anh thôi", en: "I want to see you, I only want to see you" },
  { start: 81.30, duration: 4.32, text: "未来过去 我只想见你", vi: "Dù là tương lai hay quá khứ, em chỉ muốn gặp anh thôi", en: "Future or past, I only want to see you" },
  { start: 86.02, duration: 4.32, text: "穿越了千个万个时间线里", vi: "Xuyên qua hàng ngàn vạn dòng thời gian", en: "Crossing thousands of timelines" },
  { start: 90.34, duration: 2.56, text: "人海里相依", vi: "Giữa biển người ta nương tựa vào nhau", en: "To hold each other in the crowd" },
  { start: 93.30, duration: 3.20, text: "用尽了逻辑心机", vi: "Dùng hết toàn bộ tâm trí và suy luận", en: "Exhausting all logic and schemes" },
  { start: 96.50, duration: 3.44, text: "推理爱情最难解的谜", vi: "Để giải câu đố khó nhất của tình yêu", en: "To deduce love's most unsolvable mystery" },
  { start: 100.26, duration: 3.76, text: "会不会你也和我一样", vi: "Liệu rằng anh cũng sẽ giống như em", en: "Could you also be just like me" },
  { start: 104.64, duration: 3.68, text: "在等待一句我愿意", vi: "Đang chờ đợi một câu \"Em đồng ý\"", en: "Waiting for the words \"I do\"" },

  // Interlude / Someday or One Day Bridge (Shi Shi cover)
  { start: 108.32, duration: 3.00, text: "He said to me that one day", vi: "Anh hứa với em rằng một ngày nào đó", en: "He said to me that one day" },
  { start: 111.32, duration: 4.80, text: "He'd meet me by the Milky Way", vi: "Đôi ta sẽ gặp lại nhau giữa dải Ngân Hà", en: "He'd meet me by the Milky Way" },
  { start: 120.00, duration: 6.74, text: "Impossible to stay away", vi: "Chẳng thể nào rời xa anh", en: "Impossible to stay away" },
  { start: 126.74, duration: 5.92, text: "Impossible to stay", vi: "Cũng chẳng thể ở lại nơi đây", en: "Impossible to stay" },
  { start: 133.46, duration: 7.68, text: "You'll be back to me someday", vi: "Anh sẽ trở về bên em vào một ngày nào đó", en: "You'll be back to me someday" },

  // Chorus 2 (Triệu Thần Lâm - male solo)
  { start: 144.05, duration: 2.40, text: "想见你 只想见你", vi: "Muốn gặp em, chỉ muốn gặp em thôi", en: "I want to see you, I only want to see you" },
  { start: 146.77, duration: 3.68, text: "未来过去 我只想见你", vi: "Dù là tương lai hay quá khứ, anh chỉ muốn gặp em thôi", en: "Future or past, I only want to see you" },
  { start: 151.25, duration: 4.16, text: "穿越了千个万个时间线里", vi: "Xuyên qua hàng ngàn vạn dòng thời gian", en: "Crossing thousands of timelines" },
  { start: 155.81, duration: 2.88, text: "人海里相依", vi: "Giữa biển người ta nương tựa vào nhau", en: "To hold each other in the crowd" },
  { start: 158.77, duration: 3.20, text: "用尽了逻辑心机", vi: "Dùng hết toàn bộ tâm trí và suy luận", en: "Exhausting all logic and schemes" },
  { start: 161.97, duration: 3.44, text: "推理爱情最难解的谜", vi: "Để giải câu đố khó nhất của tình yêu", en: "To deduce love's most unsolvable mystery" },
  { start: 165.73, duration: 3.68, text: "会不会你也和我一样", vi: "Liệu rằng em cũng sẽ giống như anh", en: "Could you also be just like me" },
  { start: 170.08, duration: 1.36, text: "在等待一句", vi: "Đang chờ đợi một lời...", en: "Waiting for the words..." },
  { start: 171.52, duration: 2.08, text: "我愿意", vi: "\"Em đồng ý\"", en: "\"I do\"" },

  // Outro / Duet Climax
  { start: 173.60, duration: 4.90, text: "He said to me that one day", vi: "Anh hứa với em rằng một ngày nào đó", en: "He said to me that one day" },
  { start: 178.50, duration: 6.00, text: "He'd meet me by the Milky Way", vi: "Đôi ta sẽ gặp lại nhau giữa dải Ngân Hà", en: "He'd meet me by the Milky Way" },
  { start: 184.50, duration: 8.00, text: "Impossible to stay away", vi: "Chẳng thể nào rời xa anh", en: "Impossible to stay away" },
  { start: 192.50, duration: 8.50, text: "Impossible to stay", vi: "Cũng chẳng thể ở lại nơi đây", en: "Impossible to stay" }
];

async function main() {
  console.log(`[${videoId}] Starting subtitle upgrade for: ${title}`);
  console.log(`[${videoId}] Total cues: ${rawSegments.length}`);

  // 1. Enrich with Chinese & Pinyin tokens
  console.log(`[${videoId}] Tokenizing segments with Intl.Segmenter and Pinyin...`);
  const segmentsForTokens = rawSegments.map(s => ({
    start: s.start,
    duration: s.duration,
    text: s.text
  }));

  const enrichedSegments = await enrichSegmentsWithTokens(segmentsForTokens, lang);

  const now = Date.now();
  const primaryPayload = {
    videoId,
    language: lang,
    source: 'ai_aligned', // Human verified with Qwen3-ASR alignment, tagged AI per user request
    lastUpdated: now,
    segments: enrichedSegments
  };

  const viPayload = {
    videoId,
    sourceLanguage: lang,
    targetLanguage: 'vi',
    cachedAt: now,
    translations: rawSegments.map(s => ({
      start: s.start,
      duration: s.duration,
      text: s.vi
    }))
  };

  const enPayload = {
    videoId,
    sourceLanguage: lang,
    targetLanguage: 'en',
    cachedAt: now,
    translations: rawSegments.map(s => ({
      start: s.start,
      duration: s.duration,
      text: s.en
    }))
  };

  // 2. Save local cache files
  const cacheDir = path.join(process.cwd(), 'server', 'transcripts_cache');
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  const primaryCache = path.join(cacheDir, `${videoId}_${lang}.json`);
  const primaryAiCache = path.join(cacheDir, `${videoId}_${lang}.ai.json`);
  const viCache = path.join(cacheDir, `${videoId}_${lang}_vi.json`);
  const enCache = path.join(cacheDir, `${videoId}_${lang}_en.json`);

  fs.writeFileSync(primaryCache, JSON.stringify(primaryPayload, null, 2), 'utf8');
  fs.writeFileSync(primaryAiCache, JSON.stringify(primaryPayload, null, 2), 'utf8');
  fs.writeFileSync(viCache, JSON.stringify(viPayload, null, 2), 'utf8');
  fs.writeFileSync(enCache, JSON.stringify(enPayload, null, 2), 'utf8');
  console.log(`[${videoId}] Saved cache files to ${cacheDir}`);

  // 3. Upload to Cloudflare R2
  console.log(`[${videoId}] Uploading to Cloudflare R2...`);
  execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/zh.json --file="${primaryCache}" --remote`, { stdio: 'inherit' });
  execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/zh.ai.json --file="${primaryAiCache}" --remote`, { stdio: 'inherit' });
  execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/zh-vi.json --file="${viCache}" --remote`, { stdio: 'inherit' });
  execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/zh-en.json --file="${enCache}" --remote`, { stdio: 'inherit' });
  console.log(`[${videoId}] Uploaded zh.json, zh.ai.json, zh-vi.json, and zh-en.json to R2!`);

  // 4. Remove stale erroneous R2 objects (en.ai.json, en-vi.json)
  console.log(`[${videoId}] Removing stale erroneous R2 objects...`);
  try {
    execSync(`npx wrangler r2 object delete linguatube-transcripts/transcripts/${videoId}/en.ai.json --remote`, { stdio: 'pipe' });
    console.log(`[${videoId}] Deleted stale transcripts/${videoId}/en.ai.json`);
  } catch (e) {
    console.log(`[${videoId}] Note: en.ai.json delete: ${e.message}`);
  }
  try {
    execSync(`npx wrangler r2 object delete linguatube-transcripts/translations/${videoId}/en-vi.json --remote`, { stdio: 'pipe' });
    console.log(`[${videoId}] Deleted stale translations/${videoId}/en-vi.json`);
  } catch (e) {
    console.log(`[${videoId}] Note: en-vi.json delete: ${e.message}`);
  }

  // 5. Grade level score
  console.log(`[${videoId}] Scoring video transcript for ${lang}...`);
  const grade = scoreVideoTranscript(enrichedSegments, lang);
  console.log(`[${videoId}] Grade result:`, JSON.stringify(grade));

  const levelsJson = JSON.stringify({
    [lang]: {
      level: grade.level || 'HSK 3',
      tier: grade.tier || 'intermediate',
      score: grade.score || 2.4,
      confidence: 0.95,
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

  // 6. Update Cloudflare D1 video_languages
  console.log(`[${videoId}] Updating Cloudflare D1 video_languages...`);
  const escapedTitle = title.replace(/'/g, "''");
  const escapedChannel = channel.replace(/'/g, "''");
  const updateSql = `
    INSERT INTO video_languages 
    (video_id, title, channel, duration_seconds, available_languages, sub_languages, ai_languages, primary_language, category, levels, created_at, updated_at)
    VALUES (
        '${videoId}',
        '${escapedTitle}',
        '${escapedChannel}',
        ${duration},
        '["zh"]',
        '["zh","vi","en"]',
        '["zh"]',
        '${lang}',
        '${category}',
        '${levelsJson.replace(/'/g, "''")}',
        strftime('%s', 'now'),
        strftime('%s', 'now')
    )
    ON CONFLICT(video_id) DO UPDATE SET
        title = COALESCE(excluded.title, video_languages.title),
        channel = COALESCE(excluded.channel, video_languages.channel),
        duration_seconds = COALESCE(excluded.duration_seconds, video_languages.duration_seconds),
        available_languages = '["zh"]',
        sub_languages = '["zh","vi","en"]',
        ai_languages = '["zh"]',
        primary_language = excluded.primary_language,
        category = excluded.category,
        levels = excluded.levels,
        updated_at = strftime('%s', 'now');
  `;

  const tmpSqlFile = path.join(cacheDir, `update_${videoId}.sql`);
  fs.writeFileSync(tmpSqlFile, updateSql.trim(), 'utf8');
  execSync(`npx wrangler d1 execute linguatube-vocab --remote -y --file="${tmpSqlFile}"`, { stdio: 'inherit' });
  console.log(`[${videoId}] D1 updated successfully with primary_language = 'zh', category = 'music', sub_languages = ["zh","vi","en"], ai_languages = ["zh"]! Done.`);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
