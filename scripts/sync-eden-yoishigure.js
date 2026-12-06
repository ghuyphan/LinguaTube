const fs = require('fs');
const path = require('path');
const { enrichSegmentsWithTokens } = require('../functions-src/utils/tokenizer.js');

const rawSegments = [
  { start: 24.00, duration: 4.82, text: "人はどうして夢を見るの？", vi: "Tại sao con người lại mơ mộng?", en: "Why do humans dream?" },
  { start: 28.82, duration: 4.70, text: "この手にあるものじゃ足りないから？", vi: "Phải chăng vì những gì trong tay này là chưa đủ?", en: "Is it because what we hold in our hands isn't enough?" },
  { start: 33.52, duration: 5.36, text: "何も答えずに旅人は", vi: "Chẳng đáp lời, người lữ khách", en: "Without answering, the traveler" },
  { start: 38.88, duration: 4.30, text: "二度と戻らぬ過去に背を向ける", vi: "Quay lưng lại với quá khứ chẳng thể quay về", en: "Turns their back on a past that will never return" },
  { start: 43.18, duration: 5.04, text: "幼い頃は白いキャンバスに", vi: "Thuở ấu thơ trên tấm vải trắng tinh khôi", en: "When I was young, on a white canvas" },
  { start: 48.22, duration: 4.76, text: "何を描いても許されたのに", vi: "Dù vẽ điều chi cũng đều được bao dung", en: "No matter what I drew, it was forgiven" },
  { start: 52.98, duration: 4.32, text: "嘘とプライドと現実を混ぜた", vi: "Hòa lẫn dối gian, lòng kiêu hãnh và hiện thực", en: "Mixing lies, pride, and reality together" },
  { start: 57.30, duration: 5.04, text: "絵具では何も描けない", vi: "Bằng gam màu ấy, chẳng thể vẽ nên bất cứ điều gì", en: "With such paints, nothing can be drawn" },
  { start: 62.84, duration: 4.60, text: "命だけが必ず終わることを", vi: "Rằng chỉ duy nhất sinh mệnh này chắc chắn sẽ tàn lụi", en: "That life alone is bound to end" },
  { start: 67.44, duration: 4.42, text: "約束された唯一の証", vi: "Là minh chứng duy nhất đã được định sẵn", en: "The only promised truth" },
  { start: 72.38, duration: 4.74, text: "この歌で世界を救えたら", vi: "Nếu khúc ca này có thể cứu rỗi thế giới", en: "If this song could save the world" },
  { start: 77.12, duration: 5.00, text: "狂おしい程に幸せな夢の", vi: "Để lại cho tôi một mảnh vỡ của giấc mộng", en: "A fragment of a dream so happy it drives one mad" },
  { start: 82.12, duration: 5.48, text: "欠片一つ僕に残して", vi: "Ngập tràn hạnh phúc đến mức điên dại", en: "Leaving behind a single piece for me" },
  { start: 109.52, duration: 3.42, text: "人はいつでも独りぼっち", vi: "Con người lúc nào cũng chỉ là kẻ cô độc", en: "Humans are always all alone" },
  { start: 112.94, duration: 3.96, text: "寂しさ紛らわす愛に溺れる", vi: "Chìm đắm trong thứ tình yêu để khỏa lấp nỗi cô đơn", en: "Drowning in love to distract from loneliness" },
  { start: 117.50, duration: 3.48, text: "それじゃあなたは寂しくないの？", vi: "Vậy thì người không thấy cô đơn sao?", en: "Then aren't you lonely too?" },
  { start: 120.98, duration: 4.12, text: "僕が生きてる意味を知りたいんだ", vi: "Tôi chỉ muốn thấu hiểu ý nghĩa mình tồn tại trên đời", en: "I just want to know the meaning of my existence" },
  { start: 125.10, duration: 3.72, text: "人生は一枚の絵巻物", vi: "Đời người như một bức tranh cuộn", en: "Life is a single picture scroll" },
  { start: 128.82, duration: 3.84, text: "余白だらけにならぬように", vi: "Để không bị bỏ lại toàn những khoảng trống vô nghĩa", en: "So that it doesn't end up filled with blank margins" },
  { start: 133.12, duration: 3.52, text: "言葉なんかでは辿り着けない", vi: "Trước nỗi trống trải chẳng lời nào chạm tới được", en: "The emptiness words can never reach" },
  { start: 136.64, duration: 4.28, text: "虚しさには見ないふりして", vi: "Ta chỉ biết vờ như không trông thấy", en: "Pretending not to see it" },
  { start: 140.92, duration: 4.22, text: "例え誰が命散らしても", vi: "Dẫu cho sinh mệnh của ai có lụi tàn đi chăng nữa", en: "Even if someone's life withers away" },
  { start: 145.14, duration: 3.84, text: "地球は廻るずっと変わらず", vi: "Trái Đất vẫn sẽ mãi quay chẳng hề đổi thay", en: "The Earth keeps spinning, unchanging" },
  { start: 148.98, duration: 4.14, text: "この声であなたを照らせたら", vi: "Nếu tiếng hát này có thể sưởi ấm người", en: "If this voice could illuminate you" },
  { start: 153.12, duration: 3.92, text: "咽び泣いた夜 旅人は", vi: "Đêm nức nở nghẹn ngào, người lữ khách", en: "On a weeping night, the traveler" },
  { start: 157.04, duration: 4.84, text: "楽譜一つ僕に遺して", vi: "Để lại cho tôi một bản nhạc", en: "Left a sheet of music for me" },
  { start: 180.40, duration: 4.60, text: "優しい音色響いた時", vi: "Khoảnh khắc thanh âm dịu êm vang vọng", en: "When the gentle melody resounded" },
  { start: 185.26, duration: 7.10, text: "目を開ける 其処にはもう誰もいない", vi: "Mở mắt ra, nơi ấy đã chẳng còn một ai", en: "I open my eyes, and there is no one left there" }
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
  const videoId = 'vMnFnDqvRg4';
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

  const srtPath = path.join(transcriptsDir, `${videoId}_EDEN_Yoishigure.srt`);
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
