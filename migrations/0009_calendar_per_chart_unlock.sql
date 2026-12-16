-- Per-chart rolling 1-year Action Calendar unlock (scoped strictly to (line_user_id, chart_id))
-- Each payment or unlock code unlocks ONLY ONE chart; other charts under the same LINE account stay on free preview.

CREATE TABLE IF NOT EXISTS calendar_chart_subscriptions (
  line_user_id TEXT NOT NULL,
  chart_id TEXT NOT NULL,
  chart_label TEXT NOT NULL DEFAULT '',
  unlock_start TEXT NOT NULL DEFAULT '',
  unlock_end TEXT NOT NULL DEFAULT '',
  last_source TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (line_user_id, chart_id)
);

CREATE INDEX IF NOT EXISTS idx_cal_chart_sub_user
  ON calendar_chart_subscriptions(line_user_id);

-- Record which chart each ECPay order and one-time unlock code unlocked (for audit & admin tracing)
ALTER TABLE orders ADD COLUMN chart_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN chart_label TEXT NOT NULL DEFAULT '';

ALTER TABLE calendar_unlock_codes ADD COLUMN used_chart_id TEXT NOT NULL DEFAULT '';
ALTER TABLE calendar_unlock_codes ADD COLUMN used_chart_label TEXT NOT NULL DEFAULT '';
