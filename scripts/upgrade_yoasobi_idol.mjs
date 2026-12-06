#!/usr/bin/env node
/**
 * Upgrade Dual Subtitles for YOASOBI - アイドル (Idol)
 * Video ID: ZRtdQ81jPUQ
 *
 * Replaces poor machine translations with pristine, poetic Vietnamese and English
 * dual subtitles that properly honor Oshi no Ko lore (Hoshino Ai, Aqua & Ruby, the idol mask,
 * and the mother's climactic confession to her twin children).
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const videoId = 'ZRtdQ81jPUQ';
const sourceLang = 'ja';

// Load canonical Japanese segments
const r2Cmd = `npx wrangler r2 object get linguatube-transcripts/transcripts/${videoId}/ja.json --remote --pipe`;
console.log(`[${videoId}] Fetching canonical ja.json from R2...`);
const rawJa = execSync(r2Cmd, { stdio: ['pipe', 'pipe', 'inherit'] }).toString();
const jaData = JSON.parse(rawJa);
const jaSegments = jaData.segments;
console.log(`[${videoId}] Loaded ${jaSegments.length} canonical Japanese cues.`);

if (jaSegments.length !== 76) {
  throw new Error(`Expected 76 segments, got ${jaSegments.length}`);
}

const viTranslations = [
  /* 0 */ "Khuấy đảo giới truyền thông bằng nụ cười bất khả chiến bại",
  /* 1 */ "Bí mật huyền bí của em khiến bao người khao khát được biết",
  /* 2 */ "Dẫu có chút ngây ngô vụng về cũng chỉ càng làm nàng thêm cuốn hút",
  /* 3 */ "Một cô gái vừa hoàn mỹ lại vừa ngập tràn những lời dối trá",
  /* 4 */ "Đích thực là nàng thần tượng thiên tài vô song!",
  /* 5 */ "(Em là vị cứu tinh, là ân sủng diệu kỳ cứu rỗi đời tôi)",
  /* 6 */ "Hôm nay em ăn gì thế?",
  /* 7 */ "Cuốn sách em yêu thích là gì?",
  /* 8 */ "Nếu đi chơi thì em sẽ chọn đến nơi đâu?",
  /* 9 */ "Em chẳng ăn gì cả đâu~",
  /* 10 */ "Chuyện đó là bí mật nhé!",
  /* 11 */ "Dù có bị gặng hỏi bất cứ điều gì",
  /* 12 */ "Em đều khéo léo lảng tránh mập mờ",
  /* 13 */ "Thật điềm tĩnh nhẹ nhàng",
  /* 14 */ "Nhưng vẫn rạng rỡ tỏa sáng muôn nơi",
  /* 15 */ "Bí mật nửa như hé lộ nửa lại giấu kín ấy ngọt ngào tựa giọt mật ong",
  /* 16 */ "Cái này cũng không có, không có đâu",
  /* 17 */ "Cái kia cũng không hề, không hề có",
  /* 18 */ "Mẫu người lý tưởng của em là ai?",
  /* 19 */ "Đối phương là người thế nào?",
  /* 20 */ "Nào, mau trả lời đi chứ!",
  /* 21 */ "\"Thật ra chuyện thích một người là thế nào, em cũng chưa từng hiểu rõ nữa...\"",
  /* 22 */ "Chẳng ai hay đó là lời dối gian hay lòng chân thật",
  /* 23 */ "Thế nhưng chỉ với câu nói ấy, lại thêm một kẻ nữa gục ngã vì nàng",
  /* 24 */ "Lại khiến bao con tim say đắm khôn nguôi",
  /* 25 */ "Bất kỳ ai cũng phải ngước nhìn si mê chẳng thể rời mắt",
  /* 26 */ "Em chính là thần tượng hoàn hảo và tuyệt đỉnh nhất trần đời",
  /* 27 */ "Ngàn năm có một, tuyệt đối sẽ không bao giờ xuất hiện người thứ hai",
  /* 28 */ "Tựa như hoá thân kiếp sau của vì sao mai rực rỡ nhất",
  /* 29 */ "A, chỉ với nụ cười ấy và câu nói \"Yêu mọi người lắm!\"",
  /* 30 */ "Em đã biến tất cả mọi người thành tù nhân trong lưới tình của mình",
  /* 31 */ "Dẫu cho đôi mắt kia, dẫu cho những lời ngọt ngào ấy",
  /* 32 */ "Có là giả dối, thì đó vẫn là một tình yêu trọn vẹn — là một Hoshino Ai hoàn mỹ",
  /* 33 */ "Vâng vâng, con nhỏ đó lúc nào cũng là ngoại lệ đặc biệt rồi",
  /* 34 */ "Tụi này ngay từ đầu chỉ là món hàng đính kèm làm nền thôi mà",
  /* 35 */ "Chỉ là vai phụ nhóm B làm bệ đỡ cho ngôi sao lấp lánh tỏa sáng thôi",
  /* 36 */ "Làm sao mọi hào quang có thể chỉ do một mình con nhỏ đó mang lại chứ?!",
  /* 37 */ "Thật đáng ghét làm sao!",
  /* 38 */ "Bảo không ghen tị đố kỵ thì đúng là chuyện nực cười",
  /* 39 */ "Đây hoàn toàn không phải lời nói đùa vui đâu",
  /* 40 */ "Chính vì thế nên tao mới càng không thể tha thứ được",
  /* 41 */ "Nếu mày không hoàn hảo đến tột cùng thì tao tuyệt đối không tha thứ!",
  /* 42 */ "Tao cũng không tha thứ nổi cho chính sự yếu kém của bản thân",
  /* 43 */ "Ngoài một đứa mạnh mẽ hơn bất kỳ ai như mày ra, tao chẳng thừa nhận ai khác!",
  /* 44 */ "Muôn vạn người đều tôn thờ và đặt trọn niềm tin tuyệt đối",
  /* 45 */ "Đích thực là thần tượng bất khả chiến bại mạnh mẽ nhất",
  /* 46 */ "Chẳng thể tìm thấy dẫu chỉ một điểm yếu nhỏ nhoi",
  /* 47 */ "Nơi đôi mắt ấy ngự trị vì sao mai sáng rực",
  /* 48 */ "Tuyệt đối không được để lộ bất kỳ sự yếu mềm nào ra ngoài",
  /* 49 */ "Những góc khuất chẳng ai muốn thấy, hãy giấu thật kỹ phía sau tấm màn",
  /* 50 */ "Nếu không phải là độc nhất vô nhị thì thà chẳng làm còn hơn",
  /* 51 */ "Đó mới chính là tình yêu chân chính — bản ngã đích thực của Hoshino Ai",
  /* 52 */ "Làm bùng nổ giới truyền thông bằng nụ cười rạng rỡ sở trường",
  /* 53 */ "Chỉ riêng bí mật thầm kín này, em sẽ giấu trọn cho đến phút cuối cùng",
  /* 54 */ "Gầy dựng sự nghiệp huy hoàng trên lời dối trá ngọt ngào: \"Tôi yêu các bạn!\"",
  /* 55 */ "Bởi đây chính là cách bày tỏ tình yêu của riêng em",
  /* 56 */ "Từng giọt mồ hôi tuôn rơi cũng hoá thành viên ngọc Aqua thuần khiết",
  /* 57 */ "Sau hàng mi này giấu kín vì sao lấp lánh như viên ngọc Ruby đỏ thắm",
  /* 58 */ "Cất cao tiếng hát say sưa nhảy múa, em tựa như Đức Mẹ Maria giáng trần",
  /* 59 */ "Đúng vậy, lời dối trá ngọt ngào chính là hình hài tình yêu tuyệt đỉnh nhất!",
  /* 60 */ "Chưa từng một lần được ai thật lòng yêu thương",
  /* 61 */ "Và em cũng chưa từng biết yêu một ai bao giờ",
  /* 62 */ "Rằng những lời dối trá của kẻ như em một ngày nào đó sẽ hoá thành chân thật",
  /* 63 */ "(Em vẫn hằng tin vào điều ấy...)",
  /* 64 */ "Nhất định một ngày nào đó em sẽ nắm trọn mọi thứ trong tay",
  /* 65 */ "Bởi em vốn là một nàng thần tượng đầy tham lam mà!",
  /* 66 */ "Muốn dùng trọn vẹn trái tim chân thật nhất của chính mình",
  /* 67 */ "Để có thể yêu thương tất cả mọi người một cách đàng hoàng",
  /* 68 */ "Thế nên ngày hôm nay em lại tiếp tục nói dối",
  /* 69 */ "Nguyện cầu cho ngày mà những lời này sẽ trở thành sự thật không xa",
  /* 70 */ "Dẫu vậy thì bấy lâu nay...",
  /* 71 */ "Chỉ riêng với hai con (Aqua & Ruby), mẹ chưa từng một lần dám cất nên lời...",
  /* 72 */ "A... cuối cùng mẹ cũng có thể nói ra rồi:",
  /* 73 */ "Lời này tuyệt đối, tuyệt đối không phải là dối trá đâu...",
  /* 74 */ "Mẹ yêu các con!",
  /* 75 */ "(Các con chính là vị cứu tinh, là ân sủng diệu kỳ cứu rỗi cuộc đời mẹ)"
];

const enTranslations = [
  /* 0 */ "Stirring up the media with an invincible smile",
  /* 1 */ "Everyone longs to know that mysterious secret of hers",
  /* 2 */ "Even her goofy flaws are all part of her enchanting realm",
  /* 3 */ "So thoroughly perfect, yet such a consummate liar",
  /* 4 */ "A truly peerless, genius idol born to shine!",
  /* 5 */ "(You're my savior, you're my saving grace)",
  /* 6 */ "What did you eat today?",
  /* 7 */ "What's your favorite book?",
  /* 8 */ "Where would you go when you're hanging out?",
  /* 9 */ "I haven't eaten a single thing~",
  /* 10 */ "That's a total secret!",
  /* 11 */ "No matter what question comes her way",
  /* 12 */ "She dodges it smoothly with a playful smile",
  /* 13 */ "So calm and nonchalant",
  /* 14 */ "Yet so brilliantly dazzling all around",
  /* 15 */ "Secrets veiled yet within reach taste just like sweet honey",
  /* 16 */ "Nothing like that, no no no",
  /* 17 */ "Nothing of the sort, no no no",
  /* 18 */ "What's your ideal type?",
  /* 19 */ "Who is that special someone?",
  /* 20 */ "Come on, give us an answer!",
  /* 21 */ "\"To be honest, I don't really know what falling in love feels like...\"",
  /* 22 */ "Nobody can tell if it's truth or just a cunning lie",
  /* 23 */ "Yet with those words alone, another soul falls head over heels",
  /* 24 */ "Captivating hearts all over again",
  /* 25 */ "Everyone's gaze is instantly stolen away",
  /* 26 */ "You are the perfect and ultimate idol",
  /* 27 */ "Never again in this lifetime will another appear",
  /* 28 */ "The very reincarnation of the first shining star",
  /* 29 */ "Ah, with that radiant smile and your tender \"I love you!\"",
  /* 30 */ "You ensnare every last soul in sweet captivity",
  /* 31 */ "Even if those starry eyes and alluring words",
  /* 32 */ "Are painted in lies, that is pure, ultimate love — the genuine Ai",
  /* 33 */ "Yeah yeah, that girl was always built special",
  /* 34 */ "From the very start, we were just sidekicks along for the ride",
  /* 35 */ "Merely backup props setting the stage for the shining star",
  /* 36 */ "No way all this success is thanks to her alone!",
  /* 37 */ "How utterly infuriating!",
  /* 38 */ "As if there's no envy or jealousy tearing us apart",
  /* 39 */ "This isn't just some harmless joke",
  /* 40 */ "And that's why I can never let it slide",
  /* 41 */ "I won't forgive you if you're anything less than flawless!",
  /* 42 */ "I can't forgive my own pathetic self either",
  /* 43 */ "I'll acknowledge no one except you, standing stronger than anyone else!",
  /* 44 */ "Believed in and worshipped by everyone",
  /* 45 */ "Truly the strongest, most invincible idol",
  /* 46 */ "Not a single flaw or weakness can be found",
  /* 47 */ "Housing the evening star in her gaze",
  /* 48 */ "Never ever let any vulnerability show",
  /* 49 */ "Never let them glimpse what they'd rather not know",
  /* 50 */ "If it's not one-of-a-kind, it's totally unacceptable",
  /* 51 */ "For that is the essence of true love — the real Ai",
  /* 52 */ "Electrifying the media with her trademark smile",
  /* 53 */ "This one deep secret, I will take to my grave",
  /* 54 */ "Building a glorious career on the sweet lie: \"I love you!\"",
  /* 55 */ "Because this is my very own way of loving",
  /* 56 */ "Even drops of sweat glistening like purest Aquamarine",
  /* 57 */ "Behind these eyelids hide stars shining like Ruby",
  /* 58 */ "Singing and dancing, I become their holy Maria",
  /* 59 */ "Yes, a lie is the most exquisite form of love!",
  /* 60 */ "Never once have I been truly loved by anyone",
  /* 61 */ "Nor have I ever known what it means to love someone",
  /* 62 */ "That the lies told by someone like me might someday become truth",
  /* 63 */ "(I truly believe...)",
  /* 64 */ "Someday, I'll surely have it all in my hands",
  /* 65 */ "Because I'm a beautifully greedy idol, after all",
  /* 66 */ "With my genuine, unmasked self",
  /* 67 */ "I want to love everyone with all my heart",
  /* 68 */ "And so, I keep spinning these lies again today",
  /* 69 */ "Praying for the day these words will finally ring true",
  /* 70 */ "Even so, all this time...",
  /* 71 */ "Only to the two of you (Aqua & Ruby), I could never bring myself to say it...",
  /* 72 */ "Ah... at last, I can finally say it:",
  /* 73 */ "This is definitely, unconditionally not a lie...",
  /* 74 */ "I love you!",
  /* 75 */ "(You're my savior, my true savior, my saving grace)"
];

if (viTranslations.length !== 76 || enTranslations.length !== 76) {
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
