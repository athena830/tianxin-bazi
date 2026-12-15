export interface CalendarServerStatus {
  startedAt: string;
  unlocked: boolean;
  unlockedUntil: string | null;
  fromCloud: boolean;
}

export interface AdminCalendarCode {
  code: string;
  targetYear: number;
  label: string;
  used: boolean;
  usedAt: string;
  createdAt: string;
}

const LOCAL_START_KEY = 'tianxin_calendar_started_at_v1';

function getOrCreateLocalStart(): string {
  try {
    const existing = localStorage.getItem(LOCAL_START_KEY);
    if (existing) return existing;
    const now = new Date().toISOString();
    localStorage.setItem(LOCAL_START_KEY, now);
    return now;
  } catch {
    return new Date().toISOString();
  }
}

export async function fetchCalendarStatus(year: number): Promise<CalendarServerStatus> {
  try {
    const res = await fetch(`/api/calendar/status?year=${year}`, { credentials: 'include' });
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        startedAt?: string;
        unlocked?: boolean;
        unlockedUntil?: string | null;
      };
      if (data.ok && data.startedAt) {
        return {
          startedAt: data.startedAt,
          unlocked: Boolean(data.unlocked),
          unlockedUntil: data.unlockedUntil || null,
          fromCloud: true,
        };
      }
    }
  } catch {
    // Fallback to local start date when unauthenticated or local static preview
  }
  return {
    startedAt: getOrCreateLocalStart(),
    unlocked: false,
    unlockedUntil: null,
    fromCloud: false,
  };
}

export async function redeemCalendarUnlockCode(
  code: string,
  year: number
): Promise<{ ok: boolean; unlockedUntil?: string | null; error?: string }> {
  try {
    const res = await fetch('/api/calendar/redeem-code', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, year }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      unlockedUntil?: string | null;
      error?: string;
      requireLogin?: boolean;
    };
    if (res.status === 401 || data.requireLogin) {
      return { ok: false, error: '請先登入 LINE 帳號再輸入解鎖碼（解鎖狀態將永久綁定您的 LINE 帳號）' };
    }
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || '解鎖碼無效或已使用' };
    }
    return { ok: true, unlockedUntil: data.unlockedUntil || null };
  } catch {
    return { ok: false, error: '無法連線驗證解鎖碼，請於正式環境或啟動 Worker 後再試' };
  }
}

export async function fetchAdminCalendarCodes(): Promise<AdminCalendarCode[]> {
  try {
    const res = await fetch('/api/admin/calendar-codes', { credentials: 'include' });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: AdminCalendarCode[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function createAdminCalendarCode(payload: {
  code?: string;
  label?: string;
  year?: number;
}): Promise<{ ok: boolean; code?: string; error?: string }> {
  try {
    const res = await fetch('/api/admin/calendar-codes', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; code?: string; error?: string };
    if (!res.ok || !data.ok) return { ok: false, error: data.error || '產生失敗' };
    return { ok: true, code: data.code };
  } catch {
    return { ok: false, error: '網路異常' };
  }
}
