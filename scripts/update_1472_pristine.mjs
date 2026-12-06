#!/usr/bin/env node
/**
 * Update Doraemon Episode 1472 (4BrXnbaNPQw) with pristine Qwen3-ASR transcript,
 * Kuromoji morphological tokens, localized VI & EN translations, and R2 + D1 updates.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { enrichSegmentsWithTokens } from '../functions-src/utils/tokenizer.js';
import { scoreVideoTranscript } from '../functions-src/utils/video-grader.js';

const videoId = '4BrXnbaNPQw';
const lang = 'ja';
const category = 'anime_drama';
const title = '大山版ドラえもん　第1472話　ボクを止めるのび太';
const channel = 'ドラちゃん';
const duration = 538;

const localizedVi = [
  "「Nobita ngăn chặn chính mình」 Tuyệt cú mèo, ngầu quá đi!",
  "Qua nhà tớ còn nhiều thứ hay ho hơn nữa, muốn xem không? — Đi chứ, đi liền!",
  "Bên kia là mô hình xe thể thao cơ à...",
  "Nhưng bên này thì...",
  "Có tận 10 ly mì ăn liền! Cuối cùng ước mơ bấy lâu nay đã thành hiện thực rồi!",
  "Dù chỉ một lần, mình cũng muốn được ăn thỏa thích cả 10 ly cùng một lúc! Ưm ngon quá!",
  "Chín rồi nè! Nào...",
  "Mời cả nhà cùng ăn! Ngon tuyệt cú mèo!",
  "Hạnh phúc quá, sướng quá đi thôi~!",
  "Không thể...",
  "Không nuốt nổi nữa...",
  "（Ợ... ngấy quá...）",
  "Gì thế này? Mấy ly mì này là sao...",
  "Cậu sao thế Nobita?",
  "Dù có thích đến mấy thì làm sao mà ăn nổi cả 10 ly một lúc chứ!",
  "Nobita à, bởi vậy tớ mới bảo chọn mua mô hình có phải hơn không...",
  "Aaa, mình lỡ làm chuyện không thể cứu vãn được rồi! — Rốt cuộc có chuyện gì thế?",
  "Thật ra lúc nãy bác đến chơi và cho tớ ít tiền tiêu vặt.",
  "Nên tớ gom chung với tiền tiết kiệm định mua một món cho đã đời...",
  "「Nên mua mô hình xe thể thao hay là...",
  "mua 10 ly mì ăn liền?」, tớ đã phân vân mãi tới tận phút chót.",
  "...Và thế là cậu chọn mua 10 ly mì. Cậu chẳng bao giờ nghĩ đến hậu quả cả!",
  "Thôi, chuyện lỡ rồi thì đành chịu.",
  "Coi như bài học nhớ đời, từ nay về sau...",
  "...Cậu tưởng tớ sẽ nói thế chứ gì? Hì hì, trông tớ ngốc nghếch thế sao? — Ý cậu là sao?",
  "Tớ đã tính toán kỹ hết cả rồi!",
  "Dù có làm hỏng thì vẫn làm lại bao nhiêu lần cũng được. Vì tớ đã có...",
  "Cỗ máy thời gian! — À ra thế, cỗ máy... HẢ, CÁI GÌ CƠ!?",
  "Nào...",
  "Giờ tớ sẽ về quá khứ 1 tiếng trước để bắt mình mua mô hình! — Này, chờ chút đã!",
  "Chờ đã chờ đã! Thay đổi quá khứ là điều cấm kỵ đấy!",
  "Tại sao chứ?",
  "Nếu ai cũng tùy tiện sửa đổi quá khứ vì ý muốn của mình, lịch sử sẽ bị xáo trộn lung tung...",
  "và xảy ra hậu quả vô cùng khủng khiếp đấy!",
  "Cậu cứ làm quá lên thế, Doraemon!",
  "Mười ly mì ăn liền thì liên quan gì đến lịch sử thế giới chứ?",
  "A, chờ tớ với! Tớ đi cùng!",
  "Dòng chảy lịch sử có sức ép quán tính rất lớn, không dễ thay đổi như cậu tưởng đâu!",
  "Đi nàooo!",
  "Cháu cảm ơn bác ạ!",
  "Đúng lúc tuyệt vời quá!",
  "Bác thật chu đáo quá, lần nào đến cũng cho cháu nó. — Dạ không có chi...",
  "Vậy em gửi lời hỏi thăm đến anh trai nhé.",
  "Bác nhớ lại đến chơi nữa nha! — Tạm biệt bác ạ!",
  "Oa, sướng quá đi! — Con không được tiêu xài phung phí đâu đấy!",
  "Dạ vâng! Mua được mô hình hằng mong ước rồi! Hay là mua 10 ly mì ăn liền đây ta? Chọn cái nào giờ...",
  "Phân vân quá... Mô hình thì trông hơi trẻ con nhỉ?",
  "Được rồi, quyết định mua mì ly thôi! — (Nobita tương lai) Trời, nó tính mua mì thật kìa!",
  "Mua mô hình đi! — Oái, ai thế này! — Chính là Nobita của 1 tiếng sau đây. Nghe này...",
  "Dẹp ngay vụ mì ly đi, phải mua mô hình nhớ chưa!",
  "Tại sao chứ! Mua gì là quyền của tớ! Tớ không nghe lời cậu đâu! — Nhưng tớ vừa ăn thử rồi đấy!",
  "Mới ăn đến ly thứ 5 là ngấy đến tận cổ rồi! — Hả, thật thế á?",
  "Nghĩ kỹ lại thì đúng là làm sao mà xơi hết 10 ly được nhỉ...",
  "Hiểu ra rồi chứ?",
  "Ừm!",
  "Nhớ đấy nhé, nhất định phải mua mô hình đấy!",
  "Yên tâm đi, cứ để đó cho tớ! Hẹn gặp lại!",
  "Thấy chưa, có khó gì đâu!",
  "Giá mà êm đẹp được như thế...",
  "Quá khứ đổi thay thì hiện tại cũng sẽ tự động đổi thay thôi!",
  "Một lát nữa thôi, đống mì ly này sẽ biến mất và mô hình sẽ xuất hiện!",
  "...Chẳng có gì thay đổi cả.",
  "Kỳ lạ thật...",
  "Nếu Nobita 1 tiếng trước mua mô hình thì đáng lẽ bây giờ ở đây phải có mô hình rồi chứ...",
  "Đã bảo rồi mà, lịch sử đâu có dễ dàng thay đổi thế được!",
  "Làm gì có chuyện đó! Được rồi...",
  "Tớ sẽ quay lại đó kiểm tra lần nữa!",
  "Thật là hết nói nổi...",
  "Ủa? Không thấy đâu cả... Cậu ấy đi đâu rồi?",
  "Mẹ ơi!",
  "Con đi đâu rồi hả mẹ? — Con nói nhảm gì thế? Chẳng phải con vừa bảo ra ngoài mua đồ sao.",
  "A, đúng rồi!",
  "Hóa ra là ngoan ngoãn đi mua mô hình rồi!",
  "Không có ở đây... Về nhà rồi chăng? — Này Nobita!",
  "A, Suneo!",
  "Cậu... có phải là Nobita lúc nãy không đấy?",
  "Hả, cậu nói gì lạ thế? — Lúc nãy khi cậu đang định vào tiệm mô hình, tự nhiên có một Nobita khác xuất hiện!",
  "R-Rồi sao nữa...?",
  "Hai đứa cãi nhau một hồi rồi cùng kéo ra siêu thị. Xong đùng một cái lại có thêm cậu chạy tới...",
  "Rốt cuộc chuyện quái quỷ gì đang diễn ra vậy hả?",
  "Tớ còn muốn biết hơn cậu đây này!",
  "Đứng lại mau! Sao không mua mô hình hả?",
  "Ồn ào quá, biến đi cho khuất mắt!",
  "Cậu là ai vậy? — Còn ai vào đây nữa, Nobita chứ ai!",
  "À ừ nhỉ... Cơ mà, rốt cuộc cậu là Nobita từ thời điểm nào tới?",
  "Tớ là Nobita của 1 tiếng sau nữa đây! Sao cậu lại xúi nó mua mô hình hả?",
  "Tớ mua về rồi! Và cậu biết chuyện gì xảy ra không? Lắp ráp hỏng bét, nát bấy nát vụn ra một đống thảm họa!",
  "Đó là do cậu lắp ẩu tả thôi! — Với đứa vụng về như chúng mình thì làm sao mà lắp nổi chứ!",
  "Thế thì chỗ mì ly...",
  "Mì ly thì cất vào tủ, lúc nào thèm thì đem ra ăn... — Tiêu cả món tiền lớn vào mì gói thì có ý nghĩa gì chứ!",
  "Những lúc có tiền phải mua thứ bình thường không mua được...",
  "Để rồi cuối cùng thành ra ném tiền qua cửa sổ chứ gì! Cho nên tớ mới phải can ngăn...",
  "Thế nên mua mì ly mới là đúng đắn! — Đồ bướng bỉnh! — Ai bướng bỉnh hơn ai hả!",
  "Đã bảo là mô hình mà!",
  "Mì ly! Mì ly! Mì ly! — Đủ rồi đấy! Rốt cuộc tôi phải làm sao đây trời ơi!",
  "Đã thế thì đành dùng vũ lực vậy!",
  "Nhào vô! Đứa nào tới trước chấp hết!",
  "Thôi đi hai người ơi! Chuyện cỏn con thế mà tự mình đi đánh nhau với chính mình...",
  "Này, dừng tay lại! Bảo dừng mà! Cả hai đứa!",
  "Im đi! Người ta muốn tốt cho cậu mà không biết điều à! Đồ ngốc này!",
  "Này thì! Này thì! Ăn đòn này! Đấm cho chừa!",
  "C-Các cậu là...?",
  "Là các cậu sau khi đã tẩn nhau bầm dập đấy.",
  "Có đánh đến tết cũng chẳng phân thắng bại được đâu, vì cả hai đứa đều là Nobita mà.",
  "Oái, Doraemon! — Ô, Shizuka kìa!",
  "Doraemon... Hôm nay cậu cứ lạ lạ làm sao ấy.",
  "Tớ... Oái, cái gì thế kia!?",
  "A, Doraemon của 1 tiếng trước! Cậu quay lại rồi à?",
  "Tớ lo quá nên phải chạy lại xem sao đây.",
  "A, lại thêm một Doraemon của 1 tiếng sau nữa kìa!",
  "Rối như tơ vò thế này thì tớ chịu chết, chẳng biết làm sao nữa rồi!",
  "Hay là coi như chưa có chuyện gì xảy ra, quay về vạch xuất phát ban đầu được không?",
  "Mớ bòng bong rối rắm đến mức này rồi thì...",
  "Khôi phục lại hoàn toàn nguyên vẹn e là hơi khó đấy...",
  "Cậu cũng đang nghĩ giống tớ đúng không? — Chắc vậy rồi. Thế nhờ cậu lo liệu nhé!",
  "Ừ, cứ để tớ xử lý êm xuôi!",
  "Này, rốt cuộc chuyện là thế nào vậy?",
  "Nobita của 1 tiếng trước sẽ lo chu tất mọi chuyện thôi.",
  "Lo chu tất là tính làm thế nào cơ chứ?",
  "Thôi nào, về nhà là hiểu ngay ấy mà!",
  "HẢẢẢ!?",
  "Cái quái gì thế này!?",
  "Để chiều theo nguyện vọng của cả hai Nobita thì chỉ còn mỗi cách này thôi...",
  "MÔ HÌNH LẮP RÁP LY MÌ ĂN LIỀN Á?! KHÔNG CHỊU ĐÂU HU HU HU!!",
  "Từ nay về sau đừng bao giờ tơ tưởng đến chuyện sửa đổi quá khứ nữa nhé!"
];

const localizedEn = [
  "\"Stopping Myself\" Wow, that's awesome! So cool!",
  "If you come to my house, there's even more! Wanna see? — Absolutely, let's go!",
  "Over there is a sports car plastic model, huh...",
  "But on this side...",
  "A whole 10 cups of instant noodles! My long-cherished dream has finally come true!",
  "Just once, I wanted to eat all 10 cups at the same time! Mmm!",
  "It's ready! Now then...",
  "Thanks for the food! It's so delicious!",
  "Pure bliss, absolute happiness~!",
  "I can't...",
  "No more...",
  "(Urp... so full...)",
  "What? What's with all these noodle cups...?",
  "What happened, Nobita?",
  "No matter how much you love them, there's no way you can eat ten at once!",
  "Nobita, that's why you should have gone with the model kit instead...",
  "Ahhh, I did something irreversible! — What on earth happened?",
  "Actually, my uncle came by earlier and gave me some pocket money.",
  "So I combined it with my savings and decided to splurge it all at once...",
  "\"Should I get the sports car model kit...",
  "or ten cups of instant noodles?\" I couldn't decide until the very end.",
  "...And so you picked ten cups of noodles. You never think about what comes after!",
  "Well, what's done is done.",
  "Take this as a lesson, and from now on...",
  "...You thought I'd say that, huh? Hehe, do I look that foolish to you? — What do you mean?",
  "I've thought it all through!",
  "Even if I mess up, I can redo it as many times as I want. After all, I have...",
  "The Time Machine! — I see, the time... WAIT, WHAT?!",
  "Now then...",
  "I'm going to make the me of one hour ago buy the model kit! — H-Hold on a second!",
  "Wait, wait, wait! Changing the past is strictly forbidden!",
  "Why is that?",
  "If everyone changed the past just for their own convenience, history would get completely tangled up...",
  "and lead to terrible consequences!",
  "You're exaggerating, Doraemon!",
  "What do ten cups of ramen have to do with world history anyway?",
  "Ah, wait! I'm coming too!",
  "Besides, history has its own momentum; you can't just change it as easily as you think!",
  "Here we gooo!",
  "Thank you, Uncle!",
  "Just the right timing!",
  "Thank you so much, as always. — Not at all, don't mention it...",
  "Well then, please give my regards to my brother.",
  "Please visit again! — Goodbye!",
  "Yay, hurray! — Don't you go wasting that money foolishly!",
  "Okay! I can buy the model kit I wanted! Or eat ten cups of instant noodles! Which one should I choose...",
  "What should I do... Isn't a model kit a bit childish?",
  "Alright, instant noodles it is! — (Future Nobita) Look at what he's saying!",
  "Buy the model kit! — Whoa, another kid! — Yes, I'm the Nobita from one hour later! Listen...",
  "Forget about the instant noodles, buy the model kit!",
  "Why should I! That's my business! I'm not taking orders from myself! — But I actually ate them already!",
  "By the fifth cup, I was completely sick of them! — Huh, really?",
  "Now that you mention it, there's no way anyone could finish ten cups...",
  "Do you understand now?",
  "Yeah!",
  "Got it? Make sure you definitely buy the model kit!",
  "You bet, leave it to me! See ya!",
  "See, wasn't that easy!",
  "I hope so...",
  "If the past changes, the present should change too!",
  "Any moment now, these noodle cups will vanish and the model kit will appear!",
  "...Nothing's changing.",
  "That's strange...",
  "If the me of one hour ago bought the model, it should be right here right now...",
  "That's why I told you, history isn't changed so easily!",
  "No way! Alright...",
  "I'm going back to check once more!",
  "He never learns...",
  "Huh? He's not here... Where did he go?",
  "Mom!",
  "Where did I go? — What are you talking about? Didn't you just leave saying you're going shopping?",
  "Ah, right!",
  "So he really did go to buy the model kit!",
  "Not here... Did he head back already? — Hey Nobita!",
  "Ah, Suneo!",
  "Are you the same Nobita from earlier?",
  "Huh, what does that mean? — Earlier, when you were about to enter the hobby shop, another Nobita showed up!",
  "A-And then...?",
  "The two argued for a bit and ended up heading towards the supermarket. Then suddenly here you come again...",
  "Just what in the world is going on?",
  "I'd like to know that myself!",
  "Hey, wait! What happened to the model kit?",
  "Shut up, go away!",
  "Who are you? — Who else could I be, I'm Nobita!",
  "Oh right... But wait, which Nobita are you supposed to be?",
  "I'm the Nobita from an hour after you! Why are you trying to make him buy a model kit?",
  "I bought it! And do you know what happened? A total, crumpled, broken disaster!",
  "That's just because you rushed it! — It's completely impossible for someone as clumsy as us!",
  "In that case...",
  "With cup noodles, you can store them and eat whenever you crave... — There's no point wasting a big lump sum on noodles!",
  "Times like this are when you buy something you usually can't afford...",
  "And that's how you end up throwing money away! That's why I'm preventing it...",
  "That's why cup noodles are better! — Stubborn fool! — Look who's talking!",
  "I said model kit, so it's model kit!",
  "Cup noodles! Cup noodles! Cup noodles! — Cut it out! What am I supposed to do?!",
  "If it's come to this, there's no choice!",
  "Come at me, whichever of you wants to go first!",
  "Stop it, both of you! Fighting with your own self over something like this...",
  "Hey, stop it! I said stop, both of you!",
  "Shut up! I'm trying to help you, you idiot!",
  "Take that! And that! Take this! Take that!",
  "W-Who are you guys...?",
  "We're you guys after the fight.",
  "No matter how long you fight, nobody will win, because you're both the exact same Nobita.",
  "Gah, Doraemon! — Oh, Shizuka!",
  "Doraemon... Something is really weird today.",
  "I... Whoa, what is that!?",
  "Ah, Doraemon from one hour ago! Did you come back?",
  "I got worried after all, so I came back to check.",
  "Ah, it's the Doraemon from an hour later!",
  "With everything so tangled up, I have no idea what to do anymore!",
  "Can't we just pretend nothing ever happened and start all over from scratch?",
  "Now that things are this tangled up...",
  "Restoring it completely to normal is going to be tough...",
  "Are you thinking what I'm thinking? — Seems so. Well, I leave it to you!",
  "Yeah, I'll take care of it!",
  "Hey, what on earth is going on?",
  "The me of one hour ago should have it all sorted out.",
  "Sorted out how, what does he plan to do?",
  "Come on now, you'll see once we get home!",
  "WHAT?!",
  "What on earth is this?!",
  "To satisfy the wishes of both Nobitas, this was the only option...",
  "A PLASTIC MODEL OF INSTANT CUP NOODLES?! NO WAY IN HELL, WAAAH!!",
  "Don't you ever think about trying to alter the past again."
];

async function main() {
  console.log(`[${videoId}] Starting complete overhaul for Episode 1472...`);

  const cues = JSON.parse(fs.readFileSync('/tmp/cues_1472_polished.json', 'utf8'));
  console.log(`[${videoId}] Loaded ${cues.length} polished cues`);

  if (cues.length !== localizedVi.length || cues.length !== localizedEn.length) {
    throw new Error(`Length mismatch: cues=${cues.length}, vi=${localizedVi.length}, en=${localizedEn.length}`);
  }

  // 1. Morphological Tokenization with Kuromoji
  console.log(`[${videoId}] Tokenizing segments with Kuromoji...`);
  const enrichedSegments = await enrichSegmentsWithTokens(cues, lang, { kuromojiTimeoutMs: 60000 });
  console.log(`[${videoId}] Successfully enriched ${enrichedSegments.length} segments with tokens!`);

  const now = Date.now();
  const primaryPayload = {
    source: 'human_aligned',
    language: lang,
    timestamp: now,
    segments: enrichedSegments
  };

  const viPayload = {
    source: 'localized_llm',
    sourceLanguage: lang,
    targetLanguage: 'vi',
    timestamp: now,
    segments: enrichedSegments.map((s, idx) => ({
      start: s.start,
      duration: s.duration,
      text: s.text,
      translation: localizedVi[idx]
    }))
  };

  const enPayload = {
    source: 'localized_llm',
    sourceLanguage: lang,
    targetLanguage: 'en',
    timestamp: now,
    segments: enrichedSegments.map((s, idx) => ({
      start: s.start,
      duration: s.duration,
      text: s.text,
      translation: localizedEn[idx]
    }))
  };

  // 2. Save locally
  const cacheDir = path.resolve('server/transcripts_cache');
  fs.mkdirSync(cacheDir, { recursive: true });

  const primaryCache = path.join(cacheDir, `${videoId}_${lang}.json`);
  const viCache = path.join(cacheDir, `${videoId}_${lang}_vi.json`);
  const enCache = path.join(cacheDir, `${videoId}_${lang}_en.json`);

  fs.writeFileSync(primaryCache, JSON.stringify(primaryPayload, null, 2), 'utf8');
  fs.writeFileSync(viCache, JSON.stringify(viPayload, null, 2), 'utf8');
  fs.writeFileSync(enCache, JSON.stringify(enPayload, null, 2), 'utf8');
  console.log(`[${videoId}] Saved cache files to ${cacheDir}`);

  // 3. Upload to Cloudflare R2
  console.log(`[${videoId}] Uploading to Cloudflare R2...`);
  execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/ja.json --file="${primaryCache}" --remote`, { stdio: 'inherit' });
  execSync(`npx wrangler r2 object put linguatube-transcripts/transcripts/${videoId}/ja.ai.json --file="${primaryCache}" --remote`, { stdio: 'inherit' });
  execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/ja-vi.json --file="${viCache}" --remote`, { stdio: 'inherit' });
  execSync(`npx wrangler r2 object put linguatube-transcripts/translations/${videoId}/ja-en.json --file="${enCache}" --remote`, { stdio: 'inherit' });
  console.log(`[${videoId}] All 4 files uploaded to R2!`);

  // 4. Grade level score
  console.log(`[${videoId}] Scoring video transcript for ${lang}...`);
  const grade = scoreVideoTranscript(enrichedSegments, lang);
  console.log(`[${videoId}] Grade result:`, JSON.stringify(grade));

  const levelsJson = JSON.stringify({
    [lang]: {
      level: grade.level,
      tier: grade.tier,
      score: grade.score,
      confidence: 0.88,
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

  // 5. Update Cloudflare D1
  console.log(`[${videoId}] Updating Cloudflare D1 video_languages...`);
  const escapedTitle = title.replace(/'/g, "''");
  const escapedChannel = channel.replace(/'/g, "''");
  const updateSql = `
    INSERT INTO video_languages 
    (video_id, title, channel, duration_seconds, available_languages, sub_languages, primary_language, category, levels, created_at, updated_at)
    VALUES (
        '${videoId}',
        '${escapedTitle}',
        '${escapedChannel}',
        ${duration || 0},
        '["ja"]',
        '["ja","vi","en"]',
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
        available_languages = '["ja"]',
        sub_languages = '["ja","vi","en"]',
        primary_language = excluded.primary_language,
        category = excluded.category,
        levels = excluded.levels,
        updated_at = strftime('%s', 'now');
  `;
  const tmpSqlFile = path.join(cacheDir, `update_${videoId}.sql`);
  fs.writeFileSync(tmpSqlFile, updateSql.trim(), 'utf8');
  execSync(`npx wrangler d1 execute linguatube-vocab --remote -y --file="${tmpSqlFile}"`, { stdio: 'inherit' });
  console.log(`[${videoId}] D1 updated successfully with sub_languages = ["ja","vi","en"]! Done.`);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
