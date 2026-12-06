const fs = require('fs');
const path = require('path');
const { enrichSegmentsWithTokens } = require('../functions-src/utils/tokenizer.js');

const rawSegments = [
  { start: 1.101, duration: 2.536, text: "My heart's a stereo", vi: "Trái tim tôi như một dàn âm thanh nổi", zh: "我的心像立體聲" },
  { start: 4.171, duration: 2.703, text: "It beats for you, so listen close", vi: "Nó đập vì bạn, hãy lắng nghe thật kỹ", zh: "為你跳動 請靠近我傾聽" },
  { start: 7.007, duration: 2.536, text: "Hear my thoughts in every note", vi: "Lắng nghe tâm tư tôi trong từng nốt nhạc", zh: "你將在每一個音符 聽到我的心聲" },
  { start: 12.279, duration: 2.536, text: "Make me your radio", vi: "Hãy biến tôi thành chiếc radio của bạn", zh: "讓我成為你的收音機" },
  { start: 14.815, duration: 2.736, text: "Turn me up when you feel low", vi: "Hãy bật to tôi lên khi bạn cảm thấy buồn phiền", zh: "當你情緒低落時 打開我聽聽" },
  { start: 17.551, duration: 2.636, text: "This melody was meant for you", vi: "Giai điệu này là dành riêng cho bạn", zh: "所有旋律只為你而唱" },
  { start: 20.187, duration: 2.769, text: "Just sing along to my stereo", vi: "Chỉ cần hát theo điệu nhạc của tôi", zh: "只要跟著我的節奏一起唱" },
  { start: 23.857, duration: 2.669, text: "If I was just another dusty record on the shelf", vi: "Nếu tôi chỉ là một chiếc đĩa bám đầy bụi trên kệ", zh: "如果我是架上另一張沾滿灰塵的CD" },
  { start: 26.527, duration: 2.603, text: "Would you blow me off and play me like everybody else?", vi: "Bạn có thổi sạch bụi và bật tôi lên như bao người khác?", zh: "你能否吹掉灰塵 將它像其他唱片一樣播放" },
  { start: 29.129, duration: 2.703, text: "If I asked you to scratch my back, could you manage that?", vi: "Nếu tôi nhờ bạn gãi lưng, bạn có làm được không?", zh: "如果我要求你播放 你能耐心聽聽嗎？" },
  { start: 31.832, duration: 2.536, text: "Like it read: [scratch] 'Check it, Travie, I can handle that'", vi: "Như dòng chữ: [scratch] 'Nghe này, Travie, tôi lo được'", zh: "檢查一下 Travie 讓它流暢播放 我可以搞定" },
  { start: 34.368, duration: 2.769, text: "Furthermore, I apologize for any skipping tracks", vi: "Hơn nữa, tôi xin lỗi nếu có đoạn nhạc bị vấp", zh: "此外我很抱歉 因為它有點卡" },
  { start: 37.137, duration: 2.736, text: "It's just the last girl that played me left a couple cracks", vi: "Chỉ là cô gái trước làm tôi trầy xước vài chỗ", zh: "你是最終播放這張裂痕唱片的女孩" },
  { start: 39.873, duration: 2.636, text: "I used to, used to, used to, used to, now I'm over that", vi: "Tôi đã từng như thế, nhưng giờ tôi đã vượt qua rồi", zh: "我經常 經常 經常 經常 現在我跳過那些話" },
  { start: 42.509, duration: 2.736, text: "'Cause holding grudges over love is ancient artifacts", vi: "Bởi vì ôm mối hận thù trong tình yêu đã là chuyện xưa cũ", zh: "因為對愛的怨恨 已經成為古老的傳言" },
  { start: 45.245, duration: 2.603, text: "If I could only find a note to make you understand", vi: "Giá như tôi có thể tìm được nốt nhạc để bạn thấu hiểu", zh: "如果能找到一段歌詞 讓你理解我" },
  { start: 47.848, duration: 2.669, text: "I'd sing it softly in your ear and grab you by the hand", vi: "Tôi sẽ khẽ hát bên tai bạn và nắm lấy tay bạn", zh: "我會緊緊握住你的手 在你耳邊輕聲吟唱" },
  { start: 50.517, duration: 2.636, text: "Just keep it stuck inside your head, like your favorite tune", vi: "Hãy cứ để nó đọng lại trong tâm trí bạn như giai điệu yêu thích", zh: "就像最愛的旋律 讓我的歌聲在你的腦海迴盪" },
  { start: 53.153, duration: 2.836, text: "And know my heart's a stereo that only plays for you", vi: "Và hãy biết rằng trái tim tôi là dàn âm thanh chỉ hát vì bạn", zh: "我的心就像立體聲 永遠只為你播放" },
  { start: 57.624, duration: 2.469, text: "My heart's a stereo", vi: "Trái tim tôi như một dàn âm thanh nổi", zh: "我的心像立體聲" },
  { start: 60.093, duration: 2.803, text: "It beats for you, so listen close", vi: "Nó đập vì bạn, hãy lắng nghe thật kỹ", zh: "為你跳動 請靠近我傾聽" },
  { start: 62.896, duration: 2.703, text: "Hear my thoughts in every note", vi: "Lắng nghe tâm tư tôi trong từng nốt nhạc", zh: "你將在每一個音符 聽到我的心聲" },
  { start: 68.168, duration: 2.636, text: "Make me your radio", vi: "Hãy biến tôi thành chiếc radio của bạn", zh: "讓我成為你的收音機" },
  { start: 70.804, duration: 2.703, text: "Turn me up when you feel low", vi: "Hãy bật to tôi lên khi bạn cảm thấy buồn phiền", zh: "當你情緒低落時 打開我聽聽" },
  { start: 73.507, duration: 2.636, text: "This melody was meant for you", vi: "Giai điệu này là dành riêng cho bạn", zh: "所有旋律只為你而唱" },
  { start: 76.143, duration: 2.169, text: "Just sing along to my stereo", vi: "Chỉ cần hát theo điệu nhạc của tôi", zh: "只要跟著我的節奏一起唱" },
  { start: 78.312, duration: 5.906, text: "Oh oh oh oh, to my stereo", vi: "Oh oh oh oh, theo điệu nhạc của tôi", zh: "哦 哦 跟著我的節奏" },
  { start: 84.218, duration: 5.138, text: "Oh oh oh oh, so sing along to my stereo", vi: "Oh oh oh oh, hãy cùng hát theo điệu nhạc của tôi", zh: "哦 哦 請跟著我的節奏一起唱" },
  { start: 89.356, duration: 0.901, text: "Let's go!", vi: "Lên nào!", zh: "走吧！" },
  { start: 90.257, duration: 2.936, text: "If I was an old-school, fifty-pound boombox", vi: "Nếu tôi là chiếc đài cassette kiểu cũ nặng 50 pound", zh: "如果我是懷舊派 是個50磅的立體聲揚聲器" },
  { start: 93.193, duration: 2.736, text: "Would you hold me on your shoulder, wherever you walk?", vi: "Bạn có vác tôi trên vai bất cứ nơi nào bạn đi?", zh: "你能否將我扛在你的肩膀 無論你走到哪" },
  { start: 95.929, duration: 2.569, text: "Would you turn my volume up in front of the cops", vi: "Bạn có dám bật to âm lượng ngay trước mặt cảnh sát", zh: "你能否在警察面前將我的音量調大" },
  { start: 98.498, duration: 2.769, text: "And crank it higher every time they told you to stop?", vi: "Và vặn to hơn nữa mỗi khi họ bảo bạn dừng lại?", zh: "就算他們命令你關掉 你卻反而調得更大聲" },
  { start: 101.268, duration: 2.669, text: "And all I ask is that you don't get mad at me", vi: "Và tất cả những gì tôi xin là bạn đừng nổi giận với tôi", zh: "我只希望你別因而瘋狂" },
  { start: 103.937, duration: 2.636, text: "When you have to purchase mad D batteries", vi: "Khi bạn phải mua cả đống pin đại cỡ D", zh: "當你得去瘋狂購買D電池" },
  { start: 106.573, duration: 2.603, text: "Appreciate every mixtape your friends make", vi: "Hãy trân trọng từng cuốn băng mixtape mà bạn bè làm cho bạn", zh: "感謝你朋友做的每一張混音帶" },
  { start: 109.176, duration: 2.736, text: "You never know, we come and go like we're on the interstate", vi: "Bạn không bao giờ biết được, chúng ta đến rồi đi như trên đường cao tốc", zh: "你無法想像 我們像在洲際公路穿行的車輛" },
  { start: 111.912, duration: 2.636, text: "I think I finally found a note to make you understand", vi: "Tôi nghĩ cuối cùng tôi đã tìm được nốt nhạc để bạn thấu hiểu", zh: "我想我最終找到了 合適的歌詞讓你明白" },
  { start: 114.548, duration: 2.703, text: "If you can hear it, sing along and take me by the hand", vi: "Nếu bạn nghe thấy, hãy hát theo và nắm lấy tay tôi", zh: "如果你能聽見 請握著我的手跟我唱" },
  { start: 117.251, duration: 2.603, text: "Just keep it stuck inside your head, like your favorite tune", vi: "Hãy cứ để nó đọng lại trong tâm trí bạn như giai điệu yêu thích", zh: "就像最愛的旋律 讓我的歌聲在你的腦海迴盪" },
  { start: 119.853, duration: 2.369, text: "And know my heart's a stereo that only plays for you", vi: "Và hãy biết rằng trái tim tôi là dàn âm thanh chỉ hát vì bạn", zh: "我的心就像立體聲 永遠只為你播放" },
  { start: 124.291, duration: 2.536, text: "My heart's a stereo", vi: "Trái tim tôi như một dàn âm thanh nổi", zh: "我的心像立體聲" },
  { start: 126.827, duration: 2.769, text: "It beats for you, so listen close", vi: "Nó đập vì bạn, hãy lắng nghe thật kỹ", zh: "為你跳動 請靠近我傾聽" },
  { start: 129.596, duration: 2.736, text: "Hear my thoughts in every note", vi: "Lắng nghe tâm tư tôi trong từng nốt nhạc", zh: "你將在每一個音符 聽到我的心聲" },
  { start: 134.935, duration: 2.536, text: "Make me your radio", vi: "Hãy biến tôi thành chiếc radio của bạn", zh: "讓我成為你的收音機" },
  { start: 137.471, duration: 2.636, text: "Turn me up when you feel low", vi: "Hãy bật to tôi lên khi bạn cảm thấy buồn phiền", zh: "當你情緒低落時 打開我聽聽" },
  { start: 140.107, duration: 2.703, text: "This melody was meant for you", vi: "Giai điệu này là dành riêng cho bạn", zh: "所有旋律只為你而唱" },
  { start: 142.809, duration: 2.169, text: "Just sing along to my stereo", vi: "Chỉ cần hát theo điệu nhạc của tôi", zh: "只要跟著我的節奏一起唱" },
  { start: 144.978, duration: 5.339, text: "Oh oh oh oh, to my stereo", vi: "Oh oh oh oh, theo điệu nhạc của tôi", zh: "哦 哦 跟著我的節奏" },
  { start: 150.317, duration: 5.706, text: "Oh oh oh oh, so sing along to my stereo", vi: "Oh oh oh oh, hãy cùng hát theo điệu nhạc của tôi", zh: "哦 哦 請跟著我的節奏一起唱" },
  { start: 156.023, duration: 4.471, text: "I only pray you'll never leave me behind", vi: "Tôi chỉ cầu nguyện rằng bạn sẽ không bao giờ bỏ tôi lại phía sau", zh: "我只能祈禱 你永遠不要離開我" },
  { start: 161.328, duration: 4.705, text: "Because good music can be so hard to find", vi: "Bởi vì âm nhạc tuyệt vời có thể rất khó tìm", zh: "因為好音樂難以尋求" },
  { start: 166.633, duration: 5.272, text: "I'll take your hand and hold it closer to mine", vi: "Tôi sẽ nắm lấy tay bạn và giữ nó thật gần bên tôi", zh: "我會握緊你的手 拉你靠近我" },
  { start: 172.172, duration: 4.905, text: "Thought love was dead, but now you're changing my mind", vi: "Từng nghĩ tình yêu đã chết, nhưng giờ bạn đã thay đổi tâm trí tôi", zh: "總以為不存在的真愛 但你現在改變了我的想法" },
  { start: 180.314, duration: 2.569, text: "It beats for you, so listen close", vi: "Nó đập vì bạn, hãy lắng nghe thật kỹ", zh: "為你跳動 請靠近我傾聽" },
  { start: 182.883, duration: 4.137, text: "Hear my thoughts in every note", vi: "Lắng nghe tâm tư tôi trong từng nốt nhạc", zh: "你將在每一個音符 聽到我的心聲" },
  { start: 188.288, duration: 2.569, text: "Make me your radio", vi: "Hãy biến tôi thành chiếc radio của bạn", zh: "讓我成為你的收音機" },
  { start: 190.858, duration: 2.669, text: "Turn me up when you feel low", vi: "Hãy bật to tôi lên khi bạn cảm thấy buồn phiền", zh: "當你情緒低落時 打開我聽聽" },
  { start: 193.527, duration: 2.636, text: "This melody was meant for you", vi: "Giai điệu này là dành riêng cho bạn", zh: "所有旋律只為你而唱" },
  { start: 196.163, duration: 2.169, text: "Just sing along to my stereo", vi: "Chỉ cần hát theo điệu nhạc của tôi", zh: "只要跟著我的節奏一起唱" },
  { start: 198.332, duration: 5.806, text: "Oh oh oh oh, to my stereo", vi: "Oh oh oh oh, theo điệu nhạc của tôi", zh: "哦 哦 跟著我的節奏" },
  { start: 204.271, duration: 5.606, text: "Oh oh oh oh, so sing along to my stereo", vi: "Oh oh oh oh, hãy cùng hát theo điệu nhạc của tôi", zh: "哦 哦 只要跟著我的節奏一起唱" }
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
  const videoId = 'xkAhY1W384E';
  const transcriptsDir = path.join(__dirname, '../server/transcripts_cache');
  
  // 1. Build .srt
  let srtContent = '';
  rawSegments.forEach((seg, idx) => {
    const startStr = formatSrtTime(seg.start);
    const endStr = formatSrtTime(seg.start + seg.duration);
    srtContent += `${idx + 1}\n${startStr} --> ${endStr}\n${seg.text}\n\n`;
  });
  
  const srtPath = path.join(transcriptsDir, `${videoId}_StereoHearts_Gura.srt`);
  fs.writeFileSync(srtPath, srtContent.trim() + '\n', 'utf-8');
  console.log(`Saved SRT to ${srtPath}`);

  // 2. Build enriched en.json
  const segmentsForEn = rawSegments.map(s => ({
    start: Number(s.start.toFixed(3)),
    duration: Number(s.duration.toFixed(3)),
    text: s.text
  }));
  const enrichedEnSegments = await enrichSegmentsWithTokens(segmentsForEn, 'en');

  const enJson = {
    videoId,
    language: 'en',
    source: 'human_aligned',
    timestamp: Date.now(),
    segments: enrichedEnSegments
  };

  const enJsonPath = path.join(transcriptsDir, `${videoId}_en.json`);
  fs.writeFileSync(enJsonPath, JSON.stringify(enJson, null, 2), 'utf-8');
  console.log(`Saved EN JSON to ${enJsonPath}`);

  // 3. Build enriched dual en_vi.json
  const enrichedViSegments = enrichedEnSegments.map((s, idx) => ({
    text: s.text,
    start: s.start,
    duration: s.duration,
    translation: rawSegments[idx].vi,
    tokens: s.tokens
  }));

  const dualJson = {
    videoId,
    sourceLang: 'en',
    targetLang: 'vi',
    source: 'human_aligned',
    timestamp: Date.now(),
    quality: 100,
    segments: enrichedViSegments
  };

  const dualJsonPath = path.join(transcriptsDir, `${videoId}_en_vi_dual.json`);
  fs.writeFileSync(dualJsonPath, JSON.stringify(dualJson, null, 2), 'utf-8');
  console.log(`Saved Dual JSON (VI) to ${dualJsonPath}`);

  // 4. Build enriched dual en_zh.json
  const enrichedZhSegments = enrichedEnSegments.map((s, idx) => ({
    text: s.text,
    start: s.start,
    duration: s.duration,
    translation: rawSegments[idx].zh,
    tokens: s.tokens
  }));

  const dualZhJson = {
    videoId,
    sourceLang: 'en',
    targetLang: 'zh',
    source: 'human_aligned',
    timestamp: Date.now(),
    quality: 100,
    segments: enrichedZhSegments
  };

  const dualZhJsonPath = path.join(transcriptsDir, `${videoId}_en_zh_dual.json`);
  fs.writeFileSync(dualZhJsonPath, JSON.stringify(dualZhJson, null, 2), 'utf-8');
  console.log(`Saved Dual JSON (ZH) to ${dualZhJsonPath}`);
}

module.exports = { rawSegments, main };

if (require.main === module) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
