-- 感情正緣（溫柔陪伴版）獨立解鎖與桃花格 5 隻棋跨產品鎖定表（100% 可重跑，無 ALTER TABLE）

-- 1. 感情正緣獨立解鎖紀錄（每份付款綁 LINE 帳號 + chart_id，與終身命盤分開販售）
CREATE TABLE IF NOT EXISTS love_chart_unlocks (
  line_user_id TEXT NOT NULL,
  chart_id TEXT NOT NULL,
  chart_label TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'ecpay',
  merchant_trade_no TEXT NOT NULL DEFAULT '',
  unlocked_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (line_user_id, chart_id)
);

CREATE INDEX IF NOT EXISTS idx_love_unlocks_user
  ON love_chart_unlocks(line_user_id, unlocked_at DESC);

-- 2. 桃花格 5 隻棋跨產品鎖定表（綁 LINE 帳號 + chart_id，先買感情正緣或先買終身命盤皆鎖定同一組 5 隻棋與位置）
CREATE TABLE IF NOT EXISTS chart_peach_pieces (
  line_user_id TEXT NOT NULL,
  chart_id TEXT NOT NULL,
  pieces5_json TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'love', -- 'love' | 'lifetime'
  created_at TEXT NOT NULL,
  PRIMARY KEY (line_user_id, chart_id)
);

CREATE INDEX IF NOT EXISTS idx_chart_peach_user
  ON chart_peach_pieces(line_user_id, created_at DESC);
