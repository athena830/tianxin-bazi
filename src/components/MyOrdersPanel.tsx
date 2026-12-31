import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Copy, CreditCard, HelpCircle, RefreshCw } from 'lucide-react';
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

/** Distinguish manual bank transfer (requires 5-digit suffix) vs ECPay ATM/CVS/Credit (auto-activated, no suffix needed) */
export function isBankTransferOrder(o: UserOrderItem): boolean {
  return o.paymentType === 'BANK_TRANSFER' || o.paymentType === 'MANUAL_BANK_TRANSFER';
}

export function isEcpayAutoTransferOrder(o: UserOrderItem): boolean {
  if (isBankTransferOrder(o)) return false;
  return Boolean(o.vAccount || o.paymentNo || /ATM|CVS|BARCODE/i.test(o.paymentType));
}

export function isOrderAwaitingLast5(o: UserOrderItem): boolean {
  return (
    isBankTransferOrder(o) &&
    !o.fulfilled &&
    o.displayState !== 'expired' &&
    !o.last5
  );
}

interface MyOrdersPanelProps {
  focusOrderNo?: string;
  autoExpandSignal?: number;
  onPendingBankOrdersChange?: (pendingOrders: UserOrderItem[]) => void;
  onOrderActivated?: () => void;
  onOpenFaq?: (hash?: string) => void;
}

export const MyOrdersPanel: React.FC<MyOrdersPanelProps> = ({
  focusOrderNo = '',
  autoExpandSignal = 0,
  onPendingBankOrdersChange,
  onOrderActivated,
  onOpenFaq,
}) => {
  const [orders, setOrders] = useState<UserOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [highlightedNo, setHighlightedNo] = useState('');
  const [notFoundOrderNo, setNotFoundOrderNo] = useState('');
  const [last5Inputs, setLast5Inputs] = useState<Record<string, string>>({});
  const [submittingNo, setSubmittingNo] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const sectionRef = useRef<HTMLDivElement | null>(null);

  const load = async () => {
    setLoading(true);
    const list = await fetchMyOrders();
    setOrders(list);
    const init: Record<string, string> = {};
    for (const o of list) {
      if (o.last5) init[o.merchantTradeNo] = o.last5;
    }
    setLast5Inputs((prev) => ({ ...init, ...prev }));
    onPendingBankOrdersChange?.(list.filter(isOrderAwaitingLast5));
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sort orders: awaiting last-5 bank transfers FIRST, then verifying/pending, then activated, then expired
  const sortedOrders = useMemo(() => {
    const rank = (o: UserOrderItem): number => {
      if (isOrderAwaitingLast5(o)) return 0;
      if (o.displayState === 'verifying') return 1;
      if (o.displayState === 'pending_payment') return 2;
      if (o.displayState === 'activated') return 3;
      return 4;
    };
    return [...orders].sort((a, b) => rank(a) - rank(b));
  }, [orders]);

  // Deep-link or reminder-bar jump: auto-expand, scroll to target card, highlight & focus 5-digit input
  useEffect(() => {
    if (loading) return;
    if (!focusOrderNo && autoExpandSignal === 0) return;

    setExpanded(true);
    setNotFoundOrderNo('');

    if (focusOrderNo) {
      const exists = orders.some((o) => o.merchantTradeNo === focusOrderNo);
      if (!exists) {
        setNotFoundOrderNo(focusOrderNo);
        setTimeout(() => {
          sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
        return;
      }
      setHighlightedNo(focusOrderNo);
      setTimeout(() => {
        const card = document.getElementById(`payment-${focusOrderNo}`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const inp = inputRefs.current[focusOrderNo];
        if (inp) inp.focus();
      }, 150);
    } else if (autoExpandSignal > 0) {
      const firstPending = sortedOrders.find(isOrderAwaitingLast5);
      if (firstPending) {
        setHighlightedNo(firstPending.merchantTradeNo);
        setTimeout(() => {
          const card = document.getElementById(`payment-${firstPending.merchantTradeNo}`);
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const inp = inputRefs.current[firstPending.merchantTradeNo];
          if (inp) inp.focus();
        }, 150);
      } else {
        setTimeout(() => {
          sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      }
    }
  }, [loading, focusOrderNo, autoExpandSignal, orders, sortedOrders]);

  if (loading && !focusOrderNo) return null;
  if (!loading && orders.length === 0 && !notFoundOrderNo) return null;

  const awaitingLast5Count = orders.filter(isOrderAwaitingLast5).length;
  const activeVerifyingOrAtmCount = orders.filter(
    (o) =>
      !o.fulfilled &&
      o.displayState !== 'expired' &&
      (o.displayState === 'verifying' || isEcpayAutoTransferOrder(o))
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
        text: '✓ 已收到後五碼，站長對帳後開通，開通會通知你。',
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
    <div
      id="payments-section"
      ref={sectionRef}
      className="rounded-2xl bg-[#16121F] border border-[#D4AF37]/35 p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1.5 text-left flex-wrap"
        >
          <CreditCard className="w-4 h-4 text-[#F3D57C] shrink-0" />
          <span className="text-xs font-black text-[#F3D57C]">
            我的付款與轉帳紀錄（{orders.length}）
          </span>
          {awaitingLast5Count > 0 ? (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/30 text-[#FFE184] border border-[#F3D57C]/50 font-black">
              {awaitingLast5Count} 筆待回填後五碼
            </span>
          ) : activeVerifyingOrAtmCount > 0 ? (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40 font-bold">
              {activeVerifyingOrAtmCount} 筆待對帳／待繳費
            </span>
          ) : null}
        </button>
        <div className="flex items-center gap-2 shrink-0">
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

      {/* Deep-link order not found / not owned notice (zero leak of other users' orders) */}
      {notFoundOrderNo && (
        <div className="rounded-xl bg-rose-950/35 border border-rose-400/40 p-3 text-xs text-rose-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            找不到這筆訂單（請確認是否已登入正確的 LINE 帳號）。
          </span>
          <button
            type="button"
            onClick={() => setNotFoundOrderNo('')}
            className="text-[10px] px-2 py-1 rounded bg-white/10 text-white shrink-0"
          >
            關閉
          </button>
        </div>
      )}

      {expanded && (
        <div className="space-y-2.5 pt-1">
          {sortedOrders.slice(0, 15).map((o) => {
            const isBank = isBankTransferOrder(o);
            const isEcpayAuto = isEcpayAutoTransferOrder(o);
            const isAwaitingLast5 = isOrderAwaitingLast5(o);
            const isActivated = o.displayState === 'activated';
            const isExpired = o.displayState === 'expired';
            const isHighlighted = highlightedNo === o.merchantTradeNo;
            const msg = feedback[o.merchantTradeNo];

            // Clear text status label (never rely on color alone)
            const statusMeta = isActivated
              ? {
                  label: '已確認・已開通',
                  cls: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
                }
              : isExpired
              ? {
                  label: '已取消／已逾期',
                  cls: 'bg-zinc-800 text-zinc-400 border border-white/10',
                }
              : isAwaitingLast5
              ? {
                  label: '待回填後五碼',
                  cls: 'bg-[#C81E3A]/35 text-[#FFE184] border border-[#F3D57C]/60',
                }
              : isBank && o.last5
              ? {
                  label: '已回填・待站長確認',
                  cls: 'bg-sky-500/20 text-sky-200 border border-sky-400/40',
                }
              : o.displayState === 'verifying'
              ? {
                  label: '付款確認中',
                  cls: 'bg-sky-500/20 text-sky-200 border border-sky-400/40',
                }
              : {
                  label: '待付款',
                  cls: 'bg-amber-500/20 text-amber-200 border border-amber-400/40',
                };

            return (
              <div
                key={o.merchantTradeNo}
                id={`payment-${o.merchantTradeNo}`}
                className={`rounded-xl bg-black/40 border p-3 space-y-2 text-xs transition ${
                  isHighlighted
                    ? 'border-[#FFE184] ring-2 ring-[#FFE184]/45'
                    : isAwaitingLast5
                    ? 'border-[#F3D57C]/60 bg-[#22121A]/80'
                    : 'border-white/10'
                }`}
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
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 inline-flex items-center gap-1 ${statusMeta.cls}`}
                  >
                    {isActivated ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : !isExpired ? (
                      <Clock className="w-3 h-3" />
                    ) : null}
                    {statusMeta.label}
                  </span>
                </div>

                {/* Case 1: ECPay ATM Virtual Account / CVS (AUTO-ACTIVATED — NO last-5 input!) */}
                {!isActivated && !isExpired && isEcpayAuto && (
                  <div className="rounded-lg bg-[#1F182B] border border-[#D4AF37]/30 p-2.5 space-y-1 text-[11px]">
                    <p className="text-[#FFE184] font-bold">🏦 綠界 ATM 虛擬帳號／超商代碼（免回填後五碼）</p>
                    {o.bankCode && (
                      <p className="text-zinc-200">
                        銀行代碼：<strong className="font-mono">{o.bankCode}</strong>
                      </p>
                    )}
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
                      <p className="text-zinc-200">
                        繳費代碼：<strong className="font-mono text-white">{o.paymentNo}</strong>
                      </p>
                    )}
                    <p className="text-zinc-200">
                      應繳金額：<strong>NT${o.amount}</strong>
                    </p>
                    {o.expireDate && <p className="text-amber-200">繳費期限：{o.expireDate}</p>}
                    <p className="text-[10px] text-emerald-300/90 pt-0.5 font-medium">
                      ✓ 綠界專屬虛擬帳號入帳後會自動開通，不用回填後五碼、也不用另外聯絡站長。
                    </p>
                  </div>
                )}

                {/* Case 2: Bank Transfer to Studio Account (REQUIRES 5-digit suffix!) */}
                {!isActivated && !isExpired && isBank && (
                  <div className="rounded-lg bg-white/[0.04] border border-[#F3D57C]/35 p-2.5 space-y-1.5">
                    <label
                      htmlFor={`last5-input-${o.merchantTradeNo}`}
                      className="block text-[11px] font-bold text-[#FFE184]"
                    >
                      {o.last5
                        ? `已回填轉帳帳號後五碼：${o.last5}（站長確認前可修改）`
                        : '轉帳帳號後五碼（必填，幫助對帳）'}
                    </label>
                    <p className="text-[10px] text-zinc-300 leading-relaxed">
                      完成銀行轉帳後請輸入轉出帳號後五碼，站長對帳確認後立即開通並通知你，不用再另外私訊。
                    </p>
                    <div className="flex gap-2">
                      <input
                        id={`last5-input-${o.merchantTradeNo}`}
                        ref={(el) => {
                          inputRefs.current[o.merchantTradeNo] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        required
                        value={last5Inputs[o.merchantTradeNo] ?? ''}
                        onChange={(e) =>
                          setLast5Inputs((prev) => ({
                            ...prev,
                            [o.merchantTradeNo]: e.target.value.replace(/\D/g, '').slice(0, 5),
                          }))
                        }
                        placeholder="請輸入 5 位數字（如 12345）"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/20 focus:border-[#FFE184] focus:outline-none text-xs text-white font-mono"
                      />
                      <button
                        type="button"
                        disabled={submittingNo === o.merchantTradeNo}
                        onClick={() => void handleSaveLast5(o.merchantTradeNo)}
                        className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#170C10] text-[11px] font-black shrink-0 disabled:opacity-50"
                      >
                        {submittingNo === o.merchantTradeNo
                          ? '送出中…'
                          : o.last5
                          ? '修改後五碼'
                          : '送出後五碼'}
                      </button>
                    </div>
                    {msg && (
                      <p className={`text-[10px] font-bold ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {msg.text}
                      </p>
                    )}
                    {o.last5 && (
                      <p className="text-[10px] text-zinc-400">
                        若超過一個工作天仍未開通，請附訂單編號來信{' '}
                        <a href="mailto:yurain9283@gmail.com" className="text-[#F3D57C] underline">
                          yurain9283@gmail.com
                        </a>
                        。
                      </p>
                    )}
                  </div>
                )}

                {/* Locked notice after activation for bank transfer orders */}
                {isActivated && isBank && o.last5 && (
                  <p className="text-[10px] text-emerald-300/90">
                    ✓ 已核對後五碼 {o.last5} 並完成開通（欄位已鎖定）
                  </p>
                )}

                {/* Case 3: Unfinished ECPay Checkout (Credit / LINE Pay / ATM before virtual account issued — NO last-5 input) */}
                {!isActivated && !isExpired && !isBank && !isEcpayAuto && (
                  <p className="text-[10px] text-zinc-400 leading-relaxed">
                    此為綠界結帳訂單（信用卡／LINE Pay／ATM 虛擬帳號／超商代碼），完成付款或虛擬帳號入帳後會自動開通，無需回填後五碼；若當時未完成結帳可直接忽略或重新下單。
                  </p>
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

      {/* Quick FAQ link for transfer last-5 guidance */}
      <div className="pt-1 border-t border-white/8 flex items-center justify-end">
        <a
          href="/faq#transfer-fill"
          onClick={(e) => {
            if (onOpenFaq) {
              e.preventDefault();
              onOpenFaq('transfer-fill');
            }
          }}
          className="text-[11px] text-zinc-400 hover:text-[#FFE184] inline-flex items-center gap-1 transition"
        >
          <HelpCircle className="w-3 h-3" /> 轉帳後怎麼回填？看常見問題 ›
        </a>
      </div>
    </div>
  );
};
