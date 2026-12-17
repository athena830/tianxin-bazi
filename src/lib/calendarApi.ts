import type { CalendarSubscriptionStatus } from '../types/calendar';
import type { CalendarType, Gender } from '../types/bazi';
import { getTaiwanTodayYmd } from './calendarEngine';

export interface CalendarServerStatus {
  todayYmd: string;
  status: CalendarSubscriptionStatus; // 'active' | 'grace' | 'free'
  unlockStart: string | null; // YYYY-MM-DD
  unlockEnd: string | null;   // YYYY-MM-DD
  daysRemaining: number | null;
  isExpiringSoon: boolean;
  canDownloadIcs: boolean;
  birthEditCount: number;
  canEditBirth: boolean;
  fromCloud: boolean;
}

export interface CalendarBirthProfile {
  chartId: string;
  name: string;
  gender: Gender;
  calendarType: CalendarType;
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number;
  birthCity: string;
  birthEditCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCalendarCode {
  code: string;
  label: string;
  used: boolean;
  usedAt: string;
  usedChartId?: string;
  usedChartLabel?: string;
  createdAt: string;
}

export async function fetchCalendarStatus(chartId: string): Promise<CalendarServerStatus> {
  const fallbackToday = getTaiwanTodayYmd();
  if (!chartId) {
    return {
      todayYmd: fallbackToday,
      status: 'free',
      unlockStart: null,
      unlockEnd: null,
      daysRemaining: null,
      isExpiringSoon: false,
      canDownloadIcs: true,
      birthEditCount: 0,
      canEditBirth: true,
      fromCloud: false,
    };
  }
  try {
    const res = await fetch(`/api/calendar/status?chartId=${encodeURIComponent(chartId)}`, {
      credentials: 'include',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        todayYmd?: string;
        status?: CalendarSubscriptionStatus;
        unlockStart?: string | null;
        unlockEnd?: string | null;
        daysRemaining?: number | null;
        isExpiringSoon?: boolean;
        canDownloadIcs?: boolean;
        birthEditCount?: number;
        canEditBirth?: boolean;
      };
      if (data.ok && data.status) {
        return {
          todayYmd: data.todayYmd || fallbackToday,
          status: data.status,
          unlockStart: data.unlockStart || null,
          unlockEnd: data.unlockEnd || null,
          daysRemaining: typeof data.daysRemaining === 'number' ? data.daysRemaining : null,
          isExpiringSoon: Boolean(data.isExpiringSoon),
          canDownloadIcs: data.canDownloadIcs !== false,
          birthEditCount: data.birthEditCount ?? 0,
          canEditBirth: data.canEditBirth !== false,
          fromCloud: true,
        };
      }
    }
  } catch {
    // Fallback to rolling free preview when unauthenticated or offline
  }
  return {
    todayYmd: fallbackToday,
    status: 'free',
    unlockStart: null,
    unlockEnd: null,
    daysRemaining: null,
    isExpiringSoon: false,
    canDownloadIcs: true,
    birthEditCount: 0,
    canEditBirth: true,
    fromCloud: false,
  };
}

export async function fetchCalendarProfiles(): Promise<CalendarBirthProfile[]> {
  try {
    const res = await fetch('/api/calendar/profiles', { credentials: 'include' });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: CalendarBirthProfile[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function createCalendarProfile(payload: {
  name: string;
  gender: Gender;
  calendarType: CalendarType;
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number;
  birthCity: string;
}): Promise<{
  ok: boolean;
  profile?: CalendarBirthProfile;
  duplicateChartId?: string;
  duplicateName?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/calendar/profiles', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      profile?: CalendarBirthProfile;
      duplicateChartId?: string;
      duplicateName?: string;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.profile) {
      return {
        ok: false,
        duplicateChartId: data.duplicateChartId,
        duplicateName: data.duplicateName,
        error: data.error || '儲存生辰失敗，請稍後再試',
      };
    }
    return { ok: true, profile: data.profile };
  } catch {
    return { ok: false, error: '無法連線儲存生辰，請稍後再試' };
  }
}

export async function correctCalendarProfileBirth(payload: {
  chartId: string;
  before: Record<string, unknown>;
  name: string;
  gender: Gender;
  calendarType: CalendarType;
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number;
  birthCity: string;
  chartLabel: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/calendar/profiles/correct', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || '修正生辰失敗' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: '無法連線修正生辰，請稍後再試' };
  }
}

export async function redeemCalendarUnlockCode(
  code: string,
  chartId: string,
  chartLabel: string
): Promise<{
  ok: boolean;
  status?: CalendarSubscriptionStatus;
  unlockStart?: string | null;
  unlockEnd?: string | null;
  daysRemaining?: number | null;
  isExpiringSoon?: boolean;
  canDownloadIcs?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch('/api/calendar/redeem-code', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, chartId, chartLabel }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      status?: CalendarSubscriptionStatus;
      unlockStart?: string | null;
      unlockEnd?: string | null;
      daysRemaining?: number | null;
      isExpiringSoon?: boolean;
      canDownloadIcs?: boolean;
      error?: string;
      requireLogin?: boolean;
    };
    if (res.status === 401 || data.requireLogin) {
      return { ok: false, error: '請先登入 LINE 帳號再輸入解鎖碼（解鎖狀態將永久綁定這份命盤）' };
    }
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || '解鎖碼無效或已使用' };
    }
    return {
      ok: true,
      status: data.status || 'active',
      unlockStart: data.unlockStart || null,
      unlockEnd: data.unlockEnd || null,
      daysRemaining: typeof data.daysRemaining === 'number' ? data.daysRemaining : null,
      isExpiringSoon: Boolean(data.isExpiringSoon),
      canDownloadIcs: data.canDownloadIcs !== false,
    };
  } catch {
    return { ok: false, error: '無法連線驗證解鎖碼，請稍後再試' };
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
