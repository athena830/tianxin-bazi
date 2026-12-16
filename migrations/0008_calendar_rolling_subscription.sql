-- Rolling 1-year Action Calendar subscription per LINE account (unlock_start / unlock_end in YYYY-MM-DD, Taiwan UTC+8)

CREATE TABLE IF NOT EXISTS calendar_subscriptions (
  line_user_id TEXT PRIMARY KEY,
  unlock_start TEXT NOT NULL DEFAULT '',
  unlock_end TEXT NOT NULL DEFAULT '',
  last_source TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

-- Migrate any existing unlocked annual record into rolling subscription table
INSERT OR IGNORE INTO calendar_subscriptions (line_user_id, unlock_start, unlock_end, last_source, updated_at)
SELECT
  line_user_id,
  substr(updated_at, 1, 10),
  CASE WHEN length(unlocked_until) >= 10 THEN substr(unlocked_until, 1, 10) ELSE '' END,
  unlock_source,
  updated_at
FROM calendar_access
WHERE unlocked = 1 AND length(unlocked_until) >= 10;
