const fs = require('fs');
const path = require('path');
const { enrichSegmentsWithTokens } = require('../functions-src/utils/tokenizer.js');

const rawSegments = [
  { start: 0.00, duration: 6.50, text: "いつまでも歌が歌えたらいい", zh: "要是能永遠唱歌就好了", vi: "Ước gì mình có thể hát mãi bài ca này", en: "If only I could sing songs forever" },
  { start: 6.50, duration: 6.50, text: "いつまでも曲が作れたらいい", zh: "要是能永遠作曲就好了", vi: "Ước gì mình có thể sáng tác mãi những giai điệu này", en: "If only I could write songs forever" },
  { start: 13.00, duration: 6.64, text: "いつまでも夢を持っていられたら", zh: "若是能永遠擁有夢想的話", vi: "Giá như mình có thể ấp ôm mãi những ước mơ", en: "If only I could hold onto my dreams forever" },
  { start: 19.64, duration: 6.36, text: "いつまでも自分らしく生きていられたら", zh: "若是能永遠活得像自己的話", vi: "Giá như mình có thể mãi sống là chính bản thân mình", en: "If only I could live true to myself forever" },
  { start: 26.00, duration: 5.46, text: "綺麗ごとだけでは生きていけない", zh: "僅是虛有其表的話是活不下去的", vi: "Chỉ với những lời hoa mỹ thì chẳng thể nào sống nổi", en: "You can't survive on pretty words alone" },
  { start: 31.46, duration: 6.56, text: "そんなことはとっくに知ってる", zh: "這道理我很早很早就知道了", vi: "Điều ấy tôi đã sớm thấu hiểu từ lâu rồi", en: "I've known that for a long, long time" },
  { start: 38.02, duration: 6.66, text: "周りの大人がそうであるように", zh: "像周圍的大人那樣的", vi: "Như bao người lớn xung quanh ta vẫn vậy", en: "Just like the grown-ups all around me" },
  { start: 44.68, duration: 4.40, text: "自分も 世界を知らなくちゃ", zh: "自己也 不得不理解這樣的世界", vi: "Bản thân tôi cũng phải học cách hiểu thấu thế gian này", en: "I too have to learn how the world works" },
  { start: 50.92, duration: 6.36, text: "大人になるから、って捨てた夢は", zh: "成為了大人之後、所捨棄掉的夢想", vi: "Ước mơ đã vứt bỏ với lý do \"vì phải trở thành người lớn\"", en: "The dreams I threw away, saying \"because I'm growing up\"" },
  { start: 57.28, duration: 5.96, text: "いつかまた拾えますか", zh: "還能再重拾起來嗎", vi: "Liệu một ngày nào đó ta có thể nhặt lại được không?", en: "Can I pick them back up someday?" },
  { start: 64.39, duration: 4.83, text: "なくしたくないもの 沢山詰まってる", zh: "不想丟失的東西 舉不勝舉", vi: "Bao điều không muốn đánh mất chất chứa đầy ắp nơi đây", en: "So many things I don't want to lose are packed inside" },
  { start: 70.52, duration: 2.82, text: "だから まだ渡せません", zh: "所以 還不能交出去", vi: "Vì thế, tôi vẫn chưa thể buông tay trao đi", en: "That's why I can't give them up just yet" },
  { start: 73.34, duration: 2.40, text: "ごめんなさい", zh: "對不起", vi: "Xin thứ lỗi cho tôi", en: "I'm so sorry" },
  { start: 88.62, duration: 5.90, text: "いつまでも歌は歌えないから", zh: "因為無法永遠地唱歌所以", vi: "Bởi vì chẳng thể cất tiếng hát mãi mãi", en: "Because I can't sing forever" },
  { start: 94.52, duration: 6.36, text: "いつまでも曲は作れないから", zh: "因為無法永遠地作曲所以", vi: "Bởi vì chẳng thể sáng tác mãi mãi", en: "Because I can't compose forever" },
  { start: 101.52, duration: 6.18, text: "いつまでも夢なんて持っていたら", zh: "若是永遠懷抱著夢想之類的話", vi: "Nếu cứ mãi ôm lấy những giấc mộng viển vông", en: "If I keep holding onto dreams like this" },
  { start: 107.70, duration: 5.96, text: "生き抜くことさえ難しくなる", zh: "就連活下去都變得困難無比", vi: "Thì ngay cả việc sinh tồn cũng trở nên muôn phần khó khăn", en: "Even just surviving becomes too difficult" },
  { start: 114.80, duration: 5.26, text: "諦めろ も 諦めるな も", zh: "「放棄吧」也好 「別放棄」也罷", vi: "Cả câu \"Hãy từ bỏ đi\" lẫn \"Đừng bỏ cuộc\"", en: "\"Give up\" and \"Don't give up\"" },
  { start: 120.82, duration: 6.28, text: "どっちも間違ってて どっちも正しい", zh: "哪個選擇都是錯誤的 同時亦是正確的", vi: "Cả hai đều sai lầm, mà cả hai cũng đều đúng đắn", en: "Both are wrong, and both are right" },
  { start: 127.44, duration: 5.72, text: "周りの大人がそうであるように", zh: "像周圍的大人那樣的", vi: "Như bao người lớn xung quanh ta vẫn vậy", en: "Just like the grown-ups all around me" },
  { start: 133.16, duration: 5.06, text: "きっと自分も もう選べない", zh: "自己肯定也 無法選擇", vi: "Chắc hẳn bản thân tôi cũng chẳng còn quyền lựa chọn nữa", en: "Surely I won't have a choice anymore either" },
  { start: 140.36, duration: 5.12, text: "そんな人生で満足か と", zh: "「那樣的人生就能滿足嗎」", vi: "Nếu bị hỏi rằng: \"Cuộc đời như thế liệu đã thỏa lòng chăng?\"", en: "If someone asks me, \"Are you satisfied with a life like that?\"" },
  { start: 146.08, duration: 3.06, text: "聞かれたら答えるよ", zh: "被如此問的話就答道", vi: "Thì tôi sẽ trả lời rằng:", en: "I'll answer them" },
  { start: 149.14, duration: 2.20, text: "「それじゃ嫌です。」", zh: "「若是那樣的話我可不要。」", vi: "\"Nếu là như vậy thì tôi không chịu đâu.\"", en: "\"I hate that.\"" },
  { start: 152.40, duration: 2.86, text: "僕には夢があります", zh: "我有個夢想", vi: "Tôi vẫn có một ước mơ", en: "I have a dream" },
  { start: 155.26, duration: 3.26, text: "僕には夢があります", zh: "我有個夢想", vi: "Tôi vẫn có một ước mơ", en: "I have a dream" },
  { start: 158.52, duration: 3.14, text: "どうか どうか", zh: "請你 請你", vi: "Xin người, xin người", en: "Please, oh please" },
  { start: 161.66, duration: 6.16, text: "僕から奪わないで", zh: "別從我這裡奪走", vi: "Đừng cướp nó khỏi tay tôi", en: "Don't take it away from me" },
  { start: 167.82, duration: 6.10, text: "大人になるから、って捨てた夢は", zh: "成為了大人之後、所捨棄掉的夢想", vi: "Ước mơ đã vứt bỏ với lý do \"vì phải trở thành người lớn\"", en: "The dreams I threw away, saying \"because I'm growing up\"" },
  { start: 174.56, duration: 5.64, text: "いつかまた拾えますか", zh: "還能再重拾起來嗎", vi: "Liệu một ngày nào đó ta có thể nhặt lại được không?", en: "Can I pick them back up someday?" },
  { start: 181.16, duration: 4.96, text: "なくしたくないもの 沢山詰まってる", zh: "不想丟失的東西 舉不勝舉", vi: "Bao điều không muốn đánh mất chất chứa đầy ắp nơi đây", en: "So many things I don't want to lose are packed inside" },
  { start: 187.16, duration: 3.04, text: "だから 僕はいつまでも", zh: "所以 我會一直地", vi: "Vì vậy, tôi sẽ mãi mãi", en: "That's why I will always" },
  { start: 190.20, duration: 3.30, text: "守り続けます", zh: "守護下去", vi: "Tiếp tục gìn giữ đến cùng", en: "Keep protecting them forever" }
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

  const srtPath = path.join(transcriptsDir, `KWfcqJFutqw_BokuGaYumeWoSutete.srt`);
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

  // Save for both target IDs: KWfcqJFutqw (real ID in screenshot) and GfS1_DEvsVg (user input URL)
  const videoIds = ['KWfcqJFutqw', 'GfS1_DEvsVg'];

  for (const videoId of videoIds) {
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

    // 3. Build enriched dual ja_zh.json (Traditional Chinese lyrics matching video)
    const enrichedZhSegments = enrichedJaSegments.map((s, idx) => ({
      text: s.text,
      start: s.start,
      duration: s.duration,
      translation: rawSegments[idx].zh,
      tokens: s.tokens
    }));

    const dualZhJson = {
      videoId,
      sourceLang: 'ja',
      targetLang: 'zh',
      source: 'human_aligned',
      timestamp: Date.now(),
      quality: 100,
      segments: enrichedZhSegments
    };

    const dualZhJsonPath = path.join(transcriptsDir, `${videoId}_ja_zh_dual.json`);
    fs.writeFileSync(dualZhJsonPath, JSON.stringify(dualZhJson, null, 2), 'utf-8');
    console.log(`Saved Dual ZH JSON to ${dualZhJsonPath}`);

    // 4. Build enriched dual ja_vi.json
    const enrichedViSegments = enrichedJaSegments.map((s, idx) => ({
      text: s.text,
      start: s.start,
      duration: s.duration,
      translation: rawSegments[idx].vi,
      tokens: s.tokens
    }));

    const dualViJson = {
      videoId,
      sourceLang: 'ja',
      targetLang: 'vi',
      source: 'human_aligned',
      timestamp: Date.now(),
      quality: 100,
      segments: enrichedViSegments
    };

    const dualViJsonPath = path.join(transcriptsDir, `${videoId}_ja_vi_dual.json`);
    fs.writeFileSync(dualViJsonPath, JSON.stringify(dualViJson, null, 2), 'utf-8');
    console.log(`Saved Dual VI JSON to ${dualViJsonPath}`);

    // 5. Build enriched dual ja_en.json
    const enrichedEnSegments = enrichedJaSegments.map((s, idx) => ({
      text: s.text,
      start: s.start,
      duration: s.duration,
      translation: rawSegments[idx].en,
      tokens: s.tokens
    }));

    const dualEnJson = {
      videoId,
      sourceLang: 'ja',
      targetLang: 'en',
      source: 'human_aligned',
      timestamp: Date.now(),
      quality: 100,
      segments: enrichedEnSegments
    };

    const dualEnJsonPath = path.join(transcriptsDir, `${videoId}_ja_en_dual.json`);
    fs.writeFileSync(dualEnJsonPath, JSON.stringify(dualEnJson, null, 2), 'utf-8');
    console.log(`Saved Dual EN JSON to ${dualEnJsonPath}`);
  }
}

module.exports = { rawSegments, main };

if (require.main === module) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
