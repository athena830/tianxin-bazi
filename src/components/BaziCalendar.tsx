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
  KeyRound,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type { GeneratedReport } from '../types/bazi';
import type { LuckyDayType } from '../types/calendar';
import type { LineUser } from '../lib/auth';
import {
  CALENDAR_ORIGINAL_PRICE_TWD,
  CALENDAR_PRICE_LABEL,
  CALENDAR_TARGET_YEAR,
  FREE_MONTHS,
  calculateBaziCalendar,
  computeFreeWindow,
  isMonthInFreeWindow,
} from '../lib/calendarEngine';
import { fetchCalendarStatus, redeemCalendarUnlockCode } from '../lib/calendarApi';
import { createEcpayOrder, submitEcpayCheckoutForm } from '../lib/payments';
import { downloadIcsFile, generateBaziCalendarIcs } from '../lib/ics';

interface BaziCalendarProps {
  report: GeneratedReport;
  isSample?: boolean;
  savedReports?: GeneratedReport[];
  onSelectReport?: (report: GeneratedReport) => void;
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
  savedReports = [],
  onSelectReport,
  onStartOwnReport,
  lineUser,
  onLineLogin,
  onBack,
}) => {
  const [filter, setFilter] = useState<FilterType>('all');
  const [startedAt, setStartedAt] = useState<string>(() => new Date().toISOString());
  const [unlocked, setUnlocked] = useState(false);
  const [unlockedUntil, setUnlockedUntil] = useState<string | null>(null);
  const [expandedAvoidMonths, setExpandedAvoidMonths] = useState<Record<number, boolean>>({});
  const [unlockCode, setUnlockCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const handleEcpayCheckout = async () => {
    setPayError(null);
    if (!lineUser) {
      onLineLogin();
      return;
    }
    setPaying(true);
    const res = await createEcpayOrder('calendar_2027');
    if (!res.ok || !res.actionUrl || !res.fields) {
      setPaying(false);
      setPayError(res.error || '無法建立綠界訂單，請稍後再試或改用下方私訊解鎖碼');
      return;
    }
    submitEcpayCheckoutForm(res.actionUrl, res.fields);
  };
  const unlockBoxRef = useRef<HTMLDivElement>(null);

  // Clean owner name
  const ownerName = report.input.name
    .replace(/（32顆雙修範例）|（32 顆象棋・雙修範例）|\(32顆雙修範例\)/g, '')
    .trim() || '善信';

  // Pure deterministic calculation from existing report.chart (zero modification to baziEngine!)
  const calendar = useMemo(
    () => calculateBaziCalendar(report.chart, ownerName, CALENDAR_TARGET_YEAR),
    [report.chart, ownerName]
  );

  // Sync free-trial start date & unlock state from D1 (bound to LINE user)
  useEffect(() => {
    let active = true;
    fetchCalendarStatus(CALENDAR_TARGET_YEAR).then((st) => {
      if (!active) return;
      setStartedAt(st.startedAt);
      setUnlocked(st.unlocked);
      setUnlockedUntil(st.unlockedUntil);
    });
    return () => {
      active = false;
    };
  }, [lineUser?.id]);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const { freeRangeStart, freeRangeEnd } = useMemo(
    () => computeFreeWindow(startedAt, CALENDAR_TARGET_YEAR),
    [startedAt]
  );

  // Check if annual unlock expires within 30 days
  const isExpiringSoon = useMemo(() => {
    if (!unlocked || !unlockedUntil) return false;
    const msLeft = new Date(unlockedUntil).getTime() - Date.now();
    return msLeft > 0 && msLeft < 1000 * 60 * 60 * 24 * 30;
  }, [unlocked, unlockedUntil]);

  // Months accessible right now (all 12 if unlocked, otherwise months overlapping the 3-month free window)
  const accessibleMonths = useMemo(() => {
    if (unlocked) return calendar.months;
    return calendar.months.filter((m) => isMonthInFreeWindow(m, freeRangeStart, freeRangeEnd));
  }, [calendar.months, unlocked, freeRangeStart, freeRangeEnd]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleDownloadIcs = () => {
    if (isSample) {
      showToast('此為林沐晴範例月曆，請先切換或排你自己的命盤再下載 .ics');
      return;
    }
    const ics = generateBaziCalendarIcs(calendar, accessibleMonths, {
      freeRangeStart,
      freeRangeEnd,
      unlocked,
    });
    const filename = unlocked
      ? `tianxin-${CALENDAR_TARGET_YEAR}-calendar.ics`
      : `tianxin-${CALENDAR_TARGET_YEAR}-calendar-free${FREE_MONTHS}m.ics`;
    downloadIcsFile(ics, filename);
    showToast(
      unlocked
        ? `✓ 已下載 ${CALENDAR_TARGET_YEAR} 整年行動月曆 (.ics)`
        : `✓ 已下載免費 ${FREE_MONTHS} 個月行動月曆 (.ics)`
    );
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemMsg(null);
    if (!lineUser) {
      setRedeemMsg({
        type: 'err',
        text: '請先登入 LINE 帳號再輸入解鎖碼，解鎖狀態才會永久綁定帳號、換手機也能用。',
      });
      return;
    }
    const cleaned = unlockCode.trim().toUpperCase();
    if (!cleaned) {
      setRedeemMsg({ type: 'err', text: '請輸入天心仙姑提供的解鎖碼' });
      return;
    }
    setRedeeming(true);
    const res = await redeemCalendarUnlockCode(cleaned, CALENDAR_TARGET_YEAR);
    setRedeeming(false);
    if (!res.ok) {
      setRedeemMsg({ type: 'err', text: res.error || '解鎖碼無效或已使用' });
      return;
    }
    setUnlocked(true);
    setUnlockedUntil(res.unlockedUntil || null);
    setUnlockCode('');
    setRedeemMsg({ type: 'ok', text: '✓ 驗證成功！已為您的 LINE 帳號解鎖 2027 整年行動月曆。' });
    showToast('🎉 已解鎖 2027 整年行動月曆！');
  };

  const scrollToUnlock = () => {
    unlockBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const p = report.chart.pillars;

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
            {ownerName} 的 {CALENDAR_TARGET_YEAR} 行動月曆
          </p>
          <p className="text-[10px] text-[#E8C96D]">依節氣換月・貴人／進財／桃花日</p>
        </div>

        {isSample ? (
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[10px] font-bold shrink-0">
            範例預覽
          </span>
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
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1F1722] border border-[#D4AF37]/55 text-xs text-[#F3D57C] shadow-2xl">
          {toast}
        </div>
      )}

      <div className="px-4 pt-5 space-y-4">
        {/* Sample Preview Banner */}
        {isSample && (
          <div className="rounded-2xl px-3.5 py-2.5 bg-amber-500/15 border border-amber-400/45 text-xs text-amber-100 leading-relaxed">
            <span className="font-black text-[#FFE184]">✦ 範例預覽：</span>
            目前顯示的是「{ownerName}」的範例月曆，僅供預覽版面與好日子解析；下載專屬 <code className="text-[#FFE184]">.ics</code> 需先選擇或排你自己的命盤。
          </div>
        )}

        {/* Quick Chart Switcher when user has multiple real reports */}
        {!isSample && savedReports.length > 1 && onSelectReport && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] text-zinc-400 shrink-0">切換命盤：</span>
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
          </div>
        )}

        {/* Bazi Consistency Summary Card (Exact read from report.chart) */}
        <section className="rounded-2xl p-4 bg-gradient-to-b from-[#1A1322] to-[#121018] border border-[#D4AF37]/35 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#F3D57C] flex items-center gap-1.5">
              <CalendarIcon className="w-4 h-4" /> 沿用本命八字排盤（無須重填）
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
        </section>

        {/* Free 3-Month / Unlocked Status & .ics Download CTA */}
        <section className="rounded-2xl p-4 bg-gradient-to-br from-[#2B111C] via-[#1B121D] to-[#131018] border border-[#C81E3A]/45 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              {unlocked ? (
                <>
                  <p className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                    <Unlock className="w-4 h-4" /> 已解鎖 {CALENDAR_TARGET_YEAR} 整年行動月曆
                  </p>
                  <p className="text-[11px] text-zinc-200">
                    完整 {calendar.months.length} 個節氣月（一路涵蓋至 {CALENDAR_TARGET_YEAR + 1}/02/03 立春前）與全年好日子皆已開放，可一鍵匯入行事曆。
                    {unlockedUntil && `（有效至 ${formatSlashDate(unlockedUntil.slice(0, 10))}）`}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-black text-[#F3D57C] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" /> 免費贈送前 {FREE_MONTHS} 個月完整可用
                  </p>
                  <p className="text-[11px] text-zinc-200 leading-relaxed">
                    免費範圍：<strong className="text-white">{formatSlashDate(freeRangeStart)} ～ {formatSlashDate(freeRangeEnd)}</strong>
                    （免費 {FREE_MONTHS} 個月全部好日子與 .ics 匯入皆開放；整年 <span className="line-through text-zinc-400">原價 NT${CALENDAR_ORIGINAL_PRICE_TWD}</span>{' '}
                    <strong className="text-[#F3D57C]">{CALENDAR_PRICE_LABEL}</strong> 解鎖）。
                  </p>
                </>
              )}
            </div>
          </div>

          {isExpiringSoon && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-400/45 px-3 py-2 text-[11px] text-amber-200">
              ⏰ 您的年費解鎖將於 30 天內到期，屆時可於本頁續訂下一年度行動月曆。
            </div>
          )}

          {isSample ? (
            <div className="rounded-2xl bg-black/40 border border-[#D4AF37]/40 p-3.5 space-y-2.5">
              {savedReports.length > 0 && onSelectReport ? (
                <>
                  <p className="text-xs font-black text-[#F3D57C]">
                    👇 請先選擇你的個人命盤，才能下載專屬 .ics 行事曆
                  </p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    範例月曆不可下載。點選下方收藏庫中的命盤，立即切換成該命盤的 2027 行動月曆並免費下載前 {FREE_MONTHS} 個月：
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
                            showToast(`✓ 已切換為「${clean}」的 2027 行動月曆`);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37]/20 to-[#B68E25]/15 border border-[#D4AF37]/50 hover:border-[#F3D57C] text-left flex items-center justify-between gap-2 transition"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-black text-white truncate">
                              📅 套用「{clean}」的 2027 行動月曆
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
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs font-black text-[#F3D57C]">
                    🔒 範例月曆不提供下載・請先排你的專屬命盤
                  </p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    每個人的貴人日、進財日與桃花日皆依出生八字精算，排完你自己的命書即可免費下載前 {FREE_MONTHS} 個月專屬 <code className="text-[#F3D57C]">.ics</code> 行事曆。
                  </p>
                  {onStartOwnReport && (
                    <button
                      type="button"
                      onClick={onStartOwnReport}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-xs hover:brightness-110 transition shadow-lg"
                    >
                      立即排我的命書・領免費 {FREE_MONTHS} 個月行動月曆 ›
                    </button>
                  )}
                  {!lineUser && (
                    <button
                      type="button"
                      onClick={onLineLogin}
                      className="w-full py-2.5 rounded-xl bg-[#06C755]/20 border border-[#06C755]/50 text-[#7CF0A6] font-bold text-xs hover:bg-[#06C755]/30 transition"
                    >
                      已有命盤？用 LINE 登入載入個人收藏庫
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] font-black text-xs hover:brightness-110 transition shadow-lg flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                {unlocked
                  ? `一鍵下載 ${CALENDAR_TARGET_YEAR} 整年行事曆 (.ics)`
                  : `一鍵下載免費 ${FREE_MONTHS} 個月行事曆 (.ics)`}
              </button>

              <p className="text-[10px] text-zinc-300 leading-relaxed text-center">
                支援 Google 日曆與 Apple 行事曆（全天事件，不含「大事緩一天」避開日，多標籤自動合併為單一事件）
              </p>
            </>
          )}
        </section>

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

        {/* 12 Solar-Term Months List */}
        <section className="space-y-3.5">
          {calendar.months.map((m) => {
            const monthAccessible =
              unlocked || isMonthInFreeWindow(m, freeRangeStart, freeRangeEnd);

            // When in free window, show only days inside [freeRangeStart, freeRangeEnd]
            const visibleLuckyDays = monthAccessible
              ? m.luckyDays.filter((d) => {
                  if (!unlocked && (d.dateStr < freeRangeStart || d.dateStr > freeRangeEnd)) {
                    return false;
                  }
                  if (filter === 'all') return true;
                  if (filter === 'avoid') return false;
                  return d.types.includes(filter);
                })
              : [];

            const visibleAvoidDays = monthAccessible
              ? m.avoidDays.filter((d) => {
                  if (!unlocked && (d.dateStr < freeRangeStart || d.dateStr > freeRangeEnd)) {
                    return false;
                  }
                  return true;
                })
              : [];

            const showAvoidList = filter === 'avoid' || Boolean(expandedAvoidMonths[m.index]);

            return (
              <div
                key={m.index}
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
                        {m.index <= 12
                          ? `第 ${m.index} 月 · ${m.solarTermName}換月`
                          : `${CALENDAR_TARGET_YEAR + 1} 年 1 月（跨年立春前）· ${m.solarTermName}換月`}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-black/45 text-zinc-200 border border-white/10">
                        {m.ganZhi}月（{m.tenGod}）
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-300">
                      {formatSlashDate(m.startDate)} ～ {formatSlashDate(m.endDate)}
                    </p>
                  </div>

                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-black shrink-0 border ${
                      m.isFavorable
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#FFE184]'
                        : m.isUnfavorable
                        ? 'bg-[#C81E3A]/20 border-[#C81E3A]/45 text-[#FF9BB0]'
                        : 'bg-white/10 border-white/20 text-zinc-100'
                    }`}
                  >
                    {m.keyword}
                  </span>
                </div>

                {/* Unlocked / Free Month Body */}
                {monthAccessible ? (
                  <div className="p-4 space-y-3.5">
                    {/* Monthly GoodFor & Avoid */}
                    <div className="grid grid-cols-1 gap-2 text-xs">
                      <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2">
                        <span className="text-emerald-300 font-bold">✦ 適合做：</span>
                        <span className="text-zinc-100">{m.goodFor.join('、')}</span>
                      </div>
                      <div className="rounded-xl bg-[#C81E3A]/10 border border-[#C81E3A]/30 px-3 py-2">
                        <span className="text-[#FF9BB0] font-bold">✕ 先避開：</span>
                        <span className="text-zinc-100">{m.avoid.join('、')}</span>
                      </div>
                    </div>

                    {/* Lucky Days List */}
                    {filter !== 'avoid' && (
                      <div className="space-y-2">
                        {visibleLuckyDays.length === 0 ? (
                          <p className="text-xs text-zinc-300 text-center py-2">
                            本月在此分類下沒有特別標記的日子
                          </p>
                        ) : (
                          visibleLuckyDays.map((d) => (
                            <div
                              key={d.dateStr}
                              className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-sm font-black text-white">
                                    {d.month}/{d.day}
                                  </span>
                                  <span className="text-[11px] text-zinc-300">
                                    （週{d.weekday} · {d.ganZhi}日）
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 flex-wrap">
                                  {d.labels.map((lb) => (
                                    <span
                                      key={lb}
                                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${badgeStyle(
                                        lb
                                      )}`}
                                    >
                                      {lb}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              <p className="text-xs text-zinc-100 leading-relaxed">
                                <span className="text-[#F3D57C] font-bold">適合：</span>
                                {d.goodFor}
                              </p>
                              <p className="text-[11px] text-zinc-300 leading-relaxed">
                                <span className="text-sky-300 font-bold">為什麼：</span>
                                {d.reason}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {/* Avoid Days Reminder (Page-only, never exported to .ics) */}
                    {visibleAvoidDays.length > 0 && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAvoidMonths((prev) => ({
                              ...prev,
                              [m.index]: !prev[m.index],
                            }))
                          }
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] text-zinc-200 hover:bg-white/[0.08] transition"
                        >
                          <span className="flex items-center gap-1.5 font-bold text-[#FF9BB0]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            本月「大事緩一天」提醒（{visibleAvoidDays.length} 天，不匯入行事曆）
                          </span>
                          {showAvoidList ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>

                        {showAvoidList && (
                          <div className="mt-2 space-y-2">
                            {visibleAvoidDays.map((ad) => (
                              <div
                                key={ad.dateStr}
                                className="rounded-xl bg-[#241219] border border-[#C81E3A]/35 p-3 space-y-1 text-xs"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-white">
                                    {ad.month}/{ad.day}（週{ad.weekday} · {ad.ganZhi}日）
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/25 text-[#FF9BB0] font-bold">
                                    大事緩一天
                                  </span>
                                </div>
                                <p className="text-[11px] text-zinc-200 leading-relaxed">
                                  {ad.goodFor}
                                </p>
                                <p className="text-[11px] text-zinc-300 leading-relaxed">
                                  <span className="text-[#FF9BB0] font-bold">為什麼：</span>
                                  {ad.reason}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* LOCKED MONTH — Never renders actual day list text in DOM! */
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                        還有 <span className="text-[#F3D57C]">{m.luckyDays.length}</span> 個好日子（進財／貴人／桃花）
                      </p>
                      <p className="text-[11px] text-zinc-300">
                        整年 <span className="line-through text-zinc-400">原價 NT${CALENDAR_ORIGINAL_PRICE_TWD}</span>{' '}
                        <strong className="text-[#F3D57C]">{CALENDAR_PRICE_LABEL}</strong> 解鎖全年完整好日子（一路至 {CALENDAR_TARGET_YEAR + 1}/02/03 立春前）與 .ics 匯入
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

        {/* Annual Unlock & One-Time Code Card (Shown when locked) */}
        {!unlocked && (
          <section
            ref={unlockBoxRef}
            className="rounded-3xl p-5 bg-gradient-to-b from-[#2B121D] via-[#18121E] to-[#121018] border border-[#D4AF37]/50 space-y-4 shadow-2xl"
          >
            <div className="space-y-1">
              <span className="inline-block text-[10px] px-2.5 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] font-bold">
                UNLOCK FULL YEAR · {CALENDAR_TARGET_YEAR}
              </span>
              <h2 className="font-serif-tc text-lg font-black text-white">
                解鎖 {CALENDAR_TARGET_YEAR} 整年行動月曆
              </h2>
              <p className="text-xs font-bold text-[#F3D57C]">
                <span className="line-through text-zinc-400 font-normal mr-1.5">
                  原價 NT${CALENDAR_ORIGINAL_PRICE_TWD}／年
                </span>
                {CALENDAR_PRICE_LABEL}
              </p>
              <p className="text-xs text-zinc-200 leading-relaxed">
                一次解鎖完整 {calendar.months.length} 個節氣月重點（涵蓋 {CALENDAR_TARGET_YEAR}/01/05 至 {CALENDAR_TARGET_YEAR + 1}/02/03 立春前）、全年 {calendar.allLuckyDays.length} 個好日子（含「為什麼」解析）與整年 .ics 一鍵匯入，綁定 LINE 帳號換手機也能隨時下載。
              </p>
            </div>

            {!lineUser ? (
              <div className="space-y-2">
                <p className="text-xs text-[#7CF0A6] font-medium">
                  請先登入 LINE 帳號，解鎖狀態將永久綁定於您的專屬帳號：
                </p>
                <button
                  type="button"
                  onClick={onLineLogin}
                  className="w-full py-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
                >
                  用 LINE 登入後解鎖整年（{CALENDAR_PRICE_LABEL}）
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={paying}
                  onClick={handleEcpayCheckout}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 disabled:opacity-50 transition"
                >
                  {paying ? '正在前往綠界安全結帳頁…' : `整年 ${CALENDAR_PRICE_LABEL} 立即前往綠界付款`}
                </button>

                {payError && (
                  <p className="text-xs text-rose-300 font-bold text-center">{payError}</p>
                )}

                <a
                  href="https://lin.ee/Y32sNpjt"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-white/10 transition"
                >
                  付款有問題？私訊天心仙姑「月曆」協助開通 <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {/* One-Time Unlock Code Form (Validated on Workers + D1, 1 code = 1 LINE account) */}
                <form
                  onSubmit={handleRedeemCode}
                  className="pt-3 border-t border-white/10 space-y-2"
                >
                  <label className="text-xs text-zinc-200 font-bold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#F3D57C]" /> 已有解鎖碼？輸入立即開通整年
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={unlockCode}
                      onChange={(e) => {
                        setUnlockCode(e.target.value.toUpperCase());
                        setRedeemMsg(null);
                      }}
                      placeholder="輸入解鎖碼（如 CAL27-XXXXXX）"
                      className="flex-1 px-3 py-2.5 rounded-xl bg-black/45 border border-white/20 text-xs text-white font-mono placeholder:text-zinc-400 focus:outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="submit"
                      disabled={redeeming}
                      className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#170C10] text-xs font-black hover:brightness-110 disabled:opacity-50 shrink-0"
                    >
                      {redeeming ? '驗證中…' : '解鎖'}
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
        )}
      </div>
    </div>
  );
};
