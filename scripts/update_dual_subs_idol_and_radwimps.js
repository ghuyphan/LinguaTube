const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// ==========================================
// 1. YOASOBI - IDOL (ZRtdQ81jPUQ) - 76 Cues
// ==========================================
const idolViTranslations = [
  /* 1 */ "Nụ cười vô địch khuấy đảo cả truyền thông",
  /* 2 */ "Ai cũng khao khát vén màn bí mật huyền bí ấy",
  /* 3 */ "Ngay cả nét vụng về cũng thuộc về sức hút của em",
  /* 4 */ "Một em vừa hoàn mỹ lại vừa dối trá",
  /* 5 */ "Nàng thần tượng thiên tài vô song",
  /* 6 */ "(Em là vị cứu tinh, là ân sủng diệu kỳ cứu rỗi đời tôi)",
  /* 7 */ "Hôm nay em ăn gì thế?",
  /* 8 */ "Cuốn sách em yêu thích là gì?",
  /* 9 */ "Nếu đi chơi thì em hay đi đâu?",
  /* 10 */ "Em chẳng ăn gì cả đâu~",
  /* 11 */ "Chuyện đó là bí mật nhé!",
  /* 12 */ "Dù có bị gặng hỏi bất cứ điều gì",
  /* 13 */ "Em đều khéo léo lảng tránh",
  /* 14 */ "Thật nhẹ nhàng điềm tĩnh",
  /* 15 */ "Nhưng vẫn rạng rỡ tỏa sáng muôn nơi",
  /* 16 */ "Bí mật nửa hé lộ nửa giấu kín mang vị ngọt ngào của mật",
  /* 17 */ "Cái này cũng không, không, không hề có",
  /* 18 */ "Cái kia cũng không, không, không có đâu",
  /* 19 */ "Mẫu người em thích là ai?",
  /* 20 */ "Đã có ai chưa?",
  /* 21 */ "Mau trả lời đi nào!",
  /* 22 */ "Thật ra chuyện thích một người là thế nào, em cũng chưa từng hiểu nữa...",
  /* 23 */ "Chẳng ai hay đó là lời dối gian hay lòng chân thật",
  /* 24 */ "Lại thêm một người nữa say đắm gục ngã vì câu nói ấy",
  /* 25 */ "Lại khiến người ta yêu em nhiều hơn",
  /* 26 */ "Ánh mắt của muôn người đều bị em cướp lấy",
  /* 27 */ "Em là thần tượng hoàn hảo và tuyệt đỉnh nhất",
  /* 28 */ "Muôn đời sau cũng chẳng thể xuất hiện người thứ hai",
  /* 29 */ "Hóa thân chuyển kiếp của ngôi sao sáng nhất",
  /* 30 */ "A, chỉ với nụ cười ấy cùng câu 'Tôi yêu các bạn!'",
  /* 31 */ "Em hớp hồn và quyến rũ tất cả mọi người",
  /* 32 */ "Dẫu cho đôi mắt ấy, dẫu những lời ngọt ngào kia...",
  /* 33 */ "...có là dối trá, thì đó vẫn là một tình yêu trọn vẹn hoàn mỹ",
  /* 34 */ "Vâng vâng, cô ấy lúc nào cũng là ngoại lệ đặc biệt rồi",
  /* 35 */ "Chúng tôi ngay từ đầu chỉ là phần phụ làm nền",
  /* 36 */ "Chỉ là vai phụ nhóm B làm nền cho ngôi sao tỏa sáng",
  /* 37 */ "Làm sao mọi hào quang đều nhờ một mình cô ấy chứ?!",
  /* 38 */ "Thật nực cười làm sao!",
  /* 39 */ "Bảo không ghen ghét đố kỵ thì đúng là dối lòng",
  /* 40 */ "Đây chẳng phải chuyện đùa cợt đâu",
  /* 41 */ "Chính vì thế nên càng không thể tha thứ",
  /* 42 */ "Nếu không hoàn hảo thì tuyệt đối không thể thứ tha!",
  /* 43 */ "Tôi cũng không tha thứ nổi cho sự yếu kém của chính mình",
  /* 44 */ "Ngoài người mạnh mẽ hơn bất kỳ ai như cậu, tôi chẳng thừa nhận ai khác!",
  /* 45 */ "Muôn vạn người đều tôn thờ và đặt trọn niềm tin",
  /* 46 */ "Đích thực là thần tượng bất khả chiến bại mạnh mẽ nhất",
  /* 47 */ "Chẳng thể tìm thấy dẫu chỉ một điểm yếu nhỏ nhoi",
  /* 48 */ "Nơi đôi mắt ấy ngự trị vì sao mai sáng rực",
  /* 49 */ "Tuyệt đối không được để lộ sự yếu mềm nào ra ngoài",
  /* 50 */ "Những góc khuất chẳng ai muốn thấy, hãy giấu thật kỹ phía sau",
  /* 51 */ "Nếu không phải là độc nhất vô nhị thì thà đừng làm",
  /* 52 */ "Đó mới chính là bản ngã tình yêu đích thực",
  /* 53 */ "Làm bùng nổ giới truyền thông bằng nụ cười rạng rỡ sở trường",
  /* 54 */ "Chỉ riêng bí mật này, em sẽ giấu kín cho đến phút cuối cùng",
  /* 55 */ "Sự nghiệp dựng xây từ lời dối trá 'Tôi yêu các bạn!'",
  /* 56 */ "Bởi đây chính là cách bày tỏ tình yêu của riêng em",
  /* 57 */ "Từng giọt mồ hôi tuôn rơi cũng hóa thành viên ngọc Aqua thuần khiết",
  /* 58 */ "Sau hàng mi này giấu kín vì sao lấp lánh tựa ngọc Ruby đỏ thắm",
  /* 59 */ "Hát ca và nhảy múa, em tựa như thánh mẫu Maria",
  /* 60 */ "Đúng vậy, lời dối trá ngọt ngào chính là hình hài tình yêu tuyệt đỉnh nhất!",
  /* 61 */ "Chưa từng một lần được ai thật lòng yêu thương",
  /* 62 */ "Và em cũng chưa từng biết yêu một ai bao giờ",
  /* 63 */ "Rằng những lời dối trá của em một ngày nào đó sẽ hóa thành sự thật",
  /* 64 */ "(Em vẫn hằng tin vào điều ấy...)",
  /* 65 */ "Nhất định một ngày nào đó em sẽ nắm trọn mọi thứ trong tay",
  /* 66 */ "Bởi em vốn là một nàng thần tượng đầy tham vọng mà!",
  /* 67 */ "Muốn dùng trọn vẹn trái tim chân thật nhất của chính mình",
  /* 68 */ "Để có thể yêu thương tất cả mọi người một cách đàng hoàng",
  /* 69 */ "Thế nên ngày hôm nay em lại tiếp tục nói dối",
  /* 70 */ "Nguyện cầu cho ngày mà những lời này sẽ trở thành sự thật không xa",
  /* 71 */ "Dẫu vậy bấy lâu nay...",
  /* 72 */ "Chỉ riêng với hai con, mẹ chưa từng cất nên lời...",
  /* 73 */ "A, cuối cùng mẹ cũng có thể nói ra rồi:",
  /* 74 */ "Lời này tuyệt đối không phải là dối trá đâu...",
  /* 75 */ "Mẹ yêu các con!",
  /* 76 */ "(Các con chính là vị cứu tinh, là ân sủng diệu kỳ cứu rỗi cuộc đời mẹ)"
];

const idolEnTranslations = [
  /* 1 */ "Couldn't beat her smile, it stirred up all the media",
  /* 2 */ "Secret side, I wanna know it, so mysterious",
  /* 3 */ "Even that elusive side, part of her controlled area",
  /* 4 */ "Complete and perfect, all you say is a bunch of lies",
  /* 5 */ "Dear miss genius idol, unmatched",
  /* 6 */ "(You're my savior, you're my saving grace)",
  /* 7 */ "What did you eat today?",
  /* 8 */ "What book do you love?",
  /* 9 */ "Whenever you go out for fun, tell me, where do you go?",
  /* 10 */ "Haven't eaten anything",
  /* 11 */ "It's a secret, unknown",
  /* 12 */ "Any questions you're facing...",
  /* 13 */ "...always acting so vaguely",
  /* 14 */ "So unconcerned...",
  /* 15 */ "...although you brightly glow",
  /* 16 */ "Any seemingly unveiled secrets are as sweet as honey",
  /* 17 */ "Confusing, why, why, why?",
  /* 18 */ "Essential lie, lie, lie",
  /* 19 */ "So what is your type of guy?",
  /* 20 */ "Any partner?",
  /* 21 */ "So now, answer this",
  /* 22 */ "\"I don't have any idea how I could love anyone\"",
  /* 23 */ "Cannot find out if it's true, or it's a lie",
  /* 24 */ "Once again, somebody has fallen for the words and cues",
  /* 25 */ "Made them lose their head over you",
  /* 26 */ "All eyes on you, captivated by your light",
  /* 27 */ "'Cause you are perfect, the most ultimate idol",
  /* 28 */ "Unrivaled, will not appear again",
  /* 29 */ "It's the brightest star reborn, yes, indeed",
  /* 30 */ "Aa-ah, using that smiling face, that \"I love you\" again",
  /* 31 */ "Now, everybody is lured and captivated by you",
  /* 32 */ "The pupil that you got, the words you vocalize",
  /* 33 */ "Even when untrue, it's your perfected Ai",
  /* 34 */ "Right, right, we all know she's very special, yes",
  /* 35 */ "We had lost the fight before it started, so impressed",
  /* 36 */ "Miss, I'm such a star, we're serving as support to her grace",
  /* 37 */ "Cannot tell me everything was 'cause of her",
  /* 38 */ "No, it's not right, out of line",
  /* 39 */ "How can we not feel jealous while being around",
  /* 40 */ "It's not a joke, you know, right?",
  /* 41 */ "So I cannot forgive you for that",
  /* 42 */ "Completely deny, imperfect you that I sight",
  /* 43 */ "Myself, no pardon allowed",
  /* 44 */ "I won't allow anyone if it's not you, strongest of all",
  /* 45 */ "That emotion seized all hearts, worshipping you",
  /* 46 */ "So strong, it's you, unrivaled idol",
  /* 47 */ "There cannot be weaknesses to find",
  /* 48 */ "The brightest star is residing in you",
  /* 49 */ "The gaps and shortcomings, don't show 'em, no way",
  /* 50 */ "Parts nobody wants to know should remain hidden",
  /* 51 */ "One and only, if it's different, no way, no way",
  /* 52 */ "Such a true love, it's the realest Ai",
  /* 53 */ "Showing this smile, my own weapon, boiling media",
  /* 54 */ "Keeping everything about my secret deep inside",
  /* 55 */ "\"I'm in love with you\", my career is built on such a lie",
  /* 56 */ "It's the way I know to show my love, without a doubt",
  /* 57 */ "Running down, my sweat is flowing, cleanest aqua, right?",
  /* 58 */ "Ruby hidden under my eyelids, where it resides",
  /* 59 */ "I sing, and dance around, look at me, I'm Maria",
  /* 60 */ "So lying surely is the greatest kind of love",
  /* 61 */ "I recall no one that loved me whole before",
  /* 62 */ "And I've not been in love with anybody before",
  /* 63 */ "Now the lies I'm making up, hoping a day comes when they come true",
  /* 64 */ "(And I keep wishing they do)",
  /* 65 */ "One day, I will hold everything that I pursue",
  /* 66 */ "Yes, I am so greedy, true voracious idol",
  /* 67 */ "So sincerely, what I'm wishing for...",
  /* 68 */ "...is to love each of you with all my heart",
  /* 69 */ "And so today, I lie again",
  /* 70 */ "Wishing that one day, these words become the truth",
  /* 71 */ "Up to this day...",
  /* 72 */ "...I've not been able to let you two hear me say those words",
  /* 73 */ "Ah, I said it at last:",
  /* 74 */ "I know it's not a lie as I'm voicing these words...",
  /* 75 */ "\"I love you!\"",
  /* 76 */ "(You're my savior, my true savior, my saving grace)"
];

// Apply to Idol files
const idolViPath = 'translations/ZRtdQ81jPUQ/ja-vi.json';
const idolEnPath = 'translations/ZRtdQ81jPUQ/ja-en.json';
const idolViData = JSON.parse(fs.readFileSync(idolViPath, 'utf8'));
const idolEnData = JSON.parse(fs.readFileSync(idolEnPath, 'utf8'));

idolViData.segments.forEach((s, idx) => {
  if (idolViTranslations[idx]) s.translation = idolViTranslations[idx];
});
idolEnData.segments.forEach((s, idx) => {
  if (idolEnTranslations[idx]) s.translation = idolEnTranslations[idx];
});

fs.writeFileSync(idolViPath, JSON.stringify(idolViData, null, 2), 'utf8');
fs.writeFileSync(idolEnPath, JSON.stringify(idolEnData, null, 2), 'utf8');
console.log('✅ Updated translations for YOASOBI - Idol (ZRtdQ81jPUQ)');


// ==============================================================
// 2. RADWIMPS - IS THERE STILL ANYTHING THAT LOVE CAN DO (EQ94zflNqn4) - 49 Cues
// ==============================================================
const radwimpsVi = [
  /* 1 */ "Liệu tình yêu còn có thể làm được gì nữa không?",
  /* 2 */ "Sinh ra với hai bàn tay trắng, tôi ngã xuống chốn này",
  /* 3 */ "Giữa khe hẹp của cõi vĩnh hằng, tôi quằn quại trong đớn đau",
  /* 4 */ "Khi trong thời đại này chỉ những kẻ biết buông xuôi và những kẻ khôn lỏi",
  /* 5 */ "Mới là kẻ chiến thắng, thì chúng ta biết thở nơi đâu?",
  /* 6 */ "Cả kẻ thống trị lẫn thần linh đều quay mặt làm ngơ",
  /* 7 */ "Nhưng sâu thẳm trong tim, ai cũng hiểu rõ sự thật",
  /* 8 */ "Phép màu của lòng dũng cảm, niềm hy vọng và sự gắn kết",
  /* 9 */ "Chẳng biết dùng vào đâu nên người lớn chỉ biết ngoảnh đi",
  /* 10 */ "Thế nhưng hình bóng em ngày ấy cho đến tận hôm nay",
  /* 11 */ "Vẫn ngự trị ngay chính giữa mọi công lý trong tôi",
  /* 12 */ "Dù cho cả thế giới này có quay lưng lại",
  /* 13 */ "Thì em vẫn kiên cường đối mặt, vẫn đứng vững nơi đây",
  /* 14 */ "Liệu tình yêu còn có thể làm được gì nữa không?",
  /* 15 */ "Liệu tôi còn có thể làm được gì nữa không?",
  /* 16 */ "Bởi vì đây là lòng dũng cảm mà em đã trao cho tôi",
  /* 17 */ "Tôi muốn dành trọn nó vì em",
  /* 18 */ "Bởi vì đây là tình yêu mà tôi đã cùng sẻ chia với em",
  /* 19 */ "Nếu không phải cùng em, thì tất cả đều vô nghĩa",
  /* 20 */ "Liệu tình yêu còn có thể làm được gì nữa không?",
  /* 21 */ "Liệu tôi còn có thể làm được gì nữa không?",
  /* 22 */ "Số phận phải chăng chỉ là một lần đổ xúc xắc?",
  /* 23 */ "Hay là một phút ngẫu hứng quen thuộc của thần linh?",
  /* 24 */ "Là bộ giáp không thể cởi bỏ khi ta chọn lựa và được chọn lựa",
  /* 25 */ "Hay là một ý chí kiên định ngút ngàn chẳng hề lung lay?",
  /* 26 */ "Những ước nguyện dang dở và những cuộc hội ngộ không thành",
  /* 27 */ "Những hiểu lầm không thể gỡ bỏ và hận thù chất chồng",
  /* 28 */ "Những tiếng thứ tha và những đôi bàn tay siết chặt lấy nhau",
  /* 29 */ "Hành tinh này hôm nay vẫn ôm trọn tất cả để tiếp tục sinh tồn",
  /* 30 */ "Liệu tình yêu còn có thể làm được gì nữa không?",
  /* 31 */ "Liệu tôi còn có thể làm được gì nữa không?",
  /* 32 */ "Bởi vì đây là lòng dũng cảm mà em đã trao cho tôi",
  /* 33 */ "Tôi muốn dành trọn nó vì em",
  /* 34 */ "Bởi vì đây là tình yêu mà tôi đã cùng em vun đắp",
  /* 35 */ "Nếu không phải cùng em, thì tất cả đều vô nghĩa",
  /* 36 */ "Liệu tình yêu còn có thể làm được gì nữa không?",
  /* 37 */ "Liệu tôi còn có thể làm được gì nữa không?",
  /* 38 */ "Sao lại gieo mộng ước cho những kẻ trắng tay như chúng tôi?",
  /* 39 */ "Sao lại trao hy vọng cho một kiếp người hữu hạn?",
  /* 40 */ "Sao chỉ ban cho những thứ tuột khỏi kẽ tay?",
  /* 41 */ "Cứ cố chấp bám lấy thế này, liệu chúng tôi có xấu xí lắm không?",
  /* 42 */ "Hay là đẹp đẽ?",
  /* 43 */ "Hãy trả lời tôi đi!",
  /* 44 */ "Những bản tình ca đều đã được hát hết cả rồi",
  /* 45 */ "Muôn vàn bộ phim cũng đã kể trọn mọi câu chuyện",
  /* 46 */ "Sinh ra giữa chốn hoang mạc cằn cỗi ấy, chính là tôi và em",
  /* 47 */ "Dẫu vậy...",
  /* 48 */ "Tình yêu vẫn còn có thể làm được điều gì đó chứ",
  /* 49 */ "Tôi vẫn còn có thể làm được điều gì đó vì em chứ"
];

const radwimpsEn = [
  /* 1 */ "Is there still anything that love can do?",
  /* 2 */ "Born with nothing in my hands, I stumbled upon this place",
  /* 3 */ "Falling through a crack in time, I was writhing in pain",
  /* 4 */ "When those who make it in this age are only those who've learned how to take",
  /* 5 */ "And everyone who's given up, where do we all take a breath?",
  /* 6 */ "Governors and gods alike, try to turn the other cheek",
  /* 7 */ "But even if you look away, the truth is always facing you",
  /* 8 */ "Courage and the strength of hope, the magical bond we share",
  /* 9 */ "We grow up only to forget, how we ever use them here?",
  /* 10 */ "Same as you were on that day, I see you still standing there",
  /* 11 */ "Glowing in your innocence, you were always standing there",
  /* 12 */ "When the world turned its back on you, you found a way to stand and fight",
  /* 13 */ "Ready to face it all, I see you here shining bright",
  /* 14 */ "Is there still anything that love can do?",
  /* 15 */ "Is there still anything that I can do?",
  /* 16 */ "All the courage that you gave to me",
  /* 17 */ "I want to pour it out for you",
  /* 18 */ "All the love that I have shared with you",
  /* 19 */ "It makes no sense if it's not with you",
  /* 20 */ "Is there still anything that love can do?",
  /* 21 */ "Is there still anything that I can do?",
  /* 22 */ "Is our fate just the roll of the dice?",
  /* 23 */ "Or is it just another passing whim of God?",
  /* 24 */ "This armor that we chose and can never take off",
  /* 25 */ "Or an unshakeable will reaching far beyond?",
  /* 26 */ "Unfulfilled wishes and promised reunions never kept",
  /* 27 */ "Tangled misunderstandings and deep-seated hatred",
  /* 28 */ "Voices granting forgiveness and hands holding on tight",
  /* 29 */ "This world carries it all as it breathes today",
  /* 30 */ "Is there still anything that love can do?",
  /* 31 */ "Is there still anything that I can do?",
  /* 32 */ "All the courage that you gave to me",
  /* 33 */ "I want to pour it out for you",
  /* 34 */ "All the love that I have nurtured with you",
  /* 35 */ "It makes no sense if it's not with you",
  /* 36 */ "Is there still anything that love can do?",
  /* 37 */ "Is there still anything that I can do?",
  /* 38 */ "Why did you grant dreams to us who have nothing at all?",
  /* 39 */ "Why did you grant hope to a life that must come to an end?",
  /* 40 */ "Why did you give us only what slips right through our fingers?",
  /* 41 */ "Even so, we cling tightly on—are we that pathetic?",
  /* 42 */ "Or are we beautiful?",
  /* 43 */ "Answer me, please!",
  /* 44 */ "Every love song has been sung to the end",
  /* 45 */ "Countless movies have told every story they could",
  /* 46 */ "In this barren wilderness, you and I were born",
  /* 47 */ "Even still...",
  /* 48 */ "There is still something that love can do",
  /* 49 */ "There is still something that I can do"
];

// Fetch R2 existing base for EQ94zflNqn4 to preserve tokens & structure
const radwimpsViRaw = execSync("npx wrangler r2 object get linguatube-transcripts/translations/EQ94zflNqn4/ja-vi.json --remote --pipe", { encoding: "utf8" });
const radwimpsEnRaw = execSync("npx wrangler r2 object get linguatube-transcripts/translations/EQ94zflNqn4/ja-en.json --remote --pipe", { encoding: "utf8" });
const radwimpsViData = JSON.parse(radwimpsViRaw);
const radwimpsEnData = JSON.parse(radwimpsEnRaw);

radwimpsViData.segments.forEach((s, idx) => {
  if (radwimpsVi[idx]) s.translation = radwimpsVi[idx];
});
radwimpsEnData.segments.forEach((s, idx) => {
  if (radwimpsEn[idx]) s.translation = radwimpsEn[idx];
});

fs.mkdirSync('translations/EQ94zflNqn4', { recursive: true });
fs.writeFileSync('translations/EQ94zflNqn4/ja-vi.json', JSON.stringify(radwimpsViData, null, 2), 'utf8');
fs.writeFileSync('translations/EQ94zflNqn4/ja-en.json', JSON.stringify(radwimpsEnData, null, 2), 'utf8');
console.log('✅ Updated translations for RADWIMPS (EQ94zflNqn4)');

// ==========================================
// 3. Upload all 4 translation files to R2
// ==========================================
console.log('\nUploading updated translations to Cloudflare R2...');

execSync('npx wrangler r2 object put linguatube-transcripts/translations/ZRtdQ81jPUQ/ja-vi.json --file="translations/ZRtdQ81jPUQ/ja-vi.json" --remote', { stdio: 'inherit' });
execSync('npx wrangler r2 object put linguatube-transcripts/translations/ZRtdQ81jPUQ/ja-en.json --file="translations/ZRtdQ81jPUQ/ja-en.json" --remote', { stdio: 'inherit' });
execSync('npx wrangler r2 object put linguatube-transcripts/translations/EQ94zflNqn4/ja-vi.json --file="translations/EQ94zflNqn4/ja-vi.json" --remote', { stdio: 'inherit' });
execSync('npx wrangler r2 object put linguatube-transcripts/translations/EQ94zflNqn4/ja-en.json --file="translations/EQ94zflNqn4/ja-en.json" --remote', { stdio: 'inherit' });

console.log('\n🎉 All 4 translation files successfully uploaded to Cloudflare R2!');
