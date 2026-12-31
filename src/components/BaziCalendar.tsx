import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Flame,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type { GeneratedReport } from '../types/bazi';
import type { CalendarSubscriptionStatus, LuckyDayType } from '../types/calendar';
import type { LineUser } from '../lib/auth';
import { getCalendarDayXiangqiHints } from '../lib/xiangqiGuide';
import {
  CALENDAR_ICS_FILENAME,
  CALENDAR_ORIGINAL_PRICE_TWD,
  CALENDAR_PRICE_LABEL,
  addOneYearInclusiveYmd,
  calculateBaziCalendarForRange,
  getFreePreviewRange,
  getTaiwanTodayYmd,
  isMonthInRange,
} from '../lib/calendarEngine';
import {
  correctCalendarProfileBirth,
  createCalendarProfile,
  fetchCalendarStatus,
  redeemCalendarUnlockCode,
  type CalendarBirthProfile,
} from '../lib/calendarApi';
import { createEcpayOrder, submitEcpayCheckoutForm } from '../lib/payments';
import { ProductFaqSection } from './FaqPage';
import { downloadIcsFile, generateBaziCalendarIcs } from '../lib/ics';
import { getLifeReportPriceInfo } from '../lib/pricing';
import { CalendarBirthModal, type CalendarBirthFormValue } from './CalendarBirthModal';

interface BaziCalendarProps {
  report: GeneratedReport;
  isSample?: boolean;
  autoOpenBirthForm?: boolean;
  hasFullLifeReport?: boolean;
  savedReports?: GeneratedReport[];
  onSelectReport?: (report: GeneratedReport) => void;
  onProfileCreated?: (profile: CalendarBirthProfile) => void;
  onBirthCorrected?: (chartId: string, updated: CalendarBirthFormValue) => void;
  onUpgradeToLifeReport?: (report: GeneratedReport) => void;
  onStartOwnReport?: () => void;
  lineUser: LineUser | null;
  onLineLogin: () => void;
  onBack: () => void;
}

type FilterType = 'all' | LuckyDayType;

const FILTER_OPTIONS: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: '全部好日子' },
  { id: 'wealth', label: '💰 進財' },
  { id: 'noble', label: '🤝 貴人' },
  { id: 'peach', label: '🌸 桃花' },
  { id: 'career', label: '💼 官星' },
  { id: 'avoid', label: '⚠️ 避開提醒' },
];

function badgeStyle(label: string): string {
  if (label.includes('強進財')) {
    return 'bg-[#D4AF37]/25 border-[#D4AF37]/60 text-[#FFE184]';
  }
  if (label.includes('進財')) {
    return 'bg-amber-500/20 border-amber-400/45 text-amber-200';
  }
  if (label.includes('貴人')) {
    return 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200';
  }
  if (label.includes('桃花')) {
    return 'bg-pink-500/20 border-pink-400/45 text-pink-200';
  }
  if (label.includes('官星')) {
    return 'bg-sky-500/20 border-sky-400/45 text-sky-200';
  }
  return 'bg-[#C81E3A]/20 border-[#C81E3A]/45 text-[#FF9BB0]';
}

function formatSlashDate(ymd: string): string {
  return ymd.replace(/-/g, '/');
}

export const BaziCalendar: React.FC<BaziCalendarProps> = ({
  report,
  isSample = false,
  autoOpenBirthForm = false,
  hasFullLifeReport = true,
  savedReports = [],
  onSelectReport,
  onProfileCreated,
  onBirthCorrected,
  onUpgradeToLifeReport,
  onStartOwnReport,
  lineUser,
  onLineLogin,
  onBack,
}) => {
  // Unauthenticated users ALWAYS stay in sample preview mode (must LINE login to view personal free months)
  const effectiveSample = isSample || !lineUser;
  const lifePrice = getLifeReportPriceInfo();

  const [filter, setFilter] = useState<FilterType>('all');
  const [todayYmd, setTodayYmd] = useState<string>(() => getTaiwanTodayYmd());
  const [subStatus, setSubStatus] = useState<CalendarSubscriptionStatus>('free');
  const [unlockStart, setUnlockStart] = useState<string | null>(null);
  const [unlockEnd, setUnlockEnd] = useState<string | null>(null);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [isExpiringSoon, setIsExpiringSoon] = useState(false);
  const [canDownloadIcs, setCanDownloadIcs] = useState(true);
  const [birthEditCount, setBirthEditCount] = useState(0);
  const [canEditBirth, setCanEditBirth] = useState(true);

  // Only auto-open birth modal when user is ALREADY logged in with LINE
  const [birthModalOpen, setBirthModalOpen] = useState(() => Boolean(autoOpenBirthForm && lineUser));
  const [birthModalMode, setBirthModalMode] = useState<'create' | 'correct'>('create');
  const [birthModalSaving, setBirthModalSaving] = useState(false);
  const [birthModalError, setBirthModalError] = useState<string | null>(null);

  const [expandedAvoidMonths, setExpandedAvoidMonths] = useState<Record<number, boolean>>({});
  const [unlockCode, setUnlockCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const unlockBoxRef = useRef<HTMLDivElement>(null);

  // Clean owner name & chart identifier label
  const ownerName =
    report.input.name
      .replace(/（[^）]*範例）|\([^)]*範例\)/g, '')
      .trim() || '善信';

  const chartLabel = `${ownerName}（${report.input.year}/${report.input.month}/${report.input.day}・${report.chart.dayMaster}${report.chart.dayMasterWuxing}日主）`;

  const handleEcpayCheckout = async () => {
    setPayError(null);
    if (effectiveSample) {
      setPayError('範例命盤不可付費解鎖，請先登入 LINE 並切換或輸入你自己的生辰');
      return;
    }
    if (!lineUser) {
      onLineLogin();
      return;
    }
    setPaying(true);
    const res = await createEcpayOrder('calendar_annual', undefined, {
      chartId: report.id,
      chartLabel,
    });
    if (!res.ok || !res.actionUrl || !res.fields) {
      setPaying(false);
      setPayError(res.error || '無法建立綠界訂單，請稍後再試或改用下方解鎖碼');
      return;
    }
    submitEcpayCheckoutForm(res.actionUrl, res.fields);
  };

  // Sync per-chart rolling subscription state from D1 (strictly bound to (lineUser.id, report.id))
  useEffect(() => {
    let active = true;
    // Reset immediately when switching charts so previous chart's expiry never flashes
    setSubStatus('free');
    setUnlockStart(null);
    setUnlockEnd(null);
    setDaysRemaining(null);
    setIsExpiringSoon(false);
    setCanDownloadIcs(true);
    setBirthEditCount(0);
    setCanEditBirth(true);
    setRedeemMsg(null);
    setPayError(null);

    if (effectiveSample) return () => { active = false; };

    fetchCalendarStatus(report.id).then((st) => {
      if (!active) return;
      setTodayYmd(st.todayYmd);
      setSubStatus(st.status);
      setUnlockStart(st.unlockStart);
      setUnlockEnd(st.unlockEnd);
      setDaysRemaining(st.daysRemaining);
      setIsExpiringSoon(st.isExpiringSoon);
      setCanDownloadIcs(st.canDownloadIcs);
      setBirthEditCount(st.birthEditCount);
      setCanEditBirth(st.canEditBirth);
    });
    return () => {
      active = false;
    };
  }, [report.id, lineUser?.id, effectiveSample]);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Rolling 2-solar-term-month free window (current solar-term month + next solar-term month)
  const freePreview = useMemo(() => getFreePreviewRange(todayYmd), [todayYmd]);

  // Determine the date range to compute & display
  const isPaidOrGrace = (subStatus === 'active' || subStatus === 'grace') && Boolean(unlockStart && unlockEnd);

  const displayRange = useMemo(() => {
    if (isPaidOrGrace && unlockStart && unlockEnd) {
      return { start: unlockStart, end: unlockEnd };
    }
    // Free mode: display 2 accessible solar-term months + upcoming months up to 1 year from today (locked)
    const oneYearEnd = addOneYearInclusiveYmd(todayYmd);
    const end = oneYearEnd > freePreview.endDate ? oneYearEnd : freePreview.endDate;
    return { start: freePreview.startDate, end };
  }, [isPaidOrGrace, unlockStart, unlockEnd, todayYmd, freePreview]);

  // Pure deterministic calculation from existing report.chart (zero modification to baziEngine!)
  const calendar = useMemo(
    () =>
      calculateBaziCalendarForRange(
        report.chart,
        ownerName,
        displayRange.start,
        displayRange.end
      ),
    [report.chart, ownerName, displayRange.start, displayRange.end]
  );

  // Active viewable/exportable range
  const accessibleStart = isPaidOrGrace && unlockStart ? unlockStart : freePreview.startDate;
  const accessibleEnd = isPaidOrGrace && unlockEnd ? unlockEnd : freePreview.endDate;

  const accessibleMonths = useMemo(() => {
    if (isPaidOrGrace) return calendar.months;
    return calendar.months.filter((m) => isMonthInRange(m, accessibleStart, accessibleEnd));
  }, [calendar.months, isPaidOrGrace, accessibleStart, accessibleEnd]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const scrollToUnlock = () => {
    unlockBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleOpenCreateProfile = () => {
    // Strictly require LINE login BEFORE opening birth input form
    if (!lineUser) {
      onLineLogin();
      return;
    }
    setBirthModalError(null);
    setBirthModalMode('create');
    setBirthModalOpen(true);
  };

  const handleOpenCorrectBirth = () => {
    if (!lineUser || effectiveSample) return;
    setBirthModalError(null);
    setBirthModalMode('correct');
    setBirthModalOpen(true);
  };

  const handleSubmitBirthModal = async (val: CalendarBirthFormValue) => {
    if (!lineUser) {
      onLineLogin();
      return;
    }

    setBirthModalSaving(true);
    setBirthModalError(null);
    if (birthModalMode === 'create') {
      const res = await createCalendarProfile(val);
      setBirthModalSaving(false);
      if (!res.ok || !res.profile) {
        // If duplicate birth profile already exists for this LINE account, switch to it cleanly!
        if (res.duplicateChartId && onSelectReport) {
          const existing = savedReports.find((r) => r.id === res.duplicateChartId);
          if (existing) {
            setBirthModalOpen(false);
            onSelectReport(existing);
            showToast(`已切換至您原有的相同生辰命盤「${res.duplicateName || existing.input.name}」`);
            return;
          }
        }
        setBirthModalError(res.error || '儲存生辰失敗，請稍後再試');
        return;
      }
      setBirthModalOpen(false);
      onProfileCreated?.(res.profile);
      showToast(`✓ 已建立「${val.name}」的行動月曆，立即免費看本月＋下個月！`);
      return;
    }

    // Snapshot previous lucky dates so subsequent .ics export emits STATUS:CANCELLED for removed dates
    const prevLuckyDates = calendar.allLuckyDays.map((d) => d.dateStr);

    // 1-time birth correction after unlock
    const res = await correctCalendarProfileBirth({
      chartId: report.id,
      before: {
        name: ownerName,
        gender: report.input.gender,
        calendarType: report.input.calendarType,
        year: report.input.year,
        month: report.input.month,
        day: report.input.day,
        hour: report.input.hour,
        minute: report.input.minute,
        birthCity: report.input.birthCity,
      },
      ...val,
      chartLabel: `${val.name}（${val.year}/${val.month}/${val.day}）`,
    });
    setBirthModalSaving(false);
    if (!res.ok) {
      setBirthModalError(res.error || '修正生辰失敗，請稍後再試');
      return;
    }
    try {
      localStorage.setItem(`tianxin_cal_prev_dates_${report.id}`, JSON.stringify(prevLuckyDates));
    } catch {
      // ignore storage errors
    }
    setBirthEditCount(1);
    setCanEditBirth(false);
    setBirthModalOpen(false);
    onBirthCorrected?.(report.id, val);
    showToast('✓ 已完成生辰修正並重新計算全年好日子（重新下載 .ics 將自動更新與取消舊日期）');
  };

  const handleDownloadIcs = () => {
    if (effectiveSample) {
      showToast('此為林沐晴範例月曆，請先登入 LINE 並輸入或切換你的命盤再下載 .ics');
      return;
    }
    if (subStatus === 'grace' || !canDownloadIcs) {
      showToast('您的行動月曆已到期，請先續費即可恢復下載 .ics');
      scrollToUnlock();
      return;
    }
    let cancelledLuckyDates: string[] = [];
    if (birthEditCount > 0) {
      try {
        const raw = localStorage.getItem(`tianxin_cal_prev_dates_${report.id}`);
        if (raw) {
          const prevDates = JSON.parse(raw) as string[];
          const currentSet = new Set(calendar.allLuckyDays.map((d) => d.dateStr));
          cancelledLuckyDates = prevDates.filter((d) => !currentSet.has(d));
        }
      } catch {
        cancelledLuckyDates = [];
      }
    }
    const ics = generateBaziCalendarIcs(calendar, accessibleMonths, {
      rangeStart: accessibleStart,
      rangeEnd: accessibleEnd,
      chartId: report.id,
      sequence: birthEditCount,
      cancelledLuckyDates,
    });
    downloadIcsFile(ics, CALENDAR_ICS_FILENAME);
    showToast(
      subStatus === 'active'
        ? `✓ 已下載一年期行動月曆（固定事件編號自動去重；若曾匯入舊免費版建議可先刪除舊行事曆）`
        : '✓ 已下載本月＋下個月行動月曆 (.ics)'
    );
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemMsg(null);
    if (effectiveSample) {
      setRedeemMsg({
        type: 'err',
        text: '範例命盤不可套用解鎖碼，請先登入 LINE 並切換為你自己的命盤再輸入。',
      });
      return;
    }
    if (!lineUser) {
      setRedeemMsg({
        type: 'err',
        text: '請先登入 LINE 帳號再輸入解鎖碼，解鎖狀態才會永久綁定這份命盤。',
      });
      return;
    }
    const cleaned = unlockCode.trim().toUpperCase();
    if (!cleaned) {
      setRedeemMsg({ type: 'err', text: '請輸入天心仙姑提供的解鎖碼' });
      return;
    }
    setRedeeming(true);
    const res = await redeemCalendarUnlockCode(cleaned, report.id, chartLabel);
    setRedeeming(false);
    if (!res.ok) {
      setRedeemMsg({ type: 'err', text: res.error || '解鎖碼無效或已使用' });
      return;
    }
    setSubStatus(res.status || 'active');
    setUnlockStart(res.unlockStart || null);
    setUnlockEnd(res.unlockEnd || null);
    setDaysRemaining(typeof res.daysRemaining === 'number' ? res.daysRemaining : null);
    setIsExpiringSoon(Boolean(res.isExpiringSoon));
    setCanDownloadIcs(res.canDownloadIcs !== false);
    setUnlockCode('');
    const untilText = res.unlockEnd ? formatSlashDate(res.unlockEnd) : '';
    setRedeemMsg({
      type: 'ok',
      text: `✓ 驗證成功！已為「${ownerName}」這份命盤解鎖至 ${untilText}。`,
    });
    showToast(`🎉 已為「${ownerName}」解鎖行動月曆至 ${untilText}！`);
  };

  const p = report.chart.pillars;

  const renderActionCard = (attachRef: boolean) => (
    <section
      ref={attachRef ? unlockBoxRef : undefined}
      className="rounded-3xl p-5 bg-gradient-to-b from-[#2B121D] via-[#18121E] to-[#121018] border border-[#D4AF37]/50 space-y-4 shadow-2xl"
    >
      {effectiveSample ? (
        <div className="space-y-3">
          <div className="space-y-1">
            <span className="inline-block text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 text-amber-200 font-bold">
              SAMPLE PREVIEW
            </span>
            <h2 className="font-serif-tc text-lg font-black text-white">
              {!lineUser ? '登入 LINE，免費看你的本月＋下個月好日子' : '輸入你的生辰或切換命盤再解鎖'}
            </h2>
            <p className="text-xs text-zinc-200 leading-relaxed">
              行動月曆採<strong className="text-white">「單一命盤獨立解鎖制」</strong>（本月＋下個月免費，NT$49／年解鎖一整年，每年續費一次・不自動扣款）。目前為「{ownerName}」範例畫面。
            </p>
          </div>
          {!lineUser ? (
            <button
              type="button"
              onClick={onLineLogin}
              className="w-full py-3.5 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
            >
              用 LINE 登入・免費看本月＋下個月好日子
            </button>
          ) : savedReports.length > 0 && onSelectReport ? (
            <div className="space-y-1.5">
              {savedReports.map((r) => {
                const clean = r.input.name.replace(/（.*?）|\(.*?\)/g, '').trim() || '善信';
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onSelectReport(r);
                      showToast(`✓ 已切換為「${clean}」的行動月曆`);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] text-xs font-black hover:bg-[#D4AF37]/30 transition"
                  >
                    切換為「{clean}（{r.input.year}/{r.input.month}/{r.input.day}）」的行動月曆 ›
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleOpenCreateProfile}
                className="w-full py-2.5 px-3 rounded-xl bg-white/[0.06] border border-white/15 text-zinc-100 text-xs font-bold hover:bg-white/10 transition flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> 新增另一份生辰命盤
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleOpenCreateProfile}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] font-black text-xs hover:brightness-110 transition shadow-lg"
            >
              輸入我的生辰・免費看本月＋下個月好日子 ›
            </button>
          )}
        </div>
      ) : subStatus === 'free' ? (
        <>
          <div className="space-y-1">
            <span className="inline-block text-[10px] px-2.5 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] font-bold">
              UNLOCK THIS CHART · 1 YEAR
            </span>
            <h2 className="font-serif-tc text-lg font-black text-white">
              解鎖這份命盤的一年行事曆
            </h2>
            <p className="text-[11px] text-[#FFE184] font-bold">
              對象命盤：{chartLabel}
            </p>
            <p className="text-xs font-bold text-[#F3D57C]">
              <span className="line-through text-zinc-400 font-normal mr-1.5">
                原價 NT${CALENDAR_ORIGINAL_PRICE_TWD}／年
              </span>
              {CALENDAR_PRICE_LABEL}
            </p>
            <p className="text-xs text-zinc-200 leading-relaxed">
              購買日起算一整年（今日解鎖可用至{' '}
              <strong className="text-white">
                {formatSlashDate(addOneYearInclusiveYmd(todayYmd))}
              </strong>
              ），僅解鎖這一份命盤的全部好日子與 .ics 匯入（其他命盤維持免費預覽，需各自解鎖）。
            </p>
          </div>

          {!lineUser ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={onLineLogin}
                className="w-full py-3.5 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
              >
                用 LINE 登入後解鎖這份命盤的一年行事曆（NT$49／年）
              </button>
              <p className="text-[11px] text-zinc-300 text-center">
                一次付費僅解鎖這一份命盤一年・每年續費一次・不自動扣款
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                disabled={paying}
                onClick={handleEcpayCheckout}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 disabled:opacity-50 transition"
              >
                {paying ? '正在前往綠界安全結帳頁…' : '解鎖這份命盤的一年行事曆 NT$49／年'}
              </button>
              <p className="text-[11px] text-zinc-300 text-center">
                一次付費僅解鎖這一份命盤一年・每年續費一次・不自動扣款
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="space-y-1">
            <span className="inline-block text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-bold">
              {subStatus === 'grace' ? 'RENEW THIS CHART' : 'ACTIVE · ANNUAL RENEWAL'}
            </span>
            <h2 className="font-serif-tc text-lg font-black text-white">
              {subStatus === 'grace'
                ? '續費恢復這份命盤的行事曆與 .ics 下載'
                : '續費這份命盤的一年行事曆（延長一年）'}
            </h2>
            <p className="text-[11px] text-[#FFE184] font-bold">
              對象命盤：{chartLabel}
            </p>
            <p className="text-xs font-bold text-[#F3D57C]">
              {subStatus === 'grace' && unlockEnd
                ? `原訂閱已於 ${formatSlashDate(unlockEnd)} 到期`
                : unlockEnd
                ? `目前已解鎖至 ${formatSlashDate(unlockEnd)}`
                : ''}
            </p>
            <p className="text-xs text-zinc-200 leading-relaxed">
              {subStatus === 'active'
                ? '提早續費不吃掉天數：續費成功後，這份命盤的到期日將從舊到期日的隔天自動往後延一整年。'
                : '已到期續費將從今日起算一整年，完成付款後立即恢復這份命盤的 .ics 行事曆下載。'}
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={paying}
              onClick={handleEcpayCheckout}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 disabled:opacity-50 transition"
            >
              {paying ? '正在前往綠界安全結帳頁…' : '續費這份命盤的一年行事曆 NT$49／年'}
            </button>
            <p className="text-[11px] text-zinc-300 text-center">
              僅續費這一份命盤・每年續費一次・不自動扣款
            </p>
          </div>
        </>
      )}

      {payError && (
        <p className="text-xs text-rose-300 font-bold text-center">{payError}</p>
      )}

      {!effectiveSample && lineUser && (
        <div className="space-y-3 pt-1">
          <a
            href="https://lin.ee/Y32sNpjt"
            target="_blank"
            rel="noreferrer"
            className="w-full py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-white/10 transition"
          >
            付款有問題？私訊天心仙姑「月曆」協助開通 <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {/* One-Time Unlock Code Form (Validated on Workers + D1, 1 code = 1 chart) */}
          <form
            onSubmit={handleRedeemCode}
            className="pt-3 border-t border-white/10 space-y-2"
          >
            <label className="text-xs text-zinc-200 font-bold flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#F3D57C]" /> 已有解鎖碼？輸入立即解鎖「{ownerName}」一年
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={unlockCode}
                onChange={(e) => {
                  setUnlockCode(e.target.value.toUpperCase());
                  setRedeemMsg(null);
                }}
                placeholder="輸入解鎖碼（如 CAL-XXXXXX）"
                className="flex-1 px-3 py-2.5 rounded-xl bg-black/45 border border-white/20 text-xs text-white font-mono placeholder:text-zinc-400 focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="submit"
                disabled={redeeming}
                className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#170C10] text-xs font-black hover:brightness-110 disabled:opacity-50 shrink-0"
              >
                {redeeming ? '驗證中…' : '套用'}
              </button>
            </div>
            {redeemMsg && (
              <p
                className={`text-xs font-bold flex items-center gap-1 ${
                  redeemMsg.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {redeemMsg.type === 'ok' && <CheckCircle2 className="w-3.5 h-3.5" />}
                {redeemMsg.text}
              </p>
            )}
          </form>
        </div>
      )}
    </section>
  );

  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto shrine-bg border-x border-white/5 pb-16 relative">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 h-14 px-4 bg-[#0B0B0E]/92 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 px-2 py-1.5 -ml-2 rounded-lg text-zinc-200 hover:text-white hover:bg-white/10 text-xs font-medium shrink-0"
        >
          <ArrowLeft className="w-4 h-4" /> 返回
        </button>

        <div className="text-center min-w-0">
          <p className="font-serif-tc text-sm font-black text-white truncate">
            你的行動月曆
          </p>
          <p className="text-[10px] text-[#E8C96D] truncate">
            {ownerName}（{report.input.year}/{report.input.month}/{report.input.day}）· 依節氣換月
          </p>
        </div>

        {effectiveSample ? (
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[10px] font-bold shrink-0">
            範例預覽
          </span>
        ) : subStatus === 'grace' ? (
          <button
            type="button"
            onClick={scrollToUnlock}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C81E3A]/25 border border-[#C81E3A]/55 text-[#FF9BB0] text-[11px] font-bold hover:bg-[#C81E3A]/35 transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" /> 續費
          </button>
        ) : (
          <button
            type="button"
            onClick={handleDownloadIcs}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] text-[11px] font-bold hover:bg-[#D4AF37]/30 transition shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> .ics
          </button>
        )}
      </header>

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1F1722] border border-[#D4AF37]/55 text-xs text-[#F3D57C] shadow-2xl max-w-[90vw] text-center">
          {toast}
        </div>
      )}

      <div className="px-4 pt-5 space-y-4">
        {/* Unlogged LINE Login Card (Matches Step 1 of 終身命盤 — 先登入再填生日) */}
        {!lineUser && (
          <div className="rounded-2xl bg-[#16131E] border border-[#06C755]/45 p-4 space-y-2.5 shadow-lg">
            <p className="text-xs font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 推薦：用 LINE 登入永久保存
            </p>
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              先登入 LINE 即可自動帶入你已儲存的命盤（或建立新命盤），免費看本月＋下個月專屬好日子並下載 .ics，解鎖紀錄也會永久綁定你的帳號。
            </p>
            <button
              type="button"
              onClick={onLineLogin}
              className="w-full py-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
            >
              用 LINE 登入並綁定收藏庫
            </button>
          </div>
        )}

        {/* Sample Preview Banner */}
        {effectiveSample && (
          <div className="rounded-2xl px-3.5 py-2.5 bg-amber-500/15 border border-amber-400/45 text-xs text-amber-100 leading-relaxed">
            <span className="font-black text-[#FFE184]">✦ 範例預覽：</span>
            {!lineUser
              ? `目前下方顯示的是「${ownerName}」的範例畫面；點擊上方按鈕登入 LINE 後，即可選擇已儲存命盤或輸入生辰，免費看本月＋下個月好日子。`
              : `目前顯示的是「${ownerName}」的範例月曆，請選擇下方已儲存命盤或新增生辰，即可免費查看與下載專屬 .ics。`}
          </div>
        )}

        {/* Quick Chart Switcher + Add New Birth Profile (Logged-in users) */}
        {lineUser && !effectiveSample && onSelectReport && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] text-zinc-400 shrink-0">命盤：</span>
            {savedReports.map((r) => {
              const clean = r.input.name.replace(/（.*?）|\(.*?\)/g, '').trim() || '善信';
              const active = r.id === report.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectReport(r)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition shrink-0 ${
                    active
                      ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#FFE184]'
                      : 'bg-white/[0.05] border-white/12 text-zinc-300 hover:border-white/30'
                  }`}
                >
                  {clean}（{r.chart.dayMaster}
                  {r.chart.dayMasterWuxing}）
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleOpenCreateProfile}
              className="px-2.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border border-dashed border-[#D4AF37]/50 text-[#F3D57C] hover:bg-[#D4AF37]/15 transition shrink-0 flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> 新增生辰
            </button>
          </div>
        )}

        {/* Bazi Consistency Summary Card (Exact read from report.chart) */}
        <section className="rounded-2xl p-4 bg-gradient-to-b from-[#1A1322] to-[#121018] border border-[#D4AF37]/35 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#F3D57C] flex items-center gap-1.5">
              <CalendarIcon className="w-4 h-4" /> 目前命盤：{ownerName}（{report.input.year}/{report.input.month}/{report.input.day}）
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-100 font-bold">
              {calendar.dayMaster}
              {calendar.dayMasterWuxing}日主 · {calendar.strength}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-center">
            {[p.hour, p.day, p.month, p.year].map((pillar) => (
              <div
                key={pillar.label}
                className="rounded-xl bg-black/40 border border-white/10 py-2 px-1"
              >
                <p className="text-[10px] text-zinc-400">{pillar.label}</p>
                <p className="font-serif-tc text-base font-black text-white mt-0.5">
                  {pillar.gan}
                  {pillar.zhi}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-white/10 flex-wrap">
            <span className="text-zinc-200">
              喜用神：<strong className="text-[#F3D57C]">{calendar.favorableElements.join('、')}</strong>
            </span>
            <span className="text-zinc-200">
              忌神：<strong className="text-[#FF9BB0]">{calendar.unfavorableElements[0]}</strong>
            </span>
          </div>

          {/* One-time birth correction for unlocked charts (no extra NT$49 charge, audited in D1) */}
          {!effectiveSample && (subStatus === 'active' || subStatus === 'grace') && (
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
              {canEditBirth ? (
                <button
                  type="button"
                  onClick={handleOpenCorrectBirth}
                  className="text-[11px] text-amber-200 hover:text-white font-bold flex items-center gap-1 underline underline-offset-2"
                >
                  <Pencil className="w-3 h-3" /> 生辰填錯？免費修正一次（不需再付費）
                </button>
              ) : (
                <span className="text-[10px] text-zinc-400">
                  ✓ 此命盤已使用過 1 次生辰修正機會
                </span>
              )}
            </div>
          )}
        </section>

        {/* Upgrade CTA for standalone calendar profiles (haven't purchased full 18-page 終身命盤 yet) */}
        {!effectiveSample && !hasFullLifeReport && onUpgradeToLifeReport && (
          <section className="rounded-2xl p-3.5 bg-gradient-to-r from-[#2D101D] to-[#1A1325] border border-[#C81E3A]/45 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-black text-white flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#F3D57C] shrink-0" /> 升級看「{ownerName}」完整終身命盤
              </p>
              <p className="text-[10px] text-zinc-300 leading-snug">
                自動沿用這份生辰免重填 · {lifePrice.shortLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpgradeToLifeReport(report)}
              className="px-3 py-2 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white text-[11px] font-black shrink-0 hover:brightness-110 transition"
            >
              去排命盤 ›
            </button>
          </section>
        )}

        {/* Subscription Status & .ics Download CTA */}
        <section className="rounded-2xl p-4 bg-gradient-to-br from-[#2B111C] via-[#1B121D] to-[#131018] border border-[#C81E3A]/45 space-y-3">
          <div className="space-y-1">
            {subStatus === 'active' && unlockEnd && unlockStart ? (
              <>
                <p className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                  <Unlock className="w-4 h-4" /> 已解鎖至 {formatSlashDate(unlockEnd)}
                </p>
                <p className="text-[11px] text-zinc-200 leading-relaxed">
                  解鎖期間：<strong className="text-white">{formatSlashDate(unlockStart)} ～ {formatSlashDate(unlockEnd)}</strong>
                  ，期間內全部好日子皆可查看並一鍵匯入行事曆。
                </p>
              </>
            ) : subStatus === 'grace' && unlockEnd && unlockStart ? (
              <>
                <p className="text-xs font-black text-[#FF9BB0] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> 已於 {formatSlashDate(unlockEnd)} 到期（30 天寬限期內）
                </p>
                <p className="text-[11px] text-zinc-200 leading-relaxed">
                  寬限期內仍可回看原解鎖期間（{formatSlashDate(unlockStart)} ～ {formatSlashDate(unlockEnd)}）的好日子，但暫停下載新的{' '}
                  <code className="text-[#F3D57C]">.ics</code>；續費後立即恢復下載並自今日起算一整年。
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-black text-[#F3D57C] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> 免費看本月和下個月的好日子
                </p>
                <p className="text-[11px] text-zinc-200 leading-relaxed">
                  目前免費範圍：<strong className="text-white">{formatSlashDate(freePreview.startDate)} ～ {formatSlashDate(freePreview.endDate)}</strong>
                  （依今日日期自動滾動；<span className="line-through text-zinc-400">原價 NT${CALENDAR_ORIGINAL_PRICE_TWD}</span>{' '}
                  <strong className="text-[#F3D57C]">{CALENDAR_PRICE_LABEL}</strong> 解鎖後可看一整年）。
                </p>
              </>
            )}
          </div>

          {subStatus === 'active' && isExpiringSoon && unlockEnd && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-400/50 px-3 py-2.5 text-[11px] text-amber-100 space-y-2">
              <p className="leading-relaxed">
                ⏰ 您的行動月曆將於 <strong className="text-[#FFE184]">{daysRemaining === 0 ? '今天' : `${daysRemaining} 天後`}</strong>（{formatSlashDate(unlockEnd)}）到期。現在續費將從舊到期日隔天往後延一年，不吃掉剩餘天數！
              </p>
              <button
                type="button"
                onClick={scrollToUnlock}
                className="w-full py-2 rounded-lg bg-amber-400 text-[#170C10] font-black text-xs hover:brightness-110 transition"
              >
                前往續費（延長一年・{CALENDAR_PRICE_LABEL}）
              </button>
            </div>
          )}

          {effectiveSample ? (
            <div className="rounded-2xl bg-black/40 border border-[#D4AF37]/40 p-3.5 space-y-2.5">
              {!lineUser ? (
                <>
                  <p className="text-xs font-black text-[#F3D57C]">
                    🔒 登入 LINE 即可免費看你的本月＋下個月好日子
                  </p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    未登入前僅提供林沐晴範例預覽。用 LINE 登入後輸入生辰（或自動帶入您已排過的終身命盤），立即免費看本月與下個月好日子並下載{' '}
                    <code className="text-[#F3D57C]">.ics</code>（解鎖一整年 NT$49／年，每年續費一次・不自動扣款）。
                  </p>
                  <button
                    type="button"
                    onClick={onLineLogin}
                    className="w-full py-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
                  >
                    用 LINE 登入・免費開啟我的行動月曆 ›
                  </button>
                </>
              ) : savedReports.length > 0 && onSelectReport ? (
                <>
                  <p className="text-xs font-black text-[#F3D57C]">
                    👇 請選擇你的個人命盤，或新增一份生辰查看行動月曆
                  </p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    點選下方已儲存命盤，免重填生辰立即開啟本月＋下個月免費好日子與 .ics 下載：
                  </p>
                  <div className="space-y-1.5">
                    {savedReports.map((r) => {
                      const clean = r.input.name.replace(/（.*?）|\(.*?\)/g, '').trim() || '善信';
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            onSelectReport(r);
                            showToast(`✓ 已切換為「${clean}」的行動月曆`);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37]/20 to-[#B68E25]/15 border border-[#D4AF37]/50 hover:border-[#F3D57C] text-left flex items-center justify-between gap-2 transition"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-black text-white truncate">
                              📅 套用「{clean}」的行動月曆
                            </p>
                            <p className="text-[10px] text-zinc-300 mt-0.5">
                              {r.chart.dayMaster}
                              {r.chart.dayMasterWuxing}日主 · {r.input.year}/{r.input.month}/{r.input.day}
                            </p>
                          </div>
                          <span className="text-[11px] font-black text-[#F3D57C] shrink-0">
                            切換並下載 ›
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleOpenCreateProfile}
                      className="w-full py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-zinc-100 text-xs font-bold hover:bg-white/10 transition flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> 新增另一份生辰命盤
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs font-black text-[#F3D57C]">
                    ✨ 只需輸入一次生辰，立即免費看本月＋下個月好日子
                  </p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    不需要先買終身命盤也能直接使用行動月曆！輸入出生資料立即看到你的貴人、進財、桃花日並下載{' '}
                    <code className="text-[#F3D57C]">.ics</code>（解鎖一整年 NT$49／年，每年續費一次・不自動扣款）。
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateProfile}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] font-black text-xs hover:brightness-110 transition shadow-lg"
                  >
                    輸入我的生辰・免費看本月＋下個月好日子 ›
                  </button>
                  {onStartOwnReport && (
                    <button
                      type="button"
                      onClick={onStartOwnReport}
                      className="w-full py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-zinc-200 font-bold text-xs hover:bg-white/10 transition"
                    >
                      或直接排 18 頁終身命盤（{lifePrice.shortLabel}）›
                    </button>
                  )}
                </>
              )}
            </div>
          ) : subStatus === 'grace' ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={scrollToUnlock}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-xs hover:brightness-110 transition shadow-lg flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-4 h-4" /> 立即續費一年・恢復 .ics 下載（{CALENDAR_PRICE_LABEL}）
              </button>
              <p className="text-[10px] text-zinc-300 text-center">
                到期寬限期內暫停下載 .ics，續費後立即開通新的一年（每年續費一次・不自動扣款）
              </p>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] font-black text-xs hover:brightness-110 transition shadow-lg flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                {subStatus === 'active'
                  ? '一鍵下載一年期行動月曆 (.ics)'
                  : '一鍵下載本月＋下個月行事曆 (.ics)'}
              </button>

              <p className="text-[10px] text-zinc-300 leading-relaxed text-center">
                支援 Google 日曆與 Apple 行事曆（全天事件，不含「大事緩一天」避開日，多標籤自動合併為單一事件）
              </p>
            </>
          )}
        </section>

        {/* Single Purchase / Renewal Card placement: right below Free/Grace status card (no duplicate card at bottom!) */}
        {!effectiveSample && subStatus !== 'active' && renderActionCard(true)}

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition shrink-0 ${
                filter === opt.id
                  ? 'bg-[#C81E3A] border-[#FF7A94] text-white'
                  : 'bg-white/[0.05] border-white/12 text-zinc-200 hover:border-white/30'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Rolling Solar-Term Months List */}
        <section className="space-y-3.5">
          {calendar.months.map((m) => {
            const monthAccessible =
              isPaidOrGrace || isMonthInRange(m, accessibleStart, accessibleEnd);

            const visibleLuckyDays = monthAccessible
              ? m.luckyDays.filter((d) => {
                  if (d.dateStr < accessibleStart || d.dateStr > accessibleEnd) return false;
                  if (filter === 'all') return true;
                  if (filter === 'avoid') return false;
                  return d.types.includes(filter);
                })
              : [];

            const visibleAvoidDays = monthAccessible
              ? m.avoidDays.filter((d) => d.dateStr >= accessibleStart && d.dateStr <= accessibleEnd)
              : [];

            const showAvoidList = filter === 'avoid' || Boolean(expandedAvoidMonths[m.index]);

            return (
              <div
                key={`${m.year}-${m.solarTermName}-${m.startDate}`}
                className={`rounded-2xl overflow-hidden border ${
                  monthAccessible
                    ? 'bg-[#15131C] border-[#D4AF37]/30'
                    : 'bg-[#121018] border-white/10'
                }`}
              >
                {/* Month Header */}
                <div className="px-4 py-3 bg-[#1D1726] border-b border-white/10 flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold text-[#F3D57C]">
                        {m.year} 年・{m.solarTermName}換月
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-black/45 text-zinc-200 border border-white/10">
                        {m.ganZhi}月（{m.tenGod}）
                      </span>
                      {m.isPartial && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                          區間內日期
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-300">
                      {formatSlashDate(m.startDate)} ～ {formatSlashDate(m.endDate)}
                    </p>
                  </div>

                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-black shrink-0 border ${
                      m.isFavorable
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37]/55 text-[#FFE184]'
                        : m.isUnfavorable
                        ? 'bg-[#C81E3A]/20 border-[#C81E3A]/50 text-[#FF9BB0]'
                        : 'bg-white/10 border-white/20 text-zinc-100'
                    }`}
                  >
                    {m.keyword}
                  </span>
                </div>

                {monthAccessible ? (
                  <div className="p-4 space-y-3.5">
                    {/* Monthly Focus: 適合做 & 先避開 */}
                    <div className="grid grid-cols-1 gap-2 rounded-xl bg-black/35 border border-white/10 p-3 text-xs">
                      <p className="text-zinc-100 leading-relaxed">
                        <span className="text-emerald-300 font-bold">✦ 適合做：</span>
                        {m.goodFor.join('、')}
                      </p>
                      <p className="text-zinc-200 leading-relaxed">
                        <span className="text-[#FF9BB0] font-bold">✦ 先避開：</span>
                        {m.avoid.join('、')}
                      </p>
                    </div>

                    {/* Lucky Days List */}
                    {filter !== 'avoid' && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold text-[#F3D57C]">
                          本月精選好日子（{visibleLuckyDays.length} 天）
                        </p>
                        {visibleLuckyDays.length === 0 ? (
                          <p className="text-xs text-zinc-400 py-2">
                            此篩選條件下本月無對應日期，可切換上方標籤查看全部好日子。
                          </p>
                        ) : (
                          visibleLuckyDays.map((d) => (
                            <div
                              key={d.dateStr}
                              className="rounded-xl p-3 bg-white/[0.04] border border-white/10 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-sm font-black text-white">
                                    {d.month}/{d.day}
                                  </span>
                                  <span className="text-[11px] text-zinc-300">
                                    週{d.weekday} · {d.ganZhi}日
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 flex-wrap">
                                  {d.labels.map((lb) => (
                                    <span
                                      key={lb}
                                      className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${badgeStyle(lb)}`}
                                    >
                                      {lb}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              <p className="text-xs font-bold text-[#FFE8A3]">{d.goodFor}</p>
                              <p className="text-[11px] text-zinc-300 leading-relaxed">
                                <span className="text-zinc-400">為什麼：</span>
                                {d.reason}
                              </p>
                              {(() => {
                                const xqHints = getCalendarDayXiangqiHints(
                                  d.types,
                                  report.chessLifeChart
                                );
                                if (xqHints.length === 0) return null;
                                return (
                                  <div className="pt-1.5 border-t border-white/10 space-y-1">
                                    {xqHints.map((hint, hi) => (
                                      <p
                                        key={hi}
                                        className="text-[11px] text-[#FFD6E6]/90 leading-relaxed"
                                      >
                                        ♟️ {hint}
                                      </p>
                                    ))}
                                  </div>
                                );
                              })()}
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {/* Avoid Days (Page-only reminder, NEVER exported to .ics) */}
                    {visibleAvoidDays.length > 0 && (
                      <div className="pt-1 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAvoidMonths((prev) => ({
                              ...prev,
                              [m.index]: !prev[m.index],
                            }))
                          }
                          className="w-full flex items-center justify-between py-1.5 text-xs text-[#FF9BB0] font-bold"
                        >
                          <span className="flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            大事緩一天・避開提醒（{visibleAvoidDays.length} 天，不匯入行事曆）
                          </span>
                          {showAvoidList ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>

                        {showAvoidList && (
                          <div className="mt-2 space-y-1.5">
                            {visibleAvoidDays.map((d) => (
                              <div
                                key={d.dateStr}
                                className="rounded-xl p-2.5 bg-[#C81E3A]/10 border border-[#C81E3A]/30 space-y-1"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-mono font-bold text-white">
                                    {d.month}/{d.day}（週{d.weekday} · {d.ganZhi}日）
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/25 text-[#FF9BB0] font-bold">
                                    大事緩一天
                                  </span>
                                </div>
                                <p className="text-[11px] text-zinc-200 leading-relaxed">
                                  {d.reason}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* LOCKED MONTH: Strictly do NOT render day text in DOM! */
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                        還有 {m.luckyDays.length} 個好日子（進財／貴人／桃花）
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        解鎖後可看一整年（<span className="line-through">原價 NT${CALENDAR_ORIGINAL_PRICE_TWD}</span>{' '}
                        <strong className="text-[#F3D57C]">{CALENDAR_PRICE_LABEL}</strong>）
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={scrollToUnlock}
                      className="px-3 py-2 rounded-xl bg-[#C81E3A] text-white text-xs font-bold shrink-0 hover:brightness-110 transition"
                    >
                      去解鎖
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Bottom Action Card: shown ONLY for active (renewal) or sample preview so non-active never duplicates */}
        {(effectiveSample || subStatus === 'active') && renderActionCard(true)}

        {/* Product-bottom FAQ (Same Source of Truth as /faq) */}
        <ProductFaqSection
          title="行動月曆常見問題"
          itemIds={[
            'calendar-howto',
            'calendar-billing',
            'calendar-ics',
            'payment-methods',
            'transfer-fill',
          ]}
          categoryAnchor="calendar"
        />
      </div>

      {/* Standalone Calendar Birth Input / 1-Time Birth Correction Modal */}
      <CalendarBirthModal
        open={birthModalOpen}
        mode={birthModalMode}
        initial={
          birthModalMode === 'correct'
            ? {
                name: ownerName,
                gender: report.input.gender,
                calendarType: report.input.calendarType,
                year: report.input.year,
                month: report.input.month,
                day: report.input.day,
                hour: report.input.hour,
                minute: report.input.minute,
                birthCity: report.input.birthCity,
              }
            : undefined
        }
        submitting={birthModalSaving}
        error={birthModalError}
        onClose={() => setBirthModalOpen(false)}
        onSubmit={handleSubmitBirthModal}
      />
    </div>
  );
};
