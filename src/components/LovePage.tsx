import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Heart,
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
import { fetchLoveStatus, lockPeachPieces } from '../lib/loveApi';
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
import { SiteFooter, type LegalRoute } from './SiteFooter';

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
    {/* Text sits strictly inside the central blank ivory cloth zone — never covers either character's face */}
    <div className="absolute left-[27%] right-[27%] top-[44%] bottom-[16%] flex flex-col items-center justify-center text-center px-1.5">
      <p className="font-serif-tc text-xs sm:text-[13px] font-black text-[#2C141A] leading-tight">
        {line1}
      </p>
      <p className="font-serif-tc text-xs sm:text-[13px] font-black text-[#A81430] leading-tight mt-0.5">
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
      <div className="min-w-0 space-y-0.5">
        <p className="text-[11px] font-black text-[#F3D57C]">👼 天使仙仙說</p>
        <p className="text-xs text-[#FFF3DB] leading-relaxed font-medium">
          「{section.angelSays}」
        </p>
      </div>
    </div>

    {/* Layer 2: 惡魔姑姑說 */}
    <div className="flex items-start gap-2.5 rounded-2xl bg-[#27111A]/90 border border-[#C81E3A]/55 p-3">
      <img
        src="/images/devil-gugu.jpg"
        alt="惡魔姑姑"
        className="w-11 h-11 rounded-full object-cover object-top border-2 border-[#FF5C85] shrink-0 shadow-md"
      />
      <div className="min-w-0 space-y-0.5">
        <p className="text-[11px] font-black text-[#FF8CA6]">😈 惡魔姑姑說</p>
        <p className="text-xs text-[#FFE5EC] leading-relaxed font-medium">
          「{section.devilSays}」
        </p>
      </div>
    </div>

    {/* Layer 3: 命盤怎麼說 */}
    <div className="rounded-2xl bg-black/35 border border-white/10 p-3.5 space-y-2.5">
      <p className="text-[11px] font-black text-[#F3D57C] tracking-wider flex items-center gap-1">
        <Sparkles className="w-3.5 h-3.5 text-[#FF7A9C]" /> 命盤怎麼說
      </p>
      <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-line">
        {section.chartSays}
      </p>
      {section.highlights.length > 0 && (
        <ul className="space-y-1.5 pt-2 border-t border-white/10">
          {section.highlights.map((h, i) => (
            <li
              key={i}
              className="text-[11px] text-zinc-300 leading-relaxed flex items-start gap-1.5"
            >
              <span className="text-[#F3D57C] font-bold shrink-0">✦</span>
              <span>{h}</span>
            </li>
          ))}
        </ul>
      )}
    </div>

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
  const effectiveSample = isSample || !lineUser;
  const cleanName =
    chart.input.name.replace(/（[^）]*範例）|\([^)]*範例\)/g, '').trim() || '善信';

  const [unlocked, setUnlocked] = useState(false);
  const [peachPieces, setPeachPieces] = useState<ChessPiece[] | null>(null);
  const [peachSource, setPeachSource] = useState<'love' | 'lifetime' | null>(null);
  const [birthEditCount, setBirthEditCount] = useState(0);
  const [canEditBirth, setCanEditBirth] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);

  // Payment state
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  // 5-piece Peach Blossom draw ritual (only AFTER paid unlock if no locked peach pieces exist yet)
  const [draftDeck5, setDraftDeck5] = useState<ChessPiece[]>(() => draw5QuickPieces());
  const [revealedCount, setRevealedCount] = useState(0);
  const [lockingPeach, setLockingPeach] = useState(false);
  const [peachError, setPeachError] = useState<string | null>(null);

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
      return;
    }

    let active = true;
    setLoadingStatus(true);
    fetchLoveStatus(chart.id).then((res) => {
      if (!active) return;
      setUnlocked(Boolean(res.unlocked));
      setPeachPieces(res.peachPieces && res.peachPieces.length === 5 ? res.peachPieces : null);
      setPeachSource(res.peachSource || null);
      setBirthEditCount(res.birthEditCount || 0);
      setCanEditBirth(Boolean(res.canEditBirth));
      setLoadingStatus(false);
    });
    return () => {
      active = false;
    };
  }, [chart.id, lineUser?.id, effectiveSample]);

  const preview = useMemo(
    () => generateLovePreview(chart.input, chart.chart),
    [chart.input, chart.chart]
  );

  const fullReading = useMemo(() => {
    if (!unlocked || !peachPieces || peachPieces.length !== 5) return null;
    return generateLoveFullReading(chart.input, chart.chart, peachPieces);
  }, [unlocked, peachPieces, chart.input, chart.chart]);

  const handleCheckoutLove = async () => {
    setPayError(null);
    if (!lineUser) {
      onLineLogin();
      return;
    }
    if (effectiveSample) {
      setBirthModalMode('create');
      setBirthModalError(null);
      setBirthModalOpen(true);
      return;
    }
    setPaying(true);
    const res = await createEcpayOrder('love_report', undefined, {
      chartId: chart.id,
      chartLabel: `${cleanName}（${chart.input.year}/${chart.input.month}/${chart.input.day}）`,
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
    setLockingPeach(true);
    setPeachError(null);
    const res = await lockPeachPieces(chart.id, draftDeck5, 'love');
    setLockingPeach(false);
    if (!res.ok || !res.peachPieces) {
      setPeachError(res.error || '鎖定桃花格失敗，請稍後再試');
      return;
    }
    setPeachPieces(res.peachPieces);
    setPeachSource(res.peachSource || 'love');
    showToast('🌸 桃花格五隻棋已永久鎖定，感情正緣完整版已為你展開！');
  };

  const handleSubmitBirthModal = async (val: CalendarBirthFormValue) => {
    setBirthModalError(null);
    if (!lineUser) {
      onLineLogin();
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
    showToast('✓ 已完成生辰修正並重算八字（原本鎖定的桃花格五隻棋維持不變）');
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
            感情正緣・雙聲音解盤
          </p>
          <p className="text-[10px] text-[#F3D57C] truncate">
            天使仙仙 👼 × 惡魔姑姑 😈
          </p>
        </div>

        <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#C81E3A]/25 border border-[#C81E3A]/45 text-[#FF9BB0] font-bold shrink-0">
          {unlocked ? '已解鎖' : '免費預覽'}
        </span>
      </header>

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[390px] px-4 py-2.5 rounded-2xl bg-[#1F1722]/95 border border-[#D4AF37]/55 text-xs text-[#F3D57C] text-center font-bold shadow-2xl">
          {toast}
        </div>
      )}

      <main className="flex-1 px-4 pt-4 pb-8 space-y-5">
        {/* Full-bleed Crimson-Gold Peach Blossom Hero Card (天使仙仙 × 惡魔姑姑) */}
        <section className="relative rounded-3xl overflow-hidden shadow-2xl border border-[#D4AF37]/40 bg-[#120B10]">
          <img
            src="/images/love-hero-home.jpg"
            alt="天使仙仙與惡魔姑姑紅金國風桃花紅線主視覺"
            className="w-full aspect-[3/4] object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/45 to-black/15 pointer-events-none" />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <span className="px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-[#FF9BB0]/45 text-[11px] font-bold text-[#FFD1DC]">
              🌸 八字 × 桃花格五隻棋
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
              他一定是喜歡我？醒醒吧。
              <span className="block text-sm font-bold text-[#FF9BB0] mt-1">
                你的正緣，什麼時候出現？
              </span>
            </h1>
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              天使仙仙懂你的心動，惡魔姑姑幫你看清現實，再用八字＋桃花格五隻棋陪你找到答案。
            </p>
          </div>
        </section>

        {/* === UNLOGGED STATE: Sample 1-section demo + Transparent Pricing + LINE Login === */}
        {!lineUser && (
          <div className="space-y-4">
            {/* LINE Login Card (First: Login -> then Birth Info) */}
            <div className="rounded-3xl bg-[#16131E] border border-[#06C755]/45 p-4 space-y-2.5 shadow-lg">
              <p className="text-xs font-black text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 先用 LINE 登入，免費看你的感情特質預覽
              </p>
              <p className="text-[11px] text-zinc-300 leading-relaxed">
                登入後輸入（或帶入）生辰，即可免費看你的雙聲音感情特質＋正緣年份區間；付費解鎖後才會抽取並永久綁定你的「桃花格五隻棋」。
              </p>
              <button
                type="button"
                onClick={onLineLogin}
                className="w-full py-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
              >
                用 LINE 登入並開始免費預覽
              </button>
            </div>

            {/* Sample Dual-Voice Demo Section (No login required) */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#F3D57C] px-1">
                ✦ 雙聲音解盤示範（範例：乙木日主）
              </p>
              <LoveSectionCard
                section={{
                  id: 'style',
                  badge: '雙聲音示範',
                  title: '你在愛裡的樣子',
                  bannerLine1: preview.traitBannerLine1,
                  bannerLine2: preview.traitBannerLine2,
                  angelSays: preview.angelSays,
                  devilSays: preview.devilSays,
                  chartSays:
                    '登入並輸入你的出生資料後，這裡會依你的八字日主、夫妻宮與專屬桃花格五隻棋，寫出只屬於你的完整五節感情解盤（含你在愛裡的樣子、正緣檔案、正緣時間、避雷指南、今年三件行動清單）。',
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
                <li>• <strong className="text-white">免費預覽</strong>：LINE 登入填寫生辰，免費看感情特質雙聲音各一句＋正緣年份區間模糊版。</li>
                <li>• <strong className="text-white">完整版解鎖（NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}）</strong>：一次付款永久解鎖單一命盤（綁 LINE 帳號＋命盤），抽並鎖定「桃花格五隻棋」展開完整五節個人化解析。</li>
                <li>• <strong className="text-white">與終身命盤分開販售</strong>：已買終身命盤者不自動包含本產品；若已有終身命盤，解鎖本產品後將直接沿用原盤的桃花格五隻棋，不重抽。</li>
                <li>• <strong className="text-white">付款與生辰修正</strong>：透過綠界科技（ECPay）安全收款；解鎖後若發現生辰填錯，可免費修正一次重算八字（不重抽桃花格）。</li>
              </ul>
            </section>
          </div>
        )}

        {/* === LOGGED-IN STATE === */}
        {lineUser && (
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
                  填寫暱稱、性別、出生年月日、時間與地點後，即可免費看你的雙聲音感情特質與正緣年份區間。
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
                      {cleanName}（{chart.input.gender === 'male' ? '男' : '女'}）·{' '}
                      <span className="text-[#F3D57C]">{preview.dayMasterLabel}</span>
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {chart.input.calendarType === 'lunar' ? '農曆' : '國曆'} {chart.input.year}/
                      {chart.input.month}/{chart.input.day} · 夫妻宮「{preview.spousePalaceZhi}」
                    </p>
                  </div>
                  {canEditBirth && (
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
                  {unlocked && birthEditCount >= 1 && (
                    <span className="text-[10px] text-zinc-400">生辰已修正過 1 次</span>
                  )}
                </div>

                {/* === FREE PREVIEW (BEFORE PAYMENT — NO PEACH CHESS DRAW) === */}
                {!unlocked && (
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
                        <div>
                          <p className="text-[11px] font-black text-[#F3D57C]">👼 天使仙仙說</p>
                          <p className="text-xs text-[#FFF3DB] leading-relaxed">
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
                        <div>
                          <p className="text-[11px] font-black text-[#FF8CA6]">😈 惡魔姑姑說</p>
                          <p className="text-xs text-[#FFE5EC] leading-relaxed">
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
                            ? '直接沿用您原命盤的「桃花格五隻棋」合參解盤（不重抽）'
                            : '解鎖後親手抽取「桃花格五隻棋」並永久鎖定於這份命盤'}
                        </li>
                        <li>• 完整五節雙聲音解盤：你在愛裡的樣子、正緣檔案、正緣時間、避雷指南、今年三件行動清單</li>
                        <li>• 與終身命盤分開販售；若日後升級終身命盤，這組桃花格五隻棋將原樣保留</li>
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
                    </section>
                  </div>
                )}

                {/* === UNLOCKED BUT PEACH 5 PIECES NOT YET DRAWN (5-PIECE RITUAL ONLY) === */}
                {unlocked && !peachPieces && (
                  <section className="rounded-3xl bg-gradient-to-b from-[#23121C] to-[#130E16] border border-[#D4AF37]/50 p-5 space-y-4 shadow-2xl text-center">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-3 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 已解鎖・最後一步
                      </span>
                      <h2 className="font-serif-tc text-xl font-black text-white">
                        親手抽出你的「桃花格五隻棋」
                      </h2>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        請靜下心想著自己的感情，依序點擊翻開 5 顆象棋（中 → 左 → 右 → 上 → 下）。鎖定後將永久屬於這份命盤，不重抽、不換棋。
                      </p>
                    </div>

                    {/* 5-Piece Cross Grid: 上(3), 左(1) 中(0) 右(2), 下(4) */}
                    <div className="grid grid-cols-3 gap-2.5 max-w-[240px] mx-auto py-2">
                      <div />
                      {([3] as const).map((posIdx) => {
                        const revealed = posIdx < revealedCount;
                        const isNext = posIdx === revealedCount;
                        const pc = draftDeck5[posIdx];
                        return (
                          <button
                            key={posIdx}
                            type="button"
                            onClick={() => handleRevealPeachSlot(posIdx)}
                            className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center transition ${
                              revealed
                                ? 'bg-[#FFF7E8] border-[#D4AF37] shadow-lg'
                                : isNext
                                ? 'bg-[#C81E3A]/30 border-[#FF5C85] animate-pulse cursor-pointer'
                                : 'bg-white/[0.04] border-white/15 opacity-60'
                            }`}
                          >
                            <span
                              className={`text-[10px] font-bold ${
                                revealed ? 'text-[#7A5A28]' : 'text-zinc-400'
                              }`}
                            >
                              {POSITION_LABELS[posIdx]}
                            </span>
                            <span
                              className={`font-serif-tc text-2xl font-black ${
                                revealed
                                  ? pc.isRed
                                    ? 'text-[#C81E3A]'
                                    : 'text-[#141418]'
                                  : 'text-[#F3D57C]'
                              }`}
                            >
                              {revealed ? pc.character : '✿'}
                            </span>
                          </button>
                        );
                      })}
                      <div />

                      {([1, 0, 2] as const).map((posIdx) => {
                        const revealed = posIdx < revealedCount;
                        const isNext = posIdx === revealedCount;
                        const pc = draftDeck5[posIdx];
                        return (
                          <button
                            key={posIdx}
                            type="button"
                            onClick={() => handleRevealPeachSlot(posIdx)}
                            className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center transition ${
                              revealed
                                ? 'bg-[#FFF7E8] border-[#D4AF37] shadow-lg'
                                : isNext
                                ? 'bg-[#C81E3A]/30 border-[#FF5C85] animate-pulse cursor-pointer'
                                : 'bg-white/[0.04] border-white/15 opacity-60'
                            }`}
                          >
                            <span
                              className={`text-[10px] font-bold ${
                                revealed ? 'text-[#7A5A28]' : 'text-zinc-400'
                              }`}
                            >
                              {POSITION_LABELS[posIdx]}
                            </span>
                            <span
                              className={`font-serif-tc text-2xl font-black ${
                                revealed
                                  ? pc.isRed
                                    ? 'text-[#C81E3A]'
                                    : 'text-[#141418]'
                                  : 'text-[#F3D57C]'
                              }`}
                            >
                              {revealed ? pc.character : '✿'}
                            </span>
                          </button>
                        );
                      })}

                      <div />
                      {([4] as const).map((posIdx) => {
                        const revealed = posIdx < revealedCount;
                        const isNext = posIdx === revealedCount;
                        const pc = draftDeck5[posIdx];
                        return (
                          <button
                            key={posIdx}
                            type="button"
                            onClick={() => handleRevealPeachSlot(posIdx)}
                            className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center transition ${
                              revealed
                                ? 'bg-[#FFF7E8] border-[#D4AF37] shadow-lg'
                                : isNext
                                ? 'bg-[#C81E3A]/30 border-[#FF5C85] animate-pulse cursor-pointer'
                                : 'bg-white/[0.04] border-white/15 opacity-60'
                            }`}
                          >
                            <span
                              className={`text-[10px] font-bold ${
                                revealed ? 'text-[#7A5A28]' : 'text-zinc-400'
                              }`}
                            >
                              {POSITION_LABELS[posIdx]}
                            </span>
                            <span
                              className={`font-serif-tc text-2xl font-black ${
                                revealed
                                  ? pc.isRed
                                    ? 'text-[#C81E3A]'
                                    : 'text-[#141418]'
                                  : 'text-[#F3D57C]'
                              }`}
                            >
                              {revealed ? pc.character : '✿'}
                            </span>
                          </button>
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
                        : '鎖定這五隻桃花格棋・展開完整感情正緣'}
                    </button>
                  </section>
                )}

                {/* === UNLOCKED FULL READING (5 PERSONALIZED SECTIONS + PEACH CROSS + ACTION CALENDAR LINK) === */}
                {unlocked && fullReading && peachPieces && (
                  <div className="space-y-4">
                    {/* Locked 5-Piece Peach Blossom Cross Summary */}
                    <section className="rounded-3xl bg-[#18121B] border border-[#D4AF37]/40 p-4 space-y-3 shadow-xl">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#F3D57C]">
                          🌸 專屬桃花格五隻棋（已鎖定）
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/25 border border-[#C81E3A]/45 text-[#FF9BB0] font-bold">
                          {peachSource === 'lifetime' ? '沿用終身命盤桃花格' : '感情正緣鎖定'}
                        </span>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 text-center">
                        {peachPieces.map((pc, idx) => (
                          <div
                            key={`${pc.index}_${idx}`}
                            className="rounded-xl bg-[#FFF7E8] border border-[#D4AF37] py-2 px-1"
                          >
                            <span className="block text-[10px] text-[#7A5A28] font-bold">
                              {POSITION_LABELS[idx]}
                            </span>
                            <span
                              className={`font-serif-tc text-xl font-black ${
                                pc.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                              }`}
                            >
                              {pc.character}
                            </span>
                          </div>
                        ))}
                      </div>

                      <p className="text-[11px] text-zinc-200 leading-relaxed">
                        {fullReading.peachFormationSummary}
                      </p>
                    </section>

                    {/* 5 Personalized Dual-Voice Sections */}
                    {fullReading.sections.map((sec) => (
                      <LoveSectionCard key={sec.id} section={sec} />
                    ))}

                    {/* 桃花日：連現有行動月曆本月＋下月免費版（不另做桃花月曆） */}
                    <section className="rounded-3xl bg-gradient-to-b from-[#23141E] to-[#141019] border border-[#D4AF37]/45 p-5 space-y-3 shadow-xl">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-[#F3D57C]" />
                        <h3 className="font-serif-tc text-base font-black text-white">
                          想知道這個月哪幾天「桃花日」最旺？
                        </h3>
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        你的個人行動月曆已免費開放「本節氣月＋下節氣月」的桃花日、貴人日與進財日，並可一鍵下載固定編號的 .ics 匯入 Google／Apple 行事曆；若想看一整年好日子，可再選購行動月曆 NT${CALENDAR_PRODUCT_PRICING.PROMO_PRICE}／年（每年續費一次・不自動扣款）。
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenActionCalendar(chart)}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] font-black text-xs shadow-lg hover:brightness-110 transition flex items-center justify-center gap-1.5"
                      >
                        <Calendar className="w-4 h-4" /> 前往行動月曆・免費看本月＋下月桃花日 ›
                      </button>
                    </section>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* ECPay-compliant Footer (same email, 3 links, Copyright) */}
      <SiteFooter onNavigateLegal={onNavigateLegal} />

      <CalendarBirthModal
        open={birthModalOpen}
        mode={birthModalMode}
        initial={
          birthModalMode === 'correct'
            ? {
                name: cleanName,
                gender: chart.input.gender,
                calendarType: chart.input.calendarType,
                year: chart.input.year,
                month: chart.input.month,
                day: chart.input.day,
                hour: chart.input.hour,
                minute: chart.input.minute,
                birthCity: chart.input.birthCity,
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
