import type { UILanguage } from '../../core/services/i18n.service';

export interface LandingCopy {
  heroTitleStart: string;
  heroTitleAccent: string;
  heroTitle: string;
  heroSubtitle: string;
  urlPlaceholder: string;
  urlSubmit: string;
  urlError: string;
  launchWebApp: string;
  getMobileApp: string;
  freeToStartNote: string;
  demoHeading: string;
  demoHint: string;
  demoSaveWord: string;
  demoSavedWord: string;
  demoGrammarLabel: string;
  previewTag: string;
  previewTranslation: string;
  previewDefinition: string;
  languagesTitle: string;
  languagesSubtitle: string;
  featuresTitle: string;
  featuresSubtitle: string;
  featureSubtitlesTitle: string;
  featureSubtitlesDesc: string;
  featureAiTitle: string;
  featureAiDesc: string;
  featureDictTitle: string;
  featureDictDesc: string;
  featureSrsTitle: string;
  featureSrsDesc: string;
  legendNew: string;
  legendLearning: string;
  legendKnown: string;
  legendGrammar: string;
  srsAgain: string;
  srsHard: string;
  srsGood: string;
  srsEasy: string;
  downloadTitle: string;
  downloadSubtitle: string;
  downloadPerkSync: string;
  downloadPerkOffline: string;
  downloadPerkSameAccount: string;
  manageSyncAccount: string;
  useInBrowser: string;
  downloadComingSoon: string;
  downloadDirectRelease: string;
  downloadPlayTitle: string;
  downloadPlaySubtitle: string;
  downloadPlayCta: string;
  downloadAppStoreTitle: string;
  downloadAppStoreSubtitle: string;
  downloadAppStoreCta: string;
  downloadApkTitle: string;
  downloadApkSubtitle: string;
  downloadApkCta: string;
}

export type LandingCopyKey = keyof LandingCopy;

export const LANDING_COPY: Record<UILanguage, LandingCopy> = {
  en: {
    heroTitleStart: 'Learn from the YouTube videos ',
    heroTitleAccent: 'you already watch.',
    heroTitle: 'Learn from the YouTube videos you already watch.',
    heroSubtitle:
      'Dual subtitles, tap-to-translate dictionary, and flashcards on any video.',
    urlPlaceholder: 'Paste a YouTube link…',
    urlSubmit: 'Open video',
    urlError: 'Please paste a valid YouTube link, or pick a language below.',
    launchWebApp: 'Browse videos',
    getMobileApp: 'Mobile app',
    freeToStartNote: 'Free to start · Syncs words and streaks across web, iOS, and Android',
    demoHeading: 'Tap any word in the subtitle',
    demoHint: 'Tap any word in the subtitle to see its reading, grammar, and meaning.',
    demoSaveWord: 'Save word',
    demoSavedWord: 'Saved',
    demoGrammarLabel: 'Grammar',
    previewTag: 'Interactive Subtitles',
    previewTranslation: 'I study by watching videos every day.',
    previewDefinition: 'video, moving picture, clip',
    languagesTitle: 'Five languages, by level',
    languagesSubtitle: 'Pick a language to browse YouTube playlists matched to your level.',
    featuresTitle: 'Everything right inside the player',
    featuresSubtitle: 'Look up words, check grammar, and save flashcards without leaving the video.',
    featureSubtitlesTitle: 'Dual subtitles with word colors',
    featureSubtitlesDesc: 'Furigana, Pinyin, and Romaji with colors for new and known words.',
    featureAiTitle: 'Auto subtitles for any video',
    featureAiDesc: 'Create subtitles up to 45 minutes when a video has none.',
    featureDictTitle: 'Tap-to-look-up dictionary & grammar',
    featureDictDesc: 'Meanings, pitch accent, stroke order, and grammar in one tap.',
    featureSrsTitle: 'Flashcards that stick',
    featureSrsDesc: 'Save words with the exact sentence and review before you forget.',
    legendNew: 'New',
    legendLearning: 'Learning',
    legendKnown: 'Known',
    legendGrammar: 'Grammar',
    srsAgain: 'Again',
    srsHard: 'Hard',
    srsGood: 'Good',
    srsEasy: 'Easy',
    downloadTitle: 'Keep reviewing offline on mobile.',
    downloadSubtitle:
      'Take your flashcards, watch history, and daily streak everywhere.',
    downloadPerkSync: 'Same words, playlists, and streaks across web and phone',
    downloadPerkOffline: 'Review flashcards offline anytime',
    downloadPerkSameAccount: 'One account across web, iOS, and Android',
    manageSyncAccount: 'Your Account',
    useInBrowser: 'Start in Browser',
    downloadComingSoon: 'Coming Soon',
    downloadDirectRelease: 'Available Now',
    downloadPlayTitle: 'Google Play',
    downloadPlaySubtitle: 'Android phones and tablets',
    downloadPlayCta: 'In review',
    downloadAppStoreTitle: 'App Store',
    downloadAppStoreSubtitle: 'iPhone and iPad',
    downloadAppStoreCta: 'Coming soon',
    downloadApkTitle: 'Android APK',
    downloadApkSubtitle: 'Direct download for Android on GitHub',
    downloadApkCta: 'Download APK'
  },
  vi: {
    heroTitleStart: 'Học ngoại ngữ ngay trên video YouTube ',
    heroTitleAccent: 'bạn vốn thích xem.',
    heroTitle: 'Học ngoại ngữ ngay trên video YouTube bạn vốn thích xem.',
    heroSubtitle:
      'Phụ đề song ngữ, chạm để tra từ và thẻ nhớ ngay trên mọi video.',
    urlPlaceholder: 'Dán đường dẫn YouTube…',
    urlSubmit: 'Mở video',
    urlError: 'Vui lòng dán đường dẫn YouTube hợp lệ, hoặc chọn ngôn ngữ bên dưới.',
    launchWebApp: 'Xem kho video',
    getMobileApp: 'Ứng dụng mobile',
    freeToStartNote: 'Miễn phí bắt đầu · Đồng bộ từ vựng và chuỗi học trên Web, iOS và Android',
    demoHeading: 'Chạm vào bất kỳ từ nào trên phụ đề',
    demoHint: 'Chọn một từ trên phụ đề để xem cách đọc, ngữ pháp và nghĩa.',
    demoSaveWord: 'Lưu từ',
    demoSavedWord: 'Đã lưu',
    demoGrammarLabel: 'Ngữ pháp',
    previewTag: 'Phụ đề tương tác',
    previewTranslation: 'Tôi học bằng cách xem video mỗi ngày.',
    previewDefinition: 'video, đoạn phim, hình ảnh động',
    languagesTitle: 'Năm ngôn ngữ, theo trình độ',
    languagesSubtitle: 'Chọn ngôn ngữ để mở danh sách video phù hợp với trình độ của bạn.',
    featuresTitle: 'Mọi thứ ngay trong trình phát',
    featuresSubtitle: 'Tra nghĩa, xem ngữ pháp và lưu thẻ nhớ mà không cần rời khỏi video.',
    featureSubtitlesTitle: 'Phụ đề song ngữ có màu theo từ',
    featureSubtitlesDesc: 'Furigana, Pinyin và phiên âm tô màu phân biệt từ mới và từ đã biết.',
    featureAiTitle: 'Tự tạo phụ đề cho mọi video',
    featureAiDesc: 'Tạo phụ đề cho video dài đến 45 phút khi video chưa có sẵn.',
    featureDictTitle: 'Chạm để tra từ & ngữ pháp',
    featureDictDesc: 'Nghĩa, trọng âm, thứ tự nét Kanji và ngữ pháp trong một chạm.',
    featureSrsTitle: 'Thẻ nhớ giúp nhớ lâu',
    featureSrsDesc: 'Lưu từ kèm đúng câu trong video và nhắc ôn trước khi quên.',
    legendNew: 'Từ mới',
    legendLearning: 'Đang học',
    legendKnown: 'Đã thuộc',
    legendGrammar: 'Ngữ pháp',
    srsAgain: 'Học lại',
    srsHard: 'Khó',
    srsGood: 'Tốt',
    srsEasy: 'Dễ',
    downloadTitle: 'Tiếp tục ôn tập ngoại tuyến trên điện thoại.',
    downloadSubtitle:
      'Mang theo thẻ nhớ, lịch sử xem và chuỗi ngày học mọi lúc mọi nơi.',
    downloadPerkSync: 'Đồng bộ từ vựng, danh sách phát và chuỗi ngày học giữa web và điện thoại',
    downloadPerkOffline: 'Ôn tập thẻ nhớ ngoại tuyến bất cứ lúc nào',
    downloadPerkSameAccount: 'Dùng chung một tài khoản trên web, iOS và Android',
    manageSyncAccount: 'Tài khoản',
    useInBrowser: 'Học trên trình duyệt',
    downloadComingSoon: 'Sắp ra mắt',
    downloadDirectRelease: 'Có sẵn ngay',
    downloadPlayTitle: 'Google Play',
    downloadPlaySubtitle: 'Điện thoại và máy tính bảng Android',
    downloadPlayCta: 'Đang chờ duyệt',
    downloadAppStoreTitle: 'App Store',
    downloadAppStoreSubtitle: 'iPhone và iPad',
    downloadAppStoreCta: 'Sắp ra mắt',
    downloadApkTitle: 'Android APK',
    downloadApkSubtitle: 'Tải trực tiếp cho Android trên GitHub',
    downloadApkCta: 'Tải APK'
  },
  ja: {
    heroTitleStart: 'いつも見ているYouTubeで、',
    heroTitleAccent: 'そのまま語学学習。',
    heroTitle: 'いつも見ているYouTubeで、そのまま語学学習。',
    heroSubtitle:
      '2言語字幕・ワンタップ辞書・暗記カードをあらゆる動画で。',
    urlPlaceholder: 'YouTubeのURLを貼り付け…',
    urlSubmit: '動画を開く',
    urlError: '有効なYouTube URLを貼り付けるか、下の言語から動画を選んでください。',
    launchWebApp: '動画を見る',
    getMobileApp: 'モバイル版',
    freeToStartNote: '無料で開始 · 単語帳と連続記録をWeb・iOS・Androidで同期',
    demoHeading: '字幕の単語をタップして体験',
    demoHint: '字幕の単語を選ぶと、読み方・品詞・意味がその場で見られます。',
    demoSaveWord: '単語を保存',
    demoSavedWord: '保存済み',
    demoGrammarLabel: '文法',
    previewTag: 'インタラクティブ字幕',
    previewTranslation: '毎日動画を見て勉強します。',
    previewDefinition: '動画、映像、ムービー',
    languagesTitle: 'レベル別の5言語',
    languagesSubtitle: '学びたい言語を選ぶと、レベルに合うプレイリストから始められます。',
    featuresTitle: 'すべてがプレイヤーの中で完結',
    featuresSubtitle: '動画を止めずに辞書引き・文法確認・単語保存ができます。',
    featureSubtitlesTitle: '色分け2言語字幕',
    featureSubtitlesDesc: 'ふりがな・ピンイン・ローマ字と、知ってる単語の色分け表示。',
    featureAiTitle: '字幕のない動画も自動生成',
    featureAiDesc: '字幕がない動画も最大45分まで自動で字幕を作成。',
    featureDictTitle: 'ワンタップ辞書と文法',
    featureDictDesc: '意味、ピッチアクセント、書き順、文法をワンタップで確認。',
    featureSrsTitle: '忘れにくい暗記カード',
    featureSrsDesc: '動画の例文ごと保存し、忘れる前に復習できます。',
    legendNew: '未習',
    legendLearning: '学習中',
    legendKnown: '習得済み',
    legendGrammar: '文法',
    srsAgain: 'もう一度',
    srsHard: '難しい',
    srsGood: '正解',
    srsEasy: '簡単',
    downloadTitle: 'モバイルでもオフラインで復習を継続。',
    downloadSubtitle:
      '暗記カード、視聴履歴、連続記録を1つのアカウントで同期。',
    downloadPerkSync: 'Webとスマホ間で単語帳・プレイリスト・連続記録を同期',
    downloadPerkOffline: 'いつでもオフラインで暗記カードを復習',
    downloadPerkSameAccount: 'Web・iOS・Androidを1つのアカウントで共有',
    manageSyncAccount: 'アカウント',
    useInBrowser: 'ブラウザで始める',
    downloadComingSoon: '近日公開',
    downloadDirectRelease: '配信中',
    downloadPlayTitle: 'Google Play',
    downloadPlaySubtitle: 'Androidスマートフォン・タブレット',
    downloadPlayCta: '公開準備中',
    downloadAppStoreTitle: 'App Store',
    downloadAppStoreSubtitle: 'iPhone・iPad',
    downloadAppStoreCta: '近日公開',
    downloadApkTitle: 'Android APK',
    downloadApkSubtitle: 'Android向け直接ダウンロード（GitHub）',
    downloadApkCta: 'APKを入手'
  },
  ko: {
    heroTitleStart: '원래 보던 유튜브 영상으로 ',
    heroTitleAccent: '바로 언어를 익히세요.',
    heroTitle: '원래 보던 유튜브 영상으로 바로 언어를 익히세요.',
    heroSubtitle:
      '이중 자막, 원터치 사전, 플래시카드를 모든 영상에서 바로.',
    urlPlaceholder: '유튜브 링크 붙여넣기…',
    urlSubmit: '영상 열기',
    urlError: '올바른 유튜브 링크를 붙여넣거나 아래에서 언어를 선택하세요.',
    launchWebApp: '영상 둘러보기',
    getMobileApp: '모바일 앱',
    freeToStartNote: '무료 시작 · 웹, iOS, Android 간 단어장과 학습 스트릭 동기화',
    demoHeading: '자막의 단어를 직접 눌러보세요',
    demoHint: '자막의 단어를 누르면 읽기, 품사, 뜻이 바로 보입니다.',
    demoSaveWord: '단어 저장',
    demoSavedWord: '저장됨',
    demoGrammarLabel: '문법',
    previewTag: '인터랙티브 자막',
    previewTranslation: '매일 영상을 보면서 공부해요.',
    previewDefinition: '동영상, 영상 클립',
    languagesTitle: '난이도별 5개 언어',
    languagesSubtitle: '목표 언어를 선택하면 수준에 맞는 재생목록으로 바로 이동합니다.',
    featuresTitle: '영상 플레이어 안에서 끝나는 학습',
    featuresSubtitle: '영상을 벗어나지 않고 뜻을 찾고 문법을 확인하고 카드를 저장하세요.',
    featureSubtitlesTitle: '색상으로 구분되는 이중 자막',
    featureSubtitlesDesc: '후리가나·병음·로마자와 아는 단어 색상 구분.',
    featureAiTitle: '자막 없는 영상도 자동 자막',
    featureAiDesc: '자막이 없는 영상도 최대 45분까지 자동으로 자막 생성.',
    featureDictTitle: '원터치 사전과 문법',
    featureDictDesc: '뜻, 악센트, 획순, 문법을 한 번의 탭으로 확인.',
    featureSrsTitle: '오래 기억되는 플래시카드',
    featureSrsDesc: '영상 속 예문과 함께 저장하고 잊기 전에 복습.',
    legendNew: '새 단어',
    legendLearning: '학습 중',
    legendKnown: '아는 단어',
    legendGrammar: '문법',
    srsAgain: '다시',
    srsHard: '어려움',
    srsGood: '좋음',
    srsEasy: '쉬움',
    downloadTitle: '모바일에서 오프라인으로 복습을 이어가세요.',
    downloadSubtitle:
      '플래시카드, 시청 기록, 학습 스트릭을 한 계정으로 동기화.',
    downloadPerkSync: '웹과 모바일 간 단어장, 재생목록, 스트릭 자동 동기화',
    downloadPerkOffline: '언제든 오프라인으로 플래시카드 복습',
    downloadPerkSameAccount: '웹, iOS, Android를 한 계정으로 이용',
    manageSyncAccount: '계정',
    useInBrowser: '브라우저에서 시작',
    downloadComingSoon: '출시 예정',
    downloadDirectRelease: '다운로드 가능',
    downloadPlayTitle: 'Google Play',
    downloadPlaySubtitle: 'Android 스마트폰 및 태블릿',
    downloadPlayCta: '출시 준비 중',
    downloadAppStoreTitle: 'App Store',
    downloadAppStoreSubtitle: 'iPhone 및 iPad',
    downloadAppStoreCta: '출시 예정',
    downloadApkTitle: 'Android APK',
    downloadApkSubtitle: 'GitHub에서 Android 직접 다운로드',
    downloadApkCta: 'APK 다운로드'
  },
  zh: {
    heroTitleStart: '看你本来就爱看的 YouTube，',
    heroTitleAccent: '顺手把语言学下来。',
    heroTitle: '看你本来就爱看的 YouTube，顺手把语言学下来。',
    heroSubtitle:
      '在任意视频上用双语字幕、点词词典和闪卡学语言。',
    urlPlaceholder: '粘贴 YouTube 链接…',
    urlSubmit: '打开视频',
    urlError: '请粘贴有效的 YouTube 链接，或直接从下方选择语言。',
    launchWebApp: '浏览视频',
    getMobileApp: '移动应用',
    freeToStartNote: '免费开始 · 网页端、iOS 与 Android 同步生词本和连续学习记录',
    demoHeading: '点一个字幕词条试试',
    demoHint: '点击字幕中的任意词条，查看读音、语法与释义。',
    demoSaveWord: '收藏生词',
    demoSavedWord: '已收藏',
    demoGrammarLabel: '语法',
    previewTag: '互动字幕',
    previewTranslation: '我每天通过看视频来学习。',
    previewDefinition: '视频、动态影像',
    languagesTitle: '五种语言，按难度分级',
    languagesSubtitle: '选择目标语言，直接进入匹配当前水平的视频播放列表。',
    featuresTitle: '所有学习都在播放器里完成',
    featuresSubtitle: '不用切标签页，看视频的同时查词、看语法、收藏闪卡。',
    featureSubtitlesTitle: '带生熟标记的双语字幕',
    featureSubtitlesDesc: '假名、拼音与罗马音，按掌握程度分色显示。',
    featureAiTitle: '没有字幕也能自动生成',
    featureAiDesc: '无字幕视频也可自动生成最长 45 分钟字幕。',
    featureDictTitle: '点词查义与语法',
    featureDictDesc: '点一下查看释义、声调、笔顺与句中语法。',
    featureSrsTitle: '记得住的生词闪卡',
    featureSrsDesc: '连同原句收藏生词，在快忘之前提醒复习。',
    legendNew: '新词',
    legendLearning: '学习中',
    legendKnown: '已掌握',
    legendGrammar: '语法',
    srsAgain: '重来',
    srsHard: '困难',
    srsGood: '良好',
    srsEasy: '简单',
    downloadTitle: '在手机上继续离线复习。',
    downloadSubtitle:
      '同一个账号同步闪卡、观看记录与连续学习天数。',
    downloadPerkSync: '网页与手机同步生词本、播放列表与连续学习天数',
    downloadPerkOffline: '随时随地离线复习闪卡',
    downloadPerkSameAccount: '同一账号畅享网页、iOS 与 Android',
    manageSyncAccount: '账号',
    useInBrowser: '在浏览器开始',
    downloadComingSoon: '即将推出',
    downloadDirectRelease: '现已提供',
    downloadPlayTitle: 'Google Play',
    downloadPlaySubtitle: 'Android 手机与平板',
    downloadPlayCta: '审核准备中',
    downloadAppStoreTitle: 'App Store',
    downloadAppStoreSubtitle: 'iPhone 与 iPad',
    downloadAppStoreCta: '即将推出',
    downloadApkTitle: 'Android APK',
    downloadApkSubtitle: '在 GitHub 直接下载 Android 安装包',
    downloadApkCta: '下载 APK'
  }
};
