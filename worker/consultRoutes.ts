// ==================== 專人一對一諮詢 Worker Routes (feature/one-on-one-consult) ====================
// AI 小幫手只負責接待、引導、記問題、等待安撫，絕不解盤；解盤與回覆一律由天心仙姑本人進行。

import {
  buildTaipeiIso,
  deleteBookingCalendarEvent,
  fetchStudioCalendarBusyIntervals,
  GCAL_MINIMAL_SCOPES,
  GCAL_STATE_COOKIE,
  getGcalConfig,
  getOwnGcalEventIds,
  isSlotBlockedByCalendar,
  listGoogleCalendarsForAdmin,
  syncBookingToStudioCalendar,
} from './googleCalendar';

export interface ConsultEnv {
  DB: D1Database;
  LINE_OA_CHANNEL_ACCESS_TOKEN?: string;
  LINE_OA_CHANNEL_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  ADMIN_NOTIFY_EMAIL?: string;
  ADMIN_LINE_USER_IDS?: string;
}

export interface ConsultSessionUser {
  id: string;
  displayName: string;
  pictureUrl: string;
}

export interface ConsultSettingsRow {
  id: string;
  deposit_price: number;
  consult_price: number;
  overtime_price: number;
  prices_approved: number;
  closed_mode: number;
  closed_message: string;
  waiting_quotes_json: string;
  updated_at: string;
}

const OA_URL = 'https://lin.ee/Y32sNpjt';
const HELPER_RECORD_REPLY = '這個要等仙姑本人看，我先幫你把問題記下來。';
const SESSION_DISCLAIMER =
  '本諮詢定位為傳統文化與自我反思參考，不作醫療、法律、財務或投資決策建議。';

const OFF_LIMITS_KEYWORDS = [
  '癌症',
  '腫瘤',
  '開刀',
  '吃藥',
  '停藥',
  '憂鬱症',
  '精神科',
  '診斷',
  '官司',
  '告他',
  '起訴',
  '律師',
  '買哪支股',
  '股票',
  '期貨',
  '虛擬幣',
  '比特幣',
  '加密貨幣',
  '投資標的',
  'all in',
];

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function isValidRealDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1920 || year > 2026 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function getTaiwanNowIso(): string {
  return new Date().toISOString();
}

function getTaiwanTodayYmd(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function parseSlotStartMs(slotDate: string, startTime: string): number {
  return Date.parse(`${slotDate}T${startTime}:00+08:00`);
}

function parseWaitingQuotes(jsonStr: string): string[] {
  try {
    const arr = JSON.parse(jsonStr) as unknown;
    if (Array.isArray(arr)) {
      return arr.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
    }
  } catch {
    // ignore
  }
  return [
    '仙姑正在跟裡面的客人談，談完就換你，先喝杯茶等一下。',
    '小幫手先幫你把問題整理好，仙姑一有空就看。',
  ];
}

export async function getConsultSettings(env: ConsultEnv): Promise<ConsultSettingsRow> {
  try {
    const row = await env.DB.prepare(
      `SELECT id, deposit_price, consult_price, overtime_price, prices_approved, closed_mode, closed_message, waiting_quotes_json, updated_at
       FROM consult_settings WHERE id = 'default'`
    ).first<ConsultSettingsRow>();
    if (row) return row;
  } catch {
    // table may not exist before migration 0015
  }
  return {
    id: 'default',
    deposit_price: 199,
    consult_price: 680,
    overtime_price: 340,
    prices_approved: 0,
    closed_mode: 0,
    closed_message: '仙姑閉關修煉中，出關後可預約——你的預約已登記，出關第一時間通知你。',
    waiting_quotes_json: JSON.stringify([
      '仙姑正在跟裡面的客人談，談完就換你，先喝杯茶等一下。',
      '小幫手先幫你把問題整理好，仙姑一有空就看。',
    ]),
    updated_at: getTaiwanNowIso(),
  };
}

async function writeAuditLog(
  env: ConsultEnv,
  actorUserId: string,
  action: string,
  targetId: string,
  detail: Record<string, unknown>
): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO consult_audit_logs (id, actor_user_id, action, target_id, detail_json, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
    )
      .bind(
        `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        actorUserId,
        action,
        targetId,
        JSON.stringify(detail),
        getTaiwanNowIso()
      )
      .run();
  } catch {
    // ignore if table not migrated
  }
}

async function isUserOaFriend(env: ConsultEnv, lineUserId: string): Promise<boolean> {
  try {
    const row = await env.DB.prepare(
      `SELECT is_friend FROM line_oa_followers WHERE line_user_id = ?1`
    )
      .bind(lineUserId)
      .first<{ is_friend: number }>();
    return row?.is_friend === 1;
  } catch {
    return false;
  }
}

/**
 * Optional Email delivery via Resend REST API (requires RESEND_API_KEY secret).
 * Never throws; returns ok/error cleanly.
 */
async function sendResendEmail(
  env: ConsultEnv,
  to: string,
  subject: string,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = (env.RESEND_API_KEY || '').trim();
  const recipient = (to || '').trim();
  if (!apiKey || !recipient) return { ok: false, error: 'RESEND_API_KEY or recipient missing' };
  const from = (env.RESEND_FROM_EMAIL || '天心仙姑通知 <onboarding@resend.dev>').trim();
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject,
        text,
      }),
    });
    if (res.ok) return { ok: true };
    const errText = await res.text().catch(() => '');
    return { ok: false, error: `Resend HTTP ${res.status}: ${errText.slice(0, 140)}` };
  } catch (err) {
    return { ok: false, error: `Resend Network Error: ${String(err).slice(0, 140)}` };
  }
}

/**
 * Notify site admin by email (with idempotent/cooldown key in consult_notification_logs).
 * Privacy rule: NEVER includes guest birth data or full private question text.
 */
async function notifyAdminByEmail(
  env: ConsultEnv,
  bookingId: string,
  eventType: string,
  subject: string,
  shortText: string
): Promise<void> {
  const apiKey = (env.RESEND_API_KEY || '').trim();
  if (!apiKey) return;
  const adminEmail = (env.ADMIN_NOTIFY_EMAIL || 'yurain9283@gmail.com').trim();
  if (!adminEmail) return;

  try {
    const existing = await env.DB.prepare(
      `SELECT id FROM consult_notification_logs WHERE booking_id = ?1 AND event_type = ?2`
    )
      .bind(bookingId, eventType)
      .first<{ id: string }>();
    if (existing) return;
  } catch {
    return;
  }

  const res = await sendResendEmail(
    env,
    adminEmail,
    subject,
    `${shortText}\n\n👉 前往仙姑管理後台查看：https://bazi.yuhuang.site`
  );

  try {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO consult_notification_logs (id, booking_id, event_type, channel, status, error_detail, created_at)
       VALUES (?1, ?2, ?3, 'admin_email', ?4, ?5, ?6)`
    )
      .bind(
        `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        bookingId,
        eventType,
        res.ok ? 'sent' : 'failed',
        res.ok ? '' : res.error || '',
        getTaiwanNowIso()
      )
      .run();
  } catch {
    // ignore log error
  }
}

/**
 * Idempotent notification dispatcher:
 * - Never includes birth info or private question text.
 * - Sends LINE OA Push ONLY when user is verified OA friend + Messaging API token exists.
 * - On failure or non-friend, falls back cleanly to in-app (+ Email via Resend if configured) and logs reason.
 */
export async function sendConsultNotification(
  env: ConsultEnv,
  bookingId: string,
  userId: string,
  email: string,
  eventType: string,
  shortMessage: string
): Promise<{ channel: string; status: string; error?: string }> {
  const now = getTaiwanNowIso();
  try {
    const existing = await env.DB.prepare(
      `SELECT id FROM consult_notification_logs WHERE booking_id = ?1 AND event_type = ?2`
    )
      .bind(bookingId, eventType)
      .first<{ id: string }>();
    if (existing) {
      return { channel: 'dedup', status: 'skipped' };
    }
  } catch {
    // table not migrated
    return { channel: 'in_app', status: 'fallback' };
  }

  const isFriend = await isUserOaFriend(env, userId);
  const token = (env.LINE_OA_CHANNEL_ACCESS_TOKEN || '').trim();
  let channel: 'line_oa' | 'in_app_email' | 'in_app' = email ? 'in_app_email' : 'in_app';
  let status: 'sent' | 'fallback' | 'failed' = 'fallback';
  let errorDetail = '';

  if (isFriend && token) {
    try {
      const pushRes = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          to: userId,
          messages: [
            {
              type: 'text',
              text: `${shortMessage}\n\n👉 返回天心仙姑一對一諮詢：https://bazi.yuhuang.site/consult`,
            },
          ],
        }),
      });
      if (pushRes.ok) {
        channel = 'line_oa';
        status = 'sent';
      } else {
        const errText = await pushRes.text().catch(() => '');
        errorDetail = `LINE Push HTTP ${pushRes.status}: ${errText.slice(0, 140)}`;
        channel = email ? 'in_app_email' : 'in_app';
        status = 'fallback';
      }
    } catch (err) {
      errorDetail = `LINE Push Network Error: ${String(err).slice(0, 140)}`;
      channel = email ? 'in_app_email' : 'in_app';
      status = 'fallback';
    }
  } else {
    errorDetail = !isFriend
      ? '尚未加入 LINE 官方帳號好友，自動改走站內通知' + (email ? '＋Email 備援' : '')
      : 'Messaging API Token 尚未設定，改走站內通知' + (email ? '＋Email 備援' : '');
    channel = email ? 'in_app_email' : 'in_app';
    status = 'fallback';
  }

  // If LINE push wasn't sent and guest provided email + Resend is configured, deliver fallback email!
  if (status !== 'sent' && email && (env.RESEND_API_KEY || '').trim()) {
    const mailRes = await sendResendEmail(
      env,
      email,
      '【天心仙姑一對一諮詢】預約狀態通知',
      `${shortMessage}\n\n👉 返回天心仙姑一對一諮詢：https://bazi.yuhuang.site/consult`
    );
    if (mailRes.ok) {
      channel = 'in_app_email';
      status = 'sent';
      errorDetail = errorDetail ? `${errorDetail}（已成功寄出 Email）` : '已成功寄出 Email';
    } else if (mailRes.error) {
      errorDetail = `${errorDetail}；Email 發送失敗：${mailRes.error}`;
    }
  }

  try {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO consult_notification_logs (id, booking_id, event_type, channel, status, error_detail, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
    )
      .bind(
        `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        bookingId,
        eventType,
        channel,
        status,
        errorDetail,
        now
      )
      .run();
  } catch {
    // ignore
  }

  return { channel, status, error: errorDetail || undefined };
}

/**
 * Release expired 10-minute payment holds and promote waitlist if a slot opens up.
 */
async function releaseExpiredHoldsAndPromoteWaitlist(env: ConsultEnv): Promise<void> {
  const now = getTaiwanNowIso();
  try {
    const expired = await env.DB.prepare(
      `SELECT id, user_id, slot_id, email FROM consult_bookings
       WHERE status = 'pending_payment' AND hold_expires_at != '' AND hold_expires_at < ?1`
    )
      .bind(now)
      .all<{ id: string; user_id: string; slot_id: string; email: string }>();

    for (const row of expired.results) {
      await env.DB.batch([
        env.DB.prepare(
          `UPDATE consult_bookings SET status = 'cancelled', slot_id = '', hold_expires_at = '', updated_at = ?1 WHERE id = ?2 AND status = 'pending_payment'`
        ).bind(now, row.id),
        env.DB.prepare(
          `UPDATE consult_slots SET booked_count = MAX(0, booked_count - 1) WHERE id = ?1`
        ).bind(row.slot_id),
      ]);
      await sendConsultNotification(
        env,
        row.id,
        row.user_id,
        row.email,
        'hold_expired',
        '【天心仙姑一對一諮詢】您的 10 分鐘保留時段已逾時釋出，原本填寫的資料已保留，可隨時回站重新選時段預約。'
      );
      if (row.slot_id) {
        await notifyNextWaitlistUser(env, row.slot_id);
      }
    }

    // Also expire 30-min waitlist offers that were not confirmed in time
    const expiredWaitlist = await env.DB.prepare(
      `SELECT id, slot_id FROM consult_bookings
       WHERE status = 'waitlist' AND waitlist_expires_at != '' AND waitlist_expires_at < ?1`
    )
      .bind(now)
      .all<{ id: string; slot_id: string }>();
    for (const w of expiredWaitlist.results) {
      await env.DB.prepare(
        `UPDATE consult_bookings SET status = 'cancelled', waitlist_expires_at = '', updated_at = ?1 WHERE id = ?2`
      )
        .bind(now, w.id)
        .run();
      await notifyNextWaitlistUser(env, w.slot_id || '');
    }
  } catch {
    // ignore if tables not migrated yet
  }
}

async function notifyNextWaitlistUser(env: ConsultEnv, _slotId: string): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
  try {
    const next = await env.DB.prepare(
      `SELECT id, user_id, email FROM consult_bookings
       WHERE status = 'waitlist' AND waitlist_notified_at = ''
       ORDER BY created_at ASC LIMIT 1`
    ).first<{ id: string; user_id: string; email: string }>();
    if (!next) return;
    await env.DB.prepare(
      `UPDATE consult_bookings SET waitlist_notified_at = ?1, waitlist_expires_at = ?2, updated_at = ?1 WHERE id = ?3`
    )
      .bind(now.toISOString(), expiresAt, next.id)
      .run();
    await sendConsultNotification(
      env,
      next.id,
      next.user_id,
      next.email,
      'waitlist_open',
      '【天心仙姑一對一諮詢】您登記的候補有空位釋出了！請於 30 分鐘內回站選擇時段並完成付款，逾時將順延給下一位。'
    );
  } catch {
    // ignore
  }
}

/**
 * Called from worker/index.ts fulfillPaidEcpayOrder when product_type is 'consult_deposit' or 'consult_fee'
 */
export async function fulfillConsultPayment(
  env: ConsultEnv,
  productType: 'consult_deposit' | 'consult_fee',
  bookingId: string,
  paymentType: string
): Promise<void> {
  const now = getTaiwanNowIso();
  const booking = await env.DB.prepare(
    `SELECT id, user_id, email, status, deposit_paid, consult_paid FROM consult_bookings WHERE id = ?1`
  )
    .bind(bookingId)
    .first<{
      id: string;
      user_id: string;
      email: string;
      status: string;
      deposit_paid: number;
      consult_paid: number;
    }>();
  if (!booking) return;

  const isDeposit = productType === 'consult_deposit';
  const nextDepositPaid = isDeposit ? 1 : booking.deposit_paid;
  const nextConsultPaid = !isDeposit ? 1 : booking.consult_paid;
  const nextStatus =
    booking.status === 'in_session' || booking.status === 'completed'
      ? booking.status
      : nextDepositPaid === 1
      ? 'waiting'
      : 'confirmed';

  await env.DB.prepare(
    `UPDATE consult_bookings
     SET deposit_paid = ?1, consult_paid = ?2, status = ?3,
         payment_method = CASE WHEN ?4 != '' THEN ?4 ELSE payment_method END,
         hold_expires_at = '', updated_at = ?5
     WHERE id = ?6`
  )
    .bind(nextDepositPaid, nextConsultPaid, nextStatus, paymentType, now, bookingId)
    .run();

  await env.DB.prepare(
    `INSERT INTO consult_messages (id, booking_id, sender_role, content, created_at)
     VALUES (?1, ?2, 'helper', ?3, ?4)`
  )
    .bind(
      `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      bookingId,
      isDeposit
        ? '收到您的預約入帳囉！預約已正式成立，小幫手已經把您的問題整理好放上案頭，等仙姑一有空就會切換本人進來跟您聊。'
        : '收到您的諮詢費囉！一切都準備好了，請稍候仙姑本人上線。',
      now
    )
    .run();

  await sendConsultNotification(
    env,
    bookingId,
    booking.user_id,
    booking.email,
    isDeposit ? 'deposit_confirmed' : 'consult_fee_confirmed',
    isDeposit
      ? '【天心仙姑一對一諮詢】您的預約款項已確認入帳，預約正式成立！您可隨時回站查看排隊序位或補充想問的問題。'
      : '【天心仙姑一對一諮詢】您的真人諮詢費已確認入帳，請於預約時段留意通知，仙姑上線會立刻通知您。'
  );

  // Notify admin by email when booking payment is confirmed (if RESEND_API_KEY configured)
  await notifyAdminByEmail(
    env,
    bookingId,
    isDeposit ? 'admin_deposit_confirmed' : 'admin_consult_fee_confirmed',
    isDeposit ? '【天心仙姑後台】有新的一對一諮詢預約成立' : '【天心仙姑後台】客人已付清真人諮詢費',
    `預約編號：${bookingId}\n狀態：${isDeposit ? '預約費已入帳（預約成立）' : '諮詢費已入帳（可隨時開始真人諮詢）'}`
  );

  // Direction 2: Automatically create Studio Google Calendar event upon confirmed booking (idempotent, non-blocking)
  if (isDeposit) {
    const full = await env.DB.prepare(
      `SELECT b.id, b.slot_id, b.nickname, b.topic, s.slot_date, s.start_time, s.duration_min
       FROM consult_bookings b
       LEFT JOIN consult_slots s ON s.id = b.slot_id
       WHERE b.id = ?1`
    )
      .bind(bookingId)
      .first<{
        id: string;
        slot_id: string;
        nickname: string;
        topic: string;
        slot_date: string | null;
        start_time: string | null;
        duration_min: number | null;
      }>();
    if (full?.slot_date && full?.start_time) {
      await syncBookingToStudioCalendar(env, {
        id: full.id,
        slotId: full.slot_id || '',
        slotDate: full.slot_date,
        startTime: full.start_time,
        durationMin: full.duration_min || 30,
        nickname: full.nickname || '善信',
        topic: full.topic || '諮詢',
      });
    }
  }
}

/**
 * Public routes (no LINE session required):
 * - GET /api/consult/public-status
 * - POST /api/line/webhook
 */
export async function handleConsultPublicRoutes(
  request: Request,
  env: ConsultEnv,
  pathname: string
): Promise<Response | null> {
  if (pathname === '/api/consult/public-status' && request.method === 'GET') {
    await releaseExpiredHoldsAndPromoteWaitlist(env);
    const settings = await getConsultSettings(env);
    const today = getTaiwanTodayYmd();
    let openSlotsCount = 0;
    let gcalUnavailable = false;
    try {
      const slotRows = await env.DB.prepare(
        `SELECT id, slot_date, start_time, duration_min, capacity, booked_count
         FROM consult_slots
         WHERE status = 'open' AND slot_date >= ?1 AND booked_count < capacity
         ORDER BY slot_date ASC, start_time ASC
         LIMIT 160`
      )
        .bind(today)
        .all<{
          id: string;
          slot_date: string;
          start_time: string;
          duration_min: number;
          capacity: number;
          booked_count: number;
        }>();

      const cutoffMs = Date.now() + 15 * 60 * 1000;
      const upcomingSlotRows = slotRows.results.filter(
        (s) => Date.parse(`${s.slot_date}T${s.start_time}:00+08:00`) > cutoffMs
      );

      if (upcomingSlotRows.length > 0) {
        const minDate = upcomingSlotRows[0].slot_date;
        const maxDate = upcomingSlotRows[upcomingSlotRows.length - 1].slot_date;
        const gcalCheck = await fetchStudioCalendarBusyIntervals(
          env,
          buildTaipeiIso(minDate, '00:00', -60),
          buildTaipeiIso(maxDate, '23:59', 60)
        );
        if (gcalCheck.unavailable) {
          gcalUnavailable = true;
          openSlotsCount = 0;
        } else if (gcalCheck.connected) {
          const ownIds = await getOwnGcalEventIds(env);
          openSlotsCount = upcomingSlotRows.filter(
            (s) =>
              !isSlotBlockedByCalendar(
                s.slot_date,
                s.start_time,
                s.duration_min,
                gcalCheck.bufferMinutes,
                gcalCheck.intervals,
                ownIds
              )
          ).length;
        } else {
          openSlotsCount = upcomingSlotRows.length;
        }
      }
    } catch {
      openSlotsCount = 0;
    }

    const effectiveClosed = settings.closed_mode === 1 || gcalUnavailable;
    const availability = effectiveClosed ? 'closed' : openSlotsCount > 0 ? 'open' : 'full';
    const pricesApproved = settings.prices_approved === 1;

    return jsonRes({
      ok: true,
      availability,
      closedMode: effectiveClosed,
      closedMessage: gcalUnavailable
        ? '目前預約時段暫時調整中，請稍後再試（已成立之預約不受影響）。'
        : settings.closed_message,
      openSlotsCount,
      pricesApproved,
      // Strict rule: never expose unapproved suggested prices on public endpoints
      pricing: pricesApproved
        ? {
            depositPrice: settings.deposit_price,
            consultPrice: settings.consult_price,
            overtimePrice: settings.overtime_price,
          }
        : null,
      waitingQuotes: parseWaitingQuotes(settings.waiting_quotes_json),
      oaUrl: OA_URL,
    });
  }

  // LINE Messaging API Webhook (follow / unfollow friend tracking — strict fail-closed HMAC verification)
  if (pathname === '/api/line/webhook' && request.method === 'POST') {
    const channelSecret = (env.LINE_OA_CHANNEL_SECRET || '').trim();
    if (!channelSecret) {
      return jsonRes({ error: 'LINE Webhook secret unconfigured' }, 503);
    }
    const rawBody = await request.text();
    const sig = (request.headers.get('x-line-signature') || '').trim();
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(channelSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
    const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
    const aBytes = new TextEncoder().encode(sig);
    const bBytes = new TextEncoder().encode(expected);
    const maxLen = Math.max(aBytes.length, bBytes.length);
    let diff = aBytes.length ^ bBytes.length;
    for (let i = 0; i < maxLen; i++) {
      diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
    }
    if (!sig || diff !== 0) {
      return jsonRes({ error: 'Invalid LINE signature' }, 401);
    }

    let parsed: { events?: Array<{ type?: string; source?: { userId?: string } }> } = {};
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return jsonRes({ ok: true });
    }
    const now = getTaiwanNowIso();
    for (const ev of parsed.events || []) {
      const uid = ev.source?.userId;
      if (!uid) continue;
      if (ev.type === 'follow') {
        await env.DB.prepare(
          `INSERT INTO line_oa_followers (line_user_id, is_friend, followed_at, unfollowed_at, updated_at)
           VALUES (?1, 1, ?2, '', ?2)
           ON CONFLICT(line_user_id) DO UPDATE SET is_friend = 1, followed_at = ?2, updated_at = ?2`
        )
          .bind(uid, now)
          .run();
      } else if (ev.type === 'unfollow') {
        await env.DB.prepare(
          `INSERT INTO line_oa_followers (line_user_id, is_friend, followed_at, unfollowed_at, updated_at)
           VALUES (?1, 0, '', ?2, ?2)
           ON CONFLICT(line_user_id) DO UPDATE SET is_friend = 0, unfollowed_at = ?2, updated_at = ?2`
        )
          .bind(uid, now)
          .run();
      }
    }
    return jsonRes({ ok: true });
  }

  return null;
}

/**
 * Authenticated user + Admin routes for 1-on-1 Consultation
 */
export async function handleConsultAuthRoutes(
  request: Request,
  env: ConsultEnv,
  pathname: string,
  user: ConsultSessionUser,
  isAdmin: boolean
): Promise<Response | null> {
  // === 1. USER: FETCH MY CONSULT STATE, OPEN SLOTS & BOOKINGS ===
  if (pathname === '/api/consult/me' && request.method === 'GET') {
    await releaseExpiredHoldsAndPromoteWaitlist(env);
    const settings = await getConsultSettings(env);
    const isOaFriend = await isUserOaFriend(env, user.id);
    const today = getTaiwanTodayYmd();

    const slotsRows = await env.DB.prepare(
      `SELECT id, slot_date, start_time, duration_min, capacity, booked_count, status
       FROM consult_slots
       WHERE status = 'open' AND slot_date >= ?1
       ORDER BY slot_date ASC, start_time ASC
       LIMIT 160`
    )
      .bind(today)
      .all<{
        id: string;
        slot_date: string;
        start_time: string;
        duration_min: number;
        capacity: number;
        booked_count: number;
        status: string;
      }>();

    const meCutoffMs = Date.now() + 15 * 60 * 1000;
    const upcomingMeSlots = slotsRows.results.filter(
      (s) => Date.parse(`${s.slot_date}T${s.start_time}:00+08:00`) > meCutoffMs
    );

    const bookingRows = await env.DB.prepare(
      `SELECT b.*, s.slot_date, s.start_time, s.duration_min
       FROM consult_bookings b
       LEFT JOIN consult_slots s ON s.id = b.slot_id
       WHERE b.user_id = ?1
       ORDER BY b.updated_at DESC
       LIMIT 30`
    )
      .bind(user.id)
      .all<Record<string, unknown>>();

    let filteredSlots = upcomingMeSlots;
    let gcalUnavailable = false;
    if (upcomingMeSlots.length > 0) {
      const minDate = upcomingMeSlots[0].slot_date;
      const maxDate = upcomingMeSlots[upcomingMeSlots.length - 1].slot_date;
      const gcalCheck = await fetchStudioCalendarBusyIntervals(
        env,
        buildTaipeiIso(minDate, '00:00', -60),
        buildTaipeiIso(maxDate, '23:59', 60)
      );
      if (gcalCheck.unavailable) {
        gcalUnavailable = true;
        filteredSlots = [];
      } else if (gcalCheck.connected) {
        const ownIds = await getOwnGcalEventIds(env);
        filteredSlots = upcomingMeSlots.filter(
          (s) =>
            !isSlotBlockedByCalendar(
              s.slot_date,
              s.start_time,
              s.duration_min,
              gcalCheck.bufferMinutes,
              gcalCheck.intervals,
              ownIds
            )
        );
      }
    }

    const pricesApproved = settings.prices_approved === 1;
    return jsonRes({
      ok: true,
      isOaFriend,
      oaUrl: OA_URL,
      closedMode: settings.closed_mode === 1 || gcalUnavailable,
      closedMessage: gcalUnavailable
        ? '目前預約時段暫時調整中，請稍後再試（已成立之預約不受影響）。'
        : settings.closed_message,
      pricesApproved,
      pricing: pricesApproved
        ? {
            depositPrice: settings.deposit_price,
            consultPrice: settings.consult_price,
            overtimePrice: settings.overtime_price,
          }
        : null,
      waitingQuotes: parseWaitingQuotes(settings.waiting_quotes_json),
      slots: filteredSlots.map((s) => ({
        id: s.id,
        slotDate: s.slot_date,
        startTime: s.start_time,
        durationMin: s.duration_min,
        remaining: Math.max(0, s.capacity - s.booked_count),
      })),
      bookings: bookingRows.results.map((b) => ({
        id: b.id,
        slotId: b.slot_id,
        slotDate: b.slot_date || '',
        startTime: b.start_time || '',
        durationMin: b.duration_min || 30,
        chartId: b.chart_id || '',
        nickname: b.nickname || '',
        gender: b.gender || '',
        calendarType: b.calendar_type || 'solar',
        birthYear: b.birth_year,
        birthMonth: b.birth_month,
        birthDay: b.birth_day,
        birthHour: b.birth_hour,
        birthMinute: b.birth_minute,
        birthTimeUncertain: b.birth_time_uncertain === 1,
        topic: b.topic || '',
        question: b.question || '',
        email: b.email || '',
        forOther: b.for_other === 1,
        note: b.note || '',
        status: b.status,
        paymentMethod: b.payment_method || '',
        depositAmount: b.deposit_amount || 0,
        consultAmount: b.consult_amount || 0,
        depositPaid: b.deposit_paid === 1,
        consultPaid: b.consult_paid === 1,
        holdExpiresAt: b.hold_expires_at || '',
        waitlistNotifiedAt: b.waitlist_notified_at || '',
        waitlistExpiresAt: b.waitlist_expires_at || '',
        rescheduleCount: b.reschedule_count || 0,
        refundStatus: b.refund_status || '',
        sessionStartedAt: b.session_started_at || '',
        sessionEndedAt: b.session_ended_at || '',
        createdAt: b.created_at,
        updatedAt: b.updated_at,
      })),
    });
  }

  // === 2. USER: CREATE OR UPDATE DRAFT BOOKING (Strict validation + off-limits check) ===
  if (pathname === '/api/consult/bookings' && request.method === 'POST') {
    const body = (await request.json()) as {
      id?: string;
      chartId?: string;
      nickname?: string;
      gender?: string;
      calendarType?: string;
      birthYear?: number | null;
      birthMonth?: number | null;
      birthDay?: number | null;
      birthHour?: number | null;
      birthMinute?: number | null;
      birthTimeUncertain?: boolean;
      topic?: string;
      question?: string;
      email?: string;
      forOther?: boolean;
      consentOther?: boolean;
      consentPrivacy?: boolean;
      consentNotify?: boolean;
      note?: string;
    };

    const nickname = (body.nickname || '').trim().slice(0, 30);
    const gender = body.gender === 'male' || body.gender === 'female' ? body.gender : '';
    const calendarType = body.calendarType === 'lunar' ? 'lunar' : 'solar';
    const year = Number(body.birthYear);
    const month = Number(body.birthMonth);
    const day = Number(body.birthDay);
    const uncertain = Boolean(body.birthTimeUncertain);
    const hour = uncertain ? null : Number(body.birthHour);
    const minute = uncertain ? 0 : Number(body.birthMinute ?? 0);
    const topic = (body.topic || '').trim().slice(0, 20);
    const question = (body.question || '').trim().slice(0, 500);
    const email = (body.email || '').trim().slice(0, 120);
    const forOther = Boolean(body.forOther);
    const consentOther = Boolean(body.consentOther);
    const consentPrivacy = Boolean(body.consentPrivacy);
    const consentNotify = Boolean(body.consentNotify);
    const note = (body.note || '').trim().slice(0, 200);
    const chartId = (body.chartId || '').trim().slice(0, 100);

    if (!nickname) return jsonRes({ ok: false, error: '請填寫稱呼（暱稱）' }, 400);
    if (!gender) return jsonRes({ ok: false, error: '請選擇性別（乾造／坤造）' }, 400);
    if (!isValidRealDate(year, month, day)) {
      return jsonRes({ ok: false, error: '請輸入正確且存在的出生年月日（不可為空或不存在的日期）' }, 400);
    }
    if (!uncertain && (!Number.isInteger(hour) || hour! < 0 || hour! > 23)) {
      return jsonRes({ ok: false, error: '請選擇出生時辰，或勾選「不確定時辰」' }, 400);
    }
    if (!['感情', '工作', '人生選擇', '其他'].includes(topic)) {
      return jsonRes({ ok: false, error: '請選擇想問的主題' }, 400);
    }
    if (question.length < 5) {
      return jsonRes({ ok: false, error: '請寫具體一點，至少輸入 5 個字的問題內容' }, 400);
    }
    const lowerQ = question.toLowerCase();
    if (OFF_LIMITS_KEYWORDS.some((kw) => lowerQ.includes(kw))) {
      return jsonRes(
        {
          ok: false,
          offLimits: true,
          error:
            '小幫手提醒：醫療診斷、法律訴訟與投資標的不屬於本服務範圍，建議尋求專業醫師、律師或合格顧問協助；若您想從「人生選擇與心態調整」角度切入，歡迎改寫問題後再送出。',
        },
        400
      );
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonRes({ ok: false, error: 'Email 格式不正確，請重新確認或留空' }, 400);
    }
    if (!consentPrivacy || !consentNotify) {
      return jsonRes({ ok: false, error: '請先勾選同意隱私條款、取消規則與通知說明' }, 400);
    }
    if (forOther && !consentOther) {
      return jsonRes({ ok: false, error: '替他人預約時，必須先勾選「已取得本人同意」' }, 400);
    }

    const now = getTaiwanNowIso();
    const settings = await getConsultSettings(env);
    const id =
      body.id && body.id.startsWith('cns_')
        ? body.id.slice(0, 60)
        : `cns_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const existing = await env.DB.prepare(
      `SELECT id, user_id, status FROM consult_bookings WHERE id = ?1`
    )
      .bind(id)
      .first<{ id: string; user_id: string; status: string }>();

    if (existing && existing.user_id !== user.id) {
      return jsonRes({ ok: false, error: '無權修改他人預約資料' }, 403);
    }

    if (existing) {
      await env.DB.prepare(
        `UPDATE consult_bookings
         SET chart_id = ?1, nickname = ?2, gender = ?3, calendar_type = ?4,
             birth_year = ?5, birth_month = ?6, birth_day = ?7, birth_hour = ?8, birth_minute = ?9,
             birth_time_uncertain = ?10, topic = ?11, question = ?12, email = ?13,
             for_other = ?14, consent_other = ?15, consent_privacy = 1, consent_notify = 1,
             note = ?16, updated_at = ?17
         WHERE id = ?18 AND user_id = ?19`
      )
        .bind(
          chartId,
          nickname,
          gender,
          calendarType,
          year,
          month,
          day,
          hour,
          minute,
          uncertain ? 1 : 0,
          topic,
          question,
          email,
          forOther ? 1 : 0,
          consentOther ? 1 : 0,
          note,
          now,
          id,
          user.id
        )
        .run();
    } else {
      await env.DB.prepare(
        `INSERT INTO consult_bookings (
           id, user_id, chart_id, nickname, gender, calendar_type,
           birth_year, birth_month, birth_day, birth_hour, birth_minute, birth_time_uncertain,
           topic, question, email, for_other, consent_other, consent_privacy, consent_notify,
           note, status, deposit_amount, consult_amount, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, 1, 1, ?18, 'draft', ?19, ?20, ?21, ?21)`
      )
        .bind(
          id,
          user.id,
          chartId,
          nickname,
          gender,
          calendarType,
          year,
          month,
          day,
          hour,
          minute,
          uncertain ? 1 : 0,
          topic,
          question,
          email,
          forOther ? 1 : 0,
          consentOther ? 1 : 0,
          note,
          settings.deposit_price,
          settings.consult_price,
          now
        )
        .run();

      await env.DB.prepare(
        `INSERT INTO consult_messages (id, booking_id, sender_role, content, created_at)
         VALUES (?1, ?2, 'helper', ?3, ?4)`
      )
        .bind(
          `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          id,
          `我是仙姑的小幫手，已經幫您把「${topic}」的問題記下來囉！請先選擇預約時段並完成確認，等仙姑有空就換她本人跟您聊。`,
          now
        )
        .run();
    }

    return jsonRes({ ok: true, id });
  }

  // === 3. USER: ATOMIC SLOT HOLD (10-MIN LOCK, PREVENTS OVERSELL) ===
  if (
    pathname.startsWith('/api/consult/bookings/') &&
    pathname.endsWith('/hold-slot') &&
    request.method === 'POST'
  ) {
    await releaseExpiredHoldsAndPromoteWaitlist(env);
    const bookingId = decodeURIComponent(
      pathname.slice('/api/consult/bookings/'.length, -'/hold-slot'.length)
    ).trim();
    const body = (await request.json()) as { slotId?: string };
    const slotId = (body.slotId || '').trim();
    if (!slotId) return jsonRes({ ok: false, error: '請選擇預約時段' }, 400);

    const settings = await getConsultSettings(env);
    if (settings.closed_mode === 1) {
      return jsonRes({ ok: false, error: settings.closed_message || '仙姑閉關中，暫停新預約' }, 409);
    }

    const booking = await env.DB.prepare(
      `SELECT id, user_id, slot_id, status FROM consult_bookings WHERE id = ?1`
    )
      .bind(bookingId)
      .first<{ id: string; user_id: string; slot_id: string; status: string }>();
    if (!booking || booking.user_id !== user.id) {
      return jsonRes({ ok: false, error: '找不到您的預約草稿' }, 404);
    }

    // Real-time Studio Google Calendar availability check right before locking slot!
    const targetSlot = await env.DB.prepare(
      `SELECT id, slot_date, start_time, duration_min, status FROM consult_slots WHERE id = ?1`
    )
      .bind(slotId)
      .first<{ id: string; slot_date: string; start_time: string; duration_min: number; status: string }>();
    if (!targetSlot || targetSlot.status !== 'open') {
      return jsonRes({ ok: false, slotFull: true, error: '此時段目前已額滿或未開放，請改選其他時段。' }, 409);
    }
    const gcalRealtime = await fetchStudioCalendarBusyIntervals(
      env,
      buildTaipeiIso(targetSlot.slot_date, '00:00', -60),
      buildTaipeiIso(targetSlot.slot_date, '23:59', 60)
    );
    if (gcalRealtime.unavailable) {
      return jsonRes({ ok: false, error: '目前預約時段暫時調整中，請稍後再試。' }, 503);
    }
    if (gcalRealtime.connected) {
      const ownIds = await getOwnGcalEventIds(env);
      if (
        isSlotBlockedByCalendar(
          targetSlot.slot_date,
          targetSlot.start_time,
          targetSlot.duration_min,
          gcalRealtime.bufferMinutes,
          gcalRealtime.intervals,
          ownIds
        )
      ) {
        return jsonRes(
          {
            ok: false,
            slotFull: true,
            error: '此時段目前已無法預約，請改選其他時段或免費登記候補（不收費）。',
          },
          409
        );
      }
    }

    // If holding a different slot already, release previous slot first
    if (booking.slot_id && booking.slot_id !== slotId && booking.status === 'pending_payment') {
      await env.DB.prepare(
        `UPDATE consult_slots SET booked_count = MAX(0, booked_count - 1) WHERE id = ?1`
      )
        .bind(booking.slot_id)
        .run();
    }

    // Atomic capacity check & increment (zero oversell!)
    if (booking.slot_id !== slotId || booking.status !== 'pending_payment') {
      const reserve = await env.DB.prepare(
        `UPDATE consult_slots
         SET booked_count = booked_count + 1
         WHERE id = ?1 AND status = 'open' AND booked_count < capacity`
      )
        .bind(slotId)
        .run();
      if (!reserve.meta?.changes || reserve.meta.changes < 1) {
        return jsonRes(
          {
            ok: false,
            slotFull: true,
            error: '此時段剛被搶滿，請改選其他時段或免費登記候補（不收費）。',
          },
          409
        );
      }
    }

    const now = new Date();
    const holdExpiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
    await env.DB.prepare(
      `UPDATE consult_bookings
       SET slot_id = ?1, status = 'pending_payment', hold_expires_at = ?2,
           deposit_amount = ?3, consult_amount = ?4, updated_at = ?5
       WHERE id = ?6 AND user_id = ?7`
    )
      .bind(
        slotId,
        holdExpiresAt,
        settings.deposit_price,
        settings.consult_price,
        now.toISOString(),
        bookingId,
        user.id
      )
      .run();

    return jsonRes({ ok: true, bookingId, slotId, holdExpiresAt });
  }

  // === 3B. USER: CONFIRM FREE DEPOSIT WHEN ADMIN SET deposit_price = 0 ===
  if (
    pathname.startsWith('/api/consult/bookings/') &&
    pathname.endsWith('/confirm-free-deposit') &&
    request.method === 'POST'
  ) {
    const bookingId = decodeURIComponent(
      pathname.slice('/api/consult/bookings/'.length, -'/confirm-free-deposit'.length)
    ).trim();
    const settings = await getConsultSettings(env);
    if (settings.prices_approved !== 1) {
      return jsonRes({ ok: false, error: '專人一對一諮詢尚未開放預約確認' }, 403);
    }
    if (settings.deposit_price > 0) {
      return jsonRes({ ok: false, error: `目前預約費為 NT$${settings.deposit_price}，請完成付款後成立預約` }, 400);
    }

    const booking = await env.DB.prepare(
      `SELECT id, user_id, slot_id, status FROM consult_bookings WHERE id = ?1`
    )
      .bind(bookingId)
      .first<{ id: string; user_id: string; slot_id: string; status: string }>();
    if (!booking || booking.user_id !== user.id) {
      return jsonRes({ ok: false, error: '找不到預約紀錄' }, 404);
    }
    if (!booking.slot_id) {
      return jsonRes({ ok: false, error: '請先選擇預約時段' }, 400);
    }

    await env.DB.prepare(
      `UPDATE consult_bookings SET deposit_amount = 0, consult_amount = ?1, updated_at = ?2 WHERE id = ?3`
    )
      .bind(settings.consult_price, getTaiwanNowIso(), bookingId)
      .run();

    await fulfillConsultPayment(env, 'consult_deposit', bookingId, 'FREE_ZERO_DEPOSIT');
    return jsonRes({ ok: true, bookingId });
  }

  // === 4. USER: FREE WAITLIST REGISTRATION ===
  if (
    pathname.startsWith('/api/consult/bookings/') &&
    pathname.endsWith('/waitlist') &&
    request.method === 'POST'
  ) {
    const bookingId = decodeURIComponent(
      pathname.slice('/api/consult/bookings/'.length, -'/waitlist'.length)
    ).trim();
    const now = getTaiwanNowIso();
    const res = await env.DB.prepare(
      `UPDATE consult_bookings
       SET status = 'waitlist', slot_id = '', hold_expires_at = '', updated_at = ?1
       WHERE id = ?2 AND user_id = ?3`
    )
      .bind(now, bookingId, user.id)
      .run();
    if (!res.meta?.changes) return jsonRes({ ok: false, error: '找不到預約資料' }, 404);
    return jsonRes({ ok: true, bookingId, status: 'waitlist' });
  }

  // === 5. USER: BANK TRANSFER SUBMISSION (Enters unified Admin orders table!) ===
  if (
    pathname.startsWith('/api/consult/bookings/') &&
    pathname.endsWith('/bank-transfer') &&
    request.method === 'POST'
  ) {
    const bookingId = decodeURIComponent(
      pathname.slice('/api/consult/bookings/'.length, -'/bank-transfer'.length)
    ).trim();
    const body = (await request.json().catch(() => ({}))) as {
      phase?: 'deposit' | 'consult';
      lastFiveDigits?: string;
    };
    const settings = await getConsultSettings(env);
    if (settings.prices_approved !== 1) {
      return jsonRes({ ok: false, error: '諮詢費用尚待站長正式定價，暫未開放付款' }, 403);
    }

    const booking = await env.DB.prepare(
      `SELECT id, user_id, nickname, email, deposit_amount, consult_amount, status FROM consult_bookings WHERE id = ?1`
    )
      .bind(bookingId)
      .first<{
        id: string;
        user_id: string;
        nickname: string;
        email: string;
        deposit_amount: number;
        consult_amount: number;
        status: string;
      }>();
    if (!booking || booking.user_id !== user.id) {
      return jsonRes({ ok: false, error: '找不到預約紀錄' }, 404);
    }

    const isConsultFee = body.phase === 'consult';
    const productType = isConsultFee ? 'consult_fee' : 'consult_deposit';
    const amount = isConsultFee ? booking.consult_amount : booking.deposit_amount;
    const tradeNo = `TXC${Date.now().toString().slice(-10)}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const last5 = (body.lastFiveDigits || '').trim();
    if (last5 && !/^\d{5}$/.test(last5)) {
      return jsonRes({ ok: false, error: '請輸入正確的 5 位數字轉帳帳號後五碼（例如 12345）' }, 400);
    }
    const now = getTaiwanNowIso();

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO orders (merchant_trade_no, user_id, product_type, amount, coupon_code, chart_id, chart_label, status, payment_type, created_at)
         VALUES (?1, ?2, ?3, ?4, '', ?5, ?6, 'pending', ?7, ?8)`
      ).bind(
        tradeNo,
        user.id,
        productType,
        amount,
        bookingId,
        `${booking.nickname}・${isConsultFee ? '一對一諮詢費' : '一對一預約費'}`,
        'BANK_TRANSFER',
        now
      ),
      env.DB.prepare(
        `INSERT INTO order_transfer_meta (merchant_trade_no, user_id, transfer_state, last5, last5_updated_at, updated_at)
         VALUES (?1, ?2, 'verifying', ?3, ?4, ?5)
         ON CONFLICT(merchant_trade_no) DO UPDATE SET
           transfer_state = 'verifying',
           last5 = ?3,
           last5_updated_at = ?4,
           updated_at = ?5`
      ).bind(tradeNo, user.id, last5, last5 ? now : '', now),
      env.DB.prepare(
        `UPDATE consult_bookings
         SET status = CASE WHEN status IN ('in_session','completed','waiting') THEN status ELSE 'payment_review' END,
             payment_method = 'bank_transfer', hold_expires_at = '', updated_at = ?1
         WHERE id = ?2 AND user_id = ?3`
      ).bind(now, bookingId, user.id),
    ]);

    // Notify guest with deep link to fill 5-digit transfer suffix (LINE OA Push ONLY if verified friend; graceful fallback to Email/in-app)
    const deepLink = `https://bazi.yuhuang.site/library?section=payments&order=${encodeURIComponent(tradeNo)}#payment-${encodeURIComponent(tradeNo)}`;
    await sendConsultNotification(
      env,
      bookingId,
      user.id,
      booking.email || '',
      `bank_transfer_created_${tradeNo}`,
      last5
        ? `【天心仙姑】已收到您的銀行轉帳訂單（單號 ${tradeNo}，NT$${amount}），站長對帳確認後將為您開通。`
        : `【天心仙姑】您的銀行轉帳訂單已成立（單號 ${tradeNo}，應繳 NT$${amount}）。完成轉帳後請點擊下方連結立即回填帳號後五碼，加速站長對帳開通：\n${deepLink}`
    );

    return jsonRes({
      ok: true,
      merchantTradeNo: tradeNo,
      status: 'payment_review',
      message: last5
        ? '✓ 已收到後五碼，站長對帳後開通，開通會通知你。'
        : '✓ 轉帳訂單已成立！請完成轉帳後回填帳號後五碼，不用另外私訊站長。',
    });
  }

  // === 6. USER: CANCEL BOOKING (24h refund / credit rule) ===
  if (
    pathname.startsWith('/api/consult/bookings/') &&
    pathname.endsWith('/cancel') &&
    request.method === 'POST'
  ) {
    const bookingId = decodeURIComponent(
      pathname.slice('/api/consult/bookings/'.length, -'/cancel'.length)
    ).trim();
    const body = (await request.json().catch(() => ({}))) as {
      refundPreference?: 'refund' | 'credit';
    };
    const booking = await env.DB.prepare(
      `SELECT b.*, s.slot_date, s.start_time FROM consult_bookings b
       LEFT JOIN consult_slots s ON s.id = b.slot_id
       WHERE b.id = ?1 AND b.user_id = ?2`
    )
      .bind(bookingId, user.id)
      .first<{
        id: string;
        slot_id: string;
        slot_date: string | null;
        start_time: string | null;
        deposit_paid: number;
        consult_paid: number;
        status: string;
      }>();
    if (!booking) return jsonRes({ ok: false, error: '找不到預約紀錄' }, 404);
    if (booking.status === 'in_session' || booking.status === 'completed') {
      return jsonRes({ ok: false, error: '諮詢已開始或已完成，無法取消' }, 400);
    }

    const nowMs = Date.now();
    const slotStartMs =
      booking.slot_date && booking.start_time
        ? parseSlotStartMs(booking.slot_date, booking.start_time)
        : nowMs + 48 * 3600 * 1000;
    const isOver24h = slotStartMs - nowMs >= 24 * 3600 * 1000;

    let refundStatus = 'none';
    if (booking.deposit_paid === 1 || booking.consult_paid === 1) {
      if (isOver24h) {
        refundStatus = body.refundPreference === 'credit' ? 'credit_kept' : 'pending_manual';
      } else {
        // Within 24h: deposit non-refundable; consult fee refunded if already paid
        refundStatus = booking.consult_paid === 1 ? 'pending_manual' : 'none';
      }
    }

    const now = getTaiwanNowIso();
    const stmts: D1PreparedStatement[] = [
      env.DB.prepare(
        `UPDATE consult_bookings
         SET status = 'cancelled', refund_status = ?1, hold_expires_at = '', updated_at = ?2
         WHERE id = ?3 AND user_id = ?4`
      ).bind(refundStatus, now, bookingId, user.id),
    ];
    if (booking.slot_id) {
      stmts.push(
        env.DB.prepare(
          `UPDATE consult_slots SET booked_count = MAX(0, booked_count - 1) WHERE id = ?1`
        ).bind(booking.slot_id)
      );
    }
    await env.DB.batch(stmts);
    // Sync deletion to Studio Google Calendar (non-blocking; never prevents cancel/refund!)
    await deleteBookingCalendarEvent(env, bookingId);
    if (booking.slot_id) {
      await notifyNextWaitlistUser(env, booking.slot_id);
    }

    return jsonRes({
      ok: true,
      isOver24h,
      refundStatus,
      message: isOver24h
        ? refundStatus === 'credit_kept'
          ? '已取消預約，預約費已為您保留抵扣下次預約。'
          : '已取消預約（距離時段 24 小時前），將由站長依原付款方式辦理全額退費。'
        : '已取消預約。因距離時段未滿 24 小時，預約費不予退還（若已付諮詢費將辦理退費）。',
    });
  }

  // === 7. USER: RESCHEDULE BOOKING (Once free >= 24h before slot) ===
  if (
    pathname.startsWith('/api/consult/bookings/') &&
    pathname.endsWith('/reschedule') &&
    request.method === 'POST'
  ) {
    const bookingId = decodeURIComponent(
      pathname.slice('/api/consult/bookings/'.length, -'/reschedule'.length)
    ).trim();
    const body = (await request.json()) as { newSlotId?: string };
    const newSlotId = (body.newSlotId || '').trim();
    if (!newSlotId) return jsonRes({ ok: false, error: '請選擇新的預約時段' }, 400);

    const booking = await env.DB.prepare(
      `SELECT b.id, b.slot_id, b.reschedule_count, b.status, s.slot_date, s.start_time
       FROM consult_bookings b
       LEFT JOIN consult_slots s ON s.id = b.slot_id
       WHERE b.id = ?1 AND b.user_id = ?2`
    )
      .bind(bookingId, user.id)
      .first<{
        id: string;
        slot_id: string;
        reschedule_count: number;
        status: string;
        slot_date: string | null;
        start_time: string | null;
      }>();
    if (!booking) return jsonRes({ ok: false, error: '找不到預約紀錄' }, 404);
    if (booking.reschedule_count >= 1) {
      return jsonRes({ ok: false, error: '每筆預約限於 24 小時前免費改期一次，請先取消再重新預約' }, 400);
    }
    if (booking.slot_date && booking.start_time) {
      const diff = parseSlotStartMs(booking.slot_date, booking.start_time) - Date.now();
      if (diff < 24 * 3600 * 1000) {
        return jsonRes({ ok: false, error: '距離預約時段已不足 24 小時，無法免費改期' }, 400);
      }
    }

    // Real-time check Studio Google Calendar on new slot before swapping!
    const newSlotRow = await env.DB.prepare(
      `SELECT id, slot_date, start_time, duration_min, status FROM consult_slots WHERE id = ?1`
    )
      .bind(newSlotId)
      .first<{ id: string; slot_date: string; start_time: string; duration_min: number; status: string }>();
    if (!newSlotRow || newSlotRow.status !== 'open') {
      return jsonRes({ ok: false, error: '新時段目前已無法預約，請改選其他時段' }, 409);
    }
    const gcalResched = await fetchStudioCalendarBusyIntervals(
      env,
      buildTaipeiIso(newSlotRow.slot_date, '00:00', -60),
      buildTaipeiIso(newSlotRow.slot_date, '23:59', 60)
    );
    if (gcalResched.unavailable) {
      return jsonRes({ ok: false, error: '目前行事曆暫時無法驗證空檔，請稍後再試改期' }, 503);
    }
    if (gcalResched.connected) {
      const ownIds = await getOwnGcalEventIds(env);
      if (
        isSlotBlockedByCalendar(
          newSlotRow.slot_date,
          newSlotRow.start_time,
          newSlotRow.duration_min,
          gcalResched.bufferMinutes,
          gcalResched.intervals,
          ownIds
        )
      ) {
        return jsonRes({ ok: false, error: '新時段目前已無法預約，請改選其他時段' }, 409);
      }
    }

    const reserve = await env.DB.prepare(
      `UPDATE consult_slots SET booked_count = booked_count + 1
       WHERE id = ?1 AND status = 'open' AND booked_count < capacity`
    )
      .bind(newSlotId)
      .run();
    if (!reserve.meta?.changes) {
      return jsonRes({ ok: false, error: '新時段名額已滿，請改選其他時段' }, 409);
    }

    const now = getTaiwanNowIso();
    const stmts: D1PreparedStatement[] = [
      env.DB.prepare(
        `UPDATE consult_bookings SET slot_id = ?1, reschedule_count = reschedule_count + 1, updated_at = ?2 WHERE id = ?3`
      ).bind(newSlotId, now, bookingId),
    ];
    if (booking.slot_id) {
      stmts.push(
        env.DB.prepare(
          `UPDATE consult_slots SET booked_count = MAX(0, booked_count - 1) WHERE id = ?1`
        ).bind(booking.slot_id)
      );
    }
    await env.DB.batch(stmts);

    // Sync reschedule to Studio Google Calendar: delete old event & create new event
    const bkInfo = await env.DB.prepare(
      `SELECT nickname, topic, user_id, email, deposit_paid FROM consult_bookings WHERE id = ?1`
    )
      .bind(bookingId)
      .first<{ nickname: string; topic: string; user_id: string; email: string; deposit_paid: number }>();
    if (bkInfo?.deposit_paid === 1) {
      await deleteBookingCalendarEvent(env, bookingId);
      await syncBookingToStudioCalendar(env, {
        id: bookingId,
        slotId: newSlotId,
        slotDate: newSlotRow.slot_date,
        startTime: newSlotRow.start_time,
        durationMin: newSlotRow.duration_min || 30,
        nickname: bkInfo.nickname || '善信',
        topic: bkInfo.topic || '諮詢',
      });
      await sendConsultNotification(
        env,
        bookingId,
        bkInfo.user_id,
        bkInfo.email,
        `rescheduled_${newSlotId}`,
        `【天心仙姑一對一諮詢】您的預約已成功改期至 ${newSlotRow.slot_date} ${newSlotRow.start_time}，請準時留意通知。`
      );
    }
    return jsonRes({ ok: true, bookingId, newSlotId });
  }

  // === 8. USER: GET SINGLE BOOKING + LIVE CHAT MESSAGES + OWN QUEUE POSITION ===
  if (
    pathname.startsWith('/api/consult/bookings/') &&
    !pathname.endsWith('/messages') &&
    request.method === 'GET'
  ) {
    const bookingId = decodeURIComponent(pathname.slice('/api/consult/bookings/'.length)).trim();
    const booking = await env.DB.prepare(
      `SELECT b.*, s.slot_date, s.start_time, s.duration_min
       FROM consult_bookings b
       LEFT JOIN consult_slots s ON s.id = b.slot_id
       WHERE b.id = ?1`
    )
      .bind(bookingId)
      .first<Record<string, unknown>>();
    if (!booking) return jsonRes({ ok: false, error: '找不到預約紀錄' }, 404);
    if (booking.user_id !== user.id && !isAdmin) {
      return jsonRes({ ok: false, error: '無權查看此預約' }, 403);
    }

    const msgs = await env.DB.prepare(
      `SELECT id, sender_role, content, created_at FROM consult_messages WHERE booking_id = ?1 ORDER BY created_at ASC`
    )
      .bind(bookingId)
      .all<{ id: string; sender_role: string; content: string; created_at: string }>();

    // Compute user's own queue position ONLY (never leaks other guests' info!)
    let queuePosition = 1;
    if (booking.slot_id) {
      const ahead = await env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM consult_bookings
         WHERE slot_id = ?1 AND status IN ('confirmed','waiting','in_session') AND created_at < ?2`
      )
        .bind(booking.slot_id, booking.created_at)
        .first<{ cnt: number }>();
      queuePosition = (ahead?.cnt ?? 0) + 1;
    }

    const isOaFriend = await isUserOaFriend(env, String(booking.user_id));

    return jsonRes({
      ok: true,
      isOaFriend,
      queuePosition,
      booking: {
        id: booking.id,
        slotId: booking.slot_id || '',
        slotDate: booking.slot_date || '',
        startTime: booking.start_time || '',
        durationMin: booking.duration_min || 30,
        chartId: booking.chart_id || '',
        nickname: booking.nickname || '',
        topic: booking.topic || '',
        question: booking.question || '',
        email: booking.email || '',
        status: booking.status,
        depositAmount: booking.deposit_amount || 0,
        consultAmount: booking.consult_amount || 0,
        depositPaid: booking.deposit_paid === 1,
        consultPaid: booking.consult_paid === 1,
        holdExpiresAt: booking.hold_expires_at || '',
        rescheduleCount: booking.reschedule_count || 0,
        refundStatus: booking.refund_status || '',
        sessionStartedAt: booking.session_started_at || '',
        sessionEndedAt: booking.session_ended_at || '',
      },
      messages: msgs.results.map((m) => ({
        id: m.id,
        senderRole: m.sender_role,
        content: m.content,
        createdAt: m.created_at,
      })),
    });
  }

  // === 9. USER: SEND MESSAGE (In waiting room -> helper records only; in_session -> live chat to 天心仙姑) ===
  if (
    pathname.startsWith('/api/consult/bookings/') &&
    pathname.endsWith('/messages') &&
    request.method === 'POST'
  ) {
    const bookingId = decodeURIComponent(
      pathname.slice('/api/consult/bookings/'.length, -'/messages'.length)
    ).trim();
    const body = (await request.json()) as { content?: string };
    const content = (body.content || '').trim().slice(0, 600);
    if (!content) return jsonRes({ ok: false, error: '請輸入訊息內容' }, 400);

    const booking = await env.DB.prepare(
      `SELECT id, user_id, nickname, topic, status FROM consult_bookings WHERE id = ?1`
    )
      .bind(bookingId)
      .first<{ id: string; user_id: string; nickname: string; topic: string; status: string }>();
    if (!booking || booking.user_id !== user.id) {
      return jsonRes({ ok: false, error: '找不到您的預約紀錄' }, 404);
    }
    if (booking.status === 'cancelled' || booking.status === 'completed') {
      return jsonRes({ ok: false, error: '此諮詢已結束或取消，無法再發送訊息' }, 400);
    }

    const now = getTaiwanNowIso();
    const userMsgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await env.DB.prepare(
      `INSERT INTO consult_messages (id, booking_id, sender_role, content, created_at)
       VALUES (?1, ?2, 'user', ?3, ?4)`
    )
      .bind(userMsgId, bookingId, content, now)
      .run();

    // Notify admin by email (5-minute cooldown bucket per booking so active chat doesn't spam inbox)
    const cooldownBucket = Math.floor(Date.now() / (5 * 60 * 1000));
    await notifyAdminByEmail(
      env,
      bookingId,
      `admin_user_msg_${cooldownBucket}`,
      `【天心仙姑後台】客人「${booking.nickname || '善信'}」傳來新訊息`,
      `客人暱稱：${booking.nickname || '善信'}\n諮詢主題：${booking.topic || '未分類'}\n預約編號：${bookingId}\n（基於隱私保護，訊息內容請登入後台查看）`
    );

    // STRICT AI HELPER RULE: When not in live session with 天心仙姑, helper NEVER divines or answers — only records!
    let helperReply: { id: string; senderRole: string; content: string; createdAt: string } | null =
      null;
    if (booking.status !== 'in_session') {
      const replyId = `msg_${Date.now() + 1}_${Math.random().toString(36).slice(2, 6)}`;
      const replyNow = new Date(Date.now() + 10).toISOString();
      await env.DB.prepare(
        `INSERT INTO consult_messages (id, booking_id, sender_role, content, created_at)
         VALUES (?1, ?2, 'helper', ?3, ?4)`
      )
        .bind(replyId, bookingId, HELPER_RECORD_REPLY, replyNow)
        .run();
      helperReply = {
        id: replyId,
        senderRole: 'helper',
        content: HELPER_RECORD_REPLY,
        createdAt: replyNow,
      };
    }

    return jsonRes({
      ok: true,
      message: { id: userMsgId, senderRole: 'user', content, createdAt: now },
      helperReply,
    });
  }

  // ==================== ADMIN 1-ON-1 CONSULTATION MANAGEMENT ====================
  if (pathname.startsWith('/api/admin/consult/')) {
    if (!isAdmin) return jsonRes({ error: 'Admin only' }, 403);

    // A. Overview: settings, slots, bookings (masked birth in list!), notification logs, OA quota status
    if (pathname === '/api/admin/consult/overview' && request.method === 'GET') {
      await releaseExpiredHoldsAndPromoteWaitlist(env);
      const settings = await getConsultSettings(env);

      const todayYmd = getTaiwanTodayYmd();
      const slotsRows = await env.DB.prepare(
        `SELECT * FROM consult_slots WHERE slot_date >= ?1 ORDER BY slot_date ASC, start_time ASC LIMIT 250`
      )
        .bind(todayYmd)
        .all<Record<string, unknown>>();

      const bookingRows = await env.DB.prepare(
        `SELECT b.id, b.user_id, b.slot_id, b.chart_id, b.nickname, b.gender, b.topic,
                b.status, b.payment_method, b.deposit_amount, b.consult_amount,
                b.deposit_paid, b.consult_paid, b.refund_status, b.email,
                b.created_at, b.updated_at,
                s.slot_date, s.start_time, s.duration_min,
                u.display_name AS line_name,
                f.is_friend AS oa_is_friend
         FROM consult_bookings b
         LEFT JOIN consult_slots s ON s.id = b.slot_id
         LEFT JOIN users u ON u.line_user_id = b.user_id
         LEFT JOIN line_oa_followers f ON f.line_user_id = b.user_id
         ORDER BY b.updated_at DESC
         LIMIT 80`
      ).all<Record<string, unknown>>();

      const notifRows = await env.DB.prepare(
        `SELECT booking_id, event_type, channel, status, error_detail, created_at
         FROM consult_notification_logs ORDER BY created_at DESC LIMIT 80`
      ).all<Record<string, unknown>>();

      const notifByBooking = new Map<string, Record<string, unknown>>();
      for (const n of notifRows.results) {
        const bid = String(n.booking_id);
        if (!notifByBooking.has(bid)) notifByBooking.set(bid, n);
      }

      // Fetch latest message & user message count per booking for live admin alerts
      const msgStatsRows = await env.DB.prepare(
        `SELECT booking_id,
                COUNT(*) AS total_msgs,
                SUM(CASE WHEN sender_role = 'user' THEN 1 ELSE 0 END) AS user_msg_count,
                MAX(CASE WHEN sender_role = 'user' THEN created_at ELSE NULL END) AS last_user_msg_at,
                MAX(created_at) AS last_msg_at
         FROM consult_messages
         GROUP BY booking_id`
      ).all<{
        booking_id: string;
        total_msgs: number;
        user_msg_count: number;
        last_user_msg_at: string | null;
        last_msg_at: string | null;
      }>();
      const msgStatsByBooking = new Map<
        string,
        { totalMsgs: number; userMsgCount: number; lastUserMsgAt: string; lastMsgAt: string }
      >();
      for (const m of msgStatsRows.results) {
        msgStatsByBooking.set(String(m.booking_id), {
          totalMsgs: Number(m.total_msgs || 0),
          userMsgCount: Number(m.user_msg_count || 0),
          lastUserMsgAt: m.last_user_msg_at || '',
          lastMsgAt: m.last_msg_at || '',
        });
      }

      // Check Messaging API quota honestly
      const token = (env.LINE_OA_CHANNEL_ACCESS_TOKEN || '').trim();
      let oaQuotaStatus: {
        configured: boolean;
        monthlyLimit: number | null;
        monthlyUsed: number | null;
        note: string;
      } = {
        configured: Boolean(token),
        monthlyLimit: null,
        monthlyUsed: null,
        note: token
          ? '已設定 Messaging API Token'
          : '尚未設定 LINE_OA_CHANNEL_ACCESS_TOKEN（目前通知自動降級為站內＋Email）',
      };

      if (token) {
        try {
          const [qRes, cRes] = await Promise.all([
            fetch('https://api.line.me/v2/bot/message/quota', {
              headers: { Authorization: `Bearer ${token}` },
            }),
            fetch('https://api.line.me/v2/bot/message/quota/consumption', {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);
          if (qRes.ok && cRes.ok) {
            const qData = (await qRes.json()) as { value?: number };
            const cData = (await cRes.json()) as { totalUsage?: number };
            oaQuotaStatus = {
              configured: true,
              monthlyLimit: typeof qData.value === 'number' ? qData.value : null,
              monthlyUsed: typeof cData.totalUsage === 'number' ? cData.totalUsage : null,
              note: 'Messaging API 連線正常',
            };
          } else {
            oaQuotaStatus.note = `Messaging API 額度查詢失敗（HTTP ${qRes.status}/${cRes.status}）`;
          }
        } catch {
          oaQuotaStatus.note = 'Messaging API 額度查詢逾時，尚未驗證';
        }
      }

      // Google Calendar status, blocked slots, failed syncs & conflict/drift warnings (Admin only)
      const gcalConfig = await getGcalConfig(env);
      const calendarBlockedSlotIds: string[] = [];
      const syncFailedEvents: Array<{
        bookingId: string;
        syncStatus: string;
        lastError: string;
        updatedAt: string;
      }> = [];
      const conflictWarnings: Array<{ bookingId: string; nickname: string; slotDate: string; startTime: string }> = [];
      const driftWarnings: Array<{ bookingId: string; nickname: string; reason: string }> = [];

      try {
        const failRows = await env.DB.prepare(
          `SELECT booking_id, sync_status, last_error, updated_at FROM consult_gcal_events WHERE sync_status IN ('failed','delete_failed')`
        ).all<{ booking_id: string; sync_status: string; last_error: string; updated_at: string }>();
        for (const r of failRows.results) {
          syncFailedEvents.push({
            bookingId: r.booking_id,
            syncStatus: r.sync_status,
            lastError: r.last_error,
            updatedAt: r.updated_at,
          });
        }
      } catch {
        // ignore if table not migrated
      }

      if (gcalConfig.connected === 1 && gcalConfig.calendar_id) {
        const today = getTaiwanTodayYmd();
        const futureEnd = buildTaipeiIso(today, '23:59', 30 * 24 * 60);
        const gcalCheck = await fetchStudioCalendarBusyIntervals(
          env,
          buildTaipeiIso(today, '00:00', -60),
          futureEnd
        );
        if (gcalCheck.ok) {
          const ownIds = await getOwnGcalEventIds(env);
          const liveEventIds = new Set(gcalCheck.intervals.map((i) => i.eventId));
          for (const s of slotsRows.results) {
            if (
              s.status === 'open' &&
              String(s.slot_date) >= today &&
              isSlotBlockedByCalendar(
                String(s.slot_date),
                String(s.start_time),
                Number(s.duration_min || 30),
                gcalCheck.bufferMinutes,
                gcalCheck.intervals,
                ownIds
              )
            ) {
              calendarBlockedSlotIds.push(String(s.id));
            }
          }
          // Detect manual calendar events colliding with confirmed bookings & manually deleted synced events
          for (const b of bookingRows.results) {
            if (
              (b.status === 'confirmed' || b.status === 'waiting') &&
              b.slot_date &&
              b.start_time &&
              String(b.slot_date) >= today
            ) {
              if (
                isSlotBlockedByCalendar(
                  String(b.slot_date),
                  String(b.start_time),
                  Number(b.duration_min || 30),
                  gcalCheck.bufferMinutes,
                  gcalCheck.intervals,
                  ownIds
                )
              ) {
                conflictWarnings.push({
                  bookingId: String(b.id),
                  nickname: String(b.nickname || ''),
                  slotDate: String(b.slot_date),
                  startTime: String(b.start_time),
                });
              }
            }
          }
          try {
            const syncedRows = await env.DB.prepare(
              `SELECT e.booking_id, e.google_event_id, e.event_start, b.nickname, b.status
               FROM consult_gcal_events e
               LEFT JOIN consult_bookings b ON b.id = e.booking_id
               WHERE e.sync_status = 'synced' AND e.event_start >= ?1`
            )
              .bind(buildTaipeiIso(today, '00:00', 0))
              .all<{
                booking_id: string;
                google_event_id: string;
                event_start: string;
                nickname: string | null;
                status: string | null;
              }>();
            for (const sr of syncedRows.results) {
              if (
                (sr.status === 'confirmed' || sr.status === 'waiting') &&
                sr.google_event_id &&
                !liveEventIds.has(sr.google_event_id)
              ) {
                driftWarnings.push({
                  bookingId: sr.booking_id,
                  nickname: sr.nickname || '',
                  reason: '工作室行事曆上已找不到對應事件（可能被手動刪除或移動，請站長確認，系統未自動取消客人預約）',
                });
              }
            }
          } catch {
            // ignore
          }
        }
      }

      return jsonRes({
        ok: true,
        oaQuotaStatus,
        emailAlertStatus: {
          configured: Boolean((env.RESEND_API_KEY || '').trim()),
          adminEmail: (env.ADMIN_NOTIFY_EMAIL || 'yurain9283@gmail.com').trim(),
        },
        gcalStatus: {
          oauthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
          connected: gcalConfig.connected === 1,
          authStatus: gcalConfig.auth_status,
          calendarId: gcalConfig.calendar_id,
          calendarSummary: gcalConfig.calendar_summary,
          bufferMinutes: gcalConfig.buffer_minutes,
          reminderDayBefore: gcalConfig.reminder_day_before,
          reminderHourBefore: gcalConfig.reminder_hour_before,
          lastError: gcalConfig.last_error,
          minimalScopes: GCAL_MINIMAL_SCOPES,
          calendarBlockedSlotIds,
          syncFailedEvents,
          conflictWarnings,
          driftWarnings,
        },
        settings: {
          depositPrice: settings.deposit_price,
          consultPrice: settings.consult_price,
          overtimePrice: settings.overtime_price,
          pricesApproved: settings.prices_approved === 1,
          closedMode: settings.closed_mode === 1,
          closedMessage: settings.closed_message,
          waitingQuotes: parseWaitingQuotes(settings.waiting_quotes_json),
          updatedAt: settings.updated_at,
        },
        slots: slotsRows.results.map((s) => ({
          id: s.id,
          slotDate: s.slot_date,
          startTime: s.start_time,
          durationMin: s.duration_min,
          capacity: s.capacity,
          bookedCount: s.booked_count,
          status: s.status,
          note: s.note || '',
        })),
        // Privacy rule: list view NEVER exposes full birth date/time or full question text!
        bookings: bookingRows.results.map((b) => {
          const lastNotif = notifByBooking.get(String(b.id));
          const msgStat = msgStatsByBooking.get(String(b.id));
          return {
            id: b.id,
            userId: b.user_id,
            lineName: b.line_name || String(b.user_id || '').slice(0, 10),
            nickname: b.nickname || '',
            gender: b.gender || '',
            topic: b.topic || '',
            slotId: b.slot_id || '',
            slotDate: b.slot_date || '',
            startTime: b.start_time || '',
            durationMin: b.duration_min || 30,
            chartId: b.chart_id || '',
            status: b.status,
            paymentMethod: b.payment_method || '',
            depositAmount: b.deposit_amount || 0,
            consultAmount: b.consult_amount || 0,
            depositPaid: b.deposit_paid === 1,
            consultPaid: b.consult_paid === 1,
            refundStatus: b.refund_status || '',
            isOaFriend: b.oa_is_friend === 1,
            hasEmail: Boolean(b.email),
            userMsgCount: msgStat?.userMsgCount ?? 0,
            lastUserMsgAt: msgStat?.lastUserMsgAt ?? '',
            lastNotification: lastNotif
              ? {
                  eventType: lastNotif.event_type,
                  channel: lastNotif.channel,
                  status: lastNotif.status,
                  errorDetail: lastNotif.error_detail || '',
                  createdAt: lastNotif.created_at,
                }
              : null,
            createdAt: b.created_at,
            updatedAt: b.updated_at,
          };
        }),
      });
    }

    // === ADMIN GOOGLE CALENDAR OAUTH & STUDIO CALENDAR MANAGEMENT ===
    if (pathname === '/api/admin/consult/gcal/connect' && request.method === 'GET') {
      const url = new URL(request.url);
      const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
      const canonicalOrigin = isLocal ? url.origin : 'https://bazi.yuhuang.site';
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
        return jsonRes(
          { ok: false, error: '尚未設定 GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET（Workers Secret）' },
          503
        );
      }
      const stateBytes = new Uint8Array(16);
      crypto.getRandomValues(stateBytes);
      const state = btoa(String.fromCharCode(...stateBytes))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      const redirectUri = `${canonicalOrigin}/api/admin/consult/gcal/callback`;
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID.trim());
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', GCAL_MINIMAL_SCOPES);
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent');
      authUrl.searchParams.set('state', state);

      const headers = new Headers();
      headers.set('Location', authUrl.toString());
      headers.append(
        'Set-Cookie',
        `${GCAL_STATE_COOKIE}=${encodeURIComponent(state)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`
      );
      return new Response(null, { status: 302, headers });
    }

    if (pathname === '/api/admin/consult/gcal/callback' && request.method === 'GET') {
      const url = new URL(request.url);
      const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
      const canonicalOrigin = isLocal ? url.origin : 'https://bazi.yuhuang.site';
      const code = url.searchParams.get('code') || '';
      const state = url.searchParams.get('state') || '';
      const cookieHeader = request.headers.get('Cookie') || '';
      const stateMatch = cookieHeader.match(new RegExp(`${GCAL_STATE_COOKIE}=([^;]+)`));
      const cookieState = stateMatch ? decodeURIComponent(stateMatch[1]) : '';
      if (!code || !state || state !== cookieState || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
        return Response.redirect(`${canonicalOrigin}/library?gcal=error`, 302);
      }
      const redirectUri = `${canonicalOrigin}/api/admin/consult/gcal/callback`;
      const tokRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: env.GOOGLE_CLIENT_ID.trim(),
          client_secret: env.GOOGLE_CLIENT_SECRET.trim(),
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      if (!tokRes.ok) {
        return Response.redirect(`${canonicalOrigin}/library?gcal=token_error`, 302);
      }
      const tokData = (await tokRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (!tokData.access_token) {
        return Response.redirect(`${canonicalOrigin}/library?gcal=token_error`, 302);
      }
      const cur = await getGcalConfig(env);
      const refreshToken = tokData.refresh_token || cur.refresh_token;
      const expiresAt = new Date(Date.now() + (tokData.expires_in || 3500) * 1000).toISOString();
      const now = getTaiwanNowIso();
      await env.DB.prepare(
        `INSERT INTO consult_gcal_config (id, connected, refresh_token, access_token, access_token_expires_at, auth_status, last_error, updated_at)
         VALUES ('default', 1, ?1, ?2, ?3, 'connected', '', ?4)
         ON CONFLICT(id) DO UPDATE SET
           connected = 1,
           refresh_token = CASE WHEN ?1 != '' THEN ?1 ELSE refresh_token END,
           access_token = ?2,
           access_token_expires_at = ?3,
           auth_status = 'connected',
           last_error = '',
           updated_at = ?4`
      )
        .bind(refreshToken, tokData.access_token, expiresAt, now)
        .run();
      await writeAuditLog(env, user.id, 'gcal_connected', 'default', {});
      const headers = new Headers();
      headers.set('Location', `${canonicalOrigin}/library?gcal=connected`);
      headers.append(
        'Set-Cookie',
        `${GCAL_STATE_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
      );
      return new Response(null, { status: 302, headers });
    }

    if (pathname === '/api/admin/consult/gcal/calendars' && request.method === 'GET') {
      const list = await listGoogleCalendarsForAdmin(env);
      return jsonRes(list, list.ok ? 200 : 400);
    }

    if (pathname === '/api/admin/consult/gcal/select' && request.method === 'POST') {
      const body = (await request.json()) as {
        calendarId?: string;
        calendarSummary?: string;
        bufferMinutes?: number;
        reminderDayBefore?: number;
        reminderHourBefore?: number;
      };
      const calendarId = (body.calendarId || '').trim();
      const calendarSummary = (body.calendarSummary || '').trim().slice(0, 120);
      if (!calendarId) return jsonRes({ ok: false, error: '請選擇工作室行事曆' }, 400);
      const bufferMinutes = Math.max(0, Math.min(60, Math.round(Number(body.bufferMinutes ?? 10))));
      const reminderDayBefore = Math.max(60, Math.min(4320, Math.round(Number(body.reminderDayBefore ?? 1440))));
      const reminderHourBefore = Math.max(5, Math.min(720, Math.round(Number(body.reminderHourBefore ?? 60))));
      await env.DB.prepare(
        `UPDATE consult_gcal_config
         SET calendar_id = ?1, calendar_summary = ?2, buffer_minutes = ?3,
             reminder_day_before = ?4, reminder_hour_before = ?5, updated_at = ?6
         WHERE id = 'default'`
      )
        .bind(calendarId, calendarSummary, bufferMinutes, reminderDayBefore, reminderHourBefore, getTaiwanNowIso())
        .run();
      await writeAuditLog(env, user.id, 'gcal_select_studio_calendar', calendarId, {
        calendarSummary,
        bufferMinutes,
        reminderDayBefore,
        reminderHourBefore,
      });
      return jsonRes({ ok: true });
    }

    if (pathname === '/api/admin/consult/gcal/disconnect' && request.method === 'POST') {
      await env.DB.prepare(
        `UPDATE consult_gcal_config
         SET connected = 0, refresh_token = '', access_token = '', access_token_expires_at = '',
             calendar_id = '', calendar_summary = '', auth_status = 'disconnected', last_error = '', updated_at = ?1
         WHERE id = 'default'`
      )
        .bind(getTaiwanNowIso())
        .run();
      await writeAuditLog(env, user.id, 'gcal_disconnected', 'default', {});
      return jsonRes({ ok: true });
    }

    if (pathname.startsWith('/api/admin/consult/gcal/retry/') && request.method === 'POST') {
      const bookingId = decodeURIComponent(
        pathname.slice('/api/admin/consult/gcal/retry/'.length)
      ).trim();
      const evRow = await env.DB.prepare(
        `SELECT sync_status FROM consult_gcal_events WHERE booking_id = ?1`
      )
        .bind(bookingId)
        .first<{ sync_status: string }>();
      if (evRow?.sync_status === 'delete_failed') {
        const r = await deleteBookingCalendarEvent(env, bookingId);
        return jsonRes(r, r.ok ? 200 : 400);
      }
      const full = await env.DB.prepare(
        `SELECT b.id, b.slot_id, b.nickname, b.topic, s.slot_date, s.start_time, s.duration_min
         FROM consult_bookings b LEFT JOIN consult_slots s ON s.id = b.slot_id WHERE b.id = ?1`
      )
        .bind(bookingId)
        .first<{
          id: string;
          slot_id: string;
          nickname: string;
          topic: string;
          slot_date: string | null;
          start_time: string | null;
          duration_min: number | null;
        }>();
      if (!full?.slot_date || !full?.start_time) {
        return jsonRes({ ok: false, error: '找不到對應時段，無法重試同步' }, 400);
      }
      const r = await syncBookingToStudioCalendar(env, {
        id: full.id,
        slotId: full.slot_id || '',
        slotDate: full.slot_date,
        startTime: full.start_time,
        durationMin: full.duration_min || 30,
        nickname: full.nickname || '善信',
        topic: full.topic || '諮詢',
      });
      await writeAuditLog(env, user.id, 'gcal_retry_sync', bookingId, { ok: r.ok });
      return jsonRes(r, r.ok ? 200 : 400);
    }

    // B. Update settings (prices, pricesApproved, closedMode, waitingQuotes) + audit log
    if (pathname === '/api/admin/consult/settings' && request.method === 'POST') {
      const body = (await request.json()) as {
        depositPrice?: number;
        consultPrice?: number;
        overtimePrice?: number;
        pricesApproved?: boolean;
        closedMode?: boolean;
        closedMessage?: string;
        waitingQuotes?: string[];
      };
      const cur = await getConsultSettings(env);
      const depositPrice =
        typeof body.depositPrice === 'number' && body.depositPrice >= 0
          ? Math.round(body.depositPrice)
          : cur.deposit_price;
      const consultPrice =
        typeof body.consultPrice === 'number' && body.consultPrice >= 0
          ? Math.round(body.consultPrice)
          : cur.consult_price;
      const overtimePrice =
        typeof body.overtimePrice === 'number' && body.overtimePrice >= 0
          ? Math.round(body.overtimePrice)
          : cur.overtime_price;
      const pricesApproved =
        typeof body.pricesApproved === 'boolean'
          ? body.pricesApproved
            ? 1
            : 0
          : cur.prices_approved;
      const closedMode =
        typeof body.closedMode === 'boolean' ? (body.closedMode ? 1 : 0) : cur.closed_mode;
      const closedMessage =
        typeof body.closedMessage === 'string' && body.closedMessage.trim()
          ? body.closedMessage.trim().slice(0, 200)
          : cur.closed_message;
      const waitingQuotesJson = Array.isArray(body.waitingQuotes)
        ? JSON.stringify(body.waitingQuotes.map((q) => String(q).trim()).filter(Boolean).slice(0, 8))
        : cur.waiting_quotes_json;

      const now = getTaiwanNowIso();
      await env.DB.prepare(
        `INSERT INTO consult_settings (id, deposit_price, consult_price, overtime_price, prices_approved, closed_mode, closed_message, waiting_quotes_json, updated_at)
         VALUES ('default', ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(id) DO UPDATE SET
           deposit_price = ?1, consult_price = ?2, overtime_price = ?3,
           prices_approved = ?4, closed_mode = ?5, closed_message = ?6,
           waiting_quotes_json = ?7, updated_at = ?8`
      )
        .bind(
          depositPrice,
          consultPrice,
          overtimePrice,
          pricesApproved,
          closedMode,
          closedMessage,
          waitingQuotesJson,
          now
        )
        .run();

      await writeAuditLog(env, user.id, 'update_settings', 'default', {
        depositPrice,
        consultPrice,
        overtimePrice,
        pricesApproved,
        closedMode,
      });

      return jsonRes({ ok: true });
    }

    // C0. Batch Create Weekly Recurring On Call Slots (skips existing date+time)
    if (pathname === '/api/admin/consult/slots/batch' && request.method === 'POST') {
      const body = (await request.json()) as {
        daysAhead?: number;
        rules?: Array<{
          weekdays: number[];
          startTime: string;
          endTime: string;
          durationMin: number;
          breakMin: number;
          capacity: number;
        }>;
      };
      const daysAhead = Math.max(1, Math.min(60, Math.round(Number(body.daysAhead || 14))));
      const rules = Array.isArray(body.rules) ? body.rules : [];
      if (rules.length === 0) {
        return jsonRes({ ok: false, error: '請至少提供一組班表規則' }, 400);
      }

      const parseHm = (hm: string): number | null => {
        const m = /^(\d{2}):(\d{2})$/.exec((hm || '').trim());
        if (!m) return null;
        const hh = Number(m[1]);
        const mm = Number(m[2]);
        if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
        return hh * 60 + mm;
      };
      const fmtHm = (mins: number): string => {
        const hh = String(Math.floor(mins / 60)).padStart(2, '0');
        const mm = String(mins % 60).padStart(2, '0');
        return `${hh}:${mm}`;
      };

      const todayYmd = getTaiwanTodayYmd();
      const baseMs = Date.parse(`${todayYmd}T12:00:00+08:00`);

      const existingRows = await env.DB.prepare(
        `SELECT slot_date, start_time FROM consult_slots WHERE slot_date >= ?1`
      )
        .bind(todayYmd)
        .all<{ slot_date: string; start_time: string }>();
      const existingSet = new Set(existingRows.results.map((r) => `${r.slot_date}|${r.start_time}`));

      const toInsert: Array<{
        id: string;
        slotDate: string;
        startTime: string;
        durationMin: number;
        capacity: number;
      }> = [];
      let skippedCount = 0;

      for (let d = 0; d < daysAhead; d++) {
        const dayDate = new Date(baseMs + d * 86400000);
        // Compute YYYY-MM-DD and weekday in Asia/Taipei
        const taipeiMs = dayDate.getTime() + 8 * 3600 * 1000;
        const taipeiUtc = new Date(taipeiMs);
        const ymd = `${taipeiUtc.getUTCFullYear()}-${String(taipeiUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(taipeiUtc.getUTCDate()).padStart(2, '0')}`;
        const weekday = taipeiUtc.getUTCDay(); // 0=Sun..6=Sat

        for (const rule of rules) {
          if (!Array.isArray(rule.weekdays) || !rule.weekdays.includes(weekday)) continue;
          const startMin = parseHm(rule.startTime);
          const endMin = parseHm(rule.endTime);
          const dur = Math.max(15, Math.min(180, Math.round(Number(rule.durationMin || 50))));
          const brk = Math.max(0, Math.min(60, Math.round(Number(rule.breakMin ?? 10))));
          const cap = Math.max(1, Math.min(20, Math.round(Number(rule.capacity || 1))));
          if (startMin === null || endMin === null || endMin <= startMin) continue;

          for (let cur = startMin; cur + dur <= endMin; cur += dur + brk) {
            const st = fmtHm(cur);
            const key = `${ymd}|${st}`;
            if (existingSet.has(key)) {
              skippedCount++;
              continue;
            }
            existingSet.add(key);
            toInsert.push({
              id: `slt_${Date.now()}_${d}_${cur}_${Math.random().toString(36).slice(2, 5)}`,
              slotDate: ymd,
              startTime: st,
              durationMin: dur,
              capacity: cap,
            });
          }
        }
      }

      const now = getTaiwanNowIso();
      for (let i = 0; i < toInsert.length; i += 40) {
        const chunk = toInsert.slice(i, i + 40);
        await env.DB.batch(
          chunk.map((item) =>
            env.DB.prepare(
              `INSERT INTO consult_slots (id, slot_date, start_time, duration_min, capacity, booked_count, status, note, created_at)
               VALUES (?1, ?2, ?3, ?4, ?5, 0, 'open', '每週固定班表', ?6)`
            ).bind(item.id, item.slotDate, item.startTime, item.durationMin, item.capacity, now)
          )
        );
      }

      await writeAuditLog(env, user.id, 'batch_create_slots', `${daysAhead}d`, {
        createdCount: toInsert.length,
        skippedCount,
      });

      return jsonRes({ ok: true, createdCount: toInsert.length, skippedCount });
    }

    // C. Create On Call Slot(s)
    if (pathname === '/api/admin/consult/slots' && request.method === 'POST') {
      const body = (await request.json()) as {
        slotDate?: string;
        startTime?: string;
        durationMin?: number;
        capacity?: number;
        note?: string;
      };
      const slotDate = (body.slotDate || '').trim();
      const startTime = (body.startTime || '').trim();
      const durationMin = Math.max(15, Math.min(180, Number(body.durationMin || 30)));
      const capacity = Math.max(1, Math.min(20, Number(body.capacity || 1)));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(slotDate) || !/^\d{2}:\d{2}$/.test(startTime)) {
        return jsonRes({ ok: false, error: '日期格式須為 YYYY-MM-DD，時間為 HH:MM' }, 400);
      }
      const id = `slt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const now = getTaiwanNowIso();
      await env.DB.prepare(
        `INSERT INTO consult_slots (id, slot_date, start_time, duration_min, capacity, booked_count, status, note, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 0, 'open', ?6, ?7)`
      )
        .bind(id, slotDate, startTime, durationMin, capacity, (body.note || '').slice(0, 100), now)
        .run();
      await writeAuditLog(env, user.id, 'create_slot', id, { slotDate, startTime, durationMin, capacity });
      return jsonRes({ ok: true, id });
    }

    // D. Update / Close / Cancel Slot (cancelling auto-notifies affected bookings!)
    if (pathname.startsWith('/api/admin/consult/slots/') && request.method === 'POST') {
      const slotId = decodeURIComponent(pathname.slice('/api/admin/consult/slots/'.length)).trim();
      const body = (await request.json()) as {
        action?: 'close' | 'open' | 'cancel_slot';
        capacity?: number;
      };
      const now = getTaiwanNowIso();
      if (body.action === 'close' || body.action === 'open') {
        await env.DB.prepare(`UPDATE consult_slots SET status = ?1 WHERE id = ?2`)
          .bind(body.action === 'open' ? 'open' : 'closed', slotId)
          .run();
        await writeAuditLog(env, user.id, `slot_${body.action}`, slotId, {});
        return jsonRes({ ok: true });
      }
      if (typeof body.capacity === 'number' && body.capacity >= 1) {
        await env.DB.prepare(`UPDATE consult_slots SET capacity = ?1 WHERE id = ?2`)
          .bind(Math.round(body.capacity), slotId)
          .run();
        await writeAuditLog(env, user.id, 'slot_capacity_updated', slotId, {
          capacity: Math.round(body.capacity),
        });
        return jsonRes({ ok: true });
      }
      if (body.action === 'cancel_slot') {
        await env.DB.prepare(`UPDATE consult_slots SET status = 'cancelled' WHERE id = ?1`)
          .bind(slotId)
          .run();
        const affected = await env.DB.prepare(
          `SELECT id, user_id, email, deposit_paid, consult_paid FROM consult_bookings
           WHERE slot_id = ?1 AND status NOT IN ('cancelled','completed')`
        )
          .bind(slotId)
          .all<{
            id: string;
            user_id: string;
            email: string;
            deposit_paid: number;
            consult_paid: number;
          }>();
        for (const b of affected.results) {
          const refStatus = b.deposit_paid === 1 || b.consult_paid === 1 ? 'pending_manual' : 'none';
          await env.DB.prepare(
            `UPDATE consult_bookings SET status = 'cancelled', refund_status = ?1, updated_at = ?2 WHERE id = ?3`
          )
            .bind(refStatus, now, b.id)
            .run();
          await deleteBookingCalendarEvent(env, b.id);
          await sendConsultNotification(
            env,
            b.id,
            b.user_id,
            b.email,
            'admin_slot_cancelled',
            '【天心仙姑一對一諮詢】很抱歉，因站長臨時調整行程，您預約的時段已取消。您可回站選擇免費改期或全額退費（含預約費）。'
          );
        }
        await writeAuditLog(env, user.id, 'cancel_slot', slotId, {
          affectedCount: affected.results.length,
        });
        return jsonRes({ ok: true, affectedCount: affected.results.length });
      }
      return jsonRes({ ok: false, error: '無效的時段操作' }, 400);
    }

    // E. Admin full booking detail (birth data visible ONLY to admin here!)
    if (
      pathname.startsWith('/api/admin/consult/bookings/') &&
      !pathname.endsWith('/action') &&
      !pathname.endsWith('/reply') &&
      request.method === 'GET'
    ) {
      const bookingId = decodeURIComponent(
        pathname.slice('/api/admin/consult/bookings/'.length)
      ).trim();
      const booking = await env.DB.prepare(
        `SELECT b.*, s.slot_date, s.start_time, s.duration_min, u.display_name AS line_name
         FROM consult_bookings b
         LEFT JOIN consult_slots s ON s.id = b.slot_id
         LEFT JOIN users u ON u.line_user_id = b.user_id
         WHERE b.id = ?1`
      )
        .bind(bookingId)
        .first<Record<string, unknown>>();
      if (!booking) return jsonRes({ ok: false, error: '找不到預約' }, 404);
      const msgs = await env.DB.prepare(
        `SELECT id, sender_role, content, created_at FROM consult_messages WHERE booking_id = ?1 ORDER BY created_at ASC`
      )
        .bind(bookingId)
        .all<{ id: string; sender_role: string; content: string; created_at: string }>();

      // Load linked chart (full GeneratedReport payload + locked peach blossom pieces) for Admin reference ONLY
      let linkedReport: Record<string, unknown> | null = null;
      let peachPieces: Array<{ name?: string; color?: string; piece?: string }> | null = null;
      let userSavedCharts: Array<{ id: string; ownerName: string; dayMaster: string; createdAt: string }> = [];

      try {
        const userChartsRows = await env.DB.prepare(
          `SELECT id, owner_name, day_master, payload_json, created_at
           FROM reports
           WHERE user_id = ?1
           ORDER BY created_at DESC
           LIMIT 10`
        )
          .bind(String(booking.user_id || ''))
          .all<{
            id: string;
            owner_name: string;
            day_master: string;
            payload_json: string;
            created_at: string;
          }>();

        userSavedCharts = userChartsRows.results.map((r) => ({
          id: r.id,
          ownerName: r.owner_name,
          dayMaster: r.day_master,
          createdAt: r.created_at,
        }));

        const targetChartId = String(booking.chart_id || '').trim();
        let matchedRow = targetChartId
          ? userChartsRows.results.find((r) => r.id === targetChartId) || null
          : userChartsRows.results[0] || null;

        if (!matchedRow && targetChartId) {
          matchedRow = await env.DB.prepare(
            `SELECT id, owner_name, day_master, payload_json, created_at FROM reports WHERE id = ?1`
          )
            .bind(targetChartId)
            .first<{
              id: string;
              owner_name: string;
              day_master: string;
              payload_json: string;
              created_at: string;
            }>();
        }

        if (matchedRow?.payload_json) {
          try {
            const parsed = JSON.parse(matchedRow.payload_json) as Record<string, unknown>;
            linkedReport = {
              id: matchedRow.id,
              ownerName: matchedRow.owner_name,
              dayMaster: matchedRow.day_master,
              chart: parsed.chart || null,
              chessLifeChart: parsed.chessLifeChart || null,
              chapters: Array.isArray(parsed.chapters) ? parsed.chapters : null,
            };
          } catch {
            // ignore corrupt JSON
          }
        }

        const peachChartId = targetChartId || (userChartsRows.results[0]?.id ?? '');
        if (peachChartId) {
          const peachRow = await env.DB.prepare(
            `SELECT pieces5_json FROM chart_peach_pieces WHERE line_user_id = ?1 AND chart_id = ?2`
          )
            .bind(String(booking.user_id || ''), peachChartId)
            .first<{ pieces5_json: string }>();
          if (peachRow?.pieces5_json) {
            try {
              const p = JSON.parse(peachRow.pieces5_json);
              if (Array.isArray(p)) peachPieces = p;
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // non-fatal if optional tables aren't present
      }

      return jsonRes({
        ok: true,
        booking,
        linkedReport,
        peachPieces,
        userSavedCharts,
        messages: msgs.results.map((m) => ({
          id: m.id,
          senderRole: m.sender_role,
          content: m.content,
          createdAt: m.created_at,
        })),
      });
    }

    // F. Admin booking lifecycle actions (start_session / end_session / mark_refunded / delete_personal_data)
    if (
      pathname.startsWith('/api/admin/consult/bookings/') &&
      pathname.endsWith('/action') &&
      request.method === 'POST'
    ) {
      const bookingId = decodeURIComponent(
        pathname.slice('/api/admin/consult/bookings/'.length, -'/action'.length)
      ).trim();
      const body = (await request.json()) as {
        action?: 'start_session' | 'end_session' | 'mark_refunded' | 'delete_personal_data';
        note?: string;
      };
      const booking = await env.DB.prepare(
        `SELECT id, user_id, email, nickname, status FROM consult_bookings WHERE id = ?1`
      )
        .bind(bookingId)
        .first<{ id: string; user_id: string; email: string; nickname: string; status: string }>();
      if (!booking) return jsonRes({ ok: false, error: '找不到預約' }, 404);

      const now = getTaiwanNowIso();

      if (body.action === 'start_session') {
        await env.DB.batch([
          env.DB.prepare(
            `UPDATE consult_bookings SET status = 'in_session', session_started_at = ?1, updated_at = ?1 WHERE id = ?2`
          ).bind(now, bookingId),
          env.DB.prepare(
            `INSERT INTO consult_messages (id, booking_id, sender_role, content, created_at)
             VALUES (?1, ?2, 'system', ?3, ?4)`
          ).bind(
            `msg_${Date.now()}_sys`,
            bookingId,
            `✨ 天心仙姑本人已上線，開始專人一對一文字諮詢。（${SESSION_DISCLAIMER}）`,
            now
          ),
        ]);
        const notif = await sendConsultNotification(
          env,
          bookingId,
          booking.user_id,
          booking.email,
          'session_started',
          '【天心仙姑一對一諮詢】仙姑有空了，現在換天心仙姑本人親自跟您聊！請立即點連結進入諮詢室。'
        );
        await writeAuditLog(env, user.id, 'start_session', bookingId, { notif });
        return jsonRes({ ok: true, status: 'in_session', notif });
      }

      if (body.action === 'end_session') {
        await env.DB.batch([
          env.DB.prepare(
            `UPDATE consult_bookings SET status = 'completed', session_ended_at = ?1, updated_at = ?1 WHERE id = ?2`
          ).bind(now, bookingId),
          env.DB.prepare(
            `INSERT INTO consult_messages (id, booking_id, sender_role, content, created_at)
             VALUES (?1, ?2, 'helper', ?3, ?4)`
          ).bind(
            `msg_${Date.now()}_end`,
            bookingId,
            `這次的一對一諮詢圓滿結束囉！謝謝 ${booking.nickname || '您'} 的信任，完整對話紀錄已為您保留在「收藏庫 → 一對一諮詢」隨時可回看。若想延伸閱讀八字與 32 顆象棋終身命盤或行動月曆，隨時可從首頁逛逛。（${SESSION_DISCLAIMER}）`,
            now
          ),
        ]);
        await writeAuditLog(env, user.id, 'end_session', bookingId, {});
        return jsonRes({ ok: true, status: 'completed' });
      }

      if (body.action === 'mark_refunded') {
        await env.DB.prepare(
          `UPDATE consult_bookings SET refund_status = 'refunded', refund_note = ?1, refund_at = ?2, updated_at = ?2 WHERE id = ?3`
        )
          .bind((body.note || '站長已人工完成退費').slice(0, 120), now, bookingId)
          .run();
        await writeAuditLog(env, user.id, 'mark_refunded', bookingId, { note: body.note || '' });
        return jsonRes({ ok: true });
      }

      if (body.action === 'delete_personal_data') {
        await env.DB.batch([
          env.DB.prepare(
            `UPDATE consult_bookings
             SET nickname = '已刪除個資', birth_year = NULL, birth_month = NULL, birth_day = NULL,
                 birth_hour = NULL, question = '（依使用者申請已刪除）', email = '', note = '', updated_at = ?1
             WHERE id = ?2`
          ).bind(now, bookingId),
          env.DB.prepare(`DELETE FROM consult_messages WHERE booking_id = ?1`).bind(bookingId),
        ]);
        await writeAuditLog(env, user.id, 'delete_personal_data', bookingId, {});
        return jsonRes({ ok: true });
      }

      return jsonRes({ ok: false, error: '無效操作' }, 400);
    }

    // G. Admin live reply as 天心仙姑本人
    if (
      pathname.startsWith('/api/admin/consult/bookings/') &&
      pathname.endsWith('/reply') &&
      request.method === 'POST'
    ) {
      const bookingId = decodeURIComponent(
        pathname.slice('/api/admin/consult/bookings/'.length, -'/reply'.length)
      ).trim();
      const body = (await request.json()) as { content?: string };
      const content = (body.content || '').trim().slice(0, 1000);
      if (!content) return jsonRes({ ok: false, error: '請輸入回覆內容' }, 400);
      const now = getTaiwanNowIso();
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await env.DB.prepare(
        `INSERT INTO consult_messages (id, booking_id, sender_role, content, created_at)
         VALUES (?1, ?2, 'xiangu', ?3, ?4)`
      )
        .bind(msgId, bookingId, content, now)
        .run();
      return jsonRes({
        ok: true,
        message: { id: msgId, senderRole: 'xiangu', content, createdAt: now },
      });
    }
  }

  return null;
}
