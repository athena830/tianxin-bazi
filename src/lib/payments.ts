import type { BirthInput } from '../types/bazi';
import type { ChessLifeChart } from './chessEngine';

export type EcpayProductType =
  | 'life_report'
  | 'calendar_annual'
  | 'quick_chess_3pack'
  | 'love_report';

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
