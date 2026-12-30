// ==================== GOOGLE CALENDAR BIDIRECTIONAL SYNC (STUDIO CALENDAR ONLY) ====================
// Hard rules:
// 1. ONLY connects to the single studio calendar explicitly selected by Admin (calendar_id).
// 2. NEVER reads, writes, or logs personal/company calendars or event titles/descriptions/attendees.
// 3. Minimal OAuth 2.0 scopes: calendar.calendarlist.readonly + calendar.events.
// 4. Timezone strictly Asia/Taipei (+08:00).
// 5. Fail-closed on read errors (pause new bookings rather than assuming free).
// 6. Idempotent event creation via consult_gcal_events(booking_id PK); excludes self-created events for capacity > 1.

export interface GcalEnv {
  DB: D1Database;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

export interface GcalConfigRow {
  id: string;
  connected: number;
  google_email: string;
  refresh_token: string;
  access_token: string;
  access_token_expires_at: string;
  calendar_id: string;
  calendar_summary: string;
  buffer_minutes: number;
  reminder_day_before: number;
  reminder_hour_before: number;
  auth_status: string;
  last_error: string;
  updated_at: string;
}

export interface BusyInterval {
  eventId: string;
  startMs: number;
  endMs: number;
}

export const GCAL_MINIMAL_SCOPES = [
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events',
].join(' ');

export const GCAL_STATE_COOKIE = 'tx_gcal_state';

export async function getGcalConfig(env: GcalEnv): Promise<GcalConfigRow> {
  try {
    const row = await env.DB.prepare(
      `SELECT * FROM consult_gcal_config WHERE id = 'default'`
    ).first<GcalConfigRow>();
    if (row) return row;
  } catch {
    // table may not exist before migration 0016
  }
  return {
    id: 'default',
    connected: 0,
    google_email: '',
    refresh_token: '',
    access_token: '',
    access_token_expires_at: '',
    calendar_id: '',
    calendar_summary: '',
    buffer_minutes: 10,
    reminder_day_before: 1440,
    reminder_hour_before: 60,
    auth_status: 'disconnected',
    last_error: '',
    updated_at: new Date().toISOString(),
  };
}

export function buildTaipeiIso(slotDate: string, startTime: string, addMinutes = 0): string {
  const baseMs = Date.parse(`${slotDate}T${startTime}:00+08:00`);
  const targetMs = baseMs + addMinutes * 60 * 1000;
  // Format explicitly in Asia/Taipei (+08:00)
  const dt = new Date(targetMs + 8 * 3600 * 1000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const mm = String(dt.getUTCMinutes()).padStart(2, '0');
  const ss = String(dt.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}+08:00`;
}

async function markGcalAuthStatus(
  env: GcalEnv,
  authStatus: 'connected' | 'token_invalid' | 'error' | 'disconnected',
  lastError = ''
): Promise<void> {
  try {
    await env.DB.prepare(
      `UPDATE consult_gcal_config SET auth_status = ?1, last_error = ?2, updated_at = ?3 WHERE id = 'default'`
    )
      .bind(authStatus, lastError.slice(0, 200), new Date().toISOString())
      .run();
  } catch {
    // ignore
  }
}

/**
 * Obtains a valid Google access token using the stored refresh token.
 * Marks auth_status = 'token_invalid' if revoked/expired so Admin is alerted & new bookings pause.
 */
export async function getValidGcalAccessToken(
  env: GcalEnv
): Promise<{ ok: boolean; accessToken?: string; config: GcalConfigRow; error?: string }> {
  const config = await getGcalConfig(env);
  if (config.connected !== 1 || !config.refresh_token) {
    return { ok: false, config, error: '尚未連接工作室 Google 行事曆' };
  }
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return { ok: false, config, error: '尚未設定 GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET' };
  }

  // Reuse cached access token if still valid for > 60s
  if (
    config.access_token &&
    config.access_token_expires_at &&
    Date.parse(config.access_token_expires_at) - Date.now() > 60_000
  ) {
    return { ok: true, accessToken: config.access_token, config };
  }

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID.trim(),
        client_secret: env.GOOGLE_CLIENT_SECRET.trim(),
        refresh_token: config.refresh_token,
        grant_type: 'refresh_token',
      }),
    });
    if (!res.ok) {
      const errMsg = `Google OAuth refresh HTTP ${res.status}`;
      await markGcalAuthStatus(env, res.status === 400 || res.status === 401 ? 'token_invalid' : 'error', errMsg);
      return { ok: false, config, error: errMsg };
    }
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) {
      await markGcalAuthStatus(env, 'token_invalid', '未取得有效 access_token');
      return { ok: false, config, error: '未取得有效 access_token' };
    }
    const expiresAt = new Date(Date.now() + (data.expires_in || 3500) * 1000).toISOString();
    await env.DB.prepare(
      `UPDATE consult_gcal_config
       SET access_token = ?1, access_token_expires_at = ?2, auth_status = 'connected', last_error = '', updated_at = ?3
       WHERE id = 'default'`
    )
      .bind(data.access_token, expiresAt, new Date().toISOString())
      .run();
    return { ok: true, accessToken: data.access_token, config };
  } catch (err) {
    const errMsg = `Google OAuth 網路錯誤：${String(err).slice(0, 120)}`;
    await markGcalAuthStatus(env, 'error', errMsg);
    return { ok: false, config, error: errMsg };
  }
}

/**
 * Admin-only: list available calendars so Admin explicitly chooses the Studio Calendar by name.
 */
export async function listGoogleCalendarsForAdmin(
  env: GcalEnv
): Promise<{ ok: boolean; items: Array<{ id: string; summary: string; primary: boolean }>; error?: string }> {
  const tok = await getValidGcalAccessToken(env);
  if (!tok.ok || !tok.accessToken) {
    return { ok: false, items: [], error: tok.error };
  }
  try {
    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=writer&fields=items(id,summary,primary)',
      { headers: { Authorization: `Bearer ${tok.accessToken}` } }
    );
    if (!res.ok) {
      return { ok: false, items: [], error: `讀取行事曆清單失敗（HTTP ${res.status}）` };
    }
    const data = (await res.json()) as {
      items?: Array<{ id?: string; summary?: string; primary?: boolean }>;
    };
    const items = (data.items || [])
      .filter((c) => c.id && c.summary)
      .map((c) => ({
        id: String(c.id),
        summary: String(c.summary),
        primary: Boolean(c.primary),
      }));
    return { ok: true, items };
  } catch (err) {
    return { ok: false, items: [], error: `讀取行事曆清單錯誤：${String(err).slice(0, 120)}` };
  }
}

/**
 * Direction 1: Read busy intervals ONLY from the selected Studio Calendar.
 * - Requests ONLY `id,start,end,status,transparency` (NEVER titles, descriptions, or attendees!).
 * - Handles recurring events (`singleEvents=true`) and all-day events (`start.date` in Asia/Taipei).
 * - Fail-closed: returns `{ ok: false, unavailable: true }` on API/auth errors so new bookings pause.
 */
export async function fetchStudioCalendarBusyIntervals(
  env: GcalEnv,
  timeMinIso: string,
  timeMaxIso: string
): Promise<{
  ok: boolean;
  connected: boolean;
  unavailable?: boolean;
  bufferMinutes: number;
  intervals: BusyInterval[];
  error?: string;
}> {
  const config = await getGcalConfig(env);
  if (config.connected !== 1 || !config.calendar_id) {
    return {
      ok: true,
      connected: false,
      bufferMinutes: config.buffer_minutes || 10,
      intervals: [],
    };
  }

  const tok = await getValidGcalAccessToken(env);
  if (!tok.ok || !tok.accessToken) {
    return {
      ok: false,
      connected: true,
      unavailable: true,
      bufferMinutes: config.buffer_minutes || 10,
      intervals: [],
      error: tok.error,
    };
  }

  try {
    const query = new URLSearchParams({
      singleEvents: 'true',
      timeMin: timeMinIso,
      timeMax: timeMaxIso,
      timeZone: 'Asia/Taipei',
      maxResults: '250',
      // Privacy minimization: NEVER fetch summary/description/attendees!
      fields: 'items(id,start,end,status,transparency)',
    });
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(config.calendar_id)}/events?${query.toString()}`,
      { headers: { Authorization: `Bearer ${tok.accessToken}` } }
    );
    if (!res.ok) {
      const errMsg = `Google 行事曆讀取失敗（HTTP ${res.status}）`;
      await markGcalAuthStatus(env, res.status === 401 || res.status === 403 ? 'token_invalid' : 'error', errMsg);
      return {
        ok: false,
        connected: true,
        unavailable: true,
        bufferMinutes: config.buffer_minutes || 10,
        intervals: [],
        error: errMsg,
      };
    }

    const data = (await res.json()) as {
      items?: Array<{
        id?: string;
        status?: string;
        transparency?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
      }>;
    };

    const intervals: BusyInterval[] = [];
    for (const ev of data.items || []) {
      if (!ev.id || ev.status === 'cancelled' || ev.transparency === 'transparent') continue;
      let startMs = NaN;
      let endMs = NaN;
      if (ev.start?.dateTime && ev.end?.dateTime) {
        startMs = Date.parse(ev.start.dateTime);
        endMs = Date.parse(ev.end.dateTime);
      } else if (ev.start?.date && ev.end?.date) {
        // All-day event interpreted strictly in Asia/Taipei
        startMs = Date.parse(`${ev.start.date}T00:00:00+08:00`);
        endMs = Date.parse(`${ev.end.date}T00:00:00+08:00`);
      }
      if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
        intervals.push({ eventId: ev.id, startMs, endMs });
      }
    }

    return {
      ok: true,
      connected: true,
      bufferMinutes: config.buffer_minutes || 10,
      intervals,
    };
  } catch (err) {
    const errMsg = `Google 行事曆連線逾時或失敗：${String(err).slice(0, 120)}`;
    await markGcalAuthStatus(env, 'error', errMsg);
    return {
      ok: false,
      connected: true,
      unavailable: true,
      bufferMinutes: config.buffer_minutes || 10,
      intervals: [],
      error: errMsg,
    };
  }
}

/**
 * Checks if a specific slot overlaps any EXTERNAL busy event on the studio calendar (± buffer).
 * Excludes self-created events from `consult_gcal_events` so capacity > 1 NEVER blocks the 2nd guest!
 */
export function isSlotBlockedByCalendar(
  slotDate: string,
  startTime: string,
  durationMin: number,
  bufferMin: number,
  intervals: BusyInterval[],
  ownEventIds: Set<string>
): boolean {
  const slotStart = Date.parse(`${slotDate}T${startTime}:00+08:00`);
  const slotEnd = slotStart + durationMin * 60 * 1000;
  const checkStart = slotStart - bufferMin * 60 * 1000;
  const checkEnd = slotEnd + bufferMin * 60 * 1000;

  for (const iv of intervals) {
    if (ownEventIds.has(iv.eventId)) continue; // Exclude self-created consultation events!
    if (iv.startMs < checkEnd && iv.endMs > checkStart) {
      return true;
    }
  }
  return false;
}

export async function getOwnGcalEventIds(env: GcalEnv): Promise<Set<string>> {
  const set = new Set<string>();
  try {
    const rows = await env.DB.prepare(
      `SELECT google_event_id FROM consult_gcal_events WHERE sync_status = 'synced' AND google_event_id != ''`
    ).all<{ google_event_id: string }>();
    for (const r of rows.results) set.add(r.google_event_id);
  } catch {
    // ignore
  }
  return set;
}

/**
 * Direction 2: Idempotently create an event on the Studio Calendar when booking is confirmed.
 * Privacy rule: NEVER writes birth date/time, full question text, or payment details!
 */
export async function syncBookingToStudioCalendar(
  env: GcalEnv,
  booking: {
    id: string;
    slotId: string;
    slotDate: string;
    startTime: string;
    durationMin: number;
    nickname: string;
    topic: string;
  }
): Promise<{ ok: boolean; skipped?: boolean; eventId?: string; error?: string }> {
  const config = await getGcalConfig(env);
  if (config.connected !== 1 || !config.calendar_id || !booking.slotDate || !booking.startTime) {
    return { ok: true, skipped: true };
  }

  // Idempotency guard: if already synced with a Google event ID, do NOT create a 2nd event!
  try {
    const existing = await env.DB.prepare(
      `SELECT google_event_id, sync_status FROM consult_gcal_events WHERE booking_id = ?1`
    )
      .bind(booking.id)
      .first<{ google_event_id: string; sync_status: string }>();
    if (existing && existing.sync_status === 'synced' && existing.google_event_id) {
      return { ok: true, skipped: true, eventId: existing.google_event_id };
    }
  } catch {
    return { ok: false, error: 'consult_gcal_events 表尚未建立' };
  }

  const eventStart = buildTaipeiIso(booking.slotDate, booking.startTime, 0);
  const eventEnd = buildTaipeiIso(booking.slotDate, booking.startTime, booking.durationMin || 30);
  const now = new Date().toISOString();

  const tok = await getValidGcalAccessToken(env);
  if (!tok.ok || !tok.accessToken) {
    await env.DB.prepare(
      `INSERT OR REPLACE INTO consult_gcal_events
       (booking_id, slot_id, calendar_id, google_event_id, event_start, event_end, sync_status, last_error, updated_at)
       VALUES (?1, ?2, ?3, '', ?4, ?5, 'failed', ?6, ?7)`
    )
      .bind(booking.id, booking.slotId, config.calendar_id, eventStart, eventEnd, tok.error || '授權失效', now)
      .run();
    return { ok: false, error: tok.error };
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(config.calendar_id)}/events`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tok.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: `一對一諮詢｜${booking.nickname || '善信'}｜${booking.topic || '諮詢'}`,
          description: `預約編號：${booking.id}\n管理後台查看：https://bazi.yuhuang.site/library\n（為保護隱私，本行事曆不記載出生資料與提問全文）`,
          start: { dateTime: eventStart, timeZone: 'Asia/Taipei' },
          end: { dateTime: eventEnd, timeZone: 'Asia/Taipei' },
          reminders: {
            useDefault: false,
            overrides: [
              { method: 'popup', minutes: config.reminder_day_before || 1440 },
              { method: 'popup', minutes: config.reminder_hour_before || 60 },
            ],
          },
        }),
      }
    );
    if (!res.ok) {
      const errMsg = `建立 Google 事件失敗（HTTP ${res.status}）`;
      await env.DB.prepare(
        `INSERT OR REPLACE INTO consult_gcal_events
         (booking_id, slot_id, calendar_id, google_event_id, event_start, event_end, sync_status, last_error, updated_at)
         VALUES (?1, ?2, ?3, '', ?4, ?5, 'failed', ?6, ?7)`
      )
        .bind(booking.id, booking.slotId, config.calendar_id, eventStart, eventEnd, errMsg, now)
        .run();
      return { ok: false, error: errMsg };
    }

    const created = (await res.json()) as { id?: string };
    const eventId = created.id || '';
    await env.DB.prepare(
      `INSERT OR REPLACE INTO consult_gcal_events
       (booking_id, slot_id, calendar_id, google_event_id, event_start, event_end, sync_status, last_error, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'synced', '', ?7)`
    )
      .bind(booking.id, booking.slotId, config.calendar_id, eventId, eventStart, eventEnd, now)
      .run();
    return { ok: true, eventId };
  } catch (err) {
    const errMsg = `建立 Google 事件錯誤：${String(err).slice(0, 120)}`;
    await env.DB.prepare(
      `INSERT OR REPLACE INTO consult_gcal_events
       (booking_id, slot_id, calendar_id, google_event_id, event_start, event_end, sync_status, last_error, updated_at)
       VALUES (?1, ?2, ?3, '', ?4, ?5, 'failed', ?6, ?7)`
    )
      .bind(booking.id, booking.slotId, config.calendar_id, eventStart, eventEnd, errMsg, now)
      .run();
    return { ok: false, error: errMsg };
  }
}

/**
 * Delete corresponding event on Studio Calendar (used on cancel or reschedule).
 * Never blocks user cancel/refund; logs failure for Admin retry.
 */
export async function deleteBookingCalendarEvent(
  env: GcalEnv,
  bookingId: string
): Promise<{ ok: boolean; error?: string }> {
  const now = new Date().toISOString();
  let row: { calendar_id: string; google_event_id: string; sync_status: string } | null = null;
  try {
    row = await env.DB.prepare(
      `SELECT calendar_id, google_event_id, sync_status FROM consult_gcal_events WHERE booking_id = ?1`
    )
      .bind(bookingId)
      .first<{ calendar_id: string; google_event_id: string; sync_status: string }>();
  } catch {
    return { ok: true };
  }
  if (!row || !row.google_event_id || row.sync_status === 'deleted') {
    return { ok: true };
  }

  const tok = await getValidGcalAccessToken(env);
  if (!tok.ok || !tok.accessToken) {
    await env.DB.prepare(
      `UPDATE consult_gcal_events SET sync_status = 'delete_failed', last_error = ?1, updated_at = ?2 WHERE booking_id = ?3`
    )
      .bind(tok.error || '授權失效', now, bookingId)
      .run();
    return { ok: false, error: tok.error };
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(row.calendar_id)}/events/${encodeURIComponent(row.google_event_id)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tok.accessToken}` },
      }
    );
    // 204 or 404/410 (already deleted) both mean event is gone
    if (res.ok || res.status === 404 || res.status === 410) {
      await env.DB.prepare(
        `UPDATE consult_gcal_events SET sync_status = 'deleted', last_error = '', updated_at = ?1 WHERE booking_id = ?2`
      )
        .bind(now, bookingId)
        .run();
      return { ok: true };
    }
    const errMsg = `刪除 Google 事件失敗（HTTP ${res.status}）`;
    await env.DB.prepare(
      `UPDATE consult_gcal_events SET sync_status = 'delete_failed', last_error = ?1, updated_at = ?2 WHERE booking_id = ?3`
    )
      .bind(errMsg, now, bookingId)
      .run();
    return { ok: false, error: errMsg };
  } catch (err) {
    const errMsg = `刪除 Google 事件錯誤：${String(err).slice(0, 120)}`;
    await env.DB.prepare(
      `UPDATE consult_gcal_events SET sync_status = 'delete_failed', last_error = ?1, updated_at = ?2 WHERE booking_id = ?3`
    )
      .bind(errMsg, now, bookingId)
      .run();
    return { ok: false, error: errMsg };
  }
}
