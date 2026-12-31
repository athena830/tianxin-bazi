import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  FileText,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  adminConfirmOrder,
  adminManualQueueAction,
  adminOrderAction,
  fetchAdminOrderLogs,
  type AdminManualQueueItem,
  type AdminOrderItem,
  type OrderAuditLogItem,
} from '../lib/payments';

interface AdminOrdersPanelProps {
  orders: AdminOrderItem[];
  manualQueue: AdminManualQueueItem[];
  calendarStartPolicy: string;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

function getProductLabel(productType: string): string {
  if (productType === 'life_report') return '終身命盤';
  if (productType === 'love_report') return '感情正緣';
  if (productType === 'calendar_annual' || productType === 'calendar_2027') return '行動月曆';
  if (productType === 'quick_chess_2pack' || productType === 'quick_chess_3pack') return '象棋快占券';
  if (productType === 'consult_deposit') return '一對一・預約費';
  if (productType === 'consult_fee') return '一對一・諮詢費';
  return productType;
}

function getStateMeta(state: string, fulfilled: boolean): { label: string; cls: string } {
  if (state === 'paid_manual') {
    return { label: '已人工開通', cls: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' };
  }
  if (state === 'paid_auto' || fulfilled) {
    return { label: '已付款已開通', cls: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' };
  }
  if (state === 'manual_review') {
    return { label: '待人工處理', cls: 'bg-rose-500/20 text-rose-200 border border-rose-400/50' };
  }
  if (state === 'verifying') {
    return { label: '付款確認中', cls: 'bg-sky-500/20 text-sky-200 border border-sky-400/40' };
  }
  if (state === 'awaiting_transfer') {
    return { label: '已取號待繳費', cls: 'bg-amber-500/20 text-amber-200 border border-amber-400/40' };
  }
  if (state === 'expired') {
    return { label: '逾期未繳', cls: 'bg-zinc-800 text-zinc-400 border border-white/10' };
  }
  if (state === 'refunded') {
    return { label: '已標記退款', cls: 'bg-purple-500/20 text-purple-200 border border-purple-400/35' };
  }
  if (state === 'invalid') {
    return { label: '已標記無效', cls: 'bg-zinc-800 text-zinc-400 border border-white/10' };
  }
  return { label: '待付款', cls: 'bg-amber-500/15 text-amber-200 border border-amber-400/35' };
}

function getQueueReasonLabel(reason: string): string {
  const map: Record<string, string> = {
    amount_mismatch: '金額不符（多付／少付）',
    order_not_found: '查無對應訂單',
    late_payment: '訂單逾期後才入帳（遲繳）',
    duplicate_payment: '疑似重複付款（第二筆 TradeNo 或重複下單）',
    consult_slot_passed: '一對一時段已過才入帳',
    unmatched_transfer: '銀行直匯對不到訂單',
  };
  return map[reason] || reason;
}

function formatTime(iso: string): string {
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

export const AdminOrdersPanel: React.FC<AdminOrdersPanelProps> = ({
  orders,
  manualQueue,
  calendarStartPolicy,
  loading,
  onRefresh,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'actionable' | 'queue' | 'paid' | 'all'>('actionable');
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Confirm modal inline state
  const [confirmingNo, setConfirmingNo] = useState<string | null>(null);
  const [confirmNote, setConfirmNote] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Audit logs viewer per order (read-only!)
  const [openLogsNo, setOpenLogsNo] = useState<string | null>(null);
  const [logsMap, setLogsMap] = useState<Record<string, OrderAuditLogItem[]>>({});

  // Register unmatched bank transfer form
  const [showRegisterBox, setShowRegisterBox] = useState(false);
  const [unmatchedAmt, setUnmatchedAmt] = useState('');
  const [unmatchedLast5, setUnmatchedLast5] = useState('');
  const [unmatchedNote, setUnmatchedNote] = useState('');

  const pendingQueueCount = manualQueue.filter((q) => q.status === 'pending').length;
  const actionableCount = orders.filter(
    (o) => !o.fulfilled && o.transferState !== 'refunded' && o.transferState !== 'invalid'
  ).length;

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (subTab === 'actionable') {
        if (o.fulfilled || o.transferState === 'refunded' || o.transferState === 'invalid') return false;
      } else if (subTab === 'paid') {
        if (!o.fulfilled) return false;
      }
      if (productFilter !== 'all') {
        if (productFilter === 'calendar') {
          if (o.productType !== 'calendar_annual' && o.productType !== 'calendar_2027') return false;
        } else if (productFilter === 'quick_chess') {
          if (o.productType !== 'quick_chess_2pack' && o.productType !== 'quick_chess_3pack') return false;
        } else if (productFilter === 'consult') {
          if (o.productType !== 'consult_deposit' && o.productType !== 'consult_fee') return false;
        } else if (o.productType !== productFilter) {
          return false;
        }
      }
      if (dateFrom && o.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && o.createdAt.slice(0, 10) > dateTo) return false;
      if (q) {
        const hay = [
          o.merchantTradeNo,
          o.ecpayTradeNo,
          String(o.amount),
          o.last5,
          o.userName,
          o.chartLabel,
          o.chartId,
          o.vAccount,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, subTab, productFilter, dateFrom, dateTo, search]);

  const handleToggleLogs = async (tradeNo: string) => {
    if (openLogsNo === tradeNo) {
      setOpenLogsNo(null);
      return;
    }
    setOpenLogsNo(tradeNo);
    const list = await fetchAdminOrderLogs(tradeNo);
    setLogsMap((prev) => ({ ...prev, [tradeNo]: list }));
  };

  const handleConfirmActivate = async (tradeNo: string) => {
    setBusyKey(tradeNo);
    const res = await adminConfirmOrder(tradeNo, confirmNote.trim());
    setBusyKey(null);
    if (!res.ok) {
      onToast(res.error || '人工開通失敗');
      return;
    }
    setConfirmingNo(null);
    setConfirmNote('');
    onToast('✓ 已確認款項並完成人工開通（已寫入不可編輯操作紀錄）');
    await onRefresh();
  };

  const handleOrderAction = async (
    tradeNo: string,
    action: 'mark_refunded' | 'mark_invalid' | 'restore_visibility'
  ) => {
    setBusyKey(`${tradeNo}:${action}`);
    const res = await adminOrderAction(tradeNo, action, confirmNote.trim());
    setBusyKey(null);
    if (!res.ok) {
      onToast(res.error || '操作失敗');
      return;
    }
    const labels = {
      mark_refunded: '✓ 已標記退款並寫入紀錄',
      mark_invalid: '✓ 已標記無效並寫入紀錄',
      restore_visibility: '✓ 已恢復該命盤於客人收藏庫的顯示',
    };
    onToast(labels[action]);
    await onRefresh();
  };

  const handleRegisterUnmatched = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(unmatchedAmt);
    if (!amt || amt <= 0) {
      onToast('請輸入正確金額');
      return;
    }
    if (unmatchedLast5.trim() && !/^\d{5}$/.test(unmatchedLast5.trim())) {
      onToast('後五碼格式須為 5 位數字');
      return;
    }
    setBusyKey('register_unmatched');
    const res = await adminManualQueueAction({
      action: 'register_unmatched',
      amount: amt,
      last5: unmatchedLast5.trim(),
      note: unmatchedNote.trim(),
    });
    setBusyKey(null);
    if (!res.ok) {
      onToast(res.error || '登記失敗');
      return;
    }
    setUnmatchedAmt('');
    setUnmatchedLast5('');
    setUnmatchedNote('');
    setShowRegisterBox(false);
    onToast('✓ 已登記進待人工處理佇列');
    await onRefresh();
  };

  const handleResolveQueue = async (
    queueId: string,
    resolution: 'resolved_activated' | 'resolved_refunded' | 'resolved_invalid'
  ) => {
    setBusyKey(`${queueId}:${resolution}`);
    const res = await adminManualQueueAction({
      action: 'resolve',
      queueId,
      resolution,
      note: `站長於後台標記：${resolution}`,
    });
    setBusyKey(null);
    if (!res.ok) {
      onToast(res.error || '結案失敗');
      return;
    }
    onToast('✓ 已結案並保留原始通知紀錄');
    await onRefresh();
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 p-3 text-[11px] text-sky-100 leading-relaxed space-y-1">
        <p className="font-bold text-white flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#F3D57C]" /> 全站五產品統一轉帳對帳與人工開通
        </p>
        <p>
          支援依<strong>訂單編號／綠界 TradeNo／金額／帳號後五碼／產品／日期</strong>快速查找。所有人工開通、退款、無效與命盤救援皆寫入<strong>不可編輯稽核紀錄</strong>。
        </p>
        <p className="text-[10px] text-sky-200/80">
          行動月曆一年期起算設定：{calendarStartPolicy === 'payment_date' ? '以付款／入帳日起算（規格預設）' : '以開通日起算'}
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
        {[
          { id: 'actionable' as const, label: `待處理 (${actionableCount})` },
          {
            id: 'queue' as const,
            label: pendingQueueCount > 0 ? `異常佇列 (${pendingQueueCount})` : `異常佇列 (0)`,
          },
          { id: 'paid' as const, label: `已開通 (${orders.filter((o) => o.fulfilled).length})` },
          { id: 'all' as const, label: `全部 (${orders.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`py-1.5 rounded-lg text-[10px] font-bold transition ${
              subTab === t.id
                ? 'bg-white/15 text-white'
                : t.id === 'queue' && pendingQueueCount > 0
                ? 'text-rose-300 hover:text-white'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'queue' ? (
        /* MANUAL REVIEW QUEUE */
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#FFE184] flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> 待人工處理佇列（金額不符／查無單／逾期入帳／直匯）
            </span>
            <button
              type="button"
              onClick={() => setShowRegisterBox((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#FFE184] text-[10px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> 登記對不到單的入帳
            </button>
          </div>

          {showRegisterBox && (
            <form
              onSubmit={handleRegisterUnmatched}
              className="rounded-xl bg-[#1C1628] border border-[#D4AF37]/40 p-3 space-y-2 text-xs"
            >
              <p className="font-bold text-[#FFE184]">手動登記銀行直匯（對不到訂單的款項）</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={unmatchedAmt}
                  onChange={(e) => setUnmatchedAmt(e.target.value)}
                  placeholder="入帳金額 NT$"
                  className="px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white text-xs"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  value={unmatchedLast5}
                  onChange={(e) => setUnmatchedLast5(e.target.value.replace(/\D/g, '').slice(0, 5))}
                  placeholder="帳號後五碼（5 位數）"
                  className="px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white text-xs font-mono"
                />
              </div>
              <input
                type="text"
                value={unmatchedNote}
                onChange={(e) => setUnmatchedNote(e.target.value)}
                placeholder="備註（例如入帳時間、銀行來源）"
                className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white text-xs"
              />
              <button
                type="submit"
                disabled={busyKey === 'register_unmatched'}
                className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#170C10] text-xs font-black"
              >
                加入待人工佇列
              </button>
            </form>
          )}

          {manualQueue.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-8 text-center">
              <p className="text-xs text-zinc-300">目前沒有任何異常或待人工處理的款項紀錄 🎉</p>
            </div>
          ) : (
            manualQueue.map((q) => (
              <div
                key={q.id}
                className={`rounded-xl p-3 border space-y-1.5 text-xs ${
                  q.status === 'pending'
                    ? 'bg-rose-950/25 border-rose-400/40'
                    : 'bg-[#191622] border-white/10 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-black text-rose-200">{getQueueReasonLabel(q.reason)}</p>
                    <p className="text-[10px] text-zinc-300 font-mono">
                      訂單：{q.merchantTradeNo || '（無對應訂單）'} · 綠界單號：{q.ecpayTradeNo || '—'}
                    </p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-200 font-bold shrink-0">
                    {q.status === 'pending' ? '待處理' : q.status}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-200">
                  應收：{q.expectedAmount !== null ? `NT$${q.expectedAmount}` : '—'} ｜ 實收：
                  {q.receivedAmount !== null ? `NT$${q.receivedAmount}` : '—'}
                  {q.last5 ? ` ｜ 後五碼：${q.last5}` : ''} · {formatTime(q.createdAt)}
                </p>
                <details className="text-[10px] text-zinc-400">
                  <summary className="cursor-pointer text-[#F3D57C]">查看原始通知內容</summary>
                  <pre className="mt-1 p-2 rounded bg-black/50 overflow-x-auto text-[10px] text-zinc-300">
                    {q.rawPayloadJson}
                  </pre>
                </details>
                {q.status === 'pending' && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={busyKey === `${q.id}:resolved_refunded`}
                      onClick={() => void handleResolveQueue(q.id, 'resolved_refunded')}
                      className="px-2.5 py-1 rounded-lg bg-purple-600/80 text-white text-[10px] font-bold"
                    >
                      標記已退款結案
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `${q.id}:resolved_invalid`}
                      onClick={() => void handleResolveQueue(q.id, 'resolved_invalid')}
                      className="px-2.5 py-1 rounded-lg bg-white/10 text-zinc-200 text-[10px] font-bold"
                    >
                      標記無效結案
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        /* ORDERS SEARCH & LIST */
        <div className="space-y-2.5">
          {/* Search & Filters */}
          <div className="rounded-xl bg-[#191622] border border-white/12 p-2.5 space-y-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜尋訂單編號、綠界 TradeNo、後五碼、金額、暱稱…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                className="px-2 py-1.5 rounded-lg bg-black/50 border border-white/15 text-[11px] text-white"
              >
                <option value="all">全部產品</option>
                <option value="life_report">終身命盤</option>
                <option value="calendar">行動月曆</option>
                <option value="love_report">感情正緣</option>
                <option value="quick_chess">象棋快占券</option>
                <option value="consult">專人一對一</option>
              </select>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2 py-1.5 rounded-lg bg-black/50 border border-white/15 text-[11px] text-white"
                title="建立日期起"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2 py-1.5 rounded-lg bg-black/50 border border-white/15 text-[11px] text-white"
                title="建立日期迄"
              />
            </div>
          </div>

          {loading && orders.length === 0 ? (
            <p className="text-center text-xs text-zinc-300 py-10">載入訂單列表中…</p>
          ) : filteredOrders.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-8 text-center">
              <p className="text-xs text-zinc-300">找不到符合條件的訂單紀錄</p>
            </div>
          ) : (
            filteredOrders.map((ord) => {
              const st = getStateMeta(ord.transferState, ord.fulfilled);
              const isConfirming = confirmingNo === ord.merchantTradeNo;
              const logs = logsMap[ord.merchantTradeNo] || [];
              return (
                <div
                  key={ord.merchantTradeNo}
                  className="rounded-2xl p-3.5 bg-[#191622] border border-white/12 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-white">{ord.userName}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F3D57C] font-bold">
                          {getProductLabel(ord.productType)}
                        </span>
                        <span className="font-black text-[#FFE184]">NT${ord.amount}</span>
                        {ord.last5 && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200 border border-sky-400/40 font-mono font-bold">
                            後五碼 {ord.last5}
                          </span>
                        )}
                      </div>
                      {ord.chartLabel && (
                        <p className="text-[11px] text-zinc-300 truncate">
                          綁定對象：{ord.chartLabel} {ord.chartId ? `(${ord.chartId.slice(0, 14)})` : ''}
                        </p>
                      )}
                      <p className="text-[10px] text-zinc-400 font-mono">
                        訂單：{ord.merchantTradeNo}
                        {ord.ecpayTradeNo ? ` · 綠界：${ord.ecpayTradeNo}` : ''}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        建立：{formatTime(ord.createdAt)}
                        {ord.paymentType ? ` · 方式：${ord.paymentType}` : ''}
                        {ord.paidAt ? ` · 入帳：${formatTime(ord.paidAt)}` : ''}
                      </p>
                      {(ord.vAccount || ord.paymentNo) && (
                        <p className="text-[10px] text-amber-200/90 font-mono">
                          ATM：{ord.bankCode ? `(${ord.bankCode}) ` : ''}
                          {ord.vAccount || ord.paymentNo}
                          {ord.expireDate ? ` · 期限 ${ord.expireDate}` : ''}
                        </p>
                      )}
                      {ord.fulfilled && (
                        <p className="text-[10px] text-emerald-300 font-bold">
                          ✓ 開通方式：{ord.activationMethod === 'manual' ? '站長人工開通' : '綠界自動開通'}
                          {ord.activatedAt ? ` · ${formatTime(ord.activatedAt)}` : ''}
                        </p>
                      )}
                      {ord.manualReason && !ord.fulfilled && (
                        <p className="text-[10px] text-rose-300 font-bold">
                          ⚠️ 待人工處理原因：{getQueueReasonLabel(ord.manualReason)}
                        </p>
                      )}
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>

                  {/* Chart Rescue Status */}
                  {ord.productType === 'life_report' && (
                    <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
                      <span>
                        {ord.hasReport
                          ? ord.isHiddenChart
                            ? '⚠️ 命盤存在但被客人隱藏'
                            : '✓ 命盤完整存在於客人收藏庫'
                          : ord.hasSavedDraft
                          ? '✦ 命盤草稿已保存（開通後客人登入自動領取）'
                          : 'ℹ️ 無草稿（開通後客人登入可免費補排，無需再付費）'}
                      </span>
                      {ord.isHiddenChart && ord.chartId && (
                        <button
                          type="button"
                          disabled={busyKey === `${ord.merchantTradeNo}:restore_visibility`}
                          onClick={() => void handleOrderAction(ord.merchantTradeNo, 'restore_visibility')}
                          className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/35 font-bold flex items-center gap-1 shrink-0"
                        >
                          <Eye className="w-3 h-3" /> 恢復顯示
                        </button>
                      )}
                    </div>
                  )}

                  {/* Manual Activate + Confirmation Dialog with Note */}
                  {!ord.fulfilled && ord.transferState !== 'refunded' && ord.transferState !== 'invalid' && (
                    isConfirming ? (
                      <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/40 p-3 space-y-2">
                        <p className="text-[11px] font-black text-emerald-200">
                          請二次確認入帳資訊（開通後不可重複開通）：
                        </p>
                        <div className="text-[11px] text-zinc-200 space-y-0.5 bg-black/35 rounded-lg p-2">
                          <p>客人：{ord.userName}</p>
                          <p>產品：{getProductLabel(ord.productType)}（NT${ord.amount}）</p>
                          <p>綁定對象：{ord.chartLabel || ord.chartId || '帳號權益'}</p>
                          <p>帳號後五碼：{ord.last5 || '（客人未填）'}</p>
                        </div>
                        <input
                          type="text"
                          value={confirmNote}
                          onChange={(e) => setConfirmNote(e.target.value)}
                          placeholder="備註（例如：綠界後台 12/31 入帳 NT$199，後五碼 12345）"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmingNo(null);
                              setConfirmNote('');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-white/10 text-zinc-200 text-[11px] font-bold"
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === ord.merchantTradeNo}
                            onClick={() => void handleConfirmActivate(ord.merchantTradeNo)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {busyKey === ord.merchantTradeNo ? '開通中…' : '確定收款並開通'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmingNo(ord.merchantTradeNo);
                            setConfirmNote('');
                          }}
                          className="flex-1 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> 確認款項並開通
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${ord.merchantTradeNo}:mark_refunded`}
                          onClick={() => void handleOrderAction(ord.merchantTradeNo, 'mark_refunded')}
                          className="px-2.5 py-2 rounded-xl bg-white/8 hover:bg-purple-500/25 text-zinc-300 text-[11px] font-bold"
                        >
                          標記退款
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${ord.merchantTradeNo}:mark_invalid`}
                          onClick={() => void handleOrderAction(ord.merchantTradeNo, 'mark_invalid')}
                          className="px-2.5 py-2 rounded-xl bg-white/8 hover:bg-rose-500/25 text-zinc-300 text-[11px] font-bold"
                        >
                          標記無效
                        </button>
                      </div>
                    )
                  )}

                  {/* Read-only Immutable Audit Log Toggle */}
                  <div className="pt-0.5 border-t border-white/8 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => void handleToggleLogs(ord.merchantTradeNo)}
                      className="text-[10px] text-zinc-400 hover:text-[#F3D57C] flex items-center gap-1"
                    >
                      <FileText className="w-3 h-3" />
                      {openLogsNo === ord.merchantTradeNo ? '收合操作紀錄' : '查看操作紀錄（不可編輯）'}
                    </button>
                  </div>

                  {openLogsNo === ord.merchantTradeNo && (
                    <div className="rounded-lg bg-black/45 border border-white/10 p-2 space-y-1 text-[10px]">
                      {logs.length === 0 ? (
                        <p className="text-zinc-500">尚無人工操作紀錄</p>
                      ) : (
                        logs.map((l) => (
                          <div key={l.id} className="border-b border-white/5 pb-1 last:border-0 last:pb-0">
                            <p className="text-zinc-200 font-bold">
                              {l.action}（{l.prevStatus} → {l.nextStatus}）· {formatTime(l.createdAt)}
                            </p>
                            <p className="text-zinc-400">
                              操作者：{l.operatorUserId.slice(0, 12)}… · 備註：{l.note || '—'}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
