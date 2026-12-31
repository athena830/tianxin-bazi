import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Copy, CreditCard, RefreshCw } from 'lucide-react';
import { fetchMyOrders, submitOrderLast5, type UserOrderItem } from '../lib/payments';

function getOrderProductName(productType: string): string {
  if (productType === 'life_report') return '終身命盤';
  if (productType === 'love_report') return '感情正緣';
  if (productType === 'calendar_annual' || productType === 'calendar_2027') return '行動月曆（一年期）';
  if (productType === 'quick_chess_2pack' || productType === 'quick_chess_3pack') return '象棋單卦快占券';
  if (productType === 'consult_deposit') return '專人一對一・預約費';
  if (productType === 'consult_fee') return '專人一對一・諮詢費';
  return productType;
}

function formatDateTime(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('zh-TW', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

interface MyOrdersPanelProps {
  onOrderActivated?: () => void;
}

export const MyOrdersPanel: React.FC<MyOrdersPanelProps> = ({ onOrderActivated }) => {
  const [orders, setOrders] = useState<UserOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [last5Inputs, setLast5Inputs] = useState<Record<string, string>>({});
  const [submittingNo, setSubmittingNo] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const list = await fetchMyOrders();
    setOrders(list);
    const init: Record<string, string> = {};
    for (const o of list) {
      if (o.last5) init[o.merchantTradeNo] = o.last5;
    }
    setLast5Inputs((prev) => ({ ...init, ...prev }));
    // Auto-expand if user has any pending or verifying transfer order!
    if (list.some((o) => o.displayState === 'pending_payment' || o.displayState === 'verifying')) {
      setExpanded(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading || orders.length === 0) return null;

  const activePendingCount = orders.filter(
    (o) => o.displayState === 'pending_payment' || o.displayState === 'verifying'
  ).length;

  const handleSaveLast5 = async (tradeNo: string) => {
    const val = (last5Inputs[tradeNo] || '').trim();
    if (!/^\d{5}$/.test(val)) {
      setFeedback((prev) => ({
        ...prev,
        [tradeNo]: { ok: false, text: '請輸入剛好 5 位數字的轉帳帳號後五碼（例如 12345）' },
      }));
      return;
    }
    setSubmittingNo(tradeNo);
    const res = await submitOrderLast5(tradeNo, val);
    setSubmittingNo(null);
    if (!res.ok) {
      setFeedback((prev) => ({
        ...prev,
        [tradeNo]: { ok: false, text: res.error || '送出失敗，請稍後再試' },
      }));
      return;
    }
    setFeedback((prev) => ({
      ...prev,
      [tradeNo]: {
        ok: true,
        text: `✓ 已記下後五碼 ${val}！入帳確認後會自動開通，不用另外聯絡我們。`,
      },
    }));
    await load();
    onOrderActivated?.();
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-2xl bg-[#16121F] border border-[#D4AF37]/35 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1.5 text-left"
        >
          <CreditCard className="w-4 h-4 text-[#F3D57C]" />
          <span className="text-xs font-black text-[#F3D57C]">
            我的付款與轉帳紀錄（{orders.length}）
          </span>
          {activePendingCount > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40 font-bold">
              {activePendingCount} 筆待付款／確認中
            </span>
          )}
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-1"
            title="重新整理付款狀態"
          >
            <RefreshCw className="w-3 h-3" /> 重新整理
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[11px] text-[#FFE184] font-bold"
          >
            {expanded ? '收合' : '展開'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-2.5 pt-1">
          {orders.slice(0, 12).map((o) => {
            const isPending = o.displayState === 'pending_payment';
            const isVerifying = o.displayState === 'verifying';
            const isActivated = o.displayState === 'activated';
            const isExpired = o.displayState === 'expired';
            const msg = feedback[o.merchantTradeNo];

            return (
              <div
                key={o.merchantTradeNo}
                className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                      <span>{getOrderProductName(o.productType)}</span>
                      <span className="text-[#FFE184]">NT${o.amount}</span>
                    </p>
                    {o.chartLabel && (
                      <p className="text-[11px] text-zinc-300 truncate">項目：{o.chartLabel}</p>
                    )}
                    <p className="text-[10px] text-zinc-400 font-mono">
                      單號：{o.merchantTradeNo} · {formatDateTime(o.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 inline-flex items-center gap-1 ${
                      isActivated
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : isVerifying
                        ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                        : isExpired
                        ? 'bg-zinc-800 text-zinc-400 border border-white/10'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                    }`}
                  >
                    {isActivated ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> 已開通
                      </>
                    ) : isVerifying ? (
                      <>
                        <Clock className="w-3 h-3" /> 付款確認中
                      </>
                    ) : isExpired ? (
                      '已逾期，可重新付款'
                    ) : (
                      '待付款'
                    )}
                  </span>
                </div>

                {/* ATM / CVS Virtual Account Info when available and not yet activated */}
                {!isActivated && !isExpired && (o.vAccount || o.paymentNo) && (
                  <div className="rounded-lg bg-[#1F182B] border border-[#D4AF37]/30 p-2.5 space-y-1 text-[11px]">
                    <p className="text-[#FFE184] font-bold">🏦 綠界轉帳／繳費資訊（離開網站仍可回來查看）</p>
                    {o.bankCode && <p className="text-zinc-200">銀行代碼：<strong className="font-mono">{o.bankCode}</strong></p>}
                    {o.vAccount && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-200">
                          虛擬帳號：<strong className="font-mono text-white">{o.vAccount}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopy(o.merchantTradeNo, o.vAccount)}
                          className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-[#F3D57C] flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedKey === o.merchantTradeNo ? '已複製' : '複製'}
                        </button>
                      </div>
                    )}
                    {o.paymentNo && (
                      <p className="text-zinc-200">繳費代碼：<strong className="font-mono text-white">{o.paymentNo}</strong></p>
                    )}
                    <p className="text-zinc-200">應繳金額：<strong>NT${o.amount}</strong></p>
                    {o.expireDate && <p className="text-amber-200">繳費期限：{o.expireDate}</p>}
                    <p className="text-[10px] text-zinc-400 pt-0.5">
                      請在期限內轉帳，轉帳完成後不用另外聯絡我們，確認入帳後會自動開通。
                    </p>
                  </div>
                )}

                {/* Unified 5-digit transfer suffix input for ALL 5 products (pending_payment / verifying) */}
                {(isPending || isVerifying) && (
                  <div className="rounded-lg bg-white/[0.04] border border-white/10 p-2.5 space-y-1.5">
                    <p className="text-[11px] font-bold text-zinc-200">
                      {o.last5
                        ? `已填寫轉帳帳號後五碼：${o.last5}（可修改）`
                        : '填寫轉帳帳號後五碼（選填，方便對帳）'}
                    </p>
                    <p className="text-[10px] text-zinc-400 leading-relaxed">
                      填後五碼方便我們對帳，沒填也沒關係，入帳確認後一樣會開通。
                      {isVerifying && ' 入帳確認後會自動開通，不用另外聯絡我們。'}
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        value={last5Inputs[o.merchantTradeNo] ?? ''}
                        onChange={(e) =>
                          setLast5Inputs((prev) => ({
                            ...prev,
                            [o.merchantTradeNo]: e.target.value.replace(/\D/g, '').slice(0, 5),
                          }))
                        }
                        placeholder="請輸入 5 位數字（如 12345）"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                      />
                      <button
                        type="button"
                        disabled={submittingNo === o.merchantTradeNo}
                        onClick={() => void handleSaveLast5(o.merchantTradeNo)}
                        className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#170C10] text-[11px] font-black shrink-0 disabled:opacity-50"
                      >
                        {submittingNo === o.merchantTradeNo
                          ? '儲存中…'
                          : o.last5
                          ? '更新後五碼'
                          : '送出後五碼'}
                      </button>
                    </div>
                    {msg && (
                      <p className={`text-[10px] font-bold ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {msg.text}
                      </p>
                    )}
                    {isVerifying && (
                      <p className="text-[10px] text-zinc-400">
                        若轉帳後超過 24 小時仍未開通，歡迎來信{' '}
                        <a href="mailto:yurain9283@gmail.com" className="text-[#F3D57C] underline">
                          yurain9283@gmail.com
                        </a>{' '}
                        並提供訂單編號。
                      </p>
                    )}
                  </div>
                )}

                {isExpired && (
                  <p className="text-[10px] text-zinc-400">
                    您的命盤與資料仍完整保留在帳號中，不會消失，可隨時回到對應產品重新付款。
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
