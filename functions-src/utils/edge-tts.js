/**
 * Microsoft Edge Neural TTS Engine
 * Connects to Edge Read Aloud Azure Neural voice synthesis via WebSocket.
 * 
 * Works seamlessly in both:
 * 1. Cloudflare Pages Functions / Worker isolates (via fetch + Upgrade: websocket)
 * 2. Node.js 20+ environments (via globalThis.WebSocket)
 * 
 * Provides zero KV usage, studio-grade voices for ja, zh, ko, en.
 */

export const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
export const CHROMIUM_FULL_VERSION = '143.0.3650.75';
export const CHROMIUM_MAJOR_VERSION = CHROMIUM_FULL_VERSION.split('.')[0];
export const AUDIO_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

export const DEFAULT_VOICES = {
  ja: 'Microsoft Server Speech Text to Speech Voice (ja-JP, NanamiNeural)',
  zh: 'Microsoft Server Speech Text to Speech Voice (zh-CN, XiaoxiaoNeural)',
  ko: 'Microsoft Server Speech Text to Speech Voice (ko-KR, SunHiNeural)',
  en: 'Microsoft Server Speech Text to Speech Voice (en-US, JennyNeural)',
  vi: 'Microsoft Server Speech Text to Speech Voice (vi-VN, HoaiMyNeural)',
};

export const VOICE_PRESETS = {
  ja: [
    { id: 'ja-JP-NanamiNeural', label: 'Nanami', gender: 'female', role: 'narrator' },
    { id: 'ja-JP-KeitaNeural', label: 'Keita', gender: 'male', role: 'dialogue' },
  ],
  zh: [
    { id: 'zh-CN-XiaoxiaoNeural', label: 'Xiaoxiao', gender: 'female', role: 'narrator' },
    { id: 'zh-CN-YunxiNeural', label: 'Yunxi', gender: 'male', role: 'dialogue' },
  ],
  ko: [
    { id: 'ko-KR-SunHiNeural', label: 'SunHi', gender: 'female', role: 'narrator' },
    { id: 'ko-KR-InJoonNeural', label: 'InJoon', gender: 'male', role: 'dialogue' },
  ],
  en: [
    { id: 'en-US-JennyNeural', label: 'Jenny', gender: 'female', role: 'narrator' },
    { id: 'en-US-GuyNeural', label: 'Guy', gender: 'male', role: 'dialogue' },
  ],
  vi: [
    { id: 'vi-VN-HoaiMyNeural', label: 'HoaiMy', gender: 'female', role: 'narrator' },
    { id: 'vi-VN-NamMinhNeural', label: 'NamMinh', gender: 'male', role: 'dialogue' },
  ],
};

const VOICE_NAME_REGEX = /^[a-zA-Z0-9_\-\s(),]+$/;

/**
 * Normalizes a speech rate (multiplier 0.7..1.3 or percentage string '-30%'..'+30%')
 * into a safe SSML prosody rate string.
 */
export function normalizeSpeechRate(rate) {
  if (rate === undefined || rate === null || rate === '') {
    return '+0%';
  }
  let pct = 0;
  if (typeof rate === 'number' && Number.isFinite(rate)) {
    pct = Math.round((rate - 1) * 100);
  } else if (typeof rate === 'string') {
    const trimmed = rate.trim();
    const match = /^([+-]?\d{1,3})%$/.exec(trimmed);
    if (!match) return '+0%';
    pct = parseInt(match[1], 10);
  } else {
    return '+0%';
  }
  const clamped = Math.max(-30, Math.min(30, pct));
  return `${clamped >= 0 ? '+' : ''}${clamped}%`;
}

/**
 * Parses an Edge TTS text WebSocket frame containing Path:audio.metadata
 * into normalized word boundary timings in seconds.
 * @param {string} frameText
 * @returns {Array<{ word: string, start: number, end: number }>}
 */
export function parseEdgeWordBoundaryFrame(frameText) {
  if (typeof frameText !== 'string' || !frameText.includes('Path:audio.metadata')) {
    return [];
  }
  const separatorIndex = frameText.indexOf('\r\n\r\n');
  if (separatorIndex < 0) return [];
  const body = frameText.slice(separatorIndex + 4).trim();
  if (!body) return [];

  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    return [];
  }

  const metadata = Array.isArray(parsed?.Metadata) ? parsed.Metadata : [];
  const timings = [];
  for (const entry of metadata) {
    if (entry?.Type !== 'WordBoundary' || !entry.Data) continue;
    const rawOffset = Number(entry.Data.Offset);
    const rawDuration = Number(entry.Data.Duration);
    const word = typeof entry.Data?.text?.Text === 'string'
      ? entry.Data.text.Text
      : (typeof entry.Data?.Text === 'string' ? entry.Data.Text : '');
    if (!word || !Number.isFinite(rawOffset) || !Number.isFinite(rawDuration)) continue;
    const start = Number((rawOffset / 1e7).toFixed(4));
    const end = Number(((rawOffset + rawDuration) / 1e7).toFixed(4));
    timings.push({ word, start, end });
  }
  return timings;
}

/**
 * Normalizes short voice identifiers (e.g. "ja-JP-NanamiNeural")
 * into the full Edge TTS voice identifier.
 */
export function normalizeVoiceName(voice, lang = 'ja') {
  if (!voice) {
    return DEFAULT_VOICES[lang] || DEFAULT_VOICES.ja;
  }

  const trimmed = voice.trim();
  // Validate against SSML injection characters
  if (!VOICE_NAME_REGEX.test(trimmed)) {
    return DEFAULT_VOICES[lang] || DEFAULT_VOICES.ja;
  }

  if (trimmed.startsWith('Microsoft Server Speech Text to Speech Voice')) {
    return trimmed;
  }

  const match = /^([a-z]{2,})-([A-Z]{2,})-(.+Neural)$/.exec(trimmed);
  if (match) {
    const [, l, region, name] = match;
    return `Microsoft Server Speech Text to Speech Voice (${l}-${region}, ${name})`;
  }

  return trimmed;
}

/**
 * Escapes characters for safe inclusion in SSML XML payload
 */
export function escapeXml(text) {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Strips XML-invalid control characters
 */
export function sanitizeText(text) {
  if (!text) return '';
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, ' ').trim();
}

/**
 * Computes Microsoft Sec-MS-GEC token based on Windows epoch timestamp
 */
export async function makeSecMsGec() {
  const winEpoch = 11644473600;
  const secondsToNs = 1e9;
  let ticks = Date.now() / 1000;
  ticks += winEpoch;
  ticks -= ticks % 300; // 5-minute window synchronization
  ticks *= secondsToNs / 100;
  const payload = `${ticks.toFixed(0)}${TRUSTED_CLIENT_TOKEN}`;

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is required for Sec-MS-GEC');
  }

  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/**
 * Generates random hexadecimal UUID without hyphens
 */
export function makeConnectionId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replace(/-/g, '');
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Creates a WebSocket connection compatible with both Cloudflare Worker and Node.js
 */
async function openWebSocket(url, headers, signal) {
  const g = globalThis;
  const isCloudflareWorker =
    g.navigator?.userAgent === 'Cloudflare-Workers' ||
    typeof g.WebSocketPair !== 'undefined' ||
    Boolean(g.process?.versions?.workerd);

  // 1. Node.js environment with global WebSocket (never match workerd nodejs_compat_v2)
  if (!isCloudflareWorker && typeof g.process !== 'undefined' && g.process?.versions?.node && typeof g.WebSocket !== 'undefined') {
    return new g.WebSocket(url, { headers });
  }

  // 2. Cloudflare Worker environment (fetch with Upgrade: websocket)
  try {
    const httpUrl = url.replace(/^wss:/i, 'https:');
    const resp = await fetch(httpUrl, {
      signal,
      headers: {
        ...headers,
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
      },
    });

    if (resp.webSocket) {
      resp.webSocket.accept();
      return resp.webSocket;
    }
  } catch {
    if (signal.aborted) throw signal.reason;
    // If Worker fetch failed, try direct WebSocket constructor fallback
  }

  // 3. Browser or standard global WebSocket
  if (typeof g.WebSocket !== 'undefined') {
    return new g.WebSocket(url);
  }

  throw new Error('No compatible WebSocket implementation found in runtime');
}

// In-memory audio LRU cache across warm Worker isolate requests (Rule 2: In-Memory First, 0 KV ops)
const memAudioTtsCache = new Map();
const MAX_MEM_AUDIO = 50;

export function getCachedAudio(key) {
  return memAudioTtsCache.get(key) || null;
}

export function setCachedAudio(key, buffer) {
  if (memAudioTtsCache.size >= MAX_MEM_AUDIO) {
    const oldestKey = memAudioTtsCache.keys().next().value;
    memAudioTtsCache.delete(oldestKey);
  }
  memAudioTtsCache.set(key, buffer);
}

async function synthesizeEdgeTtsCore(text, options = {}) {
  const clean = sanitizeText(text);
  if (!clean) {
    throw new Error('TTS text cannot be empty');
  }
  const maxLength = Math.min(600, Math.max(1, Number(options.maxLength) || 300));
  if (clean.length > maxLength) {
    throw new Error(`TTS text exceeds maximum length of ${maxLength} characters`);
  }

  const language = options.language || 'ja';
  const voiceName = normalizeVoiceName(options.voice, language);
  const timeoutMs = options.timeoutMs || 7000;
  const includeTimings = Boolean(options.includeTimings);
  const ephemeral = Boolean(options.ephemeral);
  const prosodyRate = normalizeSpeechRate(options.rate);

  // 1. Instant in-memory LRU cache hit (< 0.1ms, 0 network, 0 KV) for non-ephemeral lookups
  const canUseMemCache = !ephemeral && !includeTimings && prosodyRate === '+0%';
  const cacheKey = `${language}:${voiceName}:${clean}`;
  if (canUseMemCache) {
    const hit = getCachedAudio(cacheKey);
    if (hit) {
      return { audio: hit, wordTimings: [], voice: voiceName };
    }
  }

  const deadline = Date.now() + timeoutMs;
  const signal = AbortSignal.timeout(timeoutMs);
  const connectionId = makeConnectionId();
  const secMsGec = await makeSecMsGec();

  const url = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=1-${CHROMIUM_FULL_VERSION}&ConnectionId=${connectionId}`;

  const headers = {
    'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_MAJOR_VERSION}.0.0.0 Safari/537.36 Edg/${CHROMIUM_MAJOR_VERSION}.0.0.0`,
    'Accept-Language': 'en-US,en;q=0.9',
    Pragma: 'no-cache',
    'Cache-Control': 'no-cache',
  };

  const ws = await openWebSocket(url, headers, signal);

  const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
  return new Promise((resolve, reject) => {
    const audioChunks = [];
    const wordTimings = [];
    let totalAudioBytes = 0;
    let isSettled = false;

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Edge TTS timed out after ${timeoutMs}ms`));
    }, Math.max(1, deadline - Date.now()));

    function cleanup() {
      if (isSettled) return;
      isSettled = true;
      clearTimeout(timer);
      if (typeof ws.removeEventListener === 'function') {
        ws.removeEventListener('open', sendPayload);
        ws.removeEventListener('message', onMessage);
        ws.removeEventListener('error', onError);
        ws.removeEventListener('close', onClose);
      } else {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
      }
      try {
        if (typeof ws.close === 'function') ws.close();
      } catch {
        // ignore close errors
      }
    }

    function concatChunks() {
      const totalLength = audioChunks.reduce((acc, chunk) => acc + chunk.byteLength, 0);
      const result = new Uint8Array(totalLength);
      let offset = 0;
      for (const chunk of audioChunks) {
        result.set(new Uint8Array(chunk), offset);
        offset += chunk.byteLength;
      }
      return result;
    }

    let hasSent = false;
    const sendPayload = () => {
      if (hasSent || isSettled) return;
      hasSent = true;
      const timestamp = new Date().toISOString();
      const wordBoundaryFlag = includeTimings ? 'true' : 'false';
      const configMsg = `X-Timestamp:${timestamp}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"${wordBoundaryFlag}"},"outputFormat":"${AUDIO_FORMAT}"}}}}`;

      const requestId = makeConnectionId();
      const escaped = escapeXml(clean);
      const escapedVoice = escapeXml(voiceName);
      const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'><voice name='${escapedVoice}'><prosody pitch='+0Hz' rate='${prosodyRate}' volume='+0%'>${escaped}</prosody></voice></speak>`;
      const ssmlMsg = `X-RequestId:${requestId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${timestamp}Z\r\nPath:ssml\r\n\r\n${ssml}`;

      ws.send(configMsg);
      ws.send(ssmlMsg);
    };

    const onMessage = async (event) => {
      if (isSettled) return;
      const data = event.data;

      // Handle text messages (headers, audio.metadata, turn.start, turn.end)
      if (typeof data === 'string') {
        if (includeTimings && data.includes('Path:audio.metadata')) {
          const parsedTimings = parseEdgeWordBoundaryFrame(data);
          if (parsedTimings.length > 0) {
            wordTimings.push(...parsedTimings);
          }
          return;
        }
        if (data.includes('Path:turn.end')) {
          cleanup();
          if (audioChunks.length === 0) {
            reject(new Error('Edge TTS completed with empty audio'));
            return;
          }

          const result = concatChunks();
          if (canUseMemCache) {
            setCachedAudio(cacheKey, result);
          }
          resolve({ audio: result, wordTimings, voice: voiceName });
        }
        return;
      }

      // Handle binary audio messages
      let arrayBuffer;
      if (data instanceof ArrayBuffer) {
        arrayBuffer = data;
      } else if (data instanceof Uint8Array) {
        arrayBuffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
      } else if (typeof data.arrayBuffer === 'function') {
        arrayBuffer = await data.arrayBuffer();
      }

      if (arrayBuffer && arrayBuffer.byteLength >= 2) {
        const view = new DataView(arrayBuffer);
        const headerLen = view.getUint16(0, false); // Big endian 2-byte header length
        if (arrayBuffer.byteLength > 2 + headerLen) {
          const headerBytes = new Uint8Array(arrayBuffer, 2, headerLen);
          const headerStr = new TextDecoder().decode(headerBytes);
          if (headerStr.includes('Path:audio')) {
            const audioData = arrayBuffer.slice(2 + headerLen);
            totalAudioBytes += audioData.byteLength;
            if (totalAudioBytes > MAX_AUDIO_BYTES) {
              cleanup();
              reject(new Error('Edge TTS audio exceeded size limit'));
              return;
            }
            audioChunks.push(audioData);
          }
        }
      }
    };

    const onError = (err) => {
      if (isSettled) return;
      cleanup();
      reject(new Error(`Edge TTS WebSocket error: ${err?.message || err}`));
    };

    const onClose = () => {
      if (isSettled) return;
      cleanup();
      if (audioChunks.length > 0) {
        resolve({ audio: concatChunks(), wordTimings, voice: voiceName });
      } else {
        reject(new Error('Edge TTS WebSocket closed without audio'));
      }
    };

    if (typeof ws.addEventListener === 'function') {
      ws.addEventListener('open', sendPayload);
      ws.addEventListener('message', onMessage);
      ws.addEventListener('error', onError);
      ws.addEventListener('close', onClose);
    } else {
      ws.onopen = sendPayload;
      ws.onmessage = onMessage;
      ws.onerror = onError;
      ws.onclose = onClose;
    }

    // In Cloudflare Workers, the outbound WebSocket returned from fetch() is already open (readyState === 1)
    if (ws.readyState === 1) {
      sendPayload();
    }
  });
}

/**
 * Synthesizes text to speech using Microsoft Edge Neural TTS with word boundary timings.
 *
 * @param {string} text - Text to speak (up to options.maxLength chars, max 600)
 * @param {Object} [options]
 * @returns {Promise<{ audio: Uint8Array, wordTimings: Array<{ word: string, start: number, end: number }>, voice: string }>}
 */
export async function synthesizeEdgeTtsWithTimings(text, options = {}) {
  return synthesizeEdgeTtsCore(text, { includeTimings: true, ...options });
}

/**
 * Synthesizes text to speech using Microsoft Edge Neural TTS.
 * 
 * @param {string} text - Text to speak (max 300 chars by default)
 * @param {Object} [options]
 * @param {string} [options.language='ja'] - Target learning language ('ja', 'zh', 'ko', 'en', 'vi')
 * @param {string} [options.voice] - Optional explicit voice name
 * @param {number} [options.timeoutMs=7000] - Connection timeout
 * @returns {Promise<Uint8Array>} Raw MP3 audio buffer
 */
export async function synthesizeEdgeTts(text, options = {}) {
  const { audio } = await synthesizeEdgeTtsCore(text, { includeTimings: false, ...options });
  return audio;
}
