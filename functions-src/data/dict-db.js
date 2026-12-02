/**
 * Stateless D1 persistence helpers for durable dictionary & kanji storage (DICT_DB).
 * All reads/writes fail open so D1 hiccups never break live lookups.
 */

export const DICT_SCHEMA_VERSION = 1;
export const KANJI_SCHEMA_VERSION = 1;

const DAY_MS = 86_400_000;
const OPEN_FRESH_TTL_MS = 365 * DAY_MS;
const PROPRIETARY_FRESH_TTL_MS = 30 * DAY_MS;
const MAX_DICT_JSON_BYTES = 64 * 1024;
const MAX_KANJI_JSON_BYTES = 16 * 1024;
const MAX_KANJI_BATCH = 24;

const OPEN_DICT_SOURCES = new Set([
    'jisho', 'jotoba', 'mdbg', 'freedict', 'datamuse',
    'wiktionary_rest', 'vi_wiktionary', 'krdict', 'open_seed'
]);
const HAN_CHAR_RE = /\p{Script=Han}/gu;
const SINGLE_HAN_RE = /^\p{Script=Han}$/u;
const textEncoder = new TextEncoder();

function withinByteLimit(str, maxBytes) {
    if (str.length > maxBytes) return false;
    return str.length * 3 <= maxBytes || textEncoder.encode(str).byteLength <= maxBytes;
}

export function normalizeDictWordKey(word) {
    if (typeof word !== 'string') return '';
    return word.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

export function freshTtlMsForSource(source) {
    const base = typeof source === 'string' ? source.split('+')[0] : '';
    return OPEN_DICT_SOURCES.has(base) ? OPEN_FRESH_TTL_MS : PROPRIETARY_FRESH_TTL_MS;
}

export function qualityRankForLookup(source, entries) {
    const base = typeof source === 'string' ? source.split('+')[0] : '';
    if (base === 'open_seed') return 100;
    return Array.isArray(entries) && entries.every(entry => entry?.definitionKind !== 'translated') ? 50 : 20;
}

function serializePersistableDictEntries(entries) {
    if (!Array.isArray(entries) || entries.length === 0) return null;
    for (const entry of entries) {
        if (!entry || typeof entry !== 'object') return null;
        if (entry.definitionKind === 'fallback') return null;
        if (!Array.isArray(entry.definitions) || entry.definitions.length === 0) return null;
        if (!entry.definitions.every(def => typeof def === 'string' && def.trim().length > 0)) return null;
    }
    try {
        const json = JSON.stringify(entries);
        return withinByteLimit(json, MAX_DICT_JSON_BYTES) ? json : null;
    } catch {
        return null;
    }
}

export function isPersistableDictLookup(lookup) {
    if (!lookup || lookup.outcome !== 'found') return false;
    if (typeof lookup.source !== 'string' || !lookup.source || lookup.source === 'none') return false;
    return serializePersistableDictEntries(lookup.entries) !== null;
}

export async function getDictEntry(db, { from, to, word, now = Date.now() }) {
    const wordKey = normalizeDictWordKey(word);
    if (!db || !from || !to || !wordKey) return null;
    try {
        const row = await db.prepare(
            `SELECT entries_json, source, schema_version, updated_at
             FROM dict_entries
             WHERE from_lang = ? AND to_lang = ? AND word_key = ?`
        ).bind(from, to, wordKey).first();
        if (!row || typeof row.entries_json !== 'string' || row.schema_version < DICT_SCHEMA_VERSION) return null;
        const entries = JSON.parse(row.entries_json);
        if (!Array.isArray(entries) || entries.length === 0) return null;
        const updatedAt = Number(row.updated_at) || 0;
        const source = String(row.source || 'd1');
        return {
            entries,
            source,
            timestamp: updatedAt || now,
            isStale: !updatedAt || (now - updatedAt) >= freshTtlMsForSource(source)
        };
    } catch {
        return null;
    }
}

export async function upsertDictEntry(db, { from, to, word, entries, source, now = Date.now() }) {
    const wordKey = normalizeDictWordKey(word);
    if (!db || !from || !to || !wordKey || typeof source !== 'string' || !source || source === 'none') return false;
    const entriesJson = serializePersistableDictEntries(entries);
    if (!entriesJson) return false;
    const qualityRank = qualityRankForLookup(source, entries);
    try {
        await db.prepare(
            `INSERT INTO dict_entries
                (from_lang, to_lang, word_key, entries_json, source, quality_rank, schema_version, hit_count, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
             ON CONFLICT(from_lang, to_lang, word_key) DO UPDATE SET
                entries_json = excluded.entries_json,
                source = excluded.source,
                quality_rank = excluded.quality_rank,
                schema_version = excluded.schema_version,
                updated_at = excluded.updated_at
             WHERE excluded.schema_version > dict_entries.schema_version
                OR (excluded.schema_version = dict_entries.schema_version AND excluded.quality_rank > dict_entries.quality_rank)
                OR (excluded.schema_version = dict_entries.schema_version AND excluded.quality_rank = dict_entries.quality_rank AND excluded.updated_at >= dict_entries.updated_at)`
        ).bind(from, to, wordKey, entriesJson, source, qualityRank, DICT_SCHEMA_VERSION, now).run();
        return true;
    } catch {
        return false;
    }
}

export async function recordDictHit(db, { from, to, word }) {
    const wordKey = normalizeDictWordKey(word);
    if (!db || !from || !to || !wordKey) return;
    try {
        await db.prepare(
            `UPDATE dict_entries SET hit_count = hit_count + 1
             WHERE from_lang = ? AND to_lang = ? AND word_key = ?`
        ).bind(from, to, wordKey).run();
    } catch { /* Best-effort telemetry. */ }
}

export function extractUniqueKanji(text) {
    if (typeof text !== 'string' || !text) return [];
    const seen = new Set();
    for (const match of text.matchAll(HAN_CHAR_RE)) {
        seen.add(match[0]);
        if (seen.size >= MAX_KANJI_BATCH) break;
    }
    return [...seen];
}

export async function getKanjiEntries(db, literals) {
    const map = new Map();
    if (!db || !Array.isArray(literals) || literals.length === 0) return map;
    const keys = literals.slice(0, MAX_KANJI_BATCH);
    try {
        const placeholders = keys.map(() => '?').join(', ');
        const { results } = await db.prepare(
            `SELECT literal, data_json, schema_version
             FROM kanji_entries
             WHERE literal IN (${placeholders})`
        ).bind(...keys).all();
        if (!Array.isArray(results)) return map;
        for (const row of results) {
            if (!row || typeof row.data_json !== 'string' || row.schema_version < KANJI_SCHEMA_VERSION) continue;
            try {
                const parsed = JSON.parse(row.data_json);
                if (parsed && parsed.literal === row.literal) map.set(row.literal, parsed);
            } catch { /* Ignore corrupted row; caller will refetch. */ }
        }
    } catch { /* Fail open to live upstream. */ }
    return map;
}

export async function upsertKanjiEntries(db, items, { now = Date.now() } = {}) {
    if (!db || !Array.isArray(items) || items.length === 0) return false;
    const valid = [];
    const seen = new Set();
    for (const item of items) {
        const literal = typeof item?.literal === 'string' ? item.literal : '';
        if (!SINGLE_HAN_RE.test(literal) || seen.has(literal)) continue;
        let dataJson;
        try {
            dataJson = JSON.stringify(item);
        } catch {
            continue;
        }
        if (!withinByteLimit(dataJson, MAX_KANJI_JSON_BYTES)) continue;
        seen.add(literal);
        valid.push([literal, dataJson]);
        if (valid.length >= MAX_KANJI_BATCH) break;
    }
    if (valid.length === 0) return false;
    try {
        const stmtTemplate = db.prepare(
            `INSERT INTO kanji_entries (literal, data_json, schema_version, hit_count, updated_at)
             VALUES (?, ?, ?, 1, ?)
             ON CONFLICT(literal) DO UPDATE SET
                data_json = excluded.data_json,
                schema_version = excluded.schema_version,
                updated_at = excluded.updated_at
             WHERE excluded.schema_version > kanji_entries.schema_version
                OR (excluded.schema_version = kanji_entries.schema_version AND excluded.updated_at >= kanji_entries.updated_at)`
        );
        const stmts = valid.map(([literal, dataJson]) => stmtTemplate.bind(literal, dataJson, KANJI_SCHEMA_VERSION, now));
        if (typeof db.batch === 'function') {
            await db.batch(stmts);
        } else {
            await Promise.all(stmts.map(stmt => stmt.run()));
        }
        return true;
    } catch {
        return false;
    }
}

export async function recordKanjiHits(db, literals) {
    if (!db || !Array.isArray(literals) || literals.length === 0) return;
    const keys = literals.slice(0, MAX_KANJI_BATCH);
    try {
        const placeholders = keys.map(() => '?').join(', ');
        await db.prepare(
            `UPDATE kanji_entries SET hit_count = hit_count + 1
             WHERE literal IN (${placeholders})`
        ).bind(...keys).run();
    } catch { /* Best-effort telemetry. */ }
}
