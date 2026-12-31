import {
  ANNUAL_FORTUNE_PRICING,
  getLifeReportPriceInfo,
  LOVE_PRODUCT_PRICING,
  QUICK_CHESS_TICKET_PRICING,
} from '../src/lib/pricing';
import {
  fulfillConsultPayment,
  getConsultSettings,
  handleConsultAuthRoutes,
  handleConsultPublicRoutes,
  sendConsultNotification,
} from './consultRoutes';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  LINE_CHANNEL_ID?: string;
  LINE_CHANNEL_SECRET?: string;
  LINE_OA_CHANNEL_ACCESS_TOKEN?: string;
  LINE_OA_CHANNEL_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  ADMIN_NOTIFY_EMAIL?: string;
  SESSION_SECRET?: string;
  GEMINI_API_KEY?: string;
  ADMIN_LINE_USER_IDS?: string;
  ECPAY_MERCHANT_ID?: string;
  ECPAY_HASH_KEY?: string;
  ECPAY_HASH_IV?: string;
  ECPAY_STAGE?: string;
}

// ==================== ECPAY AIO V5 HELPERS (SHA-256 CheckMacValue) ====================
function ecpayUrlEncode(input: string): string {
  // Matches .NET HttpUtility.UrlEncode (UTF-8, lowercase) required by ECPay AIO
  return encodeURIComponent(input)
    .replace(/%20/g, '+')
    .replace(/'/g, '%27')
    .replace(/~/g, '%7e')
    .toLowerCase()
    .replace(/%2d/g, '-')
    .replace(/%5f/g, '_')
    .replace(/%2e/g, '.')
    .replace(/%21/g, '!')
    .replace(/%2a/g, '*')
    .replace(/%28/g, '(')
    .replace(/%29/g, ')');
}

async function computeEcpayCheckMacValue(
  params: Record<string, string>,
  hashKey: string,
  hashIV: string
): Promise<string> {
  const sortedKeys = Object.keys(params)
    .filter((k) => k !== 'CheckMacValue')
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const raw =
    `HashKey=${hashKey}&` +
    sortedKeys.map((k) => `${k}=${params[k]}`).join('&') +
    `&HashIV=${hashIV}`;
  const encoded = ecpayUrlEncode(raw);
  const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(encoded));
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function formatTaiwanTradeDate(date: Date): string {
  // UTC+8 for Taiwan ECPay MerchantTradeDate: yyyy/MM/dd HH:mm:ss
  const tw = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const y = tw.getUTCFullYear();
  const m = String(tw.getUTCMonth() + 1).padStart(2, '0');
  const d = String(tw.getUTCDate()).padStart(2, '0');
  const hh = String(tw.getUTCHours()).padStart(2, '0');
  const mi = String(tw.getUTCMinutes()).padStart(2, '0');
  const ss = String(tw.getUTCSeconds()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mi}:${ss}`;
}

function generateMerchantTradeNo(): string {
  // Max 20 alphanumeric chars, unique per order
  const now = new Date();
  const tw = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const stamp =
    String(tw.getUTCFullYear()).slice(2) +
    String(tw.getUTCMonth() + 1).padStart(2, '0') +
    String(tw.getUTCDate()).padStart(2, '0') +
    String(tw.getUTCHours()).padStart(2, '0') +
    String(tw.getUTCMinutes()).padStart(2, '0') +
    String(tw.getUTCSeconds()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  return `TX${stamp}${rand}`.slice(0, 20);
}

// ==================== ROLLING 1-YEAR CALENDAR SUBSCRIPTION HELPERS ====================
function formatYmdWorker(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function getTaiwanTodayYmdWorker(now: Date = new Date()): string {
  const tw = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return formatYmdWorker(tw.getUTCFullYear(), tw.getUTCMonth() + 1, tw.getUTCDate());
}

function parseYmdWorker(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y || 2027, (m || 1) - 1, d || 1));
}

function addDaysYmdWorker(ymd: string, days: number): string {
  const dt = parseYmdWorker(ymd);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatYmdWorker(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function diffDaysYmdWorker(fromYmd: string, toYmd: string): number {
  const ms = parseYmdWorker(toYmd).getTime() - parseYmdWorker(fromYmd).getTime();
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

function addOneYearInclusiveYmdWorker(startYmd: string): string {
  const [y, m, d] = startYmd.split('-').map(Number);
  const dt = new Date(Date.UTC((y || 2027) + 1, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return formatYmdWorker(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

const SAMPLE_CHART_ID = 'report_demo_linmuqing';

async function extendCalendarSubscription(
  env: Env,
  userId: string,
  chartId: string,
  chartLabel: string,
  source: string,
  nowDate: Date = new Date()
): Promise<{ unlockStart: string; unlockEnd: string }> {
  const todayYmd = getTaiwanTodayYmdWorker(nowDate);
  const nowIso = nowDate.toISOString();

  const existing = await env.DB.prepare(
    `SELECT unlock_start, unlock_end
     FROM calendar_chart_subscriptions
     WHERE line_user_id = ?1 AND chart_id = ?2`
  )
    .bind(userId, chartId)
    .first<{ unlock_start: string; unlock_end: string }>();

  let unlockStart: string;
  let unlockEnd: string;

  if (existing?.unlock_end && existing.unlock_end >= todayYmd) {
    // Early renewal for this specific chart: keep start date and extend 1 full year from old unlock_end + 1 day
    unlockStart = existing.unlock_start || todayYmd;
    const nextPeriodStart = addDaysYmdWorker(existing.unlock_end, 1);
    unlockEnd = addOneYearInclusiveYmdWorker(nextPeriodStart);
  } else {
    // New purchase or expired renewal for this specific chart: 1 full year starting today
    unlockStart = todayYmd;
    unlockEnd = addOneYearInclusiveYmdWorker(todayYmd);
  }

  await env.DB.prepare(
    `INSERT INTO calendar_chart_subscriptions (line_user_id, chart_id, chart_label, unlock_start, unlock_end, last_source, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
     ON CONFLICT(line_user_id, chart_id) DO UPDATE SET
       chart_label = CASE WHEN excluded.chart_label != '' THEN excluded.chart_label ELSE calendar_chart_subscriptions.chart_label END,
       unlock_start = excluded.unlock_start,
       unlock_end = excluded.unlock_end,
       last_source = excluded.last_source,
       updated_at = excluded.updated_at`
  )
    .bind(userId, chartId, chartLabel, unlockStart, unlockEnd, source, nowIso)
    .run();

  return { unlockStart, unlockEnd };
}

function evaluateCalendarSubscription(
  unlockStart: string,
  unlockEnd: string,
  todayYmd: string
): {
  status: 'active' | 'grace' | 'free';
  unlockStart: string | null;
  unlockEnd: string | null;
  daysRemaining: number | null;
  isExpiringSoon: boolean;
  canDownloadIcs: boolean;
} {
  if (!unlockStart || !unlockEnd) {
    return {
      status: 'free',
      unlockStart: null,
      unlockEnd: null,
      daysRemaining: null,
      isExpiringSoon: false,
      canDownloadIcs: true,
    };
  }
  const daysRemaining = diffDaysYmdWorker(todayYmd, unlockEnd);
  if (daysRemaining >= 0) {
    return {
      status: 'active',
      unlockStart,
      unlockEnd,
      daysRemaining,
      isExpiringSoon: daysRemaining <= 30,
      canDownloadIcs: true,
    };
  }
  if (daysRemaining >= -30) {
    // Grace period: within 30 days after expiry -> still viewable, .ics download blocked until renewed
    return {
      status: 'grace',
      unlockStart,
      unlockEnd,
      daysRemaining,
      isExpiringSoon: false,
      canDownloadIcs: false,
    };
  }
  // Past 30-day grace period -> return to rolling 2-month free preview
  return {
    status: 'free',
    unlockStart: null,
    unlockEnd: null,
    daysRemaining,
    isExpiringSoon: false,
    canDownloadIcs: true,
  };
}

// ==================== STRICT BIRTH DATE VALIDATION & CHART OWNERSHIP HELPERS ====================
interface ValidatedBirthInput {
  name: string;
  gender: 'male' | 'female';
  calendarType: 'solar' | 'lunar';
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number;
  birthCity: string;
}

function validateRealBirthInput(
  body: Record<string, unknown>
): { ok: true; data: ValidatedBirthInput } | { ok: false; error: string } {
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 30) : '';
  if (!name) return { ok: false, error: '請輸入暱稱或稱呼' };

  if (body.gender !== 'male' && body.gender !== 'female') {
    return { ok: false, error: '請選擇性別' };
  }
  const calendarType = body.calendarType === 'lunar' ? 'lunar' : 'solar';

  if (
    typeof body.year !== 'number' ||
    typeof body.month !== 'number' ||
    typeof body.day !== 'number' ||
    !Number.isInteger(body.year) ||
    !Number.isInteger(body.month) ||
    !Number.isInteger(body.day)
  ) {
    return { ok: false, error: '請完整輸入有效的出生年、月、日（不可空白）' };
  }
  const { year, month, day } = body;
  if (year < 1920 || year > 2030) {
    return { ok: false, error: '出生年份請介於 1920 至 2030 年之間' };
  }
  if (month < 1 || month > 12) {
    return { ok: false, error: '出生月份必須介於 1 至 12 月之間' };
  }
  if (calendarType === 'solar') {
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return { ok: false, error: `國曆 ${year}/${month}/${day} 不是真實存在的日期，請重新確認` };
    }
  } else {
    if (day < 1 || day > 30) {
      return { ok: false, error: `農曆日期必須介於 1 至 30 日之間` };
    }
  }

  let hour: number | null = null;
  let minute = 0;
  if (body.hour !== null) {
    if (typeof body.hour !== 'number' || !Number.isInteger(body.hour) || body.hour < 0 || body.hour > 23) {
      return { ok: false, error: '請選擇正確的出生時辰，或勾選「忘記出生時間」' };
    }
    hour = body.hour;
    if (
      typeof body.minute !== 'number' ||
      !Number.isInteger(body.minute) ||
      body.minute < 0 ||
      body.minute > 59
    ) {
      return { ok: false, error: '出生分鐘必須介於 0 至 59 之間' };
    }
    minute = body.minute;
  }

  const birthCity = typeof body.birthCity === 'string' ? body.birthCity.trim().slice(0, 30) : '';
  if (!birthCity) return { ok: false, error: '請選擇出生地點' };

  return {
    ok: true,
    data: { name, gender: body.gender, calendarType, year, month, day, hour, minute, birthCity },
  };
}

async function verifyChartOwnership(
  env: Env,
  userId: string,
  chartId: string
): Promise<'owned' | 'foreign' | 'not_found'> {
  if (!chartId || chartId === SAMPLE_CHART_ID) return 'not_found';

  const rep = await env.DB.prepare(`SELECT user_id FROM reports WHERE id = ?1`)
    .bind(chartId)
    .first<{ user_id: string }>();
  if (rep) {
    return rep.user_id === userId ? 'owned' : 'foreign';
  }

  try {
    const prof = await env.DB.prepare(`SELECT line_user_id FROM calendar_profiles WHERE chart_id = ?1`)
      .bind(chartId)
      .first<{ line_user_id: string }>();
    if (prof) {
      return prof.line_user_id === userId ? 'owned' : 'foreign';
    }
  } catch {
    // calendar_profiles table may not exist yet before 0010 migration
  }
  return 'not_found';
}

async function getBirthEditCountSafe(env: Env, userId: string, chartId: string): Promise<number> {
  try {
    const row = await env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM calendar_birth_edit_logs WHERE line_user_id = ?1 AND chart_id = ?2`
    )
      .bind(userId, chartId)
      .first<{ cnt: number }>();
    return row?.cnt ?? 0;
  } catch {
    return 0;
  }
}

// Configurable policy for Action Calendar 1-year start date (Section 5: default = 'payment_date', awaiting owner confirmation)
const CALENDAR_START_POLICY: 'payment_date' | 'activation_date' = 'payment_date';

function parseEcpayDateTaipei(raw: string): Date | null {
  const cleaned = (raw || '').trim();
  if (!cleaned) return null;
  // Formats: "2026/12/31" or "2026/12/31 23:59:59" or "2026-12-31"
  const m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(cleaned);
  if (!m) return null;
  const y = m[1];
  const mo = m[2].padStart(2, '0');
  const d = m[3].padStart(2, '0');
  const hh = (m[4] || '23').padStart(2, '0');
  const mm = (m[5] || '59').padStart(2, '0');
  const ss = (m[6] || '59').padStart(2, '0');
  const ms = Date.parse(`${y}-${mo}-${d}T${hh}:${mm}:${ss}+08:00`);
  return Number.isFinite(ms) ? new Date(ms) : null;
}

function isExpireDatePassed(expireDate: string): boolean {
  const dt = parseEcpayDateTaipei(expireDate);
  if (!dt) return false;
  return Date.now() > dt.getTime();
}

async function writeOrderAuditLog(
  env: Env,
  merchantTradeNo: string,
  operatorUserId: string,
  action: string,
  prevStatus: string,
  nextStatus: string,
  note: string
): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO order_audit_logs (id, merchant_trade_no, operator_user_id, action, prev_status, next_status, note, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
    )
      .bind(
        `oal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        merchantTradeNo,
        operatorUserId,
        action,
        prevStatus,
        nextStatus,
        note.slice(0, 300),
        new Date().toISOString()
      )
      .run();
  } catch {
    // non-fatal if migration 0017 not yet applied
  }
}

async function enqueueManualOrderReview(
  env: Env,
  input: {
    merchantTradeNo: string;
    ecpayTradeNo?: string;
    userId?: string;
    reason: string;
    expectedAmount?: number | null;
    receivedAmount?: number | null;
    paymentType?: string;
    last5?: string;
    rawPayload: Record<string, unknown>;
  }
): Promise<void> {
  const now = new Date().toISOString();
  try {
    await env.DB.prepare(
      `INSERT INTO order_manual_queue
       (id, merchant_trade_no, ecpay_trade_no, user_id, reason, expected_amount, received_amount, payment_type, last5, raw_payload_json, status, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'pending', ?11)`
    )
      .bind(
        `omq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        input.merchantTradeNo || '',
        input.ecpayTradeNo || '',
        input.userId || '',
        input.reason,
        input.expectedAmount ?? null,
        input.receivedAmount ?? null,
        input.paymentType || '',
        input.last5 || '',
        JSON.stringify(input.rawPayload).slice(0, 3500),
        now
      )
      .run();
    if (input.merchantTradeNo && input.userId) {
      await env.DB.prepare(
        `INSERT INTO order_transfer_meta (merchant_trade_no, user_id, transfer_state, manual_reason, updated_at)
         VALUES (?1, ?2, 'manual_review', ?3, ?4)
         ON CONFLICT(merchant_trade_no) DO UPDATE SET
           transfer_state = CASE WHEN transfer_state IN ('paid_auto','paid_manual') THEN transfer_state ELSE 'manual_review' END,
           manual_reason = ?3,
           updated_at = ?4`
      )
        .bind(input.merchantTradeNo, input.userId, input.reason, now)
        .run();
    }
  } catch (err) {
    console.error(JSON.stringify({ event: 'enqueue_manual_review_err', err: String(err).slice(0, 140) }));
  }
}

async function fulfillPaidEcpayOrder(
  env: Env,
  merchantTradeNo: string,
  ecpayTradeNo: string,
  paymentType: string,
  receivedTradeAmt?: string,
  options?: { activationMethod?: 'auto' | 'manual'; paymentDate?: Date }
): Promise<{
  ok: boolean;
  productType?: string;
  userId?: string;
  alreadyFulfilled?: boolean;
  reason?: string;
}> {
  const order = await env.DB.prepare(
    `SELECT merchant_trade_no, user_id, product_type, amount, coupon_code, chart_id, chart_label, fulfilled
     FROM orders WHERE merchant_trade_no = ?1`
  )
    .bind(merchantTradeNo)
    .first<{
      merchant_trade_no: string;
      user_id: string;
      product_type: string;
      amount: number;
      coupon_code: string;
      chart_id: string;
      chart_label: string;
      fulfilled: number;
    }>();

  if (!order) return { ok: false, reason: 'order_not_found' };

  // Verify TradeAmt matches the server-side order amount
  if (receivedTradeAmt !== undefined && receivedTradeAmt !== '') {
    const paidAmt = Number(receivedTradeAmt);
    if (!Number.isFinite(paidAmt) || Math.round(paidAmt) !== order.amount) {
      console.error(
        JSON.stringify({
          event: 'ecpay_amount_mismatch',
          merchantTradeNo,
          expected: order.amount,
          received: receivedTradeAmt,
        })
      );
      return { ok: false, reason: 'amount_mismatch' };
    }
  }

  // Already fulfilled -> idempotent no-op (never double-extend or double-credit)
  if (order.fulfilled === 1) {
    return {
      ok: true,
      alreadyFulfilled: true,
      productType: order.product_type,
      userId: order.user_id,
    };
  }

  const nowDate = new Date();
  const now = nowDate.toISOString();
  const activationMethod = options?.activationMethod || 'auto';
  const calendarBaseDate =
    CALENDAR_START_POLICY === 'payment_date' && options?.paymentDate ? options.paymentDate : nowDate;

  // Step 1: Atomically claim this order FIRST (prevents concurrent auto + manual or duplicate ReturnURL double-credit!)
  const claim = await env.DB.prepare(
    `UPDATE orders
     SET status = 'paid', fulfilled = 1, ecpay_trade_no = ?1, payment_type = ?2, paid_at = ?3
     WHERE merchant_trade_no = ?4 AND fulfilled = 0`
  )
    .bind(ecpayTradeNo, paymentType, now, merchantTradeNo)
    .run();

  if ((claim.meta?.changes ?? 0) !== 1) {
    // Another concurrent callback already claimed this order -> idempotent no-op
    return {
      ok: true,
      alreadyFulfilled: true,
      productType: order.product_type,
      userId: order.user_id,
    };
  }

  // Step 2: Grant entitlements ONLY after atomic claim succeeded; rollback fulfilled=0 on unexpected failure so ECPay retry succeeds
  const stmts: D1PreparedStatement[] = [];

  if (order.product_type === 'quick_chess_2pack' || order.product_type === 'quick_chess_3pack') {
    const qty =
      order.product_type === 'quick_chess_2pack' ||
      order.amount === QUICK_CHESS_TICKET_PRICING.PACK_PRICE
        ? QUICK_CHESS_TICKET_PRICING.PACK_QTY
        : 3;
    stmts.push(
      env.DB.prepare(
        `UPDATE users SET quick_chess_tickets = quick_chess_tickets + ?1 WHERE line_user_id = ?2`
      ).bind(qty, order.user_id)
    );
  } else if (order.product_type === 'calendar_annual' || order.product_type === 'calendar_2027') {
    if (order.chart_id && order.chart_id !== SAMPLE_CHART_ID) {
      const baseYmd = getTaiwanTodayYmdWorker(calendarBaseDate);
      const existing = await env.DB.prepare(
        `SELECT unlock_start, unlock_end
         FROM calendar_chart_subscriptions
         WHERE line_user_id = ?1 AND chart_id = ?2`
      )
        .bind(order.user_id, order.chart_id)
        .first<{ unlock_start: string; unlock_end: string }>();

      let unlockStart: string;
      let unlockEnd: string;
      if (existing?.unlock_end && existing.unlock_end >= baseYmd) {
        unlockStart = existing.unlock_start || baseYmd;
        unlockEnd = addOneYearInclusiveYmdWorker(addDaysYmdWorker(existing.unlock_end, 1));
      } else {
        unlockStart = baseYmd;
        unlockEnd = addOneYearInclusiveYmdWorker(baseYmd);
      }

      stmts.push(
        env.DB.prepare(
          `INSERT INTO calendar_chart_subscriptions (line_user_id, chart_id, chart_label, unlock_start, unlock_end, last_source, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
           ON CONFLICT(line_user_id, chart_id) DO UPDATE SET
             chart_label = CASE WHEN excluded.chart_label != '' THEN excluded.chart_label ELSE calendar_chart_subscriptions.chart_label END,
             unlock_start = excluded.unlock_start,
             unlock_end = excluded.unlock_end,
             last_source = excluded.last_source,
             updated_at = excluded.updated_at`
        ).bind(
          order.user_id,
          order.chart_id,
          order.chart_label || '',
          unlockStart,
          unlockEnd,
          `${activationMethod === 'manual' ? 'manual' : 'ecpay'}:${merchantTradeNo}`,
          now
        )
      );
    }
  } else if (order.product_type === 'love_report') {
    if (order.chart_id && order.chart_id !== SAMPLE_CHART_ID) {
      stmts.push(
        env.DB.prepare(
          `INSERT INTO love_chart_unlocks (line_user_id, chart_id, chart_label, source, merchant_trade_no, unlocked_at, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
           ON CONFLICT(line_user_id, chart_id) DO UPDATE SET
             chart_label = CASE WHEN excluded.chart_label != '' THEN excluded.chart_label ELSE love_chart_unlocks.chart_label END,
             merchant_trade_no = excluded.merchant_trade_no,
             updated_at = excluded.updated_at`
        ).bind(
          order.user_id,
          order.chart_id,
          order.chart_label || '',
          activationMethod === 'manual' ? 'manual' : 'ecpay',
          merchantTradeNo,
          now
        )
      );
    }
  } else if (order.product_type === 'life_report' && order.coupon_code) {
    stmts.push(
      env.DB.prepare(`UPDATE coupons SET used_count = used_count + 1 WHERE code = ?1`).bind(
        order.coupon_code
      ),
      env.DB.prepare(
        `INSERT INTO coupon_redemptions (code, line_user_id, order_trade_no, created_at)
         VALUES (?1, ?2, ?3, ?4)`
      ).bind(order.coupon_code, order.user_id, merchantTradeNo, now)
    );
  }

  try {
    if (stmts.length > 0) {
      await env.DB.batch(stmts);
    }
    if (
      (order.product_type === 'consult_deposit' || order.product_type === 'consult_fee') &&
      order.chart_id
    ) {
      await fulfillConsultPayment(env, order.product_type, order.chart_id, paymentType);
    }
    // Sync transfer_meta activation status
    try {
      await env.DB.prepare(
        `INSERT INTO order_transfer_meta (merchant_trade_no, user_id, transfer_state, activated_at, activation_method, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?4)
         ON CONFLICT(merchant_trade_no) DO UPDATE SET
           transfer_state = ?3,
           activated_at = ?4,
           activation_method = ?5,
           updated_at = ?4`
      )
        .bind(
          merchantTradeNo,
          order.user_id,
          activationMethod === 'manual' ? 'paid_manual' : 'paid_auto',
          now,
          activationMethod
        )
        .run();
    } catch {
      // ignore if migration 0017 not yet applied
    }
  } catch (err) {
    // Roll back claim so ECPay server retry can safely re-fulfill
    await env.DB.prepare(`UPDATE orders SET fulfilled = 0 WHERE merchant_trade_no = ?1`)
      .bind(merchantTradeNo)
      .run()
      .catch(() => {});
    console.error(
      JSON.stringify({
        event: 'ecpay_fulfill_rollback',
        merchantTradeNo,
        error: String(err).slice(0, 160),
      })
    );
    return { ok: false, reason: 'fulfill_transaction_error' };
  }

  console.log(
    JSON.stringify({
      event: 'ecpay_order_fulfilled',
      merchantTradeNo,
      productType: order.product_type,
      chartId: order.chart_id,
      userId: order.user_id,
      amount: order.amount,
      activationMethod,
    })
  );

  return { ok: true, alreadyFulfilled: false, productType: order.product_type, userId: order.user_id };
}

const DEFAULT_ADMIN_LINE_IDS = ['U764aef8b9529ab525363445bdec4b1e7'];

function isAdminUser(userId: string, env: Env): boolean {
  const configured = (env.ADMIN_LINE_USER_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = configured.length > 0 ? configured : DEFAULT_ADMIN_LINE_IDS;
  return allowed.includes(userId);
}

interface SessionUser {
  id: string;
  displayName: string;
  pictureUrl: string;
}

const SESSION_COOKIE = 'tx_session';
const STATE_COOKIE = 'tx_oauth_state';
const RETURN_TO_COOKIE = 'tx_oauth_return';
const SESSION_TTL_SEC = 60 * 60 * 24 * 30; // 30 days

const ALLOWED_RETURN_PATHS = new Set([
  '/',
  '/onboarding',
  '/library',
  '/calendar',
  '/love',
  '/consult',
  '/pricing',
  '/terms',
  '/privacy',
]);

/**
 * Strict same-origin relative path sanitizer to prevent open redirects.
 * Only allows whitelisted internal routes; rejects external URLs, protocol-relative //, etc.
 */
function sanitizeReturnPath(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 200) return '/';
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) return '/';
  if (/[\r\n\0]/.test(trimmed)) return '/';
  try {
    const parsed = new URL(trimmed, 'https://bazi.yuhuang.site');
    if (parsed.origin !== 'https://bazi.yuhuang.site') return '/';
    if (!ALLOWED_RETURN_PATHS.has(parsed.pathname)) return '/';
    parsed.searchParams.delete('login');
    const qs = parsed.searchParams.toString();
    return qs ? `${parsed.pathname}?${qs}` : parsed.pathname;
  } catch {
    return '/';
  }
}

const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; font-src 'self' data: https://fonts.gstatic.com; media-src 'self' blob:; connect-src 'self' https://access.line.me https://api.line.me https://payment.ecpay.com.tw https://www.googleapis.com https://accounts.google.com; frame-src https://access.line.me https://payment.ecpay.com.tw https://accounts.google.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://payment.ecpay.com.tw https://access.line.me; object-src 'none'";

const SECURITY_HEADERS: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '0',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
};

function timingSafeEqualStr(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...(extraHeaders || {}),
    },
  });
}

function parseCookies(header: string | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

async function createSessionToken(user: SessionUser, secret: string): Promise<string> {
  const payload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSign(secret, encoded);
  return `${encoded}.${sig}`;
}

async function verifySessionToken(token: string, secret: string): Promise<SessionUser | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = await hmacSign(secret, encoded);
    if (!timingSafeEqualStr(sig, expected)) return null;
    const json = new TextDecoder().decode(fromBase64Url(encoded));
    const parsed = JSON.parse(json) as SessionUser & { exp?: number };
    if (!parsed.id || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      id: parsed.id,
      displayName: parsed.displayName || 'LINE 善信',
      pictureUrl: parsed.pictureUrl || '',
    };
  } catch {
    return null;
  }
}

function getSessionSecret(env: Env, hostname?: string): string {
  const configured = (env.SESSION_SECRET || env.LINE_CHANNEL_SECRET || '').trim();
  if (configured) return configured;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'tianxin-local-dev-only-secret';
  }
  throw new Error('SESSION_SECRET or LINE_CHANNEL_SECRET must be configured in production');
}

async function getCurrentUser(request: Request, env: Env): Promise<SessionUser | null> {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  try {
    const hostname = new URL(request.url).hostname;
    return verifySessionToken(token, getSessionSecret(env, hostname));
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // Server-side HTTP -> HTTPS 301 redirect for production host (preserves path & query)
    if (url.protocol === 'http:' && url.hostname === 'bazi.yuhuang.site') {
      const httpsUrl = new URL(request.url);
      httpsUrl.protocol = 'https:';
      return new Response(null, {
        status: 301,
        headers: {
          Location: httpsUrl.toString(),
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    if (!pathname.startsWith('/api/')) {
      const assetRes = await env.ASSETS.fetch(request);
      const secHeaders = new Headers(assetRes.headers);
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
        if (!secHeaders.has(k)) secHeaders.set(k, v);
      }
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers: secHeaders,
      });
    }

    try {
      // === HEALTH ===
      if (pathname === '/api/health' && request.method === 'GET') {
        const probe = await env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>();
        return jsonResponse({
          ok: probe?.ok === 1,
          storage: 'cloudflare-d1',
          lineConfigured: Boolean(env.LINE_CHANNEL_ID && env.LINE_CHANNEL_SECRET),
          geminiConfigured: Boolean(env.GEMINI_API_KEY),
          ecpayConfigured: Boolean(
            env.ECPAY_MERCHANT_ID && env.ECPAY_HASH_KEY && env.ECPAY_HASH_IV
          ),
        });
      }

      // === ECPAY ATM / CVS VIRTUAL ACCOUNT INFO NOTIFY (PaymentInfoURL — NEVER activates!) ===
      if (pathname === '/api/payments/ecpay/payment-info' && request.method === 'POST') {
        if (!env.ECPAY_MERCHANT_ID || !env.ECPAY_HASH_KEY || !env.ECPAY_HASH_IV) {
          return new Response('0|Unconfigured', { status: 500 });
        }
        const formData = await request.formData();
        const params: Record<string, string> = {};
        for (const [k, v] of formData.entries()) {
          params[k] = typeof v === 'string' ? v : '';
        }
        if ((params.MerchantID || '').trim() !== env.ECPAY_MERCHANT_ID.trim()) {
          return new Response('0|MerchantID Error', { status: 400 });
        }
        const receivedMac = (params.CheckMacValue || '').toUpperCase();
        const expectedMac = await computeEcpayCheckMacValue(
          params,
          env.ECPAY_HASH_KEY,
          env.ECPAY_HASH_IV
        );
        if (!receivedMac || !timingSafeEqualStr(receivedMac, expectedMac)) {
          return new Response('0|CheckMacValue Error', { status: 400 });
        }

        const tradeNo = (params.MerchantTradeNo || '').trim();
        const rtnCode = (params.RtnCode || '').trim();
        if (tradeNo && (rtnCode === '2' || rtnCode === '10100073')) {
          const ord = await env.DB.prepare(
            `SELECT user_id, fulfilled FROM orders WHERE merchant_trade_no = ?1`
          )
            .bind(tradeNo)
            .first<{ user_id: string; fulfilled: number }>();
          if (ord && ord.fulfilled === 0) {
            const now = new Date().toISOString();
            const bankCode = (params.BankCode || '').trim().slice(0, 16);
            const vAccount = (params.vAccount || '').trim().slice(0, 32);
            const paymentNo = (params.PaymentNo || '').trim().slice(0, 32);
            const expireDate = (params.ExpireDate || '').trim().slice(0, 32);
            const payType = (params.PaymentType || 'ATM').trim().slice(0, 40);
            try {
              await env.DB.batch([
                env.DB.prepare(
                  `UPDATE orders SET payment_type = CASE WHEN payment_type = '' THEN ?1 ELSE payment_type END WHERE merchant_trade_no = ?2`
                ).bind(payType, tradeNo),
                env.DB.prepare(
                  `INSERT INTO order_transfer_meta (merchant_trade_no, user_id, transfer_state, bank_code, v_account, payment_no, expire_date, updated_at)
                   VALUES (?1, ?2, 'awaiting_transfer', ?3, ?4, ?5, ?6, ?7)
                   ON CONFLICT(merchant_trade_no) DO UPDATE SET
                     transfer_state = CASE WHEN transfer_state IN ('paid_auto','paid_manual','verifying','manual_review') THEN transfer_state ELSE 'awaiting_transfer' END,
                     bank_code = ?3,
                     v_account = ?4,
                     payment_no = ?5,
                     expire_date = ?6,
                     updated_at = ?7`
                ).bind(tradeNo, ord.user_id, bankCode, vAccount, paymentNo, expireDate, now),
              ]);
            } catch {
              // ignore if migration 0017 not yet applied
            }
          }
        }
        return new Response('1|OK', {
          status: 200,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }

      // === ECPAY SERVER-TO-SERVER PAYMENT NOTIFY (ReturnURL — SOLE automatic activation source!) ===
      if (pathname === '/api/payments/ecpay/notify' && request.method === 'POST') {
        if (!env.ECPAY_MERCHANT_ID || !env.ECPAY_HASH_KEY || !env.ECPAY_HASH_IV) {
          return new Response('0|Unconfigured', { status: 500 });
        }
        const formData = await request.formData();
        const params: Record<string, string> = {};
        for (const [k, v] of formData.entries()) {
          params[k] = typeof v === 'string' ? v : '';
        }
        if ((params.MerchantID || '').trim() !== env.ECPAY_MERCHANT_ID.trim()) {
          console.error(JSON.stringify({ event: 'ecpay_notify_merchant_mismatch' }));
          return new Response('0|MerchantID Error', { status: 400 });
        }
        const receivedMac = (params.CheckMacValue || '').toUpperCase();
        const expectedMac = await computeEcpayCheckMacValue(
          params,
          env.ECPAY_HASH_KEY,
          env.ECPAY_HASH_IV
        );
        if (!receivedMac || !timingSafeEqualStr(receivedMac, expectedMac)) {
          console.error(JSON.stringify({ event: 'ecpay_notify_mac_mismatch' }));
          return new Response('0|CheckMacValue Error', { status: 400 });
        }

        const tradeNo = (params.MerchantTradeNo || '').trim();
        const ecpayTradeNo = (params.TradeNo || '').trim();
        const rtnCode = (params.RtnCode || '').trim();
        const payType = (params.PaymentType || '').trim();
        const tradeAmtNum = Number(params.TradeAmt || '');
        const safeRawPayload = {
          MerchantTradeNo: tradeNo,
          TradeNo: ecpayTradeNo,
          RtnCode: rtnCode,
          RtnMsg: params.RtnMsg || '',
          TradeAmt: params.TradeAmt || '',
          PaymentType: payType,
          PaymentDate: params.PaymentDate || '',
          SimulatePaid: params.SimulatePaid || '',
        };

        console.log(
          JSON.stringify({
            event: 'ecpay_notify_received',
            tradeNo,
            rtnCode,
            paymentType: payType,
            tradeAmt: params.TradeAmt || '',
          })
        );

        if (rtnCode === '1' && tradeNo) {
          const ord = await env.DB.prepare(
            `SELECT merchant_trade_no, user_id, product_type, amount, chart_id, status, fulfilled, ecpay_trade_no
             FROM orders WHERE merchant_trade_no = ?1`
          )
            .bind(tradeNo)
            .first<{
              merchant_trade_no: string;
              user_id: string;
              product_type: string;
              amount: number;
              chart_id: string;
              status: string;
              fulfilled: number;
              ecpay_trade_no: string;
            }>();

          // 1. Order not found -> Manual review queue (never discard!)
          if (!ord) {
            await enqueueManualOrderReview(env, {
              merchantTradeNo: tradeNo,
              ecpayTradeNo,
              reason: 'order_not_found',
              receivedAmount: Number.isFinite(tradeAmtNum) ? Math.round(tradeAmtNum) : null,
              paymentType: payType,
              rawPayload: safeRawPayload,
            });
            return new Response('1|OK', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
          }

          // 2. Amount mismatch -> Manual review queue (do NOT auto-activate!)
          if (!Number.isFinite(tradeAmtNum) || Math.round(tradeAmtNum) !== ord.amount) {
            await enqueueManualOrderReview(env, {
              merchantTradeNo: tradeNo,
              ecpayTradeNo,
              userId: ord.user_id,
              reason: 'amount_mismatch',
              expectedAmount: ord.amount,
              receivedAmount: Number.isFinite(tradeAmtNum) ? Math.round(tradeAmtNum) : null,
              paymentType: payType,
              rawPayload: safeRawPayload,
            });
            return new Response('1|OK', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
          }

          // 3. Duplicate payment with a DIFFERENT ECPay TradeNo on already-fulfilled order -> Manual review queue
          if (ord.fulfilled === 1) {
            if (ord.ecpay_trade_no && ecpayTradeNo && ord.ecpay_trade_no !== ecpayTradeNo) {
              await enqueueManualOrderReview(env, {
                merchantTradeNo: tradeNo,
                ecpayTradeNo,
                userId: ord.user_id,
                reason: 'duplicate_payment',
                expectedAmount: ord.amount,
                receivedAmount: Math.round(tradeAmtNum),
                paymentType: payType,
                rawPayload: safeRawPayload,
              });
            }
            return new Response('1|OK', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
          }

          // 4. Late payment after expiry/cancellation -> Manual review queue (never auto-activate)
          let metaExpire = '';
          let metaState = '';
          try {
            const m = await env.DB.prepare(
              `SELECT transfer_state, expire_date FROM order_transfer_meta WHERE merchant_trade_no = ?1`
            )
              .bind(tradeNo)
              .first<{ transfer_state: string; expire_date: string }>();
            metaExpire = m?.expire_date || '';
            metaState = m?.transfer_state || '';
          } catch {
            // ignore
          }
          if (
            ord.status === 'expired' ||
            ord.status === 'cancelled' ||
            metaState === 'expired' ||
            metaState === 'invalid' ||
            (metaExpire && isExpireDatePassed(metaExpire))
          ) {
            await enqueueManualOrderReview(env, {
              merchantTradeNo: tradeNo,
              ecpayTradeNo,
              userId: ord.user_id,
              reason: 'late_payment',
              expectedAmount: ord.amount,
              receivedAmount: Math.round(tradeAmtNum),
              paymentType: payType,
              rawPayload: safeRawPayload,
            });
            return new Response('1|OK', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
          }

          // 5. Consult booking slot already passed -> Manual review queue (per Section 5)
          if ((ord.product_type === 'consult_deposit' || ord.product_type === 'consult_fee') && ord.chart_id) {
            try {
              const bkSlot = await env.DB.prepare(
                `SELECT s.slot_date, s.start_time FROM consult_bookings b
                 LEFT JOIN consult_slots s ON s.id = b.slot_id WHERE b.id = ?1`
              )
                .bind(ord.chart_id)
                .first<{ slot_date: string | null; start_time: string | null }>();
              if (bkSlot?.slot_date && bkSlot?.start_time) {
                const slotMs = Date.parse(`${bkSlot.slot_date}T${bkSlot.start_time}:00+08:00`);
                if (Number.isFinite(slotMs) && Date.now() > slotMs) {
                  await enqueueManualOrderReview(env, {
                    merchantTradeNo: tradeNo,
                    ecpayTradeNo,
                    userId: ord.user_id,
                    reason: 'consult_slot_passed',
                    expectedAmount: ord.amount,
                    receivedAmount: Math.round(tradeAmtNum),
                    paymentType: payType,
                    rawPayload: safeRawPayload,
                  });
                  return new Response('1|OK', {
                    status: 200,
                    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
                  });
                }
              }
            } catch {
              // ignore
            }
          }

          // 6. Prevent two different orders from double-activating the same chart for life_report/love_report
          if (
            (ord.product_type === 'life_report' || ord.product_type === 'love_report') &&
            ord.chart_id &&
            ord.chart_id !== SAMPLE_CHART_ID
          ) {
            const otherPaid = await env.DB.prepare(
              `SELECT merchant_trade_no FROM orders
               WHERE user_id = ?1 AND product_type = ?2 AND chart_id = ?3 AND fulfilled = 1 AND merchant_trade_no != ?4
               LIMIT 1`
            )
              .bind(ord.user_id, ord.product_type, ord.chart_id, tradeNo)
              .first<{ merchant_trade_no: string }>();
            if (otherPaid) {
              await enqueueManualOrderReview(env, {
                merchantTradeNo: tradeNo,
                ecpayTradeNo,
                userId: ord.user_id,
                reason: 'duplicate_payment',
                expectedAmount: ord.amount,
                receivedAmount: Math.round(tradeAmtNum),
                paymentType: payType,
                rawPayload: { ...safeRawPayload, alreadyFulfilledBy: otherPaid.merchant_trade_no },
              });
              return new Response('1|OK', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
            }
          }

          // All validations passed -> Fulfill atomically (idempotent!)
          const paymentDate = parseEcpayDateTaipei(params.PaymentDate || '') || new Date();
          const res = await fulfillPaidEcpayOrder(env, tradeNo, ecpayTradeNo, payType, params.TradeAmt, {
            activationMethod: 'auto',
            paymentDate,
          });
          if (!res.ok) {
            return new Response(`0|${res.reason || 'Fulfill Error'}`, { status: 400 });
          }
        } else if (tradeNo && rtnCode !== '2' && rtnCode !== '10100073') {
          // Do NOT delete order or chart; mark failed/expired cleanly
          await env.DB.prepare(
            `UPDATE orders SET status = 'failed' WHERE merchant_trade_no = ?1 AND status = 'pending'`
          )
            .bind(tradeNo)
            .run();
        }
        return new Response('1|OK', {
          status: 200,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }

      // === ECPAY BROWSER REDIRECT RESULT (OrderResultURL — Display ONLY, ReturnURL is sole activation source!) ===
      if (pathname === '/api/payments/ecpay/result' && request.method === 'POST') {
        if (!env.ECPAY_MERCHANT_ID || !env.ECPAY_HASH_KEY || !env.ECPAY_HASH_IV) {
          return Response.redirect(`${url.origin}/?payment=error`, 303);
        }
        const formData = await request.formData();
        const params: Record<string, string> = {};
        for (const [k, v] of formData.entries()) {
          params[k] = typeof v === 'string' ? v : '';
        }
        if ((params.MerchantID || '').trim() !== env.ECPAY_MERCHANT_ID.trim()) {
          return Response.redirect(`${url.origin}/?payment=merchant_error`, 303);
        }
        const receivedMac = (params.CheckMacValue || '').toUpperCase();
        const expectedMac = await computeEcpayCheckMacValue(
          params,
          env.ECPAY_HASH_KEY,
          env.ECPAY_HASH_IV
        );
        const tradeNo = (params.MerchantTradeNo || '').trim();
        if (!receivedMac || !timingSafeEqualStr(receivedMac, expectedMac)) {
          return Response.redirect(`${url.origin}/?payment=mac_error`, 303);
        }

        if (tradeNo) {
          const ord = await env.DB.prepare(
            `SELECT product_type, fulfilled FROM orders WHERE merchant_trade_no = ?1`
          )
            .bind(tradeNo)
            .first<{ product_type: string; fulfilled: number }>();
          if (ord?.fulfilled === 1) {
            return Response.redirect(
              `${url.origin}/?payment=success&product=${encodeURIComponent(ord.product_type)}&order=${encodeURIComponent(tradeNo)}`,
              303
            );
          }
          if (params.RtnCode === '1') {
            return Response.redirect(
              `${url.origin}/?payment=verifying&product=${encodeURIComponent(ord?.product_type || '')}&order=${encodeURIComponent(tradeNo)}`,
              303
            );
          }
        }
        return Response.redirect(
          `${url.origin}/?payment=pending&order=${encodeURIComponent(tradeNo)}`,
          303
        );
      }

      // === BACKEND GEMINI AI: QUICK CHESS 3-LAYER READING (Requires valid LINE session) ===
      if (pathname === '/api/ai/quick-chess' && request.method === 'POST') {
        const sessionUser = await getCurrentUser(request, env);
        if (!sessionUser) {
          return jsonResponse(
            { ok: false, requireLogin: true, error: '請先用 LINE 登入後再進行象棋單卦解盤' },
            401
          );
        }
        if (!env.GEMINI_API_KEY) {
          return jsonResponse({ ok: false, fallback: true, reason: 'unconfigured' }, 200);
        }
        const body = (await request.json()) as {
          topic?: string;
          pieces?: Array<{ character: string; isRed: boolean }>;
          gains?: number;
          losses?: number;
          mySideIsRed?: boolean;
          formations?: Array<{ name: string; description: string }>;
        };

        const topic = (body.topic || '心中所問之事').trim().slice(0, 300);
        const pieces = (body.pieces || []).slice(0, 5);
        const pieceDesc =
          pieces.length >= 5
            ? `中（自己）：${pieces[0].isRed ? '紅' : '黑'}${pieces[0].character}、左：${pieces[1].isRed ? '紅' : '黑'}${pieces[1].character}、右：${pieces[2].isRed ? '紅' : '黑'}${pieces[2].character}、上：${pieces[3].isRed ? '紅' : '黑'}${pieces[3].character}、下：${pieces[4].isRed ? '紅' : '黑'}${pieces[4].character}`
            : '';
        const formationRules = (body.formations || [])
          .slice(0, 12)
          .map((f) => `- ${String(f.name || '').slice(0, 40)}：${String(f.description || '').slice(0, 160)}`)
          .join('\n');

        const prompt = `你是「天心仙姑」（玉盈），台灣暗黑宮廟美學風格的象棋卜卦與八字命理師。你的核心理念是「看見因，走出局；以棋問道，以心觀象」。
說話風格：不笑、冷靜銳利、直擊人心、把命理格局翻成貼近現代生活的真實情境，毒舌直白但骨子裡護短慈悲。絕對不要照抄或背誦格局原文說明，而是消化格局意涵後，直接對準使用者的問題講出他的處境。

【使用者提問】
${topic}

【象棋五顆十字卦象】
${pieceDesc}
我方顏色：${body.mySideIsRed ? '紅方' : '黑方'}
收穫分數：${body.gains ?? 0} 分 ／ 付出分數：${body.losses ?? 0} 分

【成立格局與內部參考原典（僅供你理解，嚴禁照抄原文）】
${formationRules || '無特殊格局（穩健平局）'}

請以繁體中文回傳嚴格 JSON 格式，欄位如下（注意：**situationHeadline 與 situationParagraphs 第一段必須先給出明確的一句話結論，直接回答使用者的問題——適合／不適合／建議時機／判斷條件；若問題提到時間點如「明年」「今年」「三個月」，第一段必須明確點出該時間點，切勿只談個性或人緣**）：
{
  "situationHeadline": "【直接結論】一句 28 字內直斷標題，必須直接回答使用者問的問題與時間點（適合／不適合／有條件可行）",
  "situationParagraphs": ["第1段（最重要）：第一句直接給明確結論、建議時機與判斷條件，必須呼應使用者問題裡的時間點與核心訴求（約90-120字）", "第2段：結合中央主棋、外圍四棋與收穫付出比，展開說明為什麼這樣判斷（約90-120字）"],
  "icebergTitle": "冰山下的真正問題（一句15字內副標）",
  "icebergParagraphs": ["第1段：深挖使用者沒說出口的深層恐懼、執念或潛意識卡點（約90-120字）", "第2段：點破為什麼這座冰山讓他反覆卡在類似處境（約80-110字）"],
  "remedySteps": [
    { "stepLabel": "第一步｜先破冰山下的心結", "text": "針對上面點出的冰山根源，給出直擊心態的具體轉念與做法（約70-100字）" },
    { "stepLabel": "第二步｜針對此事的實戰出手", "text": "針對使用者的具體問題，結合棋局攻守給出明確行動策略（約70-100字）" },
    { "stepLabel": "第三步｜未來 14 天立刻執行的破局點", "text": "一個具體、馬上能做、能改寫局勢的小行動（約60-90字）" }
  ]
}`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
            env.GEMINI_API_KEY
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.85,
              },
            }),
          }
        );

        if (!geminiRes.ok) {
          console.error(JSON.stringify({ event: 'gemini_quick_error', status: geminiRes.status }));
          return jsonResponse({ ok: false, fallback: true }, 200);
        }

        const gData = (await geminiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = gData.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) return jsonResponse({ ok: false, fallback: true }, 200);

        const reading = JSON.parse(rawText);
        console.log(JSON.stringify({ event: 'gemini_quick_success', topic }));
        return jsonResponse({ ok: true, reading });
      }

      // === BACKEND GEMINI AI: 4-CHAPTER DUAL LIFE REPORT (Requires valid LINE session) ===
      if (pathname === '/api/ai/life-report' && request.method === 'POST') {
        const sessionUser = await getSessionUser(request, env);
        if (!sessionUser) {
          return jsonResponse(
            { ok: false, requireLogin: true, error: '請先用 LINE 登入後再開始排盤' },
            401
          );
        }
        if (!env.GEMINI_API_KEY) {
          return jsonResponse({ ok: false, fallback: true, reason: 'unconfigured' }, 200);
        }

        const body = (await request.json()) as {
          name: string;
          gender: string;
          focusArea: string;
          worryNote: string;
          revealSensitiveWarnings?: boolean;
          baziSummary: string;
          chessStagesSummary: string;
        };

        const prompt = `你是「天心仙姑」（玉盈），台灣暗黑宮廟美學風格的「八字先天命盤 × 象棋卜卦 32 支終身命盤」雙盤對照命理師。
說話風格：不笑、冷靜銳利、句句直擊人心、像在神壇對面跟善信一對一深度對話（類似韓國緊緊八字的電影故事感）。嚴禁照抄或堆砌教科書名詞，要把八字＋象棋棋子＋格局原典完全消化後，寫成讓人起雞皮疙瘩的真實生命劇情。

【善信資料】
稱呼：${body.name}（${body.gender === 'female' ? '女' : '男'}）
最在意領域：${body.focusArea}
善信親筆寫下的心事：${body.worryNote || '（未填寫）'}
感情關卡與人生提醒：請直接溫和指出感情磨合與人生關卡重點，並給予具體可行的化解方式。

【真實八字四柱排盤數據】
${body.baziSummary}

【真實 32 顆八格象棋命盤數據（含內部格局原典，僅供你消化，嚴禁照抄）】
${body.chessStagesSummary}

請為這四個章節生成高度客製化、充滿生活畫面感與心理張力的深度內容，並嚴格遵守：**四個章節的 iceberg（冰山下的問題）與 remedies（破解之法）必須切入完全不同的生活維度（ch1 自我認同與面具、ch2 金錢配得感與事業價值、ch3 親密依附與情感恐懼、ch4 後半生控制欲與放下），絕不可出現重複句型**。以嚴格 JSON 回傳（繁體中文）：
{
  "ch1": {
    "lateNightStory": "約140-180字，描寫善信深夜最真實、從不對外人說的內心場景（結合日主、主格十神、總格主棋與心事）",
    "deepDrama": "約160-200字，融合八字主格與象棋總格、學習格(11-20歲)，寫出他怎麼養成現在的防衛與消耗模式",
    "warnings": ["具體注意事項1（約45字）", "具體注意事項2（約45字）", "具體注意事項3（約45字）"],
    "iceberg": "約130-160字，直戳第一章冰山下的真正心理卡點與深層恐懼",
    "remedies": ["直接對應冰山問題的破解法1（約55字）", "破解法2（約55字）", "破解法3（約55字）"]
  },
  "ch2": {
    "wealthDrama": "約160-200字，結合八字財運與象棋事業格(31-40歲)棋子與收穫付出比，寫出他在職場與賺錢上最真實的劇本與卡關畫面（嚴禁混入感情段落）",
    "warnings": ["財運與職場注意事項1", "注意事項2", "注意事項3"],
    "iceberg": "約130-160字，深挖他財富與事業冰山下的真正信念卡點",
    "remedies": ["針對冰山根源的生財破解法1", "破解法2", "破解法3"]
  },
  "ch3": {
    "loveDrama": "約160-200字，結合八字夫妻宮與象棋情感格(21-30歲)棋子與格局，寫出他在感情與人際裡反覆重演的真實互動劇本",
    "warnings": ["感情與人際注意事項1", "注意事項2", "注意事項3"],
    "iceberg": "約130-160字，深挖他在親密關係冰山下的真正渴望與恐懼",
    "remedies": ["針對冰山根源的感情破解法1", "破解法2", "破解法3"]
  },
  "ch4": {
    "secondHalfDrama": "約180-220字，串聯 41-50、51-60、61-70、71-80 歲四格棋局與八字後半生大運，寫出他後半生從轉折到收割的電影式生命劇本",
    "iceberg": "約120-150字，點破他後半生最需要放下的執念（冰山下的大課題）",
    "remedies": ["終極破局與用神調頻建議1", "建議2", "建議3"]
  }
}`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
            env.GEMINI_API_KEY
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.85,
              },
            }),
          }
        );

        if (!geminiRes.ok) {
          console.error(JSON.stringify({ event: 'gemini_report_error', status: geminiRes.status }));
          return jsonResponse({ ok: false, fallback: true }, 200);
        }

        const gData = (await geminiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = gData.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) return jsonResponse({ ok: false, fallback: true }, 200);

        const aiNarrative = JSON.parse(rawText);
        console.log(JSON.stringify({ event: 'gemini_report_success', name: body.name }));
        return jsonResponse({ ok: true, narrative: aiNarrative });
      }

      // === PUBLIC COUPON VALIDATE & FREE REDEEM (Original NT$2000 -> Online NT$680) ===
      if (pathname === '/api/coupons/validate' && request.method === 'POST') {
        const body = (await request.json()) as { code?: string };
        const code = (body.code || '').trim().toUpperCase();
        if (!code) {
          return jsonResponse({ ok: false, error: '請輸入優惠碼' }, 400);
        }
        const row = await env.DB.prepare(
          `SELECT code, label, final_price, max_uses, max_uses_per_user, used_count, is_active
           FROM coupons WHERE code = ?1`
        )
          .bind(code)
          .first<{
            code: string;
            label: string;
            final_price: number;
            max_uses: number;
            max_uses_per_user: number;
            used_count: number;
            is_active: number;
          }>();

        if (!row || row.is_active !== 1) {
          return jsonResponse({ ok: false, error: '優惠碼無效或已停用，請確認大小寫與拼字' }, 404);
        }
        if (row.max_uses > 0 && row.used_count >= row.max_uses) {
          return jsonResponse({ ok: false, error: '此優惠碼已達使用上限' }, 410);
        }

        const currentUser = await getCurrentUser(request, env);
        if (row.max_uses_per_user > 0 && currentUser) {
          const usedRow = await env.DB.prepare(
            `SELECT COUNT(*) AS cnt FROM coupon_redemptions WHERE code = ?1 AND line_user_id = ?2`
          )
            .bind(row.code, currentUser.id)
            .first<{ cnt: number }>();
          if ((usedRow?.cnt ?? 0) >= row.max_uses_per_user) {
            return jsonResponse(
              {
                ok: false,
                error: `此優惠碼每個 LINE 帳號限用 ${row.max_uses_per_user} 次，您已經使用過囉！`,
              },
              409
            );
          }
        }

        const priceInfo = getLifeReportPriceInfo();
        return jsonResponse({
          ok: true,
          code: row.code,
          label: row.label,
          originalPrice: priceInfo.originalPrice,
          onlinePrice: priceInfo.currentPrice,
          finalPrice: Math.min(priceInfo.currentPrice, row.final_price),
          maxUsesPerUser: row.max_uses_per_user,
        });
      }

      if (pathname === '/api/coupons/redeem' && request.method === 'POST') {
        const body = (await request.json()) as { code?: string };
        const code = (body.code || '').trim().toUpperCase();
        if (!code) {
          return jsonResponse({ ok: false, error: '請輸入優惠碼' }, 400);
        }
        const row = await env.DB.prepare(
          `SELECT code, final_price, max_uses, max_uses_per_user, used_count, is_active FROM coupons WHERE code = ?1`
        )
          .bind(code)
          .first<{
            code: string;
            final_price: number;
            max_uses: number;
            max_uses_per_user: number;
            used_count: number;
            is_active: number;
          }>();

        if (!row || row.is_active !== 1) {
          return jsonResponse({ ok: false, error: '優惠碼無效或已停用' }, 404);
        }
        if (row.final_price !== 0) {
          return jsonResponse({ ok: false, error: '此優惠碼需搭配線上結帳使用' }, 400);
        }
        if (row.max_uses > 0 && row.used_count >= row.max_uses) {
          return jsonResponse({ ok: false, error: '此優惠碼已達使用上限' }, 410);
        }

        const currentUser = await getCurrentUser(request, env);
        if (row.max_uses_per_user > 0) {
          if (!currentUser) {
            return jsonResponse(
              {
                ok: false,
                requireLogin: true,
                error: `此優惠碼每個 LINE 帳號限用 ${row.max_uses_per_user} 次，請先於上方登入 LINE 帳號再啟封`,
              },
              401
            );
          }
          const usedRow = await env.DB.prepare(
            `SELECT COUNT(*) AS cnt FROM coupon_redemptions WHERE code = ?1 AND line_user_id = ?2`
          )
            .bind(row.code, currentUser.id)
            .first<{ cnt: number }>();
          if ((usedRow?.cnt ?? 0) >= row.max_uses_per_user) {
            return jsonResponse(
              {
                ok: false,
                error: `此優惠碼每個 LINE 帳號限用 ${row.max_uses_per_user} 次，您已經使用過囉！`,
              },
              409
            );
          }
        }

        const upd = await env.DB.prepare(
          `UPDATE coupons
           SET used_count = used_count + 1
           WHERE code = ?1 AND is_active = 1 AND (max_uses = 0 OR used_count < max_uses)`
        )
          .bind(code)
          .run();

        if ((upd.meta?.changes ?? 0) === 0) {
          return jsonResponse({ ok: false, error: '此優惠碼已達使用上限' }, 410);
        }

        if (currentUser) {
          await env.DB.prepare(
            `INSERT INTO coupon_redemptions (code, line_user_id, order_trade_no, created_at)
             VALUES (?1, ?2, 'FREE', ?3)`
          )
            .bind(code, currentUser.id, new Date().toISOString())
            .run();
        }

        console.log(
          JSON.stringify({ event: 'coupon_redeemed_free', code, userId: currentUser?.id || '' })
        );
        return jsonResponse({ ok: true, code, finalPrice: 0 });
      }

      // === PUBLIC REVIEWS (Latest 10 approved reviews for Home landing) ===
      if (pathname === '/api/reviews' && request.method === 'GET') {
        try {
          const rows = await env.DB.prepare(
            `SELECT id, display_name_masked, city, day_master_tag, source_type, rating, content, created_at, reviewed_at
             FROM reviews
             WHERE status = 'approved'
             ORDER BY COALESCE(NULLIF(reviewed_at, ''), created_at) DESC
             LIMIT 10`
          ).all<{
            id: string;
            display_name_masked: string;
            city: string;
            day_master_tag: string;
            source_type: string;
            rating: number;
            content: string;
            created_at: string;
            reviewed_at: string;
          }>();

          const countRow = await env.DB.prepare(
            `SELECT COUNT(*) AS cnt, AVG(rating) AS avg_rating FROM reviews WHERE status = 'approved'`
          ).first<{ cnt: number; avg_rating: number | null }>();

          return jsonResponse({
            items: (rows.results || []).map((r) => ({
              id: r.id,
              displayNameMasked: r.display_name_masked,
              city: r.city,
              dayMasterTag: r.day_master_tag,
              sourceType: r.source_type,
              rating: r.rating,
              content: r.content,
              createdAt: r.created_at,
            })),
            totalApproved: countRow?.cnt ?? 0,
            avgRating: countRow?.avg_rating ? Number(countRow.avg_rating.toFixed(1)) : 5.0,
          });
        } catch {
          return jsonResponse({ items: [], totalApproved: 0, avgRating: 5.0 });
        }
      }

      // === LINE AUTH ===
      if (pathname === '/api/auth/me' && request.method === 'GET') {
        const user = await getCurrentUser(request, env);
        let tickets = 0;
        if (user) {
          try {
            const row = await env.DB.prepare(
              `SELECT quick_chess_tickets FROM users WHERE line_user_id = ?1`
            )
              .bind(user.id)
              .first<{ quick_chess_tickets: number }>();
            tickets = row?.quick_chess_tickets ?? 0;
          } catch {
            tickets = 0;
          }
        }
        return jsonResponse({
          authenticated: Boolean(user),
          user,
          lineConfigured: Boolean(env.LINE_CHANNEL_ID && env.LINE_CHANNEL_SECRET),
          tickets,
          isAdmin: user ? isAdminUser(user.id, env) : false,
        });
      }

      if (pathname === '/api/auth/line/login' && request.method === 'GET') {
        const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
        const canonicalOrigin = isLocal ? url.origin : 'https://bazi.yuhuang.site';
        const returnTo = sanitizeReturnPath(url.searchParams.get('returnTo'));
        if (!isLocal && url.origin !== canonicalOrigin) {
          const hop = new URL(`${canonicalOrigin}/api/auth/line/login`);
          if (returnTo !== '/') hop.searchParams.set('returnTo', returnTo);
          return Response.redirect(hop.toString(), 302);
        }
        if (!env.LINE_CHANNEL_ID || !env.LINE_CHANNEL_SECRET) {
          return Response.redirect(`${canonicalOrigin}/?login=unconfigured`, 302);
        }
        const stateBytes = new Uint8Array(16);
        crypto.getRandomValues(stateBytes);
        const state = toBase64Url(stateBytes);
        const redirectUri = `${canonicalOrigin}/api/auth/line/callback`;

        const authUrl = new URL('https://access.line.me/oauth2/v2.1/authorize');
        authUrl.searchParams.set('response_type', 'code');
        authUrl.searchParams.set('client_id', env.LINE_CHANNEL_ID);
        authUrl.searchParams.set('redirect_uri', redirectUri);
        authUrl.searchParams.set('state', state);
        authUrl.searchParams.set('scope', 'profile openid');

        console.log(
          JSON.stringify({ event: 'line_login_start', origin: url.origin, redirectUri, returnTo })
        );

        const loginHeaders = new Headers();
        loginHeaders.set('Location', authUrl.toString());
        loginHeaders.append(
          'Set-Cookie',
          `${STATE_COOKIE}=${encodeURIComponent(state)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`
        );
        loginHeaders.append(
          'Set-Cookie',
          `${RETURN_TO_COOKIE}=${encodeURIComponent(returnTo)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`
        );

        return new Response(null, {
          status: 302,
          headers: loginHeaders,
        });
      }

      if (pathname === '/api/auth/line/callback' && request.method === 'GET') {
        const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
        const canonicalOrigin = isLocal ? url.origin : 'https://bazi.yuhuang.site';
        const code = url.searchParams.get('code');
        const state = url.searchParams.get('state');
        const cookies = parseCookies(request.headers.get('Cookie'));
        const returnTo = sanitizeReturnPath(
          cookies[RETURN_TO_COOKIE] ? decodeURIComponent(cookies[RETURN_TO_COOKIE]) : '/'
        );

        if (!code || !state || state !== cookies[STATE_COOKIE]) {
          const errDest = new URL(returnTo, canonicalOrigin);
          errDest.searchParams.set('login', 'state_error');
          return Response.redirect(errDest.toString(), 302);
        }
        if (!env.LINE_CHANNEL_ID || !env.LINE_CHANNEL_SECRET) {
          return Response.redirect(`${canonicalOrigin}/?login=unconfigured`, 302);
        }

        const redirectUri = `${canonicalOrigin}/api/auth/line/callback`;
        const tokenRes = await fetch('https://api.line.me/oauth2/v2.1/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            client_id: env.LINE_CHANNEL_ID,
            client_secret: env.LINE_CHANNEL_SECRET,
          }),
        });

        if (!tokenRes.ok) {
          console.error(JSON.stringify({ event: 'line_token_error', status: tokenRes.status }));
          return Response.redirect(`${url.origin}/?login=token_error`, 302);
        }

        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenData.access_token) {
          return Response.redirect(`${url.origin}/?login=token_error`, 302);
        }

        const profileRes = await fetch('https://api.line.me/v2/profile', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (!profileRes.ok) {
          return Response.redirect(`${url.origin}/?login=profile_error`, 302);
        }

        const profile = (await profileRes.json()) as {
          userId: string;
          displayName: string;
          pictureUrl?: string;
        };

        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO users (line_user_id, display_name, picture_url, email, quick_chess_tickets, created_at, last_login_at)
           VALUES (?1, ?2, ?3, '', 1, ?4, ?4)
           ON CONFLICT(line_user_id) DO UPDATE SET
             display_name = excluded.display_name,
             picture_url = excluded.picture_url,
             last_login_at = excluded.last_login_at`
        )
          .bind(profile.userId, profile.displayName || 'LINE 善信', profile.pictureUrl || '', now)
          .run();

        const sessionUser: SessionUser = {
          id: profile.userId,
          displayName: profile.displayName || 'LINE 善信',
          pictureUrl: profile.pictureUrl || '',
        };
        const sessionToken = await createSessionToken(sessionUser, getSessionSecret(env, url.hostname));

        const successDest = new URL(returnTo, canonicalOrigin);
        successDest.searchParams.set('login', 'success');

        const headers = new Headers();
        headers.set('Location', successDest.toString());
        headers.append(
          'Set-Cookie',
          `${SESSION_COOKIE}=${encodeURIComponent(sessionToken)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SEC}`
        );
        headers.append(
          'Set-Cookie',
          `${STATE_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
        );
        headers.append(
          'Set-Cookie',
          `${RETURN_TO_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
        );

        console.log(
          JSON.stringify({ event: 'line_login_success', userId: profile.userId, returnTo })
        );
        return new Response(null, { status: 302, headers });
      }

      // === PUBLIC 1-ON-1 CONSULTATION ROUTES & LINE OA WEBHOOK ===
      const publicConsultRes = await handleConsultPublicRoutes(request, env, pathname);
      if (publicConsultRes) return publicConsultRes;

      if (pathname === '/api/auth/logout' && request.method === 'POST') {
        return jsonResponse(
          { ok: true },
          200,
          {
            'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`,
          }
        );
      }

      // === ALL DATA ENDPOINTS BELOW REQUIRE LOGGED-IN LINE USER FOR STRICT ISOLATION ===
      const user = await getCurrentUser(request, env);
      if (!user) {
        return jsonResponse({ error: 'Unauthorized', requireLogin: true, items: [] }, 401);
      }

      // === AUTHENTICATED & ADMIN 1-ON-1 CONSULTATION ROUTES ===
      const authConsultRes = await handleConsultAuthRoutes(
        request,
        env,
        pathname,
        user,
        isAdminUser(user.id, env)
      );
      if (authConsultRes) return authConsultRes;

      // === REPORTS (Scoped strictly to user.id) ===
      if (pathname === '/api/reports' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT payload_json FROM reports WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 100`
        )
          .bind(user.id)
          .all<{ payload_json: string }>();

        const items = (rows.results || []).map((r) => JSON.parse(r.payload_json));
        return jsonResponse({ items });
      }

      if (pathname === '/api/reports' && request.method === 'POST') {
        const report = (await request.json()) as {
          id?: string;
          createdAt?: string;
          input?: { email?: string; name?: string };
          chart?: { dayMaster?: string; dayMasterWuxing?: string };
        };
        if (!report?.id) return jsonResponse({ error: 'Missing report id' }, 400);

        const existingOwner = await env.DB.prepare(`SELECT user_id FROM reports WHERE id = ?1`)
          .bind(report.id)
          .first<{ user_id: string }>();
        if (existingOwner && existingOwner.user_id !== user.id) {
          return jsonResponse({ ok: false, error: '無權覆寫其他帳號的命盤資料' }, 403);
        }

        const upsertRes = await env.DB.prepare(
          `INSERT INTO reports (id, user_id, user_email, owner_name, day_master, payload_json, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
           ON CONFLICT(id) DO UPDATE SET
             user_email = excluded.user_email,
             owner_name = excluded.owner_name,
             day_master = excluded.day_master,
             payload_json = excluded.payload_json,
             created_at = excluded.created_at
           WHERE reports.user_id = excluded.user_id`
        )
          .bind(
            report.id,
            user.id,
            (report.input?.email || '').trim().toLowerCase(),
            report.input?.name || '善信',
            `${report.chart?.dayMaster || ''}${report.chart?.dayMasterWuxing || ''}`,
            JSON.stringify(report),
            report.createdAt || new Date().toISOString()
          )
          .run();

        if ((upsertRes.meta?.changes ?? 0) === 0) {
          return jsonResponse({ ok: false, error: '無權覆寫其他帳號的命盤資料' }, 403);
        }

        // Auto-lock the 5 Peach Blossom pieces (情感格 stage 2: [p32[10], p32[9], p32[11], p32[8], p32[12]]) for this chart_id
        try {
          const fullRep = report as {
            chessLifeChart?: {
              pieces32?: unknown[];
              stages?: { analysis?: { pieces?: unknown[] } }[];
            };
          };
          const stage2Pieces = fullRep?.chessLifeChart?.stages?.[2]?.analysis?.pieces;
          const p32 = fullRep?.chessLifeChart?.pieces32;
          const peach5 =
            Array.isArray(stage2Pieces) && stage2Pieces.length === 5
              ? stage2Pieces
              : Array.isArray(p32) && p32.length === 32
              ? [p32[10], p32[9], p32[11], p32[8], p32[12]]
              : null;
          if (peach5) {
            await env.DB.prepare(
              `INSERT OR IGNORE INTO chart_peach_pieces (line_user_id, chart_id, pieces5_json, source, created_at)
               VALUES (?1, ?2, ?3, 'lifetime', ?4)`
            )
              .bind(user.id, report.id, JSON.stringify(peach5), new Date().toISOString())
              .run();
          }
        } catch {
          // chart_peach_pieces table may not exist before migration 0011
        }

        console.log(JSON.stringify({ event: 'report_saved', id: report.id, userId: user.id }));
        return jsonResponse({ ok: true, id: report.id }, 201);
      }

      if (pathname.startsWith('/api/reports/') && request.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/reports/'.length));
        await env.DB.prepare('DELETE FROM reports WHERE id = ?1 AND user_id = ?2')
          .bind(id, user.id)
          .run();
        return jsonResponse({ ok: true, id });
      }

      // === CASCADE DELETE CHART (Removes 終身命盤 + 行動月曆 profile/subscription/edit logs + sealed chess for this chart_id only) ===
      if (pathname.startsWith('/api/charts/') && request.method === 'DELETE') {
        const chartId = decodeURIComponent(pathname.slice('/api/charts/'.length)).trim().slice(0, 100);
        if (!chartId || chartId === SAMPLE_CHART_ID) {
          return jsonResponse({ ok: false, error: '無法刪除此命盤' }, 400);
        }
        const ownership = await verifyChartOwnership(env, user.id, chartId);
        if (ownership === 'foreign') {
          return jsonResponse({ ok: false, error: '無權刪除其他帳號的命盤' }, 403);
        }

        // Core tables
        await env.DB.batch([
          env.DB.prepare('DELETE FROM reports WHERE id = ?1 AND user_id = ?2').bind(chartId, user.id),
          env.DB.prepare('DELETE FROM sealed_chess_charts WHERE id = ?1 AND user_id = ?2').bind(
            chartId,
            user.id
          ),
          env.DB.prepare(
            'DELETE FROM calendar_chart_subscriptions WHERE chart_id = ?1 AND line_user_id = ?2'
          ).bind(chartId, user.id),
        ]);

        // Standalone calendar profile + birth edit logs + love unlock + peach pieces (safe if table not migrated)
        try {
          await env.DB.batch([
            env.DB.prepare(
              'DELETE FROM calendar_profiles WHERE chart_id = ?1 AND line_user_id = ?2'
            ).bind(chartId, user.id),
            env.DB.prepare(
              'DELETE FROM calendar_birth_edit_logs WHERE chart_id = ?1 AND line_user_id = ?2'
            ).bind(chartId, user.id),
          ]);
        } catch {
          // ignore if optional calendar_profiles table not present
        }
        try {
          await env.DB.batch([
            env.DB.prepare(
              'DELETE FROM love_chart_unlocks WHERE chart_id = ?1 AND line_user_id = ?2'
            ).bind(chartId, user.id),
            env.DB.prepare(
              'DELETE FROM chart_peach_pieces WHERE chart_id = ?1 AND line_user_id = ?2'
            ).bind(chartId, user.id),
          ]);
        } catch {
          // ignore if optional love tables not present
        }

        console.log(JSON.stringify({ event: 'chart_cascade_deleted', chartId, userId: user.id }));
        return jsonResponse({ ok: true, chartId });
      }

      // === HIDDEN COLLECTION ITEMS (Hide/Unhide without deleting paid data, scoped strictly to user.id) ===
      if (pathname === '/api/hidden-items' && request.method === 'GET') {
        try {
          const rows = await env.DB.prepare(
            `SELECT item_type, item_id FROM user_hidden_items WHERE line_user_id = ?1`
          )
            .bind(user.id)
            .all<{ item_type: string; item_id: string }>();
          const charts: string[] = [];
          const quickChess: string[] = [];
          for (const row of rows.results) {
            if (row.item_type === 'chart') charts.push(row.item_id);
            else if (row.item_type === 'quick_chess') quickChess.push(row.item_id);
          }
          return jsonResponse({ ok: true, charts, quickChess });
        } catch {
          return jsonResponse({ ok: true, charts: [], quickChess: [] });
        }
      }

      if (pathname === '/api/hidden-items' && request.method === 'POST') {
        const body = (await request.json()) as {
          itemType?: string;
          itemId?: string;
          hidden?: boolean;
        };
        const itemType =
          body.itemType === 'chart' || body.itemType === 'quick_chess' ? body.itemType : null;
        const itemId = String(body.itemId || '').trim().slice(0, 120);
        const hidden = Boolean(body.hidden);
        if (!itemType || !itemId) {
          return jsonResponse({ ok: false, error: '無效的隱藏項目參數' }, 400);
        }
        try {
          if (hidden) {
            await env.DB.prepare(
              `INSERT OR REPLACE INTO user_hidden_items (line_user_id, item_type, item_id, hidden_at)
               VALUES (?1, ?2, ?3, ?4)`
            )
              .bind(user.id, itemType, itemId, new Date().toISOString())
              .run();
          } else {
            await env.DB.prepare(
              `DELETE FROM user_hidden_items
               WHERE line_user_id = ?1 AND item_type = ?2 AND item_id = ?3`
            )
              .bind(user.id, itemType, itemId)
              .run();
          }
          return jsonResponse({ ok: true, itemType, itemId, hidden });
        } catch {
          return jsonResponse({ ok: false, error: '隱藏狀態同步失敗，請稍後再試' }, 500);
        }
      }

      // === SEALED 32-PIECE CHESS CHARTS (Scoped strictly to user.id) ===
      if (pathname === '/api/sealed-charts' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT payload_json FROM sealed_chess_charts WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 100`
        )
          .bind(user.id)
          .all<{ payload_json: string }>();
        const items = (rows.results || []).map((r) => JSON.parse(r.payload_json));
        return jsonResponse({ items });
      }

      if (pathname === '/api/sealed-charts' && request.method === 'POST') {
        const chart = (await request.json()) as {
          id?: string;
          ownerName?: string;
          totalGains?: number;
          totalLosses?: number;
          createdAt?: string;
        };
        if (!chart?.id) return jsonResponse({ error: 'Missing chart id' }, 400);

        await env.DB.prepare(
          `INSERT OR REPLACE INTO sealed_chess_charts (id, user_id, owner_name, user_email, total_gains, total_losses, payload_json, created_at)
           VALUES (?1, ?2, ?3, '', ?4, ?5, ?6, ?7)`
        )
          .bind(
            chart.id,
            user.id,
            chart.ownerName || '善信',
            chart.totalGains ?? 0,
            chart.totalLosses ?? 0,
            JSON.stringify(chart),
            chart.createdAt || new Date().toISOString()
          )
          .run();

        console.log(JSON.stringify({ event: 'sealed_chart_saved', id: chart.id, userId: user.id }));
        return jsonResponse({ ok: true, id: chart.id }, 201);
      }

      if (pathname.startsWith('/api/sealed-charts/') && request.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/sealed-charts/'.length));
        await env.DB.prepare('DELETE FROM sealed_chess_charts WHERE id = ?1 AND user_id = ?2')
          .bind(id, user.id)
          .run();
        console.log(JSON.stringify({ event: 'sealed_chart_deleted', id, userId: user.id }));
        return jsonResponse({ ok: true, id });
      }

      // === CONSUME 1 QUICK CHESS TICKET (Atomic D1 deduction) ===
      if (pathname === '/api/quick-chess/consume-ticket' && request.method === 'POST') {
        const updateRes = await env.DB.prepare(
          `UPDATE users
           SET quick_chess_tickets = quick_chess_tickets - 1
           WHERE line_user_id = ?1 AND quick_chess_tickets >= 1`
        )
          .bind(user.id)
          .run();

        const changes = updateRes.meta?.changes ?? 0;
        const row = await env.DB.prepare(
          `SELECT quick_chess_tickets FROM users WHERE line_user_id = ?1`
        )
          .bind(user.id)
          .first<{ quick_chess_tickets: number }>();
        const remaining = row?.quick_chess_tickets ?? 0;

        if (changes === 0) {
          return jsonResponse(
            { ok: false, error: '象棋單卦券不足（目前剩餘 0 張）', tickets: remaining },
            402
          );
        }

        console.log(
          JSON.stringify({ event: 'quick_chess_ticket_consumed', userId: user.id, remaining })
        );
        return jsonResponse({ ok: true, tickets: remaining });
      }

      // === ADMIN SELF-TEST TICKET TOOL (Owner LINE ID only) ===
      if (pathname === '/api/admin/tickets/self-adjust' && request.method === 'POST') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const body = (await request.json()) as { mode?: 'add1' | 'add3' | 'reset0' };
        if (body.mode === 'add1' || body.mode === 'add3') {
          await env.DB.prepare(
            `UPDATE users SET quick_chess_tickets = quick_chess_tickets + 1 WHERE line_user_id = ?1`
          )
            .bind(user.id)
            .run();
        } else if (body.mode === 'reset0') {
          await env.DB.prepare(
            `UPDATE users SET quick_chess_tickets = 0 WHERE line_user_id = ?1`
          )
            .bind(user.id)
            .run();
        } else {
          return jsonResponse({ error: 'Invalid mode' }, 400);
        }

        const row = await env.DB.prepare(
          `SELECT quick_chess_tickets FROM users WHERE line_user_id = ?1`
        )
          .bind(user.id)
          .first<{ quick_chess_tickets: number }>();
        return jsonResponse({ ok: true, tickets: row?.quick_chess_tickets ?? 0 });
      }

      // === ADMIN COUPON MANAGEMENT (Owner LINE ID only) ===
      if (pathname === '/api/admin/coupons' && request.method === 'GET') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const rows = await env.DB.prepare(
          `SELECT code, label, final_price, max_uses, max_uses_per_user, used_count, is_active, created_at
           FROM coupons ORDER BY final_price ASC, created_at DESC`
        ).all<{
          code: string;
          label: string;
          final_price: number;
          max_uses: number;
          max_uses_per_user: number;
          used_count: number;
          is_active: number;
          created_at: string;
        }>();

        return jsonResponse({
          items: (rows.results || []).map((c) => ({
            code: c.code,
            label: c.label,
            finalPrice: c.final_price,
            maxUses: c.max_uses,
            maxUsesPerUser: c.max_uses_per_user ?? 0,
            usedCount: c.used_count,
            isActive: Boolean(c.is_active),
            createdAt: c.created_at,
          })),
        });
      }

      if (pathname === '/api/admin/coupons' && request.method === 'POST') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const body = (await request.json()) as {
          code?: string;
          label?: string;
          finalPrice?: number;
          maxUses?: number;
          maxUsesPerUser?: number;
        };
        const code = (body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (code.length < 3 || code.length > 24) {
          return jsonResponse({ error: '優惠碼需為 3–24 碼英數字' }, 400);
        }
        const finalPrice = Math.max(0, Math.min(2000, Math.round(Number(body.finalPrice) || 0)));
        const maxUses = Math.max(0, Math.round(Number(body.maxUses) || 0));
        const maxUsesPerUser = Math.max(0, Math.round(Number(body.maxUsesPerUser) || 0));
        const label = (body.label || `特惠價 NT$ ${finalPrice}`).trim().slice(0, 40);
        const now = new Date().toISOString();

        await env.DB.prepare(
          `INSERT INTO coupons (code, label, final_price, max_uses, max_uses_per_user, used_count, is_active, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, 0, 1, ?6)
           ON CONFLICT(code) DO UPDATE SET
             label = excluded.label,
             final_price = excluded.final_price,
             max_uses = excluded.max_uses,
             max_uses_per_user = excluded.max_uses_per_user,
             is_active = 1`
        )
          .bind(code, label, finalPrice, maxUses, maxUsesPerUser, now)
          .run();

        console.log(
          JSON.stringify({ event: 'admin_coupon_saved', code, finalPrice, maxUsesPerUser })
        );
        return jsonResponse({ ok: true, code });
      }

      if (
        pathname.startsWith('/api/admin/coupons/') &&
        pathname.endsWith('/toggle') &&
        request.method === 'POST'
      ) {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const code = decodeURIComponent(
          pathname.slice('/api/admin/coupons/'.length, -'/toggle'.length)
        ).toUpperCase();
        await env.DB.prepare(
          `UPDATE coupons SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE code = ?1`
        )
          .bind(code)
          .run();
        return jsonResponse({ ok: true, code });
      }

      // === ECPAY CREATE ORDER (Authenticated LINE User) ===
      if (pathname === '/api/payments/ecpay/create' && request.method === 'POST') {
        if (!env.ECPAY_MERCHANT_ID || !env.ECPAY_HASH_KEY || !env.ECPAY_HASH_IV) {
          return jsonResponse({ ok: false, error: '金流設定尚未完成，請稍後再試' }, 503);
        }

        const body = (await request.json()) as {
          productType?:
            | 'life_report'
            | 'calendar_annual'
            | 'calendar_2027'
            | 'quick_chess_2pack'
            | 'quick_chess_3pack'
            | 'love_report'
            | 'consult_deposit'
            | 'consult_fee';
          couponCode?: string;
          chartId?: string;
          chartLabel?: string;
          birth?: {
            calendarType?: string;
            year?: number;
            month?: number;
            day?: number;
            gender?: string;
          };
          pendingPayload?: {
            input?: unknown;
            chessLifeChart?: unknown;
          };
        };
        const rawProductType = body.productType;
        if (
          rawProductType !== 'life_report' &&
          rawProductType !== 'calendar_annual' &&
          rawProductType !== 'calendar_2027' &&
          rawProductType !== 'quick_chess_2pack' &&
          rawProductType !== 'quick_chess_3pack' &&
          rawProductType !== 'love_report' &&
          rawProductType !== 'consult_deposit' &&
          rawProductType !== 'consult_fee'
        ) {
          return jsonResponse({ ok: false, error: '無效的商品項目' }, 400);
        }
        const productType =
          rawProductType === 'quick_chess_3pack' ? 'quick_chess_2pack' : rawProductType;

        let amount = 0;
        let itemName = '';
        let appliedCouponCode = '';
        let orderChartId = '';
        let orderChartLabel = '';

        if (productType === 'life_report') {
          const cid = (body.chartId || '').trim().slice(0, 100);
          if (cid && cid !== SAMPLE_CHART_ID) {
            // Backend guard: prevent double-buying a 終身命盤 that is already unlocked (via ECPay or coupon)
            const existingRep = await env.DB.prepare(
              `SELECT id FROM reports WHERE id = ?1 AND user_id = ?2 LIMIT 1`
            )
              .bind(cid, user.id)
              .first<{ id: string }>();
            const existingPaidOrder = await env.DB.prepare(
              `SELECT merchant_trade_no FROM orders WHERE user_id = ?1 AND chart_id = ?2 AND product_type = 'life_report' AND status = 'paid' LIMIT 1`
            )
              .bind(user.id, cid)
              .first<{ merchant_trade_no: string }>();
            if (existingRep || existingPaidOrder) {
              return jsonResponse(
                {
                  ok: false,
                  code: 'already_purchased',
                  existingChartId: cid,
                  error: '這份命盤的終身命盤已經解鎖過囉，請直接至收藏庫查看，無需重複付費！',
                },
                409
              );
            }
            orderChartId = cid;
            orderChartLabel = (body.chartLabel || '').trim().slice(0, 60);
          }

          // Also check by (line_user_id + calendarType + year/month/day + gender) even when chartId is absent or newly generated
          let checkCalType: string | null = null;
          let checkYear: number | null = null;
          let checkMonth: number | null = null;
          let checkDay: number | null = null;
          let checkGender: string | null = null;

          if (
            body.birth &&
            typeof body.birth.year === 'number' &&
            typeof body.birth.month === 'number' &&
            typeof body.birth.day === 'number' &&
            (body.birth.gender === 'male' || body.birth.gender === 'female')
          ) {
            checkCalType = body.birth.calendarType === 'lunar' ? 'lunar' : 'solar';
            checkYear = Math.trunc(body.birth.year);
            checkMonth = Math.trunc(body.birth.month);
            checkDay = Math.trunc(body.birth.day);
            checkGender = body.birth.gender;
          } else if (orderChartId) {
            try {
              const cp = await env.DB.prepare(
                `SELECT calendar_type, year, month, day, gender FROM calendar_profiles WHERE chart_id = ?1 AND line_user_id = ?2 LIMIT 1`
              )
                .bind(orderChartId, user.id)
                .first<{
                  calendar_type: string;
                  year: number;
                  month: number;
                  day: number;
                  gender: string;
                }>();
              if (cp) {
                checkCalType = cp.calendar_type === 'lunar' ? 'lunar' : 'solar';
                checkYear = cp.year;
                checkMonth = cp.month;
                checkDay = cp.day;
                checkGender = cp.gender;
              }
            } catch {
              // calendar_profiles table may not exist before migration 0010
            }
          }

          if (checkCalType && checkYear && checkMonth && checkDay && checkGender) {
            const userReports = await env.DB.prepare(
              `SELECT id, payload_json FROM reports WHERE user_id = ?1`
            )
              .bind(user.id)
              .all<{ id: string; payload_json: string }>();
            for (const r of userReports.results || []) {
              try {
                const parsed = JSON.parse(r.payload_json) as {
                  input?: {
                    calendarType?: string;
                    year?: number;
                    month?: number;
                    day?: number;
                    gender?: string;
                  };
                };
                const inp = parsed?.input;
                if (
                  inp &&
                  (inp.calendarType === 'lunar' ? 'lunar' : 'solar') === checkCalType &&
                  Number(inp.year) === checkYear &&
                  Number(inp.month) === checkMonth &&
                  Number(inp.day) === checkDay &&
                  inp.gender === checkGender
                ) {
                  return jsonResponse(
                    {
                      ok: false,
                      code: 'already_purchased',
                      existingChartId: r.id,
                      error: '您已解鎖過此生日與性別的終身命盤，請直接至收藏庫查看，無需重複付費！',
                    },
                    409
                  );
                }
              } catch {
                // skip malformed payload_json
              }
            }

            try {
              const paidProfileOrder = await env.DB.prepare(
                `SELECT o.merchant_trade_no, cp.chart_id
                 FROM orders o
                 JOIN calendar_profiles cp ON cp.chart_id = o.chart_id AND cp.line_user_id = o.user_id
                 WHERE o.user_id = ?1 AND o.product_type = 'life_report' AND o.status = 'paid'
                   AND cp.calendar_type = ?2 AND cp.year = ?3 AND cp.month = ?4 AND cp.day = ?5 AND cp.gender = ?6
                 LIMIT 1`
              )
                .bind(user.id, checkCalType, checkYear, checkMonth, checkDay, checkGender)
                .first<{ merchant_trade_no: string; chart_id: string }>();
              if (paidProfileOrder) {
                return jsonResponse(
                  {
                    ok: false,
                    code: 'already_purchased',
                    existingChartId: paidProfileOrder.chart_id,
                    error: '您已購買過此生日與性別的終身命盤，請直接至收藏庫查看，無需重複付費！',
                  },
                  409
                );
              }
            } catch {
              // calendar_profiles table may not exist before migration 0010
            }
          }

          const priceInfo = getLifeReportPriceInfo();
          amount = priceInfo.currentPrice;
          itemName = '天心仙姑終身命盤';
          const code = (body.couponCode || '').trim().toUpperCase();
          if (code) {
            const cRow = await env.DB.prepare(
              `SELECT code, final_price, max_uses, max_uses_per_user, used_count, is_active FROM coupons WHERE code = ?1`
            )
              .bind(code)
              .first<{
                code: string;
                final_price: number;
                max_uses: number;
                max_uses_per_user: number;
                used_count: number;
                is_active: number;
              }>();
            if (!cRow || cRow.is_active !== 1 || (cRow.max_uses > 0 && cRow.used_count >= cRow.max_uses)) {
              return jsonResponse({ ok: false, error: '優惠碼無效或已達使用上限' }, 400);
            }
            if (cRow.max_uses_per_user > 0) {
              const usedRow = await env.DB.prepare(
                `SELECT COUNT(*) AS cnt FROM coupon_redemptions WHERE code = ?1 AND line_user_id = ?2`
              )
                .bind(cRow.code, user.id)
                .first<{ cnt: number }>();
              if ((usedRow?.cnt ?? 0) >= cRow.max_uses_per_user) {
                return jsonResponse(
                  {
                    ok: false,
                    error: `此優惠碼每個 LINE 帳號限用 ${cRow.max_uses_per_user} 次，您已經使用過囉！`,
                  },
                  409
                );
              }
            }
            amount = Math.min(priceInfo.currentPrice, cRow.final_price);
            appliedCouponCode = cRow.code;
          }
          if (amount <= 0) {
            return jsonResponse({ ok: false, error: '0 元優惠碼請直接免費啟封，無需結帳' }, 400);
          }
        } else if (productType === 'calendar_annual' || productType === 'calendar_2027') {
          const cid = (body.chartId || '').trim().slice(0, 100);
          if (!cid || cid === SAMPLE_CHART_ID) {
            return jsonResponse(
              { ok: false, error: '請先切換或建立您自己的命盤，再解鎖該命盤的一年行動月曆' },
              400
            );
          }
          const ownership = await verifyChartOwnership(env, user.id, cid);
          if (ownership === 'foreign') {
            return jsonResponse({ ok: false, error: '無權操作其他帳號的命盤' }, 403);
          }
          if (ownership === 'not_found') {
            return jsonResponse({ ok: false, error: '找不到屬於您帳號的命盤，請先建立命盤再結帳' }, 404);
          }
          orderChartId = cid;
          orderChartLabel = (body.chartLabel || '').trim().slice(0, 60);
          amount = 49;
          itemName = '天心仙姑行動月曆一年期解鎖';
        } else if (productType === 'love_report') {
          const cid = (body.chartId || '').trim().slice(0, 100);
          if (!cid || cid === SAMPLE_CHART_ID) {
            return jsonResponse(
              { ok: false, error: '請先切換或建立您自己的命盤，再解鎖該命盤的感情正緣' },
              400
            );
          }
          const ownership = await verifyChartOwnership(env, user.id, cid);
          if (ownership === 'foreign') {
            return jsonResponse({ ok: false, error: '無權操作其他帳號的命盤' }, 403);
          }
          if (ownership === 'not_found') {
            return jsonResponse({ ok: false, error: '找不到屬於您帳號的命盤，請先建立命盤再結帳' }, 404);
          }
          let alreadyLoveUnlocked = false;
          try {
            const existingLove = await env.DB.prepare(
              `SELECT chart_id FROM love_chart_unlocks WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
            )
              .bind(user.id, cid)
              .first<{ chart_id: string }>();
            if (existingLove) alreadyLoveUnlocked = true;
          } catch {
            // table may not exist before migration 0011
          }
          if (!alreadyLoveUnlocked) {
            const paidLoveOrder = await env.DB.prepare(
              `SELECT merchant_trade_no FROM orders WHERE user_id = ?1 AND chart_id = ?2 AND product_type = 'love_report' AND status = 'paid' LIMIT 1`
            )
              .bind(user.id, cid)
              .first<{ merchant_trade_no: string }>();
            if (paidLoveOrder) alreadyLoveUnlocked = true;
          }
          if (alreadyLoveUnlocked) {
            return jsonResponse(
              {
                ok: false,
                code: 'already_purchased',
                existingChartId: cid,
                error: '這份命盤的感情正緣已經解鎖過囉，無需重複付費！',
              },
              409
            );
          }
          orderChartId = cid;
          orderChartLabel = (body.chartLabel || '').trim().slice(0, 60);
          amount = LOVE_PRODUCT_PRICING.CURRENT_PRICE;
          itemName = '天心仙姑感情正緣解盤';
        } else if (productType === 'consult_deposit' || productType === 'consult_fee') {
          const cSettings = await getConsultSettings(env);
          if (cSettings.prices_approved !== 1) {
            return jsonResponse(
              { ok: false, error: '專人一對一諮詢費用待站長核准定價後開放付款' },
              403
            );
          }
          const bookingId = (body.chartId || '').trim().slice(0, 100);
          if (!bookingId) {
            return jsonResponse({ ok: false, error: '缺少預約編號' }, 400);
          }
          const bk = await env.DB.prepare(
            `SELECT id, user_id, nickname, deposit_amount, consult_amount FROM consult_bookings WHERE id = ?1`
          )
            .bind(bookingId)
            .first<{
              id: string;
              user_id: string;
              nickname: string;
              deposit_amount: number;
              consult_amount: number;
            }>();
          if (!bk || bk.user_id !== user.id) {
            return jsonResponse({ ok: false, error: '找不到屬於您的預約紀錄' }, 404);
          }
          orderChartId = bookingId;
          orderChartLabel =
            (body.chartLabel || '').trim().slice(0, 60) ||
            `${bk.nickname}・${productType === 'consult_fee' ? '一對一諮詢費' : '一對一預約費'}`;
          const resolvedAmount =
            productType === 'consult_fee' ? cSettings.consult_price : cSettings.deposit_price;
          if (!Number.isFinite(resolvedAmount) || resolvedAmount <= 0) {
            return jsonResponse(
              {
                ok: false,
                error: '此項目目前為 NT$0（免付費），無需前往綠界結帳，請直接使用頁面上的免費確認按鈕。',
              },
              400
            );
          }
          amount = resolvedAmount;
          itemName =
            productType === 'consult_fee'
              ? '天心仙姑專人一對一諮詢費'
              : '天心仙姑專人一對一預約費';
        } else {
          amount = QUICK_CHESS_TICKET_PRICING.PACK_PRICE;
          itemName = QUICK_CHESS_TICKET_PRICING.ITEM_NAME;
        }

        const merchantTradeNo = generateMerchantTradeNo();
        const now = new Date();
        const tradeDate = formatTaiwanTradeDate(now);

        await env.DB.prepare(
          `INSERT INTO orders (merchant_trade_no, user_id, product_type, amount, coupon_code, chart_id, chart_label, status, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'pending', ?8)`
        )
          .bind(
            merchantTradeNo,
            user.id,
            productType,
            amount,
            appliedCouponCode,
            orderChartId,
            orderChartLabel,
            now.toISOString()
          )
          .run();

        try {
          await env.DB.prepare(
            `INSERT OR IGNORE INTO order_transfer_meta (merchant_trade_no, user_id, transfer_state, updated_at)
             VALUES (?1, ?2, 'pending_payment', ?3)`
          )
            .bind(merchantTradeNo, user.id, now.toISOString())
            .run();
        } catch {
          // safe fallback before migration 0017
        }

        // Persist life_report draft payload in D1 so ATM/CVS transfer or browser switches never lose the chart
        if (
          productType === 'life_report' &&
          body.pendingPayload &&
          body.pendingPayload.input &&
          body.pendingPayload.chessLifeChart
        ) {
          try {
            await env.DB.prepare(
              `INSERT OR REPLACE INTO order_pending_payloads (merchant_trade_no, user_id, chart_id, payload_json, claimed, created_at)
               VALUES (?1, ?2, ?3, ?4, 0, ?5)`
            )
              .bind(
                merchantTradeNo,
                user.id,
                orderChartId,
                JSON.stringify(body.pendingPayload),
                now.toISOString()
              )
              .run();
          } catch {
            // Safe fallback if migration 0014 not yet applied
          }
        }

        const params: Record<string, string> = {
          MerchantID: env.ECPAY_MERCHANT_ID.trim(),
          MerchantTradeNo: merchantTradeNo,
          MerchantTradeDate: tradeDate,
          PaymentType: 'aio',
          TotalAmount: String(amount),
          TradeDesc: 'TianxinXianguBazi',
          ItemName: itemName,
          ReturnURL: `${url.origin}/api/payments/ecpay/notify`,
          PaymentInfoURL: `${url.origin}/api/payments/ecpay/payment-info`,
          OrderResultURL: `${url.origin}/api/payments/ecpay/result`,
          ClientBackURL: `${url.origin}/?payment=return&product=${encodeURIComponent(productType)}&order=${encodeURIComponent(merchantTradeNo)}`,
          ChoosePayment: 'ALL',
          EncryptType: '1',
        };

        const checkMacValue = await computeEcpayCheckMacValue(
          params,
          env.ECPAY_HASH_KEY.trim(),
          env.ECPAY_HASH_IV.trim()
        );
        params.CheckMacValue = checkMacValue;

        const actionUrl =
          env.ECPAY_STAGE === 'true'
            ? 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5'
            : 'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5';

        console.log(
          JSON.stringify({
            event: 'ecpay_order_created',
            merchantTradeNo,
            productType,
            amount,
            userId: user.id,
          })
        );

        return jsonResponse({
          ok: true,
          merchantTradeNo,
          actionUrl,
          fields: params,
        });
      }

      // === CHECK ORDER STATUS (Authenticated LINE User) ===
      if (pathname.startsWith('/api/payments/order/') && request.method === 'GET') {
        const tradeNo = decodeURIComponent(pathname.slice('/api/payments/order/'.length));
        const row = await env.DB.prepare(
          `SELECT merchant_trade_no, product_type, amount, status, fulfilled, paid_at
           FROM orders WHERE merchant_trade_no = ?1 AND user_id = ?2`
        )
          .bind(tradeNo, user.id)
          .first<{
            merchant_trade_no: string;
            product_type: string;
            amount: number;
            status: string;
            fulfilled: number;
            paid_at: string;
          }>();

        if (!row) return jsonResponse({ ok: false, error: 'Order not found' }, 404);
        return jsonResponse({
          ok: true,
          merchantTradeNo: row.merchant_trade_no,
          productType: row.product_type,
          amount: row.amount,
          status: row.status,
          fulfilled: Boolean(row.fulfilled),
          paidAt: row.paid_at,
        });
      }

      // === COLLECTION LIBRARY: PER-CHART AUTHORITATIVE ENTITLEMENTS (D1, LINE user + chart_id) ===
      if (pathname === '/api/collection/status' && request.method === 'GET') {
        const todayYmd = getTaiwanTodayYmdWorker();
        const currentAnnualYear = ANNUAL_FORTUNE_PRICING.CURRENT_YEAR;

        const [reportsRes, subsRes, ordersRes] = await Promise.all([
          env.DB.prepare(`SELECT id, created_at FROM reports WHERE user_id = ?1`)
            .bind(user.id)
            .all<{ id: string; created_at: string }>(),
          env.DB.prepare(
            `SELECT chart_id, unlock_start, unlock_end
             FROM calendar_chart_subscriptions
             WHERE line_user_id = ?1`
          )
            .bind(user.id)
            .all<{ chart_id: string; unlock_start: string; unlock_end: string }>(),
          env.DB.prepare(
            `SELECT chart_id, product_type, paid_at, created_at
             FROM orders
             WHERE user_id = ?1 AND status = 'paid' AND chart_id != ''`
          )
            .bind(user.id)
            .all<{ chart_id: string; product_type: string; paid_at: string; created_at: string }>(),
        ]);

        let profileRows: { chart_id: string; created_at: string }[] = [];
        try {
          const profRes = await env.DB.prepare(
            `SELECT chart_id, created_at FROM calendar_profiles WHERE line_user_id = ?1`
          )
            .bind(user.id)
            .all<{ chart_id: string; created_at: string }>();
          profileRows = profRes.results || [];
        } catch {
          profileRows = [];
        }

        const chartIds = new Set<string>();
        const reportMap = new Map<string, string>();
        for (const r of reportsRes.results || []) {
          if (!r.id || r.id === SAMPLE_CHART_ID) continue;
          chartIds.add(r.id);
          reportMap.set(r.id, r.created_at || '');
        }
        for (const p of profileRows) {
          if (!p.chart_id || p.chart_id === SAMPLE_CHART_ID) continue;
          chartIds.add(p.chart_id);
        }

        const subMap = new Map<string, { unlock_start: string; unlock_end: string }>();
        for (const s of subsRes.results || []) {
          if (!s.chart_id || s.chart_id === SAMPLE_CHART_ID) continue;
          chartIds.add(s.chart_id);
          subMap.set(s.chart_id, s);
        }

        const paidLifeMap = new Map<string, string>();
        const paidLoveMap = new Map<string, string>();
        const paidAnnualMap = new Map<string, Map<number, string>>();

        for (const o of ordersRes.results || []) {
          if (!o.chart_id || o.chart_id === SAMPLE_CHART_ID) continue;
          chartIds.add(o.chart_id);
          const paidAt = o.paid_at || o.created_at || '';
          if (o.product_type === 'life_report') {
            if (!paidLifeMap.has(o.chart_id)) paidLifeMap.set(o.chart_id, paidAt);
          } else if (o.product_type === 'love_report') {
            if (!paidLoveMap.has(o.chart_id)) paidLoveMap.set(o.chart_id, paidAt);
          } else {
            const match = /^annual_(\d{4})$/.exec(o.product_type);
            if (match) {
              const yr = Number(match[1]);
              if (!paidAnnualMap.has(o.chart_id)) paidAnnualMap.set(o.chart_id, new Map());
              const yrMap = paidAnnualMap.get(o.chart_id)!;
              if (!yrMap.has(yr)) yrMap.set(yr, paidAt);
            }
          }
        }

        const byChartId: Record<string, unknown> = {};
        for (const cid of chartIds) {
          const repCreatedAt = reportMap.get(cid) || null;
          const paidLifeAt = paidLifeMap.get(cid) || null;
          const lifeUnlocked = Boolean(repCreatedAt || paidLifeAt);

          const sub = subMap.get(cid);
          const calState = evaluateCalendarSubscription(
            sub?.unlock_start || '',
            sub?.unlock_end || '',
            todayYmd
          );
          const hasExpiredSub = Boolean(sub?.unlock_end && sub.unlock_end < todayYmd);

          let loveUnlockedRow: { unlocked_at: string } | null = null;
          try {
            loveUnlockedRow = await env.DB.prepare(
              `SELECT unlocked_at FROM love_chart_unlocks WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
            )
              .bind(user.id, cid)
              .first<{ unlocked_at: string }>();
          } catch {
            loveUnlockedRow = null;
          }
          const paidLoveAt = loveUnlockedRow?.unlocked_at || paidLoveMap.get(cid) || null;
          // 2026-12-22 規格：感情正緣與終身命盤分開販售，已買終身命盤不自動包含感情正緣
          const loveIncluded = false;
          const loveUnlocked = Boolean(paidLoveAt);

          const yrMap = paidAnnualMap.get(cid);
          const years = yrMap
            ? Array.from(yrMap.entries())
                .sort((a, b) => b[0] - a[0])
                .map(([year, unlockedAt]) => ({
                  year,
                  unlocked: true,
                  isExpired: year < currentAnnualYear,
                  unlockedAt: unlockedAt || null,
                }))
            : [];

          byChartId[cid] = {
            chartId: cid,
            lifeReport: {
              unlocked: lifeUnlocked,
              createdAt: repCreatedAt || paidLifeAt,
            },
            calendar: {
              status: calState.status,
              unlockStart: calState.unlockStart,
              unlockEnd: calState.unlockEnd,
              lastUnlockEnd: sub?.unlock_end || null,
              hasExpiredSub,
              daysRemaining: calState.daysRemaining,
              isExpiringSoon: calState.isExpiringSoon,
              canDownloadIcs: calState.canDownloadIcs,
            },
            love: {
              unlocked: loveUnlocked,
              includedByLifeReport: loveIncluded,
              unlockedAt: paidLoveAt || repCreatedAt || paidLifeAt,
            },
            annual: {
              currentYear: currentAnnualYear,
              unlockedCurrentYear: years.some((y) => y.year === currentAnnualYear),
              years,
            },
          };
        }

        return jsonResponse({
          ok: true,
          todayYmd,
          currentAnnualYear,
          byChartId,
        });
      }

      // === LOVE (感情正緣) STATUS & LOCKED 5-PIECE PEACH BLOSSOM APIS ===
      if (pathname === '/api/love/status' && request.method === 'GET') {
        const chartId = (url.searchParams.get('chartId') || '').trim().slice(0, 100);
        if (!chartId || chartId === SAMPLE_CHART_ID) {
          return jsonResponse({
            ok: true,
            chartId,
            unlocked: false,
            unlockedAt: null,
            peachPieces: null,
            peachSource: null,
            birthEditCount: 0,
            canEditBirth: false,
          });
        }

        const ownership = await verifyChartOwnership(env, user.id, chartId);
        if (ownership === 'foreign') {
          return jsonResponse({ ok: false, error: '無權查看其他帳號的命盤狀態' }, 403);
        }

        let unlockedAt: string | null = null;
        try {
          const unlockRow = await env.DB.prepare(
            `SELECT unlocked_at FROM love_chart_unlocks WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
          )
            .bind(user.id, chartId)
            .first<{ unlocked_at: string }>();
          unlockedAt = unlockRow?.unlocked_at || null;
        } catch {
          unlockedAt = null;
        }
        if (!unlockedAt) {
          const paidOrd = await env.DB.prepare(
            `SELECT paid_at, created_at FROM orders
             WHERE user_id = ?1 AND chart_id = ?2 AND product_type = 'love_report' AND status = 'paid'
             LIMIT 1`
          )
            .bind(user.id, chartId)
            .first<{ paid_at: string; created_at: string }>();
          if (paidOrd) unlockedAt = paidOrd.paid_at || paidOrd.created_at || new Date().toISOString();
        }
        const unlocked = Boolean(unlockedAt);

        // Resolve locked 5-piece Peach Blossom (桃花格):
        // 1) Check chart_peach_pieces table first
        let peachPieces: unknown[] | null = null;
        let peachSource: 'love' | 'lifetime' | null = null;
        try {
          const peachRow = await env.DB.prepare(
            `SELECT pieces5_json, source FROM chart_peach_pieces WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
          )
            .bind(user.id, chartId)
            .first<{ pieces5_json: string; source: string }>();
          if (peachRow?.pieces5_json) {
            const parsed = JSON.parse(peachRow.pieces5_json);
            if (Array.isArray(parsed) && parsed.length === 5) {
              peachPieces = parsed;
              peachSource = peachRow.source === 'lifetime' ? 'lifetime' : 'love';
            }
          }
        } catch {
          // table may not exist before migration 0011
        }

        // 2) If not yet in chart_peach_pieces, extract from existing 終身命盤 (reports or sealed_chess_charts)
        if (!peachPieces) {
          const repRow = await env.DB.prepare(
            `SELECT payload_json FROM reports WHERE id = ?1 AND user_id = ?2 LIMIT 1`
          )
            .bind(chartId, user.id)
            .first<{ payload_json: string }>();
          if (repRow?.payload_json) {
            try {
              const rep = JSON.parse(repRow.payload_json) as {
                chessLifeChart?: {
                  pieces32?: unknown[];
                  stages?: { analysis?: { pieces?: unknown[] } }[];
                };
              };
              const st2 = rep?.chessLifeChart?.stages?.[2]?.analysis?.pieces;
              const p32 = rep?.chessLifeChart?.pieces32;
              const extracted =
                Array.isArray(st2) && st2.length === 5
                  ? st2
                  : Array.isArray(p32) && p32.length === 32
                  ? [p32[10], p32[9], p32[11], p32[8], p32[12]]
                  : null;
              if (extracted) {
                peachPieces = extracted;
                peachSource = 'lifetime';
                try {
                  await env.DB.prepare(
                    `INSERT OR IGNORE INTO chart_peach_pieces (line_user_id, chart_id, pieces5_json, source, created_at)
                     VALUES (?1, ?2, ?3, 'lifetime', ?4)`
                  )
                    .bind(user.id, chartId, JSON.stringify(extracted), new Date().toISOString())
                    .run();
                } catch {
                  // ignore if migration 0011 not yet applied
                }
              }
            } catch {
              // skip malformed payload_json
            }
          }
        }

        const birthEditCount = await getBirthEditCountSafe(env, user.id, chartId);
        return jsonResponse({
          ok: true,
          chartId,
          unlocked,
          unlockedAt,
          peachPieces,
          peachSource,
          birthEditCount,
          canEditBirth: unlocked && birthEditCount < 1,
        });
      }

      if (pathname === '/api/love/peach-pieces' && request.method === 'POST') {
        const body = (await request.json()) as {
          chartId?: string;
          pieces5?: { index?: number; character?: string; isRed?: boolean; type?: string; value?: number }[];
          source?: 'love' | 'lifetime';
        };
        const chartId = (body.chartId || '').trim().slice(0, 100);
        if (!chartId || chartId === SAMPLE_CHART_ID) {
          return jsonResponse({ ok: false, error: '無效的命盤編號' }, 400);
        }
        const ownership = await verifyChartOwnership(env, user.id, chartId);
        if (ownership === 'foreign') {
          return jsonResponse({ ok: false, error: '無權操作其他帳號的命盤' }, 403);
        }
        if (ownership === 'not_found') {
          return jsonResponse({ ok: false, error: '找不到屬於您帳號的命盤' }, 404);
        }

        const source: 'love' | 'lifetime' = body.source === 'lifetime' ? 'lifetime' : 'love';

        // If locking from Love flow, ensure this chart is paid/unlocked first (防免費預覽偷抽)
        if (source === 'love') {
          let isUnlocked = false;
          try {
            const uRow = await env.DB.prepare(
              `SELECT chart_id FROM love_chart_unlocks WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
            )
              .bind(user.id, chartId)
              .first<{ chart_id: string }>();
            if (uRow) isUnlocked = true;
          } catch {
            // ignore
          }
          if (!isUnlocked) {
            const ordRow = await env.DB.prepare(
              `SELECT merchant_trade_no FROM orders WHERE user_id = ?1 AND chart_id = ?2 AND product_type = 'love_report' AND status = 'paid' LIMIT 1`
            )
              .bind(user.id, chartId)
              .first<{ merchant_trade_no: string }>();
            if (ordRow) isUnlocked = true;
          }
          if (!isUnlocked) {
            return jsonResponse({ ok: false, error: '請先完成付費解鎖，再抽取桃花格五隻棋' }, 402);
          }
        }

        // Check if already locked (NEVER allow re-drawing once locked!)
        try {
          const existing = await env.DB.prepare(
            `SELECT pieces5_json, source FROM chart_peach_pieces WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
          )
            .bind(user.id, chartId)
            .first<{ pieces5_json: string; source: string }>();
          if (existing?.pieces5_json) {
            return jsonResponse({
              ok: true,
              alreadyLocked: true,
              chartId,
              peachPieces: JSON.parse(existing.pieces5_json),
              peachSource: existing.source === 'lifetime' ? 'lifetime' : 'love',
            });
          }
        } catch {
          return jsonResponse({ ok: false, error: '尚未套用 0011 資料庫結構' }, 500);
        }

        // Validate 5 unique physical chess pieces (index 0..31)
        const pieces5 = body.pieces5;
        if (!Array.isArray(pieces5) || pieces5.length !== 5) {
          return jsonResponse({ ok: false, error: '桃花格必須剛好為 5 隻棋' }, 400);
        }
        const seenIdx = new Set<number>();
        for (const pc of pieces5) {
          if (
            typeof pc?.index !== 'number' ||
            !Number.isInteger(pc.index) ||
            pc.index < 0 ||
            pc.index > 31 ||
            seenIdx.has(pc.index)
          ) {
            return jsonResponse({ ok: false, error: '桃花格棋子資料無效或重複' }, 400);
          }
          seenIdx.add(pc.index);
        }

        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT OR IGNORE INTO chart_peach_pieces (line_user_id, chart_id, pieces5_json, source, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5)`
        )
          .bind(user.id, chartId, JSON.stringify(pieces5), source, now)
          .run();

        const locked = await env.DB.prepare(
          `SELECT pieces5_json, source FROM chart_peach_pieces WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
        )
          .bind(user.id, chartId)
          .first<{ pieces5_json: string; source: string }>();

        console.log(JSON.stringify({ event: 'peach_pieces_locked', chartId, source, userId: user.id }));
        return jsonResponse(
          {
            ok: true,
            alreadyLocked: false,
            chartId,
            peachPieces: locked ? JSON.parse(locked.pieces5_json) : pieces5,
            peachSource: locked?.source === 'lifetime' ? 'lifetime' : source,
          },
          201
        );
      }

      // === ROLLING 1-YEAR ACTION CALENDAR: PER-CHART STATUS & ONE-TIME UNLOCK CODE ===
      if (pathname === '/api/calendar/status' && request.method === 'GET') {
        const todayYmd = getTaiwanTodayYmdWorker();
        const chartId = (url.searchParams.get('chartId') || '').trim().slice(0, 100);

        if (!chartId || chartId === SAMPLE_CHART_ID) {
          return jsonResponse({
            ok: true,
            chartId,
            todayYmd,
            status: 'free',
            unlockStart: null,
            unlockEnd: null,
            daysRemaining: null,
            isExpiringSoon: false,
            canDownloadIcs: true,
          });
        }

        const ownership = await verifyChartOwnership(env, user.id, chartId);
        if (ownership === 'foreign') {
          return jsonResponse({ ok: false, error: '無權查看其他帳號的命盤狀態' }, 403);
        }

        const row = await env.DB.prepare(
          `SELECT unlock_start, unlock_end
           FROM calendar_chart_subscriptions
           WHERE line_user_id = ?1 AND chart_id = ?2`
        )
          .bind(user.id, chartId)
          .first<{ unlock_start: string; unlock_end: string }>();

        const state = evaluateCalendarSubscription(
          row?.unlock_start || '',
          row?.unlock_end || '',
          todayYmd
        );
        const birthEditCount = await getBirthEditCountSafe(env, user.id, chartId);

        return jsonResponse({
          ok: true,
          chartId,
          todayYmd,
          status: state.status,
          unlockStart: state.unlockStart,
          unlockEnd: state.unlockEnd,
          daysRemaining: state.daysRemaining,
          isExpiringSoon: state.isExpiringSoon,
          canDownloadIcs: state.canDownloadIcs,
          birthEditCount,
          canEditBirth: birthEditCount < 1,
        });
      }

      // === STANDALONE CALENDAR BIRTH PROFILES (LINE User Scoped, shared with 終身命盤 via chart_id) ===
      if (pathname === '/api/calendar/profiles' && request.method === 'GET') {
        try {
          const rows = await env.DB.prepare(
            `SELECT chart_id, name, gender, calendar_type, year, month, day, hour, minute, birth_city, created_at, updated_at
             FROM calendar_profiles
             WHERE line_user_id = ?1
             ORDER BY updated_at DESC
             LIMIT 50`
          )
            .bind(user.id)
            .all<{
              chart_id: string;
              name: string;
              gender: string;
              calendar_type: string;
              year: number;
              month: number;
              day: number;
              hour: number | null;
              minute: number;
              birth_city: string;
              created_at: string;
              updated_at: string;
            }>();

          return jsonResponse({
            ok: true,
            items: (rows.results || []).map((r) => ({
              chartId: r.chart_id,
              name: r.name,
              gender: r.gender === 'male' ? 'male' : 'female',
              calendarType: r.calendar_type === 'lunar' ? 'lunar' : 'solar',
              year: r.year,
              month: r.month,
              day: r.day,
              hour: r.hour,
              minute: r.minute,
              birthCity: r.birth_city,
              birthEditCount: 0,
              createdAt: r.created_at,
              updatedAt: r.updated_at,
            })),
          });
        } catch {
          return jsonResponse({ ok: true, items: [] });
        }
      }

      if (pathname === '/api/calendar/profiles' && request.method === 'POST') {
        const body = (await request.json()) as Record<string, unknown>;
        const validated = validateRealBirthInput(body);
        if (!validated.ok) {
          return jsonResponse({ ok: false, error: validated.error }, 400);
        }
        const { name, gender, calendarType, year, month, day, hour, minute, birthCity } =
          validated.data;

        const requestedChartId =
          typeof body.chartId === 'string' ? body.chartId.trim().slice(0, 100) : '';
        if (requestedChartId) {
          const ownerCheck = await verifyChartOwnership(env, user.id, requestedChartId);
          if (ownerCheck === 'foreign') {
            return jsonResponse({ ok: false, error: '此命盤編號已屬於其他帳號，無法建立' }, 403);
          }
          if (ownerCheck === 'owned') {
            return jsonResponse({ ok: false, error: '此命盤編號已存在，請直接切換使用' }, 409);
          }
        }

        // Deduplicate by (line_user_id, calendar_type, year, month, day, gender)
        // Same birthday with different gender is treated as a distinct chart
        const dupProfile = await env.DB.prepare(
          `SELECT chart_id, name FROM calendar_profiles
           WHERE line_user_id = ?1 AND calendar_type = ?2 AND year = ?3 AND month = ?4 AND day = ?5 AND gender = ?6
           LIMIT 1`
        )
          .bind(user.id, calendarType, year, month, day, gender)
          .first<{ chart_id: string; name: string }>();

        if (dupProfile) {
          return jsonResponse(
            {
              ok: false,
              duplicateChartId: dupProfile.chart_id,
              duplicateName: dupProfile.name,
              error: `您已建立過相同生日與性別的命盤「${dupProfile.name}」，請直接切換使用以免重複付費`,
            },
            409
          );
        }

        const chartId =
          requestedChartId ||
          `cal_profile_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const now = new Date().toISOString();

        try {
          await env.DB.prepare(
            `INSERT INTO calendar_profiles (chart_id, line_user_id, name, gender, calendar_type, year, month, day, hour, minute, birth_city, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12)`
          )
            .bind(
              chartId,
              user.id,
              name,
              gender,
              calendarType,
              year,
              month,
              day,
              hour,
              minute,
              birthCity,
              now
            )
            .run();
        } catch (insertErr) {
          const msg = insertErr instanceof Error ? insertErr.message : String(insertErr);
          if (msg.includes('UNIQUE')) {
            const raceDup = await env.DB.prepare(
              `SELECT chart_id, name FROM calendar_profiles
               WHERE line_user_id = ?1 AND calendar_type = ?2 AND year = ?3 AND month = ?4 AND day = ?5 AND gender = ?6
               LIMIT 1`
            )
              .bind(user.id, calendarType, year, month, day, gender)
              .first<{ chart_id: string; name: string }>();
            if (raceDup) {
              return jsonResponse(
                {
                  ok: false,
                  duplicateChartId: raceDup.chart_id,
                  duplicateName: raceDup.name,
                  error: `您已建立過相同生日與性別的命盤「${raceDup.name}」，請直接切換使用以免重複付費`,
                },
                409
              );
            }
          }
          throw insertErr;
        }

        console.log(JSON.stringify({ event: 'calendar_profile_created', chartId, userId: user.id }));
        return jsonResponse(
          {
            ok: true,
            profile: {
              chartId,
              name,
              gender,
              calendarType,
              year,
              month,
              day,
              hour,
              minute,
              birthCity,
              birthEditCount: 0,
              createdAt: now,
              updatedAt: now,
            },
          },
          201
        );
      }

      // === ONE-TIME BIRTH CORRECTION AFTER UNLOCK (Strictly owner-scoped, audited in D1, max 1 per chart) ===
      if (pathname === '/api/calendar/profiles/correct' && request.method === 'POST') {
        const body = (await request.json()) as Record<string, unknown>;
        const chartId = typeof body.chartId === 'string' ? body.chartId.trim().slice(0, 100) : '';
        if (!chartId || chartId === SAMPLE_CHART_ID) {
          return jsonResponse({ ok: false, error: '無效的命盤編號' }, 400);
        }

        const ownership = await verifyChartOwnership(env, user.id, chartId);
        if (ownership === 'foreign') {
          return jsonResponse({ ok: false, error: '無權修改其他帳號的命盤生辰' }, 403);
        }
        if (ownership === 'not_found') {
          return jsonResponse({ ok: false, error: '找不到此命盤' }, 404);
        }

        const validated = validateRealBirthInput(body);
        if (!validated.ok) {
          return jsonResponse({ ok: false, error: validated.error }, 400);
        }
        const { name, gender, calendarType, year, month, day, hour, minute, birthCity } =
          validated.data;

        const subRow = await env.DB.prepare(
          `SELECT unlock_start, unlock_end
           FROM calendar_chart_subscriptions
           WHERE line_user_id = ?1 AND chart_id = ?2`
        )
          .bind(user.id, chartId)
          .first<{ unlock_start: string; unlock_end: string }>();

        let loveUnlockedRow: { chart_id: string } | null = null;
        if (!subRow) {
          try {
            loveUnlockedRow = await env.DB.prepare(
              `SELECT chart_id FROM love_chart_unlocks WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
            )
              .bind(user.id, chartId)
              .first<{ chart_id: string }>();
          } catch {
            loveUnlockedRow = null;
          }
        }

        if (!subRow && !loveUnlockedRow) {
          return jsonResponse(
            { ok: false, error: '此命盤尚未解鎖，未解鎖前可直接新增正確生辰命盤' },
            400
          );
        }

        const currentEditCount = await getBirthEditCountSafe(env, user.id, chartId);
        if (currentEditCount >= 1) {
          return jsonResponse(
            {
              ok: false,
              error: '此命盤已使用過 1 次生辰修正機會，無法再次修改（如需查看另一人請新增命盤）',
            },
            409
          );
        }

        const profRow = await env.DB.prepare(
          `SELECT name, gender, calendar_type, year, month, day, hour, minute, birth_city
           FROM calendar_profiles
           WHERE line_user_id = ?1 AND chart_id = ?2`
        )
          .bind(user.id, chartId)
          .first<{
            name: string;
            gender: string;
            calendar_type: string;
            year: number;
            month: number;
            day: number;
            hour: number | null;
            minute: number;
            birth_city: string;
          }>();

        const chartLabel = (
          (typeof body.chartLabel === 'string' && body.chartLabel.trim()) ||
          `${name}（${year}/${month}/${day}）`
        ).slice(0, 60);
        const now = new Date().toISOString();

        const beforeSnapshot = profRow || body.before || {};
        const afterSnapshot = {
          name,
          gender,
          calendarType,
          year,
          month,
          day,
          hour,
          minute,
          birthCity,
        };

        const stmts: D1PreparedStatement[] = [
          env.DB.prepare(
            `INSERT INTO calendar_birth_edit_logs (line_user_id, chart_id, before_json, after_json, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5)`
          ).bind(user.id, chartId, JSON.stringify(beforeSnapshot), JSON.stringify(afterSnapshot), now),
          env.DB.prepare(
            `UPDATE calendar_chart_subscriptions
             SET chart_label = ?1, updated_at = ?2
             WHERE line_user_id = ?3 AND chart_id = ?4`
          ).bind(chartLabel, now, user.id, chartId),
        ];

        if (profRow) {
          // Strict WHERE line_user_id = user.id so it can NEVER overwrite another user's row
          stmts.push(
            env.DB.prepare(
              `UPDATE calendar_profiles
               SET name = ?1, gender = ?2, calendar_type = ?3, year = ?4, month = ?5, day = ?6,
                   hour = ?7, minute = ?8, birth_city = ?9, updated_at = ?10
               WHERE chart_id = ?11 AND line_user_id = ?12`
            ).bind(
              name,
              gender,
              calendarType,
              year,
              month,
              day,
              hour,
              minute,
              birthCity,
              now,
              chartId,
              user.id
            )
          );
        }

        try {
          await env.DB.batch(stmts);
        } catch (batchErr) {
          const msg = batchErr instanceof Error ? batchErr.message : String(batchErr);
          if (msg.includes('UNIQUE')) {
            return jsonResponse(
              {
                ok: false,
                error: '您的帳號下已有相同生日與性別的命盤，無法重複修正為同一組生辰',
              },
              409
            );
          }
          throw batchErr;
        }
        console.log(JSON.stringify({ event: 'calendar_birth_corrected', chartId, userId: user.id }));
        return jsonResponse({ ok: true, chartId, birthEditCount: 1, profile: afterSnapshot });
      }

      if (pathname === '/api/admin/calendar-birth-edits' && request.method === 'GET') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const rows = await env.DB.prepare(
          `SELECT id, line_user_id, chart_id, before_json, after_json, created_at
           FROM calendar_birth_edit_logs
           ORDER BY created_at DESC
           LIMIT 50`
        ).all<{
          id: number;
          line_user_id: string;
          chart_id: string;
          before_json: string;
          after_json: string;
          created_at: string;
        }>();
        return jsonResponse({ items: rows.results || [] });
      }

      if (pathname === '/api/calendar/redeem-code' && request.method === 'POST') {
        const body = (await request.json()) as {
          code?: string;
          chartId?: string;
          chartLabel?: string;
        };
        const code = (body.code || '').trim().toUpperCase();
        const chartId = (body.chartId || '').trim().slice(0, 100);
        const chartLabel = (body.chartLabel || '').trim().slice(0, 60);

        if (!code) {
          return jsonResponse({ ok: false, error: '請輸入解鎖碼' }, 400);
        }
        if (!chartId || chartId === SAMPLE_CHART_ID) {
          return jsonResponse(
            { ok: false, error: '請先切換為您自己的命盤再輸入解鎖碼（範例命盤不可解鎖）' },
            400
          );
        }
        const redeemOwner = await verifyChartOwnership(env, user.id, chartId);
        if (redeemOwner === 'foreign') {
          return jsonResponse({ ok: false, error: '無權為其他帳號的命盤套用解鎖碼' }, 403);
        }
        if (redeemOwner === 'not_found') {
          return jsonResponse({ ok: false, error: '找不到屬於您帳號的命盤' }, 404);
        }

        const codeRow = await env.DB.prepare(
          `SELECT code, used_by_user_id FROM calendar_unlock_codes WHERE code = ?1`
        )
          .bind(code)
          .first<{ code: string; used_by_user_id: string }>();

        if (!codeRow) {
          return jsonResponse({ ok: false, error: '解鎖碼無效，請確認大小寫與拼字' }, 404);
        }
        if (codeRow.used_by_user_id && codeRow.used_by_user_id !== user.id) {
          return jsonResponse(
            { ok: false, error: '此解鎖碼已被其他帳號使用過，一組碼僅限解鎖一份命盤' },
            409
          );
        }
        if (codeRow.used_by_user_id === user.id) {
          return jsonResponse(
            { ok: false, error: '此解鎖碼已使用過（每組解鎖碼僅能解鎖一份命盤一次）' },
            409
          );
        }

        const nowDate = new Date();
        const nowIso = nowDate.toISOString();

        // Atomic one-time claim + bind to (user.id, chartId)
        const claimRes = await env.DB.prepare(
          `UPDATE calendar_unlock_codes
           SET used_by_user_id = ?1, used_at = ?2, used_chart_id = ?3, used_chart_label = ?4
           WHERE code = ?5 AND used_by_user_id = ''`
        )
          .bind(user.id, nowIso, chartId, chartLabel, code)
          .run();

        if ((claimRes.meta?.changes ?? 0) === 0) {
          return jsonResponse({ ok: false, error: '此解鎖碼剛被使用，請聯繫天心仙姑確認' }, 409);
        }

        const period = await extendCalendarSubscription(
          env,
          user.id,
          chartId,
          chartLabel,
          `code:${code}`,
          nowDate
        );
        const todayYmd = getTaiwanTodayYmdWorker(nowDate);
        const state = evaluateCalendarSubscription(period.unlockStart, period.unlockEnd, todayYmd);

        console.log(
          JSON.stringify({
            event: 'calendar_code_redeemed',
            code,
            userId: user.id,
            chartId,
            unlockStart: period.unlockStart,
            unlockEnd: period.unlockEnd,
          })
        );
        return jsonResponse({
          ok: true,
          chartId,
          todayYmd,
          status: state.status,
          unlockStart: period.unlockStart,
          unlockEnd: period.unlockEnd,
          daysRemaining: state.daysRemaining,
          isExpiringSoon: state.isExpiringSoon,
          canDownloadIcs: state.canDownloadIcs,
        });
      }

      // === ADMIN CALENDAR UNLOCK CODES (Owner LINE ID only) ===
      if (pathname === '/api/admin/calendar-codes' && request.method === 'GET') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const rows = await env.DB.prepare(
          `SELECT code, label, used_by_user_id, used_at, used_chart_id, used_chart_label, created_at
           FROM calendar_unlock_codes
           ORDER BY CASE WHEN used_by_user_id = '' THEN 0 ELSE 1 END, created_at DESC
           LIMIT 50`
        ).all<{
          code: string;
          label: string;
          used_by_user_id: string;
          used_at: string;
          used_chart_id: string;
          used_chart_label: string;
          created_at: string;
        }>();

        return jsonResponse({
          items: (rows.results || []).map((r) => ({
            code: r.code,
            label: r.label,
            used: Boolean(r.used_by_user_id),
            usedAt: r.used_at,
            usedChartId: r.used_chart_id || '',
            usedChartLabel: r.used_chart_label || '',
            createdAt: r.created_at,
          })),
        });
      }

      if (pathname === '/api/admin/calendar-codes' && request.method === 'POST') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const body = (await request.json()) as { code?: string; label?: string };
        const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
        const code =
          (body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') ||
          `CAL-${randomSuffix}`;
        const label = (body.label || '一年期手動收款解鎖碼').trim().slice(0, 40);
        const now = new Date().toISOString();

        await env.DB.prepare(
          `INSERT INTO calendar_unlock_codes (code, target_year, label, used_by_user_id, used_at, created_at)
           VALUES (?1, 0, ?2, '', '', ?3)`
        )
          .bind(code, label, now)
          .run();

        console.log(JSON.stringify({ event: 'admin_calendar_code_created', code }));
        return jsonResponse({ ok: true, code, label }, 201);
      }

      // === LOVE ONE-TIME UNLOCK CODE REDEEM (Per-Chart, Single-Use) ===
      if (pathname === '/api/love/redeem-code' && request.method === 'POST') {
        const body = (await request.json()) as {
          code?: string;
          chartId?: string;
          chartLabel?: string;
        };
        const code = (body.code || '').trim().toUpperCase();
        const chartId = (body.chartId || '').trim().slice(0, 100);
        const chartLabel = (body.chartLabel || '').trim().slice(0, 60);

        if (!code) {
          return jsonResponse({ ok: false, error: '請輸入解鎖碼' }, 400);
        }
        if (!chartId || chartId === SAMPLE_CHART_ID) {
          return jsonResponse(
            { ok: false, error: '請先切換為您自己的命盤再輸入解鎖碼（範例命盤不可解鎖）' },
            400
          );
        }
        const redeemOwner = await verifyChartOwnership(env, user.id, chartId);
        if (redeemOwner === 'foreign') {
          return jsonResponse({ ok: false, error: '無權為其他帳號的命盤套用解鎖碼' }, 403);
        }
        if (redeemOwner === 'not_found') {
          return jsonResponse({ ok: false, error: '找不到屬於您帳號的命盤' }, 404);
        }

        // Guard: do not consume a single-use code if this chart is already unlocked
        const existingUnlock = await env.DB.prepare(
          `SELECT unlocked_at FROM love_chart_unlocks WHERE line_user_id = ?1 AND chart_id = ?2 LIMIT 1`
        )
          .bind(user.id, chartId)
          .first<{ unlocked_at: string }>();
        if (existingUnlock) {
          return jsonResponse(
            { ok: false, error: '這份命盤已經解鎖過感情正緣，無需重複使用解鎖碼' },
            409
          );
        }

        const codeRow = await env.DB.prepare(
          `SELECT code, used_by_user_id FROM love_unlock_codes WHERE code = ?1`
        )
          .bind(code)
          .first<{ code: string; used_by_user_id: string }>();

        if (!codeRow) {
          return jsonResponse({ ok: false, error: '解鎖碼無效，請確認大小寫與拼字' }, 404);
        }
        if (codeRow.used_by_user_id && codeRow.used_by_user_id !== user.id) {
          return jsonResponse(
            { ok: false, error: '此解鎖碼已被其他帳號使用過，一組碼僅限解鎖一份命盤' },
            409
          );
        }
        if (codeRow.used_by_user_id === user.id) {
          return jsonResponse(
            { ok: false, error: '此解鎖碼已使用過（每組解鎖碼僅能解鎖一份命盤一次）' },
            409
          );
        }

        const nowIso = new Date().toISOString();
        const claimRes = await env.DB.prepare(
          `UPDATE love_unlock_codes
           SET used_by_user_id = ?1, used_at = ?2, used_chart_id = ?3, used_chart_label = ?4
           WHERE code = ?5 AND used_by_user_id = ''`
        )
          .bind(user.id, nowIso, chartId, chartLabel, code)
          .run();

        if ((claimRes.meta?.changes ?? 0) === 0) {
          return jsonResponse({ ok: false, error: '此解鎖碼剛被使用，請聯繫天心仙姑確認' }, 409);
        }

        await env.DB.prepare(
          `INSERT OR REPLACE INTO love_chart_unlocks
           (line_user_id, chart_id, chart_label, source, merchant_trade_no, unlocked_at, updated_at)
           VALUES (?1, ?2, ?3, 'code', ?4, ?5, ?5)`
        )
          .bind(user.id, chartId, chartLabel, `code:${code}`, nowIso)
          .run();

        console.log(
          JSON.stringify({
            event: 'love_code_redeemed',
            code,
            userId: user.id,
            chartId,
          })
        );
        return jsonResponse({ ok: true, chartId, unlocked: true });
      }

      // === ADMIN LOVE UNLOCK CODES (Owner LINE ID only) ===
      if (pathname === '/api/admin/love-codes' && request.method === 'GET') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const rows = await env.DB.prepare(
          `SELECT code, label, used_by_user_id, used_at, used_chart_id, used_chart_label, created_at
           FROM love_unlock_codes
           ORDER BY CASE WHEN used_by_user_id = '' THEN 0 ELSE 1 END, created_at DESC
           LIMIT 50`
        ).all<{
          code: string;
          label: string;
          used_by_user_id: string;
          used_at: string;
          used_chart_id: string;
          used_chart_label: string;
          created_at: string;
        }>();

        return jsonResponse({
          items: (rows.results || []).map((r) => ({
            code: r.code,
            label: r.label,
            used: Boolean(r.used_by_user_id),
            usedAt: r.used_at,
            usedChartId: r.used_chart_id || '',
            usedChartLabel: r.used_chart_label || '',
            createdAt: r.created_at,
          })),
        });
      }

      if (pathname === '/api/admin/love-codes' && request.method === 'POST') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const body = (await request.json()) as { code?: string; label?: string };
        const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
        const code =
          (body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') ||
          `LOVE-${randomSuffix}`;
        const label = (body.label || '感情正緣一次性解鎖碼').trim().slice(0, 40);
        const now = new Date().toISOString();

        await env.DB.prepare(
          `INSERT INTO love_unlock_codes (code, label, used_by_user_id, used_at, created_at)
           VALUES (?1, ?2, '', '', ?3)`
        )
          .bind(code, label, now)
          .run();

        console.log(JSON.stringify({ event: 'admin_love_code_created', code }));
        return jsonResponse({ ok: true, code, label }, 201);
      }

      // === QUICK CHESS HISTORY (Scoped strictly to user.id) ===
      if (pathname === '/api/quick-chess' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT payload_json FROM quick_chess_history WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 100`
        )
          .bind(user.id)
          .all<{ payload_json: string }>();
        const items = (rows.results || []).map((r) => JSON.parse(r.payload_json));
        return jsonResponse({ items });
      }

      if (pathname === '/api/quick-chess' && request.method === 'POST') {
        const item = (await request.json()) as {
          id?: string;
          topic?: string;
          createdAt?: string;
          analysis?: { gains?: number; losses?: number };
        };
        if (!item?.id) return jsonResponse({ error: 'Missing quick chess id' }, 400);

        await env.DB.prepare(
          `INSERT OR REPLACE INTO quick_chess_history (id, user_id, user_email, topic, gains, losses, payload_json, created_at)
           VALUES (?1, ?2, '', ?3, ?4, ?5, ?6, ?7)`
        )
          .bind(
            item.id,
            user.id,
            item.topic || '即時象棋單卦',
            item.analysis?.gains ?? 0,
            item.analysis?.losses ?? 0,
            JSON.stringify(item),
            item.createdAt || new Date().toISOString()
          )
          .run();

        console.log(JSON.stringify({ event: 'quick_chess_saved', id: item.id, userId: user.id }));
        return jsonResponse({ ok: true, id: item.id }, 201);
      }

      if (pathname.startsWith('/api/quick-chess/') && request.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/quick-chess/'.length));
        await env.DB.prepare('DELETE FROM quick_chess_history WHERE id = ?1 AND user_id = ?2')
          .bind(id, user.id)
          .run();
        return jsonResponse({ ok: true, id });
      }

      // === CHECK IF CURRENT USER ALREADY REVIEWED A SPECIFIC SOURCE ===
      if (pathname === '/api/reviews/check' && request.method === 'GET') {
        const sourceId = (url.searchParams.get('sourceId') || '').trim();
        if (!sourceId) {
          return jsonResponse({ reviewed: false });
        }
        const row = await env.DB.prepare(
          `SELECT id, status, reward_granted FROM reviews WHERE user_id = ?1 AND source_id = ?2 LIMIT 1`
        )
          .bind(user.id, sourceId)
          .first<{ id: string; status: string; reward_granted: number }>();

        if (!row) return jsonResponse({ reviewed: false });
        return jsonResponse({
          reviewed: true,
          status: row.status,
          rewardGranted: Boolean(row.reward_granted),
        });
      }

      // === USER REVIEW SUBMISSION (Pre-moderated; +3 quick chess tickets granted on approval for life_report only) ===
      if (pathname === '/api/reviews' && request.method === 'POST') {
        const body = (await request.json()) as {
          displayNameMasked?: string;
          city?: string;
          dayMasterTag?: string;
          sourceType?: string;
          sourceId?: string;
          rating?: number;
          content?: string;
        };

        const content = (body.content || '').trim();
        if (content.length < 8) {
          return jsonResponse({ error: '心得內容請至少輸入 8 個字喔！' }, 400);
        }
        if (content.length > 220) {
          return jsonResponse({ error: '心得內容請精簡在 220 字以內' }, 400);
        }

        const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating) || 5)));
        const sourceType = body.sourceType === 'quick_chess' ? 'quick_chess' : 'life_report';
        const sourceId = (body.sourceId || '').trim().slice(0, 80);

        if (sourceId) {
          const existing = await env.DB.prepare(
            `SELECT id FROM reviews WHERE user_id = ?1 AND source_id = ?2 LIMIT 1`
          )
            .bind(user.id, sourceId)
            .first<{ id: string }>();
          if (existing) {
            return jsonResponse({ error: '這份結果您已經送出過評價囉，感謝您的回饋！' }, 409);
          }
        }

        const masked =
          (body.displayNameMasked || '').trim().slice(0, 20) ||
          `${(user.displayName || '善').slice(0, 1)}**`;
        const city = (body.city || '').trim().slice(0, 16);
        const dayMasterTag = (body.dayMasterTag || '終身命盤善信').trim().slice(0, 40);
        const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const now = new Date().toISOString();

        await env.DB.prepare(
          `INSERT INTO reviews (id, user_id, display_name_masked, city, day_master_tag, source_type, source_id, rating, content, status, reward_granted, created_at, reviewed_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'pending', 0, ?10, '')`
        )
          .bind(id, user.id, masked, city, dayMasterTag, sourceType, sourceId, rating, content, now)
          .run();

        console.log(JSON.stringify({ event: 'review_submitted', id, userId: user.id, sourceType }));
        return jsonResponse({ ok: true, id, status: 'pending' }, 201);
      }

      // === USER PENDING PAID LIFE_REPORT AUTO-UNLOCKS (handles ATM/CVS transfers & Admin manual confirmations) ===
      if (pathname === '/api/orders/pending-life-unlocks' && request.method === 'GET') {
        try {
          const paidOrders = await env.DB.prepare(
            `SELECT merchant_trade_no, amount, chart_id, chart_label, paid_at, created_at
             FROM orders
             WHERE user_id = ?1 AND product_type = 'life_report' AND status = 'paid'
             ORDER BY COALESCE(paid_at, created_at) DESC
             LIMIT 20`
          )
            .bind(user.id)
            .all<{
              merchant_trade_no: string;
              amount: number;
              chart_id: string;
              chart_label: string;
              paid_at: string;
              created_at: string;
            }>();

          const userReports = await env.DB.prepare(
            `SELECT id FROM reports WHERE user_id = ?1`
          )
            .bind(user.id)
            .all<{ id: string }>();
          const existingReportIds = new Set(userReports.results.map((r) => r.id));

          const payloadMap = new Map<string, { payloadJson: string; claimed: number }>();
          try {
            const payloads = await env.DB.prepare(
              `SELECT merchant_trade_no, payload_json, claimed FROM order_pending_payloads WHERE user_id = ?1`
            )
              .bind(user.id)
              .all<{ merchant_trade_no: string; payload_json: string; claimed: number }>();
            for (const row of payloads.results) {
              payloadMap.set(row.merchant_trade_no, {
                payloadJson: row.payload_json,
                claimed: row.claimed,
              });
            }
          } catch {
            // table may not exist yet
          }

          const items: Array<{
            merchantTradeNo: string;
            amount: number;
            chartId: string;
            chartLabel: string;
            paidAt: string;
            pendingPayload: { input: unknown; chessLifeChart: unknown } | null;
          }> = [];

          for (const ord of paidOrders.results) {
            if (ord.chart_id && existingReportIds.has(ord.chart_id)) continue;
            const saved = payloadMap.get(ord.merchant_trade_no);
            if (saved && saved.claimed === 1) continue;
            let parsedPayload: { input: unknown; chessLifeChart: unknown } | null = null;
            if (saved?.payloadJson) {
              try {
                const p = JSON.parse(saved.payloadJson) as { input?: unknown; chessLifeChart?: unknown };
                if (p?.input && p?.chessLifeChart) {
                  parsedPayload = { input: p.input, chessLifeChart: p.chessLifeChart };
                }
              } catch {
                // ignore malformed json
              }
            }
            items.push({
              merchantTradeNo: ord.merchant_trade_no,
              amount: ord.amount,
              chartId: ord.chart_id || '',
              chartLabel: ord.chart_label || '',
              paidAt: ord.paid_at || ord.created_at,
              pendingPayload: parsedPayload,
            });
          }

          return jsonResponse({ ok: true, items });
        } catch {
          return jsonResponse({ ok: true, items: [] });
        }
      }

      if (
        pathname.startsWith('/api/orders/') &&
        pathname.endsWith('/mark-claimed') &&
        request.method === 'POST'
      ) {
        const tradeNo = decodeURIComponent(
          pathname.slice('/api/orders/'.length, -'/mark-claimed'.length)
        ).trim();
        const body = (await request.json().catch(() => ({}))) as { chartId?: string };
        const chartId = (body.chartId || '').trim().slice(0, 100);
        if (!tradeNo) return jsonResponse({ ok: false, error: 'Missing tradeNo' }, 400);

        const ord = await env.DB.prepare(
          `SELECT merchant_trade_no, user_id, status FROM orders WHERE merchant_trade_no = ?1`
        )
          .bind(tradeNo)
          .first<{ merchant_trade_no: string; user_id: string; status: string }>();
        if (!ord || ord.user_id !== user.id || ord.status !== 'paid') {
          return jsonResponse({ ok: false, error: '找不到已付款訂單' }, 404);
        }

        if (chartId) {
          await env.DB.prepare(
            `UPDATE orders SET chart_id = ?1 WHERE merchant_trade_no = ?2 AND user_id = ?3`
          )
            .bind(chartId, tradeNo, user.id)
            .run();
        }
        try {
          await env.DB.prepare(
            `INSERT INTO order_pending_payloads (merchant_trade_no, user_id, chart_id, payload_json, claimed, created_at)
             VALUES (?1, ?2, ?3, '{}', 1, ?4)
             ON CONFLICT(merchant_trade_no) DO UPDATE SET claimed = 1, chart_id = CASE WHEN ?3 != '' THEN ?3 ELSE chart_id END`
          )
            .bind(tradeNo, user.id, chartId, new Date().toISOString())
            .run();
        } catch {
          // ignore if table not migrated
        }
        return jsonResponse({ ok: true, merchantTradeNo: tradeNo, chartId });
      }

      // === USER: LIST ALL OWN ORDERS WITH TRANSFER / VIRTUAL ACCOUNT / LAST-5 STATUS ===
      if (pathname === '/api/orders/my' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT o.merchant_trade_no, o.product_type, o.amount, o.chart_id, o.chart_label,
                  o.status, o.fulfilled, o.payment_type, o.created_at, o.paid_at,
                  m.transfer_state, m.bank_code, m.v_account, m.payment_no, m.expire_date,
                  m.last5, m.last5_updated_at, m.activated_at, m.activation_method
           FROM orders o
           LEFT JOIN order_transfer_meta m ON m.merchant_trade_no = o.merchant_trade_no
           WHERE o.user_id = ?1
           ORDER BY o.created_at DESC
           LIMIT 50`
        )
          .bind(user.id)
          .all<Record<string, unknown>>();

        const items = rows.results.map((r) => {
          const fulfilled = r.fulfilled === 1;
          const rawState = String(r.transfer_state || '');
          const expireDate = String(r.expire_date || '');
          const expiredByDate = !fulfilled && Boolean(expireDate) && isExpireDatePassed(expireDate);
          let displayState: 'pending_payment' | 'verifying' | 'activated' | 'expired' = 'pending_payment';
          if (fulfilled || rawState === 'paid_auto' || rawState === 'paid_manual') {
            displayState = 'activated';
          } else if (
            rawState === 'expired' ||
            rawState === 'invalid' ||
            rawState === 'refunded' ||
            r.status === 'failed' ||
            expiredByDate
          ) {
            displayState = 'expired';
          } else if (rawState === 'verifying' || rawState === 'manual_review') {
            // Section 6: manual_review displays as '付款確認中' to guest (never shows internal error details)
            displayState = 'verifying';
          } else {
            displayState = 'pending_payment';
          }

          return {
            merchantTradeNo: String(r.merchant_trade_no),
            productType: String(r.product_type),
            amount: Number(r.amount || 0),
            chartId: String(r.chart_id || ''),
            chartLabel: String(r.chart_label || ''),
            displayState,
            fulfilled,
            paymentType: String(r.payment_type || ''),
            bankCode: String(r.bank_code || ''),
            vAccount: String(r.v_account || ''),
            paymentNo: String(r.payment_no || ''),
            expireDate,
            last5: String(r.last5 || ''),
            last5UpdatedAt: String(r.last5_updated_at || ''),
            createdAt: String(r.created_at || ''),
            paidAt: String(r.paid_at || ''),
            activatedAt: String(r.activated_at || r.paid_at || ''),
          };
        });
        return jsonResponse({ ok: true, items });
      }

      // === USER: SUBMIT / UPDATE 5-DIGIT BANK TRANSFER ACCOUNT SUFFIX (ALL 5 PRODUCTS, NEVER AUTO-ACTIVATES) ===
      if (
        pathname.startsWith('/api/orders/') &&
        pathname.endsWith('/last5') &&
        request.method === 'POST'
      ) {
        const tradeNo = decodeURIComponent(
          pathname.slice('/api/orders/'.length, -'/last5'.length)
        ).trim();
        const body = (await request.json().catch(() => ({}))) as { last5?: string };
        const last5 = (body.last5 || '').trim();
        if (!/^\d{5}$/.test(last5)) {
          return jsonResponse({ ok: false, error: '請輸入正確的 5 位數字轉帳帳號後五碼（例如 12345）' }, 400);
        }

        const ord = await env.DB.prepare(
          `SELECT o.merchant_trade_no, o.user_id, o.fulfilled, o.status, m.transfer_state, m.expire_date
           FROM orders o
           LEFT JOIN order_transfer_meta m ON m.merchant_trade_no = o.merchant_trade_no
           WHERE o.merchant_trade_no = ?1`
        )
          .bind(tradeNo)
          .first<{
            merchant_trade_no: string;
            user_id: string;
            fulfilled: number;
            status: string;
            transfer_state: string | null;
            expire_date: string | null;
          }>();
        if (!ord || ord.user_id !== user.id) {
          return jsonResponse({ ok: false, error: '找不到屬於您的訂單' }, 404);
        }
        if (ord.fulfilled === 1) {
          return jsonResponse({ ok: false, error: '此訂單已完成付款並開通，無需再填寫後五碼' }, 409);
        }
        const rawSt = String(ord.transfer_state || '');
        if (
          rawSt === 'expired' ||
          rawSt === 'invalid' ||
          rawSt === 'refunded' ||
          ord.status === 'failed' ||
          (ord.expire_date && isExpireDatePassed(ord.expire_date))
        ) {
          return jsonResponse({ ok: false, error: '此訂單已取消或逾期，無法回填後五碼，請重新下單' }, 409);
        }

        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO order_transfer_meta (merchant_trade_no, user_id, transfer_state, last5, last5_updated_at, updated_at)
           VALUES (?1, ?2, 'verifying', ?3, ?4, ?4)
           ON CONFLICT(merchant_trade_no) DO UPDATE SET
             transfer_state = CASE WHEN transfer_state IN ('paid_auto','paid_manual','manual_review') THEN transfer_state ELSE 'verifying' END,
             last5 = ?3,
             last5_updated_at = ?4,
             updated_at = ?4`
        )
          .bind(tradeNo, user.id, last5, now)
          .run();

        return jsonResponse({ ok: true, merchantTradeNo: tradeNo, last5, last5UpdatedAt: now });
      }

      // === ADMIN: LIST & MANUALLY CONFIRM ECPAY / BANK TRANSFER ORDERS ===
      if (pathname === '/api/admin/orders' && request.method === 'GET') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Admin only' }, 403);
        }
        const rows = await env.DB.prepare(
          `SELECT o.merchant_trade_no, o.user_id, o.product_type, o.amount, o.coupon_code,
                  o.chart_id, o.chart_label, o.status, o.fulfilled, o.ecpay_trade_no,
                  o.payment_type, o.created_at, o.paid_at,
                  u.display_name AS user_name,
                  m.transfer_state, m.bank_code, m.v_account, m.payment_no, m.expire_date,
                  m.last5, m.last5_updated_at, m.activated_at, m.activation_method, m.manual_reason
           FROM orders o
           LEFT JOIN users u ON u.line_user_id = o.user_id
           LEFT JOIN order_transfer_meta m ON m.merchant_trade_no = o.merchant_trade_no
           ORDER BY o.created_at DESC
           LIMIT 150`
        ).all<Record<string, unknown>>();

        const reportIds = new Set<string>();
        const repRows = await env.DB.prepare(`SELECT id FROM reports`).all<{ id: string }>();
        for (const r of repRows.results) reportIds.add(r.id);

        const hiddenKeySet = new Set<string>();
        try {
          const hidRows = await env.DB.prepare(
            `SELECT line_user_id, item_id FROM user_hidden_items WHERE item_type = 'chart'`
          ).all<{ line_user_id: string; item_id: string }>();
          for (const h of hidRows.results) hiddenKeySet.add(`${h.line_user_id}|${h.item_id}`);
        } catch {
          // ignore
        }

        const payloadStatusMap = new Map<string, { hasPayload: boolean; claimed: boolean }>();
        try {
          const pRows = await env.DB.prepare(
            `SELECT merchant_trade_no, payload_json, claimed FROM order_pending_payloads`
          ).all<{ merchant_trade_no: string; payload_json: string; claimed: number }>();
          for (const p of pRows.results) {
            payloadStatusMap.set(p.merchant_trade_no, {
              hasPayload: Boolean(p.payload_json && p.payload_json.length > 10),
              claimed: p.claimed === 1,
            });
          }
        } catch {
          // ignore
        }

        let manualQueue: Array<Record<string, unknown>> = [];
        try {
          const qRows = await env.DB.prepare(
            `SELECT * FROM order_manual_queue ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 80`
          ).all<Record<string, unknown>>();
          manualQueue = qRows.results.map((q) => ({
            id: q.id,
            merchantTradeNo: q.merchant_trade_no || '',
            ecpayTradeNo: q.ecpay_trade_no || '',
            userId: q.user_id || '',
            reason: q.reason || '',
            expectedAmount: q.expected_amount,
            receivedAmount: q.received_amount,
            paymentType: q.payment_type || '',
            last5: q.last5 || '',
            rawPayloadJson: q.raw_payload_json || '{}',
            status: q.status || 'pending',
            resolutionNote: q.resolution_note || '',
            resolvedBy: q.resolved_by || '',
            resolvedAt: q.resolved_at || '',
            createdAt: q.created_at || '',
          }));
        } catch {
          // ignore if migration 0017 not yet applied
        }

        const items = rows.results.map((r) => {
          const tradeNo = String(r.merchant_trade_no);
          const uid = String(r.user_id);
          const cid = String(r.chart_id || '');
          const pInfo = payloadStatusMap.get(tradeNo);
          const hasReport = Boolean(cid && reportIds.has(cid));
          const isHiddenChart = Boolean(cid && hiddenKeySet.has(`${uid}|${cid}`));
          const fulfilled = r.fulfilled === 1;
          const expireDate = String(r.expire_date || '');
          const rawState = String(r.transfer_state || '');
          let transferState = rawState;
          if (!transferState) {
            transferState = fulfilled
              ? String(r.payment_type) === 'ADMIN_MANUAL_CONFIRM'
                ? 'paid_manual'
                : 'paid_auto'
              : r.status === 'failed'
              ? 'expired'
              : 'pending_payment';
          } else if (!fulfilled && expireDate && isExpireDatePassed(expireDate) && transferState !== 'manual_review') {
            transferState = 'expired';
          }

          return {
            merchantTradeNo: tradeNo,
            userId: uid,
            userName: String(r.user_name || uid.slice(0, 10)),
            productType: String(r.product_type),
            amount: Number(r.amount || 0),
            couponCode: String(r.coupon_code || ''),
            chartId: cid,
            chartLabel: String(r.chart_label || ''),
            status: String(r.status),
            transferState,
            fulfilled,
            ecpayTradeNo: String(r.ecpay_trade_no || ''),
            paymentType: String(r.payment_type || ''),
            bankCode: String(r.bank_code || ''),
            vAccount: String(r.v_account || ''),
            paymentNo: String(r.payment_no || ''),
            expireDate,
            last5: String(r.last5 || ''),
            last5UpdatedAt: String(r.last5_updated_at || ''),
            activatedAt: String(r.activated_at || r.paid_at || ''),
            activationMethod: String(
              r.activation_method ||
                (fulfilled ? (String(r.payment_type) === 'ADMIN_MANUAL_CONFIRM' ? 'manual' : 'auto') : '')
            ),
            manualReason: String(r.manual_reason || ''),
            createdAt: String(r.created_at),
            paidAt: String(r.paid_at || ''),
            hasReport,
            isHiddenChart,
            hasSavedDraft: Boolean(pInfo?.hasPayload),
            draftClaimed: Boolean(pInfo?.claimed || hasReport),
          };
        });
        return jsonResponse({
          ok: true,
          calendarStartPolicy: CALENDAR_START_POLICY,
          items,
          manualQueue,
        });
      }

      if (
        pathname.startsWith('/api/admin/orders/') &&
        pathname.endsWith('/confirm') &&
        request.method === 'POST'
      ) {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Admin only' }, 403);
        }
        const tradeNo = decodeURIComponent(
          pathname.slice('/api/admin/orders/'.length, -'/confirm'.length)
        ).trim();
        if (!tradeNo) return jsonResponse({ ok: false, error: 'Missing tradeNo' }, 400);
        const body = (await request.json().catch(() => ({}))) as { note?: string };
        const note = (body.note || '').trim().slice(0, 300);

        const order = await env.DB.prepare(
          `SELECT merchant_trade_no, user_id, product_type, amount, status, fulfilled
           FROM orders WHERE merchant_trade_no = ?1`
        )
          .bind(tradeNo)
          .first<{
            merchant_trade_no: string;
            user_id: string;
            product_type: string;
            amount: number;
            status: string;
            fulfilled: number;
          }>();
        if (!order) {
          return jsonResponse({ ok: false, error: '找不到此筆訂單' }, 404);
        }

        // Strict server-side double-activation guard (Section 4)
        if (order.fulfilled === 1) {
          return jsonResponse(
            { ok: false, alreadyFulfilled: true, error: '此訂單已開通，不可重複開通' },
            409
          );
        }

        const res = await fulfillPaidEcpayOrder(
          env,
          tradeNo,
          `MANUAL_${Date.now()}`,
          'ADMIN_MANUAL_CONFIRM',
          String(order.amount),
          { activationMethod: 'manual', paymentDate: new Date() }
        );
        if (!res.ok) {
          return jsonResponse({ ok: false, error: res.reason || '開通失敗' }, 400);
        }
        if (res.alreadyFulfilled) {
          return jsonResponse(
            { ok: false, alreadyFulfilled: true, error: '此訂單剛被自動或人工開通，已擋下重複執行' },
            409
          );
        }

        const now = new Date().toISOString();
        try {
          await env.DB.prepare(
            `UPDATE order_manual_queue
             SET status = 'resolved_activated', resolution_note = ?1, resolved_by = ?2, resolved_at = ?3
             WHERE merchant_trade_no = ?4 AND status = 'pending'`
          )
            .bind(note || '站長人工確認收款並開通', user.id, now, tradeNo)
            .run();
        } catch {
          // ignore
        }

        await writeOrderAuditLog(
          env,
          tradeNo,
          user.id,
          'manual_activate',
          order.status,
          'paid_manual',
          note || '站長人工確認款項並開通'
        );

        // Notify guest that their order has been activated (LINE OA if verified friend, else in-app/Email; never blocks activation)
        await sendConsultNotification(
          env,
          tradeNo,
          order.user_id,
          '',
          `order_activated_${tradeNo}`,
          `【天心仙姑】您的訂單（${tradeNo}，NT$${order.amount}）已確認入帳並開通完成！請前往收藏庫查看您的專屬權益：https://bazi.yuhuang.site/library`
        ).catch(() => {});

        return jsonResponse({
          ok: true,
          merchantTradeNo: tradeNo,
          productType: order.product_type,
          alreadyFulfilled: false,
        });
      }

      // === ADMIN: ORDER ACTIONS (mark_refunded / mark_invalid / restore_visibility) ===
      if (
        pathname.startsWith('/api/admin/orders/') &&
        pathname.endsWith('/action') &&
        request.method === 'POST'
      ) {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Admin only' }, 403);
        }
        const tradeNo = decodeURIComponent(
          pathname.slice('/api/admin/orders/'.length, -'/action'.length)
        ).trim();
        const body = (await request.json().catch(() => ({}))) as {
          action?: 'mark_refunded' | 'mark_invalid' | 'restore_visibility';
          note?: string;
        };
        const action = body.action;
        const note = (body.note || '').trim().slice(0, 300);
        const ord = await env.DB.prepare(
          `SELECT merchant_trade_no, user_id, chart_id, status FROM orders WHERE merchant_trade_no = ?1`
        )
          .bind(tradeNo)
          .first<{ merchant_trade_no: string; user_id: string; chart_id: string; status: string }>();
        if (!ord) return jsonResponse({ ok: false, error: '找不到此筆訂單' }, 404);

        const now = new Date().toISOString();
        if (action === 'restore_visibility') {
          if (!ord.chart_id) return jsonResponse({ ok: false, error: '此訂單無綁定命盤 ID' }, 400);
          await env.DB.prepare(
            `DELETE FROM user_hidden_items WHERE line_user_id = ?1 AND item_type = 'chart' AND item_id = ?2`
          )
            .bind(ord.user_id, ord.chart_id)
            .run();
          await writeOrderAuditLog(env, tradeNo, user.id, 'restore_visibility', 'hidden', 'visible', note || '站長恢復命盤顯示');
          return jsonResponse({ ok: true });
        }

        if (action === 'mark_refunded' || action === 'mark_invalid') {
          const nextState = action === 'mark_refunded' ? 'refunded' : 'invalid';
          await env.DB.batch([
            env.DB.prepare(
              `INSERT INTO order_transfer_meta (merchant_trade_no, user_id, transfer_state, updated_at)
               VALUES (?1, ?2, ?3, ?4)
               ON CONFLICT(merchant_trade_no) DO UPDATE SET transfer_state = ?3, updated_at = ?4`
            ).bind(tradeNo, ord.user_id, nextState, now),
            env.DB.prepare(
              `UPDATE order_manual_queue
               SET status = ?1, resolution_note = ?2, resolved_by = ?3, resolved_at = ?4
               WHERE merchant_trade_no = ?5 AND status = 'pending'`
            ).bind(
              action === 'mark_refunded' ? 'resolved_refunded' : 'resolved_invalid',
              note || nextState,
              user.id,
              now,
              tradeNo
            ),
          ]);
          await writeOrderAuditLog(env, tradeNo, user.id, action, ord.status, nextState, note || nextState);
          return jsonResponse({ ok: true });
        }

        return jsonResponse({ ok: false, error: '不支援的操作類型' }, 400);
      }

      // === ADMIN: READ IMMUTABLE AUDIT LOGS FOR AN ORDER (No edit/delete routes exist!) ===
      if (
        pathname.startsWith('/api/admin/orders/') &&
        pathname.endsWith('/logs') &&
        request.method === 'GET'
      ) {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Admin only' }, 403);
        }
        const tradeNo = decodeURIComponent(
          pathname.slice('/api/admin/orders/'.length, -'/logs'.length)
        ).trim();
        const rows = await env.DB.prepare(
          `SELECT id, merchant_trade_no, operator_user_id, action, prev_status, next_status, note, created_at
           FROM order_audit_logs WHERE merchant_trade_no = ?1 ORDER BY created_at DESC LIMIT 50`
        )
          .bind(tradeNo)
          .all<Record<string, unknown>>();
        return jsonResponse({
          ok: true,
          logs: rows.results.map((l) => ({
            id: l.id,
            merchantTradeNo: l.merchant_trade_no,
            operatorUserId: l.operator_user_id,
            action: l.action,
            prevStatus: l.prev_status,
            nextStatus: l.next_status,
            note: l.note,
            createdAt: l.created_at,
          })),
        });
      }

      // === ADMIN: MANUAL QUEUE (Register unmatched transfer or resolve queue item) ===
      if (pathname === '/api/admin/manual-queue' && request.method === 'POST') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Admin only' }, 403);
        }
        const body = (await request.json().catch(() => ({}))) as {
          action?: 'register_unmatched' | 'resolve';
          queueId?: string;
          resolution?: 'resolved_refunded' | 'resolved_invalid' | 'resolved_activated';
          amount?: number;
          last5?: string;
          note?: string;
        };
        const now = new Date().toISOString();
        const note = (body.note || '').trim().slice(0, 300);

        if (body.action === 'register_unmatched') {
          const amt = Math.round(Number(body.amount || 0));
          const last5 = (body.last5 || '').trim();
          if (last5 && !/^\d{5}$/.test(last5)) {
            return jsonResponse({ ok: false, error: '帳號後五碼格式須為 5 位數字' }, 400);
          }
          if (!Number.isFinite(amt) || amt <= 0) {
            return jsonResponse({ ok: false, error: '請輸入正確的入帳金額' }, 400);
          }
          await enqueueManualOrderReview(env, {
            merchantTradeNo: '',
            reason: 'unmatched_transfer',
            receivedAmount: amt,
            paymentType: 'MANUAL_BANK_TRANSFER',
            last5,
            rawPayload: { registeredBy: user.id, note, amount: amt, last5 },
          });
          await writeOrderAuditLog(env, `UNMATCHED_${last5 || amt}`, user.id, 'register_unmatched', 'none', 'pending', note || `登記對不到單的入帳 NT$${amt}`);
          return jsonResponse({ ok: true });
        }

        if (body.action === 'resolve' && body.queueId && body.resolution) {
          await env.DB.prepare(
            `UPDATE order_manual_queue
             SET status = ?1, resolution_note = ?2, resolved_by = ?3, resolved_at = ?4
             WHERE id = ?5`
          )
            .bind(body.resolution, note || body.resolution, user.id, now, body.queueId)
            .run();
          await writeOrderAuditLog(env, body.queueId, user.id, 'resolve_queue', 'pending', body.resolution, note || body.resolution);
          return jsonResponse({ ok: true });
        }

        return jsonResponse({ ok: false, error: '無效的佇列操作' }, 400);
      }

      // === ADMIN REVIEW MODERATION (Owner LINE ID only) ===
      if (pathname === '/api/admin/reviews' && request.method === 'GET') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const rows = await env.DB.prepare(
          `SELECT id, user_id, display_name_masked, city, day_master_tag, source_type, source_id, rating, content, status, reward_granted, created_at, reviewed_at
           FROM reviews
           ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, created_at DESC
           LIMIT 100`
        ).all<{
          id: string;
          user_id: string;
          display_name_masked: string;
          city: string;
          day_master_tag: string;
          source_type: string;
          source_id: string;
          rating: number;
          content: string;
          status: string;
          reward_granted: number;
          created_at: string;
          reviewed_at: string;
        }>();

        return jsonResponse({
          items: (rows.results || []).map((r) => ({
            id: r.id,
            userId: r.user_id,
            displayNameMasked: r.display_name_masked,
            city: r.city,
            dayMasterTag: r.day_master_tag,
            sourceType: r.source_type,
            sourceId: r.source_id,
            rating: r.rating,
            content: r.content,
            status: r.status,
            rewardGranted: Boolean(r.reward_granted),
            createdAt: r.created_at,
            reviewedAt: r.reviewed_at,
          })),
        });
      }

      if (pathname.startsWith('/api/admin/reviews/') && pathname.endsWith('/moderate') && request.method === 'POST') {
        if (!isAdminUser(user.id, env)) {
          return jsonResponse({ error: 'Forbidden' }, 403);
        }
        const id = decodeURIComponent(
          pathname.slice('/api/admin/reviews/'.length, -'/moderate'.length)
        );
        const body = (await request.json()) as { action?: 'approve' | 'reject' };
        if (body.action !== 'approve' && body.action !== 'reject') {
          return jsonResponse({ error: 'Invalid action' }, 400);
        }

        const existing = await env.DB.prepare(
          `SELECT id, user_id, source_type, reward_granted FROM reviews WHERE id = ?1`
        )
          .bind(id)
          .first<{ id: string; user_id: string; source_type: string; reward_granted: number }>();

        if (!existing) {
          return jsonResponse({ error: 'Review not found' }, 404);
        }

        const now = new Date().toISOString();
        let ticketsAwarded = 0;

        if (body.action === 'approve') {
          // Only full life_report reviews award +2 Quick Chess tickets (once per report)
          if (existing.source_type === 'life_report' && existing.reward_granted === 0) {
            await env.DB.batch([
              env.DB.prepare(
                `UPDATE reviews SET status = 'approved', reward_granted = 1, reviewed_at = ?1 WHERE id = ?2`
              ).bind(now, id),
              env.DB.prepare(
                `UPDATE users SET quick_chess_tickets = quick_chess_tickets + ?1 WHERE line_user_id = ?2`
              ).bind(QUICK_CHESS_TICKET_PRICING.REVIEW_BONUS, existing.user_id),
            ]);
            ticketsAwarded = QUICK_CHESS_TICKET_PRICING.REVIEW_BONUS;
          } else {
            await env.DB.prepare(
              `UPDATE reviews SET status = 'approved', reviewed_at = ?1 WHERE id = ?2`
            )
              .bind(now, id)
              .run();
          }
        } else {
          await env.DB.prepare(
            `UPDATE reviews SET status = 'rejected', reviewed_at = ?1 WHERE id = ?2`
          )
            .bind(now, id)
            .run();
        }

        console.log(
          JSON.stringify({
            event: 'review_moderated',
            id,
            action: body.action,
            ticketsAwarded,
            targetUserId: existing.user_id,
          })
        );
        return jsonResponse({ ok: true, id, status: body.action === 'approve' ? 'approved' : 'rejected', ticketsAwarded });
      }

      return jsonResponse({ error: 'Not Found' }, 404);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal Server Error';
      console.error(JSON.stringify({ event: 'api_error', pathname, message }));
      return jsonResponse({ error: message }, 500);
    }
  },
};
