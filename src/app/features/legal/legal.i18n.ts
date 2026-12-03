import type { UILanguage } from '../../core/services/i18n.service';

export interface LegalBullet {
  lead?: string;
  text: string;
}

export interface LegalSection {
  id: string;
  title: string;
  paragraphs?: readonly string[];
  bullets?: readonly LegalBullet[];
  callout?: string;
  afterParagraphs?: readonly string[];
  youtubeNotice?: {
    before: string;
    youtubeTermsLabel: string;
    middle: string;
    googlePrivacyLabel: string;
    after: string;
  };
  contactPrefix?: string;
}

export const TERMS_SECTIONS: Record<UILanguage, readonly LegalSection[]> = {
  en: [
    {
      id: 'terms-section-1',
      title: '1. Agreement to Terms',
      paragraphs: [
        'By accessing or using Voca (at voca.study and our mobile apps), you agree to these Terms of Service. If you do not agree, do not use Voca.',
        'These terms apply to all visitors, guests, registered users, and subscribers.'
      ]
    },
    {
      id: 'terms-section-2',
      title: '2. What Voca Provides',
      paragraphs: [
        'Voca is a language study app for learners of Japanese, Chinese, Korean, English, and Vietnamese. The service includes:'
      ],
      bullets: [
        { text: 'Interactive dual subtitles with reading guides (furigana, pinyin, and romanization).' },
        { text: 'Tap-to-look-up dictionary definitions and grammar notes from open lexicons.' },
        { text: 'Spaced-repetition flashcards for vocabulary review.' },
        { text: 'Automatic speech-to-text subtitles for videos without human captions.' },
        { text: 'Offline-first local storage with optional cloud sync via Supabase.' }
      ]
    },
    {
      id: 'terms-section-3',
      title: '3. YouTube Content & Embedded Playback',
      paragraphs: [
        'Voca uses YouTube\'s official embedded player and YouTube API Services to stream video and audio directly from YouTube.'
      ],
      youtubeNotice: {
        before: 'By watching YouTube videos in Voca, you also agree to the ',
        youtubeTermsLabel: 'YouTube Terms of Service',
        middle: ' and acknowledge the ',
        googlePrivacyLabel: 'Google Privacy Policy',
        after: '.'
      },
      afterParagraphs: [
        'No hosting of video media: Voca does not download, store, host, convert, or redistribute video or audio files. All rights stay with the YouTube creators and copyright holders.',
        'Availability: Playback depends on creator settings and YouTube availability. If a video is deleted, made private, geo-blocked, or restricted on YouTube, it stops playing in Voca.'
      ]
    },
    {
      id: 'terms-section-4',
      title: '4. Accounts & Sign-In',
      paragraphs: [
        'You can use Voca as a guest without an account. In guest mode, your saved words, watch history, and study progress stay only on your device.',
        'If you sign in with Google, authentication runs through Supabase Auth. We receive your basic profile (Google user ID, display name, email, and avatar) to sync your words, streaks, and playlists across your devices.',
        'You are responsible for keeping your account secure. You must be at least 13 years old (or the minimum age of digital consent where you live) to create an account.'
      ]
    },
    {
      id: 'terms-section-5',
      title: '5. Your Data & Ownership',
      paragraphs: [
        'You own the study content you create, including saved words, custom definitions, tags, notes, and playlists.',
        'You give Voca only the technical permission needed to store, back up, and sync this data to your own devices. You can export your words or delete your account at any time.'
      ]
    },
    {
      id: 'terms-section-6',
      title: '6. Auto Subtitles & Diamond Credits',
      paragraphs: [
        'When human captions are unavailable, Voca can generate subtitles using speech-to-text transcription powered by Gladia.',
        'Generating subtitles uses Diamond credits based on video length. Free accounts get a monthly allowance, and paid plans include higher limits and longer video support.',
        'Diamond credits cover transcription processing costs only. They have no cash value, cannot be exchanged for money, and cannot be transferred between accounts.'
      ]
    },
    {
      id: 'terms-section-7',
      title: '7. Paid Plans & Billing',
      paragraphs: [
        'Optional paid plans (Pro and Premium) include extra Diamond credits, longer video transcription, and customization perks.',
        'Payments are processed by verified payment providers (such as PayOS, Google Play, or Apple App Store). Voca never sees or stores your card numbers or banking passwords.',
        'Prices are shown at checkout. If you run into a billing issue or need help with a refund, email support.'
      ]
    },
    {
      id: 'terms-section-8',
      title: '8. Acceptable Use',
      paragraphs: ['When using Voca, you agree not to:'],
      bullets: [
        { text: 'Scrape, crawl, or bulk-harvest transcripts, dictionary data, or user lists with automated tools without permission.' },
        { text: 'Bypass Cloudflare Turnstile checks, rate limits, or account authentication.' },
        { text: 'Flood dictionary or transcription endpoints to disrupt the service.' },
        { text: 'Reverse engineer, decompile, or copy backend services.' },
        { text: 'Use Voca for anything illegal.' }
      ]
    },
    {
      id: 'terms-section-9',
      title: '9. Suspension & Account Deletion',
      paragraphs: [
        'We may suspend or terminate accounts that break these terms, scrape the service, or disrupt other users.',
        'You can stop using Voca anytime, and delete your cloud account and synced data from settings or by emailing us.'
      ]
    },
    {
      id: 'terms-section-10',
      title: '10. Disclaimers & Limitation of Liability',
      paragraphs: [
        'Voca is provided "as is" and "as available" without warranties of any kind. We cannot guarantee that every dictionary entry, word split, or machine translation is error-free.',
        'To the maximum extent allowed by law, Voca and its creators are not liable for indirect, incidental, special, or consequential damages from using the service.'
      ]
    },
    {
      id: 'terms-section-11',
      title: '11. Contact',
      contactPrefix: 'Questions about these terms or your data? Email us at '
    }
  ],
  vi: [
    {
      id: 'terms-section-1',
      title: '1. Chấp nhận điều khoản',
      paragraphs: [
        'Khi truy cập hoặc sử dụng Voca (tại voca.study và các ứng dụng di động), bạn đồng ý với Điều khoản dịch vụ này. Nếu không đồng ý, vui lòng ngừng sử dụng ứng dụng.',
        'Điều khoản này áp dụng cho tất cả khách truy cập, người dùng khách, tài khoản đã đăng ký và thành viên trả phí.'
      ]
    },
    {
      id: 'terms-section-2',
      title: '2. Voca cung cấp gì',
      paragraphs: [
        'Voca là ứng dụng học ngoại ngữ dành cho người học tiếng Nhật, Trung, Hàn, Anh và Việt. Dịch vụ bao gồm:'
      ],
      bullets: [
        { text: 'Phụ đề song ngữ tương tác kèm hướng dẫn đọc (furigana, pinyin và phiên âm).' },
        { text: 'Tra từ điển một chạm và ghi chú ngữ pháp từ các bộ từ điển mở.' },
        { text: 'Thẻ nhớ lặp lại ngắt quãng giúp ôn tập từ vựng.' },
        { text: 'Tự động tạo phụ đề bằng nhận diện giọng nói cho video chưa có phụ đề.' },
        { text: 'Lưu trữ ngoại tuyến trên thiết bị và tùy chọn đồng bộ đám mây qua Supabase.' }
      ]
    },
    {
      id: 'terms-section-3',
      title: '3. Nội dung YouTube & Trình phát nhúng',
      paragraphs: [
        'Voca sử dụng trình phát nhúng chính thức của YouTube và YouTube API Services để phát trực tiếp video và âm thanh từ máy chủ YouTube.'
      ],
      youtubeNotice: {
        before: 'Khi xem video YouTube trên Voca, bạn cũng đồng ý tuân theo ',
        youtubeTermsLabel: 'Điều khoản dịch vụ của YouTube',
        middle: ' và ',
        googlePrivacyLabel: 'Chính sách bảo mật của Google',
        after: '.'
      },
      afterParagraphs: [
        'Không lưu trữ tệp video: Voca không tải xuống, lưu trữ, chuyển đổi hay phân phối lại video hoặc âm thanh. Mọi bản quyền thuộc về nhà sáng tạo YouTube và chủ sở hữu bản quyền.',
        'Tính khả dụng: Việc phát video phụ thuộc vào cài đặt của kênh và YouTube. Nếu video bị xóa, đặt riêng tư hoặc giới hạn khu vực trên YouTube, video đó sẽ ngừng phát trên Voca.'
      ]
    },
    {
      id: 'terms-section-4',
      title: '4. Tài khoản & Đăng nhập',
      paragraphs: [
        'Bạn có thể dùng Voca ở chế độ khách mà không cần tài khoản. Khi đó, từ đã lưu, lịch sử xem và tiến độ học chỉ nằm trên thiết bị của bạn.',
        'Nếu đăng nhập bằng Google, việc xác thực được thực hiện qua Supabase Auth. Chúng tôi nhận thông tin cơ bản (ID Google, tên hiển thị, email và ảnh đại diện) để đồng bộ từ vựng, chuỗi ngày học và danh sách phát giữa các thiết bị.',
        'Bạn chịu trách nhiệm bảo mật tài khoản của mình và phải từ 13 tuổi trở lên (hoặc đủ tuổi đồng ý số tại nơi bạn sinh sống) để tạo tài khoản.'
      ]
    },
    {
      id: 'terms-section-5',
      title: '5. Dữ liệu & Quyền sở hữu của bạn',
      paragraphs: [
        'Bạn sở hữu toàn bộ nội dung học tập mình tạo ra, gồm từ đã lưu, định nghĩa riêng, thẻ gắn, ghi chú và danh sách phát.',
        'Bạn chỉ cấp cho Voca quyền kỹ thuật cần thiết để lưu trữ, sao lưu và đồng bộ dữ liệu đó về thiết bị của bạn. Bạn có thể xuất từ vựng hoặc xóa tài khoản bất cứ lúc nào.'
      ]
    },
    {
      id: 'terms-section-6',
      title: '6. Tạo phụ đề tự động & Kim cương',
      paragraphs: [
        'Khi video chưa có phụ đề sẵn, Voca hỗ trợ tạo phụ đề tự động bằng công nghệ chuyển giọng nói thành văn bản của Gladia.',
        'Việc tạo phụ đề dùng điểm Kim cương theo thời lượng video. Tài khoản miễn phí có hạn mức hằng tháng; các gói trả phí có hạn mức cao hơn và hỗ trợ video dài hơn.',
        'Kim cương chỉ dùng để chi trả chi phí xử lý tạo phụ đề, không có giá trị quy đổi tiền mặt và không thể chuyển nhượng giữa các tài khoản.'
      ]
    },
    {
      id: 'terms-section-7',
      title: '7. Gói trả phí & Thanh toán',
      paragraphs: [
        'Các gói trả phí tùy chọn (Pro và Premium) bổ sung thêm Kim cương, hỗ trợ tạo phụ đề video dài hơn và các tùy biến giao diện.',
        'Thanh toán được xử lý qua cổng thanh toán uy tín (như PayOS, Google Play hoặc App Store). Voca không xem hay lưu số thẻ hoặc mật khẩu ngân hàng của bạn.',
        'Giá gói hiển thị rõ khi thanh toán. Nếu gặp sự cố thanh toán hoặc cần hỗ trợ hoàn tiền, vui lòng liên hệ đội ngũ hỗ trợ.'
      ]
    },
    {
      id: 'terms-section-8',
      title: '8. Quy tắc sử dụng',
      paragraphs: ['Khi dùng Voca, bạn đồng ý không:'],
      bullets: [
        { text: 'Thu thập hàng loạt phụ đề, dữ liệu từ điển hoặc danh sách người dùng bằng công cụ tự động khi chưa có sự cho phép.' },
        { text: 'Vượt qua lớp bảo vệ Cloudflare Turnstile, giới hạn tốc độ hoặc cơ chế xác thực.' },
        { text: 'Gửi lượng yêu cầu bất thường nhằm gây quá tải dịch vụ.' },
        { text: 'Dịch ngược hoặc sao chép trái phép hạ tầng máy chủ.' },
        { text: 'Sử dụng Voca cho mục đích vi phạm pháp luật.' }
      ]
    },
    {
      id: 'terms-section-9',
      title: '9. Tạm khóa & Xóa tài khoản',
      paragraphs: [
        'Chúng tôi có quyền tạm khóa hoặc chấm dứt tài khoản vi phạm điều khoản, thu thập dữ liệu trái phép hoặc gây ảnh hưởng đến người dùng khác.',
        'Bạn có thể ngừng sử dụng Voca bất cứ lúc nào và xóa tài khoản cùng dữ liệu đồng bộ trong phần cài đặt hoặc qua email hỗ trợ.'
      ]
    },
    {
      id: 'terms-section-10',
      title: '10. Miễn trừ bảo đảm & Giới hạn trách nhiệm',
      paragraphs: [
        'Voca được cung cấp theo nguyên trạng ("như hiện có"). Chúng tôi không bảo đảm mọi mục từ điển, tách từ hay bản dịch tự động đều hoàn toàn không có sai sót.',
        'Trong phạm vi pháp luật cho phép, Voca và đội ngũ phát triển không chịu trách nhiệm cho các thiệt hại gián tiếp hoặc phát sinh từ việc sử dụng dịch vụ.'
      ]
    },
    {
      id: 'terms-section-11',
      title: '11. Liên hệ',
      contactPrefix: 'Có câu hỏi về điều khoản hoặc dữ liệu của bạn? Gửi email đến '
    }
  ],
  ja: [
    {
      id: 'terms-section-1',
      title: '1. 規約への同意',
      paragraphs: [
        'Voca（voca.study およびモバイルアプリ）を利用することで、本利用規約に同意したものとみなされます。同意されない場合は利用をお控えください。',
        '本規約はすべての訪問者、ゲスト、登録ユーザー、有料プラン利用者に適用されます。'
      ]
    },
    {
      id: 'terms-section-2',
      title: '2. 提供する機能',
      paragraphs: [
        'Vocaは日本語・中国語・韓国語・英語・ベトナム語の学習アプリです。主な機能は次の通りです。'
      ],
      bullets: [
        { text: 'ふりがな・ピンイン・ローマ字付きのインタラクティブ2言語字幕。' },
        { text: 'オープン辞書データによるワンタップ辞書引き・文法ガイド。' },
        { text: '間隔反復によるフラッシュカード復習。' },
        { text: '字幕のない動画向けの自動音声文字起こし。' },
        { text: 'オフライン優先のローカル保存と、Supabaseによる任意クラウド同期。' }
      ]
    },
    {
      id: 'terms-section-3',
      title: '3. YouTubeコンテンツと埋め込み再生',
      paragraphs: [
        'VocaはYouTube公式の埋め込みプレイヤーとYouTube API Servicesを使い、YouTubeサーバーから直接再生します。'
      ],
      youtubeNotice: {
        before: 'Voca上でYouTube動画を視聴する場合、',
        youtubeTermsLabel: 'YouTube利用規約',
        middle: 'に同意し、',
        googlePrivacyLabel: 'Googleプライバシーポリシー',
        after: 'を確認したものとみなされます。'
      },
      afterParagraphs: [
        '動画ファイルの非保存：Vocaは動画・音声データをダウンロード、保存、変換、再配布しません。権利はすべて各クリエイターおよび著作権者に帰属します。',
        '再生可否：動画がYouTube上で削除・非公開・地域制限された場合、Voca上でも再生できなくなります。'
      ]
    },
    {
      id: 'terms-section-4',
      title: '4. アカウントとログイン',
      paragraphs: [
        'アカウントを作らずにゲストとして利用できます。ゲスト利用時の単語や視聴履歴はお使いの端末内のみに保存されます。',
        'GoogleでログインするとSupabase Authで認証され、端末間で単語帳・連続記録・プレイリストを同期するため基本プロフィール（Google ID、表示名、メール、アイコン）を受け取ります。',
        'アカウントの管理責任はユーザーにあります。登録は13歳以上（または居住地域のデジタル同意年齢以上）の方に限ります。'
      ]
    },
    {
      id: 'terms-section-5',
      title: '5. データの所有権',
      paragraphs: [
        '保存した単語、カスタム定義、メモ、プレイリストなど、あなたが作成した学習データの所有権はすべてあなたにあります。',
        'Vocaには、これらのデータを保存・バックアップ・同期するための技術的権限のみを付与します。単語のエクスポートやアカウント削除はいつでも行えます。'
      ]
    },
    {
      id: 'terms-section-6',
      title: '6. 自動字幕とダイヤクレジット',
      paragraphs: [
        '字幕のない動画では、Gladiaの音声認識を使って字幕を生成できます。',
        '字幕生成には動画の長さに応じたダイヤクレジットを消費します。無料プランには毎月の枠があり、有料プランでは上限と対応動画時間が拡大します。',
        'ダイヤクレジットは文字起こし処理専用であり、現金価値・換金・他アカウントへの譲渡はできません。'
      ]
    },
    {
      id: 'terms-section-7',
      title: '7. 有料プランと決済',
      paragraphs: [
        '任意の有料プラン（Pro・Premium）では、追加クレジット、長尺動画の文字起こし、カスタマイズ機能を利用できます。',
        '決済はPayOS・Google Play・App Storeなどの決済事業者が処理します。Vocaはカード番号や銀行情報を保存しません。',
        '料金は購入画面に表示されます。決済や返金に関するご相談はサポートまでご連絡ください。'
      ]
    },
    {
      id: 'terms-section-8',
      title: '8. 禁止事項',
      paragraphs: ['Vocaの利用にあたり、次の行為を禁止します。'],
      bullets: [
        { text: '許可なく自動ツールで字幕・辞書データ・ユーザー情報を収集すること。' },
        { text: 'Cloudflare Turnstileやレート制限、認証を回避・改ざんすること。' },
        { text: '過度なリクエストで辞書・文字起こしAPIに負荷をかけること。' },
        { text: 'バックエンドのリバースエンジニアリングや不正コピー。' },
        { text: '法令に違反する目的での利用。' }
      ]
    },
    {
      id: 'terms-section-9',
      title: '9. 利用停止と退会',
      paragraphs: [
        '規約違反や不正なスクレイピング、他ユーザーへの妨害が確認された場合、アカウントを停止または削除することがあります。',
        'いつでも利用を中止でき、設定画面またはサポートへの連絡でクラウドアカウントと同期データを削除できます。'
      ]
    },
    {
      id: 'terms-section-10',
      title: '10. 免責事項',
      paragraphs: [
        'Vocaは現状有姿で提供されます。辞書の意味、形態素解析、機械翻訳の完全な正確性を保証するものではありません。',
        '適用法で認められる最大限の範囲で、Vocaおよび開発者は本サービスの利用に伴う間接的・付随的損害について責任を負いません。'
      ]
    },
    {
      id: 'terms-section-11',
      title: '11. お問い合わせ',
      contactPrefix: '本規約やデータに関するご質問はこちらまで：'
    }
  ],
  ko: [
    {
      id: 'terms-section-1',
      title: '1. 약관 동의',
      paragraphs: [
        'Voca(voca.study 및 모바일 앱)에 접속하거나 이용하면 본 이용약관에 동의하게 됩니다. 동의하지 않으면 서비스를 이용하지 마세요.',
        '본 약관은 모든 방문자, 게스트, 가입 회원 및 유료 구독자에게 적용됩니다.'
      ]
    },
    {
      id: 'terms-section-2',
      title: '2. 제공 서비스',
      paragraphs: [
        'Voca는 일본어, 중국어, 한국어, 영어, 베트남어 학습자를 위한 언어 학습 앱입니다.'
      ],
      bullets: [
        { text: '후리가나, 병음, 로마자 발음 가이드가 포함된 인터랙티브 이중 자막.' },
        { text: '오픈 사전 데이터 기반의 원터치 단어 뜻 및 문법 설명.' },
        { text: '간격 반복 플래시카드 복습.' },
        { text: '자막이 없는 영상을 위한 자동 음성 인식 자막 생성.' },
        { text: '오프라인 우선 로컬 저장 및 선택적 Supabase 클라우드 동기화.' }
      ]
    },
    {
      id: 'terms-section-3',
      title: '3. YouTube 콘텐츠 및 임베드 재생',
      paragraphs: [
        'Voca는 YouTube 공식 임베드 플레이어와 YouTube API Services를 통해 YouTube 서버에서 직접 영상을 재생합니다.'
      ],
      youtubeNotice: {
        before: 'Voca에서 YouTube 영상을 시청하면 ',
        youtubeTermsLabel: 'YouTube 서비스 약관',
        middle: '에 동의하고 ',
        googlePrivacyLabel: 'Google 개인정보 처리방침',
        after: '을 확인한 것으로 간주됩니다.'
      },
      afterParagraphs: [
        '영상 파일 미보관: Voca는 저작권이 있는 영상이나 음성을 다운로드, 저장, 변환 또는 재배포하지 않습니다. 모든 권리는 원작자와 저작권자에게 있습니다.',
        '재생 가능 여부: 영상이 YouTube에서 삭제, 비공개 전환 또는 지역 제한되면 Voca에서도 즉시 재생할 수 없습니다.'
      ]
    },
    {
      id: 'terms-section-4',
      title: '4. 계정 및 로그인',
      paragraphs: [
        '계정 없이 게스트로 이용할 수 있습니다. 게스트 모드에서는 저장한 단어, 시청 기록, 학습 진도가 내 기기에만 저장됩니다.',
        'Google로 로그인하면 Supabase Auth로 인증되며, 기기 간 단어장·스트릭·재생목록 동기화를 위해 기본 프로필(Google ID, 이름, 이메일, 프로필 사진)을 전달받습니다.',
        '계정 보안 관리 책임은 사용자에게 있으며, 만 13세 이상(또는 거주 지역의 디지털 동의 연령 이상)만 가입할 수 있습니다.'
      ]
    },
    {
      id: 'terms-section-5',
      title: '5. 데이터 소유권',
      paragraphs: [
        '저장한 단어, 직접 입력한 뜻, 태그, 메모, 재생목록 등 사용자가 만든 학습 콘텐츠의 소유권은 사용자에게 있습니다.',
        'Voca는 해당 데이터를 저장·백업·동기화하는 데 필요한 기술적 권한만 사용합니다. 언제든 단어를 내보내거나 계정을 삭제할 수 있습니다.'
      ]
    },
    {
      id: 'terms-section-6',
      title: '6. 자동 자막 및 다이아몬드 크레딧',
      paragraphs: [
        '자막이 없는 영상에서는 Gladia 음성 인식으로 자동 자막을 생성할 수 있습니다.',
        '자막 생성 시 영상 길이에 따라 다이아몬드 크레딧이 차감됩니다. 무료 계정은 매월 기본 한도가 제공되며 유료 플랜은 더 높은 한도와 긴 영상 지원을 제공합니다.',
        '다이아몬드 크레딧은 자막 처리 전용이며 현금 가치가 없고 환불·계정 간 양도가 불가합니다.'
      ]
    },
    {
      id: 'terms-section-7',
      title: '7. 유료 플랜 및 결제',
      paragraphs: [
        '선택적 유료 플랜(Pro, Premium)은 추가 크레딧, 긴 영상 자막 생성 및 꾸미기 기능을 제공합니다.',
        '결제는 PayOS, Google Play, App Store 등 검증된 결제 수단으로 처리되며 Voca는 카드 번호나 금융 비밀번호를 저장하지 않습니다.',
        '결제 금액은 구매 시점에 표시됩니다. 결제 오류나 환불 문의는 지원팀으로 연락해 주세요.'
      ]
    },
    {
      id: 'terms-section-8',
      title: '8. 허용되는 이용',
      paragraphs: ['Voca를 이용할 때 다음 행위는 금지됩니다.'],
      bullets: [
        { text: '사전 허가 없이 자동화 도구로 자막, 사전 데이터, 사용자 목록을 대량 수집하는 행위.' },
        { text: 'Cloudflare Turnstile, 속도 제한, 계정 인증을 우회하거나 조작하는 행위.' },
        { text: '과도한 요청으로 서비스 장애를 유발하는 행위.' },
        { text: '백엔드 인프라를 역공학하거나 무단 복제하는 행위.' },
        { text: '법령에 위반되는 목적으로 사용하는 행위.' }
      ]
    },
    {
      id: 'terms-section-9',
      title: '9. 이용 정지 및 탈퇴',
      paragraphs: [
        '약관 위반, 무단 크롤링 또는 다른 사용자의 이용을 방해하는 계정은 정지되거나 해지될 수 있습니다.',
        '언제든 이용을 중단할 수 있으며 설정 또는 지원팀 문의를 통해 클라우드 계정과 동기화된 데이터를 삭제할 수 있습니다.'
      ]
    },
    {
      id: 'terms-section-10',
      title: '10. 면책 및 책임 제한',
      paragraphs: [
        'Voca는 "있는 그대로" 제공되며, 모든 사전 뜻·형태소 분석·기계 번역에 오류가 없음을 보증하지 않습니다.',
        '관련 법령이 허용하는 최대 범위 내에서 Voca와 개발자는 서비스 이용으로 인한 간접적·부수적 손해에 대해 책임을 지지 않습니다.'
      ]
    },
    {
      id: 'terms-section-11',
      title: '11. 문의',
      contactPrefix: '약관이나 데이터에 대해 궁금한 점이 있다면 이메일로 연락해 주세요: '
    }
  ],
  zh: [
    {
      id: 'terms-section-1',
      title: '1. 接受条款',
      paragraphs: [
        '访问或使用 Voca（包括 voca.study 及移动客户端）即表示你同意本服务条款。如果你不同意，请停止使用。',
        '本条款适用于所有访客、未登录用户、注册用户及订阅会员。'
      ]
    },
    {
      id: 'terms-section-2',
      title: '2. Voca 提供的服务',
      paragraphs: [
        'Voca 是一款面向日语、中文、韩语、英语和越南语学习者的语言学习应用，提供：'
      ],
      bullets: [
        { text: '带读音标注（假名、拼音与罗马音）的互动双语字幕。' },
        { text: '基于开放词典资源的点词释义与语法说明。' },
        { text: '用于生词复习的间隔重复闪卡。' },
        { text: '针对无字幕视频的自动语音转字幕功能。' },
        { text: '离线优先本地存储与可选的 Supabase 云同步。' }
      ]
    },
    {
      id: 'terms-section-3',
      title: '3. YouTube 内容与嵌入式播放',
      paragraphs: [
        'Voca 使用 YouTube 官方嵌入式播放器和 YouTube API Services 直接从 YouTube 服务器播放音视频。'
      ],
      youtubeNotice: {
        before: '在 Voca 中观看 YouTube 视频即表示你同时同意 ',
        youtubeTermsLabel: 'YouTube 服务条款',
        middle: ' 并知晓 ',
        googlePrivacyLabel: 'Google 隐私政策',
        after: '。'
      },
      afterParagraphs: [
        '不托管视频文件：Voca 不会下载、存储、转换或分发任何受版权保护的音视频内容。所有权利仍归原 YouTube 创作者和版权方所有。',
        '可用性：播放取决于创作者设置和 YouTube 状态。如果视频在 YouTube 上被删除、设为私享或受地区限制，在 Voca 中也会停止播放。'
      ]
    },
    {
      id: 'terms-section-4',
      title: '4. 账号与登录',
      paragraphs: [
        '你可以不注册账号直接以访客身份使用 Voca。访客模式下，你保存的生词、观看记录和学习进度仅存在当前设备中。',
        '选择 Google 登录时，认证由 Supabase Auth 处理。我们会获取你的基础资料（Google 用户 ID、昵称、邮箱和头像），用于在你的多台设备间同步生词、连续学习天数和播放列表。',
        '请妥善保管你的账号，注册账号需年满 13 周岁（或达到你所在地区的数字同意年龄）。'
      ]
    },
    {
      id: 'terms-section-5',
      title: '5. 你的数据与所有权',
      paragraphs: [
        '你对你创建的学习内容拥有完整所有权，包括收藏的生词、自定义释义、标签、笔记和播放列表。',
        '你仅授予 Voca 存储、备份并将这些数据同步回你本人设备所需的技术权限。你可以随时导出词表或删除账号。'
      ]
    },
    {
      id: 'terms-section-6',
      title: '6. 自动字幕与钻石点数',
      paragraphs: [
        '当视频缺少人工字幕时，Voca 可使用 Gladia 语音识别生成字幕。',
        '生成字幕会按视频时长消耗钻石点数。免费账号享有每月额度，付费方案提供更高额度与更长视频支持。',
        '钻石点数仅用于支付转写处理成本，无现金价值，不可兑换货币，也不可在账号间转移。'
      ]
    },
    {
      id: 'terms-section-7',
      title: '7. 付费方案与计费',
      paragraphs: [
        '可选的付费方案（Pro 与 Premium）提供更多钻石点数、更长视频转写及个性化功能。',
        '支付由受信任的支付服务商（如 PayOS、Google Play 或 App Store）处理。Voca 不会查看或保存你的银行卡号或密码。',
        '价格以结账页面显示为准。如遇扣费问题或需要退款协助，请联系支持邮箱。'
      ]
    },
    {
      id: 'terms-section-8',
      title: '8. 合理使用规则',
      paragraphs: ['使用 Voca 时，你同意不会：'],
      bullets: [
        { text: '未经许可使用自动化工具批量抓取字幕、词典数据或用户列表。' },
        { text: '绕过或篡改 Cloudflare Turnstile 验证、频率限制或身份认证。' },
        { text: '发送异常高并发请求以破坏服务运行。' },
        { text: '对后端基础设施进行逆向工程或非法复制。' },
        { text: '将 Voca 用于任何违法用途。' }
      ]
    },
    {
      id: 'terms-section-9',
      title: '9. 暂停与注销账号',
      paragraphs: [
        '对于违反本条款、恶意抓取或干扰他人使用的账号，我们保留暂停或终止访问的权利。',
        '你可以随时停止使用 Voca，并在设置中或通过邮件申请删除云端账号及相关学习数据。'
      ]
    },
    {
      id: 'terms-section-10',
      title: '10. 免责声明与责任限制',
      paragraphs: [
        'Voca 按“现状”和“可用”基础提供，不作任何明示或暗示保证。我们无法保证每条词典释义、分词或机器翻译完全无误。',
        '在适用法律允许的最大范围内，Voca 及其开发者不对因使用本服务产生的任何间接、附带或后果性损失承担责任。'
      ]
    },
    {
      id: 'terms-section-11',
      title: '11. 联系我们',
      contactPrefix: '对这些条款或你的数据有疑问？请发邮件至 '
    }
  ]
};

export const PRIVACY_SECTIONS: Record<UILanguage, readonly LegalSection[]> = {
  en: [
    {
      id: 'privacy-section-1',
      title: '1. Privacy Principles',
      paragraphs: [
        'Voca is built offline-first. We collect only what is needed to run the app, schedule your reviews, and sync your study decks across your devices.',
        'Your study data is yours. We do not sell your personal data or share it with data brokers.'
      ]
    },
    {
      id: 'privacy-section-2',
      title: '2. Information We Collect',
      paragraphs: ['Depending on how you use Voca, we process:'],
      bullets: [
        { lead: 'Account details (when signed in):', text: 'If you sign in with Google, Supabase Auth gives us your Google user ID, email address, display name, and avatar URL.' },
        { lead: 'Study & vocabulary data:', text: 'Words you save, definitions, custom notes, review intervals, watch history timestamps, and custom playlists.' },
        { lead: 'Progress records:', text: 'Daily streaks, study XP, level progress, and completed milestones.' },
        { lead: 'Technical diagnostics:', text: 'Browser user agent for responsive layout, Cloudflare Turnstile tokens for bot protection, and approximate country/region from Cloudflare Edge headers to pick a default interface language (never GPS coordinates).' },
        { lead: 'Guest mode data:', text: 'Without signing in, all study data stays locally in your browser (IndexedDB and LocalStorage) and is never sent to our database.' }
      ]
    },
    {
      id: 'privacy-section-3',
      title: '3. How We Use Your Information',
      paragraphs: ['We use your information only to:'],
      bullets: [
        { text: 'Run and maintain Voca.' },
        { text: 'Sync your saved words, watch history, and decks across your phones, tablets, and computers.' },
        { text: 'Schedule flashcard reviews so you see words before you forget them.' },
        { text: 'Track Diamond credit balances for automatic subtitle generation.' },
        { text: 'Protect the service against bots, scraping, and abuse.' }
      ],
      callout: 'We do not sell, rent, or share your personal data with ad networks, and we do not use your transcripts or saved words to train public AI models.'
    },
    {
      id: 'privacy-section-4',
      title: '4. How Data Is Stored & Protected',
      bullets: [
        { lead: 'On your device:', text: 'Cached dictionary lookups, subtitle segments, and local review history live in IndexedDB and LocalStorage.' },
        { lead: 'Cloud database (Supabase PostgreSQL):', text: 'Synced accounts are stored in Supabase PostgreSQL protected by Row Level Security (RLS) so only your signed-in account can read or write your data.' },
        { lead: 'Edge caching (Cloudflare):', text: 'Public video metadata, static dictionaries, and shared subtitle caches are served via Cloudflare D1, KV, and R2 for fast loading.' },
        { lead: 'Encryption:', text: 'All traffic between your device and Voca is encrypted in transit over HTTPS / TLS 1.3.' }
      ]
    },
    {
      id: 'privacy-section-5',
      title: '5. Third-Party Services',
      paragraphs: ['Voca uses the following infrastructure providers:'],
      bullets: [
        { lead: 'Google & YouTube:', text: 'Google sign-in and embedded YouTube playback, subject to Google\'s Privacy Policy.' },
        { lead: 'Supabase:', text: 'Cloud database hosting, authentication, and Row Level Security.' },
        { lead: 'Gladia:', text: 'Speech-to-text transcription when you request auto subtitles. Audio is processed to build subtitle cues and is not kept for model training.' },
        { lead: 'Cloudflare:', text: 'Edge CDN, DDoS protection, and Turnstile bot checks.' },
        { lead: 'Payment providers (PayOS, Google Play, Apple):', text: 'Handle paid plan checkout directly. Voca never stores card numbers or banking credentials.' }
      ]
    },
    {
      id: 'privacy-section-6',
      title: '6. Cookies & Browser Storage',
      paragraphs: ['Voca uses browser storage and essential session cookies only for core features:'],
      bullets: [
        { text: 'Keeping you signed in across refreshes.' },
        { text: 'Remembering your interface language, learning language, and reading-guide settings.' },
        { text: 'Saving your theme preference.' },
        { text: 'Caching flashcards and dictionary results for offline study.' }
      ],
      afterParagraphs: ['We do not use advertising cookies, social tracking pixels, or cross-site trackers.']
    },
    {
      id: 'privacy-section-7',
      title: '7. Your Rights & Data Control',
      paragraphs: ['You stay in full control of your study data:'],
      bullets: [
        { lead: 'Export:', text: 'Export your saved words from your vocabulary list at any time.' },
        { lead: 'Account & data deletion:', text: 'Delete your cloud account and all synced records from settings or by emailing support.' },
        { lead: 'Local reset:', text: 'Clear offline study data anytime by clearing your browser site data.' }
      ]
    },
    {
      id: 'privacy-section-8',
      title: '8. Children\'s Privacy',
      paragraphs: [
        'Voca is not directed to children under 13. We do not knowingly collect personal information from children under 13. If you believe a child provided personal data, email us and we will delete it promptly.'
      ]
    },
    {
      id: 'privacy-section-9',
      title: '9. Changes to This Policy',
      paragraphs: [
        'We may update this Privacy Policy when the app or legal requirements change. When we do, we will update the date at the top of this page.'
      ]
    },
    {
      id: 'privacy-section-10',
      title: '10. Contact Us',
      contactPrefix: 'Questions about privacy or your personal data? Email us at '
    }
  ],
  vi: [
    {
      id: 'privacy-section-1',
      title: '1. Nguyên tắc bảo mật',
      paragraphs: [
        'Voca được xây dựng ưu tiên ngoại tuyến. Chúng tôi chỉ thu thập dữ liệu cần thiết để vận hành ứng dụng, lên lịch ôn tập và đồng bộ bộ thẻ giữa các thiết bị của bạn.',
        'Dữ liệu học tập thuộc về bạn. Chúng tôi không bán dữ liệu cá nhân hay chia sẻ với bên môi giới dữ liệu.'
      ]
    },
    {
      id: 'privacy-section-2',
      title: '2. Thông tin chúng tôi thu thập',
      paragraphs: ['Tùy theo cách bạn dùng Voca, chúng tôi xử lý:'],
      bullets: [
        { lead: 'Thông tin tài khoản (khi đăng nhập):', text: 'Khi đăng nhập bằng Google, Supabase Auth cung cấp ID Google, địa chỉ email, tên hiển thị và đường dẫn ảnh đại diện.' },
        { lead: 'Dữ liệu học tập & từ vựng:', text: 'Từ bạn đã lưu, định nghĩa, ghi chú riêng, lịch ôn thẻ nhớ, mốc lịch sử xem và danh sách phát.' },
        { lead: 'Tiến độ học tập:', text: 'Chuỗi ngày học, điểm XP, cấp độ và các cột mốc đã đạt.' },
        { lead: 'Thông tin kỹ thuật:', text: 'User agent của trình duyệt để hiển thị phù hợp, mã xác thực Cloudflare Turnstile chống bot và quốc gia/khu vực ước tính từ Cloudflare Edge để chọn ngôn ngữ mặc định (không bao giờ thu thập tọa độ GPS).' },
        { lead: 'Chế độ khách:', text: 'Khi không đăng nhập, mọi dữ liệu học chỉ lưu cục bộ trong trình duyệt (IndexedDB và LocalStorage) và không gửi lên cơ sở dữ liệu của chúng tôi.' }
      ]
    },
    {
      id: 'privacy-section-3',
      title: '3. Cách chúng tôi sử dụng thông tin',
      paragraphs: ['Chúng tôi chỉ dùng thông tin của bạn để:'],
      bullets: [
        { text: 'Vận hành và duy trì ứng dụng Voca.' },
        { text: 'Đồng bộ từ đã lưu, lịch sử xem và bộ thẻ giữa điện thoại, máy tính bảng và máy tính.' },
        { text: 'Lên lịch ôn thẻ nhớ trước khi bạn quên.' },
        { text: 'Quản lý số dư điểm Kim cương cho tính năng tạo phụ đề tự động.' },
        { text: 'Bảo vệ dịch vụ khỏi bot, thu thập dữ liệu trái phép và tấn công lạm dụng.' }
      ],
      callout: 'Chúng tôi không bán, cho thuê hay chia sẻ dữ liệu cá nhân với mạng quảng cáo, và không dùng phụ đề hay từ vựng của bạn để huấn luyện mô hình AI công khai.'
    },
    {
      id: 'privacy-section-4',
      title: '4. Lưu trữ & Bảo vệ dữ liệu',
      bullets: [
        { lead: 'Trên thiết bị của bạn:', text: 'Kết quả tra từ, đoạn phụ đề và lịch sử ôn tập cục bộ được lưu trong IndexedDB và LocalStorage.' },
        { lead: 'Cơ sở dữ liệu đám mây (Supabase PostgreSQL):', text: 'Tài khoản đồng bộ được bảo vệ bằng Row Level Security (RLS), đảm bảo chỉ tài khoản đã đăng nhập của bạn mới có thể đọc hoặc ghi dữ liệu của mình.' },
        { lead: 'Bộ nhớ đệm biên (Cloudflare):', text: 'Thông tin video công khai, từ điển tĩnh và bộ nhớ đệm phụ đề được phân phối qua Cloudflare D1, KV và R2 để tải nhanh.' },
        { lead: 'Mã hóa:', text: 'Toàn bộ kết nối giữa thiết bị của bạn và Voca được mã hóa bằng HTTPS / TLS 1.3.' }
      ]
    },
    {
      id: 'privacy-section-5',
      title: '5. Dịch vụ bên thứ ba',
      paragraphs: ['Voca sử dụng các nhà cung cấp hạ tầng sau:'],
      bullets: [
        { lead: 'Google & YouTube:', text: 'Đăng nhập Google và phát video YouTube nhúng, tuân theo Chính sách bảo mật của Google.' },
        { lead: 'Supabase:', text: 'Lưu trữ cơ sở dữ liệu đám mây, xác thực và bảo mật mức hàng (RLS).' },
        { lead: 'Gladia:', text: 'Nhận diện giọng nói khi bạn yêu cầu tạo phụ đề tự động. Âm thanh chỉ được xử lý để tạo phụ đề và không giữ lại để huấn luyện mô hình.' },
        { lead: 'Cloudflare:', text: 'Mạng phân phối CDN, chống DDoS và xác thực chống bot Turnstile.' },
        { lead: 'Cổng thanh toán (PayOS, Google Play, Apple):', text: 'Xử lý thanh toán trực tiếp. Voca không lưu số thẻ hay thông tin ngân hàng.' }
      ]
    },
    {
      id: 'privacy-section-6',
      title: '6. Cookie & Bộ nhớ trình duyệt',
      paragraphs: ['Voca chỉ dùng bộ nhớ trình duyệt và cookie phiên thiết yếu cho các chức năng cốt lõi:'],
      bullets: [
        { text: 'Giữ trạng thái đăng nhập khi tải lại trang.' },
        { text: 'Ghi nhớ ngôn ngữ giao diện, ngôn ngữ đang học và kiểu hiển thị phiên âm.' },
        { text: 'Lưu tùy chọn giao diện.' },
        { text: 'Lưu đệm thẻ nhớ và từ điển để học ngoại tuyến.' }
      ],
      afterParagraphs: ['Chúng tôi không dùng cookie quảng cáo, pixel mạng xã hội hay công cụ theo dõi xuyên trang.']
    },
    {
      id: 'privacy-section-7',
      title: '7. Quyền của bạn & Kiểm soát dữ liệu',
      paragraphs: ['Bạn toàn quyền kiểm soát dữ liệu học tập của mình:'],
      bullets: [
        { lead: 'Xuất dữ liệu:', text: 'Xuất danh sách từ vựng đã lưu bất cứ lúc nào.' },
        { lead: 'Xóa tài khoản & dữ liệu:', text: 'Xóa tài khoản đám mây cùng toàn bộ bản ghi đồng bộ trong cài đặt hoặc bằng cách gửi email hỗ trợ.' },
        { lead: 'Xóa dữ liệu cục bộ:', text: 'Xóa dữ liệu ngoại tuyến bất cứ lúc nào bằng cách xóa dữ liệu trang web của trình duyệt.' }
      ]
    },
    {
      id: 'privacy-section-8',
      title: '8. Quyền riêng tư của trẻ em',
      paragraphs: [
        'Voca không hướng tới trẻ em dưới 13 tuổi và không cố ý thu thập dữ liệu cá nhân từ trẻ em dưới 13 tuổi. Nếu bạn cho rằng trẻ đã gửi thông tin cá nhân, hãy gửi email để chúng tôi xóa ngay.'
      ]
    },
    {
      id: 'privacy-section-9',
      title: '9. Thay đổi chính sách',
      paragraphs: [
        'Chúng tôi có thể cập nhật Chính sách bảo mật này khi ứng dụng hoặc yêu cầu pháp lý thay đổi. Khi cập nhật, ngày sửa đổi ở đầu trang sẽ được điều chỉnh tương ứng.'
      ]
    },
    {
      id: 'privacy-section-10',
      title: '10. Liên hệ',
      contactPrefix: 'Có thắc mắc về quyền riêng tư hoặc dữ liệu cá nhân? Gửi email đến '
    }
  ],
  ja: [
    {
      id: 'privacy-section-1',
      title: '1. プライバシーの基本方針',
      paragraphs: [
        'Vocaはオフライン優先で設計されています。アプリの動作、復習スケジュール管理、端末間の同期に必要な最小限の情報のみを扱います。',
        '学習データはあなたのものです。個人データの販売やデータブローカーへの提供は行いません。'
      ]
    },
    {
      id: 'privacy-section-2',
      title: '2. 取得する情報',
      paragraphs: ['利用状況に応じて次の情報を処理します。'],
      bullets: [
        { lead: 'アカウント情報（ログイン時）：', text: 'Googleログイン時にSupabase AuthからGoogle ID、メールアドレス、表示名、アイコンURLを取得します。' },
        { lead: '学習・単語データ：', text: '保存した単語、意味、メモ、復習間隔、視聴履歴の再生位置、プレイリスト。' },
        { lead: '進捗記録：', text: '連続学習日数、XP、レベル、達成した実績。' },
        { lead: '技術情報：', text: '画面調整用のブラウザUser-Agent、ボット対策のCloudflare Turnstileトークン、初期言語判定用の概算国・地域情報（GPS位置情報は取得しません）。' },
        { lead: 'ゲストデータ：', text: '未ログイン時の学習データはすべて端末内（IndexedDB / LocalStorage）にのみ保存され、サーバーには送信されません。' }
      ]
    },
    {
      id: 'privacy-section-3',
      title: '3. 情報の利用目的',
      paragraphs: ['取得した情報は次の目的のみに使用します。'],
      bullets: [
        { text: 'Vocaの提供および維持。' },
        { text: 'スマホ・タブレット・PC間での単語帳・視聴履歴・デッキ同期。' },
        { text: '忘れる前に復習するためのフラッシュカード間隔計算。' },
        { text: '自動字幕生成用のダイヤクレジット残高管理。' },
        { text: 'ボット・不正スクレイピング・障害攻撃からの保護。' }
      ],
      callout: '個人データを広告ネットワークに販売・共有することはありません。また、あなたの字幕や保存単語を公開AIモデルの学習に使用することもありません。'
    },
    {
      id: 'privacy-section-4',
      title: '4. データの保管と保護',
      bullets: [
        { lead: '端末内保存：', text: '辞書のキャッシュ、字幕データ、ローカル復習履歴はIndexedDBおよびLocalStorageに保存されます。' },
        { lead: 'クラウドDB（Supabase PostgreSQL）：', text: '同期データはRow Level Security（RLS）で保護され、ログイン中の本人アカウントのみ読み書きできます。' },
        { lead: 'エッジキャッシュ（Cloudflare）：', text: '公開動画のメタデータや静的辞書、共有字幕キャッシュはCloudflare D1 / KV / R2で高速配信されます。' },
        { lead: '暗号化：', text: '端末とVoca間の通信はすべてHTTPS / TLS 1.3で暗号化されます。' }
      ]
    },
    {
      id: 'privacy-section-5',
      title: '5. 第三者サービス',
      paragraphs: ['Vocaは次のインフラサービスを利用しています。'],
      bullets: [
        { lead: 'Google & YouTube：', text: 'GoogleログインおよびYouTube埋め込み再生（Googleプライバシーポリシーが適用されます）。' },
        { lead: 'Supabase：', text: 'クラウドデータベース、認証、Row Level Security管理。' },
        { lead: 'Gladia：', text: '自動字幕リクエスト時の音声文字起こし。音声は字幕生成のためだけに処理され、モデル学習には保持されません。' },
        { lead: 'Cloudflare：', text: 'CDN、DDoS対策、Turnstileボット保護。' },
        { lead: '決済事業者（PayOS / Google Play / Apple）：', text: '有料プランの決済を直接処理します。Vocaはカード番号等を保存しません。' }
      ]
    },
    {
      id: 'privacy-section-6',
      title: '6. Cookieとブラウザストレージ',
      paragraphs: ['Vocaは基本機能のためにのみブラウザストレージと必須セッションCookieを使用します。'],
      bullets: [
        { text: 'ページ再読み込み時のログイン状態維持。' },
        { text: '表示言語・学習言語・ふりがな等の表示設定の保存。' },
        { text: 'テーマ設定の保存。' },
        { text: 'オフライン学習用のカード・辞書キャッシュ。' }
      ],
      afterParagraphs: ['広告Cookie、SNSトラッキングピクセル、クロスサイト追跡スクリプトは使用しません。']
    },
    {
      id: 'privacy-section-7',
      title: '7. ユーザーの権利とデータ管理',
      paragraphs: ['学習データはいつでも自分で管理できます。'],
      bullets: [
        { lead: 'エクスポート：', text: '単語帳からいつでも保存した単語を書き出せます。' },
        { lead: 'アカウントとデータの削除：', text: '設定画面またはサポートへの連絡でクラウドアカウントと全同期データを完全削除できます。' },
        { lead: 'ローカル初期化：', text: 'ブラウザのサイトデータを削除することでオフラインデータを消去できます。' }
      ]
    },
    {
      id: 'privacy-section-8',
      title: '8. 子どものプライバシー',
      paragraphs: [
        'Vocaは13歳未満の子どもを対象としておらず、意図的に個人情報を収集しません。該当する情報がある場合はご連絡いただければ速やかに削除します。'
      ]
    },
    {
      id: 'privacy-section-9',
      title: '9. ポリシーの変更',
      paragraphs: [
        'アプリの変更や法令に応じて本ポリシーを更新する場合があります。更新時はページ上部の更新日を変更します。'
      ]
    },
    {
      id: 'privacy-section-10',
      title: '10. お問い合わせ',
      contactPrefix: 'プライバシーや個人データに関するお問い合わせはこちら：'
    }
  ],
  ko: [
    {
      id: 'privacy-section-1',
      title: '1. 개인정보 보호 원칙',
      paragraphs: [
        'Voca는 오프라인 우선 구조로 설계되었습니다. 앱 운영, 복습 일정 계산 및 기기 간 동기화에 꼭 필요한 정보만 수집합니다.',
        '학습 데이터는 사용자 소유입니다. 개인정보를 판매하거나 데이터 브로커와 공유하지 않습니다.'
      ]
    },
    {
      id: 'privacy-section-2',
      title: '2. 수집하는 정보',
      paragraphs: ['이용 방식에 따라 다음 정보를 처리합니다.'],
      bullets: [
        { lead: '계정 정보(로그인 시):', text: 'Google 로그인 시 Supabase Auth를 통해 Google ID, 이메일, 표시 이름, 프로필 이미지 URL을 전달받습니다.' },
        { lead: '학습 및 단어 데이터:', text: '저장한 단어, 뜻, 메모, 복습 간격, 시청 기록 타임스탬프 및 재생목록.' },
        { lead: '학습 진도 기록:', text: '연속 학습 스트릭, XP, 레벨 및 달성한 마일스톤.' },
        { lead: '기술 진단 정보:', text: '화면 레이아웃용 브라우저 User-Agent, 봇 방지용 Cloudflare Turnstile 토큰, 기본 언어 설정용 대략적 국가/지역(GPS 위치는 수집하지 않음).' },
        { lead: '게스트 모드 데이터:', text: '로그인하지 않으면 모든 학습 데이터가 브라우저(IndexedDB 및 LocalStorage)에만 저장되며 서버로 전송되지 않습니다.' }
      ]
    },
    {
      id: 'privacy-section-3',
      title: '3. 정보 이용 목적',
      paragraphs: ['수집한 정보는 다음 목적에만 사용합니다.'],
      bullets: [
        { text: 'Voca 서비스 제공 및 유지.' },
        { text: '휴대폰, 태블릿, PC 간 단어장·시청 기록·플래시카드 동기화.' },
        { text: '잊기 전에 복습할 수 있도록 플래시카드 일정 계산.' },
        { text: '자동 자막 생성용 다이아몬드 크레딧 잔액 관리.' },
        { text: '봇, 무단 크롤링 및 악용으로부터 서비스 보호.' }
      ],
      callout: '개인정보를 광고 네트워크에 판매·대여·공유하지 않으며, 사용자의 자막이나 저장 단어를 공개 AI 모델 학습에 사용하지 않습니다.'
    },
    {
      id: 'privacy-section-4',
      title: '4. 데이터 저장 및 보호',
      bullets: [
        { lead: '기기 내 저장:', text: '캐시된 사전 결과, 자막 구간, 로컬 복습 기록은 IndexedDB와 LocalStorage에 저장됩니다.' },
        { lead: '클라우드 데이터베이스(Supabase PostgreSQL):', text: '동기화 계정은 Row Level Security(RLS)로 보호되어 로그인한 본인 계정만 데이터를 읽고 쓸 수 있습니다.' },
        { lead: '엣지 캐싱(Cloudflare):', text: '공개 영상 메타데이터, 정적 사전, 공유 자막 캐시는 빠른 로딩을 위해 Cloudflare D1, KV, R2로 제공됩니다.' },
        { lead: '암호화:', text: '기기와 Voca 간의 모든 통신은 HTTPS / TLS 1.3으로 암호화됩니다.' }
      ]
    },
    {
      id: 'privacy-section-5',
      title: '5. 제3자 서비스 제공자',
      paragraphs: ['Voca는 다음 인프라 서비스를 사용합니다.'],
      bullets: [
        { lead: 'Google & YouTube:', text: 'Google 로그인 및 YouTube 임베드 재생(Google 개인정보 처리방침 적용).' },
        { lead: 'Supabase:', text: '클라우드 데이터베이스 호스팅, 인증 및 Row Level Security.' },
        { lead: 'Gladia:', text: '자동 자막 요청 시 음성 인식 처리. 음성은 자막 생성에만 사용되며 모델 학습에 보관되지 않습니다.' },
        { lead: 'Cloudflare:', text: 'CDN, DDoS 방어 및 Turnstile 봇 차단.' },
        { lead: '결제 대행사(PayOS, Google Play, Apple):', text: '유료 플랜 결제를 직접 처리합니다. Voca는 카드 번호나 금융 정보를 저장하지 않습니다.' }
      ]
    },
    {
      id: 'privacy-section-6',
      title: '6. 쿠키 및 브라우저 저장소',
      paragraphs: ['Voca는 핵심 기능을 위해서만 브라우저 저장소와 필수 세션 쿠키를 사용합니다.'],
      bullets: [
        { text: '새로고침 후에도 로그인 상태 유지.' },
        { text: '인터페이스 언어, 학습 언어, 발음 표기 설정 기억.' },
        { text: '테마 설정 저장.' },
        { text: '오프라인 복습을 위한 플래시카드 및 사전 캐싱.' }
      ],
      afterParagraphs: ['광고 쿠키, 소셜 추적 픽셀, 사이트 간 추적 스크립트는 사용하지 않습니다.']
    },
    {
      id: 'privacy-section-7',
      title: '7. 이용자 권리 및 데이터 제어',
      paragraphs: ['학습 데이터는 언제든 직접 관리할 수 있습니다.'],
      bullets: [
        { lead: '내보내기:', text: '단어장에서 저장한 단어를 언제든 내보낼 수 있습니다.' },
        { lead: '계정 및 데이터 삭제:', text: '설정 또는 지원팀 이메일을 통해 클라우드 계정과 동기화된 모든 기록을 영구 삭제할 수 있습니다.' },
        { lead: '로컬 초기화:', text: '브라우저 사이트 데이터를 지워 오프라인 데이터를 언제든 초기화할 수 있습니다.' }
      ]
    },
    {
      id: 'privacy-section-8',
      title: '8. 아동의 개인정보',
      paragraphs: [
        'Voca는 만 13세 미만 아동을 대상으로 하지 않으며 의도적으로 개인정보를 수집하지 않습니다. 아동의 정보가 제공된 경우 이메일로 알려주시면 즉시 삭제합니다.'
      ]
    },
    {
      id: 'privacy-section-9',
      title: '9. 방침 변경',
      paragraphs: [
        '앱 기능이나 법적 요구 사항이 변경되면 본 방침을 수정할 수 있으며, 변경 시 페이지 상단의 업데이트 날짜를 갱신합니다.'
      ]
    },
    {
      id: 'privacy-section-10',
      title: '10. 문의',
      contactPrefix: '개인정보나 데이터에 대해 궁금한 점이 있다면 이메일로 연락해 주세요: '
    }
  ],
  zh: [
    {
      id: 'privacy-section-1',
      title: '1. 隐私原则',
      paragraphs: [
        'Voca 采用离线优先设计。我们仅收集运行应用、安排复习以及在你的设备间同步学习卡组所需的最少信息。',
        '你的学习数据归你所有。我们不会出售你的个人数据，也不会将其提供给数据经纪商。'
      ]
    },
    {
      id: 'privacy-section-2',
      title: '2. 我们收集的信息',
      paragraphs: ['根据你的使用方式，我们可能会处理：'],
      bullets: [
        { lead: '账号信息（登录时）：', text: '使用 Google 登录时，Supabase Auth 会提供你的 Google 用户 ID、邮箱、显示名称和头像链接。' },
        { lead: '学习与词汇数据：', text: '你保存的生词、释义、自定义笔记、复习间隔、观看时间戳及自定义播放列表。' },
        { lead: '进度记录：', text: '连续学习天数、学习 XP、等级进度和已达成的里程碑。' },
        { lead: '技术诊断信息：', text: '用于界面适配的浏览器 User-Agent、用于防机器人的 Cloudflare Turnstile 令牌，以及来自 Cloudflare Edge 的大致国家/地区（仅用于设置默认界面语言，绝不获取 GPS 定位）。' },
        { lead: '访客模式数据：', text: '未登录时，所有学习数据仅保存在你的浏览器本地（IndexedDB 与 LocalStorage），不会上传到我们的数据库。' }
      ]
    },
    {
      id: 'privacy-section-3',
      title: '3. 我们如何使用信息',
      paragraphs: ['我们仅将你的信息用于：'],
      bullets: [
        { text: '运行与维护 Voca。' },
        { text: '在你的手机、平板和电脑间同步生词、观看记录与卡组。' },
        { text: '安排闪卡复习时间，让你在遗忘前复习。' },
        { text: '管理自动字幕功能所需的钻石点数余额。' },
        { text: '防范机器人、恶意抓取和滥用攻击。' }
      ],
      callout: '我们不会向广告网络出售、出租或共享你的个人数据，也不会将你的字幕或生词用于训练公开 AI 模型。'
    },
    {
      id: 'privacy-section-4',
      title: '4. 数据存储与保护',
      bullets: [
        { lead: '本地设备存储：', text: '词典缓存、字幕片段和本地复习记录保存在 IndexedDB 与 LocalStorage 中。' },
        { lead: '云数据库（Supabase PostgreSQL）：', text: '同步账号的数据受行级安全策略（RLS）保护，只有你本人登录的账号可以读写。' },
        { lead: '边缘缓存（Cloudflare）：', text: '公开视频信息、静态词典和共享字幕通过 Cloudflare D1、KV 和 R2 加速分发。' },
        { lead: '传输加密：', text: '你的设备与 Voca 之间的所有通信均通过 HTTPS / TLS 1.3 加密。' }
      ]
    },
    {
      id: 'privacy-section-5',
      title: '5. 第三方服务商',
      paragraphs: ['Voca 使用以下基础设施服务：'],
      bullets: [
        { lead: 'Google 与 YouTube：', text: '提供 Google 登录和 YouTube 嵌入式播放，受 Google 隐私政策约束。' },
        { lead: 'Supabase：', text: '提供云数据库托管、身份认证与行级安全策略。' },
        { lead: 'Gladia：', text: '当你请求自动字幕时处理语音转写。音频仅用于生成字幕，不用于模型训练。' },
        { lead: 'Cloudflare：', text: '提供边缘 CDN、DDoS 防护与 Turnstile 人机验证。' },
        { lead: '支付服务商（PayOS、Google Play、Apple）：', text: '直接处理付费结账，Voca 不会保存银行卡号或支付密码。' }
      ]
    },
    {
      id: 'privacy-section-6',
      title: '6. Cookie 与浏览器存储',
      paragraphs: ['Voca 仅为核心功能使用浏览器存储和必要会话 Cookie：'],
      bullets: [
        { text: '刷新页面后保持登录状态。' },
        { text: '记住你的界面语言、学习语言和注音显示设置。' },
        { text: '保存主题偏好。' },
        { text: '缓存闪卡和词典结果以便离线学习。' }
      ],
      afterParagraphs: ['我们不使用广告 Cookie、社交追踪像素或跨站追踪脚本。']
    },
    {
      id: 'privacy-section-7',
      title: '7. 你的权利与数据控制',
      paragraphs: ['你始终掌控自己的学习数据：'],
      bullets: [
        { lead: '导出：', text: '随时从生词本导出你保存的词汇。' },
        { lead: '账号与数据删除：', text: '在设置中或发邮件给支持团队，永久删除你的云端账号及所有同步记录。' },
        { lead: '本地清除：', text: '随时通过清除浏览器站点数据清空离线学习记录。' }
      ]
    },
    {
      id: 'privacy-section-8',
      title: '8. 儿童隐私',
      paragraphs: [
        'Voca 不面向 13 岁以下儿童，也不会刻意收集 13 岁以下儿童的个人信息。如果你认为有儿童提交了个人数据，请发邮件告知，我们会及时删除。'
      ]
    },
    {
      id: 'privacy-section-9',
      title: '9. 政策更新',
      paragraphs: [
        '当应用或法律要求发生变化时，我们可能会更新本隐私政策，并同步更新页面顶部的日期。'
      ]
    },
    {
      id: 'privacy-section-10',
      title: '10. 联系我们',
      contactPrefix: '对隐私或个人数据有疑问？请发邮件至 '
    }
  ]
};

export interface LegalSidebarSummary {
  title: string;
  items: readonly { title: string; desc: string }[];
  contactTitle: string;
  contactBody: string;
}

export const TERMS_SIDEBAR: Record<UILanguage, LegalSidebarSummary> = {
  en: {
    title: 'Terms Summary',
    items: [
      { title: 'Video Playback', desc: "Videos play through YouTube's official player under YouTube's Terms of Service. Voca never stores or distributes video files." },
      { title: 'Your Study Data', desc: 'You own your saved words, custom definitions, and decks. We store them only to sync across your devices.' },
      { title: 'No Ad Trackers', desc: 'We do not sell your personal data or run third-party ad trackers.' },
      { title: 'Guest or Synced', desc: 'Study offline as a guest without an account, or sign in with Google to sync across devices.' }
    ],
    contactTitle: 'Questions?',
    contactBody: 'Email us anytime about these terms or your account.'
  },
  vi: {
    title: 'Tóm tắt điều khoản',
    items: [
      { title: 'Phát video', desc: 'Video phát qua trình phát chính thức của YouTube theo Điều khoản của YouTube. Voca không lưu trữ hay phân phối tệp video.' },
      { title: 'Dữ liệu học tập của bạn', desc: 'Bạn sở hữu từ vựng đã lưu, định nghĩa riêng và bộ thẻ. Chúng tôi chỉ lưu để đồng bộ giữa các thiết bị của bạn.' },
      { title: 'Không theo dõi quảng cáo', desc: 'Chúng tôi không bán dữ liệu cá nhân hay chạy mã theo dõi quảng cáo bên thứ ba.' },
      { title: 'Khách hoặc đồng bộ', desc: 'Học ngoại tuyến không cần tài khoản, hoặc đăng nhập bằng Google để đồng bộ giữa các thiết bị.' }
    ],
    contactTitle: 'Có câu hỏi?',
    contactBody: 'Gửi email cho chúng tôi bất cứ lúc nào về điều khoản hoặc tài khoản của bạn.'
  },
  ja: {
    title: '規約の要点',
    items: [
      { title: '動画の再生', desc: '動画はYouTube公式プレイヤーで再生され、YouTubeの利用規約が適用されます。Vocaは動画ファイルを保存・配布しません。' },
      { title: '学習データの所有権', desc: '保存した単語、カスタム定義、デッキはあなたのものです。端末間の同期のためだけに保存します。' },
      { title: '広告トラッキングなし', desc: '個人データの販売や第三者の広告トラッカーの実行は行いません。' },
      { title: 'ゲスト利用または同期', desc: 'アカウントなしでオフライン学習することも、Googleでログインして端末間で同期することもできます。' }
    ],
    contactTitle: 'ご質問ですか？',
    contactBody: '規約やアカウントについていつでもメールでお問い合わせください。'
  },
  ko: {
    title: '약관 요약',
    items: [
      { title: '영상 재생', desc: '영상은 YouTube 공식 플레이어로 재생되며 YouTube 약관이 적용됩니다. Voca는 영상 파일을 저장하거나 배포하지 않습니다.' },
      { title: '학습 데이터 소유권', desc: '저장한 단어, 직접 적은 뜻, 플래시카드 덱은 모두 사용자 소유이며 기기 간 동기화를 위해서만 저장됩니다.' },
      { title: '광고 추적 없음', desc: '개인정보를 판매하거나 제3자 광고 추적 스크립트를 실행하지 않습니다.' },
      { title: '게스트 또는 동기화', desc: '계정 없이 오프라인으로 학습하거나 Google로 로그인해 여러 기기에서 동기화할 수 있습니다.' }
    ],
    contactTitle: '문의가 있으신가요?',
    contactBody: '약관이나 계정에 대해 언제든 이메일로 문의해 주세요.'
  },
  zh: {
    title: '条款摘要',
    items: [
      { title: '视频播放', desc: '视频通过 YouTube 官方播放器播放并遵守 YouTube 服务条款。Voca 不会存储或分发视频文件。' },
      { title: '你的学习数据', desc: '你拥有自己保存的生词、自定义释义和卡组。我们仅用于在你自己的设备间同步。' },
      { title: '无广告追踪', desc: '我们不会出售你的个人数据，也不会运行第三方广告追踪脚本。' },
      { title: '访客或云同步', desc: '无需注册即可作为访客离线学习，或使用 Google 登录在多设备间同步。' }
    ],
    contactTitle: '有疑问？',
    contactBody: '关于这些条款或你的账号，随时发邮件联系我们。'
  }
};

export const PRIVACY_SIDEBAR: Record<UILanguage, LegalSidebarSummary> = {
  en: {
    title: 'Privacy at a Glance',
    items: [
      { title: 'No Ad Networks', desc: 'We do not track you across sites, sell your data, or run marketing pixels.' },
      { title: 'Offline Guest Mode', desc: 'Without an account, your flashcards, watch history, and word lists stay only on your device.' },
      { title: 'Protected Cloud Sync', desc: 'Signed-in accounts sync through Supabase with Row Level Security so only your account can read or write your data.' },
      { title: 'Full Data Control', desc: 'Export your word lists or request full deletion of your account and synced data anytime.' }
    ],
    contactTitle: 'Privacy questions?',
    contactBody: 'Email us anytime for data exports or account deletion.'
  },
  vi: {
    title: 'Tóm tắt bảo mật',
    items: [
      { title: 'Không mạng quảng cáo', desc: 'Chúng tôi không theo dõi bạn trên các trang web khác, không bán dữ liệu và không gắn pixel quảng cáo.' },
      { title: 'Chế độ khách ngoại tuyến', desc: 'Khi không đăng nhập, thẻ nhớ, lịch sử xem và danh sách từ chỉ nằm trên thiết bị của bạn.' },
      { title: 'Đồng bộ đám mây an toàn', desc: 'Tài khoản đã đăng nhập đồng bộ qua Supabase với Row Level Security để chỉ bạn mới truy cập được dữ liệu của mình.' },
      { title: 'Toàn quyền với dữ liệu', desc: 'Xuất danh sách từ vựng hoặc yêu cầu xóa toàn bộ tài khoản và dữ liệu đồng bộ bất cứ lúc nào.' }
    ],
    contactTitle: 'Thắc mắc về bảo mật?',
    contactBody: 'Gửi email cho chúng tôi bất cứ lúc nào để xuất dữ liệu hoặc xóa tài khoản.'
  },
  ja: {
    title: 'プライバシーの要点',
    items: [
      { title: '広告ネットワークなし', desc: '他サイトをまたぐ追跡、データの販売、マーケティングピクセルの設置は行いません。' },
      { title: 'オフラインのゲスト利用', desc: 'ログインしない場合、暗記カード・視聴履歴・単語帳はお使いの端末内だけに保存されます。' },
      { title: '保護されたクラウド同期', desc: 'ログイン済みのアカウントはRow Level Securityで保護されたSupabaseで同期され、本人以外は読み書きできません。' },
      { title: 'データの管理権', desc: 'いつでも単語帳をエクスポートしたり、アカウントと同期データの完全削除を依頼したりできます。' }
    ],
    contactTitle: 'プライバシーに関するご質問',
    contactBody: 'データのエクスポートやアカウント削除はいつでもメールでご連絡ください。'
  },
  ko: {
    title: '개인정보 요약',
    items: [
      { title: '광고 네트워크 없음', desc: '웹사이트 간 추적, 데이터 판매, 마케팅 픽셀을 사용하지 않습니다.' },
      { title: '오프라인 게스트 모드', desc: '로그인하지 않으면 플래시카드, 시청 기록, 단어장이 모두 내 기기에만 저장됩니다.' },
      { title: '안전한 클라우드 동기화', desc: '로그인한 계정은 Row Level Security가 적용된 Supabase로 동기화되어 본인 계정만 데이터에 접근할 수 있습니다.' },
      { title: '데이터 제어권', desc: '언제든 단어장을 내보내거나 계정과 동기화된 데이터의 완전 삭제를 요청할 수 있습니다.' }
    ],
    contactTitle: '개인정보 문의',
    contactBody: '데이터 내보내기나 계정 삭제는 언제든 이메일로 문의해 주세요.'
  },
  zh: {
    title: '隐私概览',
    items: [
      { title: '无广告网络', desc: '我们不跨站追踪你，不出售你的数据，也不使用营销像素。' },
      { title: '离线访客模式', desc: '不登录时，你的闪卡、观看记录和生词本仅保存在当前设备上。' },
      { title: '受保护的云同步', desc: '登录账号通过受行级安全策略（RLS）保护的 Supabase 同步，只有你本人可以读写数据。' },
      { title: '完全掌控数据', desc: '你可以随时导出词表，或申请彻底删除账号及所有同步记录。' }
    ],
    contactTitle: '隐私相关问题？',
    contactBody: '如需导出数据或删除账号，随时发邮件联系我们。'
  }
};
