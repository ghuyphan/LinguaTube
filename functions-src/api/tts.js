import { readBoundedBody } from '../utils/response-body.js';
/**
 * Text-to-Speech API (Cloudflare Pages Function)
 *
 * 1. Word / Short Lookup (GET /api/tts or POST /api/tts without mode='reading'):
 *    - Free Microsoft Edge Neural TTS, max 300 chars, 30-day public edge cache.
 * 2. Reading Mode (POST /api/tts with mode='reading'):
 *    - Up to 600 chars, voice presets, speech rate, optional word-boundary timings.
 *    - Responses use Cache-Control: private, no-store while caching synthesized chunks
 *      server-side (Edge Cache for Edge TTS; R2 + Edge Cache for ElevenLabs).
 *    - provider='edge' (default): tiered rate limit, $0 cost.
 *    - provider='elevenlabs': authenticated users charged 1 Diamond per unlocked chapter
 *      (0 Diamonds on R2 cache hit) via idempotent consume_transcription_credits / refund_transcription_credits RPCs.
 */

import {
  jsonResponse,
  handleOptions,
  sanitizeLanguage,
  getRequestJson,
  sha256,
} from '../utils/utils.js';
import { getEdgeCacheJson, putEdgeCacheJson } from '../utils/edge-cache.js';
import {
  synthesizeEdgeTts,
  synthesizeEdgeTtsWithTimings,
  normalizeVoiceName,
  normalizeSpeechRate,
  getCachedAudio,
} from '../utils/edge-tts.js';
import {
  ElevenLabsProvider,
  resolveElevenLabsVoiceId,
} from '../providers/elevenlabs.js';
import {
  validateAuthToken,
  unauthorizedResponse,
  getUserTier,
} from '../middlewares/auth.js';
import {
  consumeRateLimit,
  getClientIdentifier,
  rateLimitResponse,
  getRateLimitHeaders,
  getTieredConfig,
} from '../middlewares/rate-limiter.js';
import { serviceRoleRequest } from '../services/supabase-rest.js';
import { verifyTurnstileToken } from '../services/turnstile.service.js';

// In-memory rate limiting map across warm Worker isolate requests for legacy word lookups
const memTtsRateLimits = new Map();
const MAX_MEM_ENTRIES = 1000;
const TTS_RATE_LIMIT = 120; // 120 requests per hour per IP
const RATE_WINDOW_MS = 60 * 60 * 1000;

const READING_EDGE_RATE_LIMIT = {
  max: { anonymous: 60, free: 240, pro: 1200, premium: 2400 },
  windowSeconds: 3600,
  keyPrefix: 'tts-reading-edge',
};

const READING_MAX_CHARS = 600;
const READING_TTS_CACHE_TTL_SECONDS = 30 * 24 * 3600;
const READING_EL_DIAMOND_COST = 1;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };
const AUDIO_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function buildAudioResponse(buffer, extraHeaders) {
  return new Response(buffer, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': buffer.byteLength.toString(),
      ...AUDIO_CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function checkInMemoryRateLimit(clientIp) {
  const now = Date.now();
  if (memTtsRateLimits.size >= MAX_MEM_ENTRIES) {
    for (const [ip, record] of memTtsRateLimits.entries()) {
      if (now > record.resetAt) {
        memTtsRateLimits.delete(ip);
      }
    }
    if (memTtsRateLimits.size >= MAX_MEM_ENTRIES) {
      const oldestKey = memTtsRateLimits.keys().next().value;
      if (oldestKey) memTtsRateLimits.delete(oldestKey);
    }
  }

  let entry = memTtsRateLimits.get(clientIp);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
    memTtsRateLimits.set(clientIp, entry);
  }

  entry.count += 1;
  return entry.count <= TTS_RATE_LIMIT;
}

function bytesToBase64(bytes) {
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function fetchGoogleTts(text, lang) {
  const tlMap = { ja: 'ja', zh: 'zh-CN', ko: 'ko', en: 'en', vi: 'vi' };
  const targetLang = tlMap[lang] || lang;
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${encodeURIComponent(targetLang)}&client=tw-ob`;
  const signal = AbortSignal.timeout(5000);
  const res = await fetch(url, {
    signal,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
      'Referer': 'https://translate.google.com/',
    },
  });
  if (!res.ok) {
    throw new Error(`Google TTS HTTP ${res.status}`);
  }
  const bytes = await readBoundedBody(res, signal, 1024 * 1024);
  const buffer = bytes.buffer;
  if (!buffer || buffer.byteLength < 100) {
    throw new Error('Google TTS returned empty audio');
  }
  return buffer;
}

async function fetchGoogleTtsChunked(text, lang) {
  const maxChunk = 180;
  const chunks = [];
  let remaining = text.trim();
  while (remaining.length > maxChunk) {
    let cut = maxChunk;
    for (let i = maxChunk - 1; i >= 60; i--) {
      if ('。！？.!?、,; '.includes(remaining[i])) {
        cut = i + 1;
        break;
      }
    }
    const piece = remaining.slice(0, cut).trim();
    if (piece) chunks.push(piece);
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);

  const buffers = [];
  let total = 0;
  for (const chunk of chunks) {
    const buf = await fetchGoogleTts(chunk, lang);
    const view = new Uint8Array(buf);
    buffers.push(view);
    total += view.byteLength;
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const view of buffers) {
    combined.set(view, offset);
    offset += view.byteLength;
  }
  return combined;
}

async function handleReadingTts(context, body) {
  const { request, env } = context;
  const reply = (data, status = 200, extra = {}) =>
    jsonResponse(data, status, { ...PRIVATE_NO_STORE, ...extra }, request);

  const text = body?.text;
  const rawLang = body?.lang ?? body?.language ?? 'ja';
  const voice = body?.voice;
  const rate = body?.rate;
  const provider = body?.provider ?? 'edge';
  const rawIncludeTimings = body?.includeTimings;
  const rawOperationId = body?.operationId;
  const rawChapterKey = body?.chapterKey;
  const rawTurnstileToken = body?.turnstileToken;
  const rawQuoteOnly = body?.quoteOnly;

  if (
    typeof text !== 'string' ||
    typeof rawLang !== 'string' ||
    (voice != null && typeof voice !== 'string') ||
    (rate != null && typeof rate !== 'string' && typeof rate !== 'number') ||
    (rawIncludeTimings != null && typeof rawIncludeTimings !== 'boolean') ||
    typeof provider !== 'string' ||
    (rawOperationId != null && typeof rawOperationId !== 'string') ||
    (rawChapterKey != null && (typeof rawChapterKey !== 'string' || rawChapterKey.length > 160)) ||
    (rawTurnstileToken != null && typeof rawTurnstileToken !== 'string') ||
    (rawQuoteOnly != null && typeof rawQuoteOnly !== 'boolean')
  ) {
    return reply({ error: 'Invalid TTS parameter types' }, 400);
  }
  if (provider !== 'edge' && provider !== 'elevenlabs') {
    return reply({ error: 'Unsupported TTS provider' }, 400);
  }

  const cleanText = text.trim();
  if (!cleanText) return reply({ error: 'Missing required parameter: text' }, 400);
  if (cleanText.length > READING_MAX_CHARS) {
    return reply({ error: `Text too long (max ${READING_MAX_CHARS} characters)` }, 400);
  }

  const cleanLang = sanitizeLanguage(rawLang);
  if (!cleanLang) return reply({ error: 'Unsupported language' }, 400);

  if (provider === 'edge') {
    const includeTimings = rawIncludeTimings === true;
    const normalizedVoice = normalizeVoiceName(voice, cleanLang);
    const normalizedRate = normalizeSpeechRate(rate);
    const edgeCacheKey = `reading-tts/edge/v1/${await sha256(`${normalizedVoice}|${normalizedRate}|${cleanText}`)}`;

    if (includeTimings) {
      const cached = await getEdgeCacheJson(edgeCacheKey);
      if (cached && typeof cached.audioBase64 === 'string' && cached.audioBase64.length > 0) {
        return reply(cached, 200, {
          'X-TTS-Engine': 'Edge-Neural',
          'X-TTS-Voice': cached.voice || normalizedVoice,
          'X-Cache': 'HIT',
        });
      }
    }

    const authResult = await validateAuthToken(request, env, { accessState: 'cached' });
    if (authResult.response) return authResult.response;
    const tier = authResult.valid ? getUserTier(authResult.user) : 'anonymous';
    const rateCheck = await consumeRateLimit(
      null,
      getClientIdentifier(request, authResult),
      getTieredConfig(READING_EDGE_RATE_LIMIT, tier),
      context
    );
    if (!rateCheck.allowed) return rateLimitResponse(rateCheck.resetAt);

    const sendAudio = (bytes, { engine, voiceName, timings = [], headers }) =>
      includeTimings
        ? reply(
            {
              audioBase64: bytesToBase64(bytes),
              mimeType: 'audio/mpeg',
              engine,
              voice: voiceName,
              wordTimings: timings,
            },
            200,
            headers
          )
        : buildAudioResponse(bytes, { ...PRIVATE_NO_STORE, ...headers });

    try {
      const result = await synthesizeEdgeTtsWithTimings(cleanText, {
        language: cleanLang,
        voice,
        rate,
        maxLength: READING_MAX_CHARS,
        ephemeral: true,
        includeTimings,
        timeoutMs: 8000,
      });

      const metaHeaders = {
        'X-TTS-Engine': 'Edge-Neural',
        'X-TTS-Voice': result.voice,
        'X-Cache': 'MISS',
        ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt),
      };
      if (includeTimings) {
        const payload = {
          audioBase64: bytesToBase64(result.audio),
          mimeType: 'audio/mpeg',
          engine: 'edge',
          voice: result.voice,
          wordTimings: result.wordTimings,
        };
        putEdgeCacheJson(edgeCacheKey, payload, READING_TTS_CACHE_TTL_SECONDS, context);
        return reply(payload, 200, metaHeaders);
      }

      return sendAudio(result.audio, { engine: 'edge', voiceName: result.voice, headers: metaHeaders });
    } catch (error) {
      console.warn('[Reading EdgeTTS] Synthesis failed; trying Google fallback:', error?.message || error);
      try {
        const fallbackBytes = await fetchGoogleTtsChunked(cleanText, cleanLang);
        return sendAudio(fallbackBytes, {
          engine: 'google',
          voiceName: 'google-tts',
          headers: {
            'X-TTS-Engine': 'Google-Fallback',
            ...getRateLimitHeaders(rateCheck.remaining, rateCheck.resetAt),
          },
        });
      } catch (fallbackError) {
        console.error('[Reading TTS] Both providers unavailable:', fallbackError?.message || fallbackError);
        return reply({ error: 'TTS synthesis failed' }, 502);
      }
    }
  }

  // Provider: ElevenLabs Flash v2.5 (1 Diamond per unlocked chapter; 0 on R2 cache hit)
  const authResult = await validateAuthToken(request, env, { accessState: 'live' });
  if (authResult.response) return authResult.response;
  if (!authResult.valid) return unauthorizedResponse(authResult.error);

  const resolvedVoice = resolveElevenLabsVoiceId(voice, cleanLang);
  if (!resolvedVoice) return reply({ error: 'Unsupported ElevenLabs voice' }, 400);

  // Shared R2 + Edge Cache for ElevenLabs chunks (0 Diamonds & $0 upstream cost on repeat reads)
  const elHash = await sha256(`${resolvedVoice}|${cleanLang}|${cleanText}`);
  const elEdgeKey = `reading-tts/el/v1/${elHash}`;
  const elR2Key = `tts-cache/el/v1/${elHash}.json`;
  const r2Opts = { r2: env?.TRANSCRIPT_STORAGE, r2Key: elR2Key };
  const cachedEl = await getEdgeCacheJson(elEdgeKey, { ...r2Opts, ttlSeconds: READING_TTS_CACHE_TTL_SECONDS, context });
  if (cachedEl && typeof cachedEl.audioBase64 === 'string' && cachedEl.audioBase64.length > 0) {
    if (rawQuoteOnly === true) {
      return reply({ cached: true, unlocked: true, diamondCost: 0 }, 200);
    }
    const cachedVoice = cachedEl.voice || resolvedVoice;
    return reply(
      {
        audioBase64: cachedEl.audioBase64,
        mimeType: 'audio/mpeg',
        engine: 'elevenlabs',
        voice: cachedVoice,
        wordTimings: rawIncludeTimings !== false ? (cachedEl.wordTimings || []) : [],
        diamondCost: 0,
      },
      200,
      { 'X-TTS-Engine': 'ElevenLabs-Flash', 'X-TTS-Voice': cachedVoice, 'X-Cache': 'HIT' }
    );
  }

  const elevenLabsApiKey = env?.ELEVENLABS_TTS_API_KEY || env?.ELEVENLABS_API_KEY;
  if (!elevenLabsApiKey && rawQuoteOnly !== true) {
    return reply({ error: 'ElevenLabs TTS not configured' }, 503);
  }

  const cleanChapterKey = rawChapterKey?.trim() || '';
  let jobId;
  if (cleanChapterKey) {
    const chHash = await sha256(`${authResult.userId}:${resolvedVoice}:${cleanChapterKey}`);
    jobId = `tts:ch:${chHash.slice(0, 40)}`;
  } else {
    const operationId = rawOperationId || crypto.randomUUID();
    if (!UUID_REGEX.test(operationId)) {
      return reply({ error: 'Invalid operationId (UUID required)' }, 400);
    }
    jobId = `tts:op:${operationId}`;
  }

  // Check whether this chapter/job is already unlocked for this user.
  // Brand-new uncached unlocks require Turnstile verification before charging a diamond.
  let alreadyUnlocked = false;
  if (cleanChapterKey) {
    try {
      const existing = await serviceRoleRequest(
        env,
        `transcription_credit_operations?job_id=eq.${encodeURIComponent(jobId)}&user_id=eq.${encodeURIComponent(authResult.userId)}&select=state&limit=1`,
        { method: 'GET', timeoutMs: 4000 }
      );
      alreadyUnlocked = Array.isArray(existing) && existing[0]?.state === 'charged';
    } catch {
      alreadyUnlocked = false;
    }
  }

  if (rawQuoteOnly === true) {
    return reply(
      {
        cached: false,
        unlocked: alreadyUnlocked,
        diamondCost: alreadyUnlocked ? 0 : READING_EL_DIAMOND_COST,
      },
      200
    );
  }

  if (!alreadyUnlocked) {
    const clientIP = request.headers.get('cf-connecting-ip') || '';
    const captchaCheck = await verifyTurnstileToken(
      rawTurnstileToken,
      env?.TURNSTILE_SECRET_KEY,
      clientIP,
      env?.ENVIRONMENT
    );
    if (!captchaCheck.valid) {
      return reply(
        { error: 'CAPTCHA_FAILED', message: 'Human verification required for AI voice.' },
        403
      );
    }
  }

  let charge;
  try {
    charge = await serviceRoleRequest(env, 'rpc/consume_transcription_credits', {
      method: 'POST',
      body: {
        p_job_id: jobId,
        p_user_id: authResult.userId,
        p_amount: READING_EL_DIAMOND_COST,
      },
      timeoutMs: 5000,
    });
  } catch (error) {
    console.error('[TTS Diamonds] consume_transcription_credits failed:', error?.message || error);
    return reply({ error: 'Diamond service unavailable' }, 503);
  }

  if (!charge?.success) {
    return reply(
      {
        error: 'INSUFFICIENT_DIAMONDS',
        diamonds: Number.isFinite(charge?.diamonds) ? charge.diamonds : 0,
        requiredDiamonds: READING_EL_DIAMOND_COST,
      },
      402
    );
  }
  const wasFreshCharge = charge.state !== 'charged';

  try {
    const result = await new ElevenLabsProvider(elevenLabsApiKey).synthesizeSpeech(cleanText, {
      voiceId: resolvedVoice,
      language: cleanLang,
      includeTimings: rawIncludeTimings !== false,
      timeoutMs: 12000,
    });

    putEdgeCacheJson(
      elEdgeKey,
      { audioBase64: result.audioBase64, wordTimings: result.wordTimings, voice: result.voice },
      READING_TTS_CACHE_TTL_SECONDS,
      context,
      r2Opts
    );

    return reply(
      {
        audioBase64: result.audioBase64,
        mimeType: 'audio/mpeg',
        engine: 'elevenlabs',
        voice: result.voice,
        wordTimings: result.wordTimings,
        diamonds: charge.diamonds,
        diamondCost: wasFreshCharge ? READING_EL_DIAMOND_COST : 0,
      },
      200,
      {
        'X-TTS-Engine': 'ElevenLabs-Flash',
        'X-TTS-Voice': result.voice,
        'X-Cache': 'MISS',
      }
    );
  } catch (error) {
    console.warn('[ElevenLabs TTS] Synthesis failed:', error?.message || error);
    if (wasFreshCharge) {
      await serviceRoleRequest(env, 'rpc/refund_transcription_credits', {
        method: 'POST',
        body: {
          p_job_id: jobId,
          p_user_id: authResult.userId,
          p_amount: READING_EL_DIAMOND_COST,
        },
        timeoutMs: 5000,
      }).catch((refundError) => {
        console.error('[TTS Diamonds] refund_transcription_credits failed:', refundError?.message || refundError);
      });
    }
    return reply(
      {
        error: 'ElevenLabs TTS synthesis failed',
        ...(error?.detailStatus ? { reason: error.detailStatus } : {}),
      },
      502
    );
  }
}

export async function onRequest(context) {
  const { request } = context;

  if (request.method === 'OPTIONS') {
    return handleOptions(['GET', 'POST', 'OPTIONS'], request);
  }

  let text = '';
  let lang = 'ja';
  let voice = undefined;

  if (request.method === 'POST') {
    let body;
    try {
      body = await getRequestJson(context);
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }

    if (body?.mode === 'reading') {
      return handleReadingTts(context, body);
    }

    text = body?.text || '';
    lang = body?.lang || body?.language || 'ja';
    voice = body?.voice;
  } else {
    const url = new URL(request.url);
    text = url.searchParams.get('text') || '';
    lang = url.searchParams.get('lang') || url.searchParams.get('language') || 'ja';
    voice = url.searchParams.get('voice') || undefined;
  }

  if (typeof text !== 'string' || typeof lang !== 'string' || (voice != null && typeof voice !== 'string')) {
    return jsonResponse({ error: 'Invalid TTS parameter types' }, 400);
  }
  const cleanText = text.trim();
  if (!cleanText) {
    return jsonResponse({ error: 'Missing required parameter: text' }, 400);
  }

  if (cleanText.length > 300) {
    return jsonResponse({ error: 'Text too long (max 300 characters)' }, 400);
  }

  const cleanLang = sanitizeLanguage(lang) || 'ja';

  // In-memory rate limiting check (0 KV operations)
  const clientIp = request.headers.get('CF-Connecting-IP') ||
                   request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
                   'unknown';

  if (!checkInMemoryRateLimit(clientIp)) {
    return jsonResponse({ error: 'Rate limit exceeded. Please try again later.' }, 429);
  }

  const resolvedVoice = normalizeVoiceName(voice, cleanLang);
  const cacheKey = `${cleanLang}:${resolvedVoice}:${cleanText}`;
  const isMemoryHit = !!getCachedAudio(cacheKey);
  const edgeCacheUrl = new URL(
    `/api/tts?lang=${encodeURIComponent(cleanLang)}&voice=${encodeURIComponent(resolvedVoice)}&text=${encodeURIComponent(cleanText)}`,
    new URL(request.url).origin
  );

  const neuralCacheControl = 'public, max-age=2592000, immutable';
  const audioResponse = (buffer, cacheStatus, isFallback = false) =>
    buildAudioResponse(buffer, {
      'Cache-Control': isFallback ? 'no-store' : neuralCacheControl,
      'X-TTS-Engine': isFallback ? 'Google-Fallback' : 'Edge-Neural',
      ...(!isFallback && { 'X-TTS-Voice': resolvedVoice }),
      'X-Cache': cacheStatus,
    });

  let regional;
  if (!isMemoryHit) {
    try {
      regional = await globalThis.caches?.open('tts-v2');
      const edgeHit = await regional?.match(edgeCacheUrl);
      if (edgeHit?.ok) {
        return audioResponse(await edgeHit.arrayBuffer(), 'HIT-EDGE');
      }
    } catch { /* Fall through to synthesis. */ }
  }

  // 1. Primary: Microsoft Edge Neural TTS
  try {
    const audioBuffer = await synthesizeEdgeTts(cleanText, {
      language: cleanLang,
      voice,
      timeoutMs: 5000,
    });
    if (regional && context.waitUntil && audioBuffer.byteLength > 0) {
      context.waitUntil(regional.put(edgeCacheUrl, new Response(audioBuffer, {
        headers: {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': neuralCacheControl,
        },
      })).catch(() => {}));
    }
    return audioResponse(audioBuffer, isMemoryHit ? 'HIT-MEMORY' : 'MISS');
  } catch {
    console.warn('[EdgeTTS] Synthesis failed; trying fallback');

    // 2. Server-side fallback with a bounded audio read
    try {
      const googleBuffer = await fetchGoogleTts(cleanText, cleanLang);
      return audioResponse(googleBuffer, 'MISS', true);
    } catch {
      console.error('[TTS] Both providers unavailable');
      return jsonResponse({ error: 'TTS synthesis failed' }, 502, { 'Cache-Control': 'no-store' });
    }
  }
}
