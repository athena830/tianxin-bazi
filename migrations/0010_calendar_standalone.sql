-- Standalone Action Calendar birth profiles (shared with 終身命盤 via chart_id)
-- + authoritative birth correction audit log (100% idempotent / re-runnable, no ALTER TABLE needed)

CREATE TABLE IF NOT EXISTS calendar_profiles (
  chart_id TEXT PRIMARY KEY,
  line_user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  gender TEXT NOT NULL,
  calendar_type TEXT NOT NULL DEFAULT 'solar',
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  day INTEGER NOT NULL,
  hour INTEGER,
  minute INTEGER NOT NULL DEFAULT 0,
  birth_city TEXT NOT NULL DEFAULT '台北市',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_calendar_profiles_user
  ON calendar_profiles(line_user_id, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_calendar_profiles_user_birth_gender
  ON calendar_profiles(line_user_id, calendar_type, year, month, day, gender);

-- Single source of truth for 1-time birth correction count & admin audit trail
CREATE TABLE IF NOT EXISTS calendar_birth_edit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  line_user_id TEXT NOT NULL,
  chart_id TEXT NOT NULL,
  before_json TEXT NOT NULL,
  after_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cal_birth_edit_logs_user_chart
  ON calendar_birth_edit_logs(line_user_id, chart_id, created_at DESC);
