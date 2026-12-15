-- Add Quick Chess ticket balance to users and pre-moderated reviews table

ALTER TABLE users ADD COLUMN quick_chess_tickets INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  display_name_masked TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  day_master_tag TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'life_report',
  source_id TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reward_granted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  reviewed_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_reviews_status_created ON reviews(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_user_source ON reviews(user_id, source_id);
