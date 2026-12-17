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
  en: 'Microsoft Server Speech Text to Speech Voice (en-US, AvaMultilingualNeural)',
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
    { id: 'en-US-AvaMultilingualNeural', label: 'Ava', gender: 'female', role: 'narrator' },
    { id: 'en-US-AndrewMultilingualNeural', label: 'Andrew', gender: 'male', role: 'dialogue' },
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

// Microsoft Edge Read Aloud Sec-MS-GEC v2 DRM (SHA-256 + CS64)
const SHA_H = [0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19];
const SHA_S = [0xFD9FBEA2, 0x91243CE7, 0xBE499094, 0xCD2E1E0A, 0x6C006F49, 0x04BD35AB, 0xFEB0A7E4, 0x03EFFBD2];
const SHA_W = [0xEB24BF9E, 0x1558691F, 0xA0C09EE2, 0x0CFA32BA, 0xA622EE8C, 0xD1DD9491, 0xC0DD25A0, 0xF9E70AB6, 0xF0C31573, 0x7058CE4E, 0x7188E606, 0x00E5AB33, 0xD258B060, 0x72766564];
const SHA_K = [
  0x428A2F98, 0x71374491, 0xB5C0FBCF, 0xE9B5DBA5, 0x3956C25B, 0x59F111F1, 0x923F82A4, 0xAB1C5ED5,
  0xD807AA98, 0x12835B01, 0x243185BE, 0x550C7DC3, 0x72BE5D74, 0x80DEB1FE, 0x9BDC06A7, 0xC19BF174,
  0xE49B69C1, 0xEFBE4786, 0x0FC19DC6, 0x240CA1CC, 0x2DE92C6F, 0x4A7484AA, 0x5CB0A9DC, 0x76F988DA,
  0x983E5152, 0xA831C66D, 0xB00327C8, 0xBF597FC7, 0xC6E00BF3, 0xD5A79147, 0x06CA6351, 0x14292967,
  0x27B70A85, 0x2E1B2138, 0x4D2C6DFC, 0x53380D13, 0x650A7354, 0x766A0ABB, 0x81C2C92E, 0x92722C85,
  0xA2BFE8A1, 0xA81A664B, 0xC24B8B70, 0xC76C51A3, 0xD192E819, 0xD6990624, 0xF40E3585, 0x106AA070,
  0x19A4C116, 0x1E376C08, 0x2748774C, 0x34B0BCB5, 0x391C0CB3, 0x4ED8AA4A, 0x5B9CCA4F, 0x682E6FF3,
  0x748F82EE, 0x78A5636F, 0x84C87814, 0x8CC70208, 0x90BEFFFA, 0xA4506CEB, 0xBEF9A3F7, 0xC67178F2,
];
const SHA_K_ADJ = [...SHA_K.slice(0, 14), 0xC9DC06A7, ...SHA_K.slice(15)];
const CS64_COEFFS = [
  [0xE82E91B1, 0xB32700D0], [0x44DE24C6, 0x88DFF51D], [0x3BEB65BC, 0x29514038], [0xC89C5933, 0xB328CBDF],
  [0x8D1EC211, 0xD405B4D5], [0x314EF5D5, 0x26E55F3C], [0xE92491B1, 0x607801C6], [0xF0A5B9D5, 0x82B2C1FB],
  [0x06064CF3, 0xFA51A3DA], [0xDA79FA60, 0x207CC464], [0xBED20560, 0x3C3C74F3], [0x89F9C9F8, 0xD2D14B61],
  [0x35FA38C6, 0xBB04A2C1], [0xCB49E3C6, 0xC5626167],
];

const rotr32 = (v, n) => ((v >>> n) | (v << (32 - n))) >>> 0;
const rol16 = (v) => ((v << 16) | (v >>> 16)) >>> 0;
const s0 = (v) => (rotr32(v, 7) ^ rotr32(v, 18) ^ (v >>> 3)) >>> 0;
const s1 = (v) => (rotr32(v, 17) ^ rotr32(v, 19) ^ (v >>> 10)) >>> 0;
const S0 = (v) => (rotr32(v, 2) ^ rotr32(v, 13) ^ rotr32(v, 22)) >>> 0;
const S1 = (v) => (rotr32(v, 6) ^ rotr32(v, 11) ^ rotr32(v, 25)) >>> 0;
const toHex = (arr) => Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();

function expandSha(w, from = 16) {
  for (let i = from; i < 64; i++) w[i] = (s1(w[i - 2]) + w[i - 7] + s0(w[i - 15]) + w[i - 16]) >>> 0;
}

function shaRounds(st, w, from = 0) {
  let [a, b, c, d, e, f, g, h] = st;
  const K = from === 14 ? SHA_K_ADJ : SHA_K;
  for (let i = from; i < 64; i++) {
    const t1 = (h + S1(e) + ((e & f) ^ ((~e) & g)) + K[i] + w[i]) >>> 0;
    const t2 = (S0(a) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
    [a, b, c, d, e, f, g, h] = [(t1 + t2) >>> 0, a, b, c, (d + t1) >>> 0, e, f, g];
  }
  return [a, b, c, d, e, f, g, h];
}

function sha256TokenDigest(data) {
  const w0 = new Uint32Array(64);
  w0[14] = ((data[0] << 16) | (data[1] << 8) | data[2]) >>> 0;
  w0[15] = ((data[3] << 24) | (data[4] << 16) | (data[5] << 8) | data[6]) >>> 0;
  for (let i = 16; i < 30; i++) {
    let v = SHA_W[i - 16];
    if (i - 2 >= 14) v = (v + (i === 16 ? (s1(w0[14]) ^ 0x000B92C0) >>> 0 : s1(w0[i - 2]))) >>> 0;
    if (i - 7 >= 14) v = (v + w0[i - 7]) >>> 0;
    if (i - 15 >= 14) v = (v + (i === 29 ? (s0(w0[14]) ^ 0x059C0B80) >>> 0 : s0(w0[i - 15]))) >>> 0;
    w0[i] = v >>> 0;
  }
  w0[30] = (s1(w0[28]) + w0[23] + s0(w0[15]) + w0[14] + 0xC9DC06A7 - SHA_K[14]) >>> 0;
  expandSha(w0, 31);
  let st = shaRounds(SHA_S, w0, 14).map((x, i) => (SHA_H[i] + x) >>> 0);

  const len = 57 + data.length;
  const tail = data.subarray(7);
  const pad = new Uint8Array(tail.length + 1 + ((55 - (len % 64) + 64) % 64) + 8);
  pad.set(tail, 0);
  pad[tail.length] = 0x80;
  const dv = new DataView(pad.buffer);
  dv.setBigUint64(pad.length - 8, BigInt(len) * 8n, false);

  const w = new Uint32Array(64);
  for (let off = 0; off < pad.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    expandSha(w, 16);
    st = shaRounds(st, w).map((x, i) => (st[i] + x) >>> 0);
  }
  const out = new Uint8Array(32);
  const outDv = new DataView(out.buffer);
  st.forEach((v, i) => outDv.setUint32(i * 4, v, false));
  return out;
}

function cs64TokenDigest(data, digest) {
  const dv = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const keyA = (dv.getUint32(0, true) | 1) >>> 0;
  const keyB = (dv.getUint32(4, true) | 1) >>> 0;
  const f = [Math.imul(keyA, 0x82893933) >>> 0, Math.imul(keyB, 0x82893933) >>> 0];
  const terms = CS64_COEFFS.map(([c], i) => Math.imul(c, f[i % 2]) >>> 0);
  const offsets = CS64_COEFFS.map(([, o]) => o >>> 0);

  const raw = new Uint8Array(1 + data.length + ((4 - ((1 + data.length) % 4)) % 4));
  raw.set(data, 1);
  const rdv = new DataView(raw.buffer);
  const count = raw.length / 4 + ((raw.length / 4) % 2);
  for (let i = 0; i < count; i++) {
    const w = i * 4 < raw.length ? rdv.getUint32(i * 4, true) : 0;
    let term = Math.imul(w, i % 2 === 0 ? keyA : keyB) >>> 0;
    let off = Math.imul(rol16(w), i % 2 === 0 ? 0xEF0569FB : 0xC31713DB) >>> 0;
    if (i === 0) {
      term = (term + (Math.imul(0xF2F90B1A, f[0]) >>> 0)) >>> 0;
      off = (off + 0x0B1A0000) >>> 0;
    }
    terms.push(term);
    offsets.push(off);
  }

  let swapAcc = 0, swapLast = 0, state = 0, acc = 0;
  for (let i = 0; i < terms.length; i += 2) {
    const x = terms[i], y = terms[i + 1];
    let q = Math.imul(rol16((offsets[i] + x) >>> 0), 0x76F50F34) >>> 0;
    swapAcc = (swapAcc + ((Math.imul(rol16(q), 0xC3EFEA97) + q) >>> 0)) >>> 0;
    q = Math.imul(rol16((offsets[i + 1] + y) >>> 0), 0x1881CE3C) >>> 0;
    swapLast = (Math.imul(rol16(q), 0x35BD1EC9) + q) >>> 0;
    swapAcc = (swapAcc + swapLast) >>> 0;

    state = (Math.imul(state, keyA) + x) >>> 0;
    for (const c of [0xCF98B111, 0x87085B9F, 0x12CEB96D, 0x257E1D83]) state = Math.imul(rol16(state), c) >>> 0;
    acc = (acc + state) >>> 0;
    let t = (Math.imul(state, keyB) + y) >>> 0;
    for (const c of [0xA27416F5, 0xD38396FF, 0x7C932B89, 0xBFA49F69]) t = Math.imul(rol16(t), c) >>> 0;
    state = t;
    acc = (acc + state) >>> 0;
  }
  return [(swapLast ^ state) >>> 0, (swapAcc ^ acc) >>> 0];
}

/** Computes Microsoft Sec-MS-GEC v2 token (`<16-hex CS64>-<64-hex SHA256>`). */
export async function makeSecMsGec(unixTimestampSeconds = Date.now() / 1000) {
  let ticks = unixTimestampSeconds + 11644473600;
  ticks -= ticks % 300;
  const payload = new TextEncoder().encode(`${(ticks * 1e7).toFixed(0)}${TRUSTED_CLIENT_TOKEN}`);
  const digest = sha256TokenDigest(payload);
  const csBytes = new Uint8Array(8);
  const [lo, hi] = cs64TokenDigest(payload, digest);
  new DataView(csBytes.buffer).setUint32(0, lo, true);
  new DataView(csBytes.buffer).setUint32(4, hi, true);
  return `${toHex(csBytes)}-${toHex(digest)}`;
}

export function makeMuid() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export function makeConnectionId() {
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID().replace(/-/g, '')
    : makeMuid().toLowerCase();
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
