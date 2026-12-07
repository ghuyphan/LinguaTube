# Backend API & Serverless Edge Reference

This guide covers the shared Pages Functions API at `https://voca.study/api/*`. The Angular client, Voca Flutter Web at `app.voca.study`, and native Flutter use this backend. See [web app and public links](map.md#web-app-and-public-links) for ownership of browser pages and mobile handoffs.

---

## 1. Dual Backend Runtime Model

Voca uses a dual backend model to maximize both developer productivity and production edge performance:

```
                  ┌────────────────────────────────────────┐
                  │          RUNTIME ENVIRONMENTS          │
                  └───────────────────┬────────────────────┘
                                      │
           ┌──────────────────────────┴──────────────────────────┐
           ▼                                                     ▼
 [ PRODUCTION & STAGING ]                                [ LOCAL DEVELOPMENT ]
 Cloudflare Pages Functions                              Node.js Express 5 Server
 Location: functions-src/ (compiled to functions/)       Location: server/server.js
 Bundled by: esbuild (scripts/build-functions.js)        Port: http://localhost:3001
 Runtime: Cloudflare Workers V8 Sandbox                  Proxy: Angular CLI (proxy.conf.json)
 Storage: D1 SQLite, R2 Buckets, KV Namespace            Storage: Local disk (server/transcripts_cache/)
 Subtitles: Supadata Native + Gladia AI                  Subtitles: Innertube (youtubei.js) + Gladia
```

### Local Dev Server Highlights (`server/server.js`)
- **Innertube Client**: Uses `youtubei.js` to fetch real YouTube timed-text tracks directly in local development without needing Cloudflare bindings.
- **Local Disk Cache with Traversal Defense**: Automatically persists discovered YouTube transcripts to `server/transcripts_cache/{videoId}_{lang}.json` sanitized against path traversal attacks.
- **Dev Mocks & Proxies**: Provides local handlers for `/api/dict`, `/api/tts` (Microsoft Edge Neural Azure synthesis), `/api/dual-subtitles`, `/api/tokenize/:lang` (unified `ja`, `zh`, `ko`, `en`), `/api/tokenize-batch/:lang`, `/api/translate/:source/:target/*` (with wildcard slug support), `/api/translate/batch` (GTX fallback), `/api/recommended-videos`, and `/api/diamonds`.

---

## 2. Middleware & Security Pipeline

Every incoming request passes through a multi-tier defense and rate-limiting pipeline:

### 2.1. Global Bot Defense (`_middleware.js` + `bot-defense.js`)
- Executed on all `/api/*` requests before route handlers.
- **User-Agent Blacklist**: Blocks automated scrapers and headless clients (e.g. `curl`, `python-requests`, `aiohttp`, `scrapy`, `axios`, `postmanruntime`, `gptbot`, `claudebot`, `bytespider`).
- **Cloudflare Threat Score**: If `request.cf.threatScore > 40`, request is rejected with `403 BOT_DETECTED`.
- **Preflight Bypass**: Automatically lets `OPTIONS` requests pass through.
- **Trusted Webhook Bypass**: Server-to-server webhook callbacks (`/api/payment/webhook` from payOS, `/api/gladia-webhook` from Gladia, and `/api/elevenlabs-webhook` from ElevenLabs) bypass the User-Agent check and use cryptographic HMAC-SHA256 signatures for authentication instead.

Supabase signing keys stay in isolate memory for up to 60 seconds. During emergency signing-key revocation, set the Pages Function environment variable `AUTH_FORCE_REMOTE_VERIFICATION=true` to verify every bearer token through Supabase Auth. Restore local verification after the upstream JWKS cache has refreshed.

### 2.2. Distributed In-Memory + KV Rate Limiter (`rate-limiter.js`)
To protect against DDoS and API credit depletion while strictly preserving Cloudflare KV's **1,000 writes/day free limit**:
- **In-Memory Fast Path**: Every warm Worker isolate maintains a local `memRateLimits` Map.
- **Smart KV Sync**: To keep daily KV writes safely under quota while preventing abuse:
  1. **Approximate Block Propagation with Flood Throttling**: If rate limit is first breached (`!allowed`), it immediately writes to KV to propagate an approximate block across edge locations. Subsequent blocked requests within the window are throttled in memory (syncing to KV at most once every 60s per client), preventing high-frequency 429 floods from exhausting KV write quotas.
  2. **Approaching Quota Protection**: When usage reaches $\ge 80\%$ of the allowed limit, it syncs to KV as an approximate cross-isolate checkpoint.
  3. **Mid-Quota Sampling**: When usage is $\ge 50\%$ of quota and has incremented by $\ge 25$ units (`KV_SYNC_SAMPLE_RATE = 25`), it syncs once.
  4. **Normal Usage Isolation**: Normal users operating comfortably below $50\%$ quota generate **zero KV writes** for rate limiting.
- **Tiered Quotas**:
  | Tier | Native Transcripts (/hr) | Dual Subs (/hr) | Dictionary (/hr) | Tokenize (/hr) | Translate Texts (/hr) |
  | :--- | :--- | :--- | :--- | :--- | :--- |
  | **Anonymous** | 20 | 5 | 100 | 100 | 2,000 |
  | **Free** | 30 | 10 | 100 | 100 | 5,000 |
  | **Pro** | 60 | 50 | 100 | 100 | 25,000 |
  | **Premium** | 120 | 100 | 100 | 100 | 100,000 |
- **CORS preflights** use `handleOptions()` and `getAllowedOrigin()` to match the incoming browser origin. The production web origins are `https://voca.study` and `https://app.voca.study`. The existing Pages preview pattern and local development ports remain supported. Preflight responses include `Vary: Origin`.


### 2.3. Supabase JWT Authentication (`auth.js`)
- Validates `Authorization: Bearer <token>` header with strict format and structure checks.
- **Cryptographic Verification**: Verifies tokens against the Supabase GoTrue Auth endpoint (`/auth/v1/user`) using the user's bearer token. Forged, tampered, or expired tokens are rejected immediately (fail-closed).
- **Warm-Isolate Profile Cache**: Validated sessions are cached in an in-memory `memTokenCache` (keyed by token hash) with a 5-minute TTL per edge worker isolate to eliminate redundant upstream auth round-trips.
- Queries Supabase REST API (`/rest/v1/profiles`) using `SUPABASE_SERVICE_ROLE_KEY` on cache miss to retrieve the user's verified `subscription_tier` and `diamonds`. If profile retrieval fails, the user is safely scoped with valid authentication but defaults to the free tier rather than granting elevated privileges.

### 2.4. Video Validator & Path Sanitization (`video-validator.js` & `utils.js`)
- **Strict Video ID Validation**: Rejects any `videoId` that fails `/^[a-zA-Z0-9_-]{11}$/`.
- **Path Traversal Defense**: `sanitizeVideoId` strips invalid characters and rejects strings with directory traversal patterns (`..`, `/`, `\`).
- **Duration Enforcement & Livestream Blocking**: Rejects requests for videos exceeding maximum durations:
  - Native captions (`innertube` / `supadata`): Max 3 hours (10,800s).
  - Whisper / Gladia AI transcription: Duration is verified from fresh server-side upstream metadata (Free: $\le 600$s, Pro: $\le 1,200$s, Premium: $\le 2,700$s). Quotes and new paid submissions use official YouTube Data API metadata. Client duration, cached catalog fields and subtitle endpoints never authorize a charge. Live broadcasts (`isLive: true`) are rejected immediately.
  - AI transcription: Max 10 mins (600s) for Guest/Free, 20 mins (1,200s) for Pro, 45 mins (2,700s) for Premium.
- Validates language whitelist: `['ja', 'ko', 'zh', 'en']`.
- Analyzes video title script using Unicode regex (e.g. rejects Cyrillic/Arabic titles when requesting Asian learning languages) using title hints from the request to bypass redundant oEmbed network calls.

### 2.5. SSRF Defense & Upstream URL Whitelisting
To prevent Server-Side Request Forgery (SSRF) and intranet penetration:
- **Upstream Host Whitelist**: All outgoing proxy or fetch requests are restricted to strict, verified hostnames (e.g. `api.gladia.io`, `jisho.org`, `jotoba.de`, `dict.naver.com`, `glosbe.com`). Requests to loopback (`127.0.0.1`, `localhost`), private RFC 1918 subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), or link-local cloud metadata endpoints (`169.254.169.254`) are rejected immediately.
- **Strict Gladia Result URL Validation**: In `/api/transcript` (and `server/server.js`), when a client provides a legacy `resultUrl`, the URL is parsed via `new URL(resultUrl)` and verified against:
  1. Protocol: strictly `https:`.
  2. Hostname: strictly `api.gladia.io`.
  3. Pathname: strictly matches regex `/^\/v2\/(transcription|pre-recorded)(\/[a-zA-Z0-9_/-]+)?$/`.
  Any deviation rejects the request with HTTP 400 `INVALID_RESULT_URL`.

---

## 3. Comprehensive Endpoint Reference

### 3.1. Unified Transcript API
- **Route**: `POST /api/transcript`
- **Source**: `functions-src/api/transcript.js`
- **Payload**:
  ```json
  {
    "videoId": "dQw4w9WgXcQ",
    "lang": "ja",
    "preferAI": false,
    "forceRefresh": false,
    "jobId": "job_1726325987000_abc123",
    "turnstileToken": "0.XXXXX",
    "duration": 240,
    "title": "Video Title",
    "channel": "Channel Name"
  }
  ```
   1. **R2 Multi-Language Cache Check, Pre-Baked Rich Tokens & AI Isolation**:
      - **Pre-Baked Rich Subtitles**: Transcripts saved to Cloudflare R2 (`transcripts/{videoId}/{lang}.json`) are pre-baked with full morphological tokens (`tokens: Token[]`), character-level ruby parts, Pinyin, and lemmas (`enrichSegmentsWithTokens`). When clients fetch `/api/transcript`, the returned `segments` already include tokens, allowing the frontend player to render Furigana/Pinyin with 0ms delay and skip separate `/api/tokenize-batch` network calls entirely.
      - **Self-Healing Legacy Upgrade**: When reading a legacy transcript from R2 that lacks tokens, the server automatically enriches the segments and writes the upgraded rich transcript back to R2 in the background via `context.waitUntil(saveTranscriptToR2(...))`.
      - When `preferAI: true`, the backend strictly isolates the requested language: it checks R2 **only** for an existing AI transcript of the exact requested language (`cleanVideoId, lang`). It never falls back to other candidate languages in R2, ensuring user requests for AI generation are never hijacked by pre-cached transcripts in other languages.
      - For native requests, an exact-language R2 hit avoids the provider call. R2 rejects objects whose stored language disagrees with the key and legacy native objects whose sampled text strongly contradicts their CJK label. When needed, the route checks up to six alternative keys, prioritizing stored transcript languages. An alternative is flagged with `languageMismatch: true`. Transcript HTTP responses with per-request diamond information use `Cache-Control: no-store`; reuse occurs inside the service through R2.
      - The response payload returns `availableLanguages: { native: string[], ai: string[] }`, where `ai` tracks are derived from server-verified `subLanguages` (transcripts confirmed in R2) excluding native YouTube captions.
  2. **Native Captions Fetch (Supadata and bounded failover)**: If `preferAI: false`, checks D1 `video_languages`, `ai_transcription_jobs`, and `no_transcript_cache` before touching upstream APIs:
     - **Active AI Job Short-Circuit**: On normal requests, checks D1 `ai_transcription_jobs` (`getActiveAiJob`) first. If an AI transcription job was previously submitted and is still pending or processing (e.g. user refreshed the page, switched tabs, or backgrounded the browser), it immediately returns `{ status: 'processing', jobId }`, seamlessly connecting the client to the existing job without double-deducting diamonds or returning `NO_NATIVE`.
     - **D1 Short-Circuit (< 20ms)**: If `video_languages` records `available_languages = '[]'` (video confirmed to have 0 native tracks) or if the requested language is not in the list (e.g. video has only `['en']` and user requested `zh`), returns immediately with `NO_NATIVE` or `languageMismatch: true`, completely bypassing upstream network latency.
     - **Supadata lookup**: The adapter sends the YouTube watch URL to [Supadata's transcript endpoint](https://docs.supadata.ai/get-transcript) with `mode=native`, rotating across all configured keys (`SUPADATA_API_KEY`, any numbered `SUPADATA_API_KEY_<N>`, and comma/whitespace-separated `SUPADATA_API_KEYS`). Cold lookups allow up to seven seconds per attempt, with a shared 14.5-second budget. A transient failure can trigger one recovery attempt, using the next key when available. Only HTTP 401, 402 and 429 trigger key cooldowns. A forced refresh with a saved track in the catalog retains the four-second budget and skips transient retries. HTTP 206 or an explicit `transcript-unavailable` response on HTTP 200 or 404 confirms a miss. A generic 404, a 202 job response, or exhausted retries leave caption availability unverified. Structured `native_caption_lookup` events record failure categories and attempt timings.
     - **Track verification**: The provider response must identify the track language and include usable cues. The API exposes the normalized `language` and preserves the provider tag as `trackLanguage` when known. `forceRefresh` uses native lookup even if an AI job is active. If fresh captions cannot be verified, refresh can return a validated saved copy in the requested language with `refreshDeferred: true` and `X-Cache: STALE`, including completed AI captions already available on normal reads. A confirmed miss or language mismatch follows the normal fallback path. Inconclusive or malformed results without a usable fallback return `503 NATIVE_PROVIDER_UNAVAILABLE` with `Retry-After`, and do not create negative cache records.
  3. **Global Negative Cache Defense & Automatic Eviction**: Negative caching (`markNoTranscript`) in D1 `no_transcript_cache` supports both per-language and global wildcard (`*`) scopes. When a transcript is successfully fetched or requested with `forceRefresh: true`, both specific language and wildcard entries are automatically purged (`deleteNoTranscript`).
  4. **3-Tier Intelligent Speech Chunking & HTML Cleaning (`splitRunOnSegments` & `cleanCueText`)**:
     - Strips HTML/VTT tags, decodes XML/HTML entities (`&quot;`, `&#39;`, `&amp;`), and eliminates sound effect noise (`[Music]`, `♪`).
     - **Sentence Boundary Splitting**: Splits on standard punctuation (`。！？!?\n`).
     - **CJK Discourse Markers & Particles**: For unpunctuated Chinese/Japanese monologues, splits cleanly at discourse transitions (`而且|但是|所以|然后|因为|就是|可是|不过|虽然|那么` / `は|が|を|に|で|へと|から|まで`) while maintaining duration ($\ge 1.0$s) and readability.
     - **Soft Length Clamping**: Enforces natural reading bounds (20–22 CJK characters, 60 Latin characters) with `MAX_CUE_DURATION = 5.0s`.
  5. **AI Generation (Gladia V2 Pre-Recorded) - Asynchronous Webhook-Driven Pipeline**:
     - Verifies Turnstile token (`verifyTurnstileToken`).
     - Verifies Diamond balance ($> 0$) and calculates duration-based cost (1 to 4 diamonds).
     - **Pre-check R2**: Ensures no transcript already exists in R2 before consuming diamonds.
     - **Atomic Lock Reservation (`reserveAiJob`)**: Inserts a new job record with `status: 'queued'` into D1 `ai_transcription_jobs`. The SQLite Partial Unique Index (`WHERE status IN ('queued', 'processing')`) guarantees strict atomic deduplication across concurrent requests from multiple browser tabs or devices.
     - With `ASR_PROVIDER=elevenlabs`, submits the YouTube watch URL to Scribe v3 with an asynchronous webhook and the durable Voca job ID in webhook metadata.
     - On Gladia deployments, submits the YouTube URL to Gladia `https://api.gladia.io/v2/pre-recorded` with `sentences: true` and a registered callback URL: `https://{host}/api/gladia-webhook?token={derivedToken}&jobId={jobId}&videoId={videoId}&lang={lang}`.
     - Once the provider acknowledges job creation, activates the job in D1 with the provider transcription ID and transitions status to `'processing'`.
     - Returns `{ status: 'processing', jobId }` immediately ($\sim 1.0\text{--}1.5$s response), entirely eliminating raw Gladia URLs (`resultUrl`) from the client and preventing edge connection timeouts (524).
     - **Active AI Job Short-Circuit & Freshness Guard**: Checks D1 `ai_transcription_jobs` (`getActiveAiJob`) first. If an AI job is already processing, returns `{ status: 'processing', jobId }`. However, if `forceRefresh: true` is passed (e.g. user requested regeneration after a timeout or error), any existing queued/processing record is superseded through a durable failure/refund transition when not leased, with the original record retained, allowing a new reservation without erasing financial history.
  6. **Opaque Job Status Polling & Server-Side Self-Healing (`pollAiJobStatus`)**:
     - Client polls status using the opaque `jobId` every 4–8 seconds (managed by root `AiJobManagerService`).
     - **Edge D1 Read (< 15ms)**: Polling requests check D1 `ai_transcription_jobs` by `jobId`. If the job is `completed`, the server loads the segments directly from R2 and responds with HTTP 200 `{ success: true, segments, source: 'ai' }`.
     - **R2 Storage Self-Healing**: If `jobId` is missing from D1 (due to retention expiration or dev server reboot), the endpoint checks Cloudflare R2 for `transcripts/{videoId}/{lang}.json`. If completed segments exist, it self-heals and immediately delivers `status: 'done'` with full cues.
     - **Server-Side Self-Healing Fallback**: After 15 seconds, the worker may look up the stored provider transcription ID. A completed result is published through the same ingestion lease as webhook recovery.
     - **Automated Idempotent Diamond Refund**: If Gladia reports failure or rejects the audio, `atomicFailAndRefundAiJob` atomically transitions the job to `'failed'` in D1 and triggers `refundDiamond()` via Supabase REST API (using `SUPABASE_SERVICE_ROLE_KEY`) to restore the user's credits. Double-refunds are mathematically prevented by single-transaction state checks.

---

### 3.2. Gladia Asynchronous Webhook Receiver
The Scribe receiver at `POST /api/elevenlabs-webhook` verifies the signed raw request, then commits callback work before acknowledging it. Recovery publishes timestamped cues to the existing AI transcript cache and registers the video and language in D1 before completion. A retry or a lost submission response must never send a second provider POST.

Send `includeWordTimings: true` to check a completed AI track (ElevenLabs Scribe or Gladia v2 fallback) for word timing. Responses with timings return `hasWordTimings: true`. Only authenticated Pro and Premium subscribers also receive `wordTimings`, with `text`, `start`, and `end` in video seconds. These responses use private, no-store caching. Quotes and legacy tracks without timings omit both fields.

Scribe outbound requests use manual redirect handling on Workers. A submission with no provider ID or pending callback expires after 15 minutes on job polling or maintenance and enters the existing diamond refund flow. Polling returns `AI_JOB_FAILED` so existing app versions discard the saved job. A late signed result can still populate the transcript cache and catalog after the refund.

Scribe jobs with unconfirmed submission time out after 15 minutes. Accepted jobs time out after one hour if recovery has not produced a result. Timeouts release the job and queue an idempotent diamond refund. An authenticated late result can still publish.

With `ELEVENLABS_BILLING_ANCHOR` configured, new Scribe jobs share a 25-hour budget per billing month. Quotes report `AI_AUDIO_BUDGET_EXHAUSTED` when the verified duration exceeds the available budget. Submission reserves time atomically in D1 before charging diamonds and returns HTTP 429 with the same code if another request used the remaining capacity. Cached tracks and active jobs bypass the check. Definite rejections release capacity. Uncertain submissions count against the budget even if Voca refunds the diamonds.

- **Route**: `POST /api/gladia-webhook`
- **Source**: `functions-src/api/gladia-webhook.js`
- **Dual-Authentication Security**:
  1. **Svix HMAC-SHA256 Verification (Primary)**: Validates standard webhook headers (`svix-id`, `svix-timestamp`, `svix-signature`) against `GLADIA_WEBHOOK_SECRET` using Web Crypto API (`crypto.subtle`). Enforces a strict 5-minute replay tolerance window.
  2. **Derived HMAC-SHA256 Token (Zero-Downtime Fallback)**: If Svix headers are missing or `GLADIA_WEBHOOK_SECRET` is not yet provisioned, validates `?token=...` calculated as `HMAC-SHA256(GLADIA_API_KEY, jobId:videoId:lang)`. Constant-time comparison prevents timing attacks.
- **Sub-40ms Acknowledgment**:
  - Immediately validates signature/token and responds with HTTP 200 `{ success: true, message: "Webhook acknowledged" }` in $<40$ms, satisfying Gladia's delivery timeout requirements.
- **`context.waitUntil()` Background Processing**:
  - Edge Worker isolates continue background execution after the HTTP response is sent.
  - On `transcription.success`: Robustly parses transcript payload via `extractGladiaResult` (grouping per-word timestamps with the shared `buildSegmentsFromWords` helper so cue boundaries stay locked to `wordTimings`, or falling back to `extractGladiaSegments` for legacy payloads without `words`), normalizes language codes (including ISO 639-2/3 like `cmn`/`jpn`/`kor`), persists `segments` and `wordTimings` to Cloudflare R2 (`transcripts/{videoId}/{lang}.ai.json`), updates D1 `video_languages`, and marks D1 `ai_transcription_jobs` as `'completed'`.
  - On `transcription.failure`: Calls `atomicFailAndRefundAiJob()`, transitions status to `'failed'`, records error diagnostics, and refunds the user's deducted Diamonds via Supabase RPC (`refund_user_diamonds`) with atomic row-level locks (`FOR UPDATE`).
  - **Zombie Job Auto-Expiration & Refund**: If an AI transcription job remains in `'pending'` or `'processing'` for longer than 15 minutes without progress, `getActiveAiJob()` automatically marks the job as `'failed'` (`timeout_expired`) and issues a diamond refund to prevent user credit forfeiture.

---

### 3.3. Unified Dictionary API
- **Route**: `GET /api/dict?word={word}&from={learningLang}&to={uiLang}`
- **Source**: `functions-src/api/dict.js`
- **Supported `from` languages**: `ja`, `zh`, `ko`, `en`, `vi`
- **Supported `to` languages**: `ja`, `zh`, `ko`, `en`, `vi`, `ru`. Russian definitions use the English dictionary route and translation.
- **Response Format**:
  ```json
  {
    "word": "勉強",
    "from": "ja",
    "to": "en",
    "source": "jotoba",
    "entries": [
      {
        "word": "勉強",
        "reading": "べんきょう",
        "definitions": ["study", "diligence", "discount"],
        "partOfSpeech": "noun, suru verb",
        "level": 5,
        "audio": "https://jotoba.de/audio/..."
      }
    ],
    "timestamp": 1725513600000
  }
  ```
- **Provider Routing Matrix**:
  - `ja -> en`: Jotoba (primary with JLPT & POS objects) $\rightarrow$ Jisho.org (fallback)
  - `ja -> vi`: Mazii API (`javi`)
  - `ja -> ko`: Naver Japanese-Korean (`jako`) with native Japanese audio
  - `ja -> zh`: Mazii Japanese-Chinese (`jacn`)
  - `ja -> ja`: Jisho.org English glosses translated to Japanese
  - `zh -> en`: MDBG HTML parser with clean Pinyin
  - `zh -> vi`: Glosbe Chinese-Vietnamese with automated Pinyin
  - `zh -> ko`: Naver Chinese-Korean (`zhko`) with authentic Pinyin
  - `zh -> ja`: Glosbe Chinese-Japanese
  - `zh -> zh`: MDBG English glosses translated to Chinese
  - `ko -> en`: Naver Korean-English (`enko`)
  - `ko -> vi`: Naver Korean-Vietnamese (`kovi`) $\rightarrow$ KRDict (National Institute of Korean Language) $\rightarrow$ Glosbe
  - `ko -> ja`: Naver Korean-Japanese (`koja`)
  - `ko -> zh`: Naver Korean-Chinese (`kozh`)
  - `ko -> ko`: Naver Korean Monolingual Standard Dictionary (`koko`)
  - `en -> en`: Naver Oxford English (`enen`) $\rightarrow$ Datamuse API $\rightarrow$ Free Dictionary API
  - `en -> vi`: Glosbe $\rightarrow$ Naver English-Vietnamese (`envi`)
  - `en -> ja`: Naver English-Japanese (`enja`) $\rightarrow$ Jisho.org
  - `en -> ko`: Naver Oxford English-Korean (`enko`)
  - `vi -> vi`: Vietnamese Wiktionary extract (`vi.wiktionary.org`, IPA + Vietnamese glosses)
  - `vi -> en`: English Wiktionary REST API (`en.wiktionary.org`) $\rightarrow$ Glosbe
  - `vi -> ja / zh`: Glosbe bilingual dictionary with English dictionary and translation fallback
  - `vi -> ko`: Naver Korean-Vietnamese $\rightarrow$ Glosbe, with English dictionary and translation fallback
- **Query Relevance Ranking & Multi-Reading Formatting**:
  - **Relevance Scoring**: Upstream dictionary results (Mazii, Jotoba) are dynamically scored against the query word: exact headword match (100 pts), primary reading match (85 pts), secondary reading match (50 pts), prefix match (40 pts), and `uk` (usually kana) bonus (+15 pts). This ensures kana queries (e.g. `いる`) prioritize true targets (`居る` / `要る`) over words where the query is only a secondary or archaic reading (`入る`).
  - **Clean Multi-Reading Delimiters**: Space-delimited upstream readings are parsed and formatted with clean slashes (`はいる / いる`) and converted to romanization (`hairu / iru`), preventing concatenated syllable runs in client display.
- **Caching and upstream limits**. Matching cold requests share work within an isolate. A named regional Cache API namespace stores dictionary results for reuse across isolates in the same data center. Dictionary result caching uses no KV reads or writes. The request quota still uses KV. Regular results expire after seven days. Fallback and confirmed-empty results expire after 60 seconds. HTTP freshness uses the remaining lifetime and provider uncertainty returns a noncacheable 503.
- **Provider protection**. Each isolate allows 12 active and 36 waiting lookups per provider. Time spent waiting counts toward the provider deadline. Upstream 403 and 429 responses pause that provider in the isolate for at least 30 seconds and honor longer `Retry-After` values. Logs identify the provider, response status, and failure class. The cache and limits operate regionally and per isolate, respectively.
- **Match quality**. Multiword requests require the full headword or reading before accepting a provider result. Metadata enrichment requires the same headword and a compatible reading. Monolingual translations that only echo the headword return the labeled original gloss instead.
- **Local parity**. Express uses the same Pages handler and parser contracts. Cloudflare's regional cache is available in the Pages runtime.

---

### 3.4. Dual Subtitles API
- **Route**: `GET /api/dual-subtitles` (Browser cache lookup) & `POST /api/dual-subtitles` (Live translation and legacy save acknowledgement)
- **Source**: `functions-src/api/dual-subtitles.js`
- **GET Request**:
  - `GET /api/dual-subtitles?videoId={videoId}&sourceLang={sourceLang}&targetLang={targetLang}`
  - Returns `{ segments: [...], cached: true }` with browser-only caching headers on cache hits, avoiding POST overhead for already-translated videos.
- **POST Payload**:
  ```json
  {
    "videoId": "abc123xyz",
    "sourceLang": "ja",
    "targetLang": "en",
    "segments": [
      { "id": 0, "start": 1.2, "duration": 3.0, "text": "こんにちは" }
    ],
    "onlyCache": false,
    "forceRefresh": false,
    "saveOnly": false
  }
  ```
- **Cache-First Fast Lookup (`onlyCache: true` or `?onlyCache=true`)**:
  - Checks Cloudflare R2 (`translations/{videoId}/{sourceLang}-{targetLang}.json`) or local disk cache (`server/transcripts_cache/`).
  - Does not require a `segments` payload on cache checks, eliminating unnecessary payload overhead.
  - If cached transcript exists: Returns `{ success: true, segments: [...], cached: true }`.
  - If not cached: Returns `{ success: true, segments: [], cached: false }` immediately without triggering batch translation, allowing the client to initiate immediate playback and lazy-load upcoming cues in background chunks.
- **Cached read quota**: Valid GET and POST reads share a 60-per-minute approximate IP quota, checked before accessing R2. Throttled responses include `Retry-After`. Existing live translation limits still apply.
- **Legacy Client Saves (`saveOnly: true` or `onlySave: true`)**:
  - Signed-in clients receive `success: true, saved: false, cached: false`. The submitted translations stay on the client.
  - Shared R2 objects and D1 metadata come from server-generated translations.
- **Canonical Server-Side Chunk Translation (`chunkIndex` + optional `chunkSize`, 1–40)**:
  - Accepts `{ videoId, sourceLang, targetLang, chunkIndex, chunkSize?, forceRefresh? }` without client-submitted `segments`.
  - Reads the canonical transcript slice directly from Cloudflare R2 (`transcripts/{videoId}/{sourceLang}.json` or `.ai.json`), returns existing cached translations immediately (`cached: true`, 0 translation quota deducted), or translates missing cues on the server and merge-saves verified translations into `translations/{videoId}/{sourceLang}-{targetLang}.json` via `saveTranslation(..., { requireCanonical: true })`.
  - Uses cue-unit rate limiting (`TRANSLATION_RATE_LIMIT`, matching `/api/translate/batch`) on missing cues only, enabling whole-video permanent R2 crowd-caching across fixed 40-cue slices without hitting the legacy 5/hr request cap. Returns `404` (`CANONICAL_NOT_FOUND`) when no canonical R2 transcript exists.
- **Process (Live / Fallback Requests)**:
  - Checks R2 cache: `translations/{videoId}/{sourceLang}-{targetLang}.json`. Automatically detects and invalidates legacy poisoned cache entries where translation mirrored source text.
  - **Worker Timeout Protection**: Live translation requests in `/api/dual-subtitles` are capped at 40 segments (`BATCH_SIZE`) to prevent Cloudflare Worker 30-second execution timeouts. Larger transcripts stream fixed 40-cue chunks via `chunkIndex` (with R2 persistence) or fall back to `/api/translate/batch`.
  - Batch translates subtitle text chunks using tagged XML boundary protection (`<t id="N">...</t>`) via direct Google Translate GTX hedged after 700ms with Microsoft Edge free batch translation (`edge.microsoft.com/translate/auth` -> `api-edge.cognitive.microsofttranslator.com`) before per-cue Mozhi/MyMemory recovery. Warm-isolate negative miss caching (20s TTL) accelerates repeated cache-miss `GET` checks.
  - **Fault-Tolerant XML Tag Extraction & Boundary Defense**: `decodeTaggedTranslations` tolerates machine-translated formatting anomalies, including unicode and curly quotation marks (`“`, `”`, `‘`, `’`, `«`, `»`), spacing irregularities, and out-of-order responses without crashing or dropping cues. Negative lookahead (`(?:(?!(?:<|&lt;)[\s]*t[\s]+id)[\s\S])*?`) prevents unclosed tags (e.g. from repeated vocalizations/screams) from swallowing subsequent cues, and strict protocol sanitization discards corrupted boundaries for seamless single-item recovery without leaking internal `<t id="N">` tags into user subtitles or R2 storage.
- **Thundering Herd / Cache Stampede Defense (`inFlightTranslations`)**: After per-caller validation, R2 cache lookup, authentication, and rate-limit enforcement, an isolate-level promise map deduplicates concurrent batch translation requests for the same `videoId:sourceLang:targetLang` segment slice. When multiple users or components request translation for an un-cached video simultaneously, only one upstream job is dispatched; other concurrent requests await the shared translation result and attach their own rate-limit headers, eliminating 429 upstream rate-limiting and CPU waste without leaking rate-limit or auth state between callers.
- **R2 Read-Modify-Write Serialization (`inFlightSaves`)**: In `translation-cache.js`, an isolate-level mutex serializes concurrent translation commits for the same subtitle object key. Concurrent writes are sequenced so each read-and-merge incorporates the previous write's updated cues instead of clobbering them.
- **Rate Limiting**: 
  - Live Translation Quota: Tiered hourly quota (anonymous: 5, free: 15, pro: 60, premium: 120 requests/hr).

---


### 3.5. Single Text Translation API
- **Route**: `GET /api/translate/[[path]]`
- **Source**: `functions-src/api/translate/[[path]].js`
- **Format**: `/api/translate/{source}/{target}/{text}`
- **Process**:
  - Verifies tiered rate limits based on unique translated characters/texts.
  - Translates text via Lingva instance rotation with Google Translate GTX fallback.

---

### 3.6. Batch Translation API
- **Route**: `POST /api/translate/batch`
- **Source**: `functions-src/api/translate/batch.js`
- **Payload**:
  ```json
  {
    "texts": ["Hello", "World", "Good morning"],
    "source": "en",
    "target": "vi"
  }
  ```
- **Max Batch Size**: 80 texts per request (optimized for Workers Paid).
- **Supported Languages**: Validates source against `['ja', 'zh', 'ko', 'en', 'vi', 'ru', 'de', 'es', 'fr', 'auto']` and target against `['ja', 'zh', 'ko', 'en', 'vi', 'ru', 'de', 'es', 'fr']` (`SUPPORTED_TRANSLATION_TARGETS`). Source `'auto'` triggers automatic language detection in the upstream translation provider.
- **Rate Limiting**: Tiered hourly quota based on subscription (anonymous: 3,000, free: 8,000, pro: 35,000, premium: 100,000 texts/hr).
- **Process & KV Quota Preservation (Rule 2)**:
  - Deduplicates texts before rate-limit unit deduction.
  - Checks warm worker isolate in-memory LRU phrase cache (`memPhraseCache`) for common subtitle phrases (e.g. greetings, common responses) to eliminate redundant network calls.
  - Checks warm isolate batch cache (`memBatchCache`) and existing KV entries before requesting external translation.
  - Concurrent misses for the same batch share the translation results. Each caller is metered separately and receives its own response and quota headers.
  - Translates missing items in bulk using XML-tagged index batching (`<t id="N">...</t>`) via Lingva/GTX with targeted individual recovery for any missing tags (avoiding 35x sequential fallback loops). Returns `null` on failed items instead of echoing back untranslated source text.
  - **Zero KV Writes on Intermediate Slices**: Caches translated batches in isolate memory (`memBatchCache`). Full dual subtitles are permanently stored in Cloudflare R2 via `/api/dual-subtitles` write-back once $\ge 80\%$ translated, completely eliminating redundant KV write consumption on chunks.

---

### 3.7. Tokenization Endpoints
- **Routes**:
  - `POST /api/tokenize/:lang` (Single text block)
  - `POST /api/tokenize-batch/:lang` (Array of up to 800 texts for bulk subtitle tokenization under 10ms CPU)
- **Source**: `functions-src/api/tokenize/[lang].js`, `functions-src/api/tokenize-batch/[lang].js`
- **Dual-Layer Cache Architecture**:
  - In-memory warm isolate cache (`memTokenBatchCache`, up to 100 videos) resolves repeated requests in $<0.1$ms (`X-Cache: HIT-MEM`).
  - Cloudflare KV (`tokens:v7:{lang}:{videoId}:{textsHash}` (`v8` for Japanese)) provides edge persistence across isolates.
  - Cache hits consume **0 rate limit quota** and return with `X-Cache: HIT`.
  - **Isolated In-Flight Coalescing (`inFlightBatches`)**: Concurrent misses execute per-caller auth, rate-limit, and `request.signal` abort checks independently while sharing only the underlying tokenization work, preventing caller aborts or 429 states from poisoning other callers.
- **Caching**: 30-day TTL in Cloudflare KV.
- **Rate Limiting (Cache Miss Only)**:
  - Anonymous: 60 req/hr
  - Free (Signed-in): 150 req/hr
  - Pro: 1,500 req/hr
  - Premium: 2,000 req/hr
- **Frontend Integration**: `SubtitleService` tokenizes all cues up front on video load (1 request per video for up to 800 cues), passes the Supabase bearer token, and activates an automatic client-side circuit breaker upon receiving HTTP 429. Zero network requests occur during video playback.
- **Edge Cold-Start & Startup CPU Optimization**:
  - Heavy NLP modules (`compromise`, `pinyin-pro`, `hangul-romanization`) are loaded dynamically on demand (`await import(...)`) rather than statically at module import.
  - This completely eliminates top-level synchronous module initialization at Worker startup, staying well within Cloudflare's strict CPU time limits (avoiding `Script startup exceeded CPU time limit`).
  - Production bundles in `functions/` are compiled via esbuild with `minify: true`, cutting bundle sizes by over 30% and speeding up isolate cold starts.

---

### 3.8. Video Info Discovery API
- **Route**: `GET /api/video-info?videoId={videoId}`
- **Source**: `functions-src/api/video-info.js`
- **Response** `{ videoId, title, duration, availableLanguages, subLanguages, hasAutoCaptions, channel, channelAvatar, levels, embeddable, playbackAvailability }`
- The official YouTube Data API supplies display details and country restrictions. D1 retains the shared provider metadata and transcript languages. The server evaluates country availability per request using Cloudflare's viewer country and returns `Cache-Control: private, no-store`.
- `playbackAvailability` is `region_blocked` when YouTube's allow/block lists deny the viewer's country, `embed_blocked` when YouTube explicitly disables embedding, `unknown` when a country restriction exists and the viewer's country is unavailable, or `available` when these checks permit playback. Confirmed country blocks take precedence when both restrictions apply. The existing `embeddable` flag remains compatible with older clients. A video that is confirmed unavailable from YouTube still returns HTTP 404 with `VIDEO_UNAVAILABLE`.
- Display lookups store verified country restrictions separately from the global embed flag. Official `status.embeddable === false` continues to globally delist a video. The endpoint allows up to 120 requests per minute per IP.

---

### 3.8b. Unplayable / Embed-Blocked Video Auto-Delist API
- **Route**: `POST /api/video-unplayable`
- **Source**: `functions-src/api/video-unplayable.js`, `functions-src/data/video-info-db.js` (`markVideoEmbedBlocked`)
- **Request Body**: `{ videoId: string, errorCode?: number }` (accepts permanent YouTube IFrame error codes `100`, `101`, `150`; non-permanent codes like `2` or `5` are ignored).
- **Anti-Abuse Verification** independently checks the YouTube embed response. Explicit embed-disable messages (`embed_disabled`), private/removed/copyright-takedown notices (`video_unavailable`), age-restriction gates (`age_restricted`), or HTTP 404 (`not_found`) set `embed_blocked = 1`. Country-restriction messages and generic `UNPLAYABLE`/`Video unavailable` responses leave the global flag unchanged. Client `'embed_disabled'` reports are preserved atomically in SQL (`saveVideoAvailabilityChecks`) so catalog reconciliation (`videos.list`) cannot clear them unless the video is confirmed `video_unavailable` (404/deleted).
- **Rate Limit**: 30 requests / 60 seconds per IP.

---

### 3.9. Diamond Credits API
- **Route**: `GET /api/diamonds`
- **Source**: `functions-src/api/diamonds.js`
- **Response**:
  ```json
  {
    "success": true,
    "diamonds": 5,
    "maxDiamonds": 5,
    "nextRegenAt": 1725732000000,
    "regenIntervalMs": 1500000,
    "tier": "free",
    "maxVideoDurationSec": 900
  }
  ```
- **Multi-Tier Quotas & Regeneration**:
  | Tier | Max Diamonds | Regen Interval | Max AI Video Duration |
  | :--- | :--- | :--- | :--- |
  | **Anonymous** | 3 | 30 minutes | 10 minutes (600s) |
  | **Free** (Signed in) | 5 | 25 minutes | 10 minutes (600s) |
  | **Pro** | 10 | 15 minutes | 20 minutes (1,200s) |
  | **Premium** | 25 | 5 minutes | 45 minutes (2,700s) |

  Apply `db/migrations/20261121_diamond_refill_intervals.sql` to Supabase with the backend release so the signed-in balance and the API countdown use the same intervals.
- **Dynamic Cost Scaling**:
  - $\le 10$ minutes: **1 Diamond credit**
  - $10$–$20$ minutes: **2 Diamond credits**
  - $20$–$35$ minutes: **3 Diamond credits**
  - $35$–$45$ minutes: **4 Diamond credits**
- **Quotas & Performance Optimization**:
  - **Atomic Supabase RPC Functions (`consume_user_diamonds`, `refund_user_diamonds`)**: Deductions and refunds use PostgreSQL stored functions executing `SELECT diamonds FROM profiles WHERE id = target_user_id FOR UPDATE`, preventing race conditions and double-spending across concurrent requests. If balance is insufficient, the transaction fails closed.
  - **Anonymous Diamond Isolate Mutex (`activeAnonConsumptions`)**: Concurrent requests from the same anonymous client are guarded by an in-flight Promise mutex within each warm Cloudflare worker isolate. This eliminates race windows where parallel requests could exploit KV read-then-write latency to double-spend the anonymous diamond quota.
  - **Bounded LRU Memory Cache**: Authenticated user diamond state is cached in memory with a hard ceiling (`MAX_MEM_DIAMONDS_CACHE = 1,000`), automatically evicting oldest entries to prevent Worker isolate memory bloat.
  - **Anonymous Tier Caching**: Warm edge isolates cache anonymous user diamond status in `memDiamondsCache` with 60s TTL, throttling KV writes to preserve the 1,000 writes/day free limit.

---

### 3.10. Recommended Videos API (Verified Database Transcripts & Edge Ranking)
- **Routes**:
  - `POST /api/recommended-videos` (Personalized Edge Ranking with learner context)
  - `GET /api/recommended-videos?lang={lang}&tier={tier}&limit={limit}&offset={offset}&q={query}&seed={seed}` (Standard / Crawlers)
- **Source**: `functions-src/api/recommended-videos.js`, `functions-src/services/recommendation.service.js`
- **Request Parameters & Body**:
  - `lang`: Target learning language (`ja`, `ko`, `zh`, `en`, defaults to `ja`).
  - `tier`: Optional proficiency tier (`beginner`, `elementary`, `intermediate`, `upper_intermediate`, `advanced`).
  - `limit`: Maximum items to return (1-50, default `12`).
  - `offset`: Optional pagination offset (default `0`) for infinite scrolling feeds.
  - `q` / `query`: Optional search keyword (up to 100 characters). Literal substring matching checks titles, channels, and tags. Indexed catalog fields and queries use the same Unicode NFKC normalization and lowercase conversion. Exact and prefix title matches enter the candidate window before recency-only matches. Rows awaiting normalization retain literal matching against their original metadata.
  - `level`: Optional framework badge for keyword search. Explicit conflicting badges are excluded before pagination. Generic metadata can still match the chosen tier.
  - `sessionSeed`: Optional integer seed ensuring deterministic serendipity jitter and duplicate-free pagination across infinite scroll pages.
  - `refresh`: Optional boolean (`true`). Bypasses caches and applies fresh session randomization.
  - `context`: Optional compact learner digest:
    - `watched`: Array of completed video IDs.
    - `inProgress`: Record mapping `videoId -> progressPercentage`.
    - `favorites`: Array of favorited video IDs.
    - `topChannels`: Array of top viewed channel names (for creator affinity).
    - `dominantTier`: Inferred proficiency tier from watch history.
    - `vocabWords`: Array of active SRS flashcard vocabulary words (for title matching and `✨ study words` tagging).
- **Server-Side Edge Ranking Engine (`recommendation.service.js`)**:
  - Candidate retrieval fills a fixed window of up to 200 eligible videos from D1 `video_languages`, independent of offset, page size and seed. Metadata keyset scanning is bounded to 20 batches of 200; level and exact transcript-language eligibility precede insertion. A scan-budget breach is 503, not a false empty feed.
  - Applies 6-factor heuristic scoring in Worker memory (production latency must be measured):
    1. **History & Completion**: Unwatched (+40 exploration bonus), In-progress (+35 resume boost), Completed ($\ge 85\%$, -70 demotion), Favorites (+20).
    2. **Creator Affinity**: Detects channels the user frequents, granting +10 to +30 points.
    3. **Active Vocabulary Overlap**: Matches video titles and creator `tags` against user's active flashcards (+25 to +45 points), attaching `matchedWords` tags directly to the response (search mode also boosts token matches in `tags` by +20).
    4. **Duration Sweet Spot**: Optimal 3–12 min study sessions (+20), 12–20 mins (+10), penalizing $<1.5$ min or $>40$ min.
    5. **Full 5-Tier Krashen Curve**: Rewards comfortable level $i$ (+20), stretch level $i+1$ (+12), and review level $i-1$ (+6); penalizes overly basic videos ($\le i-2$, -10), ungraded videos for beginners (-5), and videos at least two tiers above the learner ($\ge i+2$, -20, plus hard comparator demotion) when no explicit tier is requested.
    6. **Deterministic Serendipity Jitter**: Seeded pseudo-random $\pm 12$ pts variation ensuring variety without breaking pagination.
  - **2-Slot Channel De-Clustering**: Greedy sliding window inspects the previous two emitted creators (preferring a comparable 3rd creator when available, falling back to 1-slot separation) and retains within-creator relevance order.
  - Slices cleanly at `[offset, offset + limit]` with `hasMore: (offset + limit) < ranked.length`.
- **Database & Cloudflare Storage Discovery**:
  - Queries Cloudflare D1 `video_languages` table for verified transcripts stored on our server (`sub_languages LIKE '%"lang"%'`), with fallback to `available_languages` only if `sub_languages` is unpopulated.
  - Learning-feed language follows the spoken or sung audio. A single speech-recognition language can correct the catalog label; when it conflicts with both the declared audio and the native captions, the video is withheld until the evidence is clearer. Translated subtitle languages remain available in the response without qualifying the video for another language feed.
  - Multi-Language Support: Videos can store multiple verified transcript languages in `sub_languages` (e.g. `["ja", "en"]`), returned in `languages` for accurate multi-lingual badges (`JA / EN`).
  - Strict Server Verification: Verifies that transcript files (`transcripts/{videoId}/{lang}.json`) actually exist on our server (Cloudflare R2 storage / dev cache) before recommending, eliminating phantom recommendations and un-transcribed language badges.
  - Subrequest Quota Safety (`MAX_R2_HEAD_CHECKS = 10`): R2 object existence checks are strictly budgeted to a maximum of 10 HEAD requests per invocation.
- **Reliability and privacy**: POST JSON is bounded to 64 KiB (400 for invalid JSON/types; 413 for oversized bodies). Context collections are bounded: 200 watched/progress/favorite entries, ten channels, 50 unique vocabulary words. Latin vocabulary matches word boundaries; CJK vocabulary matches phrases. Personalized requests, including favorites-only and tier-only context, bypass shared caches. D1/R2 outages return 503. Stable pagination assumes unchanged catalog/query/seed/context. An incomplete keyword scan returns 503 with `Retry-After`. Exhausting an eligible result window returns `hasMore: false`. Keyword requests log duration, discovery query count and D1 rows read when available. The catalog reverse-index migration speeds up maintenance by video ID.
- **Viewer-country eligibility** applies to browse, keyword search, and `/api/related-videos` before discovery fills its candidate window and before ranking or pagination. Warm candidate cache hits (`SimpleLRUCache` per isolate + Cloudflare edge cache) re-filter current `embed_blocked` and `region_restriction` state against D1 prior to ranking and pagination slicing so delisted/restricted items never shrink pages or skew `hasMore`. Known country-limited videos are omitted when the viewer's country is unknown. Legacy rows become country-aware as the metadata backfill reaches them.
- **Validation**: `tests/recommendations.test.mjs` exercises real SQLite on Node 22.13+. `node tests/recommendation-benchmark.mjs` compares working source with Git HEAD using a fixed local catalog; it measures engineering fixtures, not engagement or production latency.
- **Response**:
  ```json
  {
    "success": true,
    "language": "ja",
    "tier": "elementary",
    "count": 12,
    "offset": 0,
    "hasMore": true,
    "videos": [
      {
        "videoId": "BZRT37f8zZY",
        "title": "Japanese Listening Practice for Beginners - JLPT N4 Story",
        "channel": "Japanese Immersion",
        "duration": 420,
        "thumbnail": "https://i.ytimg.com/vi/BZRT37f8zZY/mqdefault.jpg",
        "languages": ["ja", "en"],
        "level": "JLPT N4",
        "tier": "elementary",
        "resumeProgress": 45,
        "matchedWords": ["練習", "物語"],
        "updatedAt": 1725732000
      }
    ],
    "source": "cloudflare:personalized"
  }
  ```

---

### 3.11. Legacy Reverse Proxy (Sunset / Retired)
- **Status**: **Retired & Purged**.
- **Rationale**: The Angular client routes 100% of dictionary queries through `/api/dict` and video data through `/api/transcript` / YouTube oEmbed. The legacy `/proxy/[service]/[[path]]` routes have been completely removed to debloat serverless functions, eliminate redundant code, and eliminate potential SSRF attack surface.

---

### 3.12. Payment & Webhook APIs (payOS VietQR)
- **Routes**:
  - `POST /api/payment/create-order`
  - `POST /api/payment/webhook`
  - `GET /api/payment/check-status`
- **Source**: `functions-src/api/payment/*.js`, `functions-src/providers/payos.js`
- **Process & Security**:
  1. `create-order` accepts `planId` (`pro_1m` for 47,000 VND, `pro_1y` for 429,000 VND, `premium_1m` for 114,000 VND, or `premium_1y` for 949,000 VND). It validates redirect destinations and uses the service-role `reserve_payos_checkout` RPC to reserve one pending order per account and plan for 30 minutes. A 30-second lease allows one caller to submit the order. Retries recover the hosted link by order code, including when the original create response was lost. New orders use a nine-character transfer memo consisting of `V` followed by the eight-digit order code. When only the hosted link is available, `qrCode` and the bank fields are empty. Apply the [checkout reservation migration](../../voca_flutter/supabase/migrations/20261129055551_payos_checkout_reservation.sql) before deploying these Functions.
  2. `webhook` verifies the payOS HMAC-SHA256 signature and checks that the received amount equals the order amount. The `apply_payos_payment` RPC updates the order, subscription, and diamond balance in one idempotent transaction.
  3. `check-status` lets the authenticated order owner poll for payment completion.

---

### 3.13. Video Level Classification API
- **Routes**:
  - `POST /api/video-level`: Store and update computed difficulty level for a video (`videoId`, `language`, `level`, `confidence`, `method`, optional rich diagnostic details: `tier`, `score`, `grammarCount`, `speechRateCpm`, `breakdown`).
  - `GET /api/video-info`: Includes canonical `levels: Record<string, VideoLevelInfo>` map with fast-path metadata regex detection, edge-evaluated transcript difficulty, and cached linguistic diagnostic details.
- **Source**: `functions-src/api/video-level.js`, `functions-src/data/video-info-db.js`, `functions-src/utils/level-estimator.js`, `server/server.js` (dev synced)
- **Security & Integrity Protection**:
  - Authentication: Requires valid Supabase JWT Bearer token verified via `validateAuthToken(request, env)`. Unauthenticated requests return HTTP 401 to prevent catalogue poisoning by anonymous actors.
  - Rate limiting: Max 60 requests/hour per IP, strict input sanitization (`VALID_LEVEL_REGEX` supporting JLPT N1-N5, HSK 1-6, TOPIK 1-6 / I-II, CEFR A1-C2, and direct tier names).
  - Confidence threshold & capping: Client submissions must have `confidence >= 0.65` and are capped at `0.85` max to prevent permanent poisoning by untrusted clients.
  - Non-destructive updates & EMA Blending: Verified high-confidence records (`>= 0.90`) cannot be overwritten by lower-confidence client payloads. If an existing record has a valid score, incoming reports are blended via Exponential Moving Average (EMA: $0.60 \times \text{existing} + 0.40 \times \text{new}$).
- **Server-Side Ingestion-Time Level Estimator (`estimateTranscriptLevel`)**:
  - **Edge-Friendly Execution**: Runs in $< 1\text{ ms}$ CPU time with zero external dictionary files or heavy NLP dependencies. Evaluates speech rate (CPM/WPM), character/syllable complexity, and kanji/idiom distribution across sampled subtitle segments.
  - **Catalog resolution**: Native, AI, and R2 transcript responses use the persisted level for the normalized track language. When a track has no stored level, the estimator can fill it. If persistence fails, the response marks the estimate provisional. Caption metadata writes fill missing entries without replacing other tracks or confirmed records.
  - **Full TOPIK & Framework Tier Parity**: `labelToTier()` supports comprehensive regex mapping for Japanese (JLPT N1-N5), Chinese (HSK 1-6), Korean (TOPIK 1-6 / I-II), English (CEFR A1-C2), and multilingual keywords (`sơ cấp`, `trung cấp`, `cao cấp`, `初級`, `中級`, `上級`, `초급`, `중급`, `고급`).
  - **Shared response fields**: Recommendations retain `level` and add the exact-language `levels` entry when the catalog has one. Stored entries include `language`, `method`, and `isProvisional`. Level submissions return the winning persisted label and diagnostics, including when the existing record wins.
  - **Storage Strategy**: Persisted strictly to Cloudflare D1 `video_languages.levels` column as a canonical typed JSON object (Zero KV writes - Rule 2) and `server/transcripts_cache/video_levels.json` in local dev.
- **Client Fast-Path**: The Angular client checks `serverLevels` first, achieving instant 0ms level resolution upon video open. When cached diagnostics are present, full diagnostic cards render immediately without requiring client cue re-analysis.

---

### 3.14. Global Leaderboard Architecture & APIs
- **Client Primary Route**: Direct Supabase Stored Procedure RPC `public.get_leaderboard(p_lang, p_period, p_limit)`
  - Query executed directly via `@supabase/supabase-js` in `LeaderboardService`: `this.supabase.client.rpc('get_leaderboard', { p_lang, p_period, p_limit })`.
  - Joins `public.profiles`, `public.gamification`, and `public.streaks` in a single query with dynamic window ranking `ROW_NUMBER() OVER (...)`.
  - Client utilizes a 1-minute in-memory cache and `voca_leaderboard_cache_{lang}_{period}` offline fallback via `StorageService`.
  - Completely eliminates edge Worker invocation, reducing latency from ~350ms to ~80ms while maintaining zero Cloudflare KV/D1 write operations.
- **Edge Fallback Endpoints** (`functions-src/api/leaderboard.js`):
  - `GET /api/leaderboard`: Fetch top 50 learners (optionally filtered by target language `lang=ja|ko|zh|en`, period `period=weekly|all_time`) and calculate exact rank for requesting `userId`.
  - `POST /api/leaderboard`: Synchronize learner score (XP, weekly XP, level, streak, badges count, target language).
- **Query Parameters (Edge API)**:
  - `lang`: Target language filter (`ja`, `ko`, `zh`, `en`, or omit for all languages).
  - `period`: Ranking time window (`weekly` [default for active races] or `all_time`).
  - `userId`: Optional user ID to compute accurate rank and return learner position.
  - `limit`: Max top learners to return (default 50, max 100).
- **Security & Rate Limiting**:
  - Rate-limited submission: Max 15 score updates per 10 minutes per client.
  - Strict input sanitization: Name HTML tags stripped, XP clamped (0–1,000,000), weekly XP clamped (0–100,000), level clamped (1–100), streak clamped (0–10,000).
  - Monotonic XP progression: Upsert enforces `xp = MAX(leaderboard.xp, excluded.xp)` and updates `weekly_xp` to prevent downgrades or race condition rollbacks.
  - **Server-Authoritative Streak Verification**: Verifies submitted streaks against the authoritative `streaks` record in Supabase (or existing D1 record) to prevent client-side streak fabrication on public rankings.
- **Storage & Caching**:
  - Edge fallback persisted in Cloudflare D1 `leaderboard` table (`user_id`, `name`, `avatar`, `xp`, `weekly_xp`, `level`, `streak`, `badges_count`, `target_lang`, `country`, `updated_at`).
  - Cache Directive: `Cache-Control: private, no-cache, no-store, must-revalidate` ensures user-specific rankings and refresh operations deliver real-time XP without stale CDN caching.
  - Baseline Community Seeds (`mergeWithSeedLeaderboard`): Merges real registered learners with 28 realistic baseline community learners (7 per language: JA, KO, ZH, EN) sorted by weekly XP or total XP descending depending on `period`. Real learners always take absolute priority, ensuring the Top 3 podium (Gold, Silver, Bronze) and list are always populated, lively, and competitive.


---

### 3.15. App Version & Changelog API
- **Routes**: `GET /api/version`
- **Source**: `functions-src/api/version.js` (Cloudflare Pages Function) & `server/server.js` (Local Dev)
- **Response Format**:
  ```json
  {
    "version": "1.0.2",
    "minSupportedVersion": "1.0.0",
    "buildDate": "2026-09-08",
    "forceUpdate": false,
    "maintenance": false,
    "maintenanceMessage": "",
    "highlights": {
      "en": [
        "Lightweight Service Worker updates (under 150KB)",
        "In-app update checker and version viewer in Settings",
        "Corrupted cache auto-recovery and infinite reload protection",
        "Persistent update indicator badges on navigation items"
      ],
      "vi": [
        "Cập nhật Service Worker siêu nhẹ (dưới 150KB)",
        "Nút kiểm tra cập nhật và xem phiên bản trong Cài đặt",
        "Tự động khôi phục khi bộ nhớ đệm lỗi và chống lặp tải lại",
        "Huy hiệu chấm báo cập nhật trên thanh điều hướng"
      ],
      "ja": [ ... ],
      "ko": [ ... ],
      "zh": [ ... ]
    }
  }
  ```
- **Caching & Transport Optimizations**:
  - **Pre-Serialized In-Memory Fast Path**: The version payload is stored in warm isolate memory, eliminating runtime `JSON.stringify()` overhead and delivering responses in **< 1ms**.
  - **Dynamic Cloudflare KV Override (`app_version_override`)**: Warm isolates check `env.TRANSCRIPT_CACHE` every 60 seconds. If an admin places a JSON override in KV (e.g. `{"maintenance": true}`, `{"forceUpdate": true, "minSupportedVersion": "1.1.0"}`), the edge picks it up within 60 seconds without requiring a code commit or Pages rebuild.
  - **ETag & HTTP 304 Not Modified**: Pre-computes dynamic `ETag`. When clients revalidate with `If-None-Match`, the edge immediately returns `304 Not Modified` with a **0-byte payload**, minimizing mobile bandwidth consumption.
  - **Cache Header**: `Cache-Control: no-cache, must-revalidate` paired with client `cache: 'no-cache'`, ensuring the browser performs conditional requests without serving stale data.
- **Client Usage**:
  - Evaluated by `AppUpdateService` on application launch and background refresh triggers.
  - Compares client version against `minSupportedVersion` (via SemVer string comparison): if client version is older, `forceUpdateRequired` is flagged, making the update sheet non-dismissible and preventing outdated clients from invoking incompatible edge APIs.
  - Supplies localized "What's New" bullet points rendered directly in the update prompt and Settings release notes sheet.
- **Operator Commands (Emergency Toggles without Redeploying)**:
  - Enable maintenance mode:
    ```bash
    npx wrangler kv:key put --binding=TRANSCRIPT_CACHE app_version_override '{"maintenance": true, "maintenanceMessage": "Scheduled maintenance. Back soon!"}'
    ```
  - Enforce breaking update:
    ```bash
    npx wrangler kv:key put --binding=TRANSCRIPT_CACHE app_version_override '{"forceUpdate": true, "minSupportedVersion": "1.1.0"}'
    ```
  - Clear override (revert to code default):
    ```bash
    npx wrangler kv:key delete --binding=TRANSCRIPT_CACHE app_version_override
    ```

---

### 3.16. Edge Neural Text-to-Speech API
- **Routes**: `GET /api/tts?text={text}&lang={ja|zh|ko|en}&voice={optionalVoice}` and `POST /api/tts`
- **Source**: `functions-src/api/tts.js` (Cloudflare Pages Function) & `server/server.js` (Local Dev)
- **Engine**: `functions-src/utils/edge-tts.js`
- **Overview**:
  - Synthesizes studio-grade Azure neural voices via Microsoft Edge's Read Aloud synthesis protocol without requiring paid Azure API keys.
  - Generates dynamic, short-lived `Sec-MS-GEC` tokens based on Windows epoch timestamp and Web Crypto (`crypto.subtle.digest`).
  - Connects via outbound WebSocket (`fetch(..., { headers: { Upgrade: 'websocket' } })` on Cloudflare Workers, `globalThis.WebSocket` on Node 20+).
- **Default Voices**:
  - **Japanese (`ja`)**: `ja-JP-NanamiNeural` (`Microsoft Server Speech Text to Speech Voice (ja-JP, NanamiNeural)`)
  - **Chinese (`zh`)**: `zh-CN-XiaoxiaoNeural` (`Microsoft Server Speech Text to Speech Voice (zh-CN, XiaoxiaoNeural)`)
  - **Korean (`ko`)**: `ko-KR-SunHiNeural` (`Microsoft Server Speech Text to Speech Voice (ko-KR, SunHiNeural)`)
  - **English (`en`)**: `en-US-JennyNeural` (`Microsoft Server Speech Text to Speech Voice (en-US, JennyNeural)`)
- **Zero KV Quota Guarantee (Rule 2) & High-Performance Caching**:
  - **Zero KV Operations**: Never reads, writes, lists, or deletes Cloudflare KV. Audio is strictly streamed and cached in memory and via HTTP headers.
  - **Warm WebSocket Connection Pooling**: In local dev and Node runtimes, retains a persistent, pre-authenticated WebSocket session with Microsoft Bing with a 60-second idle disconnect timer, reducing synthesis latency from ~750ms cold handshake down to **~180–250ms**.
  - **In-Memory Audio LRU Cache**: Server and Worker isolates maintain an in-memory LRU cache (`MAX_CACHE_SIZE = 500`), returning repeated words in **< 0.1ms** with `X-Cache: HIT-MEMORY`.
  - **Browser Disk & CDN Caching**: `Cache-Control: public, max-age=2592000, immutable` (30 days in browser disk and Cloudflare global CDN edge cache).
  - **Client-Side Blob URL Caching & Preloading**: `AudioService` converts audio responses into in-memory `Blob` object URLs and pre-fetches current/next flashcards in `StudyModeComponent`, word detail cards in `WordPopupComponent`, and dictionary searches for **0ms instant playback**.
  - **In-Memory Rate Limiting**: Warm isolate map `memTtsRateLimits` limits abuse to 120 requests/hour/IP with zero database writes.
- **Input Constraints & Security**:
  - Max text length: 300 characters (returns HTTP 400 if exceeded).
  - Streamlined 2-tier architecture in `AudioService`: Unified Neural `/api/tts` (Edge Neural primary + server-side Google TTS failover + 30-day global CDN & client RAM cache) $\rightarrow$ Browser `window.speechSynthesis` offline fallback.

---

### 3.17. Geo-IP Country Detection API
- **Routes**: `GET /api/geo`
- **Source**: `functions-src/api/geo.js` (Cloudflare Pages Function) & `server/server.js` (Local Dev)
- **Overview**:
  - Detects the client's physical country using Cloudflare's Edge Geo-IP metadata (`request.cf.country` or incoming `cf-ipcountry` HTTP header).
  - Returns ISO 3166-1 alpha-2 two-letter uppercase country code (e.g., `"VN"`, `"US"`, `"JP"`, `"KR"`).
  - Zero database or KV reads; cached globally at the edge with `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`.
- **Response**:
  ```json
  {
    "success": true,
    "country": "VN"
  }
  ```
- **Client Consumption**:
  - Consumed by `CountryService` in conjunction with browser locale heuristics (`navigator.language`, timezone) and user preference overrides in Settings Sheet.

---

### 3.19. Shared Grammar Pack & Lookup API
- **Route**: `GET /api/grammar`
- **Source**: `functions-src/api/grammar.js`, `functions-src/data/grammar-store.js` & `server/server.js` (Local Dev)
- **Storage Resolution Priority** (0 KV writes):
  1. Warm isolate LRU memory cache (`<0.1 ms`, `X-Cache: HIT-MEMORY`)
  2. Cloudflare R2 (`TRANSCRIPT_STORAGE` under `grammar/patterns/{lang}.json` and `grammar/translations/{lang}/{ui}.json`) for hot updates without app releases
  3. Cloudflare Pages static assets (`env.ASSETS` at `/data/grammar/...`) / local Node FS (`public/data/grammar/...`)
- **Query Modes**:
  - `?type=manifest` (default when `lang` omitted): Returns `manifest.json` (`languages`, `uiLanguages`, pattern counts, `rules` languages `['en', 'vi']`, translation packs)
  - `?lang={lang}` (`type=patterns`): Returns `GrammarPattern[]` for `ja | zh | ko | en | vi` (`en`: 253 CEFR A1–C2, `vi`: 180 CEFR A1–C2)
  - `?lang={lang}&type=rules`: Returns compiled declarative rule descriptors for `en` and `vi` (`grammar/rules/{lang}.json`) shared with Flutter & `/api/grammar-detect`
  - `?lang={lang}&ui={ui}` (`type=translations`): Returns `Record<patternId, GrammarTranslation>` (empty `{}` when `ui=en`)
  - `?lang={lang}&ui={ui}&type=all`: Returns `{ language, ui, patterns, translations }` in one request for Web/Flutter pack sync
  - `?lang={lang}&id={patternId}[&ui={ui}]` (`type=pattern`): Returns a single localized pattern (`404` if missing)
- **Caching**: `Cache-Control: public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400` + `ngsw-config.json` service-worker caching + IndexedDB persistence in `GrammarService`.

---

### 3.20. Stateless Edge Grammar Detection API (`en` & `vi`)
- **Route**: `POST /api/grammar-detect`
- **Source**: `functions-src/api/grammar-detect.js`, `functions-src/services/grammar-detector.js`, `functions-src/data/grammar-rules.js` & `server/server.js` (Local Dev)
- **Behavior**:
  - Evaluates single `{ language, text, tokens? }` or batch `{ language, cues: [{ index?, text, tokens? }] }` (max 250 cues) using `compromise` (`en`) and `UD_Vietnamese-VTB` token POS + clause-bounded pattern matching (`vi`).
  - Returns `patternId`, `matchedText`, `tokenIndices`, character offsets (`startChar`, `endChar`), `priority`, and `source` (`400` for unsupported languages or oversized payloads; zero KV writes below rate-limit thresholds).

---

### 3.18. Server-Authoritative Gamification & Streak RPCs (Supabase)
To ensure anti-cheat integrity, protect public leaderboards, and prevent browser DevTools console tampering (`gamification.xp += 999999`), all game state mutations are executed via server-side PostgreSQL functions running with `SECURITY DEFINER`:

- **Row Level Security (RLS) Lock-Down**:
  - `gamification` table: Direct client `INSERT` and `UPDATE` policies are dropped. Clients retain only `SELECT` privileges (`gamification_select_own`).
  - `xp_transactions` table: Only `SELECT` privileges are granted (`xp_transactions_select_own`). All insertions are server-side via `award_study_xp` and `spend_xp`.
- **Stored Procedures (RPCs)**:
  1. `public.award_study_xp(p_activity_type, p_amount, p_reference_id, p_client_date)`:
     - Whitelist validation: Restricts activity types (`video_watch`, `flashcard_review`, `quiz_complete`, `vocab_save`, `grammar_study`, `daily_goal_bonus`).
     - Activity caps: Limits XP per transaction (e.g., flashcard review capped at 15 XP, quiz at 50 XP, video watch at 30 XP).
     - Rolling Hourly Ceiling: Clamps XP gains to 600 XP per 60-minute window (`hourly_baseline_xp`, `hourly_window_start`). If client attempts to flood calls or script DevTools loops, transactions are clamped and `is_flagged = true` is set.
     - Deterministic Level Derivation: `level = LEAST(50, FLOOR(SQRT(xp / 75.0)) + 1)`.
     - Returns: `{ success, xp, level, awarded, old_xp, flagged }`.
  2. `public.spend_xp(p_cost, p_purpose, p_item_id)`:
     - Atomic balance deduction: Verifies `xp >= p_cost` and decrements balance. Prevents negative balances and race condition exploits.
     - Automatically logs transaction to `xp_transactions` with negative amount.
     - Returns: `{ success, xp, level, spent, error }`.
  3. `public.record_streak_activity(p_client_date)`:
     - Timezone-safe streak calculation: Receives ISO `YYYY-MM-DD` from client local time.
     - Evaluates day diff against `last_active_date`: increments streak if `diff = 1`, maintains streak if `diff = 0`, consumes available streak freezes if `diff > 1`, or resets to 1 if broken without freeze.
     - Updates `best_streak` dynamically.
     - Returns: `{ success, streak, best_streak, freezes, used_freeze, client_date }`.
  4. `public.sync_achievements(p_unlocked, p_notified)`:
     - Union-merges client and server unlocked badge IDs atomically using `ARRAY(SELECT DISTINCT UNNEST(...))`.
     - Returns: `{ success, unlocked_achievements, notified_achievements }`.
  5. `public.sync_daily_missions(p_missions)`:
     - Persists client daily quest state (progress, claimed status, objective counts) to JSONB `daily_missions` column.
     - Returns: `{ success }`.

## Production backend hardening (2026-10-23)

Payment callbacks now require authentication and use transactional PostgreSQL event IDs; KV is a legacy lookup/cache only. Order status requires the authenticated owner. RevenueCat applies absolute expirations and isolated provider/tier grants. Leaderboard values and AI duration come from server data. API bodies are capped at 2 MiB, including chunked callbacks. Maintenance access requires configured administrator IDs or a dedicated secret. See [review, migration order, and validation](../../voca_flutter/doc/backend-service-review-2026-10-23.md).

## Durable backend recovery

`POST /api/internal/reconcile` is a dedicated-secret maintenance route, never a client API. It processes bounded pending refunds/subscriber recovery and expires abandoned nonlegacy transcription jobs. It also normalizes up to 50 pending catalog rows after recovery and logs the completed count as `indexedVideos`. RevenueCat callbacks authenticate and persist a minimized inbox record before returning `queued`. Background work and the five-minute scheduler reconcile canonical subscriber grants. Each maintenance run attempts up to five inbox events. It reports acknowledged completions as `subscriptions` and deferred or unconfirmed attempts as `subscriptionsDeferred`. Use `services/supabase-rest.js` for bounded service-role calls; user-token authentication remains separate. Public transcript/order response contracts are retained.

The same maintenance route refreshes up to 50 previously unchecked or week-old catalog entries per invocation using one YouTube `videos.list` request. The refresh shares the official resolver's quota and cooldown and logs `checkedVideoAvailability`. Apply the [D1 availability migration](../db/migrations/d1/20261123_video_region_availability.sql) before deploying the Functions. New direct lookups store the data immediately. D1 compares observation order against the current row in the write transaction so a newer successful check can clear an outdated official block. Verified embed denials stay in effect until independently cleared. The due scan uses the existing timestamp index for unchecked and stale entries. Each refresh submits three set-based D1 statements for the batch. Timestamp-only observations leave recommendation caches intact.


Security follow-up (2026-10-23): anonymous-credit amounts are validated before mutation; refund recovery checks the persisted charge owner, amount and terminal state before confirmation. Shared Supabase XP-spending hardening is prepared at `../voca_flutter/supabase/migrations/20261023170000_secure_xp_spending.sql`; apply once to the shared project. See `../voca_flutter/doc/security-follow-up-2026-10-23.md` for tests and limits. Cloudflare functions were bundled locally; deployment remains with Gemini and the earlier private release snapshot is stale.

## Backend reliability update (2026-10-24)

- Dictionary entries add optional `definitionLanguage` and `definitionKind` (`native`, `translated`, `fallback`). “Native” means dictionary-supplied content in the declared definition language. Provider uncertainty returns noncacheable 503; confirmed empty results and English fallback expire within 60 seconds.
- Gladia callbacks return success after durable D1 inbox persistence, then recover through the existing maintenance endpoint. A failed inbox write returns 503; polling and callback recovery share one ingestion lease.
- Single/batch translations share approximate hourly quotas of 3,000/8,000/35,000/100,000 uncached texts for anonymous/free/pro/premium. Identity/empty/cached results consume no upstream units. Provider work stays within the remaining 20-second request budget.
- TTS uses a five-second Edge attempt and five-second Google fallback with a 1 MiB audio cap. Kanji provider errors return noncacheable 502/504, not cacheable empty success.

See [validation and migration handoff](../../voca_flutter/doc/backend-implementation-2026-10-24.md).

## Transcript and translation optimization (25 October 2026)

New paid AI submissions fetch a fresh YouTube duration once, validate the tier cap and price from that same value, and reject unavailable verification. Client/D1 duration hints cannot authorize spending. Cache reads and joins of active jobs skip that lookup. Force refresh joins active work before checking credits; it cannot cancel another request's job. Empty native-language metadata is unknown, so native captions are still checked. Diamond status uses the bound environment and authoritative anonymous balance.

Gladia creation sends exactly one POST with `custom_metadata.voca_job_id` and `callback_config`. Lost responses, HTTP 408/5xx and unverifiable success responses leave a durable uncertain submission; they never trigger an automatic replacement POST. Authenticated callbacks or a metadata GET recover the provider ID. An empty or ambiguous listing is not proof of failure and cannot authorize a refund. Tracked polling and maintenance share a lease and persisted due time: processing waits ten seconds; transient errors wait fifteen seconds by default, honoring bounded Retry-After up to 300 seconds. Submission lookup starts after thirty seconds with a sixty-second cooldown. The existing internal reconciliation route processes up to five due provider jobs per run.

Clean transcript cues are persisted and the job completes before optional token enrichment. Cached responses return immediately; background enrichment has a twelve-second `waitUntil` caller budget (three-second fallback for non-`waitUntil` callers) with up to a ten-second Kuromoji init cap and conditional R2 publication. Routes and response fields remain compatible; existing clients can tokenize missing tokens. Tokenizer internals remain under separate development.

Live dual-subtitle requests register an exact-input promise before asynchronous cache reads. Translation saves require the canonical source transcript, reject unknown cues, and merge against the complete canonical list; partial saves cannot truncate cached subtitles. Missing canonical content or persistence failure remains retryable. Recommendation discovery returns 503 when its ten-probe verification budget prevents a complete answer rather than claiming an empty catalog.

Deployment prerequisite: apply `db/migrations/d1/20261025_gladia_submission_state.sql`. See the [implementation and validation record](reviews/cloudflare-functions-implementation-2026-10-25.md).

### Edge-case validation follow-up

API middleware now rejects malformed JSON, invalid UTF-8, null, arrays and scalar bodies with HTTP 400 for POST/PUT/PATCH requests that carry a body. Body-required write routes also reject a completely absent body; the two maintenance endpoints (`heal-levels` and `internal/reconcile`) retain authenticated no-body calls. The two MiB limit is checked on actual bytes as well as Content-Length, and accepted webhook bodies are forwarded byte-for-byte for authentication. This prevents parser exceptions becoming 500 responses and malformed input accidentally selecting default mutations.

Credential-bearing provider calls use Workers-compatible `redirect: 'manual'` and reject non-success statuses. The previous `redirect: 'error'` option failed before dispatch in workerd. Runtime tests now preserve native fetch behavior and control only the outbound service response. See the [complete route edge-case matrix](reviews/cloudflare-edge-cases-2026-10-25.md).

## Paid transcription authority

Before creating a paid job, `/api/transcript` verifies YouTube duration and uses authenticated server access state to apply existing tier caps and 1–4 diamond pricing. Client and stored durations are metadata hints only. Missing/invalid upstream duration returns the existing HTTP 400 `VIDEO_DURATION_UNAVAILABLE`; it creates no job or charge. Cached reuse, existing jobs and polling need no new duration lookup or charge. RPC/ledger acknowledgements require boolean success and a nonnegative integer balance. Submission atomically requires a queued job with confirmed charge, no refund and no prior submission intent. See [validation and deployment checks](diamond-enforcement-2026-10-26.md).

AI pricing follow-up: `/api/transcript` supports the `quoteOnly` preview mode and an optional confirmed `expectedDiamondCost` for new paid jobs. Never trust that field as a price override; reject a changed price before reservation/charge. Cached/active reuse quotes zero. Deploy backend support before mobile quote consumers; see the diamond enforcement handoff for the contract and tests.

### Verified AI video metadata — 2026-10-26

AI quotes and paid submissions now use the official YouTube Data API through `services/video-metadata.service.js`. Supply the encrypted Pages Production secret `YOUTUBE_DATA_API_KEY` and apply `db/migrations/d1/20261026_verified_video_metadata.sql` before deploying callers. Public health reports configuration presence only (`hasYouTubeDataKey`), never the value or connectivity.

Quote metadata is cached separately in D1 for five minutes (live/upcoming: 30 seconds), independent of language/account. New paid jobs always fetch fresh metadata, validate exact identity, positive duration and explicit broadcast state, then check tier and confirmed cost before reservation/charge. Cached transcripts/shared jobs/polling need no new verification. Quotes never reserve or charge. Scraping, client reports, Supadata metadata and subtitle estimates cannot authorize a charge. The duration/source/verification time used for a new job are recorded with the existing job row.

Official calls use a four-second timeout, 64 KiB body cap, manual redirects and an API-key header. A shared D1 daily request counter uses Google's Pacific quota day; default `YOUTUBE_METADATA_DAILY_BUDGET=8000`, with 1000 units reserved from quotes for final paid verification. This budget covers this integration only; other Google API usage must be considered when configuring it. Provider quota/HTTP failures open a shared backoff. Transient verification/configuration/storage failures return HTTP 503 and `Retry-After`; empty video results return 404 `VIDEO_UNAVAILABLE`; live/upcoming generation remains blocked. Confirmed cost changes remain 409 before charge. Old cache rows are pruned at the first provider-budget consumption of a new day; no stale cache authorizes payment.

Display duration remains untrusted and separate. `/api/video-info` POST accepts optional boolean `isEstimate`; real player reports can correct earlier estimates and later estimates cannot downgrade a player report. Native clients keep the real-report opportunity after the estimate timer. General metadata writes cannot replace a player report with an inferred value. Direct YouTube oEmbed calls strip app Authorization headers by origin.

See [implementation and rollout](verified-video-metadata-2026-10-26.md). Tests use provider fixtures and real local SQLite; production provider connectivity requires a post-deployment quote smoke test.

### Official video names and categories (2026-10-26)

`GET /api/video-info` now uses the shared official YouTube resolver with `includeDisplay: true`. The same `videos.list` request fetches title, channel title/ID, tags, thumbnail, category ID, duration and broadcast status; AI quotes reuse that stored response. Old duration-only cache rows refresh on first display access. Apply `db/migrations/d1/20261026_video_metadata_details.sql` after the verified-duration migration before deploying callers.

Official details persist in `verified_video_metadata.snippet_json` and refresh catalog fields in `video_languages` with metadata provenance and observation ordering. Equal cached observations do not rewrite the catalog. Caption discovery, manual levels and discovery timestamps are preserved. Ordinary caption hints cannot overwrite official catalog title/channel/tags/duration. Explicit category edits use `category_source=manual`; historical non-general categories are conservatively marked legacy because old data does not distinguish manual edits from classification. These are preserved; raw `youtubeCategoryId` is always returned, and unclassified/new entries use Voca's existing title/tag classifier plus official category IDs. Missing tags clear prior official tags.

Additive response fields include `channelId`, `thumbnail`, `youtubeCategoryId`, `categorySource`, `metadataSource`, `metadataVerifiedAt`, `durationSource` and `broadcastState`. Display responses cache publicly for at most 60 seconds; personalized AI quotes remain no-store. Unavailable videos return 404; provider/configuration failures return retryable 503 rather than being mislabeled as missing videos. Channel-avatar enrichment is separate and not switched to the video API. Native compatibility metadata consumers now use Edge instead of direct oEmbed; embedded-player title fallback remains available during a server outage.

Dictionary provider direction (2026-10-28): Naver entries are filtered by their per-result direction, rather than the endpoint pair; compatible results retain their actual definition language. The service translates each language group within the shared deadline and retains failed groups as explicitly labeled fallbacks. Missing or malformed Naver direction is unavailable, not an authoritative miss. Mixed responses containing any fallback receive the short fallback cache lifetime.

The current internal namespace is `dictionary-v7`, keyed by the normalized word and language pair. A namespace change leaves public HTTP/CDN copies under the unchanged `/api/dict` URL in place. At rollout, purge affected dictionary URLs using the zone's configured cache purge method, or allow the existing public cache TTL (up to seven days plus configured stale behavior) to expire; verify the deployed cache rules and browser cache behavior. Rollback likewise requires purging the public URL cache or waiting for its expiry; do not assume changing the internal key clears the CDN. Datamuse announces a required API key starting February 1, 2027. Confirm the provider-issued authentication details and add secret-backed requests before relying on that fallback after the cutoff.


### Video level hardening (2026-10-29)

The authenticated community endpoint ignores caller-supplied provenance/override fields, always records `linguistics` and caps confidence at 0.85 regardless of grammar counts. Existing records with confidence >= 0.90 remain protected; creator metadata and trusted ingestion/administrative healing retain their authority. Responses expose the canonical saved `level`, `confidence`, `method` and `levels`; unavailable persistence returns 503 instead of claiming success.

Scores clamp to 1–5 for Japanese and 1–6 for Chinese, Korean and English before storage/blending. Missing scores derive from explicit level labels rather than five-tier defaults. Tiers derive from resolved labels (HSK/TOPIK 3 and 4 are intermediate; CEFR C1 and C2 are advanced). Japanese boundaries: 1.85, 2.75, 3.70, 4.60; other languages: 1.85, 2.85, 3.85, 4.85, 5.85. Equality selects the next level. Flutter uses the same boundaries.

Validation: `npm run test:backend`, targeted backend ESLint, `npm run build:functions`, and both `cloudflare-routes-edge-cases.integration.mjs` / `cloudflare-review-validation.integration.mjs` with externally installed Miniflare via `VOCA_MINIFLARE_MODULE`. No database migration or automatic catalog regrading is required. This patch does not run an administrative repair.


### Transcript quote and fallback corrections (2026-10-30)

`POST /api/transcript` AI quotes return zero only when the requested language has a nonempty AI transcript in R2 or an active AI job. Native-only caches still require verified YouTube duration, tier eligibility and diamond pricing; the quoted `expectedDiamondCost` therefore matches the subsequent paid request. No request/response schema changes or migrations are needed.

Native negative-cache hits and known language mismatches skip unnecessary native provider work but continue checking alternative-language R2 transcripts. An available alternative returns the existing successful cache response with `languageMismatch: true`. Without an alternative, existing negative/mismatch empty-response semantics remain. Eligible requested native captions are fetched before alternatives; explicit AI requests retain exact-language AI-only reuse.

Regression coverage lives in `tests/diamond-enforcement.integration.mjs` and uses injected providers plus local SQLite ledgers; it does not spend production credits. Validate with that suite, `npm run test:backend`, `npm run lint`, `npm run build:functions`, and the optional all-route workerd suite.

Production verification (2026-10-30): deployed tested, uncommitted source based on `a3411ce` to Pages production deployment `1367c246-ea8e-4904-98b2-1f7ecb4f7cb2` (`https://1367c246.lingua-tube.pages.dev`), confirmed canonical for `https://voca.study`. Existing production bindings, compatibility settings and environment names/types were preserved. Previous production deployment `9225d963-c10a-41f7-8a94-3c1bd86c7af6` remains the rollback target.

Local validation passed: 239 backend tests, 78 billing/transcript integration tests, 362 workerd checks, lint and the production build. Flutter passed 1,342 tests and analysis with zero issues; UI file hashes remained unchanged. Seven production POST smoke checks passed: native cache retrieval, exact-language AI reuse with confirmed cost zero, cross-language fallback, native-only paid quote/tier eligibility, free AI-cache quote, invalid video rejection and fresh Korean native retrieval. Native-only `0zbPeoZzcPg/en` quoted three diamonds with `VIDEO_TOO_LONG` for the anonymous tier; `BZRT37f8zZY/ko` returned the cached Japanese alternative with an explicit mismatch; `-moW9jvvMr4/ko` returned 301 native cues from Supadata. No paid Gladia jobs were created by production verification.


## Recommendation ranking polish (2026-11-01)

Browse ranking prioritizes unfinished videos, then avoids known content two or more tiers above the learner when no difficulty filter is selected. Search retains weighted text relevance; explicit difficulty filters remain strict. Creator spacing may only promote candidates in the same completion/difficulty group and within 12 score points of the next ranked candidate.

Responses include additive per-video `recommendationScore` (finite numeric weighted score), `isCompleted` (boolean, completion threshold 85%), and `difficultyGap` (signed canonical tier distance; zero if learner/video tier is unknown). Scores are relative within a request, not calibrated probabilities. Clients may combine a bounded content-similarity bonus with this score, but should retain completion/difficulty priority. These fields derive only from the request's bounded context; personalized cache isolation remains unchanged. Existing web consumers can ignore them.

The fixed 200-candidate discovery window, twenty 200-row scan batches, ten R2 probes, stable seeds/context, pagination and outage behavior remain unchanged. This improves ordering, not catalog recall. No schema migration, new dependency, deployment, or web service/UI change accompanies this work. Deploy the backend before the Flutter client to enable the new ranking hints; older responses remain parseable.


## Recommendation discovery optimization (2026-11-01)

Verified public browse candidates are cached for 15 seconds per D1 binding, with at most 20 language/category keys. A hit checks the cached candidates' level records in one bounded D1 read. If a record differs, discovery reruns. Tier filters discover current eligibility on each request. Search, explicit refresh, and R2 binding changes also trigger discovery.

Ranking runs separately for each request and the API serves pages from that ranking. The fixed 200-candidate window and scan/probe limits are unchanged. `X-Candidate-Cache` reports `HIT`, `MISS`, or `BYPASS-SEARCH`.
The benchmark now reports cold and warm database queries separately. On the 400-video/five-page fixture: cold discovery queries fall from five to one; warm discovery queries fall from five to zero. One recorded local run measured warm median five-page processing at 4.06 ms baseline and 0.50 ms revised. These exclude networking, cold starts and real D1/R2 latency; they are not production latency or engagement claims.


Production recommendation deployment (2026-11-01): `4e6ad152-0421-4b8d-a9e9-3b3c2168b11e`. The exact previous web manifest/assets and production configuration were preserved. Backend tests: 246 passed; isolated Flutter release tests: 1,432 passed; signed test APK prepared. See [deployment and benchmark evidence](recommendation-optimization-deployment-2026-11-01.md).

## Backend availability and audit corrections (2026-11-04)

When supplied credentials cannot be verified because Auth/access-state services are unavailable, endpoints return 503 with `{error, code: "AUTH_UNAVAILABLE"}`, `Retry-After: 5`, and `Cache-Control: no-store`. This includes optional-auth rate/quota paths; availability failures must not use anonymous ownership. Missing/invalid credentials retain their existing route policy. `requireAuth` propagates the same availability response. Original signed request bytes remain unchanged; GET/HEAD empty ingress streams forward without a body and nonempty bodies return 400.

Gladia recovery persists canonical results without importing optional tokenizers. Successful tracked polling schedules enrichment in the transcript service; cached reads and native persistence retain their existing enrichment. Recommendation healing processes at most five videos in groups of two, stops scheduling groups after 15 seconds, and uses one conditional update per video. It preserves nonempty catalog fields written concurrently and never changes discovery timestamps.

See [verified audit findings](backend-audit-verification-2026-11-04.md) for measured bundles, regression coverage, rejected assumptions, and activation requirements.

Production activation (2026-11-04): backend audit deployment `a59861b3-fd06-47de-a042-dc48650b8e81` and the matching D1 expression index are live. Existing API success payloads and web assets are preserved; no Flutter release is required. See [deployment verification](backend-audit-deployment-2026-11-04.md).

## Server-owned video grades

`video_languages.levels` is the confirmed catalog for each video and normalized
subtitle language. R2 owns caption text and timing. `video_grading_jobs` holds
the latest requested transcript revision and grader version for each track.
The revision hashes cue text and timing and stays stable when tokens are added.
Published grades include diagnostics, speech-rate unit, version and revision.

With `SERVER_VIDEO_GRADING=1`, successful transcript responses include
`gradingStatus` alongside the existing `levels` map. The read-only
`GET /api/video-level?videoId=…&language=…` returns `ready`, `pending`, or
`unavailable`. A ready response includes the persisted level and diagnostics.
Authenticated legacy submissions return the stored winner or HTTP 202 with the
grading status. Caption requests can finish before grading starts. Metadata
refreshes preserve the level map.

### Staging and release

1. Run the catalog compiler with the Flutter `assets/grammar` directory, then
   build the Pages Functions. Use `--check` to verify the checked-in generated
   catalog. Keep the parity fixtures in both repos synchronized and increment
   `GRADER_VERSION` when the grading rules, inputs, or catalogs change.
2. Apply `db/migrations/d1/20261112_video_grading_jobs.sql` to staging before
   setting `SERVER_VIDEO_GRADING=1`. Add a second call to the existing
   maintenance schedule for `POST /api/heal-levels?action=reconcile` using
   the same `BACKEND_MAINTENANCE_SECRET` bearer credential. Grading runs
   independently of the billing recovery invocation.
3. Compare staging transcript latency with the pre-change baseline. Inspect
   `video_grade_completed` and `video_grading_reconcile` logs for completion
   time, attempts, pending count, and oldest job. Review real examples for all
   four languages before enabling production. Apply the migration and configure
   the scheduler before enabling the production flag. Release Flutter after
   the backend is stable.

### Backfill and rollback

Run from a dev machine with `HEAL_ADMIN_SECRET` in the environment. Point
`--origin` at the target environment. The dry run reads its cached R2 captions
and reports candidate, protected, missing, and review results. It never writes a
grade. For deadline entries, rerun the affected video and language separately.

```sh
node scripts/heal-video-levels.mjs --origin "$GRADING_STAGING_ORIGIN"
node scripts/heal-video-levels.mjs --origin "$GRADING_STAGING_ORIGIN" --apply
node scripts/heal-video-levels.mjs --origin "$GRADING_STAGING_ORIGIN" --cursor "$LAST_VIDEO_ID" --apply
```

Apply queues bounded pages and drains available jobs in batches. The scheduler
retries work that remains. Manual records and unversioned records at confidence
0.90 or higher are preserved. For a reviewed shift of two or more levels, run
with `--apply --video "$VIDEO_ID" --language "$LANGUAGE" --approve "$REVISION"`.
The approval is bound to the transcript revision.

To suspend new writes while keeping server authority, set
`SERVER_VIDEO_GRADING=paused`. Let in-flight leases settle before rolling back.
Use `--apply --video "$VIDEO_ID" --language "$LANGUAGE" --rollback "$REVISION"`
to restore the prior grade only if the catalog still contains the exact grade
published by that job. Other languages and newer results are preserved.
For a full version rollback, use `--apply --rollback-version "$GRADER_VERSION"`
with the target origin. It uses the same exact-grade check in resumable pages.

### Video eligibility and asset retirement

With `VIDEO_ELIGIBILITY=true`, video-info, transcripts, video tokenization, translation, and catalog writes require official playback eligibility. First-seen blocked IDs do not create video records. Confirmed missing videos return 404, playback or region blocks return 422, and inconclusive verification returns 503 with Retry-After. Verification accepts positive evidence for at most five minutes and paid job reservations use fresh evidence. Native captions are bounded by provider bytes and cue count rather than video duration.

Eligible AI quotes and polls reuse the verified YouTube metadata cache. Polling recovery writes to the job's active asset generation, and recommendation fallback probes use the current generation.

Apply `20261124_video_asset_lifecycle.sql` before enabling the eligibility flag. Leave `VIDEO_ASSET_PURGE=report` during rollout. The existing reconciliation job reports `videoAssetCleanup.candidates` and `videoAssetCleanup.purged`. Verify cron success and review confirmed candidates before changing purge to `enabled`. Set the flag back to `report` to stop object deletion.

### Workers Paid scheduler & batch KV caching (2026-12-02)

- **Native Maintenance Cron Worker** (`workers/maintenance-cron/`): Standalone Cloudflare Worker (`voca-maintenance-cron`) running on `*/5 * * * *` with Workers Logs & Traces enabled. Independently invokes `POST /api/internal/reconcile` and `POST /api/heal-levels?action=reconcile` with `Authorization: Bearer $BACKEND_MAINTENANCE_SECRET`, `redirect: 'manual'`, a 25-second timeout, and bounded response reading (2 KiB). Public HTTP requests return `404`.
- **Bounded L2 KV persistence**: `POST /api/tokenize-batch/:lang` (7-day TTL, 2 MiB cap) and `POST /api/translate/batch` (3-day TTL, 256 KiB cap) now persist validated, non-fallback results to `TRANSCRIPT_CACHE` via `context.waitUntil()` (`writeKvJson` in `functions-src/utils/cache-manager.js`) instead of issuing dead KV reads. Both routes re-check their L1 `SimpleLRUCache` after async KV/auth/rate-limit awaits before spawning new in-flight work to prevent concurrent double computation and duplicate KV writes.
- **Pages Observability & Runtime**: `wrangler.toml` advances `compatibility_date` to `2026-07-30`. Because Cloudflare Pages rejects `[observability]` in `wrangler.toml`, enable Workers Logs/Traces for `lingua-tube` Pages Functions in the Cloudflare Dashboard (**Workers & Pages → lingua-tube → Settings → Observability**).
