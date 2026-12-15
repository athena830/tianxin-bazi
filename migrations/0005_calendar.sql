-- 2027 Action Calendar per-user free-trial anchor & unlock status + one-time unlock codes

CREATE TABLE IF NOT EXISTS calendar_access (
  line_user_id TEXT NOT NULL,
  target_year INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  unlocked INTEGER NOT NULL DEFAULT 0,
  unlocked_until TEXT NOT NULL DEFAULT '',
  unlock_source TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (line_user_id, target_year)
);

CREATE TABLE IF NOT EXISTS calendar_unlock_codes (
  code TEXT PRIMARY KEY,
  target_year INTEGER NOT NULL DEFAULT 2027,
  label TEXT NOT NULL DEFAULT '',
  used_by_user_id TEXT NOT NULL DEFAULT '',
  used_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_calendar_codes_year ON calendar_unlock_codes(target_year, created_at DESC);
