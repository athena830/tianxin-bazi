-- Add LINE users table and per-user isolation columns

CREATE TABLE IF NOT EXISTS users (
  line_user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  picture_url TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL
);

ALTER TABLE reports ADD COLUMN user_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id, created_at DESC);

ALTER TABLE sealed_chess_charts ADD COLUMN user_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_sealed_user_id ON sealed_chess_charts(user_id, created_at DESC);

ALTER TABLE quick_chess_history ADD COLUMN user_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_quick_user_id ON quick_chess_history(user_id, created_at DESC);
