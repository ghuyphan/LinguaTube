-- Dedicated D1 database schema for durable dictionary & kanji storage (DICT_DB)

CREATE TABLE IF NOT EXISTS dict_entries (
  from_lang TEXT NOT NULL,
  to_lang TEXT NOT NULL,
  word_key TEXT NOT NULL,
  entries_json TEXT NOT NULL,
  source TEXT NOT NULL,
  quality_rank INTEGER NOT NULL,           -- open_seed: 100, native: 50, translated: 20
  schema_version INTEGER NOT NULL DEFAULT 1,
  hit_count INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,             -- unix ms
  PRIMARY KEY (from_lang, to_lang, word_key)
);

CREATE INDEX IF NOT EXISTS idx_dict_lang_hits
  ON dict_entries(from_lang, to_lang, hit_count DESC);

CREATE TABLE IF NOT EXISTS kanji_entries (
  literal TEXT PRIMARY KEY,                -- single Han character (e.g. '食')
  data_json TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  hit_count INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL              -- unix ms
);

CREATE INDEX IF NOT EXISTS idx_kanji_hits
  ON kanji_entries(hit_count DESC);
