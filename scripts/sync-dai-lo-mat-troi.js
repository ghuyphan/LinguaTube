const fs = require('fs');
const path = require('path');
const { enrichSegmentsWithTokens } = require('../functions-src/utils/tokenizer.js');

const rawSegments = [
  // Verse 1
  { start: 18.80, duration: 4.54, text: "雲なき太陽の大通り", vi: "Đại lộ mặt trời, một ngày chẳng còn", en: "The cloudless boulevard of the sun" },
  { start: 23.34, duration: 4.32, text: "二人の思い出ばかり", vi: "Nhìn lại từ đầu, và mình vùi sâu", en: "Full of memories of the two of us" },
  { start: 27.66, duration: 4.52, text: "なぜ夜によみがえる？", vi: "Muốn cho thời gian trôi thật mau để", en: "Why do they come back to life at night?" },
  { start: 32.18, duration: 3.34, text: "忘れたいのに", vi: "Ta nhớ thêm để làm gì?", en: "Even though I want to forget" },
  { start: 35.52, duration: 4.78, text: "あの時、僕らが書いていた", vi: "Vì đường còn dài, mình chờ một ngày", en: "Back then, the story we were writing" },
  { start: 40.30, duration: 3.84, text: "終わらない青の物語", vi: "Chẳng còn mệt nhoài, và nụ cười em", en: "An endless story of youth" },
  { start: 44.66, duration: 4.36, text: "まだ君がいるようで", vi: "Ước mơ ngày xanh chưa thành câu", en: "As if you were still here" },
  { start: 49.66, duration: 2.24, text: "ただ夢だけ", vi: "Mãi đứng yên ở đâu", en: "It's just a dream" },
  { start: 52.66, duration: 5.86, text: "乾いた風が凍てつく雨に変わる", vi: "Đoạn đường ngày nào mình đi qua", en: "The dry wind turns into freezing rain" },
  { start: 58.52, duration: 3.98, text: "君の瞳に落ちていた", vi: "Rơi xuống nơi khóe mắt ai sau một ngày xa", en: "Falling into your eyes" },

  // Chorus 1
  { start: 63.94, duration: 4.10, text: "日差しのような君失った", vi: "Anh đã đánh mất ánh dương vào mây", en: "I lost you, who was like the sunshine" },
  { start: 68.04, duration: 4.48, text: "しがみついても取り戻せない", vi: "Đã cố níu giữ nhưng không tìm lại", en: "Even if I cling on, I can't take it back" },
  { start: 72.52, duration: 2.84, text: "嵐が通りすぎ", vi: "Cơn bão đi qua", en: "The storm passed by" },
  { start: 75.36, duration: 5.24, text: "すべて奪い、僕一人残した", vi: "Cuốn đi cuộc tình này, để ta đứng giữa trời", en: "Taking everything, leaving me all alone" },
  { start: 80.60, duration: 4.30, text: "日差しのような歌失った", vi: "Anh đã đánh mất khúc ca chờ ngày", en: "I lost the song that was like sunshine" },
  { start: 84.90, duration: 4.74, text: "その笑顔守れなくてごめんね", vi: "Xin lỗi vì đã đánh rơi nụ cười thật thà", en: "I'm sorry I couldn't protect that smile" },
  { start: 89.88, duration: 6.02, text: "時間を戻せたらこの胸に抱きしめて", vi: "Nếu có thể quay lại từ đầu, có kịp giữ em ở lại", en: "If I could turn back time, I'd hold you tight to my chest" },
  { start: 97.12, duration: 2.50, text: "夜が明けるまで", vi: "Cho anh vẫn nhìn thấy em... Cho đến khi đêm dần qua", en: "Until the night turns to dawn" },

  // Verse 2
  { start: 116.54, duration: 4.52, text: "並木道君と歩いた日々", vi: "Đại lộ mặt trời từng ngày", en: "The days I walked along the tree-lined path with you" },
  { start: 121.06, duration: 4.34, text: "思い出を重ねて歩く一人", vi: "Từng ngày tuyệt vời, ngày mình tìm lại người", en: "Piling up memories as I walk alone" },
  { start: 125.00, duration: 4.50, text: "会いたい気持ち残して", vi: "Vẫn những vòng quay", en: "Leaving behind my yearning to see you" },
  { start: 130.56, duration: 2.72, text: "また踏み出す", vi: "Vẫn những vòng quay, sao giờ đây", en: "I take another step forward" },
  { start: 133.88, duration: 5.48, text: "乾いた風が凍てつく雨に変わる", vi: "Đoạn đường ngày nào mình đi qua", en: "The dry wind turns into freezing rain" },
  { start: 139.36, duration: 3.74, text: "時だけが止まったまま", vi: "Ta đứng giữa nhìn thời gian như đứng yên", en: "With only time standing still" },

  // Chorus 2
  { start: 144.40, duration: 4.32, text: "日差しのような君失った", vi: "Anh đã đánh mất ánh dương vào mây", en: "I lost you, who was like the sunshine" },
  { start: 149.34, duration: 3.82, text: "しがみついても取り戻せない", vi: "Đã cố níu giữ nhưng không tìm lại", en: "Even if I cling on, I can't take it back" },
  { start: 153.16, duration: 3.04, text: "嵐が通りすぎ", vi: "Cơn bão đi qua", en: "The storm passed by" },
  { start: 156.34, duration: 5.00, text: "すべて奪い、僕一人残した", vi: "Cuốn đi cuộc tình này, để ta đứng giữa trời", en: "Taking everything, leaving me all alone" },
  { start: 161.34, duration: 4.46, text: "日差しのような歌失った", vi: "Anh đã đánh mất khúc ca chờ ngày", en: "I lost the song that was like sunshine" },
  { start: 166.30, duration: 4.10, text: "その笑顔守れなくてごめんね", vi: "Xin lỗi vì đã đánh rơi nụ cười thật thà", en: "I'm sorry I couldn't protect that smile" },
  { start: 170.68, duration: 5.94, text: "時間を戻せたらこの胸に抱きしめて", vi: "Nếu có thể quay lại từ đầu, có kịp giữ em ở lại", en: "If I could turn back time, I'd hold you tight to my chest" },
  { start: 177.66, duration: 2.66, text: "夜が明けるまで", vi: "Cho anh vẫn nhìn thấy em... Cho đến khi đêm dần qua", en: "Until the night turns to dawn" },

  // Chorus 3 / Outro
  { start: 196.00, duration: 3.66, text: "日差しのような君失った", vi: "Anh đã đánh mất ánh dương vào mây", en: "I lost you, who was like the sunshine" },
  { start: 200.10, duration: 4.14, text: "しがみついても取り戻せない", vi: "Đã cố níu giữ nhưng không tìm lại", en: "Even if I cling on, I can't take it back" },
  { start: 204.24, duration: 2.78, text: "嵐が通りすぎ", vi: "Cơn bão đi qua", en: "The storm passed by" },
  { start: 207.02, duration: 5.76, text: "すべて奪い、僕一人残した", vi: "Cuốn đi cuộc tình này, để ta đứng giữa trời", en: "Taking everything, leaving me all alone" },
  { start: 212.78, duration: 3.82, text: "日差しのような歌失った", vi: "Anh đã đánh mất khúc ca chờ ngày", en: "I lost the song that was like sunshine" },
  { start: 216.60, duration: 4.76, text: "その笑顔守れなくてごめんね", vi: "Xin lỗi vì đã đánh rơi nụ cười thật thà", en: "I'm sorry I couldn't protect that smile" },
  { start: 221.68, duration: 5.92, text: "時間を戻せたらこの胸に抱きしめて", vi: "Nếu có thể quay lại từ đầu, có kịp giữ em ở lại", en: "If I could turn back time, I'd hold you tight to my chest" },
  { start: 228.68, duration: 2.62, text: "夜が明けるまで", vi: "Cho anh vẫn nhìn thấy em... Cho đến khi đêm dần qua", en: "Until the night turns to dawn" },
  { start: 237.36, duration: 7.38, text: "この日差しを失ってしまった", vi: "Và anh đã đánh mất đi ánh dương này...", en: "I ended up losing this sunshine..." }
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
  const videoId = 'BZRT37f8zZY';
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

  const srtPath = path.join(transcriptsDir, `${videoId}_DaiLoMatTroi_Heather.srt`);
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
