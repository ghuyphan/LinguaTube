const fs = require('fs');
const path = require('path');
const { enrichSegmentsWithTokens } = require('../functions-src/utils/tokenizer.js');

const rawSegments = [
  { start: 1.26, duration: 3.62, text: "無理に笑わなくて良いよ", vi: "Không cần phải gượng cười đâu mà", en: "You don't have to force a smile" },
  { start: 4.88, duration: 3.72, text: "無理に頑張らなくても良いよ", vi: "Không cần phải gượng ép cố gắng đâu mà", en: "You don't have to push yourself too hard" },
  { start: 8.60, duration: 3.76, text: "無理に我慢しなくても良いよ", vi: "Không cần phải gượng ép chịu đựng đâu mà", en: "You don't have to hold it in" },
  { start: 12.36, duration: 3.54, text: "きっと今まで辛かったよね", vi: "Chắc hẳn từ trước tới giờ cậu đã rất vất vả rồi", en: "It must have been so tough for you until now" },
  { start: 15.90, duration: 3.72, text: "君が君が生きているだけ", vi: "Chỉ cần cậu, chỉ cần cậu còn sống trên đời", en: "Just you, just you living your life" },
  { start: 19.62, duration: 3.96, text: "ただそれだけで大丈夫だよ", vi: "Chỉ thế thôi là đã đủ lắm rồi", en: "Just that alone is more than enough" },
  { start: 23.58, duration: 3.58, text: "僕は僕はどんな時でも", vi: "Còn tớ, dù trong bất cứ lúc nào", en: "I will always, no matter what" },
  { start: 27.16, duration: 3.64, text: "君の隣で歩いてるから", vi: "Cũng sẽ luôn bước đi bên cạnh cậu", en: "Walk right beside you" },
  { start: 30.80, duration: 3.68, text: "誰かのことを愛せるかな", vi: "Liệu mình có thể yêu thương một ai đó không?", en: "I wonder if I can love someone?" },
  { start: 34.48, duration: 3.78, text: "答えは出ない弱虫なんだ", vi: "Vẫn chẳng có câu trả lời, đúng là một kẻ nhát gan", en: "There's no answer, I'm just a coward" },
  { start: 38.26, duration: 3.92, text: "静かに夜が更けていく", vi: "Đêm dần trôi qua trong tĩnh lặng", en: "The night quietly deepens" },
  { start: 42.18, duration: 3.62, text: "今日はおやすみ さよならまたね", vi: "Hôm nay chúc ngủ ngon nhé, tạm biệt và hẹn gặp lại", en: "Good night for today, goodbye and see you again" },
  { start: 45.80, duration: 3.74, text: "今日はおやすみ さよならまたね", vi: "Hôm nay chúc ngủ ngon nhé, tạm biệt và hẹn gặp lại", en: "Good night for today, goodbye and see you again" },
  { start: 57.16, duration: 3.54, text: "笑われたとしても良いよ", vi: "Dù có bị ai đó chê cười cũng chẳng sao đâu", en: "Even if people laugh at you, it's okay" },
  { start: 60.70, duration: 3.58, text: "真っ直ぐになれるのは凄いから", vi: "Vì sống thật với chính mình đã là điều rất tuyệt vời rồi", en: "Because being honest and true to yourself is amazing" },
  { start: 64.28, duration: 3.82, text: "責任感がある君は", vi: "Một người đầy tinh thần trách nhiệm như cậu", en: "A responsible person like you" },
  { start: 68.10, duration: 3.74, text: "誰よりも考えているんだね", vi: "Chắc chắn đã suy nghĩ nhiều hơn bất kỳ ai khác", en: "Must have thought about things more than anyone" },
  { start: 71.84, duration: 3.58, text: "誰に何を言われても良い", vi: "Ai có nói gì đi nữa cũng mặc kệ họ", en: "No matter what anyone says, it's fine" },
  { start: 75.42, duration: 3.90, text: "君がしたいことをすれば良いよ", vi: "Cậu hãy cứ làm những điều cậu muốn làm nhé", en: "Just do what you want to do" },
  { start: 79.32, duration: 3.62, text: "未来のことは分からないけど", vi: "Tương lai ra sao thì chẳng ai biết trước được", en: "We don't know what the future holds" },
  { start: 82.94, duration: 3.74, text: "今を大切に生きている", vi: "Nhưng cậu đang trân trọng từng khoảnh khắc của hiện tại", en: "But living and cherishing the present" },
  { start: 86.68, duration: 4.00, text: "そんな君のこと知っているよ", vi: "Tớ luôn thấu hiểu và dõi theo một người như thế đấy", en: "I know that about you" },
  { start: 90.68, duration: 3.32, text: "誰かのことを愛せるかな", vi: "Liệu mình có thể yêu thương một ai đó không?", en: "I wonder if I can love someone?" },
  { start: 94.00, duration: 3.78, text: "答えは出ない弱虫なんだ", vi: "Vẫn chẳng có câu trả lời, đúng là một kẻ nhát gan", en: "There's no answer, I'm just a coward" },
  { start: 97.78, duration: 3.94, text: "静かに夜が更けていく", vi: "Đêm dần trôi qua trong tĩnh lặng", en: "The night quietly deepens" },
  { start: 101.72, duration: 3.56, text: "今日はおやすみ さよならまたね", vi: "Hôm nay chúc ngủ ngon nhé, tạm biệt và hẹn gặp lại", en: "Good night for today, goodbye and see you again" },
  { start: 105.28, duration: 3.96, text: "今日はおやすみ さよならまたね", vi: "Hôm nay chúc ngủ ngon nhé, tạm biệt và hẹn gặp lại", en: "Good night for today, goodbye and see you again" }
];

function formatSrtTime(seconds) {
  const pad = (num, size) => ('000' + num).slice(-size);
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000);
  return `${pad(hrs, 2)}:${pad(mins, 2)}:${pad(secs, 2)},${pad(ms, 3)}`;
}

async function main() {
  const videoId = 'ydwWBIgNzEc';
  const transcriptsDir = path.join(__dirname, '../server/transcripts_cache');
  if (!fs.existsSync(transcriptsDir)) {
    fs.mkdirSync(transcriptsDir, { recursive: true });
  }

  // 1. Build .srt
  let srtContent = '';
  rawSegments.forEach((seg, idx) => {
    const startStr = formatSrtTime(seg.start);
    const endStr = formatSrtTime(seg.start + seg.duration);
    srtContent += `${idx + 1}\n${startStr} --> ${endStr}\n${seg.text}\n\n`;
  });

  const srtPath = path.join(transcriptsDir, `${videoId}_Kano_MuriNiWarawanakute.srt`);
  fs.writeFileSync(srtPath, srtContent.trim() + '\n', 'utf-8');
  console.log(`Saved SRT to ${srtPath}`);

  // 2. Build enriched ja.json
  const segmentsForJa = rawSegments.map(s => ({
    start: Number(s.start.toFixed(3)),
    duration: Number(s.duration.toFixed(3)),
    text: s.text
  }));

  console.log('Enriching Japanese segments with Kuromoji (furigana, romaji, tokens)...');
  const enrichedJaSegments = await enrichSegmentsWithTokens(segmentsForJa, 'ja', { kuromojiTimeoutMs: 30000 });

  const jaJson = {
    videoId,
    language: 'ja',
    source: 'human_aligned',
    timestamp: Date.now(),
    segments: enrichedJaSegments
  };

  const jaJsonPath = path.join(transcriptsDir, `${videoId}_ja.json`);
  fs.writeFileSync(jaJsonPath, JSON.stringify(jaJson, null, 2), 'utf-8');
  console.log(`Saved JA JSON to ${jaJsonPath}`);

  // 3. Build enriched dual ja_vi.json
  const enrichedViSegments = enrichedJaSegments.map((s, idx) => ({
    ...s,
    translation: rawSegments[idx].vi
  }));

  const viDualJson = {
    videoId,
    sourceLanguage: 'ja',
    targetLanguage: 'vi',
    cachedAt: Date.now(),
    version: 1,
    segments: enrichedViSegments
  };

  const viJsonPath = path.join(transcriptsDir, `${videoId}_ja_vi.json`);
  fs.writeFileSync(viJsonPath, JSON.stringify(viDualJson, null, 2), 'utf-8');
  console.log(`Saved JA-VI dual JSON to ${viJsonPath}`);

  // 4. Build enriched dual ja_en.json
  const enrichedEnSegments = enrichedJaSegments.map((s, idx) => ({
    ...s,
    translation: rawSegments[idx].en
  }));

  const enDualJson = {
    videoId,
    sourceLanguage: 'ja',
    targetLanguage: 'en',
    cachedAt: Date.now(),
    version: 1,
    segments: enrichedEnSegments
  };

  const enJsonPath = path.join(transcriptsDir, `${videoId}_ja_en.json`);
  fs.writeFileSync(enJsonPath, JSON.stringify(enDualJson, null, 2), 'utf-8');
  console.log(`Saved JA-EN dual JSON to ${enJsonPath}`);

  console.log('All files built successfully!');
}

main().catch(console.error);
