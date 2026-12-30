-- Google 行事曆雙向同步（僅連接站長指定之工作室行事曆，絕不連個人／公司行事曆）
CREATE TABLE IF NOT EXISTS consult_gcal_config (
  id TEXT PRIMARY KEY,
  connected INTEGER NOT NULL DEFAULT 0,
  google_email TEXT NOT NULL DEFAULT '',
  refresh_token TEXT NOT NULL DEFAULT '',
  access_token TEXT NOT NULL DEFAULT '',
  access_token_expires_at TEXT NOT NULL DEFAULT '',
  calendar_id TEXT NOT NULL DEFAULT '',
  calendar_summary TEXT NOT NULL DEFAULT '',
  buffer_minutes INTEGER NOT NULL DEFAULT 10,
  reminder_day_before INTEGER NOT NULL DEFAULT 1440,
  reminder_hour_before INTEGER NOT NULL DEFAULT 60,
  auth_status TEXT NOT NULL DEFAULT 'disconnected', -- 'disconnected' | 'connected' | 'token_invalid' | 'error'
  last_error TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO consult_gcal_config (id, updated_at)
VALUES ('default', '2026-12-30T00:00:00.000Z');

-- 預約與工作室 Google 行事曆事件 1-to-1 對應表（冪等防重、支援名額 > 1 排除自建事件、偵測手動異動）
CREATE TABLE IF NOT EXISTS consult_gcal_events (
  booking_id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL DEFAULT '',
  calendar_id TEXT NOT NULL DEFAULT '',
  google_event_id TEXT NOT NULL DEFAULT '',
  event_start TEXT NOT NULL DEFAULT '',
  event_end TEXT NOT NULL DEFAULT '',
  sync_status TEXT NOT NULL DEFAULT 'pending', -- 'synced' | 'failed' | 'deleted' | 'delete_failed'
  last_error TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consult_gcal_events_slot ON consult_gcal_events (slot_id, sync_status);
