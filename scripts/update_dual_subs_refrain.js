const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const VIDEO_ID = 'ylLOn6KXzAc';
const aiTrackPath = path.join('server', 'transcripts_cache', `${VIDEO_ID}_ja.ai.json`);
const aiData = JSON.parse(fs.readFileSync(aiTrackPath, 'utf8'));
const aiSegments = aiData.segments;

const viTranslations = [
  /* 1 */  "Cơn mưa rào bất chợt đổ xuống buổi chiều hạ, dưới chiếc ô che nghiêng",
  /* 2 */  "Khẽ trao nụ hôn nhẹ nhàng lên bờ má ướt đẫm nước mưa",
  /* 3 */  "Tôi vẫn mãi khôn nguôi nhớ nhung về mùa hạ năm ấy",
  /* 4 */  "Nhớ người, nhìn qua khung cửa sổ ngắm từng cảnh vật lùi dần xa",
  /* 5 */  "Gió thoảng qua mang theo bóng cầu vồng, dường như sắp tan biến bất cứ lúc nào",
  /* 6 */  "Ước gì ngày mai trời sẽ thôi không đổ mưa",
  /* 7 */  "Những chuỗi ngày thẫn thờ, chẳng thể tập trung làm được việc gì",
  /* 8 */  "Chẳng còn gì cả, ngoại trừ việc người đã là một phần cuộc đời tôi",
  /* 9 */  "Vẫn mãi chẳng thấy đủ đầy",
  /* 10 */ "Vẫn vẹn nguyên chẳng thể phai nhòa",
  /* 11 */ "Từ đôi bàn tay đan chặt vào nhau, nét ngây thơ non dại...",
  /* 12 */ "Thứ điều tốt đẹp mà ta đánh mất là chi?",
  /* 13 */ "Điều đau lòng mà ta đã từng trải qua là gì?",
  /* 14 */ "Lòng ướt đẫm bởi những câu từ ấy giữa màn mưa rơi",
  /* 15 */ "Chỉ là chưa bao giờ là đủ",
  /* 16 */ "Vẫn chẳng thể cất nên lời",
  /* 17 */ "Lời tạm biệt ngân vang từ giấc mơ của những ngày tháng đã đếm",
  /* 18 */ "Thứ điều tốt đẹp mà ta đánh mất là chi?",
  /* 19 */ "Điều đau lòng mà ta đã từng trải qua là gì?",
  /* 20 */ "Nếu ta chưa từng chạm vào nhau, liệu đôi ta có thể mỉm cười?",
  /* 21 */ "Cất tiếng gọi, dưới bầu trời nơi làn hơi sương trắng khẽ bay lên",
  /* 22 */ "Đóng băng, trước cơn gió lạnh buốt làm đôi bàn tay khẽ cóng run",
  /* 23 */ "Giấu kín những yếu mềm vào sâu trong túi áo",
  /* 24 */ "Dẫu nhìn về nơi đâu, cũng chỉ thấy những ngày tháng đã trôi qua",
  /* 25 */ "Chẳng còn gì cả, ngoại trừ việc người đã là một phần cuộc đời tôi",
  /* 26 */ "Lại khao khát được chạm vào người thêm một lần nữa",
  /* 27 */ "Chỉ vì nụ cười ấy quá đỗi rạng rỡ chói chang",
  /* 28 */ "Để rồi vô thức ngoảnh mặt đi trước sự dịu dàng dịu ngọt ấy",
  /* 29 */ "Tôi muốn chìm vào giấc ngủ trong hơi ấm của người",
  /* 30 */ "Tôi muốn gặp người tận nơi sâu thẳm con tim",
  /* 31 */ "Một vần thơ chắp vá từ những câu từ ấy, ngay lúc này đây",
  /* 32 */ "Trên con đường quen thuộc trở về nhà năm xưa",
  /* 33 */ "Đung đưa theo từng nhịp lăn bánh của chuyến xe buýt",
  /* 34 */ "Tôi đã mơ một giấc mộng ngỡ như chẳng thể nào thành sự thật",
  /* 35 */ "Tôi muốn chìm vào giấc ngủ trong hơi ấm của người",
  /* 36 */ "Tôi muốn gặp người tận nơi sâu thẳm con tim",
  /* 37 */ "Vẫn chưa thể quen được với những mùa cứ mải miết luân chuyển",
  /* 38 */ "Giá như tôi có thể trưởng thành thêm một chút nữa",
  /* 39 */ "Thì liệu tôi đã có thể thốt ra những lời gì với người?",
  /* 40 */ "Vẫn mãi chẳng thấy đủ đầy",
  /* 41 */ "Vẫn vẹn nguyên chẳng chịu phai nhòa",
  /* 42 */ "Từ đôi bàn tay đan chặt vào nhau, nét ngây thơ non dại...",
  /* 43 */ "Thứ điều tốt đẹp mà ta đánh mất là chi?",
  /* 44 */ "Điều đau lòng mà ta đã từng trải qua là gì?",
  /* 45 */ "Lòng ướt đẫm bởi những câu từ ấy giữa màn mưa rơi",
  /* 46 */ "Chỉ là chưa bao giờ là đủ",
  /* 47 */ "Vẫn chẳng thể cất nên lời",
  /* 48 */ "Lời tạm biệt ngân vang từ giấc mơ của những ngày tháng đã đếm",
  /* 49 */ "Thứ điều tốt đẹp mà ta đánh mất là chi?",
  /* 50 */ "Điều đau lòng mà ta đã từng trải qua là gì?",
  /* 51 */ "Nếu ta chưa từng chạm vào nhau, liệu đôi ta có thể mỉm cười?"
];

const enTranslations = [
  /* 1 */  "Raining, a passing summer afternoon shower beneath an umbrella",
  /* 2 */  "Kissing, gently pressing my lips against your wet cheek",
  /* 3 */  "I am still yearning for that season",
  /* 4 */  "Miss you, the scenery drifting further away outside the window",
  /* 5 */  "Breezing, a rainbow appeared, looking as if it could fade away anytime",
  /* 6 */  "I only hope it won't rain tomorrow",
  /* 7 */  "Days spent absentminded, unable to focus on anything at all",
  /* 8 */  "Nothing, but you're a part of me",
  /* 9 */  "Still never quite enough",
  /* 10 */ "Still refusing to fade away",
  /* 11 */ "From our overlapping palms, the youth and innocence...",
  /* 12 */ "What a good thing we lose?",
  /* 13 */ "What a bad thing we knew",
  /* 14 */ "Drenched in such phrases amidst the falling rain",
  /* 15 */ "Just never enough",
  /* 16 */ "Still unable to say the words",
  /* 17 */ "A goodbye born from the dreams of counted days",
  /* 18 */ "What a good thing we lose?",
  /* 19 */ "What a bad thing we knew",
  /* 20 */ "If only we had never touched, could we have smiled?",
  /* 21 */ "Calling, beneath the sky where white breaths drift upward",
  /* 22 */ "Freezing, in the bitter wind, hands slightly numb with cold",
  /* 23 */ "Hiding my weakness inside my coat pocket",
  /* 24 */ "Everywhere I look, only bygone days drift past",
  /* 25 */ "Nothing, but you're a part of me",
  /* 26 */ "Wanting to touch you once again",
  /* 27 */ "Simply so blindingly radiant",
  /* 28 */ "Unconsciously looking away from that overwhelming kindness",
  /* 29 */ "I wanna sleep in your feel",
  /* 30 */ "I wanna see you in the deep",
  /* 31 */ "A poem pieced together from such phrases, right now",
  /* 32 */ "On that familiar road back home",
  /* 33 */ "Swaying gently along with the bus",
  /* 34 */ "I had a dream that could never possibly come true",
  /* 35 */ "I wanna sleep in your feel",
  /* 36 */ "I wanna see you in the deep",
  /* 37 */ "Still never getting used to the repeating seasons",
  /* 38 */ "If only I had been a little more mature",
  /* 39 */ "What could I have said to you?",
  /* 40 */ "Still never quite enough",
  /* 41 */ "Still refusing to fade away",
  /* 42 */ "From our overlapping palms, the youth and innocence...",
  /* 43 */ "What a good thing we lose?",
  /* 44 */ "What a bad thing we knew",
  /* 45 */ "Drenched in such phrases amidst the falling rain",
  /* 46 */ "Just never enough",
  /* 47 */ "Still unable to say the words",
  /* 48 */ "A goodbye born from the dreams of counted days",
  /* 49 */ "What a good thing we lose?",
  /* 50 */ "What a bad thing we knew",
  /* 51 */ "If only we had never touched, could we have smiled?"
];

if (aiSegments.length !== viTranslations.length || aiSegments.length !== enTranslations.length) {
  throw new Error(`Length mismatch! AI: ${aiSegments.length}, VI: ${viTranslations.length}, EN: ${enTranslations.length}`);
}

const now = Date.now();

// 1. Build VI translations
const viSegments = aiSegments.map((s, idx) => ({
  start: s.start,
  duration: s.duration,
  text: s.text,
  translation: viTranslations[idx]
}));

const viPayload = {
  videoId: VIDEO_ID,
  sourceLang: 'ja',
  targetLang: 'vi',
  source: 'human_aligned',
  quality: 100,
  timestamp: now,
  segments: viSegments
};

// 2. Build EN translations
const enSegments = aiSegments.map((s, idx) => ({
  start: s.start,
  duration: s.duration,
  text: s.text,
  translation: enTranslations[idx]
}));

const enPayload = {
  videoId: VIDEO_ID,
  sourceLang: 'ja',
  targetLang: 'en',
  source: 'human_aligned',
  quality: 100,
  timestamp: now,
  segments: enSegments
};

// Write translations
fs.mkdirSync(path.join('translations', VIDEO_ID), { recursive: true });
fs.writeFileSync(path.join('translations', VIDEO_ID, 'ja-vi.json'), JSON.stringify(viPayload, null, 2), 'utf8');
fs.writeFileSync(path.join('translations', VIDEO_ID, 'ja-en.json'), JSON.stringify(enPayload, null, 2), 'utf8');

// Update local dev server caches
fs.writeFileSync(path.join('server', 'transcripts_cache', `${VIDEO_ID}_ja_vi.json`), JSON.stringify(viPayload, null, 2), 'utf8');
fs.writeFileSync(path.join('server', 'transcripts_cache', `${VIDEO_ID}_ja_en.json`), JSON.stringify(enPayload, null, 2), 'utf8');
fs.writeFileSync(path.join('server', 'transcripts_cache', `${VIDEO_ID}_ja_vi_dual.json`), JSON.stringify(viPayload, null, 2), 'utf8');
fs.writeFileSync(path.join('server', 'transcripts_cache', `${VIDEO_ID}_ja_en_dual.json`), JSON.stringify(enPayload, null, 2), 'utf8');

console.log(`✅ Saved local translation files for ${VIDEO_ID} (51 cues)`);

// 3. Upload AI transcript to R2
console.log(`Uploading upgraded AI transcript (${VIDEO_ID}/ja.ai.json) to R2...`);
execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${VIDEO_ID}/ja.ai.json --file="${aiTrackPath}" --remote`, { stdio: 'inherit' });

// 4. Upload translations to R2
console.log(`Uploading translations (${VIDEO_ID}/ja-vi.json & ja-en.json) to R2...`);
execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${VIDEO_ID}/ja-vi.json --file="translations/${VIDEO_ID}/ja-vi.json" --remote`, { stdio: 'inherit' });
execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${VIDEO_ID}/ja-en.json --file="translations/${VIDEO_ID}/ja-en.json" --remote`, { stdio: 'inherit' });

// 5. Update D1
console.log(`Updating D1 ai_languages for ${VIDEO_ID}...`);
execSync(`npx wrangler d1 execute VOCAB_DB --remote --command="UPDATE video_languages SET ai_languages = '[\"ja\"]' WHERE video_id = '${VIDEO_ID}'"`, { stdio: 'inherit' });

console.log(`\n🎉 Ref:rain (${VIDEO_ID}) successfully upgraded and live in Cloudflare R2 & D1!`);
