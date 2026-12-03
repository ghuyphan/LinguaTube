-- Global per-video view count tracking with per-viewer UTC-day deduplication.
-- Updating view_count does not touch updated_at, preserving discovery recency
-- ordering (idx_video_languages_coalesce_order) and avoiding trg_vl_catalog_update.

ALTER TABLE video_languages ADD COLUMN view_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS video_view_dedupe (
  video_id TEXT NOT NULL,
  viewer_key TEXT NOT NULL,
  view_day INTEGER NOT NULL,
  PRIMARY KEY (video_id, viewer_key, view_day)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS idx_video_view_dedupe_day
  ON video_view_dedupe (view_day);
