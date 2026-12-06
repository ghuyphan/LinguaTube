# System Architecture & Component Map

This guide maps LinguaTube's Angular client and the shared Voca backend.

## Web app and public links

| Surface | Owner and role |
| --- | --- |
| `https://app.voca.study` | The Voca Flutter learning app in the browser. The `voca_flutter` repository owns browser and native learning features. |
| `https://voca.study` | This repository owns published share links, mobile handoffs, public and account pages, and existing Angular fallbacks. Pages Functions at `/api/*` are shared by Angular, Flutter Web, and native Flutter. The API allows browser requests from both production origins. |

| Path on `voca.study` | Role |
| --- | --- |
| `/learner/:userId` | Shared learner profile. |
| `/video?id=…` | Shared video with an optional start time in `t`. Keep legacy `/video/:videoId` links working. |
| `/explore?playlist=…` | Shared playlist. |
| `/account`, `/account/subscription`, `/account/recovery` | Angular account, subscription, and browser password recovery pages. Flutter Web returns its own auth callbacks to its current origin. |
| `/auth/mobile-recovery` | Android password recovery handoff. |
| `/terms`, `/privacy` | Public legal pages. |
| `/.well-known/assetlinks.json` | Android App Links association published for the native Voca app. |

Android can open registered links in the installed app when domain verification and user settings allow it. Without an app handoff, those URLs continue through the [Angular route table](../src/app/app.routes.ts). Keep published link formats, callback paths, and the [association file](../public/.well-known/assetlinks.json) compatible with deployed Flutter clients. The existing Angular learning routes still serve browser visitors and compatibility flows.

---

## 1. High-Level Architecture Topology

```mermaid
graph TB
    subgraph Client["Frontend Client (Angular 19 PWA)"]
        UI[Angular UI Shell / Standalone Components]
        State[Signal State Stores]
        Repos[Offline-First Repositories]
        IDB[(IndexedDB: lingua-tube-cache & LocalStorage)]
    end

    subgraph Edge["Cloudflare Pages Functions (Edge Workers)"]
        MW_Bot[Bot Defense Middleware]
        MW_Rate[Distributed Rate Limiter]
        MW_Auth[Supabase JWT Validator]
        
        API_Transcript["/api/transcript · verified native tracks and AI jobs"]
        API_GladiaWebhook["/api/gladia-webhook"]
        API_Dict["/api/dict"]
        API_TTS["/api/tts (Edge Neural)"]
        API_Geo["/api/geo (Geo-IP)"]
        API_Version["/api/version"]
        API_Tokens["/api/tokenize/:lang"]
        API_TokensBatch["/api/tokenize-batch/:lang"]
        API_Dual["/api/dual-subtitles"]
        API_TranslateSingle["/api/translate/[[path]]"]
        API_TranslateBatch["/api/translate/batch"]
        API_VideoInfo["/api/video-info"]
        API_VideoLevel["/api/video-level"]
        API_RecommendedVideos["/api/recommended-videos"]
        API_Leaderboard["/api/leaderboard"]
        API_Diamonds["/api/diamonds"]
        API_PayOrder["/api/payment/create-order"]
        API_PayStatus["/api/payment/check-status"]
        API_PayWebhook["/api/payment/webhook"]
    end

    subgraph CloudflareData["Cloudflare Infrastructure"]
        D1[(Cloudflare D1 SQLite: ai_transcription_jobs, video_languages, leaderboard, no_transcript_cache, video_meta)]
        R2[(Cloudflare R2: transcripts/ & translations/)]
        KV[(Cloudflare KV: ratelimit, tokens, video-info, trbatch, pay_orders)]
    end

    subgraph External["External Services & APIs"]
        YouTube[YouTube IFrame API / TimedText]
        Supadata[Supadata Native Captions]
        Gladia[Gladia AI Transcription]
        Turnstile[Cloudflare Turnstile CAPTCHA]
        Supabase[Supabase PostgreSQL & Auth: profiles, vocabulary, streaks, gamification, xp_transactions, video_levels, orders, atomic subscription & diamond RPCs]
        DictAPIs[Jotoba / Mazii / Naver / MDBG / Glosbe]
        Lingva[Lingva Translate API]
        GoogleGTX[Google Translate GTX]
        PayOS[payOS VietQR Open Banking API]
    end

    subgraph DevServer["Local Development Server (Port 3001)"]
        ExpressApp[Express 5 Server server/server.js]
        Innertube[youtubei.js Innertube Client]
        LocalDiskCache[(server/transcripts_cache/)]
    end

    UI --> State
    State --> Repos
    Repos <--> IDB
    Repos <--> Supabase
    
    UI --> Edge
    UI -.->|Local Dev Proxy via proxy.conf.json| DevServer
    DevServer --> Innertube
    DevServer --> LocalDiskCache
    
    Edge --> CloudflareData
    
    API_Transcript --> R2
    API_Transcript --> D1
    API_Transcript --> Supadata
    API_Transcript --> Gladia
    API_Transcript --> Turnstile
    
    API_Dict --> KV
    API_Dict --> DictAPIs
    
    API_Dual --> R2
    API_Dual --> Lingva
    API_Dual --> GoogleGTX
    
    API_TranslateSingle --> Lingva
    API_TranslateSingle --> GoogleGTX
    API_TranslateBatch --> KV
    API_TranslateBatch --> Lingva
    
    API_VideoInfo --> D1
    API_VideoInfo --> KV
    API_VideoLevel --> D1
    API_RecommendedVideos --> D1

    API_PayOrder --> PayOS
    API_PayOrder --> Supabase
    API_PayStatus --> Supabase
    API_PayStatus -.->|Legacy orders| KV
    API_PayWebhook -.->|Legacy orders| KV
    API_PayWebhook --> Supabase
    PayOS -.->|Webhook Notification| API_PayWebhook
```

---

## 2. Frontend Component Hierarchy & Routing

Voca uses Angular 19 Standalone Components with deferred loading and dynamic imports.

```mermaid
graph TD
    App[AppComponent - Shell & Navigation]
    
    App --> Sidebar[SidebarComponent]
    App --> SettingsSheet[SettingsSheetComponent]
    App --> StreakDialog[StreakDialogComponent]
    App --> CreditsDialog[AiCreditsDialogComponent]
    App --> AchievementsDialog[AchievementsDialogComponent - Daily Missions, Achievements & Leaderboard]
    App --> Onboarding[OnboardingComponent]
    App --> CommandPalette[CommandPaletteComponent]
    App --> BottomSheet[BottomSheetComponent]
    App --> GrammarPopupRoot[GrammarPopupComponent - Global Defer Mount]
    App --> Toast[ToastComponent - Mobile-Native Status Capsule]
    App --> RouterOutlet[<router-outlet>]
    
    RouterOutlet -->|/video| VideoPage[VideoPageComponent]
    RouterOutlet -->|/dictionary| DictPage[DictionaryPageComponent]
    RouterOutlet -->|/study| StudyPage[StudyPageComponent]
    RouterOutlet -->|/explore| PlaylistPage[PlaylistPageComponent]
    RouterOutlet -->|/history| HistoryPage[HistoryPageComponent]
    RouterOutlet -->|/terms| TermsPage[TermsPageComponent]
    RouterOutlet -->|/privacy| PrivacyPage[PrivacyPageComponent]

    subgraph VideoPageChildren["Video Page Domain"]
        VideoPage --> VideoPlayer[VideoPlayerComponent]
        VideoPage --> SubtitleDisplay[SubtitleDisplayComponent]
        VideoPage --> WordPopup[WordPopupComponent]
        VideoPage --> VideoWordsList["VocabularyListComponent (filterType: words)"]
        VideoPage --> VideoGrammarList["VocabularyListComponent (filterType: grammar)"]
        VideoPage --> PlaylistPanel[PlaylistPanelComponent]
    end

    subgraph VideoPlayerChildren["Video Player Subcomponents"]
        VideoHeader[VideoHeaderComponent - Proficiency Level & Subtitle Tracks Picker]
        VideoPlayer --> VideoHeader
        VideoPlayer --> CenterControls[CenterControlsComponent]
        VideoPlayer --> ProgressBar[ProgressBarComponent]
        VideoPlayer --> BottomBar[VideoBottomBarComponent]
        VideoPlayer --> FullscreenSubtitle[FullscreenSubtitleComponent - Draggable Bar]
        VideoPlayer --> PlayerSettings[PlayerSettings Overlay / DualSub Menu]
    end

    subgraph DictPageChildren["Dictionary Page Domain"]
        DictPage --> DictPanel[DictionaryPanelComponent]
        DictPage --> DictWordsList["VocabularyListComponent (filterType: words)"]
        DictPage --> DictGrammarList["VocabularyListComponent (filterType: grammar)"]
    end

    subgraph StudyPageChildren["Study Page Domain"]
        StudyPage --> StudyMode[StudyModeComponent - SM-2 SRS Flashcards]
        StudyPage --> QuizInput[QuizInputComponent]
    end
```

---

## 3. Data Flow Sequences

### 3.1. Video Transcript Discovery & AI Fallback Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Player as VideoPageComponent
    participant TS as TranscriptService (Client)
    participant AiMgr as AiJobManagerService
    participant Edge as /api/transcript (Edge)
    participant Webhook as /api/gladia-webhook
    participant R2 as Cloudflare R2
    participant D1 as Cloudflare D1
    participant Supa as Supadata Provider
    participant Gladia as Gladia AI Engine

    User->>Player: Paste YouTube URL / Select Video
    Player->>TS: fetchTranscript(videoId, lang)
    TS->>TS: Check Memory & IndexedDB Cache (lingua-tube-cache)
    alt Hit in IndexedDB / Memory
        TS-->>Player: Return Cached Subtitle Cues
    else Miss
        TS->>Edge: POST /api/transcript { videoId, lang }
        Edge->>Edge: Validate Bot & Rate Limits
        Edge->>R2: Check transcripts/{videoId}/{lang}.json
        alt Found in R2
            R2-->>Edge: Return JSON segments
            Edge-->>TS: 200 OK (Source: cache)
        else Not in R2
            Edge->>D1: Check no_transcript_cache
            Edge->>Supa: Native-only lookup with bounded transient retry
            alt Native Captions Available
                Supa-->>Edge: Return Timed Segments
                Edge->>R2: Async Save to R2
                Edge->>D1: Async Record in video_meta & video_languages
                Edge-->>TS: 200 OK (Source: native)
            else Confirmed No Native Captions
                Edge->>D1: Mark no_transcript_cache (D1)
                Edge-->>TS: 200 OK { errorCode: 'NO_NATIVE', whisperAvailable: true }
                TS-->>Player: Display "No Subtitles - AI Available" UI
                User->>Player: Click "Generate with AI" (Solve Turnstile)
                Player->>TS: generateWithAI(videoId, lang, token)
                TS->>Edge: POST /api/transcript { videoId, lang, preferAI: true, turnstileToken }
                Edge->>Edge: Verify Turnstile CAPTCHA & Check Diamonds
                Edge->>D1: reserveAiJob (Insert queued job with partial unique index)
                Edge->>Gladia: Submit Audio with Webhook Callback URL
                Edge->>D1: activateAiJob (Set processing & gladia_id)
                Edge-->>TS: 200 OK { status: 'processing', jobId }
                TS->>AiMgr: registerJob(jobId, videoId, lang)
                par Asynchronous Webhook (Primary Ingestion)
                    Gladia->>Webhook: POST /api/gladia-webhook (Svix / derived token)
                    Webhook-->>Gladia: 200 OK (< 40ms)
                    Webhook->>R2: context.waitUntil: Ingest & Commit to R2
                    Webhook->>D1: completeAiJob & update video_languages
                and Client Tracking & Self-Healing (Fallback)
                    AiMgr->>Edge: Progressive Poll POST /api/transcript { jobId }
                    Edge->>D1: Check job status in D1 (< 15ms)
                    opt Webhook Delayed > 15s
                        Edge->>Gladia: Self-healing status check directly
                    end
                end
                Edge-->>AiMgr: 200 OK (Source: ai, segments)
                AiMgr-->>TS: jobCompleted$ notification
                TS-->>Player: Render Cues in SubtitleDisplayComponent
            end
        end
        TS-->>Player: Render Cues in SubtitleDisplayComponent
    end
```

---

### 3.2. Tokenization, Romaji & Multi-Source Dictionary Lookup Flow

```mermaid
sequenceDiagram
    autonumber
    actor Learner
    participant SubDisplay as SubtitleDisplayComponent
    participant SubService as SubtitleService
    participant Grammar as GrammarService
    participant DictService as DictionaryService
    participant DictAPI as /api/dict Endpoint
    participant Upstream as Upstream Dictionary (Jotoba / Mazii / Naver)
    participant GTX as Google Translate (GTX Fallback)

    Learner->>SubDisplay: View Subtitle Line
    SubDisplay->>SubService: getTokens(cue, lang)
    alt Japanese (ja)
        SubService->>SubService: Morphological Analysis via Kuromoji (Token + Reading + Romaji modes)
    else English (en)
        SubService->>SubService: Compromise NLP (Morphology + POS + Lemmatization baseForm)
    else Korean / Chinese (ko / zh)
        SubService->>SubService: Intl.Segmenter + Pinyin / Hangul Romanization
    end
    SubDisplay->>Grammar: detectGrammarPatterns(tokens, lang)
    Grammar-->>SubDisplay: Highlight matched grammar patterns
    
    Learner->>SubDisplay: Click on Word Token (e.g., "勉強")
    SubDisplay->>DictService: searchWord(word, fromLang, toLang)
    DictService->>DictAPI: GET /api/dict?word=勉強&from=ja&to=en
    DictAPI->>DictAPI: Check isolate and regional result caches
    alt Cache Miss
        DictAPI->>Upstream: Query Primary Provider (e.g. Jotoba for ja-en)
        alt Upstream Found Entries
            Upstream-->>DictAPI: Parse definitions, reading, JLPT
        else Upstream Returns Empty
            DictAPI->>Upstream: Query Fallback (Jisho)
            opt No direct target lang entry
                DictAPI->>GTX: Translate definitions from EN -> Target UI Lang
            end
        end
        DictAPI->>DictAPI: Store the result with its original expiry
    end
    DictAPI-->>DictService: Return Normalized DictionaryEntry[]
    DictService-->>SubDisplay: Display WordPopupComponent (Meanings, Readings, Examples, Circle Flags)
```

---

### 3.3. Offline-First Vocabulary & Cloud Sync Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Popup as WordPopupComponent
    participant Repo as OfflineVocabularyRepository
    participant Storage as LocalStorage / StorageService
    participant SB as SupabaseService (edbkvzviqeulwzcnrrlb)

    User->>Popup: Click "+ Add to Vocabulary"
    Popup->>Repo: addWord(word, meaning, lang, reading, sentence)
    Repo->>Repo: Generate Deterministic ID: base64(userId + '|' + word + '|' + lang).slice(0,15)
    Repo->>Storage: Persist to LocalStorage linguatube_vocabulary (Instant, optimistic)
    Repo->>Repo: Update vocabulary$ Signal & recalculate stats
    alt User is Logged In & Online
        Repo->>SB: Upsert to public.vocabulary
        SB-->>Repo: Saved successfully
    else Offline
        Note over Repo,Storage: Queued locally. Syncs on next login or online event
    end

    opt User Completes Study Flashcard Session
        User->>Repo: markReviewed(id, quality 0..5)
        Repo->>Repo: Run SM-2 Spaced Repetition (Update EaseFactor, Interval, NextReviewDate)
        Repo->>Storage: Persist updated item
    end
```

---

### 3.4. payOS VietQR Pro & Premium Upgrade Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Dialog as ProUpgradeDialogComponent
    participant PayService as PaymentService (Client)
    participant CreateAPI as /api/payment/create-order
    participant PayOS as payOS Open Banking Gateway
    participant StatusAPI as /api/payment/check-status
    participant WebhookAPI as /api/payment/webhook
    participant SB as Supabase Database

    User->>Dialog: Select Supporter Tier (Pro or Premium Patron Backing) & Click "Back Voca"
    Dialog->>PayService: createOrder(planId: 'pro_1m' | 'premium_1m' | ...)
    PayService->>CreateAPI: POST /api/payment/create-order (Bearer Token via authInterceptor)
    CreateAPI->>SB: Reserve or reuse order for account and plan
    alt New checkout
        CreateAPI->>PayOS: Create payment link using leased order code
    else Checkout retry
        CreateAPI->>PayOS: Look up existing link by order code
    end
    PayOS-->>CreateAPI: Return hosted payment link
    CreateAPI-->>PayService: Return PaymentOrderInfo
    PayService-->>Dialog: Show hosted checkout and any available VietQR details
    
    par Banking App Payment & Webhook
        User->>PayOS: Scan VietQR & Transfer via Banking App
        PayOS->>WebhookAPI: POST /api/payment/webhook (HMAC Signature)
        WebhookAPI->>WebhookAPI: Verify HMAC-SHA256 Signature
        WebhookAPI->>SB: Apply payment and mark order PAID in one transaction
    and Client Polling
        loop Every 3s (up to 5 min)
            PayService->>StatusAPI: GET /api/payment/check-status?orderCode=...
            StatusAPI->>SB: Read status for authenticated owner
            StatusAPI-->>PayService: Return status
        end
    end
    
    PayService-->>Dialog: Order Confirmed PAID
    PayService->>PayService: Refresh Diamonds & Tier Signals
    Dialog-->>User: Celebrate & Unlock Pro/Premium Quotas
```

---

### 3.5. Video Difficulty Level Classification & Edge Persistence Flow

```mermaid
sequenceDiagram
    autonumber
    actor Learner
    participant Player as VideoPageComponent
    participant LevelService as VideoLevelService
    participant Grammar as GrammarService
    participant Edge as /api/video-level Endpoint
    participant D1 as Cloudflare D1 (video_languages)
    participant History as HistoryService

    Learner->>Player: Load Video & Subtitles
    Player->>LevelService: assessLevel(videoId, targetLang, cues, videoMeta)
    LevelService->>LevelService: Check Local Cache & Title Fast-Path
    alt Fast-Path / Cache Hit
        LevelService-->>Player: Return Cached Proficiency Level
    else Needs Linguistic Assessment
        LevelService->>LevelService: Calculate Speech Velocity (CPM / WPM)
        LevelService->>Grammar: Scan Cues with detectGrammarPatterns()
        Grammar-->>LevelService: Return Matched JLPT/HSK/TOPIK/CEFR Patterns
        LevelService->>LevelService: Compute Weighted Score (Grammar 70% + Speech 30%)
        LevelService->>LevelService: Map to Tier (beginner, intermediate, advanced, expert)
        LevelService->>History: updateLevel(videoId, targetLang, level)
        LevelService->>Edge: POST /api/video-level { videoId, lang, level, tier }
        Edge->>Edge: Rate Limiter (60/hr) & Validation
        Edge->>D1: Update video_languages.levels JSON
        Edge-->>LevelService: 200 OK { success: true }
        LevelService-->>Player: Return Resolved LevelInfo
    end
    Player->>Player: Update VideoHeaderComponent Badge & Level Sheet Breakdown
```

---

### 3.6. Gamification Engine & Milestone Unlock Flow

```mermaid
sequenceDiagram
    autonumber
    actor Learner
    participant Action as Video / Vocab / Study / Quiz Action
    participant Gamification as GamificationService
    participant Repo as OfflineGamificationRepository
    participant Supabase as Supabase RPC (award_study_xp)
    participant Toast as ToastService
    participant Storage as LocalStorage (linguatube_gamification)
    participant Dialog as AchievementsDialogComponent

    Learner->>Action: Complete Video (>=80%) / Save Word / Review SRS / Pass Quiz
    Action->>Gamification: recordVideoCompleted() / recordWordSaved() / recordFlashcardReviewed()
    Gamification->>Repo: recordXpGain(type, amount, refId)
    alt Online & Authenticated
        Repo->>Supabase: rpc('award_study_xp', { p_activity_type, p_amount, p_reference_id, p_client_date })
        Note over Supabase: Validate activity cap, check 600 XP/hr ceiling, update xp_transactions
        Supabase-->>Repo: { success, xp, level, awarded }
    else Offline / Guest
        Repo->>Repo: Optimistic Update + Enqueue to pending_xp_gains
    end
    Repo-->>Gamification: Updated State (xp, level = min(50, floor(sqrt(xp/75)) + 1))
    alt Level Increased (1 to 50 Echelon)
        Gamification->>Toast: show({ type: 'achievement', message: '🎉 Level Up! You reached Level N' })
    end
    Gamification->>Gamification: Evaluate 41 Milestone Criteria (6 Categories)
    alt New Achievement Unlocked
        Gamification->>Gamification: Award Achievement XP Bounty
        Gamification->>Toast: show({ type: 'achievement', message: '🏆 Unlocked: Badge Name (+XP)' })
        Gamification->>Repo: syncAchievements(unlockedIds, notifiedIds)
    end
    Gamification->>Storage: Persist Updated GamificationState
    Learner->>Dialog: Open Achievements (from Sidebar Header or Stats Bar)
    Dialog->>Gamification: Read userState, currentLevel, levelTitle, achievements
    Dialog-->>Learner: Display Hero XP Banner, Filter Tabs & Unlocked Badges (Max Level 50)
```

---

### 3.7. Global Leaderboard Synchronization Flow

```mermaid
sequenceDiagram
    autonumber
    actor Learner
    participant Dialog as AchievementsDialogComponent
    participant Leaderboard as LeaderboardService
    participant Gamification as GamificationService
    participant Edge as /api/leaderboard Endpoint
    participant D1 as Cloudflare D1 (leaderboard)
    participant Storage as LocalStorage (linguatube_leaderboard_cache)

    Learner->>Dialog: Switch to "Global Ranking" Tab (Select "This Week" or "All Time")
    Dialog->>Leaderboard: loadLeaderboard(langFilter, period)
    Leaderboard->>Storage: Read Cached Top 50 (Instant Render)
    Storage-->>Leaderboard: Cached Learner Records
    Leaderboard-->>Dialog: Display Top 3 Podium & Rankings
    alt Primary Flow: Direct Supabase Stored Procedure
        Leaderboard->>Supabase: rpc('get_leaderboard', { p_lang, p_period, p_limit })
        Supabase-->>Leaderboard: Dynamic Window Ranked Learners
    else Edge Fallback (Network / Offline Fallback)
        Leaderboard->>Edge: GET /api/leaderboard?lang=...&userId=...&period=weekly|all_time
        Edge->>D1: Query Top 50 by weekly_xp/xp DESC + User Rank
        D1-->>Edge: Top Learners + User Position
        Edge-->>Leaderboard: Fresh Leaderboard Data
    end
    Leaderboard->>Storage: Cache Updated Ranks (voca_leaderboard_cache_...)
    Leaderboard-->>Dialog: Update Podium & Sticky User Rank Bar
    opt Background Score Sync (Debounced 30s)
        Gamification->>Leaderboard: On Level-Up / Significant XP Gain
        Leaderboard->>Edge: POST /api/leaderboard { xp, weekly_xp, level, streak, badges, targetLang }
        Edge->>D1: UPSERT INTO leaderboard (MAX(xp), weekly_xp)
        Edge-->>Leaderboard: 200 OK { updated: true }
    end
```

---

## 4. Directory & File Responsibility Matrix

| Directory / File | Layer | Primary Responsibility |
| :--- | :--- | :--- |
| `src/app/core/services` | Core / Shared | Auth (`Supabase GoTrue`), Storage, I18n translations, Settings, Toast notifications (`ToastService`), SEO (`SeoService`), Payment (`PaymentService`), Gamification (`GamificationService`), Video Level (`VideoLevelService`), Video Recommendation (`VideoRecommendationService`), Global Leaderboard (`LeaderboardService`), Keyboard shortcuts (`KeyboardShortcutService`), PWA updates (`AppUpdateService`), PWA installation (`PwaService`), Error handler |
| `src/app/shared/components` | UI Primitives | Standalone reusable components: `<app-level-badge>`, `<app-empty-state>`, `<app-search-input>`, `<app-bottom-sheet>`, `<app-icon>`, `<app-option-picker>`, `<app-switch>`, `<app-confirm-dialog>`, `<app-command-palette>`, `<app-turnstile>` |
| `src/app/shared/directives` | UI Directives | Standalone reusable directives: `InfiniteScrollDirective` (`[appInfiniteScroll]` declarative IntersectionObserver infinite scroll) |
| `src/app/shared/pipes` | Pure Pipes | Standalone presentation pipes: `FormatTimePipe` (`formatTime`), `LanguageFlagPipe` (`langFlag`), `CountryFlagPipe` (`countryFlag`) |
| `src/app/shared/utils` | Shared Utilities | Cross-cutting helpers: `date.utils.ts` (local/UTC date & week keys), `teleport.utils.ts` (`DomTeleporter`), `language.utils.ts` (language detection & reading label keys), `sync.utils.ts` (timestamp merge & `TombstoneStore`), `japanese-romaji.ts` (canonical Romaji transliteration) |
| `public` | Static & Discovery | Browser favicon, social card, PWA icons, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`, `_headers` |
| `src/app/core/repositories` | Data Layer | Offline-first sync repositories for Vocab, Streaks, Playlists, History, Gamification |
| `src/app/features/video` | Presentation / Logic | YouTube player wrapper, subtitle synchronization, draggable fullscreen subtitles, controls, video header level badge |
| `src/app/features/dictionary` | Linguistics | Multi-provider dictionary lookups, word popup, grammar popup |
| `src/app/features/vocabulary` | Study / Retention | Vocabulary notebook table, quick view panel, SM-2 flashcard study page |
| `src/app/features/playlist` | Organization | Custom user playlists, curated community language learning channels, difficulty level badges & filters |
| `src/app/features/history` | Analytics | Watch history, resume points, completed learning logs, difficulty level badges & filters |
| `src/app/features/legal` | Compliance & Trust | Plain-English Terms of Service and Privacy Policy screens with YouTube API compliance, data rights, and anti-AI-slop copy |
| `src/app/components/achievements-dialog` | UI Shell | Modal dialog displaying RPG rank crests, 10-tier level progression, daily missions, 41 achievement badges, and Global Leaderboard podium & rankings |
| `src/app/components/onboarding` | UI Shell | Mobile-native 4-stage game-style FTUE onboarding (Realm & Subtitle Cipher, Companion Spirit Summoning, 5-Tier Rank Ladder, Holographic Adventurer License & Starter Loot Cache with zero background scroll bleed) |
| `src/app/services` | Cross-Cutting | Grammar pattern detector, Translation batch queue, Bottom sheet manager, Streaks |
| `src/app/data` | Static Data | CJK, English (`253`), and Vietnamese (`180`) grammar rules, single-source version & release metadata (`version-info.json`, `changelog.data.ts`) |
| `src/app/data/translations` | Localization Data | Multi-language grammar translations (20 pairs across JA, KO, ZH, EN, VI into VI, ZH, KO, JA) |
| `functions-src/api` | Serverless Backend | Public HTTP endpoints: transcript, dict, tts, geo, dual-subtitles, tokenize, translate, grammar, grammar-detect, diamonds, payment, video-info, video-unplayable, video-level, leaderboard, recommended-videos, version |
| `functions-src/middlewares` | Security / Filtering | Rate limiting, bot defense, Supabase token verification, video validator |
| `functions-src/providers` | External Integrations | Third-party adapters for Gladia, Supadata, Lingva, Naver, Jotoba, payOS |
| `functions-src/data` | Edge Storage Access | D1 SQLite queries (video_languages, video_meta, transcripts) and R2 S3 bucket access |
| `server/server.js` | Dev Environment | Local Express mock backend providing Innertube captions, unified dict lookup, Edge TTS, local Kuromoji + CJK/EN tokenizers, payment mock |
| `server/transcripts_cache/` | Dev Cache | Local disk persistence for fetched YouTube transcripts during development |
| `scripts/build-functions.js` | Build Pipeline | Bundles `functions-src/` into Cloudflare Pages `functions/` via parallelized esbuild |
| `scripts/release.js` | Release Pipeline | Controlled semver version bumper and metadata synchronizer |
| `scripts/merge-translations.js` | Data Pipeline | Merges translated grammar chunks into TypeScript data files |
| `scripts/sync_song.js` | Audio Pipeline | Full acoustic alignment, tokenization, translation, R2 upload & D1 grading runner |
| `scripts/align_audio.py` | Audio Alignment | `faster-whisper` word-level acoustic forced alignment with monotonic DP character matcher |
| `scripts/qwen_process_video.py` | Speech Recognition | `Qwen/Qwen3-ASR-0.6B` Metal GPU transcription and monotonic clause chunking pipeline |
| `scripts/batch_update_jp_videos.mjs` | Batch Pipeline | Automated runner for catalog-wide speech recognition, alignment, enrichment & R2/D1 sync |
| `scripts/fix_cooked_songs.js` | Precision Ingestion | Synchronized LRC alignment pipeline with histogram peak offset detection and monotonicity enforcement |
| `scripts/enrich_and_upload.js` | NLP & Storage | Multi-language morphological tokenization, dual translation, R2 commit & D1 `server_linguistics` grader |
| `doc/mobile-api-integration.md` | Mobile Specs | Complete REST API endpoint reference, Supabase sync, Tokens, Dict, Grammar Engine, and Flutter/Cursor playbooks |

## Backend audit additions (2026-10-23)

`functions-src/services/payment-db.js` centralizes bounded service-role REST calls. The 20261023 web migrations own payment events, subscription grants, and atomic diamond regeneration. Backend regressions live in `tests/production-hardening.test.mjs`; embedded PostgreSQL validation lives in `tests/database-security.integration.mjs`. Web repository specs cover offline/session safety. See [review report](../../voca_flutter/doc/backend-service-review-2026-10-23.md).

Security follow-up (2026-10-23): anonymous-credit amounts are validated before mutation; refund recovery checks the persisted charge owner, amount and terminal state before confirmation. Shared Supabase XP-spending hardening is prepared at `../voca_flutter/supabase/migrations/20261023170000_secure_xp_spending.sql`; apply once to the shared project. See `../voca_flutter/doc/security-follow-up-2026-10-23.md` for tests and limits. Cloudflare functions were bundled locally; deployment remains with Gemini and the earlier private release snapshot is stale.

## Backend reliability update (2026-10-24)

- `functions-src/services/gladia-recovery.js`: one authoritative ingestion path shared by tracked polling and callback recovery.
- `functions-src/middlewares/rate-limiter.js`: approximate counter lifecycle and shared translation quota policy.
- `functions-src/providers/lingva.js`: provider order, time budgets, chunking and bounded per-item recovery.
- `functions-src/utils/dict-parsers.js`: provider text/POS normalization and source-supported vocabulary metadata.
- `src/app/core/repositories/offline-gamification.repository.ts`: one durable freeze purchase operation; streak presentation applies its returned count.

See [validation and migration handoff](../../voca_flutter/doc/backend-implementation-2026-10-24.md).

## Shared account experience (2026-10-24)

Routes now include `/learner/:userId`, `/account`, `/account/subscription`, browser
recovery `/account/recovery`, and Android recovery `/auth/mobile-recovery`. Public
profile reads, provider-specific subscription/order reads, and session lists use
bounded, account-safe Supabase RPCs. Android association JSON is served from
`public/.well-known/assetlinks.json`; legacy `/video/:videoId` links are normalized.
Unknown routes render a not-found page. See the canonical [migration and activation
handoff](../../voca_flutter/doc/account-experience-implementation-2026-10-24.md).

### Screen presentation owners

| Owner | Responsibility |
|---|---|
| `app.routes.ts` + `RouteExperienceService` | Resolved public/app layout and learning-only onboarding policy, including redirects |
| `AppComponent` + `public-layout.scss` | Minimal public header/footer, locale selection, inline required updates and sheet suppression |
| Account/Subscription/Learner/legal pages | Reuse established page layouts, panels, toolbars, forms and contextual sidebars |
| `LocaleDatePipe` / `LocaleNumberPipe` | Explicit UI-locale formatting through native Intl, loaded with feature screens |
| `AppUpdateService` / `IdlePreloadStrategy` | Defer automatic public-page feedback and skip unrelated idle preloading |

Reusable presentation owners: `shared/components/panel` owns the common card/header
used by History and the new screens; existing `OptionPickerComponent`,
`SwitchComponent`, `BottomSheetComponent`, `EmptyStateComponent` and
`ProUpgradeDialogComponent` own language selection, visibility, checkout and state
presentation. Settings and the public header share locale option data in `I18nService`.

The visual authority for buttons, form fields and sliding tab pills remains
`src/styles/_buttons.scss`, `_forms.scss` and `_components.scss`; feature styles
provide layout rather than replacement control geometry.

## Recommendation reliability (2026-10-25)

The production recommendation path now uses a fixed eligible discovery window, stable pagination, bounded metadata/transcript verification and personalized-cache isolation. See [API contract](backend-api.md) section 3.10. Keyword discovery prioritizes exact and prefix titles before filling its window and applies conflicting badge exclusions before pagination. Apply the catalog reverse index after the language catalog migration. The existing maintenance route fills normalized search fields on `video_languages` for updated and legacy metadata.

YouTube country availability flows through the official metadata resolver into D1. Home and More Videos use Cloudflare's viewer country to select eligible candidates before ranking, and the video-info route returns the playback availability reason for direct links. The existing reconciliation job backfills and refreshes catalog rows in bounded batches. See [the video-info contract](backend-api.md#38-video-info-discovery-api).

## Backend optimization flow (25 October 2026)

- New paid transcript: shared-job/cache lookup → fresh duration verification → atomic charge → durable submission intent → single Gladia POST. Uncertain intent → callback inbox or bounded metadata lookup → shared ingestion lease → clean R2 transcript → completed D1 job.
- The transcript API applies the shared Japanese pronunciation corrections when returning stored tokens.
- `services/transcript-enrichment.js` owns optional background token enrichment, warm promise deduplication and conditional R2 publication. It calls the existing tokenizer without changing its internals.
- `services/gladia-recovery.js` owns callback recovery, provider-status backoff and uncertain-submission correlation. `api/internal/reconcile.js` runs these with existing refund and billing maintenance.
- Dual-subtitle requests deduplicate before cache reads. `utils/translation-cache.js` uses canonical full cue lists, the existing mutex and R2 conditions to preserve concurrent and partial translations.
- D1 migration: `db/migrations/d1/20261025_gladia_submission_state.sql`; read-only unresolved-intent report: `db/operations/gladia-submission-audit.sql`.

See the [implementation record](reviews/cloudflare-functions-implementation-2026-10-25.md) for scope and deployment order.

### API edge-case test map

`tests/fixtures/cloudflare-edge-cases.mjs` inventories all 24 route modules; `tests/cloudflare-routes-edge-cases.integration.mjs` bundles them with the real middleware and runs local workerd with D1/R2/KV. An inventory assertion rejects future routes without a test entry. `tests/cloudflare-shared-edge-cases.test.mjs` adds deterministic shared-helper, body-boundary, cache and R2 publication checks to the default backend suite. The [coverage report](reviews/cloudflare-edge-cases-2026-10-25.md) distinguishes runtime contracts from existing financial/concurrency suites and remaining live-service limits.

## Diamond authorization and recovery

`services/transcript.service.js` verifies duration and atomically claims paid submission; `services/diamond.service.js` validates charge acknowledgements; `services/refund-recovery.js` requires committed terminal ledger evidence. The [diamond handoff](diamond-enforcement-2026-10-26.md) lists tests and read-only PostgreSQL/D1 checks. No frontend or mobile UI changes are required.

AI pricing follow-up: `/api/transcript` supports the `quoteOnly` preview mode and an optional confirmed `expectedDiamondCost` for new paid jobs. Never trust that field as a price override; reject a changed price before reservation/charge. Cached/active reuse quotes zero. Deploy backend support before mobile quote consumers; see the diamond enforcement handoff for the contract and tests.

AI billing metadata: `functions-src/services/video-metadata.service.js` owns official YouTube verification, quote caching, quota budget and provider backoff. `services/transcript.service.js` applies it to quotes/new jobs; `data/transcript-db.js` stores billing evidence. Apply `db/migrations/d1/20261026_verified_video_metadata.sql` before deployment. See `doc/verified-video-metadata-2026-10-26.md` and `tests/video-duration.test.mjs`.

Official display details share `services/video-metadata.service.js` with billing, persist snippet JSON, and hydrate `video_languages` through `api/video-info.js`. `services/category.service.js` maps official IDs into Voca groups. Migration: `20261026_video_metadata_details.sql`; focused coverage: `tests/video-details.test.mjs`.

Dictionary provider direction: `DictionaryProvider` passes the requested pair to the Naver parser. Naver result language codes select source direction and actual definition language; `DictionaryService` translates per-language groups and retains failed groups as labeled fallback entries. See the cache rollout note in `backend-api.md`.


### Video level consistency (2026-10-29)

Community reports cannot choose trusted provenance or overwrite verified difficulty records. Backend and Flutter share calibrated boundaries and label-derived tiers; responses return canonical saved values. See the video level hardening section in `backend-api.md` for contracts and validation. No migration or automatic regrading is needed.


### Transcript correctness update (2026-10-30)

The transcript endpoint preserves requested-native priority while allowing known native misses to reach cross-language R2 discovery. `TranscriptService.quoteAIJob` shares submission's AI-only cache reuse rule. Regression scenarios are in `tests/diamond-enforcement.integration.mjs`; contract details are in `doc/backend-api.md`. No schema or UI changes are involved.


Recommendation ordering (2026-11-01): `functions-src/services/recommendation.service.js` owns completion/difficulty priority, weighted scores and relevance-bounded creator spacing. `/api/recommended-videos` exposes additive ranking hints for Flutter; discovery bounds and web clients are unchanged. See [API details](backend-api.md#recommendation-ranking-polish-2026-11-01).

Recommendation discovery optimization (2026-11-01): `functions-src/data/video-info-db.js` owns bounded public browse-candidate caching; the API emits independent `X-Candidate-Cache` diagnostics. See [cache behavior and bounds](backend-api.md#recommendation-discovery-optimization-2026-11-01). Ranking and private response isolation remain separate.


Recommendation production release: `4e6ad152-0421-4b8d-a9e9-3b3c2168b11e` (2026-11-01). [Validation, cache ownership and Android test build](recommendation-optimization-deployment-2026-11-01.md).

Backend audit boundaries (2026-11-04): auth middleware classifies availability separately from token rejection; route callers propagate 503 before deriving anonymous ownership. Gladia recovery owns durable ingestion while transcript callers own optional enrichment. Recommendation discovery keeps COALESCE timestamp semantics with an additive matching expression index; metadata repair has bounded concurrency and conditional writes. See [verification report](backend-audit-verification-2026-11-04.md).

Production activation (2026-11-04): backend audit deployment `a59861b3-fd06-47de-a042-dc48650b8e81` and the matching D1 expression index are live. Existing API success payloads and web assets are preserved; no Flutter release is required. See [deployment verification](backend-audit-deployment-2026-11-04.md).


The D1 `video_languages.levels` map is the shared source for transcript, recommendation, and level submission responses. `functions-src/data/video-info-db.js` normalizes track language keys, preserves existing entries on caption saves, and validates cached recommendation levels against the catalog.

Server grading uses `services/video-grading-jobs.js` for job registration and status
and `services/video-grading.js` for grading and publication. The maintenance
route and native and AI caption flows share that job state.

## Landing page & BE↔FE alignment

- Root `/` serves `src/app/features/landing/landing-page.component.ts` (`publicPage` layout) with a dedicated `#download` section powered by `src/app/core/config/app-download.config.ts` (`APP_DOWNLOAD_TARGETS`) for Flutter Android/iOS releases, while `/?v=`, `/?id=`, and `/?playlist=` redirect seamlessly to `/video`.
- `TranscriptService`, `VideoLevelService`, `VideoHeaderComponent`, `VideoPageComponent`, `SubtitleDisplayComponent`, `VideoRecommendationService`, `SeoService`, and all five `src/app/i18n/*.json` locales align with backend 5-language support (`ja`, `zh`, `ko`, `en`, `vi`), tier AI duration caps (up to 45 mins / 1–4 diamonds), structured `levels` + `gradingStatus`, and backend transcript error codes (`NATIVE_PROVIDER_UNAVAILABLE`, `LIVESTREAM_NOT_SUPPORTED`, `VIDEO_DURATION_UNAVAILABLE`, `CAPTCHA_FAILED`, `DIAMOND_PRICE_CHANGED`).

### Scribe v3 ASR

Configured deployments route new AI jobs to ElevenLabs Scribe v3. Its signed webhook and provider lookup share the existing ingestion lease and publish to the same AI transcript cache and D1 catalog. The stored provider keeps existing Gladia jobs recoverable across the switch.

Polling and maintenance expire unconfirmed Scribe submissions after 15 minutes using the shared refund ledger. The existing webhook ingestion path can still publish late signed results.

The configured Scribe audio budget uses the existing D1 job rows and atomically checks verified duration when reserving a job. The provider billing anchor determines the cycle.

Shared subtitle translations are published by the Pages Functions translation path (`POST /api/dual-subtitles`, supporting canonical R2 fixed-chunk translation via `chunkIndex`/`chunkSize` with Google GTX + Microsoft Edge batch fallback in `functions-src/providers/lingva.js`). Public cache reads are rate-limited before R2 access. Clients keep their own generated translations.

The Scribe ingestion paths retain the provider word timeline alongside subtitle cues in R2. Transcript callers opt in with `includeWordTimings`.


The shared Supabase deployment chain lives in `voca_flutter/supabase/migrations`. LinguaTube deploys the Pages Functions and D1 migrations. A fresh Supabase environment must pass the Worker billing RPC contract checks before switching any traffic.

The video metadata service owns Cloudflare playback eligibility. The D1 video asset generation fences transcript and translation storage. The existing reconciliation route rechecks delisted videos and owns report-only or enabled asset retirement.
