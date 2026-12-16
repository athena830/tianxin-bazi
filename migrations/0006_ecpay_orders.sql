-- ECPay AIO payment orders table for life_report, calendar_2027, and quick_chess_3pack

CREATE TABLE IF NOT EXISTS orders (
  merchant_trade_no TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  product_type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  coupon_code TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  ecpay_trade_no TEXT NOT NULL DEFAULT '',
  payment_type TEXT NOT NULL DEFAULT '',
  fulfilled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  paid_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);
