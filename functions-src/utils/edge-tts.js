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
export const SEC_MS_GEC_VERSION = `2-${CHROMIUM_FULL_VERSION}`;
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

const SHA256_INITIAL = [
  0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A,
  0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19,
];
const SHA256_STATE = [
  0xFD9FBEA2, 0x91243CE7, 0xBE499094, 0xCD2E1E0A,
  0x6C006F49, 0x04BD35AB, 0xFEB0A7E4, 0x03EFFBD2,
];
const SHA256_SCHEDULE = [
  0xEB24BF9E, 0x1558691F, 0xA0C09EE2, 0x0CFA32BA,
  0xA622EE8C, 0xD1DD9491, 0xC0DD25A0, 0xF9E70AB6,
  0xF0C31573, 0x7058CE4E, 0x7188E606, 0x00E5AB33,
  0xD258B060, 0x72766564,
];
const SHA256_ROUND_CONSTANTS = [
  0x428A2F98, 0x71374491, 0xB5C0FBCF, 0xE9B5DBA5, 0x3956C25B, 0x59F111F1, 0x923F82A4, 0xAB1C5ED5,
  0xD807AA98, 0x12835B01, 0x243185BE, 0x550C7DC3, 0x72BE5D74, 0x80DEB1FE, 0x9BDC06A7, 0xC19BF174,
  0xE49B69C1, 0xEFBE4786, 0x0FC19DC6, 0x240CA1CC, 0x2DE92C6F, 0x4A7484AA, 0x5CB0A9DC, 0x76F988DA,
  0x983E5152, 0xA831C66D, 0xB00327C8, 0xBF597FC7, 0xC6E00BF3, 0xD5A79147, 0x06CA6351, 0x14292967,
  0x27B70A85, 0x2E1B2138, 0x4D2C6DFC, 0x53380D13, 0x650A7354, 0x766A0ABB, 0x81C2C92E, 0x92722C85,
  0xA2BFE8A1, 0xA81A664B, 0xC24B8B70, 0xC76C51A3, 0xD192E819, 0xD6990624, 0xF40E3585, 0x106AA070,
  0x19A4C116, 0x1E376C08, 0x2748774C, 0x34B0BCB5, 0x391C0CB3, 0x4ED8AA4A, 0x5B9CCA4F, 0x682E6FF3,
  0x748F82EE, 0x78A5636F, 0x84C87814, 0x8CC70208, 0x90BEFFFA, 0xA4506CEB, 0xBEF9A3F7, 0xC67178F2,
];
const SHA256_ADJUSTMENT = 0xC9DC06A7;
const SHA256_BLOCK_CONSTANTS = [
  ...SHA256_ROUND_CONSTANTS.slice(0, 14),
  SHA256_ADJUSTMENT,
  ...SHA256_ROUND_CONSTANTS.slice(15),
];
const SHA256_SIGMA0_ADJUSTMENT = 0x059C0B80;
const SHA256_SIGMA1_ADJUSTMENT = 0x000B92C0;

const CS64_COEFFICIENTS = [
  [0xE82E91B1, 0xB32700D0],
  [0x44DE24C6, 0x88DFF51D],
  [0x3BEB65BC, 0x29514038],
  [0xC89C5933, 0xB328CBDF],
  [0x8D1EC211, 0xD405B4D5],
  [0x314EF5D5, 0x26E55F3C],
  [0xE92491B1, 0x607801C6],
  [0xF0A5B9D5, 0x82B2C1FB],
  [0x06064CF3, 0xFA51A3DA],
  [0xDA79FA60, 0x207CC464],
  [0xBED20560, 0x3C3C74F3],
  [0x89F9C9F8, 0xD2D14B61],
  [0x35FA38C6, 0xBB04A2C1],
  [0xCB49E3C6, 0xC5626167],
];
const CS64_FACTOR = 0x82893933;
const CS64_ADJUSTMENT0 = 0xF2F90B1A;
const CS64_ADJUSTMENT1 = 0x0B1A0000;

const rotr32 = (v, n) => ((v >>> n) | (v << (32 - n))) >>> 0;
const rol16 = (v) => ((v << 16) | (v >>> 16)) >>> 0;
const shaSigma0 = (v) => (rotr32(v, 7) ^ rotr32(v, 18) ^ (v >>> 3)) >>> 0;
const shaSigma1 = (v) => (rotr32(v, 17) ^ rotr32(v, 19) ^ (v >>> 10)) >>> 0;
const shaBigSigma0 = (v) => (rotr32(v, 2) ^ rotr32(v, 13) ^ rotr32(v, 22)) >>> 0;
const shaBigSigma1 = (v) => (rotr32(v, 6) ^ rotr32(v, 11) ^ rotr32(v, 25)) >>> 0;

function expandSha256Schedule(words, firstWord = 16) {
  for (let i = firstWord; i < 64; i++) {
    words[i] = (shaSigma1(words[i - 2]) + words[i - 7] + shaSigma0(words[i - 15]) + words[i - 16]) >>> 0;
  }
}

function runSha256Rounds(state, words, firstRound = 0) {
  let [a, b, c, d, e, f, g, h] = state;
  const constants = firstRound === 14 ? SHA256_BLOCK_CONSTANTS : SHA256_ROUND_CONSTANTS;
  for (let i = firstRound; i < 64; i++) {
    const t1 = (h + shaBigSigma1(e) + ((e & f) ^ ((~e) & g)) + constants[i] + words[i]) >>> 0;
    const t2 = (shaBigSigma0(a) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
    h = g;
    g = f;
    f = e;
    e = (d + t1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) >>> 0;
  }
  return [a, b, c, d, e, f, g, h];
}

function sha256TokenInit(data7) {
  const words = new Uint32Array(64);
  words[14] = ((data7[0] << 16) | (data7[1] << 8) | data7[2]) >>> 0;
  words[15] = ((data7[3] << 24) | (data7[4] << 16) | (data7[5] << 8) | data7[6]) >>> 0;
  for (let i = 16; i < 30; i++) {
    let val = SHA256_SCHEDULE[i - 16];
    if (i - 2 >= 14) {
      val = (val + (i === 16 ? (shaSigma1(words[i - 2]) ^ SHA256_SIGMA1_ADJUSTMENT) >>> 0 : shaSigma1(words[i - 2]))) >>> 0;
    }
    if (i - 7 >= 14) {
      val = (val + words[i - 7]) >>> 0;
    }
    if (i - 15 >= 14) {
      val = (val + (i === 29 ? (shaSigma0(words[i - 15]) ^ SHA256_SIGMA0_ADJUSTMENT) >>> 0 : shaSigma0(words[i - 15]))) >>> 0;
    }
    words[i] = val >>> 0;
  }
  words[30] = (
    shaSigma1(words[28]) +
    words[23] +
    shaSigma0(words[15]) +
    words[14] +
    SHA256_ADJUSTMENT -
    SHA256_ROUND_CONSTANTS[14]
  ) >>> 0;
  expandSha256Schedule(words, 31);
  const working = runSha256Rounds(SHA256_STATE, words, 14);
  return SHA256_INITIAL.map((x, idx) => (x + working[idx]) >>> 0);
}

function sha256TokenDigest(data) {
  const length = 57 + data.length;
  const tail = data.subarray(7);
  const padZeros = (55 - (length % 64) + 64) % 64;
  const padded = new Uint8Array(tail.length + 1 + padZeros + 8);
  padded.set(tail, 0);
  padded[tail.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setBigUint64(padded.length - 8, BigInt(length) * 8n, false);

  let state = sha256TokenInit(data.subarray(0, 7));
  const words = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      words[i] = dv.getUint32(offset + i * 4, false);
    }
    expandSha256Schedule(words, 16);
    const working = runSha256Rounds(state, words, 0);
    state = state.map((x, idx) => (x + working[idx]) >>> 0);
  }
  const out = new Uint8Array(32);
  const outDv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outDv.setUint32(i * 4, state[i], false);
  return out;
}

function wordsLe4Even(data) {
  const padLen = (4 - (data.length % 4)) % 4;
  const padded = new Uint8Array(data.length + padLen);
  padded.set(data, 0);
  const dv = new DataView(padded.buffer);
  const words = [];
  for (let i = 0; i < padded.length; i += 4) {
    words.push(dv.getUint32(i, true));
  }
  if (words.length % 2 === 1) words.push(0);
  return words;
}

function cs64TokenDigest(data, digest) {
  const dv = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const keyA = (dv.getUint32(0, true) | 1) >>> 0;
  const keyB = (dv.getUint32(4, true) | 1) >>> 0;
  const factors = [Math.imul(keyA, CS64_FACTOR) >>> 0, Math.imul(keyB, CS64_FACTOR) >>> 0];
  const terms = CS64_COEFFICIENTS.map(([coeff], idx) => Math.imul(coeff, factors[idx % 2]) >>> 0);
  const offsets = CS64_COEFFICIENTS.map(([, offset]) => offset >>> 0);

  const prefixed = new Uint8Array(1 + data.length);
  prefixed.set(data, 1);
  const extraWords = wordsLe4Even(prefixed);
  for (let idx = 0; idx < extraWords.length; idx++) {
    const w = extraWords[idx];
    let term = Math.imul(w, idx % 2 === 0 ? keyA : keyB) >>> 0;
    let offset = Math.imul(rol16(w), idx % 2 === 0 ? 0xEF0569FB : 0xC31713DB) >>> 0;
    if (idx === 0) {
      term = (term + (Math.imul(CS64_ADJUSTMENT0, factors[0]) >>> 0)) >>> 0;
      offset = (offset + CS64_ADJUSTMENT1) >>> 0;
    }
    terms.push(term);
    offsets.push(offset);
  }

  let swapAcc = 0;
  let swapLast = 0;
  let state = 0;
  let acc = 0;
  for (let i = 0; i < terms.length; i += 2) {
    const x = terms[i];
    const y = terms[i + 1];
    let t = rol16((offsets[i] + x) >>> 0);
    let q = Math.imul(t, 0x76F50F34) >>> 0;
    swapAcc = (swapAcc + ((Math.imul(rol16(q), 0xC3EFEA97) + q) >>> 0)) >>> 0;
    t = rol16((offsets[i + 1] + y) >>> 0);
    q = Math.imul(t, 0x1881CE3C) >>> 0;
    swapLast = (Math.imul(rol16(q), 0x35BD1EC9) + q) >>> 0;
    swapAcc = (swapAcc + swapLast) >>> 0;

    state = (Math.imul(state, keyA) + x) >>> 0;
    state = Math.imul(rol16(state), 0xCF98B111) >>> 0;
    state = Math.imul(rol16(state), 0x87085B9F) >>> 0;
    state = Math.imul(rol16(state), 0x12CEB96D) >>> 0;
    state = Math.imul(rol16(state), 0x257E1D83) >>> 0;
    acc = (acc + state) >>> 0;
    t = (Math.imul(state, keyB) + y) >>> 0;
    t = Math.imul(rol16(t), 0xA27416F5) >>> 0;
    t = Math.imul(rol16(t), 0xD38396FF) >>> 0;
    state = Math.imul(rol16(Math.imul(rol16(t), 0x7C932B89) >>> 0), 0xBFA49F69) >>> 0;
    acc = (acc + state) >>> 0;
  }
  return [(swapLast ^ state) >>> 0, (swapAcc ^ acc) >>> 0];
}

function bytesToUpperHex(arr) {
  let out = '';
  for (let i = 0; i < arr.length; i++) {
    out += arr[i].toString(16).padStart(2, '0');
  }
  return out.toUpperCase();
}

/**
 * Computes Microsoft Sec-MS-GEC v2 token (`<16-hex CS64>-<64-hex SHA256>`)
 * based on 5-minute Windows epoch ticks.
 */
export async function makeSecMsGec(unixTimestampSeconds = Date.now() / 1000) {
  const winEpoch = 11644473600;
  const secondsToNs = 1e9;
  let ticks = unixTimestampSeconds + winEpoch;
  ticks -= ticks % 300; // 5-minute window synchronization
  ticks *= secondsToNs / 100;
  const payload = new TextEncoder().encode(`${ticks.toFixed(0)}${TRUSTED_CLIENT_TOKEN}`);
  const digest = sha256TokenDigest(payload);
  const [lo, hi] = cs64TokenDigest(payload, digest);
  const csBytes = new Uint8Array(8);
  const dv = new DataView(csBytes.buffer);
  dv.setUint32(0, lo, true);
  dv.setUint32(4, hi, true);
  return `${bytesToUpperHex(csBytes)}-${bytesToUpperHex(digest)}`;
}

export function makeMuid() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToUpperHex(bytes);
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
      },
    });

    if (resp.webSocket) {
      resp.webSocket.accept();
      return resp.webSocket;
    }
    if (isCloudflareWorker) {
      await resp.body?.cancel().catch(() => {});
      throw new Error(`Edge TTS WebSocket handshake failed (${resp.status})`);
    }
  } catch (err) {
    if (signal.aborted) throw signal.reason;
    if (isCloudflareWorker) throw err;
    // If Worker fetch failed outside Workers, try direct WebSocket constructor fallback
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

  const url = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}&ConnectionId=${connectionId}`;

  const headers = {
    'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_MAJOR_VERSION}.0.0.0 Safari/537.36 Edg/${CHROMIUM_MAJOR_VERSION}.0.0.0`,
    'Origin': 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
    'Cookie': `muid=${makeMuid()};`,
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
