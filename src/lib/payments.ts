import type { BirthInput } from '../types/bazi';
import type { ChessLifeChart } from './chessEngine';

export type EcpayProductType =
  | 'life_report'
  | 'calendar_annual'
  | 'quick_chess_2pack'
  | 'love_report'
  | 'consult_deposit'
  | 'consult_fee';

export const PENDING_LIFE_ORDER_KEY = 'tianxin_pending_life_order_v1';

export interface PendingLifeOrderPayload {
  merchantTradeNo: string;
  input: BirthInput;
  chessLifeChart: ChessLifeChart;
}

export function savePendingLifeOrder(payload: PendingLifeOrderPayload): void {
  try {
    localStorage.setItem(PENDING_LIFE_ORDER_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPendingLifeOrder(): PendingLifeOrderPayload | null {
  try {
    const raw = localStorage.getItem(PENDING_LIFE_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingLifeOrderPayload;
    if (!parsed?.merchantTradeNo || !parsed?.input || !parsed?.chessLifeChart) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingLifeOrder(): void {
  try {
    localStorage.removeItem(PENDING_LIFE_ORDER_KEY);
  } catch {
    // ignore
  }
}

export interface CreateEcpayResult {
  ok: boolean;
  merchantTradeNo?: string;
  actionUrl?: string;
  fields?: Record<string, string>;
  error?: string;
  requireLogin?: boolean;
}

export async function createEcpayOrder(
  productType: EcpayProductType,
  couponCode?: string,
  extra?: {
    chartId?: string;
    chartLabel?: string;
    birth?: {
      calendarType: 'solar' | 'lunar';
      year: number;
      month: number;
      day: number;
      gender: 'male' | 'female';
    };
    pendingPayload?: {
      input: BirthInput;
      chessLifeChart: ChessLifeChart;
    };
  }
): Promise<CreateEcpayResult> {
  try {
    const res = await fetch('/api/payments/ecpay/create', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productType,
        couponCode: couponCode || '',
        chartId: extra?.chartId || '',
        chartLabel: extra?.chartLabel || '',
        birth: extra?.birth,
        pendingPayload: extra?.pendingPayload,
      }),
    });
    const data = (await res.json()) as CreateEcpayResult;
    if (res.status === 401 || data.requireLogin) {
      return { ok: false, requireLogin: true, error: '請先登入 LINE 帳號再進行結帳' };
    }
    if (!res.ok || !data.ok || !data.actionUrl || !data.fields) {
      return { ok: false, error: data.error || '建立綠界訂單失敗，請稍後再試' };
    }
    return data;
  } catch {
    return { ok: false, error: '無法連線金流伺服器，請稍後再試' };
  }
}

/**
 * Dynamically builds and submits a hidden POST form to ECPay AIO v5 Cashier.
 */
export function submitEcpayCheckoutForm(
  actionUrl: string,
  fields: Record<string, string>
): void {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = actionUrl;
  form.style.display = 'none';

  for (const [key, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = value;
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
}

export async function fetchOrderStatus(tradeNo: string): Promise<{
  ok: boolean;
  status?: string;
  productType?: string;
  fulfilled?: boolean;
}> {
  try {
    const res = await fetch(`/api/payments/order/${encodeURIComponent(tradeNo)}`, {
      credentials: 'include',
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as {
      ok: boolean;
      status?: string;
      productType?: string;
      fulfilled?: boolean;
    };
  } catch {
    return { ok: false };
  }
}

export interface PendingLifeUnlockItem {
  merchantTradeNo: string;
  amount: number;
  chartId: string;
  chartLabel: string;
  paidAt: string;
  pendingPayload: {
    input: BirthInput;
    chessLifeChart: ChessLifeChart;
  } | null;
}

export async function fetchPendingLifeUnlocks(): Promise<PendingLifeUnlockItem[]> {
  try {
    const res = await fetch('/api/orders/pending-life-unlocks', { credentials: 'include' });
    if (!res.ok) return [];
    const data = (await res.json()) as { ok?: boolean; items?: PendingLifeUnlockItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function markLifeOrderClaimed(
  merchantTradeNo: string,
  chartId: string
): Promise<boolean> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(merchantTradeNo)}/mark-claimed`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chartId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface AdminOrderItem {
  merchantTradeNo: string;
  userId: string;
  userName: string;
  productType: string;
  amount: number;
  couponCode: string;
  chartId: string;
  chartLabel: string;
  status: string;
  fulfilled: boolean;
  ecpayTradeNo: string;
  paymentType: string;
  createdAt: string;
  paidAt: string;
  hasReport: boolean;
  hasSavedDraft: boolean;
  draftClaimed: boolean;
}

export async function fetchAdminOrders(): Promise<AdminOrderItem[]> {
  try {
    const res = await fetch('/api/admin/orders', { credentials: 'include' });
    if (!res.ok) return [];
    const data = (await res.json()) as { ok?: boolean; items?: AdminOrderItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function adminConfirmOrder(
  merchantTradeNo: string
): Promise<{ ok: boolean; error?: string; productType?: string; alreadyFulfilled?: boolean }> {
  try {
    const res = await fetch(
      `/api/admin/orders/${encodeURIComponent(merchantTradeNo)}/confirm`,
      {
        method: 'POST',
        credentials: 'include',
      }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      productType?: string;
      alreadyFulfilled?: boolean;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || '手動開通失敗' };
    }
    return {
      ok: true,
      productType: data.productType,
      alreadyFulfilled: data.alreadyFulfilled,
    };
  } catch {
    return { ok: false, error: '無法連線伺服器，請稍後再試' };
  }
}
