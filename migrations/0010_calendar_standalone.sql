-- Standalone Action Calendar birth profiles (shared with 終身命盤 via chart_id)
-- + 1-time birth correction tracking & audit log to prevent swapping to a different person.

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
  birth_edit_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_calendar_profiles_user
  ON calendar_profiles(line_user_id, updated_at DESC);

-- Track 1-time birth correction per (line_user_id, chart_id) on unlocked subscriptions too
ALTER TABLE calendar_chart_subscriptions ADD COLUMN birth_edit_count INTEGER NOT NULL DEFAULT 0;

-- Audit log for admin review whenever an unlocked chart uses its 1-time birth correction
CREATE TABLE IF NOT EXISTS calendar_birth_edit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  line_user_id TEXT NOT NULL,
  chart_id TEXT NOT NULL,
  before_json TEXT NOT NULL,
  after_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cal_birth_edit_logs_user
  ON calendar_birth_edit_logs(line_user_id, created_at DESC);
