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
      return { ok: false, error: data?.error || '無法鎖定桃花格五隻棋，請稍後再試' };
    }
    return data;
  } catch {
    return { ok: false, error: '無法連線伺服器，請稍後再試' };
  }
}
