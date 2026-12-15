export interface PublicReview {
  id: string;
  displayNameMasked: string;
  city: string;
  dayMasterTag: string;
  sourceType: 'life_report' | 'quick_chess' | string;
  rating: number;
  content: string;
  createdAt: string;
}

export interface AdminReview extends PublicReview {
  userId: string;
  sourceId: string;
  status: 'pending' | 'approved' | 'rejected';
  rewardGranted: boolean;
  reviewedAt: string;
}

export function maskUserName(raw: string): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '善信**';
  return `${cleaned.slice(0, 1)}**`;
}

export async function fetchPublicReviews(): Promise<{
  items: PublicReview[];
  totalApproved: number;
  avgRating: number;
}> {
  try {
    const res = await fetch('/api/reviews');
    if (!res.ok) return { items: [], totalApproved: 0, avgRating: 5.0 };
    const data = (await res.json()) as {
      items?: PublicReview[];
      totalApproved?: number;
      avgRating?: number;
    };
    return {
      items: Array.isArray(data.items) ? data.items : [],
      totalApproved: data.totalApproved ?? 0,
      avgRating: data.avgRating ?? 5.0,
    };
  } catch {
    return { items: [], totalApproved: 0, avgRating: 5.0 };
  }
}

export async function submitReview(payload: {
  displayNameMasked: string;
  city: string;
  dayMasterTag: string;
  sourceType: 'life_report' | 'quick_chess';
  sourceId: string;
  rating: number;
  content: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      return { ok: false, error: data.error || '送出失敗，請稍後再試' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: '目前為本機預覽模式，上線後即可送出至雲端審核' };
  }
}

export async function fetchAdminReviews(): Promise<AdminReview[]> {
  try {
    const res = await fetch('/api/admin/reviews', { credentials: 'include' });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: AdminReview[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function consumeQuickChessTicket(): Promise<{
  ok: boolean;
  tickets?: number;
  error?: string;
}> {
  try {
    const res = await fetch('/api/quick-chess/consume-ticket', {
      method: 'POST',
      credentials: 'include',
    });
    const data = (await res.json()) as { ok?: boolean; tickets?: number; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, tickets: data.tickets ?? 0, error: data.error || '單卦券不足' };
    }
    return { ok: true, tickets: data.tickets ?? 0 };
  } catch {
    return { ok: false, error: '無法連線驗證單卦券，請稍後再試' };
  }
}

export async function adminAdjustSelfTickets(
  mode: 'add5' | 'reset0'
): Promise<{ ok: boolean; tickets?: number; error?: string }> {
  try {
    const res = await fetch('/api/admin/tickets/self-adjust', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    const data = (await res.json()) as { ok?: boolean; tickets?: number; error?: string };
    if (!res.ok || !data.ok) return { ok: false, error: data.error || '調整失敗' };
    return { ok: true, tickets: data.tickets ?? 0 };
  } catch {
    return { ok: false, error: '網路異常' };
  }
}

export async function moderateReview(
  id: string,
  action: 'approve' | 'reject'
): Promise<{ ok: boolean; ticketsAwarded?: number; error?: string }> {
  try {
    const res = await fetch(`/api/admin/reviews/${encodeURIComponent(id)}/moderate`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = (await res.json()) as { ok?: boolean; ticketsAwarded?: number; error?: string };
    if (!res.ok) return { ok: false, error: data.error || '操作失敗' };
    return { ok: true, ticketsAwarded: data.ticketsAwarded ?? 0 };
  } catch {
    return { ok: false, error: '網路異常，請稍後再試' };
  }
}
