-- Coupons table for 18-page life report pricing (Original NT$2000 -> Online NT$680 -> Coupon 0 / 99 / 199)

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL DEFAULT '',
  final_price INTEGER NOT NULL,
  max_uses INTEGER NOT NULL DEFAULT 0,
  used_count INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

INSERT OR IGNORE INTO coupons (code, label, final_price, max_uses, used_count, is_active, created_at)
VALUES
  ('TIANXIN0', '親友／VIP 免費體驗碼', 0, 0, 0, 1, '2026-12-15T00:00:00.000Z'),
  ('TIANXIN99', '鐵粉超早鳥優惠碼', 99, 0, 0, 1, '2026-12-15T00:00:00.000Z'),
  ('TIANXIN199', '開壇限時優惠碼', 199, 0, 0, 1, '2026-12-15T00:00:00.000Z');
