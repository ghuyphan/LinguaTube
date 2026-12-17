-- Mode 2 (Read & Speak) recommended books catalog stored in Cloudflare D1 (VOCAB_DB).
-- Mirrors video_info: stores ONLY public catalog metadata + official public-domain links
-- + cover URLs (never prose). Update/add/remove books directly in D1 without code deploys.

CREATE TABLE IF NOT EXISTS recommended_books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT,
  language TEXT NOT NULL,
  level TEXT NOT NULL,
  category TEXT NOT NULL,
  source_label TEXT NOT NULL,
  source_url TEXT NOT NULL,
  cover_url TEXT NOT NULL DEFAULT '',
  starter_id TEXT,
  popularity INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_recommended_books_lang_pop
  ON recommended_books (language, popularity DESC, id ASC);

CREATE INDEX IF NOT EXISTS idx_recommended_books_lang_cat_level
  ON recommended_books (language, category, level, popularity DESC);

-- Remove any legacy non-public-domain entries if previously seeded
DELETE FROM recommended_books
WHERE id LIKE 'syosetu_%'
   OR id LIKE 'kakuyomu_%'
   OR id IN ('wikisource_ko_sonagi', 'wikisource_vi_demen', 'wikisource_zh_luotuo');

-- Seed 50 verified worldwide public-domain books (10 per language, all authors died <= 1955)
INSERT OR REPLACE INTO recommended_books
  (id, title, author, language, level, category, source_label, source_url, cover_url, starter_id, popularity)
VALUES
  -- Japanese (ja) — Aozora Bunko
  ('starter_ja_rashomon', '羅生門', '芥川龍之介', 'ja', 'N2', 'classic', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000879/files/127_15260.html', 'https://covers.openlibrary.org/b/id/661413-L.jpg', 'starter_ja_rashomon', 100),
  ('aozora_kokoro', 'こころ', '夏目漱石', 'ja', 'N2', 'classic', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000148/files/773_14560.html', 'https://covers.openlibrary.org/b/id/3970410-L.jpg', NULL, 98),
  ('aozora_hashire_melos', '走れメロス', '太宰治', 'ja', 'N3', 'classic', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000035/files/1567_14913.html', 'https://covers.openlibrary.org/b/id/15263408-L.jpg', NULL, 96),
  ('aozora_ningen_shikkaku', '人間失格', '太宰治', 'ja', 'N2', 'classic', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000035/files/301_14912.html', 'https://covers.openlibrary.org/b/id/13190147-L.jpg', NULL, 94),
  ('aozora_ginga', '銀河鉄道の夜', '宮沢賢治', 'ja', 'N3', 'fantasy', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000081/files/456_15050.html', 'https://covers.openlibrary.org/b/id/2129441-L.jpg', NULL, 92),
  ('aozora_chumon', '注文の多い料理店', '宮沢賢治', 'ja', 'N3', 'fantasy', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000081/files/43754_17659.html', 'https://covers.openlibrary.org/b/id/13835432-L.jpg', NULL, 90),
  ('starter_ja_wagahai_neko', '吾輩は猫である', '夏目漱石', 'ja', 'N1', 'classic', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000148/files/789_14547.html', 'https://upload.wikimedia.org/wikipedia/commons/d/d9/Ich_der_Kater_2.jpg', 'starter_ja_wagahai_neko', 88),
  ('aozora_botchan', '坊っちゃん', '夏目漱石', 'ja', 'N2', 'classic', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000148/files/752_14964.html', 'https://covers.openlibrary.org/b/id/15715335-L.jpg', NULL, 86),
  ('aozora_kumo_no_ito', '蜘蛛の糸', '芥川龍之介', 'ja', 'N3', 'fantasy', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000879/files/92_14545.html', 'https://covers.openlibrary.org/b/id/5381069-L.jpg', NULL, 84),
  ('aozora_gongitsune', 'ごん狐', '新美南吉', 'ja', 'N4', 'fantasy', 'Aozora Bunko', 'https://www.aozora.gr.jp/cards/000121/files/628_14895.html', 'https://covers.openlibrary.org/b/id/3369330-L.jpg', NULL, 82),

  -- Korean (ko) — Wikisource
  ('wikisource_ko_dongbaek', '동백꽃', '김유정', 'ko', 'TOPIK3', 'classic', 'Wikisource', 'https://ko.wikisource.org/wiki/%EB%8F%99%EB%B0%B1%EA%BD%83', 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e9/Camellia_japonica_NBG.jpg/500px-Camellia_japonica_NBG.jpg', NULL, 100),
  ('wikisource_ko_memil', '메밀꽃 필 무렵', '이효석', 'ko', 'TOPIK4', 'classic', 'Wikisource', 'https://ko.wikisource.org/wiki/%EB%A9%94%EB%B0%80%EA%BD%83_%ED%95%84_%EB%AC%B4%EB%A0%B5', 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/%EB%A9%94%EB%B0%80.JPG/500px-%EB%A9%94%EB%B0%80.JPG', NULL, 98),
  ('wikisource_ko_unsu', '운수 좋은 날', '현진건', 'ko', 'TOPIK4', 'classic', 'Wikisource', 'https://ko.wikisource.org/wiki/%EC%9A%B4%EC%88%98_%EC%A2%8B%EC%9D%80_%EB%82%A0', 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/Hyun_Jin-geon.jpg/500px-Hyun_Jin-geon.jpg', NULL, 96),
  ('wikisource_ko_nalgae', '날개', '이상', 'ko', 'TOPIK5', 'mystery', 'Wikisource', 'https://ko.wikisource.org/wiki/%EB%82%A0%EA%B0%9C', 'https://covers.openlibrary.org/b/id/1049962-L.jpg', NULL, 94),
  ('wikisource_ko_bombom', '봄봄', '김유정', 'ko', 'TOPIK3', 'classic', 'Wikisource', 'https://ko.wikisource.org/wiki/%EB%B4%84%EB%B4%84', 'https://covers.openlibrary.org/b/id/4513821-L.jpg', NULL, 92),
  ('wikisource_ko_hong_gildong', '홍길동전', '허균', 'ko', 'TOPIK4', 'fantasy', 'Wikisource', 'https://ko.wikisource.org/wiki/%ED%99%8D%EA%B8%B8%EB%8F%99%EC%A0%84', 'https://covers.openlibrary.org/b/id/11663415-L.jpg', NULL, 90),
  ('wikisource_ko_gamja', '감자', '김동인', 'ko', 'TOPIK4', 'classic', 'Wikisource', 'https://ko.wikisource.org/wiki/%EA%B0%90%EC%9E%90', 'https://covers.openlibrary.org/b/id/14856377-L.jpg', NULL, 88),
  ('wikisource_ko_chunhyang', '춘향전', '작자 미상', 'ko', 'TOPIK4', 'classic', 'Wikisource', 'https://ko.wikisource.org/wiki/%EC%B6%98%ED%96%A5%EC%A0%84', 'https://covers.openlibrary.org/b/id/10018658-L.jpg', NULL, 86),
  ('wikisource_ko_guunmong', '구운몽', '김만중', 'ko', 'TOPIK5', 'fantasy', 'Wikisource', 'https://ko.wikisource.org/wiki/%EA%B5%AC%EC%9A%B4%EB%AA%BD', 'https://covers.openlibrary.org/b/id/2970294-L.jpg', NULL, 84),
  ('wikisource_ko_simcheong', '심청전', '작자 미상', 'ko', 'TOPIK3', 'classic', 'Wikisource', 'https://ko.wikisource.org/wiki/%EC%8B%AC%EC%B2%AD%EC%A0%84', 'https://covers.openlibrary.org/b/id/5718999-L.jpg', NULL, 82),

  -- Chinese (zh) — Wikisource
  ('wikisource_zh_xiyouji', '西遊記', '吳承恩', 'zh', 'HSK5', 'fantasy', 'Wikisource', 'https://zh.wikisource.org/wiki/%E8%A5%BF%E9%81%8A%E8%A8%98/%E7%AC%AC001%E5%9B%9E', 'https://covers.openlibrary.org/b/id/8246231-L.jpg', NULL, 100),
  ('wikisource_zh_sanguo', '三國演義', '羅貫中', 'zh', 'HSK6', 'classic', 'Wikisource', 'https://zh.wikisource.org/wiki/%E4%B8%89%E5%9C%8B%E6%BC%94%E7%BE%A9/%E7%AC%AC001%E5%9B%9E', 'https://covers.openlibrary.org/b/id/10484622-L.jpg', NULL, 98),
  ('wikisource_zh_shuihu', '水滸傳', '施耐庵', 'zh', 'HSK6', 'classic', 'Wikisource', 'https://zh.wikisource.org/wiki/%E6%B0%B4%E6%BB%B8%E5%82%B3_%28100%E5%9B%9E%E6%9C%AC%29/%E7%AC%AC001%E5%9B%9E', 'https://covers.openlibrary.org/b/id/7997578-L.jpg', NULL, 96),
  ('wikisource_zh_hongloumeng', '紅樓夢', '曹雪芹', 'zh', 'HSK6', 'classic', 'Wikisource', 'https://zh.wikisource.org/wiki/%E7%B4%85%E6%A8%93%E5%A4%A2/%E7%AC%AC001%E5%9B%9E', 'https://covers.openlibrary.org/b/id/6655966-L.jpg', NULL, 94),
  ('wikisource_zh_nahan', '吶喊・狂人日記', '魯迅', 'zh', 'HSK5', 'classic', 'Wikisource', 'https://zh.wikisource.org/wiki/%E7%8B%82%E4%BA%BA%E6%97%A5%E8%A8%98', 'https://covers.openlibrary.org/b/id/9817465-L.jpg', NULL, 92),
  ('wikisource_zh_zhufu', '祝福', '魯迅', 'zh', 'HSK5', 'classic', 'Wikisource', 'https://zh.wikisource.org/wiki/%E7%A5%9D%E7%A6%8F', 'https://covers.openlibrary.org/b/id/1053382-L.jpg', NULL, 90),
  ('wikisource_zh_fengshen', '封神演義', '許仲琳', 'zh', 'HSK5', 'fantasy', 'Wikisource', 'https://zh.wikisource.org/wiki/%E5%B0%81%E7%A5%9E%E6%BC%94%E7%BE%A9/%E5%8D%B7001', 'https://covers.openlibrary.org/b/id/15712121-L.jpg', NULL, 88),
  ('wikisource_zh_liaozhai', '聊齋志異', '蒲松齡', 'zh', 'HSK6', 'fantasy', 'Wikisource', 'https://zh.wikisource.org/wiki/%E8%81%8A%E9%BD%8B%E5%BF%97%E7%95%B0/%E7%AC%AC01%E5%8D%B7', 'https://covers.openlibrary.org/b/id/104250-L.jpg', NULL, 86),
  ('wikisource_zh_rulin', '儒林外史', '吳敬梓', 'zh', 'HSK6', 'classic', 'Wikisource', 'https://zh.wikisource.org/wiki/%E5%84%92%E6%9E%97%E5%A4%96%E5%8F%B2/%E7%AC%AC01%E5%9B%9E', 'https://covers.openlibrary.org/b/id/144062-L.jpg', NULL, 84),
  ('wikisource_zh_laocan', '老殘遊記', '劉鶚', 'zh', 'HSK5', 'mystery', 'Wikisource', 'https://zh.wikisource.org/wiki/%E8%80%81%E6%AE%98%E9%81%8A%E8%A8%98/%E7%AC%AC01%E5%9B%9E', 'https://covers.openlibrary.org/b/id/1996565-L.jpg', NULL, 82),

  -- English (en) — Project Gutenberg
  ('starter_en_alice', 'Alice in Wonderland', 'Lewis Carroll', 'en', 'B1', 'fantasy', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/11.html.images', 'https://covers.openlibrary.org/b/id/10527843-L.jpg', 'starter_en_alice', 100),
  ('gutenberg_sherlock', 'The Adventures of Sherlock Holmes', 'Arthur Conan Doyle', 'en', 'B1', 'mystery', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/1661.html.images', 'https://covers.openlibrary.org/b/id/6717853-L.jpg', NULL, 98),
  ('gutenberg_pride', 'Pride and Prejudice', 'Jane Austen', 'en', 'B2', 'classic', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/1342.html.images', 'https://covers.openlibrary.org/b/id/14348537-L.jpg', NULL, 96),
  ('gutenberg_gatsby', 'The Great Gatsby', 'F. Scott Fitzgerald', 'en', 'B2', 'classic', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/64317.html.images', 'https://covers.openlibrary.org/b/id/10590366-L.jpg', NULL, 94),
  ('gutenberg_dracula', 'Dracula', 'Bram Stoker', 'en', 'B2', 'mystery', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/345.html.images', 'https://covers.openlibrary.org/b/id/12216503-L.jpg', NULL, 92),
  ('gutenberg_dorian_gray', 'The Picture of Dorian Gray', 'Oscar Wilde', 'en', 'B2', 'mystery', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/174.html.images', 'https://covers.openlibrary.org/b/id/14314858-L.jpg', NULL, 90),
  ('gutenberg_frankenstein', 'Frankenstein', 'Mary Shelley', 'en', 'B2', 'fantasy', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/84.html.images', 'https://covers.openlibrary.org/b/id/12356249-L.jpg', NULL, 88),
  ('gutenberg_time_machine', 'The Time Machine', 'H. G. Wells', 'en', 'B1', 'fantasy', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/35.html.images', 'https://covers.openlibrary.org/b/id/9009316-L.jpg', NULL, 86),
  ('gutenberg_jekyll_hyde', 'Dr. Jekyll and Mr. Hyde', 'Robert Louis Stevenson', 'en', 'B1', 'mystery', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/43.html.images', 'https://covers.openlibrary.org/b/id/295773-L.jpg', NULL, 84),
  ('gutenberg_wizard_of_oz', 'The Wonderful Wizard of Oz', 'L. Frank Baum', 'en', 'A2', 'fantasy', 'Project Gutenberg', 'https://www.gutenberg.org/ebooks/55.html.images', 'https://covers.openlibrary.org/b/id/552443-L.jpg', NULL, 82),

  -- Vietnamese (vi) — Wikisource
  ('wikisource_vi_sodo', 'Số Đỏ', 'Vũ Trọng Phụng', 'vi', 'B2', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/S%E1%BB%91_%C4%91%E1%BB%8F', 'https://covers.openlibrary.org/b/id/307962-L.jpg', NULL, 100),
  ('wikisource_vi_chipheo', 'Chí Phèo', 'Nam Cao', 'vi', 'B1', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/Ch%C3%AD_Ph%C3%A8o', 'https://covers.openlibrary.org/b/id/8484392-L.jpg', NULL, 98),
  ('wikisource_vi_laohac', 'Lão Hạc', 'Nam Cao', 'vi', 'B1', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/L%C3%A3o_H%E1%BA%A1c', 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/Portrait_of_Nam_Cao.jpg/500px-Portrait_of_Nam_Cao.jpg', NULL, 96),
  ('wikisource_vi_kieu', 'Truyện Kiều', 'Nguyễn Du', 'vi', 'C1', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/Truy%E1%BB%87n_Ki%E1%BB%81u', 'https://covers.openlibrary.org/b/id/159535-L.jpg', NULL, 94),
  ('wikisource_vi_haiduatre', 'Hai Đứa Trẻ', 'Thạch Lam', 'vi', 'B1', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/Hai_%C4%91%E1%BB%A9a_tr%E1%BA%BB', 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/Ga_H%C3%A0_N%E1%BB%99i_-_NKS.jpg/500px-Ga_H%C3%A0_N%E1%BB%99i_-_NKS.jpg', NULL, 92),
  ('wikisource_vi_giolanh', 'Gió Lạnh Đầu Mùa', 'Thạch Lam', 'vi', 'A2', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/Gi%C3%B3_l%E1%BA%A1nh_%C4%91%E1%BA%A7u_m%C3%B9a', 'https://covers.openlibrary.org/b/id/9298152-L.jpg', NULL, 90),
  ('wikisource_vi_doithua', 'Đời Thừa', 'Nam Cao', 'vi', 'B2', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/%C4%90%E1%BB%9Di_th%E1%BB%ABa', 'https://upload.wikimedia.org/wikipedia/commons/e/e6/V%C4%83n_h%E1%BB%8Dc_Vi%E1%BB%87t_Nam.png', NULL, 88),
  ('wikisource_vi_hoanglan', 'Dưới Bóng Hoàng Lan', 'Thạch Lam', 'vi', 'B1', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/D%C6%B0%E1%BB%9Bi_b%C3%B3ng_ho%C3%A0ng_lan', 'https://upload.wikimedia.org/wikipedia/commons/5/5d/Michelia_alba_%28Campii%29.jpg', NULL, 86),
  ('wikisource_vi_motbuano', 'Một Bữa No', 'Nam Cao', 'vi', 'B1', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/M%E1%BB%99t_b%E1%BB%AFa_no', 'https://covers.openlibrary.org/b/id/3154839-L.jpg', NULL, 84),
  ('wikisource_vi_nhamele', 'Nhà Mẹ Lê', 'Thạch Lam', 'vi', 'B1', 'classic', 'Wikisource', 'https://vi.wikisource.org/wiki/Nh%C3%A0_m%E1%BA%B9_L%C3%AA', 'https://covers.openlibrary.org/b/id/6872454-L.jpg', NULL, 82);
