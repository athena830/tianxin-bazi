-- Per-user hidden items in Collection (命盤與象棋單卦改為隱藏，不刪除付費資料)
CREATE TABLE IF NOT EXISTS user_hidden_items (
  line_user_id TEXT NOT NULL,
  item_type TEXT NOT NULL, -- 'chart' | 'quick_chess'
  item_id TEXT NOT NULL,
  hidden_at TEXT NOT NULL,
  PRIMARY KEY (line_user_id, item_type, item_id)
);

CREATE INDEX IF NOT EXISTS idx_user_hidden_items_user
  ON user_hidden_items (line_user_id, item_type);
