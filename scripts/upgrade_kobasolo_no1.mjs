#!/usr/bin/env node
/**
 * Upgrade Dual Subtitles for Kobasolo & Lefty Hand Cream - No.1
 * Video ID: kImpWphugRY
 *
 * Replaces missing English translations (which were raw Japanese) and broken
 * machine Vietnamese with pristine, poetic dual subtitles.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const videoId = 'kImpWphugRY';
const sourceLang = 'ja';

// Load canonical Japanese segments
const r2Cmd = `npx wrangler r2 object get linguatube-transcripts/transcripts/${videoId}/ja.json --remote --pipe`;
console.log(`[${videoId}] Fetching canonical ja.json from R2...`);
const rawJa = execSync(r2Cmd, { stdio: ['pipe', 'pipe', 'inherit'] }).toString();
const jaData = JSON.parse(rawJa);
const jaSegments = jaData.segments;
console.log(`[${videoId}] Loaded ${jaSegments.length} canonical Japanese cues.`);

if (jaSegments.length !== 52) {
  throw new Error(`Expected 52 segments, got ${jaSegments.length}`);
}

const viTranslations = [
  /* 0 */ "Nếu mở lòng ra mà có thể lại chịu tổn thương",
  /* 1 */ "Nếu mọi chuyện chỉ trở nên gượng gạo và khó xử",
  /* 2 */ "A... chuyện yêu đương thế này",
  /* 3 */ "Liệu thà chẳng yêu ai có khi lại tốt hơn chăng?",
  /* 4 */ "Thay vì chỉ gặp gỡ đại một ai đó tốt với mình",
  /* 5 */ "Rồi hẹn hò hời hợt cho qua ngày đoạn tháng",
  /* 6 */ "A... thì chi bằng",
  /* 7 */ "Cứ sống một mình thế này lại thanh thản hơn",
  /* 8 */ "Ngượng ngùng đến mức phải quay mặt ngoảnh đi",
  /* 9 */ "Hay hồi hộp đến mức chẳng thể cất nên lời trôi chảy",
  /* 10 */ "Thật không thể tin nổi! Mình đã là người lớn rồi cơ mà",
  /* 11 */ "Rõ ràng là mình luôn muốn sống thật ngầu và tự tin...",
  /* 12 */ "'Cause baby you're my number, number, number, number one (Bởi người ơi, anh là số một duy nhất)",
  /* 13 */ "And you're the only, only, only, only one (Và anh là độc nhất vô nhị trong tim em)",
  /* 14 */ "Từ nụ cười ấy, đến ánh mắt ấy, tất cả mọi điều ở anh",
  /* 15 */ "Đều khiến tim em đập rộn ràng loạn nhịp",
  /* 16 */ "'Cause baby you're my number, number, number, number one",
  /* 17 */ "And you're the only, only, only, only one",
  /* 18 */ "Nhiều đến mức khiến chính bản thân em cũng thấy ngỡ ngàng lo sợ",
  /* 19 */ "(Em khao khát được trở thành số một trong lòng anh)",
  /* 20 */ "Tình cảm này cứ trào dâng chẳng thể nào ngăn lại được nữa rồi",
  /* 21 */ "Nếu ngay cả công việc cũng chẳng thể tập trung làm nổi",
  /* 22 */ "Nếu chẳng còn có thể giữ được sự điềm tĩnh thường ngày",
  /* 23 */ "A... thì chi bằng",
  /* 24 */ "Tự dối lòng rằng mình chẳng hề thích anh cho rồi!",
  /* 25 */ "Chẳng hạn như việc tin nhắn gửi đi mãi mà không thấy hồi âm",
  /* 26 */ "Hay thầm tự hỏi giờ này anh đang làm gì ở đâu...",
  /* 27 */ "Chẳng bận tâm đâu, mình bận rộn lắm cơ mà!",
  /* 28 */ "Rõ ràng là mình muốn giữ vẻ lạnh lùng kiêu sa...",
  /* 29 */ "'Cause baby you're my number, number, number, number one",
  /* 30 */ "And you're the only, only, only, only one",
  /* 31 */ "Tâm tư khó đoán ấy, tất cả những bí ẩn về anh",
  /* 32 */ "Chỉ khiến em bứt rứt, xốn xang không yên",
  /* 33 */ "'Cause baby you're my number, number, number, number one",
  /* 34 */ "And you're the only, only, only, only one",
  /* 35 */ "Mãnh liệt đến mức chính em cũng thấy ngỡ ngàng",
  /* 36 */ "(Em muốn trở thành người quan trọng nhất trong tim anh)",
  /* 37 */ "Nỗi nhớ này chẳng thể nào kìm nén được nữa rồi",
  /* 38 */ "Từng nỗi hoang mang, từng chút lòng tự trọng kiêu hãnh, a...",
  /* 39 */ "Đều đang từng chút một sụp đổ trước anh",
  /* 40 */ "Ghét anh lắm, ghét anh lắm... nhưng rốt cuộc vẫn yêu anh tha thiết",
  /* 41 */ "Liệu em có thể thật lòng yêu anh hết mình được không?",
  /* 42 */ "I wanna be your No.1 (Em muốn trở thành duy nhất của anh)",
  /* 43 */ "'Cause baby you're my number, number, number, number one",
  /* 44 */ "And you're the only, only, only, only one",
  /* 45 */ "Nụ cười rạng rỡ ấy, ánh mắt ấm áp ấy, tất cả mọi điều ở anh",
  /* 46 */ "Đều khiến trái tim em xao xuyến không ngừng",
  /* 47 */ "'Cause baby you're my number, number, number, number one",
  /* 48 */ "And you're the only, only, only, only one",
  /* 49 */ "Say đắm đến mức chính bản thân em cũng thấy ngỡ ngàng",
  /* 50 */ "(Em muốn là số một duy nhất trong cuộc đời anh)",
  /* 51 */ "Tình yêu này đã không còn đường quay lại nữa rồi!"
];

const enTranslations = [
  /* 0 */ "If opening my heart might only get me hurt",
  /* 1 */ "If things between us will only turn awkward",
  /* 2 */ "Ah, maybe falling in love like this",
  /* 3 */ "Is something I'm better off avoiding altogether?",
  /* 4 */ "Rather than casually dating just anybody",
  /* 5 */ "Who happens to be kind enough to treat me well",
  /* 6 */ "Ah, I'd honestly rather",
  /* 7 */ "Just stay on my own and be fine with it",
  /* 8 */ "Getting so shy that I quickly avert my gaze",
  /* 9 */ "Or getting so nervous I stumble over my words",
  /* 10 */ "Unbelievable! I'm an adult, for crying out loud",
  /* 11 */ "When all I ever wanted was to live so cool and composed...",
  /* 12 */ "'Cause baby you're my number, number, number, number one",
  /* 13 */ "And you're the only, only, only, only one",
  /* 14 */ "That tender smile, those shining eyes, everything about you",
  /* 15 */ "Makes my heart skip a beat every single time",
  /* 16 */ "'Cause baby you're my number, number, number, number one",
  /* 17 */ "And you're the only, only, only, only one",
  /* 18 */ "It's so intense it almost frightens me a little",
  /* 19 */ "(I wanna be your No.1)",
  /* 20 */ "These feelings of mine just refuse to stop",
  /* 21 */ "If I can't even focus on my work anymore",
  /* 22 */ "If I can no longer be my usual composed self",
  /* 23 */ "Ah, maybe I should just",
  /* 24 */ "Pretend that I don't have feelings for you at all!",
  /* 25 */ "Like wondering why you haven't replied to my text",
  /* 26 */ "Or secretly wondering what you're up to right now...",
  /* 27 */ "I won't care! I'm way too busy for this anyway",
  /* 28 */ "When all I wanted was to stay totally cool...",
  /* 29 */ "'Cause baby you're my number, number, number, number one",
  /* 30 */ "And you're the only, only, only, only one",
  /* 31 */ "That heart of yours I can't figure out, everything about it",
  /* 32 */ "Drives me crazy with restless frustration",
  /* 33 */ "'Cause baby you're my number, number, number, number one",
  /* 34 */ "And you're the only, only, only, only one",
  /* 35 */ "It's so overwhelming it almost scares me",
  /* 36 */ "(I wanna be your No.1)",
  /* 37 */ "These feelings of mine just cannot be stopped",
  /* 38 */ "All my hesitations, all my stubborn pride, ah...",
  /* 39 */ "Are slowly crumbling away piece by piece",
  /* 40 */ "I hate you, I hate you... but no, I love you after all",
  /* 41 */ "Is it okay if I truly, deeply fall in love with you?",
  /* 42 */ "I wanna be your No.1",
  /* 43 */ "'Cause baby you're my number, number, number, number one",
  /* 44 */ "And you're the only, only, only, only one",
  /* 45 */ "That bright smile, those tender eyes, everything about you",
  /* 46 */ "Sends my heart fluttering endlessly",
  /* 47 */ "'Cause baby you're my number, number, number, number one",
  /* 48 */ "And you're the only, only, only, only one",
  /* 49 */ "It's so intense it almost terrifies me a little",
  /* 50 */ "(I wanna be your No.1)",
  /* 51 */ "There's no stopping this love of mine anymore!"
];

if (viTranslations.length !== 52 || enTranslations.length !== 52) {
  throw new Error(`Translations length mismatch: vi=${viTranslations.length}, en=${enTranslations.length}`);
}

const now = Date.now();

// Construct R2 translations payload
const viSegments = jaSegments.map((s, idx) => ({
  ...s,
  translation: viTranslations[idx]
}));

const enSegments = jaSegments.map((s, idx) => ({
  ...s,
  translation: enTranslations[idx]
}));

const viPayload = {
  videoId,
  sourceLang,
  targetLang: 'vi',
  segments: viSegments,
  source: 'human_curated',
  quality: 100,
  timestamp: now
};

const enPayload = {
  videoId,
  sourceLang,
  targetLang: 'en',
  segments: enSegments,
  source: 'human_curated',
  quality: 100,
  timestamp: now
};

// 1. Write local cache files
const cacheDir = path.join(process.cwd(), 'server', 'transcripts_cache');
if (!fs.existsSync(cacheDir)) {
  fs.mkdirSync(cacheDir, { recursive: true });
}

const viFile = path.join(cacheDir, `${videoId}_ja_vi.json`);
const enFile = path.join(cacheDir, `${videoId}_ja_en.json`);

fs.writeFileSync(viFile, JSON.stringify(viPayload, null, 2), 'utf8');
fs.writeFileSync(enFile, JSON.stringify(enPayload, null, 2), 'utf8');
console.log(`[${videoId}] Wrote updated cache files to ${cacheDir}`);

// 2. Upload to Cloudflare R2
console.log(`[${videoId}] Uploading ja-vi.json to Cloudflare R2...`);
execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/ja-vi.json --file="${viFile}" --remote`, { stdio: 'inherit' });

console.log(`[${videoId}] Uploading ja-en.json to Cloudflare R2...`);
execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/ja-en.json --file="${enFile}" --remote`, { stdio: 'inherit' });

console.log(`[${videoId}] Successfully uploaded both dual subtitle packs to R2!`);

// 3. Ensure Cloudflare D1 has correct sub_languages
console.log(`[${videoId}] Ensuring Cloudflare D1 sub_languages...`);
const sql = `UPDATE video_languages SET sub_languages = '["ja","vi","en"]', updated_at = strftime('%s','now') WHERE video_id = '${videoId}';`;
execSync(`npx wrangler d1 execute linguatube-vocab --remote --command="${sql}"`, { stdio: 'inherit' });

console.log(`[${videoId}] Upgrade complete!`);
