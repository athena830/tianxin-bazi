import type { ChessPiece } from './chessEngine';

export interface LoveStatusResponse {
  ok: boolean;
  chartId: string;
  unlocked: boolean;
  unlockedAt: string | null;
  peachPieces: ChessPiece[] | null;
  peachSource: 'love' | 'lifetime' | null;
  birthEditCount: number;
  canEditBirth: boolean;
  error?: string;
}

export async function fetchLoveStatus(chartId: string): Promise<LoveStatusResponse> {
  try {
    const res = await fetch(`/api/love/status?chartId=${encodeURIComponent(chartId)}`, {
      credentials: 'include',
    });
    const data = (await res.json()) as LoveStatusResponse;
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        chartId,
        unlocked: false,
        unlockedAt: null,
        peachPieces: null,
        peachSource: null,
        birthEditCount: 0,
        canEditBirth: false,
        error: data?.error || '無法取得感情正緣狀態',
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      chartId,
      unlocked: false,
      unlockedAt: null,
      peachPieces: null,
      peachSource: null,
      birthEditCount: 0,
      canEditBirth: false,
    };
  }
}

export async function lockPeachPieces(
  chartId: string,
  pieces5: ChessPiece[],
  source: 'love' | 'lifetime' = 'love'
): Promise<{
  ok: boolean;
  alreadyLocked?: boolean;
  peachPieces?: ChessPiece[];
  peachSource?: 'love' | 'lifetime';
  error?: string;
}> {
  try {
    const res = await fetch('/api/love/peach-pieces', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chartId, pieces5, source }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      alreadyLocked?: boolean;
      peachPieces?: ChessPiece[];
      peachSource?: 'love' | 'lifetime';
      error?: string;
    };
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || '無法鎖定桃花格，請稍後再試' };
    }
    return data;
  } catch {
    return { ok: false, error: '無法連線伺服器，請稍後再試' };
  }
}

export interface AdminLoveCode {
  code: string;
  label: string;
  used: boolean;
  usedAt: string;
  usedChartId: string;
  usedChartLabel: string;
  createdAt: string;
}

export async function redeemLoveUnlockCode(
  code: string,
  chartId: string,
  chartLabel: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/love/redeem-code', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, chartId, chartLabel }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (res.status === 401) {
      return {
        ok: false,
        error: '請先登入 LINE 帳號再輸入解鎖碼（解鎖狀態將永久綁定這份命盤）',
      };
    }
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || '解鎖碼無效或已使用' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: '無法連線驗證解鎖碼，請稍後再試' };
  }
}

export async function fetchAdminLoveCodes(): Promise<AdminLoveCode[]> {
  try {
    const res = await fetch('/api/admin/love-codes', { credentials: 'include' });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: AdminLoveCode[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function createAdminLoveCode(payload: {
  code?: string;
  label?: string;
}): Promise<{ ok: boolean; code?: string; error?: string }> {
  try {
    const res = await fetch('/api/admin/love-codes', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; code?: string; error?: string };
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || '產生解鎖碼失敗' };
    }
    return { ok: true, code: data.code };
  } catch {
    return { ok: false, error: '無法連線後端' };
  }
}
