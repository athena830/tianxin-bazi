import React, { useEffect, useState } from 'react';
import { Calendar, Check, Copy, CreditCard, Heart, MessageCircle, Plus, RefreshCw, Shield, Star, Tag, Ticket, X } from 'lucide-react';
import { AdminConsultPanel } from './AdminConsultPanel';
import {
  createAdminCalendarCode,
  fetchAdminCalendarCodes,
  type AdminCalendarCode,
} from '../lib/calendarApi';
import {
  createAdminLoveCode,
  fetchAdminLoveCodes,
  type AdminLoveCode,
} from '../lib/loveApi';
import {
  adminConfirmOrder,
  fetchAdminOrders,
  type AdminOrderItem,
} from '../lib/payments';
import { getLifeReportPriceInfo } from '../lib/pricing';
import {
  adminAdjustSelfTickets,
  fetchAdminCoupons,
  fetchAdminReviews,
  moderateReview,
  saveAdminCoupon,
  toggleAdminCoupon,
  type AdminCoupon,
  type AdminReview,
} from '../lib/reviews';

interface AdminReviewModalProps {
  open: boolean;
  ticketBalance?: number;
  onTicketBalanceChange?: (next: number) => void;
  onClose: () => void;
  onApprovedChanged?: () => void;
}

type MainSection = 'orders' | 'consult' | 'reviews' | 'coupons' | 'calendar' | 'love';
type AdminTab = 'pending' | 'approved' | 'rejected';
type OrderFilterTab = 'pending' | 'paid' | 'all';

function getProductLabel(productType: string): string {
  if (productType === 'life_report') return '終身命盤';
  if (productType === 'love_report') return '感情正緣';
  if (productType === 'calendar_annual' || productType === 'calendar_2027') return '行動月曆（一年）';
  if (productType === 'quick_chess_2pack') return '象棋單卦券（2 張組）';
  if (productType === 'quick_chess_3pack') return '象棋單卦券';
  if (productType === 'consult_deposit') return '一對一諮詢・預約費';
  if (productType === 'consult_fee') return '一對一諮詢・諮詢費';
  return productType;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(
    d.getDate()
  ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

export const AdminReviewModal: React.FC<AdminReviewModalProps> = ({
  open,
  ticketBalance = 0,
  onTicketBalanceChange,
  onClose,
  onApprovedChanged,
}) => {
  const [section, setSection] = useState<MainSection>('orders');
  const [orders, setOrders] = useState<AdminOrderItem[]>([]);
  const [orderTab, setOrderTab] = useState<OrderFilterTab>('pending');
  const [confirmingOrderNo, setConfirmingOrderNo] = useState<string | null>(null);
  const [items, setItems] = useState<AdminReview[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [calendarCodes, setCalendarCodes] = useState<AdminCalendarCode[]>([]);
  const [newCalLabel, setNewCalLabel] = useState('');
  const [creatingCalCode, setCreatingCalCode] = useState(false);
  const [loveCodes, setLoveCodes] = useState<AdminLoveCode[]>([]);
  const [newLoveLabel, setNewLoveLabel] = useState('');
  const [creatingLoveCode, setCreatingLoveCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<AdminTab>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ticketBusy, setTicketBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // New coupon form
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newPrice, setNewPrice] = useState('99');
  const [newMaxUses, setNewMaxUses] = useState('0');
  const [oncePerLineUser, setOncePerLineUser] = useState(true);
  const [savingCoupon, setSavingCoupon] = useState(false);

  const showMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const loadAll = async () => {
    setLoading(true);
    const [orderList, revList, couponList, calList, loveList] = await Promise.all([
      fetchAdminOrders(),
      fetchAdminReviews(),
      fetchAdminCoupons(),
      fetchAdminCalendarCodes(),
      fetchAdminLoveCodes(),
    ]);
    setOrders(orderList);
    setItems(revList);
    setCoupons(couponList);
    setCalendarCodes(calList);
    setLoveCodes(loveList);
    setLoading(false);
  };

  const handleConfirmOrder = async (tradeNo: string) => {
    setBusyId(tradeNo);
    const res = await adminConfirmOrder(tradeNo);
    setBusyId(null);
    setConfirmingOrderNo(null);
    if (!res.ok) {
      showMsg(res.error || '手動開通失敗');
      return;
    }
    showMsg(
      res.productType === 'life_report'
        ? '✓ 已確認收款並開通！客人重新開啟網站登入 LINE 就會自動領取終身命盤'
        : '✓ 已確認收款並開通完成！'
    );
    await loadAll();
  };

  const handleGenerateLoveCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingLoveCode(true);
    const res = await createAdminLoveCode({
      label: newLoveLabel.trim() || '感情正緣一次性解鎖碼',
    });
    setCreatingLoveCode(false);
    if (!res.ok || !res.code) {
      showMsg(res.error || '產生解鎖碼失敗');
      return;
    }
    setNewLoveLabel('');
    try {
      await navigator.clipboard.writeText(res.code);
      showMsg(`✓ 已產生並複製感情正緣解鎖碼：${res.code}`);
    } catch {
      showMsg(`✓ 已產生感情正緣解鎖碼：${res.code}`);
    }
    await loadAll();
  };

  const handleGenerateCalendarCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCalCode(true);
    const res = await createAdminCalendarCode({
      label: newCalLabel.trim() || '一年期手動收款解鎖碼',
    });
    setCreatingCalCode(false);
    if (!res.ok || !res.code) {
      showMsg(res.error || '產生解鎖碼失敗');
      return;
    }
    setNewCalLabel('');
    try {
      await navigator.clipboard.writeText(res.code);
      showMsg(`✓ 已產生並複製行動月曆解鎖碼：${res.code}`);
    } catch {
      showMsg(`✓ 已產生行動月曆解鎖碼：${res.code}`);
    }
    await loadAll();
  };

  useEffect(() => {
    if (open) void loadAll();
  }, [open]);

  if (!open) return null;

  const handleSelfTicket = async (mode: 'add3' | 'reset0') => {
    setTicketBusy(true);
    const res = await adminAdjustSelfTickets(mode);
    setTicketBusy(false);
    if (!res.ok) {
      showMsg(res.error || '調整失敗');
      return;
    }
    if (typeof res.tickets === 'number') {
      onTicketBalanceChange?.(res.tickets);
    }
    showMsg(
      mode === 'add3'
        ? '✓ 已補發 3 張測試單卦券給自己！'
        : '✓ 已將自己的單卦券歸零（可測試缺券畫面）'
    );
  };

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    setBusyId(id);
    const res = await moderateReview(id, action);
    setBusyId(null);
    if (!res.ok) {
      showMsg(res.error || '操作失敗');
      return;
    }
    showMsg(
      action === 'approve'
        ? res.ticketsAwarded
          ? `✓ 已審核上架，並自動發放 ${res.ticketsAwarded} 張單卦券！`
          : '✓ 已審核上架（單卦回饋或先前已發券，不另發券）'
        : '已設為未通過／下架'
    );
    await loadAll();
    onApprovedChanged?.();
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCode.trim().toUpperCase();
    if (cleaned.length < 3) {
      showMsg('優惠碼至少需 3 碼英數字');
      return;
    }
    setSavingCoupon(true);
    const res = await saveAdminCoupon({
      code: cleaned,
      label: newLabel.trim() || `特惠價 NT$ ${Number(newPrice) || 0}`,
      finalPrice: Number(newPrice) || 0,
      maxUses: Number(newMaxUses) || 0,
      maxUsesPerUser: oncePerLineUser ? 1 : 0,
    });
    setSavingCoupon(false);
    if (!res.ok) {
      showMsg(res.error || '建立失敗');
      return;
    }
    setNewCode('');
    setNewLabel('');
    showMsg(`✓ 優惠碼 ${cleaned} 已儲存並啟用！`);
    await loadAll();
  };

  const handleToggleCoupon = async (code: string) => {
    await toggleAdminCoupon(code);
    await loadAll();
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showMsg(`✓ 已複製優惠碼：${code}`);
    } catch {
      showMsg(`優惠碼：${code}`);
    }
  };

  const pendingCount = items.filter((i) => i.status === 'pending').length;
  const approvedCount = items.filter((i) => i.status === 'approved').length;
  const rejectedCount = items.filter((i) => i.status === 'rejected').length;
  const visible = items.filter((i) => i.status === tab);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-[430px] max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#121017] border border-[#D4AF37]/45 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#19131C] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#F3D57C]" />
            <div>
              <h3 className="font-serif-tc text-base font-black text-white">仙姑專屬管理後台</h3>
              <p className="text-[11px] text-[#E8C96D]">評價審核・單卦測試券・終身命盤優惠碼</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadAll}
              className="p-1.5 rounded-full text-zinc-200 hover:text-white bg-white/10"
              title="重新整理"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-zinc-200 hover:text-white bg-white/10"
            >
              <X className="w-4 h-4" /> 關閉
            </button>
          </div>
        </div>

        {/* Admin Self-Test Ticket Tool (+3) */}
        <div className="px-4 pt-3 shrink-0 space-y-2.5">
          <div className="rounded-xl bg-[#1D1524] border border-[#D4AF37]/35 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#F3D57C] flex items-center gap-1">
              <Ticket className="w-3.5 h-3.5" /> 測試單卦券（餘額：{ticketBalance} 張）
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={ticketBusy}
                onClick={() => handleSelfTicket('add3')}
                className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] text-[11px] font-bold hover:bg-[#D4AF37]/30 disabled:opacity-50"
              >
                ＋3 張測試券
              </button>
              <button
                type="button"
                disabled={ticketBusy}
                onClick={() => handleSelfTicket('reset0')}
                className="px-2.5 py-1 rounded-lg bg-white/10 text-zinc-200 text-[11px] font-medium hover:bg-white/20 disabled:opacity-50"
              >
                歸零測缺券
              </button>
            </div>
          </div>

          {/* Main Section Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/10">
            <button
              type="button"
              onClick={() => setSection('orders')}
              className={`py-2 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-0.5 ${
                section === 'orders' ? 'bg-sky-600 text-white' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <CreditCard className="w-3 h-3 shrink-0" /> 訂單 ({orders.filter((o) => o.status !== 'paid').length})
            </button>
            <button
              type="button"
              onClick={() => setSection('consult')}
              className={`py-2 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-0.5 ${
                section === 'consult' ? 'bg-purple-600 text-white' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <MessageCircle className="w-3 h-3 shrink-0" /> 一對一諮詢
            </button>
            <button
              type="button"
              onClick={() => setSection('reviews')}
              className={`py-2 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-0.5 ${
                section === 'reviews' ? 'bg-[#C81E3A] text-white' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Star className="w-3 h-3 shrink-0" /> 評價 ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setSection('coupons')}
              className={`py-2 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-0.5 ${
                section === 'coupons' ? 'bg-[#D4AF37] text-[#170C10]' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Tag className="w-3 h-3 shrink-0" /> 優惠碼
            </button>
            <button
              type="button"
              onClick={() => setSection('calendar')}
              className={`py-2 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-0.5 ${
                section === 'calendar' ? 'bg-emerald-600 text-white' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Calendar className="w-3 h-3 shrink-0" /> 月曆 ({calendarCodes.filter((c) => !c.used).length})
            </button>
            <button
              type="button"
              onClick={() => setSection('love')}
              className={`py-2 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-0.5 ${
                section === 'love' ? 'bg-[#C81E3A] text-white' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Heart className="w-3 h-3 shrink-0" /> 感情 ({loveCodes.filter((c) => !c.used).length})
            </button>
          </div>
        </div>

        {toast && (
          <div className="mx-4 mt-2 px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-xs text-emerald-200 text-center font-medium shrink-0">
            {toast}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {section === 'consult' ? (
            <AdminConsultPanel onToast={showMsg} />
          ) : section === 'orders' ? (
            <>
              <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 p-3 text-[11px] text-sky-100 leading-relaxed">
                若客人使用綠界 ATM 轉帳或超商代碼，您已於綠界後台／帳戶確認收到款項但尚未自動開通，可在此點擊「<strong>確認收款並開通</strong>」立即幫客人開通權益。
              </div>

              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/10">
                {[
                  { id: 'pending' as OrderFilterTab, label: `待確認 (${orders.filter((o) => o.status !== 'paid').length})` },
                  { id: 'paid' as OrderFilterTab, label: `已付款 (${orders.filter((o) => o.status === 'paid').length})` },
                  { id: 'all' as OrderFilterTab, label: `全部 (${orders.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOrderTab(t.id)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition ${
                      orderTab === t.id ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {(() => {
                const filteredOrders = orders.filter((o) =>
                  orderTab === 'pending'
                    ? o.status !== 'paid'
                    : orderTab === 'paid'
                    ? o.status === 'paid'
                    : true
                );
                if (loading && orders.length === 0) {
                  return <p className="text-center text-xs text-zinc-300 py-10">載入訂單列表中…</p>;
                }
                if (filteredOrders.length === 0) {
                  return (
                    <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-8 text-center">
                      <p className="text-xs text-zinc-300">目前沒有此分類的訂單紀錄</p>
                    </div>
                  );
                }
                return filteredOrders.map((ord) => {
                  const isPaid = ord.status === 'paid';
                  const isConfirming = confirmingOrderNo === ord.merchantTradeNo;
                  return (
                    <div
                      key={ord.merchantTradeNo}
                      className="rounded-2xl p-3.5 bg-[#191622] border border-white/12 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-white">
                              {ord.userName}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F3D57C] font-bold">
                              {getProductLabel(ord.productType)}
                            </span>
                            <span className="text-xs font-black text-[#FFE184]">
                              NT${ord.amount}
                            </span>
                          </div>
                          {ord.chartLabel && (
                            <p className="text-[11px] text-zinc-300 truncate">
                              命盤：{ord.chartLabel}
                            </p>
                          )}
                          <p className="text-[10px] text-zinc-400 font-mono">
                            單號：{ord.merchantTradeNo} · {formatShortDate(ord.createdAt)}
                          </p>
                          {ord.paymentType && (
                            <p className="text-[10px] text-zinc-400">
                              付款方式：{ord.paymentType}
                              {ord.paidAt ? ` · 入帳：${formatShortDate(ord.paidAt)}` : ''}
                            </p>
                          )}
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                            isPaid
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : ord.status === 'failed'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                          }`}
                        >
                          {isPaid
                            ? ord.productType === 'life_report' && !ord.hasReport && !ord.draftClaimed
                              ? '已付款・待客人登入領取'
                              : '已付款・已開通'
                            : ord.status === 'failed'
                            ? '未完成'
                            : '待確認款項'}
                        </span>
                      </div>

                      {ord.productType === 'life_report' && (
                        <p className="text-[10px] text-zinc-400">
                          {ord.hasReport
                            ? '✓ 命盤已存入客人收藏庫'
                            : ord.hasSavedDraft
                            ? '✦ 已保存命盤草稿（確認收款後客人登入即自動開通）'
                            : 'ℹ️ 舊單無草稿（確認收款後客人登入將看到免費補排橫幅，無需再付費）'}
                        </p>
                      )}

                      {!isPaid && (
                        isConfirming ? (
                          <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/40 p-2.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-emerald-100 font-bold">
                              確定已收到 NT${ord.amount} 並立即開通？
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setConfirmingOrderNo(null)}
                                className="px-2.5 py-1 rounded-lg bg-white/10 text-zinc-200 text-[11px] font-bold"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                disabled={busyId === ord.merchantTradeNo}
                                onClick={() => void handleConfirmOrder(ord.merchantTradeNo)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black disabled:opacity-50"
                              >
                                {busyId === ord.merchantTradeNo ? '開通中…' : '確定開通'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingOrderNo(ord.merchantTradeNo)}
                            className="w-full py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                          >
                            <Check className="w-3.5 h-3.5" /> 確認已收款・立即開通
                          </button>
                        )
                      )}
                    </div>
                  );
                });
              })()}
            </>
          ) : section === 'reviews' ? (
            <>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/10">
                {[
                  { id: 'pending' as AdminTab, label: `待審核 (${pendingCount})` },
                  { id: 'approved' as AdminTab, label: `已上架 (${approvedCount})` },
                  { id: 'rejected' as AdminTab, label: `已拒絕 (${rejectedCount})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition ${
                      tab === t.id ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {loading && items.length === 0 ? (
                <p className="text-center text-xs text-zinc-300 py-10">載入評價列表中…</p>
              ) : visible.length === 0 ? (
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-8 text-center">
                  <p className="text-xs text-zinc-300">
                    目前沒有「{tab === 'pending' ? '待審核' : tab === 'approved' ? '已上架' : '已拒絕'}」的評價
                  </p>
                </div>
              ) : (
                visible.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl p-4 bg-[#191622] border border-white/12 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/25 text-[#FF9BB0] font-bold">
                          {rev.dayMasterTag}
                        </span>
                        <span className="text-xs text-white font-bold">
                          {rev.city ? `${rev.city}・` : ''}
                          {rev.displayNameMasked}
                        </span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-zinc-200">
                        {rev.sourceType === 'quick_chess' ? '象棋單卦' : '終身命盤'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-zinc-300">
                      <span className="flex items-center gap-0.5 text-[#F3D57C]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-[#F3D57C]" />
                        ))}
                      </span>
                      <span>{formatShortDate(rev.createdAt)}</span>
                    </div>

                    <p className="text-xs text-zinc-100 leading-relaxed bg-black/30 rounded-xl p-3 border border-white/8">
                      {rev.content}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[10px] text-[#F3D57C] flex items-center gap-1">
                        <Ticket className="w-3.5 h-3.5" />
                        {rev.sourceType !== 'life_report'
                          ? '單卦純回饋（不發券）'
                          : rev.rewardGranted
                          ? '已發放 2 張單卦券'
                          : '通過即發 2 張單卦券'}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {rev.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={busyId === rev.id}
                            onClick={() => handleAction(rev.id, 'approve')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" /> 通過
                            {rev.sourceType === 'life_report' && !rev.rewardGranted ? '+發3券' : ''}
                          </button>
                        )}
                        {rev.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busyId === rev.id}
                            onClick={() => handleAction(rev.id, 'reject')}
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-rose-500/30 text-zinc-200 hover:text-rose-200 text-xs font-medium disabled:opacity-50"
                          >
                            {rev.status === 'approved' ? '下架' : '拒絕'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </>
          ) : section === 'coupons' ? (
            /* COUPON MANAGEMENT TAB */
            <div className="space-y-4">
              {/* Create / Update Coupon Form */}
              <form
                onSubmit={handleCreateCoupon}
                className="rounded-2xl p-3.5 bg-[#191523] border border-[#D4AF37]/35 space-y-2.5"
              >
                <p className="text-xs font-bold text-[#F3D57C] flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> 新增或更新優惠碼（{getLifeReportPriceInfo().shortLabel} / 原價 NT${getLifeReportPriceInfo().originalPrice.toLocaleString('en-US')}）
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    placeholder="代碼如 VIP0"
                    className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#D4AF37]"
                  />
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="說明（選填）"
                    className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-300">折後價（NT$）</label>
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-300">次數上限（0=不限）</label>
                    <input
                      type="number"
                      min={0}
                      value={newMaxUses}
                      onChange={(e) => setNewMaxUses(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-zinc-200 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={oncePerLineUser}
                    onChange={(e) => setOncePerLineUser(e.target.checked)}
                    className="rounded border-white/25 bg-black/40 accent-[#D4AF37]"
                  />
                  每個 LINE 帳號限用 1 次（需登入 LINE 才能啟封）
                </label>
                <button
                  type="submit"
                  disabled={savingCoupon}
                  className="w-full py-2 rounded-xl bg-[#D4AF37] text-[#170C10] text-xs font-black hover:brightness-110 disabled:opacity-50"
                >
                  {savingCoupon ? '儲存中…' : '儲存並啟用優惠碼'}
                </button>
              </form>

              {/* Coupon List */}
              <div className="space-y-2.5">
                {coupons.map((c) => (
                  <div
                    key={c.code}
                    className={`rounded-2xl p-3.5 border space-y-2 ${
                      c.isActive
                        ? 'bg-[#191622] border-[#D4AF37]/30'
                        : 'bg-white/[0.02] border-white/10 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-black text-[#F3D57C]">
                          {c.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(c.code)}
                          className="p-1 rounded bg-white/10 text-zinc-200 hover:text-white"
                          title="複製代碼"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-[#C81E3A]/25 text-[#FF9BB0] border border-[#C81E3A]/45">
                        NT$ {c.finalPrice}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-300">
                      <span>
                        {c.label} · 已用 {c.usedCount} / {c.maxUses === 0 ? '不限' : c.maxUses}
                        {(c.maxUsesPerUser ?? 0) > 0 ? ` · 每 LINE 帳號限 ${c.maxUsesPerUser} 次` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleCoupon(c.code)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                          c.isActive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {c.isActive ? '啟用中' : '已停用'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : section === 'calendar' ? (
            /* CALENDAR ONE-TIME UNLOCK CODE TAB */
            <div className="space-y-4">
              <form
                onSubmit={handleGenerateCalendarCode}
                className="rounded-2xl p-3.5 bg-[#16221C] border border-emerald-500/35 space-y-2.5"
              >
                <p className="text-xs font-bold text-emerald-300 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> 產生行動月曆一年期一次性解鎖碼
                </p>
                <p className="text-[11px] text-zinc-300">
                  每組碼僅能解鎖單一命盤一次，用過即失效（綁定當下所選命盤，無法解鎖第二份命盤）。
                </p>
                <input
                  type="text"
                  value={newCalLabel}
                  onChange={(e) => setNewCalLabel(e.target.value)}
                  placeholder="備註（選填，例如：IG 客人小美）"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={creatingCalCode}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black disabled:opacity-50"
                >
                  {creatingCalCode ? '產生中…' : '一鍵產生並複製解鎖碼'}
                </button>
              </form>

              <div className="space-y-2">
                {calendarCodes.length === 0 ? (
                  <p className="text-center text-xs text-zinc-300 py-6">尚未產生過行動月曆解鎖碼</p>
                ) : (
                  calendarCodes.map((cc) => (
                    <div
                      key={cc.code}
                      className={`rounded-xl p-3 border flex items-center justify-between gap-2 ${
                        cc.used
                          ? 'bg-white/[0.02] border-white/10 opacity-60'
                          : 'bg-[#191622] border-emerald-500/35'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-[#F3D57C]">
                            {cc.code}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                              cc.used
                                ? 'bg-white/10 text-zinc-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {cc.used ? '已使用' : '可用'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-300 truncate">
                          {cc.label}
                          {cc.used && cc.usedChartLabel ? ` · 命盤：${cc.usedChartLabel}` : ''}
                        </p>
                      </div>
                      {!cc.used && (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(cc.code)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 text-zinc-100 text-[11px] font-bold flex items-center gap-1 hover:bg-white/20 shrink-0"
                        >
                          <Copy className="w-3 h-3" /> 複製
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            /* LOVE ONE-TIME UNLOCK CODE TAB */
            <div className="space-y-4">
              <form
                onSubmit={handleGenerateLoveCode}
                className="rounded-2xl p-3.5 bg-[#24131D] border border-[#FF5C85]/40 space-y-2.5"
              >
                <p className="text-xs font-bold text-[#FF9BB0] flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5" /> 產生感情正緣一次性解鎖碼
                </p>
                <p className="text-[11px] text-zinc-300">
                  每組碼僅能永久解鎖單一命盤的感情正緣一次，用過即失效（綁定當下所選命盤，無法解鎖第二份命盤）。
                </p>
                <input
                  type="text"
                  value={newLoveLabel}
                  onChange={(e) => setNewLoveLabel(e.target.value)}
                  placeholder="備註（選填，例如：IG 客人小美／測試用）"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#FF5C85]"
                />
                <button
                  type="submit"
                  disabled={creatingLoveCode}
                  className="w-full py-2.5 rounded-xl bg-[#C81E3A] hover:bg-[#b01831] text-white text-xs font-black disabled:opacity-50"
                >
                  {creatingLoveCode ? '產生中…' : '一鍵產生並複製解鎖碼'}
                </button>
              </form>

              <div className="space-y-2">
                {loveCodes.length === 0 ? (
                  <p className="text-center text-xs text-zinc-300 py-6">尚未產生過感情正緣解鎖碼</p>
                ) : (
                  loveCodes.map((lc) => (
                    <div
                      key={lc.code}
                      className={`rounded-xl p-3 border flex items-center justify-between gap-2 ${
                        lc.used
                          ? 'bg-white/[0.02] border-white/10 opacity-60'
                          : 'bg-[#1D131B] border-[#FF5C85]/35'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-[#F3D57C]">
                            {lc.code}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                              lc.used
                                ? 'bg-white/10 text-zinc-300'
                                : 'bg-[#C81E3A]/25 text-[#FF9BB0]'
                            }`}
                          >
                            {lc.used ? '已使用' : '可用'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-300 truncate">
                          {lc.label}
                          {lc.used && lc.usedChartLabel ? ` · 命盤：${lc.usedChartLabel}` : ''}
                        </p>
                      </div>
                      {!lc.used && (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(lc.code)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 text-zinc-100 text-[11px] font-bold flex items-center gap-1 hover:bg-white/20 shrink-0"
                        >
                          <Copy className="w-3 h-3" /> 複製
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
