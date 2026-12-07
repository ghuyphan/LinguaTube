import { readBoundedBody, requestSignal } from '../utils/response-body.js';

const MOZHI_INSTANCES = [
    'https://mozhi.adminforge.de',
    'https://mozhi.ducks.party',
    'https://mozhi.aryak.me',
    'https://translate.projectsegfau.lt',
    'https://mozhi.pussthecat.org',
    'https://mozhi.catsarch.com'
];
const providerCooldown = new Map();
let mozhiCursor = 0;
let edgeTokenCache = { token: null, expiresAt: 0 };

const isCoolingDown = key => (providerCooldown.get(key) || 0) > Date.now();
const markCooldown = (key, ms = 60000) => providerCooldown.set(key, Date.now() + ms);

export function resetTranslationProviderState() {
    providerCooldown.clear();
    edgeTokenCache = { token: null, expiresAt: 0 };
}

function mapEdgeLanguage(lang) {
    if (!lang || lang === 'auto') return '';
    const lower = String(lang).toLowerCase();
    if (lower === 'zh' || lower === 'zh-cn' || lower === 'zh-hans') return 'zh-Hans';
    if (lower === 'zh-tw' || lower === 'zh-hk' || lower === 'zh-hant') return 'zh-Hant';
    return lower;
}

async function getEdgeTranslateToken(options) {
    if (isCoolingDown('ms:edge')) return null;
    if (edgeTokenCache.token && Date.now() < edgeTokenCache.expiresAt) {
        return edgeTokenCache.token;
    }
    if (Date.now() >= options.deadline || options.signal?.aborted) return null;
    if (options.budget) {
        if (options.budget.fetches <= 0) return null;
        options.budget.fetches--;
    }
    try {
        const signal = requestSignal(options.deadline, 2500, options.signal);
        const response = await fetch('https://edge.microsoft.com/translate/auth', {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal,
            redirect: 'manual'
        });
        if (!response.ok) {
            void response.body?.cancel().catch(() => {});
            if (response.status === 403 || response.status === 404 || response.status === 429 || response.status >= 500) {
                markCooldown('ms:edge');
            }
            return null;
        }
        const token = new TextDecoder().decode(await readBoundedBody(response, signal, 8192)).trim();
        if (!token || token.split('.').length !== 3) {
            markCooldown('ms:edge');
            return null;
        }
        edgeTokenCache = { token, expiresAt: Date.now() + 5 * 60 * 1000 };
        providerCooldown.delete('ms:edge');
        return (Date.now() >= options.deadline || options.signal?.aborted) ? null : token;
    } catch {
        markCooldown('ms:edge', 30000);
        return null;
    }
}

/** Batch translate using Microsoft Edge's free Cognitive Translator endpoint (no API key required). */
export async function translateBatchWithEdge(texts, source, target, { deadline = Date.now() + 20000, signal, budget } = {}) {
    if (!Array.isArray(texts) || !texts.length || isCoolingDown('ms:edge')) return null;
    const to = mapEdgeLanguage(target);
    if (!to) return null;
    const from = mapEdgeLanguage(source);
    const options = { deadline, signal, budget };

    for (let attempt = 0; attempt < 2; attempt++) {
        const token = await getEdgeTranslateToken(options);
        if (!token) return null;
        try {
            const params = new URLSearchParams({ 'api-version': '3.0', to });
            if (from) params.set('from', from);
            const data = await fetchTranslationJson(
                `https://api-edge.cognitive.microsofttranslator.com/translate?${params}`,
                {
                    method: 'POST',
                    headers: {
                        'User-Agent': 'Mozilla/5.0',
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(texts.map(text => ({ Text: text })))
                },
                options,
                4000
            );
            if (!Array.isArray(data) || data.length !== texts.length) return null;
            providerCooldown.delete('ms:edge');
            return data.map(item => {
                const value = item?.translations?.[0]?.text;
                return typeof value === 'string' && value.trim() ? value.trim() : null;
            });
        } catch (error) {
            if (error.status === 401 && attempt === 0) {
                if (edgeTokenCache.token === token) {
                    edgeTokenCache = { token: null, expiresAt: 0 };
                }
                continue;
            }
            if (error.status === 401 || error.status === 403 || error.status === 404 || error.status === 429 || error.status >= 500) {
                markCooldown('ms:edge');
            }
            return null;
        }
    }
    return null;
}

async function fetchTranslationJson(url, init, options, timeout = 3500) {
    if (Date.now() >= options.deadline || options.signal?.aborted) throw new Error('Translation budget exhausted');
    if (options.budget) {
        if (options.budget.fetches <= 0) throw new Error('Translation subrequest budget exhausted');
        options.budget.fetches--;
    }
    const signal = requestSignal(options.deadline, timeout, options.signal);
    const response = await fetch(url, { ...init, signal, redirect: 'manual' });
    if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        const error = new Error(`Translation HTTP ${response.status}`); error.status = response.status; throw error;
    }
    return JSON.parse(new TextDecoder().decode(await readBoundedBody(response, signal, 1024 * 1024)));
}

/** One provider order and time budget for dictionary and subtitle callers. */
export async function translateText(text, source, target, { deadline = Date.now() + 20000, signal, budget } = {}) {
    if (!text?.trim()) return '';
    if (source === target) return text;
    const options = { deadline, signal, budget };
    const headers = { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' };

    const isTaggedBatch = text.startsWith('<t id="');
    const googleClients = (isTaggedBatch && !isCoolingDown('ms:edge'))
        ? ['gtx']
        : ['gtx', 'dict-chrome-ex'];

    for (const client of googleClients) {
        const key = `google:${client}`;
        if (isCoolingDown(key)) continue;
        try {
            const query = new URLSearchParams({ client, sl: source, tl: target, dt: 't', q: text });
            const url = 'https://translate.googleapis.com/translate_a/single';
            let data;
            const post = () => fetchTranslationJson(url, { method: 'POST', headers, body: query }, options, 2200);
            if (query.toString().length > 6000) data = await post();
            else {
                try { data = await fetchTranslationJson(`${url}?${query}`, { headers }, options, 2200); }
                catch (error) { if (error.status !== 414) throw error; data = await post(); }
            }
            const value = Array.isArray(data?.[0]) ? data[0].map(item => item?.[0] || '').join('') : '';
            if (value) { providerCooldown.delete(key); return value; }
        } catch (error) {
            if (error.status === 302 || error.status === 403 || error.status === 429) markCooldown(key);
        }
    }
    if (!isTaggedBatch) {
        if (!isCoolingDown('ms:edge')) {
            const edgeBatch = await translateBatchWithEdge([text], source, target, options);
            if (edgeBatch?.[0]) return edgeBatch[0];
        }
        const start = mozhiCursor++ % MOZHI_INSTANCES.length;
        for (let i = 0; i < MOZHI_INSTANCES.length; i++) {
            const instance = MOZHI_INSTANCES[(start + i) % MOZHI_INSTANCES.length];
            if (isCoolingDown(instance)) continue;
            try {
                const query = new URLSearchParams({ engine: 'duckduckgo', from: source, to: target, text });
                const data = await fetchTranslationJson(`${instance}/api/translate?${query}`, { headers }, options, 3500);
                const value = typeof data?.['translated-text'] === 'string' ? data['translated-text'].trim() : '';
                if (value) { providerCooldown.delete(instance); return value; }
            } catch { markCooldown(instance); }
        }
        if (!isCoolingDown('mymemory')) {
            try {
                const pair = source === 'auto' ? target : `${source}|${target}`;
                const data = await fetchTranslationJson(`https://api.mymemory.translated.net/get?${new URLSearchParams({ q: text, langpair: pair, de: 'admin@voca.study' })}`, { headers }, options);
                const value = data?.responseData?.translatedText;
                if (data?.responseStatus === 200 && typeof value === 'string' && value && !value.startsWith('MYMEMORY WARNING:')) {
                    providerCooldown.delete('mymemory');
                    return value;
                }
                if (data?.responseStatus === 429 || value?.startsWith('MYMEMORY WARNING:')) markCooldown('mymemory');
            } catch (error) {
                if (error.status === 429 || error.status >= 500) markCooldown('mymemory');
            }
        }
    }
    return null;
}

export function encodeTaggedTexts(texts) {
    return texts.map((text, idx) => {
        const clean = (text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return `<t id="${idx}">${clean}</t>`;
    }).join('\n');
}

/**
 * Decode tagged translation response with forgiving regex
 */
export function decodeTaggedTranslations(translatedText, expectedCount) {
    const map = new Map();
    if (!translatedText) return map;

    const regex = /<[\s]*t[\s]+id[\s]*=[\s]*["'“”‘’«»]?(\d+)["'“”‘’«»]?[\s]*>((?:(?!(?:<|&lt;)[\s]*t[\s]+id)[\s\S])*?)<\/[\s]*t[\s]*>/gi;
    let match;
    while ((match = regex.exec(translatedText)) !== null) {
        const id = parseInt(match[1], 10);
        if (!isNaN(id) && id >= 0 && id < expectedCount) {
            let content = match[2].trim();
            if (/<[\s]*t[\s]+id/i.test(content) || /&lt;[\s]*t[\s]+id/i.test(content) || /<\/[\s]*t[\s]*>/i.test(content)) continue;
            content = content
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'")
                .replace(/&amp;/g, '&');
            map.set(id, content);
        }
    }
    return map;
}

const HEDGE_DELAY_MS = 700;
const HEDGE_PENDING = Symbol('hedge_pending');

async function translateChunkGoogle(items, source, target, options) {
    const translated = await translateText(
        encodeTaggedTexts(items.map(item => item.text)),
        source,
        target,
        options
    );
    const decoded = decodeTaggedTranslations(translated, items.length);
    const lines = translated?.split(/\n+/).map(line => line.trim()).filter(Boolean) || [];
    return items.map((item, index) => {
        const cleanLine = lines[index];
        const fallback = (decoded.size === 0 && lines.length === items.length && cleanLine && !/<[\s]*\/?t\b/i.test(cleanLine)) ? cleanLine : null;
        return decoded.get(index) || fallback || null;
    });
}

/** Races Google GTX with a 700ms hedged Microsoft Edge batch call. */
async function translateChunkHedged(items, source, target, { deadline, signal, budget }) {
    const ctrl = new AbortController();
    const combined = signal ? AbortSignal.any([signal, ctrl.signal]) : ctrl.signal;
    const ok = arr => Array.isArray(arr) && arr.some(v => typeof v === 'string' && v.trim());

    const google = translateChunkGoogle(items, source, target, { deadline, signal: combined, budget }).catch(() => null);
    let timer;
    try {
        const fast = await Promise.race([
            google,
            new Promise(resolve => { timer = setTimeout(() => resolve(HEDGE_PENDING), HEDGE_DELAY_MS); })
        ]);
        if (fast !== HEDGE_PENDING) return fast;

        const edge = translateBatchWithEdge(items.map(i => i.text), source, target, { deadline, signal: combined, budget }).catch(() => null);
        return await Promise.any([
            google.then(arr => ok(arr) ? arr : Promise.reject()),
            edge.then(arr => ok(arr) ? arr : Promise.reject())
        ]).catch(() => null);
    } finally {
        clearTimeout(timer);
        ctrl.abort();
    }
}

/** Preserve positional results, with two chunk workers and five shared recovery slots. */
export async function translateBatch(texts, source, target, { deadline = Date.now() + 20000, signal, maxSubrequests = 36 } = {}) {
    if (!texts?.length) return [];
    if (source === target) return [...texts];
    const options = { deadline, signal, budget: { fetches: maxSubrequests } };
    const results = texts.map(text => text?.trim() ? null : text);
    const chunks = [];
    let chunk = [], size = 0;
    texts.forEach((text, index) => {
        if (!text?.trim()) return;
        const length = text.trim().length + 20;
        if (size + length > 1500 && chunk.length) { chunks.push(chunk); chunk = []; size = 0; }
        chunk.push({ text: text.trim(), index }); size += length;
    });
    if (chunk.length) chunks.push(chunk);
    let active = 0;
    const waiting = [];
    const recover = async indices => {
        await Promise.all(indices.map(async item => {
            if (active >= 5) await new Promise(resolve => waiting.push(resolve));
            else active++;
            try {
                if (Date.now() < deadline && !signal?.aborted) results[item.index] = await translateText(item.text, source, target, options);
            } finally {
                const next = waiting.shift();
                if (next) next(); else active--;
            }
        }));
    };
    const applyChunk = (items, values) => {
        if (!Array.isArray(values)) return;
        items.forEach((item, index) => {
            const value = values[index];
            if (!results[item.index] && typeof value === 'string' && value.trim()) {
                results[item.index] = value.trim();
            }
        });
    };
    const worker = async () => {
        while (chunks.length && Date.now() < deadline && !signal?.aborted) {
            const items = chunks.shift();
            const googleReady = !isCoolingDown('google:gtx') || !isCoolingDown('google:dict-chrome-ex');
            const edgeReady = !isCoolingDown('ms:edge');
            if (googleReady && edgeReady) {
                applyChunk(items, await translateChunkHedged(items, source, target, options));
            } else if (googleReady) {
                applyChunk(items, await translateChunkGoogle(items, source, target, options));
            }
            let missing = items.filter(item => !results[item.index]);
            if (missing.length && !isCoolingDown('ms:edge') && Date.now() < deadline && !signal?.aborted) {
                applyChunk(missing, await translateBatchWithEdge(missing.map(item => item.text), source, target, options));
                missing = items.filter(item => !results[item.index]);
            }
            if (missing.length && options.budget.fetches > 0) await recover(missing);
        }
    };
    await Promise.all(Array.from({ length: Math.min(2, chunks.length) }, worker));
    return results;
}

export class TranslationProvider {
    async translateEntries(entries, targetLang, { deadline = Date.now() + 4000, signal, sourceLang = 'en' } = {}) {
        const selected = entries;
        const tasks = selected.flatMap((entry, entryIndex) => entry.definitions.map(text => ({ entryIndex, text })));
        const translated = await translateBatch(tasks.map(task => task.text), sourceLang, targetLang, { deadline, signal });
        const result = selected.map(entry => ({ ...entry, definitions: [] }));
        tasks.forEach((task, index) => { if (translated[index]) result[task.entryIndex].definitions.push(translated[index]); });
        // Never drop meanings or entries silently when a definition translation is partial.
        return translated.every(value => typeof value === 'string' && value.trim()) ? result : [];
    }
}
