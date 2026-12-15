import React, { useEffect, useState } from 'react';
import { Check, RefreshCw, Shield, Star, Ticket, X } from 'lucide-react';
import {
  adminAdjustSelfTickets,
  fetchAdminReviews,
  moderateReview,
  type AdminReview,
} from '../lib/reviews';

interface AdminReviewModalProps {
  open: boolean;
  ticketBalance?: number;
  onTicketBalanceChange?: (next: number) => void;
  onClose: () => void;
  onApprovedChanged?: () => void;
}

type AdminTab = 'pending' | 'approved' | 'rejected';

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
  const [items, setItems] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<AdminTab>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ticketBusy, setTicketBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const handleSelfTicket = async (mode: 'add5' | 'reset0') => {
    setTicketBusy(true);
    const res = await adminAdjustSelfTickets(mode);
    setTicketBusy(false);
    if (!res.ok) {
      setToast(res.error || '調整失敗');
      setTimeout(() => setToast(null), 2400);
      return;
    }
    if (typeof res.tickets === 'number') {
      onTicketBalanceChange?.(res.tickets);
    }
    setToast(mode === 'add5' ? '✓ 已補發 5 張測試單卦券給自己！' : '✓ 已將自己的單卦券歸零（可測試缺券畫面）');
    setTimeout(() => setToast(null), 2400);
  };

  const loadList = async () => {
    setLoading(true);
    const list = await fetchAdminReviews();
    setItems(list);
    setLoading(false);
  };

  useEffect(() => {
    if (open) void loadList();
  }, [open]);

  if (!open) return null;

  const pendingCount = items.filter((i) => i.status === 'pending').length;
  const approvedCount = items.filter((i) => i.status === 'approved').length;
  const rejectedCount = items.filter((i) => i.status === 'rejected').length;
  const visible = items.filter((i) => i.status === tab);

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    setBusyId(id);
    const res = await moderateReview(id, action);
    setBusyId(null);
    if (!res.ok) {
      setToast(res.error || '操作失敗');
      setTimeout(() => setToast(null), 2400);
      return;
    }
    setToast(
      action === 'approve'
        ? res.ticketsAwarded
          ? `✓ 已審核上架，並自動發放 ${res.ticketsAwarded} 張單卦券！`
          : '✓ 已重新上架（該則先前已發過券，不重複發放）'
        : '已設為未通過／下架'
    );
    setTimeout(() => setToast(null), 2600);
    await loadList();
    onApprovedChanged?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-[430px] max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#121017] border border-[#D4AF37]/45 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#19131C] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#F3D57C]" />
            <div>
              <h3 className="font-serif-tc text-base font-black text-white">仙姑評價審核後台</h3>
              <p className="text-[11px] text-[#E8C96D]">先審後上｜通過自動發放 3 張單卦券</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadList}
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

        {/* Admin Self-Test Ticket Tool */}
        <div className="px-4 pt-3 shrink-0">
          <div className="rounded-xl bg-[#1D1524] border border-[#D4AF37]/35 px-3 py-2.5 flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#F3D57C] flex items-center gap-1">
              <Ticket className="w-3.5 h-3.5" /> 測試用單卦券（目前：{ticketBalance} 張）
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={ticketBusy}
                onClick={() => handleSelfTicket('add5')}
                className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] text-[11px] font-bold hover:bg-[#D4AF37]/30 disabled:opacity-50"
              >
                ＋5 張測試券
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
        </div>

        {/* Tabs */}
        <div className="px-4 pt-3 shrink-0">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/[0.05] border border-white/10">
            {[
              { id: 'pending' as AdminTab, label: `待審核 (${pendingCount})` },
              { id: 'approved' as AdminTab, label: `已上架 (${approvedCount})` },
              { id: 'rejected' as AdminTab, label: `已拒絕 (${rejectedCount})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-2 rounded-lg text-[11px] font-bold transition ${
                  tab === t.id ? 'bg-[#C81E3A] text-white' : 'text-zinc-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {toast && (
          <div className="mx-4 mt-2 px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-xs text-emerald-200 text-center font-medium">
            {toast}
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading && items.length === 0 ? (
            <p className="text-center text-xs text-zinc-300 py-10">載入評價列表中…</p>
          ) : visible.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-8 text-center">
              <p className="text-xs text-zinc-300">目前沒有「{tab === 'pending' ? '待審核' : tab === 'approved' ? '已上架' : '已拒絕'}」的評價</p>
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
                    {rev.sourceType === 'quick_chess' ? '象棋單卦' : '終生命書'}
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
                    {rev.rewardGranted ? '已發放 3 張單卦券' : '通過即發 3 張單卦券'}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {rev.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === rev.id}
                        onClick={() => handleAction(rev.id, 'approve')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" /> 通過{rev.rewardGranted ? '' : '+發3券'}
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
        </div>
      </div>
    </div>
  );
};
