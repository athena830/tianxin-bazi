-- Server-side backup of life_report birth input & 32-piece chess chart across ECPay ATM/CVS/redirect flows
CREATE TABLE IF NOT EXISTS order_pending_payloads (
  merchant_trade_no TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  chart_id TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL,
  claimed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_pending_payloads_user
  ON order_pending_payloads (user_id, claimed);
