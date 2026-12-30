-- 專人一對一諮詢（feature/one-on-one-consult）
-- 1. 諮詢系統設定（價格、閉關模式、等待台詞皆可由後台調整；prices_approved = 0 時前台不顯示建議價）
CREATE TABLE IF NOT EXISTS consult_settings (
  id TEXT PRIMARY KEY,
  deposit_price INTEGER NOT NULL DEFAULT 199,
  consult_price INTEGER NOT NULL DEFAULT 680,
  overtime_price INTEGER NOT NULL DEFAULT 340,
  prices_approved INTEGER NOT NULL DEFAULT 0,
  closed_mode INTEGER NOT NULL DEFAULT 0,
  closed_message TEXT NOT NULL DEFAULT '仙姑閉關修煉中，出關後可預約——你的預約已登記，出關第一時間通知你。',
  waiting_quotes_json TEXT NOT NULL DEFAULT '["仙姑正在跟裡面的客人談，談完就換你，先喝杯茶等一下。","小幫手先幫你把問題整理好，仙姑一有空就看。","不用急，趁這幾分鐘把心裡最想問的重點再想清楚一次。"]',
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO consult_settings (id, updated_at)
VALUES ('default', '2026-12-30T00:00:00.000Z');

-- 2. On call 可預約時段與名額（原子遞增 booked_count 防超賣）
CREATE TABLE IF NOT EXISTS consult_slots (
  id TEXT PRIMARY KEY,
  slot_date TEXT NOT NULL,       -- YYYY-MM-DD (Asia/Taipei)
  start_time TEXT NOT NULL,      -- HH:MM
  duration_min INTEGER NOT NULL DEFAULT 30,
  capacity INTEGER NOT NULL DEFAULT 1,
  booked_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open', -- 'open' | 'closed' | 'cancelled'
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consult_slots_date ON consult_slots (slot_date, start_time);

-- 3. 專人一對一諮詢預約紀錄（含暫存草稿、10 分鐘名額鎖定、候補、取消／改期／退費）
CREATE TABLE IF NOT EXISTS consult_bookings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  slot_id TEXT NOT NULL DEFAULT '',
  chart_id TEXT NOT NULL DEFAULT '',
  nickname TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL DEFAULT '',
  calendar_type TEXT NOT NULL DEFAULT 'solar',
  birth_year INTEGER,
  birth_month INTEGER,
  birth_day INTEGER,
  birth_hour INTEGER,
  birth_minute INTEGER DEFAULT 0,
  birth_time_uncertain INTEGER NOT NULL DEFAULT 0,
  topic TEXT NOT NULL DEFAULT '',
  question TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  for_other INTEGER NOT NULL DEFAULT 0,
  consent_other INTEGER NOT NULL DEFAULT 0,
  consent_privacy INTEGER NOT NULL DEFAULT 0,
  consent_notify INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  -- 'draft' | 'pending_payment' | 'payment_review' | 'confirmed' | 'waiting' | 'in_session' | 'completed' | 'cancelled' | 'waitlist'
  payment_method TEXT NOT NULL DEFAULT '', -- 'ecpay_card' | 'ecpay_atm' | 'bank_transfer' | ''
  deposit_amount INTEGER NOT NULL DEFAULT 0,
  consult_amount INTEGER NOT NULL DEFAULT 0,
  deposit_paid INTEGER NOT NULL DEFAULT 0,
  consult_paid INTEGER NOT NULL DEFAULT 0,
  hold_expires_at TEXT NOT NULL DEFAULT '',
  waitlist_notified_at TEXT NOT NULL DEFAULT '',
  waitlist_expires_at TEXT NOT NULL DEFAULT '',
  reschedule_count INTEGER NOT NULL DEFAULT 0,
  refund_status TEXT NOT NULL DEFAULT '', -- '' | 'none' | 'pending_manual' | 'credit_kept' | 'refunded'
  refund_note TEXT NOT NULL DEFAULT '',
  refund_at TEXT NOT NULL DEFAULT '',
  session_started_at TEXT NOT NULL DEFAULT '',
  session_ended_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consult_bookings_user ON consult_bookings (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_consult_bookings_slot ON consult_bookings (slot_id, status);

-- 4. 站內文字對話紀錄（區分 user / helper / xiangu / system）
CREATE TABLE IF NOT EXISTS consult_messages (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  sender_role TEXT NOT NULL, -- 'user' | 'helper' | 'xiangu' | 'system'
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consult_messages_booking ON consult_messages (booking_id, created_at ASC);

-- 5. LINE 官方帳號加好友狀態（以 Messaging API follow / unfollow webhook 為準，區隔 LINE Login）
CREATE TABLE IF NOT EXISTS line_oa_followers (
  line_user_id TEXT PRIMARY KEY,
  is_friend INTEGER NOT NULL DEFAULT 0,
  followed_at TEXT NOT NULL DEFAULT '',
  unfollowed_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

-- 6. 通知發送紀錄與冪等防重（同一 booking + event_type 只發送一次）
CREATE TABLE IF NOT EXISTS consult_notification_logs (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  channel TEXT NOT NULL, -- 'line_oa' | 'in_app_email' | 'in_app'
  status TEXT NOT NULL,  -- 'sent' | 'fallback' | 'failed'
  error_detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (booking_id, event_type)
);

-- 7. 不可竄改後台操作稽核紀錄（改價、人工確認款項、開關諮詢、取消延後、刪除個資）
CREATE TABLE IF NOT EXISTS consult_audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL DEFAULT '',
  detail_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consult_audit_logs_time ON consult_audit_logs (created_at DESC);
