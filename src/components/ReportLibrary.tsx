import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import type { GeneratedReport } from '../types/bazi';
import type { SavedQuickChess } from '../lib/storage';
import type { LineUser } from '../lib/auth';
import {
  CALENDAR_PRODUCT_PRICING,
  getLifeReportPriceInfo,
  LIFE_REPORT_PRICING,
  LOVE_PRODUCT_PRICING,
} from '../lib/pricing';
import {
  fetchCollectionStatus,
  type ChartCollectionEntitlement,
} from '../lib/collectionApi';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { MyOrdersPanel } from './MyOrdersPanel';
import type { UserOrderItem } from '../lib/payments';
import { normalizeFormationName } from '../lib/xiangqiGuide';
import type { ConsultBookingItem } from '../lib/consultApi';

interface ReportLibraryProps {
  /** Unified list of all charts owned by the user (終身命盤 + standalone Action Calendar profiles) */
  charts: GeneratedReport[];
  /** Chart IDs that already have a full 終身命盤 locally/in cloud reports */
  reportIds: Set<string>;
  quickChessList: SavedQuickChess[];
  hiddenChartIds: Set<string>;
  hiddenQuickIds: Set<string>;
  lineUser: LineUser | null;
  authLoading?: boolean;
  ticketBalance?: number;
  isAdmin?: boolean;
  consultBookings?: ConsultBookingItem[];
  onOpenConsult?: (bookingId?: string) => void;
  focusOrderNo?: string;
  autoOpenPayments?: boolean;
  onOpenFaq?: (hash?: string) => void;
  paidCreditOrder?: { merchantTradeNo: string; amount: number; chartLabel?: string } | null;
  onClaimPaidCredit?: () => void;
  onOpenAdmin?: () => void;
  onLineLogin: () => void;
  onLineLogout: () => void;
  onBackHome: () => void;
  onOpenReport: (report: GeneratedReport) => void;
  onBuyLifeReport: (chart: GeneratedReport) => void;
  onOpenCalendar?: (chart: GeneratedReport) => void;
  onOpenLove?: (chart: GeneratedReport) => void;
  onHideReport: (id: string) => void;
  onUnhideReport: (id: string) => void;
  onOpenQuickChess: (item: SavedQuickChess) => void;
  onHideQuickChess: (id: string) => void;
  onUnhideQuickChess: (id: string) => void;
  onStartNew: () => void;
  onStartQuickChess: () => void;
}

type LibraryTab = 'all' | 'charts' | 'quick';

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
}

function formatYmd(isoOrYmd: string | null | undefined): string {
  if (!isoOrYmd) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd)) {
    return isoOrYmd.replace(/-/g, '/');
  }
  const d = new Date(isoOrYmd);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd}`;
}

function formatBirthSummary(chart: GeneratedReport): string {
  const { calendarType, year, month, day, hour, minute, birthCity } = chart.input;
  const calLabel = calendarType === 'lunar' ? '農曆' : '國曆';
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const timeStr =
    hour === null
      ? '時辰未知'
      : `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return `${calLabel} ${year}/${mm}/${dd} ${timeStr}${birthCity ? ` · ${birthCity}` : ''}`;
}

export const ReportLibrary: React.FC<ReportLibraryProps> = ({
  charts,
  reportIds,
  quickChessList,
  hiddenChartIds,
  hiddenQuickIds,
  lineUser,
  authLoading = false,
  ticketBalance = 0,
  isAdmin = false,
  consultBookings = [],
  onOpenConsult,
  focusOrderNo = '',
  autoOpenPayments = false,
  onOpenFaq,
  paidCreditOrder = null,
  onClaimPaidCredit,
  onOpenAdmin,
  onLineLogin,
  onLineLogout,
  onBackHome,
  onOpenReport,
  onBuyLifeReport,
  onOpenCalendar,
  onOpenLove,
  onHideReport,
  onUnhideReport,
  onOpenQuickChess,
  onHideQuickChess,
  onUnhideQuickChess,
  onStartNew,
  onStartQuickChess,
}) => {
  const [tab, setTab] = useState<LibraryTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedFilter, setAppliedFilter] = useState('');
  const [showHiddenDrawer, setShowHiddenDrawer] = useState(false);
  const [pendingBankOrders, setPendingBankOrders] = useState<UserOrderItem[]>([]);
  const [jumpPaymentSignal, setJumpPaymentSignal] = useState<number>(() =>
    autoOpenPayments || focusOrderNo ? 1 : 0
  );
  const [targetOrderNo, setTargetOrderNo] = useState<string>(focusOrderNo);

  useEffect(() => {
    if (focusOrderNo) {
      setTargetOrderNo(focusOrderNo);
      setJumpPaymentSignal((n) => n + 1);
    } else if (autoOpenPayments) {
      setJumpPaymentSignal((n) => n + 1);
    }
  }, [focusOrderNo, autoOpenPayments]);
  const [entitlementsByChartId, setEntitlementsByChartId] = useState<
    Record<string, ChartCollectionEntitlement>
  >({});
  const [loadingEntitlements, setLoadingEntitlements] = useState(Boolean(lineUser?.id));
  const [entitlementsLoaded, setEntitlementsLoaded] = useState(!lineUser?.id);
  const [pendingHide, setPendingHide] = useState<{
    kind: 'report' | 'quick';
    id: string;
    title: string;
    targetSummary: string;
    targetSubtext: string;
    consequence: string;
    successMsg: string;
  } | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const showActionToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 3200);
  };

  const handleConfirmHide = () => {
    if (!pendingHide) return;
    if (pendingHide.kind === 'report') {
      onHideReport(pendingHide.id);
    } else {
      onHideQuickChess(pendingHide.id);
    }
    showActionToast(pendingHide.successMsg);
    setPendingHide(null);
  };

  const lifePrice = getLifeReportPriceInfo();

  // Authoritative D1 status fetch scoped to logged-in LINE user + chart_id
  useEffect(() => {
    if (!lineUser?.id) {
      setEntitlementsByChartId({});
      setLoadingEntitlements(false);
      setEntitlementsLoaded(true);
      return;
    }
    let cancelled = false;
    setLoadingEntitlements(true);
    setEntitlementsLoaded(false);
    fetchCollectionStatus().then((res) => {
      if (cancelled) return;
      if (res?.byChartId) {
        setEntitlementsByChartId(res.byChartId);
      }
      setLoadingEntitlements(false);
      setEntitlementsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [lineUser?.id, charts.length]);

  const activeCharts = useMemo(
    () => charts.filter((c) => !hiddenChartIds.has(c.id)),
    [charts, hiddenChartIds]
  );
  const hiddenCharts = useMemo(
    () => charts.filter((c) => hiddenChartIds.has(c.id)),
    [charts, hiddenChartIds]
  );
  const activeQuick = useMemo(
    () => quickChessList.filter((q) => !hiddenQuickIds.has(q.id)),
    [quickChessList, hiddenQuickIds]
  );
  const hiddenQuick = useMemo(
    () => quickChessList.filter((q) => hiddenQuickIds.has(q.id)),
    [quickChessList, hiddenQuickIds]
  );
  const totalHiddenCount = hiddenCharts.length + hiddenQuick.length;

  const visibleCharts = useMemo(() => {
    if (tab === 'quick') return [];
    const q = appliedFilter.trim().toLowerCase();
    if (!q) return activeCharts;
    return activeCharts.filter(
      (c) =>
        c.input.name.toLowerCase().includes(q) ||
        c.input.birthCity.toLowerCase().includes(q) ||
        `${c.input.year}/${c.input.month}/${c.input.day}`.includes(q)
    );
  }, [activeCharts, appliedFilter, tab]);

  const visibleQuick = useMemo(() => {
    if (tab === 'charts') return [];
    const q = appliedFilter.trim().toLowerCase();
    if (!q) return activeQuick;
    return activeQuick.filter(
      (item) =>
        item.topic.toLowerCase().includes(q) ||
        item.analysis.formations.some((f) => f.name.toLowerCase().includes(q))
    );
  }, [activeQuick, appliedFilter, tab]);

  const totalShown = visibleCharts.length + visibleQuick.length;

  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#0B0B0E] flex flex-col border-x border-white/5 pb-8">
      <header className="h-14 px-4 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={onBackHome}
          className="p-2 -ml-2 rounded-full text-zinc-300 hover:text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="font-serif-tc text-base font-black tracking-wider text-[#FF5C85]"
        >
          天心仙姑
        </button>
        <div className="w-9" />
      </header>

      <div className="px-4 pt-5 space-y-5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h1 className="font-serif-tc text-2xl font-black text-white">報告收藏庫</h1>
            <p className="text-xs text-zinc-400 mt-1">
              依命盤整理已購服務、到期日與單卦紀錄
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#C81E3A] text-white text-xs font-bold hover:brightness-110 transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> 新增排盤
          </button>
        </div>

        {/* LINE Account Isolation Banner */}
        {authLoading ? (
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex items-center gap-2.5 animate-pulse">
            <ShieldCheck className="w-4 h-4 text-zinc-400 shrink-0" />
            <p className="text-xs text-zinc-300">正在讀取 LINE 登入與收藏庫權益狀態…</p>
          </div>
        ) : lineUser ? (
          <div className="rounded-2xl bg-[#06C755]/10 border border-[#06C755]/35 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {lineUser.pictureUrl ? (
                  <img
                    src={lineUser.pictureUrl}
                    alt={lineUser.displayName}
                    className="w-9 h-9 rounded-full object-cover border border-[#06C755]/60 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#06C755] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    LINE
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{lineUser.displayName}</p>
                  <p className="text-[10px] text-[#7CF0A6] flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />{' '}
                    {loadingEntitlements ? '同步各命盤權益狀態中…' : 'LINE 個人雲端隔離同步中'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLineLogout}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] text-zinc-200 flex items-center gap-1 shrink-0"
              >
                <LogOut className="w-3 h-3" /> 登出
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F3D57C]">
                <Ticket className="w-3.5 h-3.5" /> 象棋單卦券：{ticketBalance} 張
              </span>
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] text-[11px] font-bold flex items-center gap-1 hover:bg-[#D4AF37]/30 transition"
                >
                  <Shield className="w-3 h-3" /> 仙姑管理後台
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#16131E] border border-[#06C755]/35 p-4 space-y-2.5">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 用 LINE 登入・同步你的專屬收藏庫
              </p>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                登入 LINE 後即可依命盤查看已解鎖服務、行動月曆到期日與雲端備份，換手機也能隨時調閱。
              </p>
            </div>
            <button
              type="button"
              onClick={onLineLogin}
              className="w-full py-2.5 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
            >
              用 LINE 帳號登入
            </button>
          </div>
        )}

        {/* Compact top reminder strip ONLY when user has bank-transfer orders awaiting 5-digit suffix */}
        {lineUser && pendingBankOrders.length > 0 && (
          <div className="rounded-2xl bg-gradient-to-r from-[#5A1123] via-[#3A101E] to-[#261224] border border-[#F3D57C]/70 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-lg">
            <p className="text-xs font-bold text-[#FFE184] leading-snug">
              🏦 你有 {pendingBankOrders.length} 筆轉帳訂單待回填後五碼
            </p>
            <button
              type="button"
              onClick={() => {
                setTargetOrderNo(pendingBankOrders[0].merchantTradeNo);
                setJumpPaymentSignal((n) => n + 1);
              }}
              className="px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#170C10] text-xs font-black shrink-0 hover:brightness-110 transition"
            >
              立即回填 ›
            </button>
          </div>
        )}

        {/* Paid Life Report Credit Banner (for bank transfer / admin-confirmed orders without saved draft) */}
        {paidCreditOrder && onClaimPaidCredit && (
          <button
            type="button"
            onClick={onClaimPaidCredit}
            className="w-full text-left rounded-2xl bg-gradient-to-r from-[#2A1B0E] via-[#261420] to-[#1D1224] border-2 border-[#F3D57C]/70 p-4 space-y-1.5 shadow-xl hover:brightness-110 transition"
          >
            <p className="text-xs font-black text-[#F3D57C]">
              🎉 您的終身命盤款項已確認（NT${paidCreditOrder.amount}）
            </p>
            <p className="text-[11px] text-zinc-100 leading-relaxed">
              點擊此處立即免費啟封您的 18 頁終身命盤（無需再付款），完成後將永久保存於此收藏庫！
            </p>
            <span className="inline-block text-xs font-black text-[#FFE184] pt-0.5">
              立即免費啟封我的終身命盤 ›
            </span>
          </button>
        )}

        {/* One-on-One Consultation Section in Collection */}
        {onOpenConsult && consultBookings.length > 0 && (
          <div className="rounded-2xl bg-[#15121E] border border-[#D4AF37]/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-[#F3D57C]">
                🕯️ 專人一對一諮詢紀錄（{consultBookings.length}）
              </p>
              <button
                type="button"
                onClick={() => onOpenConsult()}
                className="text-[11px] text-[#FF9BB0] font-bold hover:underline"
              >
                前往預約 ›
              </button>
            </div>
            <div className="space-y-1.5">
              {consultBookings.slice(0, 5).map((b) => {
                const statusBadge =
                  b.status === 'cancelled'
                    ? { label: '目前已取消', cls: 'bg-zinc-800/90 text-zinc-400 border border-white/10' }
                    : b.status === 'in_session'
                    ? { label: '諮詢中', cls: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' }
                    : b.status === 'completed'
                    ? { label: '已完成・回看對話', cls: 'bg-white/10 text-[#F3D57C] border border-[#D4AF37]/25' }
                    : b.status === 'confirmed' || b.status === 'waiting'
                    ? { label: '預約成立・等待中', cls: 'bg-[#D4AF37]/20 text-[#FFE184] border border-[#D4AF37]/30' }
                    : b.status === 'payment_review'
                    ? { label: '付款確認中', cls: 'bg-amber-500/20 text-amber-200 border border-amber-400/30' }
                    : b.status === 'pending_payment'
                    ? { label: '待付款', cls: 'bg-amber-500/15 text-amber-300 border border-amber-400/25' }
                    : b.status === 'waitlist'
                    ? { label: '候補中', cls: 'bg-purple-500/20 text-purple-200 border border-purple-400/30' }
                    : b.status === 'draft'
                    ? { label: '草稿・繼續填寫', cls: 'bg-white/10 text-zinc-300 border border-white/10' }
                    : { label: '查看', cls: 'bg-white/10 text-[#F3D57C] border border-white/10' };

                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onOpenConsult(b.id)}
                    className={`w-full text-left rounded-xl bg-black/35 border px-3 py-2 flex items-center justify-between gap-2 transition ${
                      b.status === 'cancelled'
                        ? 'border-white/5 opacity-75 hover:opacity-100 hover:border-white/20'
                        : 'border-white/10 hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`text-xs font-bold truncate ${b.status === 'cancelled' ? 'text-zinc-300' : 'text-white'}`}>
                        {b.nickname || '一對一諮詢'} · {b.topic || '尚未選主題'}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        {b.slotDate ? `${b.slotDate} ${b.startTime}` : '尚未選時段／候補'}
                      </p>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${statusBadge.cls}`}>
                      {statusBadge.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/10">
          {[
            { id: 'all' as LibraryTab, label: `全部 (${activeCharts.length + activeQuick.length})` },
            { id: 'charts' as LibraryTab, label: `命盤 (${activeCharts.length})` },
            { id: 'quick' as LibraryTab, label: `象棋單卦 (${activeQuick.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2 rounded-lg text-[11px] font-bold transition ${
                tab === t.id ? 'bg-[#C81E3A] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedFilter(searchQuery);
          }}
          className="space-y-1.5"
        >
          <div className="flex items-center gap-2 rounded-full bg-white/[0.05] border border-white/12 p-1.5 pl-4">
            <Search className="w-4 h-4 text-zinc-500 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim()) setAppliedFilter('');
              }}
              placeholder="搜尋命盤暱稱、生日或單卦問題"
              className="flex-1 bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-white/12 hover:bg-[#C81E3A] text-white text-xs font-bold transition"
            >
              查詢
            </button>
          </div>
        </form>

        {/* Grouped Charts + Quick Chess List */}
        <div className="space-y-4 pt-1">
          {totalShown === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center space-y-3">
              <p className="text-sm text-zinc-400">
                {tab === 'quick' && !appliedFilter
                  ? '目前還沒有象棋單卦快占紀錄'
                  : appliedFilter
                  ? '找不到符合條件的收藏紀錄'
                  : '目前還沒有已建立的命盤'}
              </p>
              {tab === 'quick' && !appliedFilter ? (
                <button
                  type="button"
                  onClick={onStartQuickChess}
                  className="px-4 py-2 rounded-full bg-[#C81E3A] text-white text-xs font-bold"
                >
                  ♟️ 立即抽一卦試試
                </button>
              ) : appliedFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setAppliedFilter('');
                    setTab('all');
                  }}
                  className="text-xs text-[#FF8CA6] underline"
                >
                  顯示全部收藏
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartNew}
                  className="px-4 py-2 rounded-full bg-[#C81E3A] text-white text-xs font-bold"
                >
                  排我的終身命盤
                </button>
              )}
            </div>
          ) : (
            <>
              {/* === CHART-GROUPED SECTIONS (1 block per chart, 4 product cards in order) === */}
              {visibleCharts.map((chart) => {
                const isDemo = chart.id === 'order_tianxin_demo_001';
                const cleanName =
                  chart.input.name
                    .replace(/（[^）]*範例）|\([^)]*範例\)/g, '')
                    .trim() || '善信';
                const genderLabel = chart.input.gender === 'male' ? '男' : '女';

                // Authoritative D1 entitlement for this exact chart_id (strictly isolated per chart)
                const ent = entitlementsByChartId[chart.id];
                const hasLocalFullReport = reportIds.has(chart.id);
                const isEntitlementLoading =
                  authLoading || (Boolean(lineUser?.id) && (loadingEntitlements || !entitlementsLoaded));
                const lifeUnlocked = ent ? ent.lifeReport.unlocked : hasLocalFullReport;
                const lifeCreatedDate = formatYmd(ent?.lifeReport.createdAt || chart.createdAt);

                const calStatus = ent?.calendar.status ?? 'free';
                const calUnlockEnd = formatYmd(ent?.calendar.unlockEnd);
                const calExpiringSoon = Boolean(ent?.calendar.isExpiringSoon);
                const calExpired =
                  calStatus === 'grace' || Boolean(ent?.calendar.hasExpiredSub && calStatus !== 'active');
                const loveUnlocked = Boolean(ent?.love.unlocked);

                return (
                  <section
                    key={chart.id}
                    className="rounded-2xl bg-[#13121A] border border-white/12 p-3.5 space-y-3"
                  >
                    {/* Chart Group Header: 暱稱＋生辰 */}
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h2 className="font-serif-tc text-base font-black text-white truncate">
                            {cleanName}（{genderLabel}）
                            {isDemo ? '・範例' : ''}
                          </h2>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#F3D57C] border border-[#D4AF37]/30 font-bold">
                            {chart.chart.dayMaster}
                            {chart.chart.dayMasterWuxing}日主
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-300 leading-snug">
                          {formatBirthSummary(chart)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setPendingHide({
                            kind: 'report',
                            id: chart.id,
                            title: '確認隱藏此命盤',
                            targetSummary: `${cleanName}（${genderLabel}）· ${chart.chart.dayMaster}${chart.chart.dayMasterWuxing}日主`,
                            targetSubtext: formatBirthSummary(chart),
                            consequence:
                              '隱藏後只會從收藏庫清單收起，不會刪除任何資料或已付費解鎖的命盤、感情正緣與行動月曆權益；隨時可於下方「已隱藏項目」一鍵恢復顯示。',
                            successMsg: `✓ 已隱藏「${cleanName}」（可於下方隨時恢復）`,
                          });
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] text-[10px] text-zinc-400 hover:text-[#F3D57C] hover:bg-white/10 transition shrink-0"
                        title="從畫面隱藏此命盤（保留所有資料與權益）"
                      >
                        <EyeOff className="w-3 h-3" /> 隱藏
                      </button>
                    </div>

                    {/* Product List Bars (Full-width horizontal rows: 終身命盤 → 感情正緣 → 行動月曆, extensible for future services) */}
                    <div className="space-y-2">
                      {/* 1. 終身命盤 */}
                      <button
                        type="button"
                        disabled={isEntitlementLoading}
                        onClick={() =>
                          lifeUnlocked ? onOpenReport(chart) : onBuyLifeReport(chart)
                        }
                        className={`w-full text-left rounded-xl px-3.5 py-3 border transition flex items-center justify-between gap-3 ${
                          isEntitlementLoading
                            ? 'bg-white/[0.03] border-white/10 opacity-80 cursor-wait'
                            : lifeUnlocked
                            ? 'bg-gradient-to-r from-[#26141E] to-[#17121A] border-[#C81E3A]/55 hover:border-[#C81E3A]'
                            : 'bg-white/[0.03] border-white/10 hover:border-white/25 text-zinc-400'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                                !isEntitlementLoading && lifeUnlocked ? 'text-white' : 'text-zinc-200'
                              }`}
                            >
                              <BookOpen
                                className={`w-4 h-4 shrink-0 ${
                                  !isEntitlementLoading && lifeUnlocked
                                    ? 'text-[#FF7A9C]'
                                    : 'text-zinc-500'
                                }`}
                              />
                              終身命盤
                            </span>
                            {isEntitlementLoading ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300 font-medium shrink-0 animate-pulse">
                                讀取中…
                              </span>
                            ) : lifeUnlocked ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold shrink-0">
                                已解鎖
                              </span>
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-zinc-400 font-medium shrink-0">
                                未購買
                              </span>
                            )}
                          </div>
                          {isEntitlementLoading ? (
                            <p className="text-xs text-zinc-400 leading-snug animate-pulse">
                              正在讀取您的權益狀態…
                            </p>
                          ) : lifeUnlocked ? (
                            <p className="text-xs text-zinc-300 leading-snug">
                              排盤日期：{lifeCreatedDate || '已保存'}
                            </p>
                          ) : (
                            <p className="text-xs text-zinc-400 leading-snug">
                              {lifePrice.isPromo
                                ? `${lifePrice.shortLabel.replace('終身命盤・', '')}（到 ${LIFE_REPORT_PRICING.PROMO_END_SHORT} 止，${LIFE_REPORT_PRICING.REGULAR_RESUME_SHORT} 恢復 NT$${lifePrice.regularPrice}）`
                                : `NT$${lifePrice.currentPrice}`}
                            </p>
                          )}
                        </div>
                        <span
                          className={`text-xs font-bold shrink-0 ${
                            isEntitlementLoading
                              ? 'text-zinc-400 animate-pulse'
                              : lifeUnlocked
                              ? 'text-[#F3D57C]'
                              : 'text-zinc-300'
                          }`}
                        >
                          {isEntitlementLoading
                            ? '讀取中…'
                            : lifeUnlocked
                            ? '查看命盤 ›'
                            : `NT$${lifePrice.currentPrice} ›`}
                        </span>
                      </button>

                      {/* 2. 感情正緣（獨立產品，與終身命盤分開販售，不自動包含） */}
                      {onOpenLove && (
                        <button
                          type="button"
                          disabled={isEntitlementLoading}
                          onClick={() => onOpenLove(chart)}
                          className={`w-full text-left rounded-xl px-3.5 py-3 border transition flex items-center justify-between gap-3 ${
                            isEntitlementLoading
                              ? 'bg-white/[0.03] border-white/10 opacity-80 cursor-wait'
                              : loveUnlocked
                              ? 'bg-gradient-to-r from-[#261420] to-[#1A131E] border-rose-400/55 hover:border-rose-300'
                              : 'bg-white/[0.03] border-white/10 hover:border-white/25 text-zinc-400'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                                  !isEntitlementLoading && loveUnlocked
                                    ? 'text-white'
                                    : 'text-zinc-200'
                                }`}
                              >
                                <Heart
                                  className={`w-4 h-4 shrink-0 ${
                                    !isEntitlementLoading && loveUnlocked
                                      ? 'text-rose-300'
                                      : 'text-zinc-500'
                                  }`}
                                />
                                {LOVE_PRODUCT_PRICING.LABEL}
                              </span>
                              {isEntitlementLoading ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300 font-medium shrink-0 animate-pulse">
                                  讀取中…
                                </span>
                              ) : loveUnlocked ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold shrink-0">
                                  已解鎖
                                </span>
                              ) : (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-zinc-400 font-medium shrink-0">
                                  未購買
                                </span>
                              )}
                            </div>
                            <p
                              className={`text-xs text-zinc-400 leading-snug ${
                                isEntitlementLoading ? 'animate-pulse' : ''
                              }`}
                            >
                              {isEntitlementLoading
                                ? '正在讀取您的權益狀態…'
                                : loveUnlocked
                                ? '已解鎖感情正緣完整版與桃花格'
                                : `天使仙仙 × 惡魔姑姑・免費預覽｜NT$${LOVE_PRODUCT_PRICING.CURRENT_PRICE}`}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-bold shrink-0 ${
                              isEntitlementLoading
                                ? 'text-zinc-400 animate-pulse'
                                : loveUnlocked
                                ? 'text-rose-200'
                                : 'text-zinc-300'
                            }`}
                          >
                            {isEntitlementLoading
                              ? '讀取中…'
                              : loveUnlocked
                              ? '前往查看 ›'
                              : '免費預覽 ›'}
                          </span>
                        </button>
                      )}

                      {/* 3. 行動月曆 */}
                      <button
                        type="button"
                        disabled={isEntitlementLoading}
                        onClick={() => onOpenCalendar?.(chart)}
                        className={`w-full text-left rounded-xl px-3.5 py-3 border transition flex items-center justify-between gap-3 ${
                          isEntitlementLoading
                            ? 'bg-white/[0.03] border-white/10 opacity-80 cursor-wait'
                            : calStatus === 'active'
                            ? 'bg-gradient-to-r from-[#221C12] to-[#16141A] border-[#D4AF37]/55 hover:border-[#D4AF37]'
                            : calExpired
                            ? 'bg-[#1D1615] border-amber-500/40 hover:border-amber-400/70'
                            : 'bg-white/[0.03] border-white/10 hover:border-white/25 text-zinc-400'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                                !isEntitlementLoading && (calStatus === 'active' || calExpired)
                                  ? 'text-white'
                                  : 'text-zinc-200'
                              }`}
                            >
                              <Calendar
                                className={`w-4 h-4 shrink-0 ${
                                  !isEntitlementLoading && calStatus === 'active'
                                    ? 'text-[#F3D57C]'
                                    : !isEntitlementLoading && calExpired
                                    ? 'text-amber-300'
                                    : 'text-zinc-500'
                                }`}
                              />
                              行動月曆
                            </span>
                            {isEntitlementLoading ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300 font-medium shrink-0 animate-pulse">
                                讀取中…
                              </span>
                            ) : calStatus === 'active' ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold shrink-0">
                                已解鎖
                              </span>
                            ) : calExpired ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold shrink-0">
                                已到期
                              </span>
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-zinc-400 font-medium shrink-0">
                                未購買
                              </span>
                            )}
                          </div>

                          {isEntitlementLoading ? (
                            <p className="text-xs text-zinc-400 leading-snug animate-pulse">
                              正在讀取您的權益狀態…
                            </p>
                          ) : calStatus === 'active' ? (
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-xs text-zinc-300 leading-snug">
                                到期日：{calUnlockEnd || '一年期效內'}
                              </p>
                              {calExpiringSoon && (
                                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold">
                                  <Clock className="w-2.5 h-2.5" /> 30 天內到期
                                </span>
                              )}
                            </div>
                          ) : calExpired ? (
                            <p className="text-xs text-zinc-300 leading-snug">
                              {CALENDAR_PRODUCT_PRICING.FREE_SCOPE_LABEL}仍可看 · 續費 NT$
                              {CALENDAR_PRODUCT_PRICING.PROMO_PRICE}／{CALENDAR_PRODUCT_PRICING.BILLING_UNIT}
                            </p>
                          ) : (
                            <p className="text-xs text-zinc-400 leading-snug">
                              {CALENDAR_PRODUCT_PRICING.FREE_SCOPE_LABEL} · NT$
                              {CALENDAR_PRODUCT_PRICING.PROMO_PRICE}／{CALENDAR_PRODUCT_PRICING.BILLING_UNIT}
                            </p>
                          )}
                        </div>

                        <span
                          className={`text-xs font-bold shrink-0 inline-flex items-center gap-1 ${
                            isEntitlementLoading
                              ? 'text-zinc-400 animate-pulse'
                              : calStatus === 'active'
                              ? 'text-[#F3D57C]'
                              : calExpired
                              ? 'text-amber-200'
                              : 'text-zinc-300'
                          }`}
                        >
                          {isEntitlementLoading ? (
                            '讀取中…'
                          ) : calStatus === 'active' ? (
                            '進入月曆 ›'
                          ) : calExpired ? (
                            <>
                              <RefreshCw className="w-3 h-3" /> 續費 ›
                            </>
                          ) : (
                            `NT$${CALENDAR_PRODUCT_PRICING.PROMO_PRICE} ›`
                          )}
                        </span>
                      </button>
                    </div>
                  </section>
                );
              })}

              {/* Saved Quick Chess Divinations */}
              {visibleQuick.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  {tab === 'all' && visibleCharts.length > 0 && (
                    <h3 className="text-xs font-bold text-zinc-400 px-1">
                      象棋單卦快占紀錄（{visibleQuick.length}）
                    </h3>
                  )}
                  {visibleQuick.map((q) => {
                    const outcomeLabel =
                      q.analysis.gains > q.analysis.losses
                        ? '順風收成'
                        : q.analysis.gains < q.analysis.losses
                        ? '提醒留力'
                        : '務實平衡';
                    const formTags =
                      q.analysis.formations
                        .map((f) => normalizeFormationName(f.name))
                        .slice(0, 2)
                        .join('、') || '穩健平局';

                    return (
                      <div
                        key={q.id}
                        onClick={() => onOpenQuickChess(q)}
                        className="group flex items-start gap-3 p-3.5 rounded-2xl bg-[#161221] border border-[#D4AF37]/25 hover:border-[#D4AF37]/60 transition cursor-pointer"
                      >
                        <div className="w-16 h-16 rounded-xl bg-black/50 border border-[#D4AF37]/30 flex flex-col items-center justify-center shrink-0">
                          <span
                            className={`w-7 h-7 rounded-full bg-[#FFF7E8] border border-[#D4AF37] flex items-center justify-center font-serif-tc text-sm font-black ${
                              q.pieces[0]?.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                            }`}
                          >
                            {q.pieces[0]?.character || '棋'}
                          </span>
                          <span className="text-[9px] text-[#E8C96D] mt-1 font-bold">
                            {outcomeLabel}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0 space-y-1">
                          <h3 className="font-serif-tc text-sm font-bold text-white leading-snug break-words">
                            ♟️ {q.topic}
                          </h3>
                          <p className="text-[11px] text-[#FF9BB0] leading-snug">{formTags}</p>
                          <p className="text-[11px] text-zinc-300">
                            {formatDateTime(q.createdAt)} · 五顆十字：
                            {q.pieces.map((p) => p.character).join(' ')}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/20 text-[#FF9BB0] border border-[#C81E3A]/35">
                            象棋單卦
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingHide({
                                kind: 'quick',
                                id: q.id,
                                title: '確認隱藏此筆象棋單卦',
                                targetSummary: `♟️ ${q.topic}`,
                                targetSubtext: `${formatDateTime(q.createdAt)} · ${formTags}`,
                                consequence:
                                  '隱藏後只會從清單收起，不會刪除您的卜卦與解析紀錄；隨時可於下方「已隱藏項目」恢復顯示。',
                                successMsg: '✓ 已隱藏此筆象棋單卦（可於下方隨時恢復）',
                              });
                            }}
                            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] text-[11px] text-zinc-300 hover:text-[#F3D57C] hover:bg-white/10 transition"
                            title="從畫面隱藏此筆單卦（保留資料）"
                          >
                            <EyeOff className="w-3 h-3" /> 隱藏
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Unified Site-Wide Orders, ATM Virtual Accounts & 5-Digit Transfer Suffix Panel (stays at bottom!) */}
          {lineUser && (
            <div className="pt-2">
              <MyOrdersPanel
                focusOrderNo={targetOrderNo}
                autoExpandSignal={jumpPaymentSignal}
                onPendingBankOrdersChange={setPendingBankOrders}
                onOpenFaq={onOpenFaq}
              />
            </div>
          )}

          {/* Collapsible Hidden Items Drawer (Restore anytime — paid records are NEVER deleted) */}
          {totalHiddenCount > 0 && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowHiddenDrawer((v) => !v)}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-[#D4AF37]/40 text-xs text-zinc-400 hover:text-zinc-200 flex items-center justify-between transition"
              >
                <span className="inline-flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                  已隱藏的收藏項目（{totalHiddenCount}）
                </span>
                {showHiddenDrawer ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showHiddenDrawer && (
                <div className="mt-2.5 space-y-2 rounded-2xl bg-[#121119] border border-white/10 p-3">
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    以下項目包含您手動隱藏的紀錄，以及抽完未點收藏的象棋單卦；所有資料與已付費權益皆完整保留，點擊單卦可直接回看，或點「恢復顯示」放回收藏庫主清單。
                  </p>
                  {hiddenCharts.map((c) => {
                    const cleanName =
                      c.input.name.replace(/（[^）]*範例）|\([^)]*範例\)/g, '').trim() || '善信';
                    return (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/8 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-200 truncate">
                            {cleanName} · {c.chart.dayMaster}
                            {c.chart.dayMasterWuxing}日主
                          </p>
                          <p className="text-[10px] text-zinc-400 truncate">
                            {formatBirthSummary(c)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onUnhideReport(c.id);
                            showActionToast(`✓ 已恢復顯示「${cleanName}」`);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[11px] font-bold text-[#F3D57C] hover:bg-[#D4AF37]/25 transition shrink-0"
                        >
                          <Eye className="w-3 h-3" /> 恢復顯示
                        </button>
                      </div>
                    );
                  })}
                  {hiddenQuick.map((q) => (
                    <div
                      key={q.id}
                      onClick={() => onOpenQuickChess(q)}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/8 hover:border-[#D4AF37]/40 px-3 py-2.5 cursor-pointer transition"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-200 truncate">♟️ {q.topic}</p>
                        <p className="text-[10px] text-zinc-400 truncate">
                          {formatDateTime(q.createdAt)} · 象棋單卦（點擊查看）
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnhideQuickChess(q.id);
                          showActionToast('✓ 已恢復顯示象棋單卦紀錄');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[11px] font-bold text-[#F3D57C] hover:bg-[#D4AF37]/25 transition shrink-0"
                      >
                        <Eye className="w-3 h-3" /> 恢復顯示
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {actionToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[390px] px-4 py-2.5 rounded-2xl bg-[#1A1522]/95 border border-emerald-500/55 text-xs text-emerald-200 text-center font-bold shadow-2xl">
          {actionToast}
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(pendingHide)}
        variant="neutral"
        title={pendingHide?.title || '確認隱藏'}
        confirmLabel="確定隱藏"
        targetSummary={pendingHide?.targetSummary || ''}
        targetSubtext={pendingHide?.targetSubtext}
        consequence={pendingHide?.consequence || ''}
        onCancel={() => setPendingHide(null)}
        onConfirm={handleConfirmHide}
      />
    </div>
  );
};
