/// <reference types="vite/client" />
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { GeneratedReport } from '../types/bazi';
import type { LineUser } from '../lib/auth';
import {
  draw5QuickPieces,
  POSITION_LABELS,
  type ChessPiece,
} from '../lib/chessEngine';
import {
  generateLoveFullReading,
  generateLovePreview,
  type LoveSectionBlock,
} from '../lib/loveEngine';
import { fetchLoveStatus, lockPeachPieces, redeemLoveUnlockCode } from '../lib/loveApi';
import {
  CALENDAR_PRODUCT_PRICING,
  LOVE_PRODUCT_PRICING,
} from '../lib/pricing';
import { createEcpayOrder, submitEcpayCheckoutForm } from '../lib/payments';
import {
  correctCalendarProfileBirth,
  createCalendarProfile,
  type CalendarBirthProfile,
} from '../lib/calendarApi';
import {
  CalendarBirthModal,
  type CalendarBirthFormValue,
} from './CalendarBirthModal';
import { calculateBaziChart } from '../lib/baziEngine';
import {
  calculateBaziCalendarForRange,
  getFreePreviewRange,
} from '../lib/calendarEngine';
import { SiteFooter, type LegalRoute } from './SiteFooter';
import { ProductFaqSection } from './FaqPage';

type DevPreviewStep =
  | 'real'
  | 'unlogged'
  | 'birth_empty'
  | 'free_preview'
  | 'draw_peach'
  | 'full_reading';

interface LovePageProps {
  chart: GeneratedReport;
  isSample?: boolean;
  autoOpenBirthForm?: boolean;
  savedCharts: GeneratedReport[];
  hasFullLifeReport?: boolean;
  lineUser: LineUser | null;
  onLineLogin: () => void;
  onSelectChart: (chart: GeneratedReport) => void;
  onProfileCreated: (profile: CalendarBirthProfile) => void;
  onBirthCorrected: (chartId: string, updated: CalendarBirthFormValue) => void;
  onOpenActionCalendar: (chart: GeneratedReport) => void;
  onNavigateLegal: (route: LegalRoute) => void;
  onBack: () => void;
}

/** Full-bleed dark crimson-gold cloth banner held by 天使仙仙 & 惡魔姑姑 with 2-line headline centered on the ivory cloth */
const LoveClothBanner: React.FC<{ line1: string; line2: string }> = ({ line1, line2 }) => (
  <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden shadow-xl border border-[#D4AF37]/40 bg-[#140C12]">
    <img
      src="/images/love-banner.jpg"
      alt="天使仙仙與惡魔姑姑拉布條"
      className="w-full h-full object-cover"
    />
    {/* Text sits strictly inside the central blank ivory cloth zone (58%–81% height, 28%–72% width), always 2 crisp lines */}
    <div className="absolute left-[28%] right-[28%] top-[58%] bottom-[19%] flex flex-col items-center justify-center text-center overflow-hidden">
      <p className="font-serif-tc text-[clamp(9px,2.55vw,11px)] font-black text-[#2C141A] leading-[1.3] tracking-tight whitespace-nowrap">
        {line1}
      </p>
      <p className="font-serif-tc text-[clamp(9px,2.55vw,11px)] font-black text-[#A81430] leading-[1.3] tracking-tight whitespace-nowrap mt-0.5">
        {line2}
      </p>
    </div>
  </div>
);

/** Fixed 3-layer Dual-Voice + Chart card: 天使仙仙說 -> 惡魔姑姑說 -> 命盤怎麼說 (Crimson-Gold Mystical Theme) */
const LoveSectionCard: React.FC<{ section: LoveSectionBlock }> = ({ section }) => (
  <section className="rounded-3xl bg-gradient-to-b from-[#1A1219] to-[#120E14] border border-[#D4AF37]/30 p-4 sm:p-5 space-y-3.5 shadow-2xl">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#C81E3A]/25 border border-[#C81E3A]/45 text-[#FF9BB0]">
        {section.badge}
      </span>
      <h2 className="font-serif-tc text-lg font-black text-white flex-1">
        {section.title}
      </h2>
    </div>

    {/* Layer 1: 天使仙仙說 */}
    <div className="flex items-start gap-2.5 rounded-2xl bg-[#241C14]/90 border border-[#D4AF37]/45 p-3">
      <img
        src="/images/angel-xianxian.jpg"
        alt="天使仙仙"
        className="w-11 h-11 rounded-full object-cover object-top border-2 border-[#F3D57C] shrink-0 shadow-md"
      />
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-black text-[#F3D57C]">👼 天使仙仙說</p>
        <p className="text-sm text-[#FFF3DB] leading-relaxed font-medium">
          「{section.angelSays}」
        </p>
      </div>
    </div>

    {/* Layer 2: 惡魔姑姑說 */}
    <div className="flex items-start gap-2.5 rounded-2xl bg-[#27111A]/90 border border-[#C81E3A]/55 p-3.5">
      <img
        src="/images/devil-gugu.jpg"
        alt="惡魔姑姑"
        className="w-11 h-11 rounded-full object-cover object-top border-2 border-[#FF5C85] shrink-0 shadow-md"
      />
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-black text-[#FF8CA6]">😈 惡魔姑姑說</p>
        <p className="text-sm text-[#FFE5EC] leading-relaxed font-medium">
          「{section.devilSays}」
        </p>
      </div>
    </div>

    {/* Layer 3: 命盤怎麼說 */}
    <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-3">
      <p className="text-xs font-black text-[#F3D57C] tracking-wider flex items-center gap-1">
        <Sparkles className="w-3.5 h-3.5 text-[#FF7A9C]" /> 命盤怎麼說
      </p>
      <p className="text-sm text-zinc-100 leading-relaxed whitespace-pre-line">
        {section.chartSays}
      </p>
      {section.highlights.length > 0 && (
        <ul className="space-y-2 pt-2.5 border-t border-white/10">
          {section.highlights.map((h, i) => (
            <li
              key={i}
              className="text-xs text-zinc-200 leading-relaxed flex items-start gap-1.5"
            >
              <span className="text-[#F3D57C] font-bold shrink-0">✦</span>
              <span>{h}</span>
            </li>
          ))}
        </ul>
      )}
    </div>

    {/* Dedicated Iceberg Callout Card (matching 終身命盤 冰山下理論視覺風格) */}
    {section.icebergBody && (
      <div className="rounded-2xl bg-gradient-to-b from-[#0E1E2B] to-[#0B141D] border border-sky-400/40 p-4 space-y-2 shadow-lg">
        <p className="text-xs font-black text-sky-300 tracking-wider">
          {section.icebergTitle || '🧊 冰山下的真正問題'}
        </p>
        <p className="text-sm text-sky-100/95 leading-relaxed whitespace-pre-line">
          {section.icebergBody}
        </p>
      </div>
    )}

    {/* Pull Banner at bottom of every section */}
    <LoveClothBanner line1={section.bannerLine1} line2={section.bannerLine2} />
  </section>
);

export const LovePage: React.FC<LovePageProps> = ({
  chart,
  isSample = false,
  autoOpenBirthForm = false,
  savedCharts,
  hasFullLifeReport = false,
  lineUser,
  onLineLogin,
  onSelectChart,
  onProfileCreated,
  onBirthCorrected,
  onOpenActionCalendar,
  onNavigateLegal,
  onBack,
}) => {
  // DEV-only local preview switcher (auto-stripped in production builds by Vite)
  const isDev = import.meta.env.DEV;
  const [devStep, setDevStep] = useState<DevPreviewStep>('real');
  const [devCustomChart, setDevCustomChart] = useState<GeneratedReport | null>(null);
  const [devLockedPeach, setDevLockedPeach] = useState<ChessPiece[] | null>(null);

  const isDevSim = isDev && devStep !== 'real';
  const activeChart = isDevSim && devCustomChart ? devCustomChart : chart;
  const effectiveLineUser: LineUser | null = isDevSim
    ? devStep === 'unlogged'
      ? null
      : ({ id: 'dev-preview-user', displayName: '本機預覽模式' } as LineUser)
    : lineUser;
  const effectiveSample = isDevSim
    ? devStep === 'unlogged' || devStep === 'birth_empty'
    : isSample || !effectiveLineUser;

  const cleanName =
    activeChart.input.name.replace(/（[^）]*範例）|\([^)]*範例\)/g, '').trim() || '善信';

  const [unlocked, setUnlocked] = useState(false);
  const [peachPieces, setPeachPieces] = useState<ChessPiece[] | null>(null);
  const [peachSource, setPeachSource] = useState<'love' | 'lifetime' | null>(null);
  const [birthEditCount, setBirthEditCount] = useState(0);
  const [canEditBirth, setCanEditBirth] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(Boolean(lineUser && !isSample));
  const [statusLoaded, setStatusLoaded] = useState(!lineUser || Boolean(isSample));

  // Payment & single-use unlock code state
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [unlockCode, setUnlockCode] = useState('');
  const [redeemingCode, setRedeemingCode] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // 5-piece Peach Blossom draw ritual (only AFTER paid unlock if no locked peach pieces exist yet)
  const [draftDeck5, setDraftDeck5] = useState<ChessPiece[]>(() => draw5QuickPieces());
  const [revealedCount, setRevealedCount] = useState(0);
  const [lockingPeach, setLockingPeach] = useState(false);
  const [peachError, setPeachError] = useState<string | null>(null);

  // Paginated full-reading state (6 pages + Table of Contents, matching 終身命盤 reader UX)
  const [readingPage, setReadingPage] = useState(0);
  const [tocOpen, setTocOpen] = useState(false);

  // Birth input / 1-time correction modal
  const [birthModalOpen, setBirthModalOpen] = useState(false);
  const [birthModalMode, setBirthModalMode] = useState<'create' | 'correct'>('create');
  const [birthModalSaving, setBirthModalSaving] = useState(false);
  const [birthModalError, setBirthModalError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    if (autoOpenBirthForm && lineUser && effectiveSample) {
      setBirthModalMode('create');
      setBirthModalError(null);
      setBirthModalOpen(true);
    }
  }, [autoOpenBirthForm, lineUser, effectiveSample]);

  // Fetch authoritative D1 Love unlock + locked 5-piece Peach Blossom status for this chart_id
  useEffect(() => {
    setPayError(null);
    setPeachError(null);
    setRevealedCount(0);
    setDraftDeck5(draw5QuickPieces());

    if (!lineUser || effectiveSample) {
      setUnlocked(false);
      setPeachPieces(null);
      setPeachSource(null);
      setBirthEditCount(0);
      setCanEditBirth(false);
      setLoadingStatus(false);
      setStatusLoaded(true);
      return;
    }

    let active = true;
    setLoadingStatus(true);
    setStatusLoaded(false);
    fetchLoveStatus(chart.id).then((res) => {
      if (!active) return;
      setUnlocked(Boolean(res.unlocked));
      setPeachPieces(res.peachPieces && res.peachPieces.length === 5 ? res.peachPieces : null);
      setPeachSource(res.peachSource || null);
      setBirthEditCount(res.birthEditCount || 0);
      setCanEditBirth(Boolean(res.canEditBirth));
      setLoadingStatus(false);
      setStatusLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [chart.id, lineUser?.id, effectiveSample]);

  const isStatusPending = Boolean(
    effectiveLineUser && !effectiveSample && !isDevSim && (loadingStatus || !statusLoaded)
  );

  const effectiveUnlocked = isDevSim
    ? devStep === 'draw_peach' || devStep === 'full_reading'
    : unlocked;
  const effectivePeachPieces = isDevSim
    ? devStep === 'full_reading'
      ? devLockedPeach || draftDeck5
      : null
    : peachPieces;
  const effectiveCanEditBirth = isDevSim
    ? devStep === 'full_reading' && birthEditCount === 0
    : canEditBirth;

  const preview = useMemo(
    () => generateLovePreview(activeChart.input, activeChart.chart),
    [activeChart.input, activeChart.chart]
  );

  const fullReading = useMemo(() => {
    if (!effectiveUnlocked || !effectivePeachPieces || effectivePeachPieces.length !== 5) return null;
    return generateLoveFullReading(activeChart.input, activeChart.chart, effectivePeachPieces);
  }, [effectiveUnlocked, effectivePeachPieces, activeChart.input, activeChart.chart]);

  // Real current-month Peach Blossom days from calendarEngine (consistent with Action Calendar)
  const currentMonthPeachInfo = useMemo(() => {
    if (!effectiveUnlocked) return null;
    const freeRange = getFreePreviewRange();
    const cal = calculateBaziCalendarForRange(
      activeChart.chart,
      cleanName,
      freeRange.startDate,
      freeRange.endDate
    );
    const curMonth = cal.months[0];
    if (!curMonth) return null;
    const peachDays = curMonth.luckyDays.filter((d) => d.types.includes('peach'));
    return {
      solarTermName: curMonth.solarTermName,
      startDate: curMonth.startDate,
      endDate: curMonth.endDate,
      peachDays,
    };
  }, [effectiveUnlocked, activeChart.chart, cleanName]);

  const LOVE_BOOK_CHAPTERS = [
    { page: 0, label: '01', title: '封面' },
    { page: 1, label: '02', title: '專屬桃花格總覽' },
    { page: 2, label: '03', title: '你在愛裡的樣子' },
    { page: 3, label: '04', title: '正緣檔案' },
    { page: 4, label: '05', title: '正緣時間' },
    { page: 5, label: '06', title: '避雷指南' },
    { page: 6, label: '07', title: '行動清單與本月桃花日' },
  ] as const;

  const isFullBookMode = Boolean(
    effectiveLineUser && !effectiveSample && effectiveUnlocked && fullReading && effectivePeachPieces
  );

  const goToReadingPage = (nextPage: number) => {
    const clamped = Math.max(0, Math.min(LOVE_BOOK_CHAPTERS.length - 1, nextPage));
    setReadingPage(clamped);
    setTocOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRedeemLoveCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemMsg(null);
    if (!effectiveLineUser) {
      setRedeemMsg({ type: 'err', text: '請先登入 LINE 帳號再輸入解鎖碼' });
      return;
    }
    if (effectiveSample) {
      setRedeemMsg({ type: 'err', text: '範例命盤不可套用解鎖碼，請先建立您自己的生辰' });
      return;
    }
    const cleaned = unlockCode.trim().toUpperCase();
    if (!cleaned) {
      setRedeemMsg({ type: 'err', text: '請輸入天心仙姑提供的解鎖碼' });
      return;
    }
    if (isDevSim) {
      setUnlockCode('');
      setRevealedCount(0);
      setDraftDeck5(draw5QuickPieces());
      setDevStep('draw_peach');
      showToast('✓（本機預覽）解鎖碼驗證成功！請抽出你的桃花格');
      return;
    }
    setRedeemingCode(true);
    const chartLabel = `${cleanName}（${activeChart.input.year}/${activeChart.input.month}/${activeChart.input.day}）`;
    const res = await redeemLoveUnlockCode(cleaned, activeChart.id, chartLabel);
    setRedeemingCode(false);
    if (!res.ok) {
      setRedeemMsg({ type: 'err', text: res.error || '解鎖碼無效或已使用' });
      return;
    }
    setUnlockCode('');
    const latest = await fetchLoveStatus(activeChart.id);
    setUnlocked(Boolean(latest.unlocked));
    setPeachPieces(latest.peachPieces && latest.peachPieces.length === 5 ? latest.peachPieces : null);
    setPeachSource(latest.peachSource || null);
    setBirthEditCount(latest.birthEditCount || 0);
    setCanEditBirth(Boolean(latest.canEditBirth));
    setReadingPage(0);
    showToast('✓ 解鎖成功！感情正緣已永久綁定於這份命盤');
  };

  const handleCheckoutLove = async () => {
    setPayError(null);
    if (!effectiveLineUser) {
      if (isDev) {
        setDevStep('birth_empty');
        setBirthModalMode('create');
        setBirthModalError(null);
        setBirthModalOpen(true);
        showToast('（本機預覽）已模擬 LINE 登入，請填寫生辰');
        return;
      }
      onLineLogin();
      return;
    }
    if (effectiveSample) {
      setBirthModalMode('create');
      setBirthModalError(null);
      setBirthModalOpen(true);
      return;
    }
    if (isDevSim) {
      setRevealedCount(0);
      setDraftDeck5(draw5QuickPieces());
      setDevStep('draw_peach');
      showToast('（本機預覽）已模擬綠界付款成功，請依序翻開 5 顆桃花格象棋');
      return;
    }
    setPaying(true);
    const res = await createEcpayOrder('love_report', undefined, {
      chartId: activeChart.id,
      chartLabel: `${cleanName}（${activeChart.input.year}/${activeChart.input.month}/${activeChart.input.day}）`,
    });
    if (!res.ok || !res.actionUrl || !res.fields) {
      setPaying(false);
      setPayError(res.error || '無法建立綠界訂單，請稍後再試');
      return;
    }
    submitEcpayCheckoutForm(res.actionUrl, res.fields);
  };

  const handleRevealPeachSlot = (posIdx: number) => {
    if (posIdx !== revealedCount || lockingPeach) return;
    setRevealedCount(posIdx + 1);
  };

  const handleConfirmLockPeach = async () => {
    if (revealedCount < 5 || lockingPeach) return;
    if (isDevSim) {
      setDevLockedPeach(draftDeck5);
      setPeachSource('love');
      setDevStep('full_reading');
      showToast('🌸（本機預覽）桃花格已鎖定，感情正緣完整版已展開！');
      return;
    }
    setLockingPeach(true);
    setPeachError(null);
    const res = await lockPeachPieces(activeChart.id, draftDeck5, 'love');
    setLockingPeach(false);
    if (!res.ok || !res.peachPieces) {
      setPeachError(res.error || '鎖定桃花格失敗，請稍後再試');
      return;
    }
    setPeachPieces(res.peachPieces);
    setPeachSource(res.peachSource || 'love');
    showToast('🌸 桃花格已永久鎖定，感情正緣完整版已為你展開！');
  };

  const handleSubmitBirthModal = async (val: CalendarBirthFormValue) => {
    setBirthModalError(null);
    if (!effectiveLineUser) {
      onLineLogin();
      return;
    }
    if (isDevSim) {
      try {
        const nextInput = { ...activeChart.input, ...val };
        const nextChart = calculateBaziChart(nextInput);
        setDevCustomChart({
          ...activeChart,
          id: activeChart.id || 'dev-love-chart',
          input: nextInput,
          chart: nextChart,
        });
        setBirthModalOpen(false);
        if (birthModalMode === 'correct') {
          setBirthEditCount(1);
          showToast('✓（本機預覽）已完成生辰修正並重算八字（桃花格維持不變）');
        } else {
          setDevStep('free_preview');
          showToast(`🌸（本機預覽）已為「${val.name}」算好免費感情預覽`);
        }
      } catch (e) {
        setBirthModalError(e instanceof Error ? e.message : '生辰日期格式錯誤');
      }
      return;
    }
    setBirthModalSaving(true);
    if (birthModalMode === 'create') {
      const res = await createCalendarProfile(val);
      setBirthModalSaving(false);
      if (!res.ok) {
        if (res.duplicateChartId) {
          const existing = savedCharts.find((c) => c.id === res.duplicateChartId);
          if (existing) {
            onSelectChart(existing);
            setBirthModalOpen(false);
            showToast(`已切換回您既有命盤「${existing.input.name}」`);
            return;
          }
        }
        setBirthModalError(res.error || '建立命盤失敗，請稍後再試');
        return;
      }
      if (res.profile) {
        onProfileCreated(res.profile);
        setBirthModalOpen(false);
        showToast(`🌸 已為「${res.profile.name}」建立生辰，請先查看免費感情預覽`);
      }
      return;
    }

    // 1-time birth correction after paid unlock (does NOT re-draw locked Peach pieces)
    const res = await correctCalendarProfileBirth({
      chartId: chart.id,
      before: {
        name: cleanName,
        gender: chart.input.gender,
        calendarType: chart.input.calendarType,
        year: chart.input.year,
        month: chart.input.month,
        day: chart.input.day,
        hour: chart.input.hour,
        minute: chart.input.minute,
        birthCity: chart.input.birthCity,
      },
      ...val,
      chartLabel: `${val.name}（${val.year}/${val.month}/${val.day}）`,
    });
    setBirthModalSaving(false);
    if (!res.ok) {
      setBirthModalError(res.error || '修正生辰失敗，請稍後再試');
      return;
    }
    setBirthEditCount(1);
    setCanEditBirth(false);
    setBirthModalOpen(false);
    onBirthCorrected(chart.id, val);
    showToast('✓ 已完成生辰修正並重算八字（原本鎖定的桃花格維持不變）');
  };

  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto shrine-bg text-white flex flex-col border-x border-white/5 relative">
      {/* Top Crimson-Gold Mystical Header */}
      <header className="sticky top-0 z-30 h-14 px-4 bg-[#0B0B0E]/92 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 px-2 py-1.5 -ml-2 rounded-lg text-zinc-200 hover:text-white hover:bg-white/10 text-xs font-medium shrink-0 transition"
        >
          <ArrowLeft className="w-4 h-4" /> 返回
        </button>

        <div className="text-center min-w-0">
          <p className="font-serif-tc text-sm font-black text-white truncate">
            感情正緣
          </p>
          <p className="text-[10px] text-[#F3D57C] truncate">
            天使仙仙 👼 × 惡魔姑姑 😈
          </p>
        </div>

        <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#C81E3A]/25 border border-[#C81E3A]/45 text-[#FF9BB0] font-bold shrink-0">
          {isStatusPending ? '讀取中…' : effectiveUnlocked ? '已解鎖' : '免費預覽'}
        </span>
      </header>

      {/* DEV-only local step preview switcher (stripped automatically in production build) */}
      {isDev && (
        <div className="sticky top-14 z-20 bg-[#1B1324]/95 backdrop-blur-md border-b border-[#D4AF37]/40 px-2.5 py-2 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-[#F3D57C] font-bold px-0.5">
            <span>🧪 本機預覽步驟切換（正式版自動隱藏）</span>
            {devStep !== 'real' && (
              <button
                type="button"
                onClick={() => setDevStep('real')}
                className="text-zinc-400 hover:text-white underline"
              >
                還原
              </button>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {(
              [
                ['unlogged', '1.未登入'],
                ['birth_empty', '2.填生辰'],
                ['free_preview', '3.免費預覽'],
                ['draw_peach', '4.抽桃花格'],
                ['full_reading', '5.完整7頁'],
              ] as const
            ).map(([stepKey, label]) => {
              const active =
                devStep === stepKey || (devStep === 'real' && stepKey === 'unlogged' && !lineUser);
              return (
                <button
                  key={stepKey}
                  type="button"
                  onClick={() => {
                    setDevStep(stepKey);
                    if (stepKey === 'draw_peach') {
                      setRevealedCount(0);
                      setDraftDeck5(draw5QuickPieces());
                    }
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition truncate ${
                    active
                      ? 'bg-[#D4AF37] text-[#170C10] border-[#F3D57C]'
                      : 'bg-white/[0.05] text-zinc-300 border-white/15 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[390px] px-4 py-2.5 rounded-2xl bg-[#1F1722]/95 border border-[#D4AF37]/55 text-xs text-[#F3D57C] text-center font-bold shadow-2xl">
          {toast}
        </div>
      )}

      <main className="flex-1 px-4 pt-4 pb-8 space-y-5">
        {/* Full-bleed Crimson-Gold Peach Blossom Hero Card (shown here ONLY before full book; inside full book it is Page 1 Cover) */}
        {!isFullBookMode && (
          <section className="relative rounded-3xl overflow-hidden shadow-2xl border border-[#D4AF37]/40 bg-[#120B10]">
            <img
              src="/images/love-hero-home.jpg"
              alt="天使仙仙與惡魔姑姑紅金國風桃花紅線主視覺"
              className="w-full aspect-[3/4] object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/45 to-black/15 pointer-events-none" />

            <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
              <span className="px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-[#FF9BB0]/45 text-[11px] font-bold text-[#FFD1DC]">
                🌸 八字 × 桃花格
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#C81E3A]/90 text-[10px] font-bold text-white">
                獨立戀愛解盤
              </span>
            </div>

            <div className="absolute bottom-0 inset-x-0 p-5 space-y-2 text-center">
              <p className="text-[11px] font-bold text-[#F3D57C] tracking-widest">
                談戀愛時，腦袋裡總有兩個聲音
              </p>
              <h1 className="font-serif-tc text-2xl font-black text-white leading-snug">
                他是不是喜歡我？醒醒吧。
                <span className="block text-sm font-bold text-[#FF9BB0] mt-1">
                  你的正緣，什麼時候出現？
                </span>
              </h1>
              <p className="text-xs text-zinc-200 leading-relaxed">
                天使仙仙懂你的心動，惡魔姑姑幫你看清現實，
                <br />
                再用八字＋桃花格陪你找到答案。
              </p>
            </div>
          </section>
        )}

        {/* === UNLOGGED STATE: Sample 1-section demo + Transparent Pricing + LINE Login === */}
        {!effectiveLineUser && (
          <div className="space-y-4">
            {/* LINE Login Card (First: Login -> then Birth Info) */}
            <div className="rounded-3xl bg-[#16131E] border border-[#06C755]/45 p-4 space-y-2.5 shadow-lg">
              <p className="text-xs font-black text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 先用 LINE 登入，免費看你的感情特質預覽
              </p>
              <p className="text-xs text-zinc-300 leading-relaxed">
                登入後輸入（或帶入）生辰，即可免費看你的感情特質＋正緣年份區間；付費解鎖後才會抽取並永久綁定你的「桃花格」。
              </p>
              <button
                type="button"
                onClick={() => {
                  if (isDev) {
                    setDevStep('birth_empty');
                    setBirthModalMode('create');
                    setBirthModalError(null);
                    setBirthModalOpen(true);
                    showToast('（本機預覽）已模擬 LINE 登入，請填寫生辰');
                    return;
                  }
                  onLineLogin();
                }}
                className="w-full py-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
              >
                用 LINE 登入並開始免費預覽
              </button>
            </div>

            {/* Sample Demo Section (No login required) */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#F3D57C] px-1">
                ✦ 感情正緣示範（範例：乙木日主）
              </p>
              <LoveSectionCard
                section={{
                  id: 'style',
                  badge: '解盤示範',
                  title: '你在愛裡的樣子',
                  bannerLine1: preview.traitBannerLine1,
                  bannerLine2: preview.traitBannerLine2,
                  angelSays: preview.angelSays,
                  devilSays: preview.devilSays,
                  chartSays:
                    '登入並輸入你的出生資料後，這裡會依你的八字日主、夫妻宮與專屬桃花格，寫出只屬於你的 7 頁完整戀愛解析與本月桃花日（含專屬桃花格總覽、你在愛裡的樣子、正緣檔案、正緣時間、避雷指南、今年三件行動清單與本月桃花日）。',
                  highlights: [
                    '本產品與終身命盤分開販售，不須先買終身命盤也能單獨開通',
                    '文化與自我反思參考，不保證遇見或特定時間',
                  ],
                }}
              />
            </div>

            {/* Transparent Pricing & Billing Info (Visible WITHOUT Login) */}
            <section className="rounded-3xl bg-[#15121B] border border-[#D4AF37]/35 p-4 space-y-2.5 text-xs text-zinc-200 shadow-lg">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-serif-tc text-base font-black text-white">
                  感情正緣・收費說明
                </h2>
                <span className="font-serif-tc text-xl font-black text-[#F3D57C]">
                  NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}
                </span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-zinc-300 leading-relaxed">
                <li>• <strong className="text-white">免費預覽</strong>：LINE 登入填寫生辰，免費看感情特質一句話＋正緣年份區間模糊版。</li>
                <li>• <strong className="text-white">完整版解鎖（NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}）</strong>：一次付款永久解鎖單一命盤（綁 LINE 帳號＋命盤），抽並鎖定「桃花格」，展開 7 頁完整戀愛解析與本月桃花日。</li>
                <li>• <strong className="text-white">與終身命盤分開販售</strong>：已買終身命盤者不自動包含本產品；若已有終身命盤，解鎖本產品後將直接沿用原盤的桃花格，不重抽。</li>
                <li>• <strong className="text-white">付款與生辰修正</strong>：透過綠界科技（ECPay）安全收款；解鎖後若發現生辰填錯，可免費修正一次重算八字（不重抽桃花格）。</li>
              </ul>
            </section>
          </div>
        )}

        {/* === LOGGED-IN STATE === */}
        {effectiveLineUser && (
          <div className="space-y-4">
            {/* Chart Switcher + Add New Birth */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-[11px] font-bold text-zinc-400 shrink-0">命盤：</span>
              {savedCharts.map((c) => {
                const label = c.input.name.replace(/（.*?）|\(.*?\)/g, '').trim() || '善信';
                const active = !effectiveSample && c.id === chart.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectChart(c)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition shrink-0 ${
                      active
                        ? 'bg-[#C81E3A]/30 border-[#FF5C85] text-white'
                        : 'bg-white/[0.05] border-white/12 text-zinc-300 hover:border-white/30'
                    }`}
                  >
                    {label}（{c.chart.dayMaster}
                    {c.chart.dayMasterWuxing}）
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setBirthModalMode('create');
                  setBirthModalError(null);
                  setBirthModalOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border border-dashed border-[#D4AF37]/55 text-[#F3D57C] hover:bg-[#D4AF37]/15 transition shrink-0 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> 新增生辰
              </button>
            </div>

            {effectiveSample ? (
              <div className="rounded-3xl bg-[#16131E] border border-[#D4AF37]/35 p-5 text-center space-y-3 shadow-lg">
                <p className="font-serif-tc text-base font-black text-white">
                  先建立你的生辰資料，開啟免費感情預覽
                </p>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  填寫暱稱、性別、出生年月日、時間與地點後，即可免費看你的感情特質與正緣年份區間。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBirthModalMode('create');
                    setBirthModalError(null);
                    setBirthModalOpen(true);
                  }}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white text-xs font-black crimson-glow hover:brightness-110 transition"
                >
                  填寫生辰・看我的免費感情預覽
                </button>
              </div>
            ) : (
              <>
                {/* Current Chart Summary Chip */}
                <div className="rounded-2xl bg-[#16121C] border border-[#D4AF37]/30 px-4 py-3 flex items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-white truncate">
                      {cleanName}（{activeChart.input.gender === 'male' ? '男' : '女'}）·{' '}
                      <span className="text-[#F3D57C]">{preview.dayMasterLabel}</span>
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {activeChart.input.calendarType === 'lunar' ? '農曆' : '國曆'} {activeChart.input.year}/
                      {activeChart.input.month}/{activeChart.input.day} · 夫妻宮「{preview.spousePalaceZhi}」
                    </p>
                  </div>
                  {effectiveCanEditBirth && (
                    <button
                      type="button"
                      onClick={() => {
                        setBirthModalMode('correct');
                        setBirthModalError(null);
                        setBirthModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#F3D57C] text-[11px] font-bold hover:bg-[#D4AF37]/30 transition shrink-0"
                    >
                      <Pencil className="w-3 h-3" /> 修正生辰（剩 1 次）
                    </button>
                  )}
                  {effectiveUnlocked && birthEditCount >= 1 && (
                    <span className="text-[10px] text-zinc-400">生辰已修正過 1 次</span>
                  )}
                </div>

                {/* === LOADING UNLOCK STATUS (Avoid flashing 免費預覽 before D1 responds) === */}
                {isStatusPending && (
                  <section className="rounded-3xl bg-[#16121C] border border-[#D4AF37]/30 p-6 text-center space-y-2 shadow-xl">
                    <p className="text-sm font-bold text-[#F3D57C] animate-pulse">
                      正在讀取您的感情正緣解鎖狀態…
                    </p>
                    <p className="text-xs text-zinc-400">
                      正在確認這份命盤是否已解鎖與鎖定專屬桃花格
                    </p>
                  </section>
                )}

                {/* === FREE PREVIEW (BEFORE PAYMENT — NO PEACH CHESS DRAW) === */}
                {!isStatusPending && !effectiveUnlocked && (
                  <div className="space-y-4">
                    <section className="rounded-3xl bg-gradient-to-b from-[#1A1219] to-[#120E14] border border-[#D4AF37]/30 p-4 sm:p-5 space-y-3.5 shadow-xl">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#C81E3A]/25 border border-[#C81E3A]/45 text-[#FF9BB0]">
                          免費預覽
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          {loadingStatus ? '讀取狀態中…' : '依你的八字即時生成'}
                        </span>
                      </div>

                      <h2 className="font-serif-tc text-lg font-black text-white">
                        {cleanName} 的感情特質一句話
                      </h2>

                      <LoveClothBanner
                        line1={preview.traitBannerLine1}
                        line2={preview.traitBannerLine2}
                      />

                      <div className="flex items-start gap-2.5 rounded-2xl bg-[#241C14]/90 border border-[#D4AF37]/45 p-3">
                        <img
                          src="/images/angel-xianxian.jpg"
                          alt="天使仙仙"
                          className="w-10 h-10 rounded-full object-cover object-top border-2 border-[#F3D57C] shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-[11px] font-black text-[#F3D57C]">👼 天使仙仙說</p>
                          <p className="text-xs text-[#FFF3DB] leading-relaxed break-words">
                            「{preview.angelSays}」
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 rounded-2xl bg-[#27111A]/90 border border-[#C81E3A]/55 p-3">
                        <img
                          src="/images/devil-gugu.jpg"
                          alt="惡魔姑姑"
                          className="w-10 h-10 rounded-full object-cover object-top border-2 border-[#FF5C85] shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-[11px] font-black text-[#FF8CA6]">😈 惡魔姑姑說</p>
                          <p className="text-xs text-[#FFE5EC] leading-relaxed break-words">
                            「{preview.devilSays}」
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-black/35 border border-[#D4AF37]/25 p-3.5 space-y-1">
                        <p className="text-[11px] font-black text-[#FF9BB0]">
                          🌸 正緣大概年份區間（預覽）
                        </p>
                        <p className="font-serif-tc text-base font-black text-[#F3D57C]">
                          {preview.vagueYearWindow}
                        </p>
                        <p className="text-[11px] text-zinc-300 leading-relaxed">
                          {preview.vagueTimingNote}
                        </p>
                      </div>
                    </section>

                    {/* Unlock Purchase Card */}
                    <section className="rounded-3xl bg-gradient-to-b from-[#2B121D] via-[#1A121C] to-[#120E15] border border-[#D4AF37]/50 p-5 space-y-3.5 shadow-2xl">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C81E3A] text-white">
                            <Lock className="w-3 h-3" /> 解鎖這份命盤完整版
                          </span>
                          <h3 className="font-serif-tc text-lg font-black text-white mt-1.5">
                            {cleanName} 的感情正緣完整解盤
                          </h3>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-serif-tc text-2xl font-black text-[#F3D57C]">
                            NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}
                          </span>
                          <span className="block text-[10px] text-zinc-400">單一命盤一次付費</span>
                        </div>
                      </div>

                      <ul className="text-xs text-zinc-200 space-y-1.5 leading-relaxed">
                        <li>
                          •{' '}
                          {hasFullLifeReport || peachPieces
                            ? '直接沿用您原命盤的「桃花格」合參解盤（不重抽）'
                            : '解鎖後親手抽取「桃花格」並永久鎖定於這份命盤'}
                        </li>
                        <li>• 7 頁完整戀愛解析與本月桃花日：專屬桃花格總覽、你在愛裡的樣子、正緣檔案、正緣時間、避雷指南、今年三件行動清單</li>
                        <li>• 與終身命盤分開販售；若日後升級終身命盤，這組桃花格將原樣保留</li>
                      </ul>

                      {payError && (
                        <p className="text-xs text-rose-200 bg-rose-500/20 border border-rose-500/45 rounded-xl px-3 py-2 font-bold">
                          {payError}
                        </p>
                      )}

                      <button
                        type="button"
                        disabled={paying}
                        onClick={handleCheckoutLove}
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 disabled:opacity-50 transition flex items-center justify-center gap-1.5"
                      >
                        <Heart className="w-4 h-4 fill-[#F3D57C] text-[#F3D57C]" />
                        {paying
                          ? '正在前往綠界安全結帳…'
                          : `解鎖這份命盤的感情正緣（NT$${LOVE_PRODUCT_PRICING.CURRENT_PRICE}）`}
                      </button>

                      <p className="text-[10px] text-center text-zinc-400">
                        綠界 ECPay 安全付款・一次付費永久保存・僅解鎖目前這份命盤
                      </p>

                      {/* One-Time Unlock Code (Same per-chart single-use pattern as Action Calendar) */}
                      <form
                        onSubmit={handleRedeemLoveCode}
                        className="pt-3 border-t border-white/10 space-y-2"
                      >
                        <p className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-[#F3D57C]" /> 已有解鎖碼？輸入立即解鎖「{cleanName}」
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={unlockCode}
                            onChange={(e) => setUnlockCode(e.target.value.toUpperCase())}
                            placeholder="輸入解鎖碼（如 LOVE-XXXXXX）"
                            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
                          />
                          <button
                            type="submit"
                            disabled={redeemingCode}
                            className="px-4 py-2 rounded-xl bg-[#D4AF37]/25 border border-[#D4AF37]/55 text-[#F3D57C] text-xs font-black hover:bg-[#D4AF37]/35 disabled:opacity-50 shrink-0 transition"
                          >
                            {redeemingCode ? '驗證中…' : '套用'}
                          </button>
                        </div>
                        {redeemMsg && (
                          <p
                            className={`text-xs font-bold ${
                              redeemMsg.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {redeemMsg.text}
                          </p>
                        )}
                      </form>
                    </section>
                  </div>
                )}

                {/* === UNLOCKED BUT PEACH 5 PIECES NOT YET DRAWN (5-PIECE RITUAL ONLY) === */}
                {effectiveUnlocked && !effectivePeachPieces && (
                  <section className="rounded-3xl bg-gradient-to-b from-[#23121C] to-[#130E16] border border-[#D4AF37]/50 p-5 space-y-4 shadow-2xl text-center">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-3 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 已解鎖・最後一步
                      </span>
                      <h2 className="font-serif-tc text-xl font-black text-white">
                        親手抽出你的「桃花格」
                      </h2>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        請靜下心想著自己的感情，依序點擊翻開 5 顆象棋（中 → 左 → 右 → 上 → 下）。鎖定後將永久屬於這份命盤，不重抽、不換棋。
                      </p>
                    </div>

                    {/* 5-Piece Cross Grid: 上(3), 左(1) 中(0) 右(2), 下(4) */}
                    <div className="grid grid-cols-3 gap-y-3 gap-x-2 max-w-[240px] mx-auto py-2 place-items-center">
                      <div />
                      {([3] as const).map((posIdx) => {
                        const revealed = posIdx < revealedCount;
                        const isNext = posIdx === revealedCount;
                        const pc = draftDeck5[posIdx];
                        return (
                          <div key={posIdx} className="flex flex-col items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleRevealPeachSlot(posIdx)}
                              className={`w-14 h-14 rounded-full border-2 flex items-center justify-center font-serif-tc text-2xl font-black select-none transition-all duration-300 ${
                                revealed
                                  ? `bg-[#FFF7E8] animate-flip-reveal border-[#C81E3A]/85 shadow-[0_0_12px_rgba(200,30,58,0.45)] ${
                                      pc.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                                    }`
                                  : isNext
                                  ? 'bg-gradient-to-br from-[#4D1627] to-[#210D16] border-[#F3D57C] text-[#F3D57C] shadow-[0_0_18px_rgba(243,213,124,0.65)] scale-105 cursor-pointer animate-pulse'
                                  : 'bg-gradient-to-br from-[#2B151D] to-[#120D14] border-[#D4AF37]/30 text-[#D4AF37]/50'
                              }`}
                            >
                              {revealed ? pc.character : '✿'}
                            </button>
                            <span
                              className={`text-[10px] font-medium ${
                                isNext
                                  ? 'text-[#F3D57C] font-bold'
                                  : revealed
                                  ? 'text-zinc-200'
                                  : 'text-zinc-400'
                              }`}
                            >
                              {POSITION_LABELS[posIdx]}
                            </span>
                          </div>
                        );
                      })}
                      <div />

                      {([1, 0, 2] as const).map((posIdx) => {
                        const revealed = posIdx < revealedCount;
                        const isNext = posIdx === revealedCount;
                        const pc = draftDeck5[posIdx];
                        return (
                          <div key={posIdx} className="flex flex-col items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleRevealPeachSlot(posIdx)}
                              className={`w-14 h-14 rounded-full border-2 flex items-center justify-center font-serif-tc text-2xl font-black select-none transition-all duration-300 ${
                                revealed
                                  ? `bg-[#FFF7E8] animate-flip-reveal ${
                                      posIdx === 0
                                        ? 'border-[#D4AF37] ring-1 ring-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.75)]'
                                        : 'border-[#C81E3A]/85 shadow-[0_0_12px_rgba(200,30,58,0.45)]'
                                    } ${pc.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'}`
                                  : isNext
                                  ? 'bg-gradient-to-br from-[#4D1627] to-[#210D16] border-[#F3D57C] text-[#F3D57C] shadow-[0_0_18px_rgba(243,213,124,0.65)] scale-105 cursor-pointer animate-pulse'
                                  : 'bg-gradient-to-br from-[#2B151D] to-[#120D14] border-[#D4AF37]/30 text-[#D4AF37]/50'
                              }`}
                            >
                              {revealed ? pc.character : '✿'}
                            </button>
                            <span
                              className={`text-[10px] font-medium ${
                                isNext
                                  ? 'text-[#F3D57C] font-bold'
                                  : revealed
                                  ? 'text-zinc-200'
                                  : 'text-zinc-400'
                              }`}
                            >
                              {POSITION_LABELS[posIdx]}
                            </span>
                          </div>
                        );
                      })}

                      <div />
                      {([4] as const).map((posIdx) => {
                        const revealed = posIdx < revealedCount;
                        const isNext = posIdx === revealedCount;
                        const pc = draftDeck5[posIdx];
                        return (
                          <div key={posIdx} className="flex flex-col items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleRevealPeachSlot(posIdx)}
                              className={`w-14 h-14 rounded-full border-2 flex items-center justify-center font-serif-tc text-2xl font-black select-none transition-all duration-300 ${
                                revealed
                                  ? `bg-[#FFF7E8] animate-flip-reveal border-[#C81E3A]/85 shadow-[0_0_12px_rgba(200,30,58,0.45)] ${
                                      pc.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                                    }`
                                  : isNext
                                  ? 'bg-gradient-to-br from-[#4D1627] to-[#210D16] border-[#F3D57C] text-[#F3D57C] shadow-[0_0_18px_rgba(243,213,124,0.65)] scale-105 cursor-pointer animate-pulse'
                                  : 'bg-gradient-to-br from-[#2B151D] to-[#120D14] border-[#D4AF37]/30 text-[#D4AF37]/50'
                              }`}
                            >
                              {revealed ? pc.character : '✿'}
                            </button>
                            <span
                              className={`text-[10px] font-medium ${
                                isNext
                                  ? 'text-[#F3D57C] font-bold'
                                  : revealed
                                  ? 'text-zinc-200'
                                  : 'text-zinc-400'
                              }`}
                            >
                              {POSITION_LABELS[posIdx]}
                            </span>
                          </div>
                        );
                      })}
                      <div />
                    </div>

                    {peachError && (
                      <p className="text-xs text-rose-300 font-bold">{peachError}</p>
                    )}

                    <button
                      type="button"
                      disabled={revealedCount < 5 || lockingPeach}
                      onClick={handleConfirmLockPeach}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow disabled:opacity-40 transition"
                    >
                      {lockingPeach
                        ? '正在鎖定桃花格並展開解盤…'
                        : revealedCount < 5
                        ? `請依序翻開第 ${revealedCount + 1} 顆（${POSITION_LABELS[revealedCount]}）`
                        : '鎖定這組桃花格・展開完整感情正緣'}
                    </button>
                  </section>
                )}

                {/* === UNLOCKED FULL READING (PAGINATED 7-PAGE READER + TOC + THIS MONTH PEACH DAYS) === */}
                {effectiveUnlocked && fullReading && effectivePeachPieces && (
                  <div className="space-y-4">
                    {/* === PAGE 1: 專屬感情正緣封面（大圖只在第 1 頁出現，與終身命盤一致） === */}
                    {readingPage === 0 && (
                      <section className="relative rounded-3xl overflow-hidden shadow-2xl border border-[#D4AF37]/45 bg-[#120B10]">
                        <img
                          src="/images/love-hero-home.jpg"
                          alt="天使仙仙與惡魔姑姑紅金國風桃花紅線封面"
                          className="w-full aspect-[3/4] object-cover object-top"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/45 to-black/15 pointer-events-none" />

                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                          <span className="px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-[#FF9BB0]/45 text-[11px] font-bold text-[#FFD1DC]">
                            🌸 專屬感情正緣・{cleanName}
                          </span>
                          <span className="px-2.5 py-1 rounded-full bg-[#C81E3A]/90 text-[10px] font-bold text-white">
                            已解鎖完整版
                          </span>
                        </div>

                        <div className="absolute bottom-0 inset-x-0 p-5 space-y-2 text-center">
                          <p className="text-[11px] font-bold text-[#F3D57C] tracking-widest">
                            談戀愛時，腦袋裡總有兩個聲音
                          </p>
                          <h1 className="font-serif-tc text-2xl font-black text-white leading-snug">
                            他是不是喜歡我？醒醒吧。
                            <span className="block text-sm font-bold text-[#FF9BB0] mt-1">
                              你的正緣，什麼時候出現？
                            </span>
                          </h1>
                          <p className="text-xs text-zinc-200 leading-relaxed">
                            天使仙仙懂你的心動，惡魔姑姑幫你看清現實，
                            <br />
                            再用八字＋桃花格陪你找到答案。
                          </p>
                        </div>
                      </section>
                    )}

                    {/* === PAGE 2: 專屬桃花格總覽（十字格 + 5宮位解析 + 合參總論） === */}
                    {readingPage === 1 && (
                      <section className="rounded-3xl bg-gradient-to-b from-[#1A1219] to-[#120E14] border border-[#D4AF37]/40 p-4 sm:p-5 space-y-4 shadow-2xl">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-[#F3D57C]">
                            🌸 專屬桃花格（已鎖定）
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/25 border border-[#C81E3A]/45 text-[#FF9BB0] font-bold">
                            {peachSource === 'lifetime' ? '沿用終身命盤桃花格' : '感情正緣鎖定'}
                          </span>
                        </div>

                        {/* 5-Piece Cross Grid: 上(3), 左(1) 中(0) 右(2), 下(4) */}
                        <div className="grid grid-cols-3 gap-y-3 gap-x-2 max-w-[230px] mx-auto py-1 text-center place-items-center">
                          <div />
                          {([3] as const).map((posIdx) => {
                            const pc = effectivePeachPieces[posIdx];
                            return (
                              <div
                                key={`${pc.index}_${posIdx}`}
                                className="flex flex-col items-center gap-1"
                              >
                                <div
                                  className={`w-14 h-14 rounded-full bg-[#FFF7E8] border-2 border-[#C81E3A]/85 shadow-[0_0_12px_rgba(200,30,58,0.45)] flex items-center justify-center font-serif-tc text-2xl font-black select-none ${
                                    pc.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                                  }`}
                                >
                                  {pc.character}
                                </div>
                                <span className="text-[10px] text-zinc-300 font-medium">
                                  {POSITION_LABELS[posIdx]}
                                </span>
                              </div>
                            );
                          })}
                          <div />

                          {([1, 0, 2] as const).map((posIdx) => {
                            const pc = effectivePeachPieces[posIdx];
                            return (
                              <div
                                key={`${pc.index}_${posIdx}`}
                                className="flex flex-col items-center gap-1"
                              >
                                <div
                                  className={`w-14 h-14 rounded-full bg-[#FFF7E8] border-2 flex items-center justify-center font-serif-tc text-2xl font-black select-none ${
                                    posIdx === 0
                                      ? 'border-[#D4AF37] ring-1 ring-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.75)] scale-105'
                                      : 'border-[#C81E3A]/85 shadow-[0_0_12px_rgba(200,30,58,0.45)]'
                                  } ${pc.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'}`}
                                >
                                  {pc.character}
                                </div>
                                <span
                                  className={`text-[10px] font-medium ${
                                    posIdx === 0 ? 'text-[#F3D57C] font-bold' : 'text-zinc-300'
                                  }`}
                                >
                                  {POSITION_LABELS[posIdx]}
                                </span>
                              </div>
                            );
                          })}

                          <div />
                          {([4] as const).map((posIdx) => {
                            const pc = effectivePeachPieces[posIdx];
                            return (
                              <div
                                key={`${pc.index}_${posIdx}`}
                                className="flex flex-col items-center gap-1"
                              >
                                <div
                                  className={`w-14 h-14 rounded-full bg-[#FFF7E8] border-2 border-[#C81E3A]/85 shadow-[0_0_12px_rgba(200,30,58,0.45)] flex items-center justify-center font-serif-tc text-2xl font-black select-none ${
                                    pc.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                                  }`}
                                >
                                  {pc.character}
                                </div>
                                <span className="text-[10px] text-zinc-300 font-medium">
                                  {POSITION_LABELS[posIdx]}
                                </span>
                              </div>
                            );
                          })}
                          <div />
                        </div>

                        <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-2.5">
                          <p className="text-sm font-black text-[#F3D57C]">
                            ✦ {fullReading.peachFormationSummary}
                          </p>
                          <p className="text-sm text-zinc-100 leading-relaxed whitespace-pre-line">
                            {fullReading.overviewNarrative}
                          </p>
                        </div>

                        <div className="space-y-2">
                          <p className="text-xs font-black text-[#FF9BB0] tracking-wider">
                            桃花格五隻逐隻紅黑解讀
                          </p>
                          <div className="space-y-2">
                            {fullReading.peachSlotNotes.map((slot, idx) => (
                              <div
                                key={`${slot.piece}_${idx}`}
                                className="rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-2.5 text-xs text-zinc-200 leading-relaxed"
                              >
                                <span className="font-black text-[#F3D57C]">
                                  {slot.slot}：
                                </span>
                                {slot.meaning}
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>
                    )}

                    {/* === PAGES 3–6: 第一節至第四節（一頁一節） === */}
                    {readingPage >= 2 && readingPage <= 5 && (
                      <LoveSectionCard section={fullReading.sections[readingPage - 2]} />
                    )}

                    {/* === PAGE 7: 行動清單 + 本月桃花日清單 + 行動月曆推薦 === */}
                    {readingPage === 6 && (
                      <div className="space-y-4">
                        <LoveSectionCard section={fullReading.sections[4]} />

                        {/* Real This-Month Peach Blossom Days List */}
                        {currentMonthPeachInfo && (
                          <section className="rounded-3xl bg-gradient-to-b from-[#23121E] to-[#130E18] border border-[#FF9BB0]/40 p-4 sm:p-5 space-y-3 shadow-2xl">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-bold text-[#FF9BB0] tracking-wider">
                                  依你的八字即時演算 · {currentMonthPeachInfo.solarTermName}月
                                </p>
                                <h3 className="font-serif-tc text-base font-black text-white mt-0.5">
                                  🌸 這個月你的「桃花日」有哪些？
                                </h3>
                              </div>
                              <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#C81E3A]/30 border border-[#FF5C85]/50 text-[#FFD1DC] font-bold shrink-0">
                                共 {currentMonthPeachInfo.peachDays.length} 天
                              </span>
                            </div>

                            {currentMonthPeachInfo.peachDays.length > 0 ? (
                              <div className="space-y-2">
                                {currentMonthPeachInfo.peachDays.map((day) => (
                                  <div
                                    key={day.dateStr}
                                    className="rounded-2xl bg-black/35 border border-[#D4AF37]/25 p-3 space-y-1"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-serif-tc text-sm font-black text-[#F3D57C]">
                                        {day.month}/{day.day}（週{day.weekday}）· {day.ganZhi}日
                                      </span>
                                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/25 text-[#FF9BB0] font-bold">
                                        {day.labels.join('＋')}
                                      </span>
                                    </div>
                                    <p className="text-xs text-white font-medium">
                                      適合：{day.goodFor}
                                    </p>
                                    <p className="text-xs text-zinc-300 leading-relaxed">
                                      為什麼是這天：{day.reason}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-zinc-300 leading-relaxed">
                                本節氣月（{currentMonthPeachInfo.startDate} ～{' '}
                                {currentMonthPeachInfo.endDate}）桃花日較平緩，可點下方查看下一個節氣月的桃花日與貴人日！
                              </p>
                            )}
                          </section>
                        )}

                        {/* Action Calendar Promotion Card */}
                        <section className="rounded-3xl bg-gradient-to-b from-[#2A1622] to-[#141019] border border-[#D4AF37]/50 p-5 space-y-3 shadow-xl">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-5 h-5 text-[#F3D57C]" />
                            <h3 className="font-serif-tc text-base font-black text-white">
                              把桃花日、貴人日、進財日直接裝進手機行事曆
                            </h3>
                          </div>
                          <p className="text-xs text-zinc-200 leading-relaxed">
                            這份生辰已經自動帶入你的專屬「行動月曆」——不用重填生日，立刻免費看<strong className="text-[#F3D57C]">本月＋下個月</strong>的全部桃花日、貴人日與進財日，還能一鍵匯入 Google／Apple 行事曆；喜歡的話只要{' '}
                            <strong className="text-[#F3D57C]">
                              NT${CALENDAR_PRODUCT_PRICING.PROMO_PRICE}／年
                            </strong>{' '}
                            解鎖一整年（每年續費一次・不自動扣款）。
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenActionCalendar(activeChart)}
                            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] font-black text-xs shadow-lg hover:brightness-110 transition flex items-center justify-center gap-1.5"
                          >
                            <Calendar className="w-4 h-4" /> 前往我的行動月曆・免費看本月＋下月好日子 ›
                          </button>
                        </section>
                      </div>
                    )}

                    {/* Bottom Page Navigation (上一頁 / 下一頁) */}
                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={readingPage === 0}
                        onClick={() => goToReadingPage(readingPage - 1)}
                        className="flex-1 py-3 rounded-xl bg-white/[0.06] border border-white/15 text-xs font-bold text-zinc-200 hover:bg-white/10 disabled:opacity-35 transition flex items-center justify-center gap-1"
                      >
                        <ChevronLeft className="w-4 h-4" /> 上一頁
                      </button>

                      {readingPage < LOVE_BOOK_CHAPTERS.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => goToReadingPage(readingPage + 1)}
                          className="flex-[1.5] py-3 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white text-xs font-black crimson-glow hover:brightness-110 transition flex items-center justify-center gap-1"
                        >
                          下一頁：{LOVE_BOOK_CHAPTERS[readingPage + 1].title}{' '}
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => goToReadingPage(0)}
                          className="flex-[1.5] py-3 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] text-xs font-black hover:bg-[#D4AF37]/30 transition flex items-center justify-center gap-1"
                        >
                          回到第 1 頁：封面
                        </button>
                      )}
                    </div>

                    {/* Reader Bottom Bar: Page Indicator + Progress + Table of Contents (目錄) */}
                    <section className="rounded-2xl bg-[#18121E] border border-[#D4AF37]/40 p-3.5 space-y-2.5 shadow-xl">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold text-[#F3D57C] tracking-wider">
                            第 {readingPage + 1} / {LOVE_BOOK_CHAPTERS.length} 頁
                          </p>
                          <p className="font-serif-tc text-sm font-black text-white truncate">
                            {LOVE_BOOK_CHAPTERS[readingPage].title}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTocOpen((v) => !v)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition shrink-0 ${
                            tocOpen
                              ? 'bg-[#D4AF37] text-[#170C10] border-[#F3D57C]'
                              : 'bg-white/[0.06] text-[#F3D57C] border-[#D4AF37]/40 hover:bg-[#D4AF37]/15'
                          }`}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          {tocOpen ? '收合目錄' : '目錄'}
                        </button>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#C81E3A] to-[#F3D57C] transition-all duration-300"
                          style={{
                            width: `${((readingPage + 1) / LOVE_BOOK_CHAPTERS.length) * 100}%`,
                          }}
                        />
                      </div>

                      {/* Expandable Table of Contents Drawer */}
                      {tocOpen && (
                        <div className="pt-2 border-t border-white/10 grid grid-cols-1 gap-1.5">
                          {LOVE_BOOK_CHAPTERS.map((ch) => {
                            const isCurrent = ch.page === readingPage;
                            return (
                              <button
                                key={ch.page}
                                type="button"
                                onClick={() => goToReadingPage(ch.page)}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between border transition ${
                                  isCurrent
                                    ? 'bg-[#C81E3A]/30 border-[#FF5C85] text-white'
                                    : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:bg-white/[0.08]'
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <span className="text-[10px] font-black text-[#F3D57C]">
                                    {ch.label}
                                  </span>
                                  <span>{ch.title}</span>
                                </span>
                                {isCurrent && (
                                  <span className="text-[10px] text-[#FF9BB0]">目前頁面</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        {/* Product-bottom FAQ (Same Source of Truth as /faq) */}
        <div className="pt-2">
          <ProductFaqSection
            title="感情正緣常見問題"
            itemIds={[
              'love-vs-life',
              'peach-no-redraw',
              'birth-time-unknown',
              'payment-methods',
              'transfer-fill',
            ]}
            categoryAnchor="love"
            onOpenFaq={(hash) => {
              window.history.pushState({}, '', hash ? `/faq#${hash}` : '/faq');
              onNavigateLegal('faq');
            }}
          />
        </div>
      </main>

      {/* ECPay-compliant Footer (same email, links, Copyright) */}
      <SiteFooter onNavigateLegal={onNavigateLegal} />

      <CalendarBirthModal
        open={birthModalOpen}
        mode={birthModalMode}
        initial={
          birthModalMode === 'correct'
            ? {
                name: cleanName,
                gender: activeChart.input.gender,
                calendarType: activeChart.input.calendarType,
                year: activeChart.input.year,
                month: activeChart.input.month,
                day: activeChart.input.day,
                hour: activeChart.input.hour,
                minute: activeChart.input.minute,
                birthCity: activeChart.input.birthCity,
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
