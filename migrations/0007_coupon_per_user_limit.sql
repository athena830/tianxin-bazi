-- Support per-LINE-account coupon redemption limits (e.g. once per LINE account) and seed VIP940

ALTER TABLE coupons ADD COLUMN max_uses_per_user INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  line_user_id TEXT NOT NULL,
  order_trade_no TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_code_user
  ON coupon_redemptions(code, line_user_id);

INSERT INTO coupons (code, label, final_price, max_uses, max_uses_per_user, used_count, is_active, created_at)
VALUES ('VIP940', 'VIP 免費體驗碼（每 LINE 帳號限用 1 次）', 0, 0, 1, 0, 1, '2026-12-16T00:00:00.000Z')
ON CONFLICT(code) DO UPDATE SET
  label = excluded.label,
  final_price = 0,
  max_uses_per_user = 1,
  is_active = 1;
