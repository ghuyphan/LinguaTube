# Developer & Operations Guide

Use this guide to develop and deploy the LinguaTube public site and shared API. For the Flutter learning app, see [web app and public links](map.md#web-app-and-public-links).

---

## 1. Prerequisites & Environment Setup

### 1.1. System Requirements
- **Node.js**: Use Node 22 to match `.nvmrc` and CI. The backend suite uses `node:sqlite`.
- **npm**: `v10+`
- **Operating System**: macOS, Linux, or Windows (WSL recommended on Windows).

```bash
# Verify Node.js version
node -v  # Expect v22.x
```

### 1.2. Repository Setup
```bash
# Clone the repository
git clone https://github.com/ghuyphan/LinguaTube.git
cd lingua-tube

# Install dependencies
npm install
```

---

## 2. Environment Variables & Configuration

### 2.1. Local Cloudflare Pages Variables (`.dev.vars`)
Copy the template to create your local `.dev.vars` file:
```bash
cp .dev.vars.example .dev.vars
```

Configure the following variables in `.dev.vars`:
```ini
# Gladia API Key (https://gladia.io) - Required for AI transcription
GLADIA_API_KEY="your_gladia_api_key"

# Cloudflare Turnstile Secret Key (https://developers.cloudflare.com/turnstile)
# For local testing, Cloudflare provides an always-passing secret key:
TURNSTILE_SECRET_KEY="1x00000000000000000000000000000000BB"

# Supadata API Keys (https://supadata.ai) - Multiple keys supported for rotation
# Supports SUPADATA_API_KEY, any numbered SUPADATA_API_KEY_<N> (_2, _3, _4...), or comma-separated SUPADATA_API_KEYS
SUPADATA_API_KEY="your_primary_key"
SUPADATA_API_KEY_2="your_secondary_key"
SUPADATA_API_KEY_3="your_tertiary_key"
SUPADATA_API_KEY_4="your_fourth_key"
SUPADATA_API_KEYS="optional_comma_separated_keys"

# Supabase Configuration (Authentication, Cloud Sync, RLS)
SUPABASE_URL="https://edbkvzviqeulwzcnrrlb.supabase.co"
SUPABASE_ANON_KEY="your_supabase_anon_key"
SUPABASE_SERVICE_ROLE_KEY="your_supabase_service_role_key"

# Google OAuth Client ID (for web authentication)
GOOGLE_CLIENT_ID="your_google_client_id.apps.googleusercontent.com"

# Optional: YouTube cookies for inner-tube client authentication
YOUTUBE_COOKIE=""
```

### 2.2. Frontend Environment Configuration
Located in `src/environments/environment.ts`:
- `turnstileSiteKey`: Turnstile public site key.
- `supabaseUrl`: `https://edbkvzviqeulwzcnrrlb.supabase.co`
- `supabaseAnonKey`: Supabase public anonymous API key.
- `api`: Centralized dictionary, translation, and transcript endpoint mappings.

---

## 3. Running the Application Locally

### 3.1. Standard Local Development (Frontend + Express Server)
The standard workflow uses the dual-server script:
```bash
npm run dev
```
This concurrently executes:
1. **Express Local Server** on `http://127.0.0.1:3001` (`server/server.js`):
   - Integrates `youtubei.js` (Innertube) to fetch real YouTube timed-text tracks directly in local dev!
   - Saves transcripts locally in `server/transcripts_cache/` for instant subsequent replays.
   - Provides mock/live Gladia AI generation, local dual subtitles, local batch translation, and batch tokenization.
2. **Angular Development Server** on `http://localhost:4200` with proxy routing via `proxy.conf.json`.

Open your browser at:
👉 **`http://localhost:4200`**

### 3.2. Cloudflare Pages Local Preview (`wrangler`)
The Express dictionary route uses the Pages handler. To exercise Cloudflare bindings and the regional dictionary cache locally, use the Pages runtime. To test Pages Functions against D1 and KV:
```bash
# First build functions
npm run build:functions

# Run Cloudflare Pages emulation with Wrangler
npx wrangler pages dev dist/lingua-tube/browser --compatibility-date=2026-07-30
```

### 3.3. Maintenance Cron Worker (`workers/maintenance-cron/`)
Cloudflare Pages Functions cannot declare Cron Triggers natively, so scheduled reconciliation (`POST /api/internal/reconcile` and `POST /api/heal-levels?action=reconcile`) is driven by a small standalone Worker:

```bash
# Test the scheduled handler locally
npx wrangler dev --config workers/maintenance-cron/wrangler.jsonc --test-scheduled
curl "http://localhost:8787/__scheduled?cron=*/5+*+*+*+*"

# Configure secret (must match Pages BACKEND_MAINTENANCE_SECRET) and deploy
npx wrangler secret put BACKEND_MAINTENANCE_SECRET --config workers/maintenance-cron/wrangler.jsonc
npx wrangler deploy --config workers/maintenance-cron/wrangler.jsonc
```

For Pages Functions observability, enable **Workers Logs / Traces** in Cloudflare Dashboard (**Workers & Pages → lingua-tube → Settings → Observability**), since Pages `wrangler.toml` does not support the `[observability]` block.

---

## 4. Build Pipelines & Scripts Reference

| Script | Command | Action |
| :--- | :--- | :--- |
| `start` | `npm run start` | Runs Angular CLI with `proxy.conf.json` proxy |
| `server` | `npm run server` | Starts local Express server (`server/server.js`) |
| `dev` | `npm run dev` | Runs both `server` and `start` concurrently |
| `release` | `npm run release` | Controlled semver bumper (`patch`, `minor`, `major`, or `<version>`) |
| `build:functions` | `npm run build:functions` | Bundles `functions-src/` into `functions/` using esbuild |
| `build:icons` | `npm run build:icons` | Generates pure vector SVG sprite (`src/assets/icons/sprite.svg`) from MingCute icons |
| `check:i18n` | `npm run check:i18n` | Validates i18n key parity across 5 locales & scans codebase for missing keys |
| `build` | `npm run build` | Runs `check:i18n`, `build:functions`, and `ng build` for production |
| `lint` | `npm run lint` | Runs `check:i18n` and lints TypeScript/HTML templates with ESLint 9 |
| `lint:fix` | `npm run lint:fix` | Runs `check:i18n` and automatically fixes autofixable ESLint errors |
| `test:backend` | `npm run test:backend` | Runs backend security & validation tests via `node --test` |
| `test:ci` | `npm run test:ci` | Runs `check:i18n`, backend tests, and Angular Karma CI tests |
| `test` | `npm run test` | Runs Angular unit test suite in Karma |

On macOS with Pillow installed, run `python3 scripts/generate-og-image.py` to regenerate the social card and browser icons from `public/icons/brand-fox.png`. Run `python3 scripts/generate-pwa-assets.py` to refresh Apple launch screens and derive smaller install icons from the checked-in 512 pixel masters.

### 4.1. Versioning & Release Pipeline

Apply the [video asset lifecycle migration](../db/migrations/d1/20261124_video_asset_lifecycle.sql) to the target D1 database before pushing a Pages deployment that enables `VIDEO_ELIGIBILITY`. Keep `VIDEO_ASSET_PURGE=report` during rollout.

- **Single Source of Truth**: `src/app/data/version-info.json` holds all version metadata (`version`, `buildDate`, and 5-language `highlights`). Client, dev server, and edge functions all import this file directly.
- **Controlled Release**: Run `npm run release patch` (or `minor`, `major`, or an explicit version) to update version files and bundle edge functions in a single, controlled step.
- **CI/CD Optimization**: Non-deployable commits (docs, tests, config) ignore CI via GitHub Actions path-filtering and `[skip ci]` commit messages, saving Cloudflare Pages and GitHub Actions build minutes.

### 4.2. Data Pipelines & Validation (`scripts/`)
- `node scripts/check-i18n.mjs`:
  Scans all 5 locale files (`en.json`, `vi.json`, `ja.json`, `ko.json`, `zh.json`), enforces 100% key parity, detects empty strings, scans all `.html` and `.ts` files for missing translation references, and validates interpolation placeholders.
- `node scripts/merge-translations.js [ja|ko|zh|en|all]`:
  Merges JSON grammar translation chunks from `scripts/grammar-chunks/output/` into TypeScript files in `src/app/data/translations/`.
- `node scripts/generate-translations.js`:
  Executes batch translations for grammar definitions across target languages.

---

## 5. Testing & Code Quality Assurance

### 5.1. Backend Security & Sync Utility Tests
```bash
npm run test:backend
```
Verifies:
- Script and title language detection algorithms.
- Supported language whitelist (`ja`, `ko`, `zh`, `en`).
- SSRF defense preventing malicious host redirections for Gladia polling.
- Strict 11-character YouTube video ID regex and path traversal sanitization.
- Turnstile verification mode (production enforcement vs dev token bypass).
- Offline synchronization utilities (`mergeByTimestamp`, PocketBase filter sanitization, batch processor, change detection hashes).
- **Live E2E Flow Testing**: Live Gladia transcription testing in `tests/e2e-real-flow.test.mjs` is safely skipped by default to protect API quotas. Run `RUN_E2E=1 npm run test:backend` to trigger full upstream testing against live Gladia endpoints.

### 5.2. Linting
```bash
npm run lint
```
Enforces strict typing, component selector prefixes, and template accessibility rules.

---

## 6. Cloudflare Deployment Architecture

### 6.1. Build Configuration in Cloudflare Pages
- **Framework Preset**: None (Custom)
- **Build Command**: `npm run build`
- **Build Output Directory**: `dist/lingua-tube/browser`
- **Node.js Version**: Set environment variable `NODE_VERSION=20`

### 6.2. Resource Bindings in Cloudflare Dashboard
Under **Settings $\rightarrow$ Functions**:
1. **D1 Database**:
   - Variable name: `VOCAB_DB`
   - Database: `linguatube-vocab` (`35b6faad-cba0-4ad0-8033-f55799d061aa`)
2. **R2 Bucket**:
   - Variable name: `TRANSCRIPT_STORAGE`
   - Bucket: `linguatube-transcripts`
3. **KV Namespace**:
   - Variable name: `TRANSCRIPT_CACHE`
   - Namespace ID: `e4ccbf86e2654f31be92af593b912eb8`

### 6.3. Secret Variables in Cloudflare Dashboard
Under **Settings $\rightarrow$ Environment Variables**:
- `GLADIA_API_KEY`: Production API key from Gladia.
- `TURNSTILE_SECRET_KEY`: Production secret key from Cloudflare Turnstile.
- `SUPADATA_API_KEY`, `SUPADATA_API_KEY_<N>` (`_2`, `_3`, `_4`, ...), `SUPADATA_API_KEYS` (comma/whitespace-separated): Production keys for Supadata rotation.
- `GOOGLE_CLIENT_ID`: Google OAuth Web Client ID.
- `SUPABASE_URL`: `https://edbkvzviqeulwzcnrrlb.supabase.co`
- `SUPABASE_ANON_KEY`: Supabase public anonymous key.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase secret service role key (for serverless edge functions).

---

## 7. Common Troubleshooting & FAQs

### Q: I edited a backend function, but my changes aren't taking effect in production!
**Cause**: You may have edited `functions/` directly, or forgot to run the build script.  
**Fix**: Edit in `functions-src/` and run `npm run build:functions`.

### Q: AI transcription fails with `CAPTCHA_FAILED` locally.
**Cause**: The Turnstile widget was not rendered or an invalid secret key is configured.  
**Fix**: Ensure `TURNSTILE_SECRET_KEY="1x00000000000000000000000000000000BB"` in `.dev.vars`.

### Q: Japanese Furigana shows no readings for Kanji tokens.
**Cause**: The Kuromoji IPAdic dictionary failed to load from CDN.  
**Fix**: Ensure you have an active internet connection so `cdnLoader` can fetch `@patdx/kuromoji` buffers from `cdn.jsdelivr.net`.

## Backend reliability update (2026-10-24)

Use supported Node 22 for backend fixtures and the built-in SQLite D1 adapter. Run `SKIP_LIVE_E2E=1 npm run test:backend`, then `node --test tests/d1-recovery.integration.mjs tests/gladia-recovery.integration.mjs`. Set `VOCA_PGLITE_MODULE` to the absolute path to PGlite's `dist/index.js` to run `node --test tests/database-security.integration.mjs`.

LinguaTube CI runs the embedded PostgreSQL checks for payment, diamonds, and profile access using this checkout. To additionally validate the proximity and reminder migrations, set `VOCA_FLUTTER_MIGRATIONS` to the `supabase/migrations` directory in a Flutter checkout and rerun the database security suite.

Run web lint, TypeScript checking and headless Angular tests. Rebuild `functions/` from source only after editing `functions-src/`. Test live provider output content separately from HTTP status; local Node Japanese tokenization may use Intl fallback when the packaged Kuromoji dictionary is unavailable.

See [validation and migration handoff](../../voca_flutter/doc/backend-implementation-2026-10-24.md).

For account/public presentation changes, check the existing Dictionary, Study,
Playlists, History and Settings UI as the reference. Verify fresh legal aliases,
public profiles, browser/Android recovery and unknown URLs before entering a
learning page. Exercise both themes at desktop, tablet and phone widths and all
five UI locales. Run `npm run lint`, `npm run test:backend` and
`npx ng test lingua-tube --configuration=ci`; frontend-only work does not require
production or functions builds. Route-policy, onboarding-transition, deferred
update-feedback and native locale-formatting regressions have focused Angular tests.

For control consistency, compare computed button styles (height, padding, radius,
font, disabled filter, shadows and transitions) with an unscoped instance of the
same shared variant. Compare segmented-control dimensions and its `::before`
sliding thumb as well. Check compact tab text for clipping in all five locales;
do not enlarge controls with page-specific overrides to accommodate long labels.

## Validating and deploying the transcript optimizations (25 October 2026)

Before deploying the updated Functions, apply `db/migrations/d1/20261025_gladia_submission_state.sql` through the existing D1 migration workflow to the correct target database. Check the three new columns and index before activating the bundle; old code can run with these additive fields. Do not enable the new bundle against the old schema. This task prepared the migration locally; it did not apply it remotely or deploy. Keep uncertain provider jobs and their financial evidence intact during rollback or investigation; use the read-only `db/operations/gladia-submission-audit.sql` report.

Use supported Node 22 for `npm run test:backend`, `npm run lint`, and `node --test tests/d1-recovery.integration.mjs tests/gladia-recovery.integration.mjs`. The integration suites use local SQLite. The optional Workers regression suite uses Miniflare installed outside the repository:

```sh
VOCA_MINIFLARE_MODULE=/absolute/path/to/miniflare/dist/src/index.js \
VOCA_VALIDATION_OUTPUT=/absolute/path/to/result.json \
node --test tests/cloudflare-review-validation.integration.mjs
```

It creates local D1/R2/KV bindings and blocks unrecognized external network calls. Run it after source changes; no production credentials are needed. Its default mode asserts corrected behavior. Historical defect replay requires an archived source root and `VOCA_EXPECT_DEFECTS=1`; the original `.repro.mjs` is historical evidence rather than a current regression suite. Run `npm run build:functions` only after editing `functions-src/`. Do not run a full frontend build for this backend task.

### Running all-route edge cases

The default backend suite now includes `tests/cloudflare-shared-edge-cases.test.mjs`. The all-route runtime suite requires a separate Miniflare installation and supported Node 22; do not add runtime test dependencies to the application just to run it:

```sh
npm install --prefix /tmp/voca-cf-test-runtime --no-save --no-package-lock miniflare@4.20260730.0
VOCA_MINIFLARE_MODULE=/tmp/voca-cf-test-runtime/node_modules/miniflare/dist/src/index.js \
VOCA_EDGE_OUTPUT=/tmp/voca-cloudflare-edge-results.json \
node --test tests/cloudflare-routes-edge-cases.integration.mjs
```

Without `VOCA_MINIFLARE_MODULE`, this optional integration file reports a skip. The default suite still checks that every API route has an explicit inventory entry. All upstream responses are fixtures; local D1/R2/KV are ephemeral. The runtime report includes per-case statuses/outbound calls and SHA-256 source fingerprints, and rejects source changes during the run. See the [coverage and validation report](reviews/cloudflare-edge-cases-2026-10-25.md).


Production recommendation deployment (2026-11-01): `4e6ad152-0421-4b8d-a9e9-3b3c2168b11e`. The exact previous web manifest/assets and production configuration were preserved. Backend tests: 246 passed; isolated Flutter release tests: 1,432 passed; signed test APK prepared. See [deployment and benchmark evidence](recommendation-optimization-deployment-2026-11-01.md).

Production activation (2026-11-04): backend audit deployment `a59861b3-fd06-47de-a042-dc48650b8e81` and the matching D1 expression index are live. Existing API success payloads and web assets are preserved; no Flutter release is required. See [deployment verification](backend-audit-deployment-2026-11-04.md).

### ElevenLabs Scribe v3

For Scribe v3, apply `20261121_elevenlabs_asr.sql` to D1, create an HMAC ElevenLabs webhook for transcription completion at `/api/elevenlabs-webhook`, and enable webhook retries. Set `ELEVENLABS_API_KEY` with Speech to Text access, `ELEVENLABS_WEBHOOK_ID`, and `ELEVENLABS_WEBHOOK_SECRET` in the Pages environment before setting `ASR_PROVIDER=elevenlabs`. Keep the Gladia credentials for existing jobs. Check the transcript health endpoint after activation and verify a paid job completes, is cataloged, and is reused on repeat.

To enable the 25-hour shared audio cap, apply `20261121_elevenlabs_audio_budget.sql`, set `ELEVENLABS_BILLING_ANCHOR` to an actual ElevenLabs monthly renewal timestamp in UTC (`YYYY-MM-DDTHH:mm:ssZ`), and deploy. The day and time recur monthly, using the last day in shorter months. Update the anchor if the provider renewal schedule changes. Jobs submitted outside Voca are outside this budget.


The Express backend binds to loopback by default. Use `VOCA_DEV_HOST` when a device needs deliberate LAN access. Set `VOCA_DEV_LIVE_GLADIA=1` alongside `GLADIA_API_KEY` to allow real transcription requests. The live Gladia integration additionally requires `RUN_E2E=1`. Node 22 CI runs the backend integration suites with local workerd, D1, R2, KV, and Postgres fixtures.
