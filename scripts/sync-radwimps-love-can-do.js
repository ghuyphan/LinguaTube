const fs = require('fs');
const path = require('path');
const { enrichSegmentsWithTokens } = require('../functions-src/utils/tokenizer.js');

const rawSegments = [
  // Verse 1
  { start: 0.00, duration: 8.00, text: "愛にできることはまだあるかい", vi: "Có điều gì mà tình yêu vẫn có thể làm được không?", en: "Is there still anything that love can do?" },
  { start: 10.92, duration: 5.76, text: "何も持たずに 生まれ落ちた僕", vi: "Sinh ra trên đời với hai bàn tay trắng", en: "Born into this world with nothing in my hands" },
  { start: 16.68, duration: 6.76, text: "永遠の隙間で のたうち回ってる", vi: "Tôi quằn quại trong khe hẹp của sự vĩnh hằng", en: "Writhing in the cracks of eternity" },
  { start: 24.56, duration: 6.16, text: "諦めたものと 賢いものだけが", vi: "Chỉ những kẻ bỏ cuộc và những kẻ khôn ngoan", en: "Only those who have given up and the clever ones" },
  { start: 30.72, duration: 6.83, text: "勝者の時代に 何処で息を吸う", vi: "Mới là người chiến thắng, vậy ta biết hít thở nơi nao?", en: "Are the winners in this era; where are we to breathe?" },

  // Pre-chorus 1
  { start: 51.49, duration: 6.66, text: "支配者も神も 何処か他人顔", vi: "Kẻ thống trị hay thần linh cũng đều thờ ơ như người xa lạ", en: "Both rulers and gods look away like strangers" },
  { start: 58.15, duration: 6.80, text: "だけど本当は 分かってるはず", vi: "Nhưng có lẽ sâu thẳm trong tim họ đều hiểu rõ", en: "But deep down they must surely understand" },
  { start: 65.38, duration: 5.99, text: "勇気や希望や 絆とかの魔法", vi: "Phép màu của lòng dũng cảm, niềm hy vọng và sợi dây gắn kết", en: "The magic of courage, hope, and human bonds" },
  { start: 71.37, duration: 6.38, text: "使い道もなく 大人は目を背ける", vi: "Chẳng còn chỗ để dùng, nên người lớn quay mặt ngoảnh đi", en: "Having no use for it, grown-ups just look away" },
  { start: 78.57, duration: 5.92, text: "それでもあの日の 君が今もまだ", vi: "Dẫu vậy, hình bóng em ngày ấy cho đến tận bây giờ", en: "Even so, the you from that day, even now" },
  { start: 84.49, duration: 6.56, text: "僕の全正義の ど真ん中にいる", vi: "Vẫn luôn ngự trị ngay chính giữa mọi công lý của tôi", en: "Still stands right at the very center of all my justice" },
  { start: 91.99, duration: 6.34, text: "世界が背中を 向けてもまだなお", vi: "Dù cho cả thế giới này có quay lưng lại", en: "Even if the whole world turns its back" },
  { start: 98.33, duration: 6.52, text: "立ち向かう君が 今もここにいる", vi: "Em vẫn kiên cường đứng lên đối mặt, vẫn ở ngay nơi đây", en: "You who stand up against it are still right here" },

  // Chorus 1
  { start: 104.85, duration: 7.06, text: "愛にできることはまだあるかい", vi: "Có điều gì mà tình yêu vẫn có thể làm được không?", en: "Is there still anything that love can do?" },
  { start: 111.91, duration: 8.14, text: "僕にできることはまだあるかい", vi: "Có điều gì mà tôi vẫn có thể làm được không?", en: "Is there still anything that I can do?" },
  { start: 124.91, duration: 4.98, text: "君がくれた勇気だから", vi: "Bởi vì đây là lòng dũng cảm mà em đã trao cho tôi", en: "Because it's the courage that you gave me" },
  { start: 131.69, duration: 5.08, text: "君のために使いたいんだ", vi: "Tôi muốn dùng nó vì em", en: "I want to use it for your sake" },
  { start: 136.77, duration: 6.76, text: "君と分け合った愛だから", vi: "Bởi vì đây là tình yêu mà tôi đã cùng sẻ chia với em", en: "Because it's the love that I shared with you" },
  { start: 144.77, duration: 5.90, text: "君とじゃなきゃ意味がないんだ", vi: "Nếu không phải cùng em, thì tất cả đều vô nghĩa", en: "If it's not with you, it has no meaning at all" },
  { start: 150.67, duration: 7.06, text: "愛にできることはまだあるかい", vi: "Có điều gì mà tình yêu vẫn có thể làm được không?", en: "Is there still anything that love can do?" },
  { start: 157.73, duration: 7.30, text: "僕にできることはまだあるかい", vi: "Có điều gì mà tôi vẫn có thể làm được không?", en: "Is there still anything that I can do?" },

  // Verse 2
  { start: 183.41, duration: 6.09, text: "定めとはつまり サイコロのでた目", vi: "Số phận phải chăng chỉ là một lần đổ xúc xắc?", en: "Is destiny, after all, just the roll of the dice?" },
  { start: 190.19, duration: 6.31, text: "はたまた神の いつものきまぐれ", vi: "Hay là một phút ngẫu hứng quen thuộc của thần linh?", en: "Or perhaps just another whim of the gods?" },
  { start: 197.75, duration: 4.60, text: "選び選ばれた 脱げられぬ鎧", vi: "Là bộ giáp không thể cởi bỏ khi ta chọn và bị chọn", en: "An inescapable armor chosen and being chosen" },
  { start: 203.51, duration: 6.00, text: "もしくは遥かな 揺らぐことない意志", vi: "Hay là một ý chí kiên định ngút ngàn chẳng hề lung lay?", en: "Or a distant, unshakeable will?" },
  { start: 210.47, duration: 6.26, text: "果たさぬ願いと 叶わぬ再会と", vi: "Những ước nguyện dang dở và những cuộc hội ngộ không thành", en: "Unfulfilled wishes and reunions that never came to be" },
  { start: 217.51, duration: 5.84, text: "解けぬ誤解と 降り積もる憎悪と", vi: "Những hiểu lầm không thể gỡ bỏ và hận thù chất chồng", en: "Unresolvable misunderstandings and accumulating hatred" },
  { start: 223.35, duration: 7.12, text: "許し合う声と 握りしめ合う手を", vi: "Những tiếng thứ tha và những đôi bàn tay siết chặt lấy nhau", en: "Voices forgiving one another and hands holding tight" },
  { start: 230.47, duration: 6.40, text: "この星は今日も 抱えて生きてる", vi: "Hành tinh này hôm nay vẫn ôm trọn tất cả để tiếp tục sinh tồn", en: "This earth continues to live, embracing it all today" },

  // Chorus 2
  { start: 236.87, duration: 7.12, text: "愛にできることはまだあるかい", vi: "Có điều gì mà tình yêu vẫn có thể làm được không?", en: "Is there still anything that love can do?" },
  { start: 243.99, duration: 8.32, text: "僕にできることはまだあるかい", vi: "Có điều gì mà tôi vẫn có thể làm được không?", en: "Is there still anything that I can do?" },
  { start: 256.11, duration: 5.32, text: "君がくれた勇気だから", vi: "Bởi vì đây là lòng dũng cảm mà em đã trao cho tôi", en: "Because it's the courage that you gave me" },
  { start: 262.87, duration: 5.76, text: "君のために使いたいんだ", vi: "Tôi muốn dùng nó vì em", en: "I want to use it for your sake" },
  { start: 270.29, duration: 5.00, text: "君と育てた愛だから", vi: "Bởi vì đây là tình yêu mà tôi đã cùng em vun đắp", en: "Because it's the love that I nurtured with you" },
  { start: 276.95, duration: 5.48, text: "君とじゃなきゃ意味がないんだ", vi: "Nếu không phải cùng em, thì tất cả đều vô nghĩa", en: "If it's not with you, it has no meaning at all" },
  { start: 282.43, duration: 7.30, text: "愛にできることはまだあるかい", vi: "Có điều gì mà tình yêu vẫn có thể làm được không?", en: "Is there still anything that love can do?" },
  { start: 289.73, duration: 6.56, text: "僕にできることはまだあるかい", vi: "Có điều gì mà tôi vẫn có thể làm được không?", en: "Is there still anything that I can do?" },

  // Bridge
  { start: 297.19, duration: 5.61, text: "何もない僕たちに なぜ夢を見させたか", vi: "Vì cớ gì người lại gieo mộng ước cho những kẻ trắng tay như chúng tôi?", en: "Why did you let us dream when we had nothing?" },
  { start: 304.19, duration: 5.61, text: "終わりある人生に なぜ希望を持たせたか", vi: "Vì cớ gì lại trao hy vọng cho một kiếp người hữu hạn?", en: "Why give us hope in a life that has an end?" },
  { start: 310.65, duration: 6.15, text: "なぜこの手をすり抜ける 物ばかり与えたか", vi: "Vì cớ gì lại chỉ ban cho những thứ tuột khỏi tầm tay?", en: "Why give us only things that slip right through our hands?" },
  { start: 317.53, duration: 5.52, text: "それでもなおしがみつく 僕らは醜いかい", vi: "Dù vậy chúng tôi vẫn cố chấp bám lấy, liệu chúng tôi có xấu xí lắm không?", en: "Even so, we still cling on; are we so ugly?" },
  { start: 323.05, duration: 4.30, text: "それとも綺麗かい", vi: "Hay là đẹp đẽ?", en: "Or are we beautiful?" },
  { start: 327.35, duration: 4.65, text: "答えてよ", vi: "Hãy trả lời tôi đi!", en: "Answer me!" },

  // Outro
  { start: 362.41, duration: 5.28, text: "愛の歌も 歌われ尽くした", vi: "Những bản tình ca cũng đã được hát hết cả rồi", en: "Love songs have all been sung to the end" },
  { start: 368.77, duration: 6.20, text: "数多の映画で 語られ尽くした", vi: "Bao bộ phim cũng đã kể hết mọi câu chuyện", en: "Innumerable movies have told every story" },
  { start: 376.45, duration: 6.05, text: "そんな荒野に 生まれ落ちた僕、君", vi: "Sinh ra giữa chốn hoang mạc cằn cỗi ấy, là tôi và em", en: "Born into such a wilderness were you and I" },
  { start: 383.50, duration: 4.11, text: "それでも", vi: "Dù là như thế", en: "Even still" },
  { start: 389.69, duration: 7.24, text: "愛にできることはまだあるよ", vi: "Tình yêu vẫn còn có điều có thể làm được đấy", en: "There is still something that love can do" },
  { start: 397.53, duration: 7.20, text: "僕にできることはまだあるよ", vi: "Tôi vẫn còn có điều có thể làm được vì em đấy", en: "There is still something that I can do" }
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
  const videoId = 'EQ94zflNqn4';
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

  const srtPath = path.join(transcriptsDir, `${videoId}_AiNiDekiruKoto_RADWIMPS.srt`);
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

  // 4. Build enriched dual ja_en.json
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

module.exports = { rawSegments, main };

if (require.main === module) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
