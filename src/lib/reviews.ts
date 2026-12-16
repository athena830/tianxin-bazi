import { getLifeReportPriceInfo } from './pricing';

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

export async function checkReviewStatus(
  sourceId: string
): Promise<{ reviewed: boolean; status?: string; rewardGranted?: boolean }> {
  if (!sourceId) return { reviewed: false };
  try {
    const res = await fetch(`/api/reviews/check?sourceId=${encodeURIComponent(sourceId)}`, {
      credentials: 'include',
    });
    if (!res.ok) return { reviewed: false };
    return (await res.json()) as { reviewed: boolean; status?: string; rewardGranted?: boolean };
  } catch {
    return { reviewed: false };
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

export interface CouponInfo {
  code: string;
  label: string;
  originalPrice: number;
  onlinePrice: number;
  finalPrice: number;
  maxUsesPerUser?: number;
}

export interface AdminCoupon {
  code: string;
  label: string;
  finalPrice: number;
  maxUses: number;
  maxUsesPerUser?: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

export async function validateCoupon(
  code: string
): Promise<{ ok: boolean; coupon?: CouponInfo; error?: string }> {
  try {
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const data = (await res.json()) as Partial<CouponInfo> & { ok?: boolean; error?: string };
    if (!res.ok || !data.ok || !data.code || typeof data.finalPrice !== 'number') {
      return { ok: false, error: data.error || '優惠碼無效或已停用' };
    }
    const priceInfo = getLifeReportPriceInfo();
    return {
      ok: true,
      coupon: {
        code: data.code,
        label: data.label || '',
        originalPrice: data.originalPrice ?? priceInfo.originalPrice,
        onlinePrice: data.onlinePrice ?? priceInfo.currentPrice,
        finalPrice: data.finalPrice,
        maxUsesPerUser: data.maxUsesPerUser ?? 0,
      },
    };
  } catch {
    return { ok: false, error: '無法連線驗證優惠碼，請稍後再試' };
  }
}

export async function redeemFreeCoupon(
  code: string
): Promise<{ ok: boolean; error?: string; requireLogin?: boolean }> {
  try {
    const res = await fetch('/api/coupons/redeem', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string; requireLogin?: boolean };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        requireLogin: res.status === 401 || Boolean(data.requireLogin),
        error: data.error || '核銷優惠碼失敗',
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: '無法連線核銷優惠碼' };
  }
}

export async function fetchAdminCoupons(): Promise<AdminCoupon[]> {
  try {
    const res = await fetch('/api/admin/coupons', { credentials: 'include' });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: AdminCoupon[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function saveAdminCoupon(payload: {
  code: string;
  label: string;
  finalPrice: number;
  maxUses: number;
  maxUsesPerUser?: number;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) return { ok: false, error: data.error || '儲存失敗' };
    return { ok: true };
  } catch {
    return { ok: false, error: '網路異常' };
  }
}

export async function toggleAdminCoupon(code: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/admin/coupons/${encodeURIComponent(code)}/toggle`, {
      method: 'POST',
      credentials: 'include',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function adminAdjustSelfTickets(
  mode: 'add3' | 'reset0'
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
