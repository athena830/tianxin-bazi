-- Unified Site-Wide Transfer Payment, Last-5 Digits, Manual Review Queue & Immutable Audit Logs
-- Safe, additive-only migration (100% idempotent, zero changes to existing orders/entitlements)

-- 1. Transfer & activation metadata per order (1-to-1 with orders.merchant_trade_no)
CREATE TABLE IF NOT EXISTS order_transfer_meta (
  merchant_trade_no TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  transfer_state TEXT NOT NULL DEFAULT 'pending_payment',
  -- 'pending_payment' | 'awaiting_transfer' | 'verifying' | 'paid_auto' | 'paid_manual' | 'expired' | 'manual_review' | 'refunded' | 'invalid'
  bank_code TEXT NOT NULL DEFAULT '',
  v_account TEXT NOT NULL DEFAULT '',
  payment_no TEXT NOT NULL DEFAULT '',
  expire_date TEXT NOT NULL DEFAULT '',
  last5 TEXT NOT NULL DEFAULT '',
  last5_updated_at TEXT NOT NULL DEFAULT '',
  activated_at TEXT NOT NULL DEFAULT '',
  activation_method TEXT NOT NULL DEFAULT '', -- 'auto' | 'manual'
  manual_reason TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_transfer_meta_user
  ON order_transfer_meta(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_transfer_meta_state
  ON order_transfer_meta(transfer_state, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_transfer_meta_last5
  ON order_transfer_meta(last5);

-- 2. Manual review queue (amount mismatch, missing order, late payment, duplicate TradeNo, unmatched transfer)
CREATE TABLE IF NOT EXISTS order_manual_queue (
  id TEXT PRIMARY KEY,
  merchant_trade_no TEXT NOT NULL DEFAULT '',
  ecpay_trade_no TEXT NOT NULL DEFAULT '',
  user_id TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL,
  -- 'amount_mismatch' | 'order_not_found' | 'late_payment' | 'duplicate_payment' | 'unmatched_transfer' | 'consult_slot_passed'
  expected_amount INTEGER,
  received_amount INTEGER,
  payment_type TEXT NOT NULL DEFAULT '',
  last5 TEXT NOT NULL DEFAULT '',
  raw_payload_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending',
  -- 'pending' | 'resolved_activated' | 'resolved_refunded' | 'resolved_invalid'
  resolution_note TEXT NOT NULL DEFAULT '',
  resolved_by TEXT NOT NULL DEFAULT '',
  resolved_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_manual_queue_status
  ON order_manual_queue(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_manual_queue_trade
  ON order_manual_queue(merchant_trade_no);

-- 3. Append-only immutable audit logs for all admin order operations (no edit/delete allowed)
CREATE TABLE IF NOT EXISTS order_audit_logs (
  id TEXT PRIMARY KEY,
  merchant_trade_no TEXT NOT NULL,
  operator_user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  -- 'manual_activate' | 'mark_refunded' | 'mark_invalid' | 'restore_visibility' | 'resolve_queue' | 'register_unmatched'
  prev_status TEXT NOT NULL DEFAULT '',
  next_status TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_audit_logs_trade
  ON order_audit_logs(merchant_trade_no, created_at DESC);
