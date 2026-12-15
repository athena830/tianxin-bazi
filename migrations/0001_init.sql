-- Tianxin Xiangu Bazi x 32-Piece Chess D1 Schema

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL,
  day_master TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reports_email ON reports(user_email);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);

CREATE TABLE IF NOT EXISTS sealed_chess_charts (
  id TEXT PRIMARY KEY,
  owner_name TEXT NOT NULL,
  user_email TEXT NOT NULL DEFAULT '',
  total_gains INTEGER NOT NULL DEFAULT 0,
  total_losses INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sealed_created_at ON sealed_chess_charts(created_at DESC);

CREATE TABLE IF NOT EXISTS quick_chess_history (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL,
  gains INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_quick_created_at ON quick_chess_history(created_at DESC);
