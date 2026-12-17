import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Lock, ShieldCheck, Sparkles, Tag, Trash2 } from 'lucide-react';
import type { BirthInput, CalendarType, FocusArea, Gender } from '../types/bazi';
import type { LineUser } from '../lib/auth';
import {
  createEcpayOrder,
  savePendingLifeOrder,
  submitEcpayCheckoutForm,
} from '../lib/payments';
import { getLifeReportPriceInfo } from '../lib/pricing';
import { redeemFreeCoupon, validateCoupon, type CouponInfo } from '../lib/reviews';
import { CITY_LONGITUDES } from '../lib/baziEngine';
import {
  buildChessLifeChart,
  draw32LifePieces,
  type ChessLifeChart,
  type ChessPiece,
} from '../lib/chessEngine';
import {
  deleteSealedChartFromCloud,
  deleteSealedChessChart,
  loadAllSealedChessCharts,
  pushSealedChartToCloud,
  saveSealedChessChart,
  syncSealedChartsFromCloud,
} from '../lib/storage';
import { ChessRitualBoard } from './ChessRitualBoard';

export const ONBOARDING_DRAFT_KEY = 'tianxin_onboarding_draft_v1';

export interface PrefillBirthProfile {
  chartId: string;
  name: string;
  gender: Gender;
  calendarType: CalendarType;
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number;
  birthCity: string;
  hasLifeReport?: boolean;
}

interface OnboardingFunnelProps {
  lineUser: LineUser | null;
  initialBirthProfile?: PrefillBirthProfile | null;
  savedBirthProfiles?: PrefillBirthProfile[];
  onOpenExistingReport?: (chartId: string) => void;
  onLineLogin: () => void;
  onCancel: () => void;
  onComplete: (input: BirthInput, chessLifeChart: ChessLifeChart) => void;
}

const SHICHEN_OPTIONS: { label: string; range: string; hour: number }[] = [
  { label: '子時', range: '23:00–01:00', hour: 0 },
  { label: '丑時', range: '01:00–03:00', hour: 2 },
  { label: '寅時', range: '03:00–05:00', hour: 4 },
  { label: '卯時', range: '05:00–07:00', hour: 6 },
  { label: '辰時', range: '07:00–09:00', hour: 8 },
  { label: '巳時', range: '09:00–11:00', hour: 10 },
  { label: '午時', range: '11:00–13:00', hour: 12 },
  { label: '未時', range: '13:00–15:00', hour: 14 },
  { label: '申時', range: '15:00–17:00', hour: 16 },
  { label: '酉時', range: '17:00–19:00', hour: 18 },
  { label: '戌時', range: '19:00–21:00', hour: 20 },
  { label: '亥時', range: '21:00–23:00', hour: 22 },
];

export const OnboardingFunnel: React.FC<OnboardingFunnelProps> = ({
  lineUser,
  initialBirthProfile = null,
  savedBirthProfiles = [],
  onOpenExistingReport,
  onLineLogin,
  onCancel,
  onComplete,
}) => {
  const savedDraft = (() => {
    try {
      const raw = sessionStorage.getItem(ONBOARDING_DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        returnStep?: number;
        chartId?: string;
        name?: string;
        gender?: Gender;
        calendarType?: CalendarType;
        year?: number;
        month?: number;
        day?: number;
        hour?: number | null;
        minute?: number;
        birthCity?: string;
        focusArea?: FocusArea;
        worryNote?: string;
        revealSensitiveWarnings?: boolean;
        chartChoice?: 'reuse' | 'new';
        selectedSealedId?: string;
        chessMode?: 'auto' | 'manual';
        draftPieces32?: ChessPiece[];
      };
      // If upgrading from a specific calendar profile, never let a stale draft from another chart overwrite it
      if (initialBirthProfile && parsed.chartId !== initialBirthProfile.chartId) {
        sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  })();

  const [selectedChartId, setSelectedChartId] = useState<string>(
    initialBirthProfile?.chartId || savedDraft?.chartId || ''
  );

  const [phase, setPhase] = useState<'intro' | 'form' | 'calculating'>(
    savedDraft ? 'form' : 'intro'
  );
  const [introBeat, setIntroBeat] = useState(0);
  const [step, setStep] = useState(savedDraft ? (savedDraft.returnStep ?? 0) : 0);

  // Birth & preference states (auto-prefilled when upgrading from standalone Action Calendar)
  const [name, setName] = useState(savedDraft?.name ?? initialBirthProfile?.name ?? '');
  const [gender, setGender] = useState<Gender | null>(
    savedDraft?.gender ?? initialBirthProfile?.gender ?? null
  );
  const [calendarType, setCalendarType] = useState<CalendarType>(
    savedDraft?.calendarType ?? initialBirthProfile?.calendarType ?? 'solar'
  );
  const [year, setYear] = useState(savedDraft?.year ?? initialBirthProfile?.year ?? 1996);
  const [month, setMonth] = useState(savedDraft?.month ?? initialBirthProfile?.month ?? 6);
  const [day, setDay] = useState(savedDraft?.day ?? initialBirthProfile?.day ?? 15);
  const [hour, setHour] = useState<number | null>(
    savedDraft?.hour !== undefined
      ? savedDraft.hour
      : initialBirthProfile !== null
      ? initialBirthProfile.hour
      : 12
  );
  const [minute, setMinute] = useState(savedDraft?.minute ?? initialBirthProfile?.minute ?? 0);
  const [birthCity, setBirthCity] = useState(
    savedDraft?.birthCity ?? initialBirthProfile?.birthCity ?? '台北市'
  );
  const [focusArea, setFocusArea] = useState<FocusArea>(savedDraft?.focusArea ?? 'wealth');
  const [worryNote, setWorryNote] = useState(savedDraft?.worryNote ?? '');
  const [revealSensitiveWarnings, setRevealSensitiveWarnings] = useState(
    savedDraft?.revealSensitiveWarnings ?? true
  );

  // Open-choice sealed 32-piece Chess Life Charts (reuse existing OR start a brand-new chart)
  const [sealedCharts, setSealedCharts] = useState<ChessLifeChart[]>(() =>
    loadAllSealedChessCharts()
  );
  const [chartChoice, setChartChoice] = useState<'reuse' | 'new'>(() =>
    savedDraft?.chartChoice ?? (loadAllSealedChessCharts().length > 0 ? 'reuse' : 'new')
  );
  const [selectedSealedId, setSelectedSealedId] = useState<string>(
    () => savedDraft?.selectedSealedId ?? (loadAllSealedChessCharts()[0]?.id || '')
  );
  const [chessMode, setChessMode] = useState<'auto' | 'manual'>(savedDraft?.chessMode ?? 'auto');
  const [draftPieces32, setDraftPieces32] = useState<ChessPiece[]>(
    savedDraft?.draftPieces32 ?? []
  );

  useEffect(() => {
    if (savedDraft) {
      try {
        sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
      } catch {
        // ignore
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLineLoginFromOnboarding = (returnStep: number) => {
    try {
      sessionStorage.setItem(
        ONBOARDING_DRAFT_KEY,
        JSON.stringify({
          returnStep,
          chartId: selectedChartId || undefined,
          name,
          gender,
          calendarType,
          year,
          month,
          day,
          hour,
          minute,
          birthCity,
          focusArea,
          worryNote,
          revealSensitiveWarnings,
          chartChoice,
          selectedSealedId,
          chessMode,
          draftPieces32,
        })
      );
    } catch {
      // ignore
    }
    onLineLogin();
  };

  const handleSelectSavedProfile = (profile: PrefillBirthProfile) => {
    setSelectedChartId(profile.chartId);
    setName(profile.name);
    setGender(profile.gender);
    setCalendarType(profile.calendarType);
    setYear(profile.year);
    setMonth(profile.month);
    setDay(profile.day);
    setHour(profile.hour);
    setMinute(profile.minute);
    setBirthCity(profile.birthCity);
  };

  const handleStartFreshProfile = () => {
    setSelectedChartId('');
    setName('');
    setGender(null);
    setCalendarType('solar');
    setYear(1996);
    setMonth(6);
    setDay(15);
    setHour(12);
    setMinute(0);
    setBirthCity('台北市');
  };

  useEffect(() => {
    syncSealedChartsFromCloud().then((merged) => {
      if (merged && merged.length > 0) {
        setSealedCharts(merged);
        setSelectedSealedId((prev) => prev || merged[0].id);
      }
    });
  }, [lineUser?.id]);

  const selectedSealedChart =
    chartChoice === 'reuse'
      ? sealedCharts.find((c) => c.id === selectedSealedId) || null
      : null;

  const totalSteps = 8;

  const [confirmDeleteSealedId, setConfirmDeleteSealedId] = useState<string | null>(null);

  const handleDeleteSealedChart = (id: string) => {
    deleteSealedChessChart(id);
    void deleteSealedChartFromCloud(id);
    setSealedCharts((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (selectedSealedId === id) {
        setSelectedSealedId(next[0]?.id || '');
      }
      if (next.length === 0) {
        setChartChoice('new');
      }
      return next;
    });
    setConfirmDeleteSealedId(null);
  };

  // Coupon & Checkout state (centralized pricing from src/lib/pricing.ts)
  const lifePrice = getLifeReportPriceInfo();
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponInfo | null>(null);
  const [couponChecking, setCouponChecking] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [payingEcpay, setPayingEcpay] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  const finalPrice = appliedCoupon
    ? Math.min(lifePrice.currentPrice, appliedCoupon.finalPrice)
    : lifePrice.currentPrice;

  const handleApplyCoupon = async () => {
    setCouponError(null);
    setPayError(null);
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('請先輸入優惠碼');
      return;
    }
    setCouponChecking(true);
    const res = await validateCoupon(code);
    setCouponChecking(false);
    if (!res.ok || !res.coupon) {
      setAppliedCoupon(null);
      setCouponError(res.error || '優惠碼無效或已停用');
      return;
    }
    setAppliedCoupon(res.coupon);
    setCouponInput(res.coupon.code);
  };

  const buildOrderPayload = (
    overrideChartId?: string
  ): { input: BirthInput; chessLifeChart: ChessLifeChart } => {
    const ownerName = name.trim() || '善信';
    let finalChess = selectedSealedChart;
    if (!finalChess) {
      const piecesToUse = draftPieces32.length === 32 ? draftPieces32 : draw32LifePieces();
      finalChess = buildChessLifeChart(piecesToUse, ownerName, chessMode);
      const updatedSealed = saveSealedChessChart(finalChess);
      setSealedCharts(updatedSealed);
      void pushSealedChartToCloud(finalChess);
    }
    const payload: BirthInput = {
      id:
        overrideChartId ||
        selectedChartId ||
        `order_tianxin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      targetRelation: '本人／已獲本人同意',
      name: ownerName,
      gender: gender ?? 'female',
      calendarType,
      year,
      month,
      day,
      hour,
      minute,
      birthCity,
      focusArea,
      worryNote,
      email: '',
      revealSensitiveWarnings,
    };
    return { input: payload, chessLifeChart: finalChess };
  };

  const handleFinalCheckoutOrUnlock = async () => {
    setPayError(null);
    if (finalPrice === 0 && appliedCoupon) {
      if ((appliedCoupon.maxUsesPerUser ?? 0) > 0 && !lineUser) {
        setPayError(
          `優惠碼 ${appliedCoupon.code} 限每個 LINE 帳號使用 ${appliedCoupon.maxUsesPerUser} 次，請先登入 LINE 帳號後再免費啟封（生辰與 32 顆棋局會自動保留）`
        );
        return;
      }
      setRedeeming(true);
      setCouponError(null);
      const res = await redeemFreeCoupon(appliedCoupon.code);
      setRedeeming(false);
      if (!res.ok) {
        setCouponError(res.error || '優惠碼核銷失敗，請重試');
        return;
      }
      handleSubmitAll();
      return;
    }

    // Paid tiers (NT$680 / NT$199 / NT$99): require LINE login so order & 18-page report bind cleanly
    if (!lineUser) {
      setPayError('請先登入 LINE 帳號綁定收藏庫，再前往綠界結帳（資料會自動保留，付款後終身命盤永久綁定您的帳號）');
      return;
    }

    setPayingEcpay(true);
    const targetChartId =
      selectedChartId ||
      `order_tianxin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const res = await createEcpayOrder('life_report', appliedCoupon?.code, {
      chartId: targetChartId,
      chartLabel: `${name.trim() || '善信'}・終身命盤`,
      birth: {
        calendarType,
        year,
        month,
        day,
        gender: gender ?? 'female',
      },
    });
    if (!res.ok || !res.actionUrl || !res.fields || !res.merchantTradeNo) {
      setPayingEcpay(false);
      setPayError(res.error || '無法建立綠界訂單，請稍後再試');
      return;
    }

    // Persist birth input & 32-piece chart across ECPay redirect
    const built = buildOrderPayload(targetChartId);
    savePendingLifeOrder({
      merchantTradeNo: res.merchantTradeNo,
      input: built.input,
      chessLifeChart: built.chessLifeChart,
    });
    submitEcpayCheckoutForm(res.actionUrl, res.fields);
  };

  const handleSubmitAll = () => {
    setPhase('calculating');

    const ownerName = name.trim() || '善信';
    let finalChess = selectedSealedChart;
    if (!finalChess) {
      const piecesToUse = draftPieces32.length === 32 ? draftPieces32 : draw32LifePieces();
      finalChess = buildChessLifeChart(piecesToUse, ownerName, chessMode);
      const updatedSealed = saveSealedChessChart(finalChess);
      setSealedCharts(updatedSealed);
      void pushSealedChartToCloud(finalChess);
    }

    const payload: BirthInput = {
      id:
        selectedChartId ||
        `order_tianxin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      targetRelation: '本人／已獲本人同意',
      name: name.trim() || '善信',
      gender: gender ?? 'female',
      calendarType,
      year,
      month,
      day,
      hour,
      minute,
      birthCity,
      focusArea,
      worryNote,
      email: '',
      revealSensitiveWarnings,
    };

    const chosenChess = finalChess;
    setTimeout(() => {
      onComplete(payload, chosenChess);
    }, 1700);
  };

  // PHASE 1: IMMERSIVE DIALOGUE INTRO
  if (phase === 'intro') {
    const beats = [
      {
        image: '/images/cover-xiangu.jpg',
        quote:
          '門推開了就別想著空手回去。八字看你先天命骨，象棋五連十字命盤看你今生棋局——而且這盤象棋命盤，一生只能排一次。',
        choices: ['（深吸一口氣，走到案前坐下）', '仙姑，我準備好面對完整的生命劇情了'],
      },
      {
        image: '/images/ch1-essence.jpg',
        quote:
          '好，記住規矩：排自己或幫別人排都可以，但替他人排盤前一定要先經過本人同意，且以具血緣關係的親屬為佳。接下來報上生辰、洗牌落定 32 顆象棋終身命盤，今天我把從總格到 80 歲的劇本一次說清楚。',
        choices: ['明白，開始雙盤定局'],
      },
    ];
    const current = beats[introBeat];

    return (
      <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#08070B] relative flex flex-col justify-between overflow-hidden">
        <img
          src={current.image}
          alt="天心仙姑入壇"
          className="absolute inset-0 w-full h-full object-cover object-top opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08070B] via-[#08070B]/55 to-black/50" />

        <div className="relative z-10 flex items-center justify-between px-4 pt-5">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-full bg-black/50 text-zinc-300 hover:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setPhase('form')}
            className="text-xs px-3 py-1.5 rounded-full bg-black/55 border border-white/15 text-zinc-300 hover:text-white"
          >
            跳過故事 ›
          </button>
        </div>

        <div className="relative z-10 px-5 pb-10 space-y-4">
          <div className="rounded-2xl bg-[#140E14]/92 backdrop-blur-md border border-[#D4AF37]/40 p-4 space-y-2 shadow-2xl">
            <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-[#C81E3A] text-white">
              天心仙姑
            </span>
            <p className="text-[15px] text-[#F7F1E8] leading-relaxed">{current.quote}</p>
          </div>

          <div className="space-y-2.5">
            {current.choices.map((choice, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (introBeat < beats.length - 1) setIntroBeat(introBeat + 1);
                  else setPhase('form');
                }}
                className="w-full py-3.5 px-4 rounded-xl bg-white/10 hover:bg-[#C81E3A] border border-white/20 hover:border-[#C81E3A] text-white text-sm font-bold transition text-center backdrop-blur-md"
              >
                {choice}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // PHASE 3: RITUAL CALCULATING SCREEN
  if (phase === 'calculating') {
    return (
      <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#08070B] flex flex-col items-center justify-center px-8 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(200,30,58,0.28),transparent_60%)]" />
        <div className="relative z-10 space-y-5">
          <div className="w-24 h-24 mx-auto rounded-full border-2 border-[#D4AF37]/70 border-t-[#C81E3A] animate-spin" />
          <div className="space-y-2">
            <p className="text-xs tracking-[0.3em] text-[#D4AF37]">八字 × 象棋五連十字合參中</p>
            <h2 className="font-serif-tc text-xl font-black text-white">
              天心仙姑正在封印 {name || '善信'} 的終身命盤…
            </h2>
            <p className="text-xs text-zinc-400">
              正在校正 {birthCity} 真太陽時、解析 32 顆象棋格局與 80 歲生命劇本
            </p>
          </div>
        </div>
      </div>
    );
  }

  // PHASE 2: PROGRESSIVE 8-STEP QUESTIONNAIRE
  const stepPortrait =
    step <= 1
      ? '/images/ch1-essence.jpg'
      : step <= 3
      ? '/images/ch2-wealth.jpg'
      : step <= 5
      ? '/images/ch3-love.jpg'
      : '/images/ch4-destiny.jpg';

  const stepPrompts = [
    '排象棋終身命盤有六條鐵則，先看清楚並確認排盤對象。',
    '報上你的稱呼與性別——乾造坤造大運走法可完全相反。',
    '出生年月日給我，國曆或農曆都可以，我會自動換算節氣。',
    '幾點出生的？時柱決定晚年財庫與歸宿，真的忘記也能選不知道。',
    '在哪裡出生的？我幫你套用真太陽時校正，排盤才夠精準。',
    '現在心裡最卡關的是哪一塊？有什麼想偷偷問的也可以寫下來。',
    '關鍵儀式：洗牌並定下你一生一次的「32 顆象棋終身命盤」（總格至 80 歲）！',
    '最後一步：確認命盤資料與優惠碼，完成啟封即可永久保存於收藏庫。',
  ];

  const canGoNext =
    step === 1
      ? name.trim().length > 0 && gender !== null
      : step === 6
      ? chartChoice === 'reuse'
        ? Boolean(selectedSealedChart)
        : draftPieces32.length === 32
      : true;

  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#0B0A0F] flex flex-col border-x border-white/5">
      <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => (step > 0 ? setStep(step - 1) : onCancel())}
          className="p-2 -ml-2 rounded-full text-zinc-300 hover:text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-xs font-bold text-[#E8C96D]">
          雙盤定局 · {step + 1} / {totalSteps}
        </span>
        <div className="w-9" />
      </div>

      <div className="h-1 w-full bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-[#C81E3A] to-[#D4AF37] transition-all duration-300"
          style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
        />
      </div>

      <div className="px-5 pt-4">
        <div className="flex items-center gap-3 rounded-2xl bg-[#16131C] border border-[#D4AF37]/25 p-3">
          <img
            src={stepPortrait}
            alt="天心仙姑"
            className="w-13 h-13 rounded-xl object-cover border border-[#C81E3A]/60 shrink-0"
          />
          <p className="text-xs text-[#F2EDE6] leading-relaxed">{stepPrompts[step]}</p>
        </div>
      </div>

      <div className="flex-1 px-5 py-5 overflow-y-auto">
        {/* STEP 0: 6 RULES OF LIFE CHART */}
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="font-serif-tc text-xl font-black text-white">排命盤守則確認</h2>
            <div className="rounded-2xl bg-[#15121B] border border-[#D4AF37]/30 p-4 space-y-2.5 text-xs text-zinc-200 leading-relaxed">
              <p>1. <strong className="text-[#F3D57C]">排過此命盤的不重排</strong>（象棋五連十字一生僅定盤一次）。</p>
              <p>2. <strong className="text-[#F3D57C]">可以幫他人排盤，但必須先經過本人同意，且以具血緣關係之親屬為佳</strong>（氣場與心念相通更能精準對頻，並尊重當事人意願與隱私）。</p>
              <p>3. 完整解析個性、人際、貴人小人、神助庇佑或內在消耗、付出與收穫。</p>
              <p>4. 涵蓋學習、感情、婚姻、人際、事業、財富與健康。</p>
              <p>5. 結合八字十年大運，流年生命劇本至少排到 <strong className="text-white">80 歲</strong>。</p>
              <p>6. 離婚與人生重大劫數，不想知道就不講，想知道會告知化解方向。</p>
            </div>

            <div className="rounded-2xl bg-gradient-to-r from-[#2A111D] to-[#1A1324] border border-[#D4AF37]/45 px-4 py-3 text-xs space-y-1">
              <p className="text-[#F3D57C] font-black leading-snug">
                ✦ {lifePrice.priceBannerText}
              </p>
              <p className="text-[11px] text-zinc-300 leading-relaxed">
                兩套命盤，看你一生：八字看先天命盤，象棋卜卦 32 支看 0 到 80 歲，雙盤對照，寫成你的終身命盤（完成排盤後於最後一步透過綠界安全結帳啟封；已買過的命盤永久保存於收藏庫，不會重複收費）。
              </p>
            </div>

            {/* STEP 1: LINE LOGIN & SAVED CHARTS SELECTOR */}
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F3D57C]">綁定個人報告收藏庫</p>
              {lineUser ? (
                <div className="rounded-2xl bg-[#06C755]/12 border border-[#06C755]/45 p-3.5 flex items-center gap-3">
                  {lineUser.pictureUrl ? (
                    <img
                      src={lineUser.pictureUrl}
                      alt={lineUser.displayName}
                      className="w-10 h-10 rounded-full object-cover border border-[#06C755]/60 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#06C755] text-white font-bold text-xs flex items-center justify-center shrink-0">
                      LINE
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 已綁定 LINE：{lineUser.displayName}
                    </p>
                    <p className="text-[11px] text-[#7CF0A6] mt-0.5">
                      啟封後將自動加密存入你的專屬雲端收藏庫，換手機也能查看
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#16131E] border border-[#06C755]/40 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 推薦：用 LINE 登入永久保存
                  </p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    先登入 LINE 即可自動帶入你已儲存的命盤（或選擇另開新命盤），啟封後終身命盤也會自動隔離保存在你的個人雲端收藏庫。
                  </p>
                  <button
                    type="button"
                    onClick={() => handleLineLoginFromOnboarding(0)}
                    className="w-full py-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
                  >
                    用 LINE 登入並綁定收藏庫
                  </button>
                </div>
              )}

              {lineUser && savedBirthProfiles.length > 0 && (
                <div className="rounded-2xl bg-[#15121B] border border-white/12 p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-white">
                    選擇已儲存的命盤，或另開一個重新開始：
                  </p>
                  <div className="space-y-2">
                    {savedBirthProfiles.map((prof) => {
                      const isSelected = selectedChartId === prof.chartId;
                      return (
                        <div
                          key={prof.chartId}
                          onClick={() => handleSelectSavedProfile(prof)}
                          className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-[#C81E3A]/20 border-[#C81E3A] text-white'
                              : 'bg-white/[0.03] border-white/10 text-zinc-200 hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-white truncate">
                                {prof.name}（{prof.gender === 'female' ? '女' : '男'}）
                              </span>
                              {prof.hasLifeReport ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                                  ✓ 已有終身命盤
                                </span>
                              ) : (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#F3D57C] font-bold">
                                  可帶入升級
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-400 mt-0.5">
                              {prof.calendarType === 'solar' ? '國曆' : '農曆'} {prof.year}/{prof.month}/{prof.day} · {prof.birthCity}
                            </p>
                          </div>
                          {prof.hasLifeReport && onOpenExistingReport ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenExistingReport(prof.chartId);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30 shrink-0"
                            >
                              直接查看
                            </button>
                          ) : (
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                isSelected ? 'text-[#FF9BB0]' : 'text-zinc-400'
                              }`}
                            >
                              {isSelected ? '✓ 已選擇' : '選擇此盤'}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={handleStartFreshProfile}
                      className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold transition text-left flex items-center justify-between ${
                        selectedChartId === ''
                          ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3D57C]'
                          : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>＋ 另開一個新命盤重新開始</span>
                      {selectedChartId === '' && <span className="text-[11px]">✓ 目前模式</span>}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs text-zinc-400">關於第 6 條（感情危機與人生關卡提醒）：</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRevealSensitiveWarnings(true)}
                  className={`p-3 rounded-xl border text-xs font-bold transition ${
                    revealSensitiveWarnings
                      ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                      : 'bg-white/[0.03] border-white/10 text-zinc-400'
                  }`}
                >
                  想知道並看化解方式
                </button>
                <button
                  type="button"
                  onClick={() => setRevealSensitiveWarnings(false)}
                  className={`p-3 rounded-xl border text-xs font-bold transition ${
                    !revealSensitiveWarnings
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3D57C]'
                      : 'bg-white/[0.03] border-white/10 text-zinc-400'
                  }`}
                >
                  不想知道（封存不講）
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 1: NAME & GENDER */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-2">
              <h2 className="font-serif-tc text-xl font-black text-white">請輸入命主稱呼（本人或已獲同意之親友）</h2>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="輸入姓名或暱稱（例如：小晴）"
                autoFocus
                className="w-full px-4 py-3.5 rounded-xl bg-white/5 border border-white/15 text-base text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C81E3A]"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs text-zinc-400">
                選擇性別（<span className="text-[#FF9BB0] font-bold">必選</span>，決定八字大運順逆排法）
              </p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'female' as Gender, label: '女性（坤造）' },
                  { id: 'male' as Gender, label: '男性（乾造）' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGender(g.id)}
                    className={`py-3.5 rounded-xl border text-sm font-bold transition ${
                      gender === g.id
                        ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                        : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              {name.trim().length > 0 && gender === null && (
                <p className="text-[11px] text-[#F3D57C]">
                  請點選「女性」或「男性」以繼續下一步
                </p>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: BIRTH DATE */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-tc text-xl font-black text-white">出生年月日</h2>
              <div className="inline-flex rounded-lg bg-white/5 p-0.5 border border-white/10">
                {(['solar', 'lunar'] as CalendarType[]).map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => setCalendarType(ct)}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition ${
                      calendarType === ct ? 'bg-[#C81E3A] text-white' : 'text-zinc-400'
                    }`}
                  >
                    {ct === 'solar' ? '國曆 (西元)' : '農曆'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">年份</label>
                <input
                  type="number"
                  min={1940}
                  max={2025}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || 1995)}
                  className="w-full px-3 py-3 rounded-xl bg-white/5 border border-white/15 text-center text-base font-bold text-white focus:outline-none focus:border-[#C81E3A]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">月份</label>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="w-full px-3 py-3 rounded-xl bg-[#181620] border border-white/15 text-center text-base font-bold text-white focus:outline-none focus:border-[#C81E3A]"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {m} 月
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">日期</label>
                <select
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                  className="w-full px-3 py-3 rounded-xl bg-[#181620] border border-white/15 text-center text-base font-bold text-white focus:outline-none focus:border-[#C81E3A]"
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d} 日
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: BIRTH HOUR */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-tc text-xl font-black text-white">出生時間（時辰）</h2>
              <button
                type="button"
                onClick={() => setHour(hour === null ? 12 : null)}
                className={`text-xs px-3 py-1 rounded-full border transition ${
                  hour === null
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3D57C] font-bold'
                    : 'border-white/15 text-zinc-400'
                }`}
              >
                {hour === null ? '✓ 不知道時間' : '不知道時間'}
              </button>
            </div>

            {hour !== null && (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {SHICHEN_OPTIONS.map((sc) => {
                    const selected = hour === sc.hour;
                    return (
                      <button
                        key={sc.label}
                        type="button"
                        onClick={() => {
                          setHour(sc.hour);
                          setMinute(0);
                        }}
                        className={`p-2.5 rounded-xl border text-center transition ${
                          selected
                            ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                            : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <p className="text-xs font-bold">{sc.label}</p>
                        <p className="text-[10px] text-zinc-400 mt-0.5">{sc.range}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-zinc-400 shrink-0">或精確微調：</span>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={hour}
                    onChange={(e) => setHour(Math.max(0, Math.min(23, Number(e.target.value) || 0)))}
                    className="w-16 px-2 py-1.5 rounded-lg bg-white/5 border border-white/15 text-center text-xs text-white"
                  />
                  <span className="text-xs text-zinc-400">時</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={minute}
                    onChange={(e) => setMinute(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                    className="w-16 px-2 py-1.5 rounded-lg bg-white/5 border border-white/15 text-center text-xs text-white"
                  />
                  <span className="text-xs text-zinc-400">分</span>
                </div>
              </>
            )}
          </div>
        )}

        {/* STEP 4: BIRTH CITY */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-serif-tc text-xl font-black text-white">出生地（真太陽時校正）</h2>
            <div className="grid grid-cols-3 gap-2">
              {Object.keys(CITY_LONGITUDES).map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => setBirthCity(city)}
                  className={`py-2.5 px-2 rounded-xl border text-xs font-medium transition ${
                    birthCity === city
                      ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white font-bold'
                      : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:border-white/25'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 5: FOCUS AREA */}
        {step === 5 && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <h2 className="font-serif-tc text-xl font-black text-white">現在最想解開哪個困惑？</h2>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'wealth' as FocusArea, label: '💰 財運與事業格局' },
                  { id: 'love' as FocusArea, label: '💘 感情與正緣檔案' },
                  { id: 'career' as FocusArea, label: '⚔️ 轉職與方向定位' },
                  { id: 'luck' as FocusArea, label: '⏳ 80 歲大運與避雷' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFocusArea(f.id)}
                    className={`py-3.5 px-3 rounded-xl border text-xs font-bold transition ${
                      focusArea === f.id
                        ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                        : 'bg-white/[0.03] border-white/10 text-zinc-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">（選填）有什麼想跟仙姑說的心事？</label>
              <textarea
                rows={3}
                value={worryNote}
                onChange={(e) => setWorryNote(e.target.value)}
                placeholder="例如：最近考慮換工作，想知道接下來五年的生命劇情怎麼走…"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C81E3A]"
              />
            </div>
          </div>
        )}

        {/* STEP 6: ONCE-IN-A-LIFETIME 21-PIECE CHESS LIFE CHART */}
        {step === 6 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-tc text-lg font-black text-white">
                32 顆象棋終身命盤（總格至 80 歲）
              </h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/25 text-[#FF9BB0] font-bold">
                一生一次
              </span>
            </div>

            {/* Open choice when sealed charts already exist */}
            {sealedCharts.length > 0 && (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/[0.04] border border-white/10">
                <button
                  type="button"
                  onClick={() => setChartChoice('reuse')}
                  className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                    chartChoice === 'reuse'
                      ? 'bg-[#D4AF37]/25 border border-[#D4AF37]/60 text-[#F3D57C]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  📜 沿用已封印命盤 ({sealedCharts.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChartChoice('new');
                    setDraftPieces32([]);
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                    chartChoice === 'new'
                      ? 'bg-[#C81E3A] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  ✨ 另開一副新命盤
                </button>
              </div>
            )}

            {chartChoice === 'reuse' && sealedCharts.length > 0 ? (
              <div className="space-y-3">
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  同一位本人一生只排一次。若本次是同一人回來解盤，請選擇下方已封印的原盤；若是雙胞胎或另一位親友，請點上方「✨ 另開一副新命盤」。
                </p>

                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-0.5">
                  {sealedCharts.map((sc) => {
                    const isPicked = sc.id === selectedSealedId;
                    const isConfirming = confirmDeleteSealedId === sc.id;
                    return (
                      <div
                        key={sc.id}
                        onClick={() => setSelectedSealedId(sc.id)}
                        className={`w-full text-left rounded-2xl p-3.5 border transition space-y-2 cursor-pointer ${
                          isPicked
                            ? 'bg-[#211420] border-[#D4AF37] ring-1 ring-[#D4AF37]/40'
                            : 'bg-[#15121B] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#F3D57C] flex items-center gap-1.5 min-w-0 truncate">
                            <Lock className="w-3.5 h-3.5 shrink-0" /> {sc.ownerName} 的終身命盤
                          </span>
                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="text-[10px] text-zinc-300">
                              收穫 {sc.totalGains} / 付出 {sc.totalLosses}
                            </span>
                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSealedChart(sc.id)}
                                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold"
                                >
                                  確定刪除
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSealedId(null)}
                                  className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200 text-[10px]"
                                >
                                  取消
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSealedId(sc.id)}
                                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] text-zinc-300 hover:text-rose-300 hover:bg-rose-500/20 transition"
                              >
                                <Trash2 className="w-3 h-3" /> 刪除
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {sc.pieces32.slice(0, 16).map((pc, i) => (
                            <span
                              key={i}
                              className={`w-5 h-5 rounded-full bg-[#FFF7E8] flex items-center justify-center font-serif-tc text-[10px] font-black ${
                                pc.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                              }`}
                            >
                              {pc.character}
                            </span>
                          ))}
                          <span className="text-[10px] text-zinc-300 self-center pl-1">…共32顆</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Mode toggle: 新排(洗牌蓋牌) vs 已有照片匯入 */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setChessMode('auto');
                      setDraftPieces32([]);
                    }}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition ${
                      chessMode === 'auto'
                        ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                        : 'bg-white/[0.03] border-white/10 text-zinc-400'
                    }`}
                  >
                    🔀 洗牌盲抽・蓋牌定盤
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChessMode('manual');
                      setDraftPieces32([]);
                    }}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition ${
                      chessMode === 'manual'
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3D57C]'
                        : 'bg-white/[0.03] border-white/10 text-zinc-400'
                    }`}
                  >
                    📷 已有照片・對照輸入
                  </button>
                </div>

                <ChessRitualBoard
                  key={`new_${chessMode}`}
                  mode={chessMode}
                  onPiecesReady={(pcs) => setDraftPieces32(pcs)}
                />
              </div>
            )}
          </div>
        )}

        {/* STEP 7: SUMMARY, COUPON & CHECKOUT */}
        {step === 7 && (
          <div className="space-y-4">
            <h2 className="font-serif-tc text-xl font-black text-white">確認命盤資料與啟封結帳</h2>

            <div className="rounded-xl bg-[#19141E] border border-[#D4AF37]/25 p-3.5 text-xs text-zinc-300 space-y-1">
              <p className="text-[#F3D57C] font-bold">即將為你啟封「兩套命盤，看你一生」終身命盤：</p>
              <p>
                {name || '善信'}（{gender === 'female' ? '女' : '男'}）·{' '}
                {calendarType === 'solar' ? '國曆' : '農曆'} {year}/{month}/{day}{' '}
                {hour === null ? '時辰未知' : `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`}{' '}
                · {birthCity}
              </p>
              <p className="text-[#FF9BB0]">
                ✓ 已定盤 32 顆象棋終身命盤（一生一次永久封印）
              </p>
            </div>

            {/* Pricing & Coupon Redemption Card */}
            <div className="rounded-2xl bg-gradient-to-b from-[#23141E] to-[#15111A] border border-[#D4AF37]/45 p-4 space-y-3">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#F3D57C]">兩套命盤，看你一生｜終身命盤</p>
                  <p className="text-[11px] text-zinc-200 mt-0.5 leading-snug">
                    {appliedCoupon ? (
                      <>
                        原價 <span className="line-through text-zinc-400">NT${lifePrice.originalPrice.toLocaleString('en-US')}</span>
                        <span className="ml-2 text-emerald-300 font-bold">
                          已套用優惠碼折抵
                        </span>
                      </>
                    ) : (
                      <span className="text-[#FFE184] font-bold">
                        {lifePrice.priceBannerText}
                      </span>
                    )}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-zinc-300 block">結帳金額</span>
                  <span className="font-serif-tc text-2xl font-black text-[#F3D57C]">
                    NT$ {finalPrice}
                  </span>
                </div>
              </div>

              {/* Coupon Input */}
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <label className="text-[11px] text-zinc-300 flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-[#D4AF37]" /> 有優惠碼嗎？輸入即刻折價
                </label>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono font-black text-emerald-300">
                        {appliedCoupon.code}
                      </span>
                      <span className="text-zinc-200 ml-1.5 text-[11px]">
                        （{appliedCoupon.label} · NT$ {appliedCoupon.finalPrice}
                        {(appliedCoupon.maxUsesPerUser ?? 0) > 0
                          ? ` · 每 LINE 帳號限 ${appliedCoupon.maxUsesPerUser} 次`
                          : ''}
                        ）
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                        setPayError(null);
                      }}
                      className="text-[11px] text-zinc-300 hover:text-white underline shrink-0"
                    >
                      移除
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        setCouponError(null);
                      }}
                      placeholder="請輸入優惠碼"
                      className="flex-1 px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white font-mono placeholder:text-zinc-400 focus:outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="button"
                      disabled={couponChecking}
                      onClick={handleApplyCoupon}
                      className="px-4 py-2.5 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] text-xs font-bold hover:bg-[#D4AF37]/30 disabled:opacity-50 shrink-0"
                    >
                      {couponChecking ? '驗證中…' : '套用'}
                    </button>
                  </div>
                )}
                {couponError && (
                  <p className="text-[11px] text-rose-300 font-bold">{couponError}</p>
                )}
              </div>

              {payError && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 space-y-2">
                  <p className="text-[11px] text-rose-200 leading-relaxed font-medium">
                    {payError}
                  </p>
                  {!lineUser && (
                    <button
                      type="button"
                      onClick={() => handleLineLoginFromOnboarding(7)}
                      className="w-full py-2 rounded-lg bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-black transition"
                    >
                      立即用 LINE 登入（保留剛排好的 32 顆棋局）
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action */}
      <div className="p-5 border-t border-white/10 bg-[#0D0C11]">
        {step < totalSteps - 1 ? (
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => setStep(step + 1)}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-bold text-sm crimson-glow disabled:opacity-40 hover:brightness-110 transition flex items-center justify-center gap-1"
          >
            {step === 0 ? '我已了解守則，開始排盤' : '下一步'} <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={redeeming || payingEcpay}
            onClick={handleFinalCheckoutOrUnlock}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#C81E3A] text-white font-black text-sm shadow-xl hover:brightness-110 disabled:opacity-50 transition flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            {redeeming
              ? '正在核銷優惠碼並啟封終身命盤…'
              : payingEcpay
              ? '正在前往綠界安全結帳頁…'
              : finalPrice === 0
              ? '✓ 使用 0 元優惠碼・立即免費啟封終身命盤'
              : `前往綠界安全結帳・啟封終身命盤（NT$ ${finalPrice}）`}
          </button>
        )}
      </div>
    </div>
  );
};
