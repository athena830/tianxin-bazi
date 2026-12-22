-- 0012: Single-use per-chart unlock codes for 感情正緣 (same pattern as calendar_unlock_codes)
CREATE TABLE IF NOT EXISTS love_unlock_codes (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL DEFAULT '',
  used_by_user_id TEXT NOT NULL DEFAULT '',
  used_chart_id TEXT NOT NULL DEFAULT '',
  used_chart_label TEXT NOT NULL DEFAULT '',
  used_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_love_codes_created ON love_unlock_codes(created_at DESC);
