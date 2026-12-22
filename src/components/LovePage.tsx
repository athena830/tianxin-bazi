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

/** Full-bleed watercolor cloth banner held by 天使仙仙 & 惡魔姑姑 with 2-line headline centered on the white cloth */
const LoveClothBanner: React.FC<{ line1: string; line2: string }> = ({ line1, line2 }) => (
  <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden shadow-md border border-[#E8C5CC]/60 bg-[#FFF5F0]">
    <img
      src="/images/love-banner.jpg"
      alt="天使仙仙與惡魔姑姑拉布條"
      className="w-full h-full object-cover"
    />
    {/* Text sits strictly inside the central white cloth zone — never overlaps either character's face */}
    <div className="absolute left-[23%] right-[23%] top-[43%] bottom-[13%] flex flex-col items-center justify-center text-center px-2">
      <p className="font-serif-tc text-[13px] sm:text-sm font-black text-[#4A202A] leading-tight tracking-wide">
        {line1}
      </p>
      <p className="font-serif-tc text-[13px] sm:text-sm font-black text-[#9E243D] leading-tight tracking-wide mt-0.5">
        {line2}
      </p>
    </div>
  </div>
);

/** Fixed 3-layer Dual-Voice + Chart card: 天使仙仙說 -> 惡魔姑姑說 -> 命盤怎麼說 */
const LoveSectionCard: React.FC<{ section: LoveSectionBlock }> = ({ section }) => (
  <section className="rounded-3xl bg-white/88 backdrop-blur-sm border border-[#F0D3D9] p-4 sm:p-5 space-y-3.5 shadow-[0_6px_24px_rgba(180,100,120,0.08)]">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FCE4EA] text-[#A82C4A]">
        {section.badge}
      </span>
      <h2 className="font-serif-tc text-lg font-black text-[#3B1F27] flex-1">
        {section.title}
      </h2>
    </div>

    {/* Layer 1: 天使仙仙說 */}
    <div className="flex items-start gap-2.5 rounded-2xl bg-[#FFFBF2] border border-[#EED9A8] p-3">
      <img
        src="/images/angel-xianxian.jpg"
        alt="天使仙仙"
        className="w-11 h-11 rounded-full object-cover object-top border-2 border-[#E4C275] shrink-0 shadow-sm"
      />
      <div className="min-w-0 space-y-0.5">
        <p className="text-[11px] font-black text-[#9A6B16]">👼 天使仙仙說</p>
        <p className="text-xs text-[#4A3520] leading-relaxed font-medium">
          「{section.angelSays}」
        </p>
      </div>
    </div>

    {/* Layer 2: 惡魔姑姑說 */}
    <div className="flex items-start gap-2.5 rounded-2xl bg-[#FFF2F4] border border-[#F1BBC6] p-3">
      <img
        src="/images/devil-gugu.jpg"
        alt="惡魔姑姑"
        className="w-11 h-11 rounded-full object-cover object-top border-2 border-[#C8324E] shrink-0 shadow-sm"
      />
      <div className="min-w-0 space-y-0.5">
        <p className="text-[11px] font-black text-[#A81C38]">😈 惡魔姑姑說</p>
        <p className="text-xs text-[#4B1E28] leading-relaxed font-medium">
          「{section.devilSays}」
        </p>
      </div>
    </div>

    {/* Layer 3: 命盤怎麼說 */}
    <div className="rounded-2xl bg-[#FFF9F6] border border-[#EFDCD4] p-3.5 space-y-2.5">
      <p className="text-[11px] font-black text-[#7C4452] tracking-wider flex items-center gap-1">
        <Sparkles className="w-3.5 h-3.5 text-[#C84B66]" /> 命盤怎麼說
      </p>
      <p className="text-xs text-[#432B31] leading-relaxed whitespace-pre-line">
        {section.chartSays}
      </p>
      {section.highlights.length > 0 && (
        <ul className="space-y-1.5 pt-1.5 border-t border-[#F0DDD5]">
          {section.highlights.map((h, i) => (
            <li
              key={i}
              className="text-[11px] text-[#5C3A42] leading-relaxed flex items-start gap-1.5"
            >
              <span className="text-[#C84B66] font-bold shrink-0">✿</span>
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

  // Birth input / 1-time correction modal (reuses CalendarBirthModal with strict real-date validation)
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
    showToast('✿ 桃花格五隻棋已永久鎖定，感情正緣完整版已為你展開！');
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
        showToast(`✿ 已為「${res.profile.name}」建立生辰，請先查看免費感情預覽`);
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
    <div className="min-h-screen w-full max-w-[430px] mx-auto bg-gradient-to-b from-[#FFF6F2] via-[#FFF9F6] to-[#FDEEF1] text-[#3B1F27] flex flex-col border-x border-[#F2D5DC] relative">
      {/* Top Soft Watercolor Header */}
      <header className="sticky top-0 z-30 h-14 px-4 bg-[#FFF7F4]/92 backdrop-blur-md border-b border-[#F2D5DC] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 px-2 py-1.5 -ml-2 rounded-lg text-[#6B3A47] hover:bg-[#FCE4EA] text-xs font-bold shrink-0 transition"
        >
          <ArrowLeft className="w-4 h-4" /> 返回
        </button>

        <div className="text-center min-w-0">
          <p className="font-serif-tc text-sm font-black text-[#4A202A] truncate">
            感情正緣・溫柔陪伴版
          </p>
          <p className="text-[10px] text-[#9E4A5E] truncate">
            天使仙仙 👼 × 惡魔姑姑 😈
          </p>
        </div>

        <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#FCE4EA] text-[#A82C4A] font-bold shrink-0">
          {unlocked ? '已解鎖' : '免費預覽'}
        </span>
      </header>

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[390px] px-4 py-2.5 rounded-2xl bg-[#4A202A]/95 text-[#FFF7F4] text-xs text-center font-bold shadow-2xl">
          {toast}
        </div>
      )}

      <main className="flex-1 px-4 pt-4 pb-8 space-y-5">
        {/* Full-bleed Watercolor Hero Card */}
        <section className="relative rounded-3xl overflow-hidden shadow-lg border border-[#F0CFD7] bg-[#FFF2EE]">
          <img
            src="/images/love-hero.jpg"
            alt="天使仙仙與惡魔姑姑水彩主視覺"
            className="w-full aspect-[3/4] object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#FFF5F2] via-[#FFF5F2]/65 to-transparent pointer-events-none" />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <span className="px-3 py-1 rounded-full bg-white/85 backdrop-blur-sm border border-[#F0CFD7] text-[11px] font-bold text-[#9E243D] shadow-sm">
              🌸 八字 × 桃花格五隻棋
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#C84B66]/90 text-[10px] font-bold text-white shadow-sm">
              獨立戀愛解盤
            </span>
          </div>

          <div className="absolute bottom-0 inset-x-0 p-5 space-y-2.5 text-center">
            <p className="text-[11px] font-bold text-[#9E4A5E] tracking-widest">
              談戀愛時，腦袋裡總有兩個聲音
            </p>
            <h1 className="font-serif-tc text-2xl font-black text-[#3B1F27] leading-snug">
              他一定是喜歡我？醒醒吧。
              <span className="block text-sm font-bold text-[#A82C4A] mt-1">
                你的正緣，什麼時候出現？
              </span>
            </h1>
            <p className="text-[11px] text-[#6B444E] leading-relaxed">
              天使仙仙懂你的心動，惡魔姑姑幫你看清現實，再用八字＋桃花格五隻棋溫柔陪你找答案。
            </p>
          </div>
        </section>

        {/* === UNLOGGED STATE: Sample 1-section demo + Transparent Pricing + LINE Login === */}
        {!lineUser && (
          <div className="space-y-4">
            {/* LINE Login Card (First: Login -> then Birth Info) */}
            <div className="rounded-3xl bg-white/92 border border-[#06C755]/45 p-4 space-y-2.5 shadow-sm">
              <p className="text-xs font-black text-[#2C2426] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 先用 LINE 登入，免費看你的感情特質預覽
              </p>
              <p className="text-[11px] text-[#6B4E56] leading-relaxed">
                登入後輸入（或帶入）生辰，即可免費看你的雙聲音感情特質＋正緣年份區間；付費解鎖後才會抽取並永久綁定你的「桃花格五隻棋」。
              </p>
              <button
                type="button"
                onClick={onLineLogin}
                className="w-full py-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-md"
              >
                用 LINE 登入並開始免費預覽
              </button>
            </div>

            {/* Sample Dual-Voice Demo Section (No login required) */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#9E4A5E] px-1">
                ✿ 雙聲音解盤示範（範例：乙木日主）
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
            <section className="rounded-3xl bg-white/90 border border-[#F0CFD7] p-4 space-y-2.5 text-xs text-[#54343D] shadow-sm">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-serif-tc text-base font-black text-[#3B1F27]">
                  感情正緣・收費說明
                </h2>
                <span className="font-serif-tc text-xl font-black text-[#A82C4A]">
                  NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}
                </span>
              </div>
              <ul className="space-y-1.5 text-[11px] leading-relaxed">
                <li>• <strong>免費預覽</strong>：LINE 登入填寫生辰，免費看感情特質雙聲音各一句＋正緣年份區間模糊版。</li>
                <li>• <strong>完整版解鎖（NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}）</strong>：一次付款永久解鎖單一命盤（綁 LINE 帳號＋命盤），抽並鎖定「桃花格五隻棋」展開完整五節個人化解析。</li>
                <li>• <strong>與終身命盤分開販售</strong>：已買終身命盤者不自動包含本產品；若已有終身命盤，解鎖本產品後將直接沿用原盤的桃花格五隻棋，不重抽。</li>
                <li>• <strong>付款與生辰修正</strong>：透過綠界科技（ECPay）安全收款；解鎖後若發現生辰填錯，可免費修正一次重算八字（不重抽桃花格）。</li>
              </ul>
            </section>
          </div>
        )}

        {/* === LOGGED-IN STATE === */}
        {lineUser && (
          <div className="space-y-4">
            {/* Chart Switcher + Add New Birth */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-[11px] font-bold text-[#8B5A67] shrink-0">命盤：</span>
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
                        ? 'bg-[#C84B66] border-[#C84B66] text-white shadow-sm'
                        : 'bg-white/85 border-[#ECC8D1] text-[#6B3A47] hover:border-[#C84B66]'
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
                className="px-2.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border border-dashed border-[#C84B66] text-[#A82C4A] bg-white/70 hover:bg-[#FCE4EA] transition shrink-0 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> 新增生辰
              </button>
            </div>

            {effectiveSample ? (
              <div className="rounded-3xl bg-white/92 border border-[#F0CFD7] p-5 text-center space-y-3 shadow-sm">
                <p className="font-serif-tc text-base font-black text-[#3B1F27]">
                  先建立你的生辰資料，開啟免費感情預覽
                </p>
                <p className="text-xs text-[#6B444E] leading-relaxed">
                  填寫暱稱、性別、出生年月日、時間與地點後，即可免費看你的雙聲音感情特質與正緣年份區間。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBirthModalMode('create');
                    setBirthModalError(null);
                    setBirthModalOpen(true);
                  }}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#C84B66] to-[#A82C4A] text-white text-xs font-black shadow-md hover:brightness-105 transition"
                >
                  填寫生辰・看我的免費感情預覽
                </button>
              </div>
            ) : (
              <>
                {/* Current Chart Summary Chip */}
                <div className="rounded-2xl bg-white/85 border border-[#F0D3D9] px-4 py-3 flex items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#3B1F27] truncate">
                      {cleanName}（{chart.input.gender === 'male' ? '男' : '女'}）·{' '}
                      {preview.dayMasterLabel}
                    </p>
                    <p className="text-[11px] text-[#7A505B]">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FCE4EA] text-[#A82C4A] text-[11px] font-bold hover:bg-[#F9D0DB] transition shrink-0"
                    >
                      <Pencil className="w-3 h-3" /> 修正生辰（剩 1 次）
                    </button>
                  )}
                  {unlocked && birthEditCount >= 1 && (
                    <span className="text-[10px] text-[#8B5A67]">生辰已修正過 1 次</span>
                  )}
                </div>

                {/* === FREE PREVIEW (BEFORE PAYMENT — NO PEACH CHESS DRAW) === */}
                {!unlocked && (
                  <div className="space-y-4">
                    <section className="rounded-3xl bg-white/92 border border-[#F0CFD7] p-4 sm:p-5 space-y-3.5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FCE4EA] text-[#A82C4A]">
                          免費預覽
                        </span>
                        <span className="text-[11px] text-[#8B5A67]">
                          {loadingStatus ? '讀取狀態中…' : '依你的八字即時生成'}
                        </span>
                      </div>

                      <h2 className="font-serif-tc text-lg font-black text-[#3B1F27]">
                        {cleanName} 的感情特質一句話
                      </h2>

                      <LoveClothBanner
                        line1={preview.traitBannerLine1}
                        line2={preview.traitBannerLine2}
                      />

                      <div className="flex items-start gap-2.5 rounded-2xl bg-[#FFFBF2] border border-[#EED9A8] p-3">
                        <img
                          src="/images/angel-xianxian.jpg"
                          alt="天使仙仙"
                          className="w-10 h-10 rounded-full object-cover object-top border-2 border-[#E4C275] shrink-0"
                        />
                        <div>
                          <p className="text-[11px] font-black text-[#9A6B16]">👼 天使仙仙說</p>
                          <p className="text-xs text-[#4A3520] leading-relaxed">
                            「{preview.angelSays}」
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 rounded-2xl bg-[#FFF2F4] border border-[#F1BBC6] p-3">
                        <img
                          src="/images/devil-gugu.jpg"
                          alt="惡魔姑姑"
                          className="w-10 h-10 rounded-full object-cover object-top border-2 border-[#C8324E] shrink-0"
                        />
                        <div>
                          <p className="text-[11px] font-black text-[#A81C38]">😈 惡魔姑姑說</p>
                          <p className="text-xs text-[#4B1E28] leading-relaxed">
                            「{preview.devilSays}」
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#FFF8F5] border border-[#F0DDD5] p-3.5 space-y-1">
                        <p className="text-[11px] font-black text-[#9E243D]">
                          🌸 正緣大概年份區間（預覽）
                        </p>
                        <p className="font-serif-tc text-base font-black text-[#3B1F27]">
                          {preview.vagueYearWindow}
                        </p>
                        <p className="text-[11px] text-[#6B444E] leading-relaxed">
                          {preview.vagueTimingNote}
                        </p>
                      </div>
                    </section>

                    {/* Unlock Purchase Card */}
                    <section className="rounded-3xl bg-gradient-to-b from-[#FFF1F4] to-white border-2 border-[#E5A7B8] p-5 space-y-3.5 shadow-md">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C84B66] text-white">
                            <Lock className="w-3 h-3" /> 解鎖這份命盤完整版
                          </span>
                          <h3 className="font-serif-tc text-lg font-black text-[#3B1F27] mt-1.5">
                            {cleanName} 的感情正緣完整解盤
                          </h3>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-serif-tc text-2xl font-black text-[#A82C4A]">
                            NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}
                          </span>
                          <span className="block text-[10px] text-[#8B5A67]">單一命盤一次付費</span>
                        </div>
                      </div>

                      <ul className="text-xs text-[#54343D] space-y-1.5 leading-relaxed">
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
                        <p className="text-xs text-[#A81C38] bg-[#FFE4EA] border border-[#F1BBC6] rounded-xl px-3 py-2 font-bold">
                          {payError}
                        </p>
                      )}

                      <button
                        type="button"
                        disabled={paying}
                        onClick={handleCheckoutLove}
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C84B66] to-[#A82C4A] text-white font-black text-sm shadow-lg hover:brightness-105 disabled:opacity-50 transition flex items-center justify-center gap-1.5"
                      >
                        <Heart className="w-4 h-4 fill-white" />
                        {paying
                          ? '正在前往綠界安全結帳…'
                          : `解鎖這份命盤的感情正緣（NT$${LOVE_PRODUCT_PRICING.CURRENT_PRICE}）`}
                      </button>

                      <p className="text-[10px] text-center text-[#8B5A67]">
                        綠界 ECPay 安全付款・一次付費永久保存・僅解鎖目前這份命盤
                      </p>
                    </section>
                  </div>
                )}

                {/* === UNLOCKED BUT PEACH 5 PIECES NOT YET DRAWN (5-PIECE RITUAL ONLY) === */}
                {unlocked && !peachPieces && (
                  <section className="rounded-3xl bg-white/95 border-2 border-[#E5A7B8] p-5 space-y-4 shadow-md text-center">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-3 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 已解鎖・最後一步
                      </span>
                      <h2 className="font-serif-tc text-xl font-black text-[#3B1F27]">
                        親手抽出你的「桃花格五隻棋」
                      </h2>
                      <p className="text-xs text-[#6B444E] leading-relaxed">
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
                                ? 'bg-[#FFF8EB] border-[#D4AF37] shadow-md'
                                : isNext
                                ? 'bg-[#FCE4EA] border-[#C84B66] animate-pulse cursor-pointer'
                                : 'bg-[#F8EFF2] border-[#E8CED5] opacity-60'
                            }`}
                          >
                            <span className="text-[10px] text-[#8B5A67] font-bold">
                              {POSITION_LABELS[posIdx]}
                            </span>
                            <span
                              className={`font-serif-tc text-2xl font-black ${
                                revealed
                                  ? pc.isRed
                                    ? 'text-[#C81E3A]'
                                    : 'text-[#1F1B22]'
                                  : 'text-[#C84B66]'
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
                                ? 'bg-[#FFF8EB] border-[#D4AF37] shadow-md'
                                : isNext
                                ? 'bg-[#FCE4EA] border-[#C84B66] animate-pulse cursor-pointer'
                                : 'bg-[#F8EFF2] border-[#E8CED5] opacity-60'
                            }`}
                          >
                            <span className="text-[10px] text-[#8B5A67] font-bold">
                              {POSITION_LABELS[posIdx]}
                            </span>
                            <span
                              className={`font-serif-tc text-2xl font-black ${
                                revealed
                                  ? pc.isRed
                                    ? 'text-[#C81E3A]'
                                    : 'text-[#1F1B22]'
                                  : 'text-[#C84B66]'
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
                                ? 'bg-[#FFF8EB] border-[#D4AF37] shadow-md'
                                : isNext
                                ? 'bg-[#FCE4EA] border-[#C84B66] animate-pulse cursor-pointer'
                                : 'bg-[#F8EFF2] border-[#E8CED5] opacity-60'
                            }`}
                          >
                            <span className="text-[10px] text-[#8B5A67] font-bold">
                              {POSITION_LABELS[posIdx]}
                            </span>
                            <span
                              className={`font-serif-tc text-2xl font-black ${
                                revealed
                                  ? pc.isRed
                                    ? 'text-[#C81E3A]'
                                    : 'text-[#1F1B22]'
                                  : 'text-[#C84B66]'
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
                      <p className="text-xs text-[#A81C38] font-bold">{peachError}</p>
                    )}

                    <button
                      type="button"
                      disabled={revealedCount < 5 || lockingPeach}
                      onClick={handleConfirmLockPeach}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C84B66] to-[#A82C4A] text-white font-black text-sm shadow-lg disabled:opacity-40 transition"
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
                    <section className="rounded-3xl bg-white/92 border border-[#F0CFD7] p-4 space-y-3 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#A82C4A]">
                          🌸 專屬桃花格五隻棋（已鎖定）
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FCE4EA] text-[#8B3A4D] font-bold">
                          {peachSource === 'lifetime' ? '沿用終身命盤桃花格' : '感情正緣鎖定'}
                        </span>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 text-center">
                        {peachPieces.map((pc, idx) => (
                          <div
                            key={`${pc.index}_${idx}`}
                            className="rounded-xl bg-[#FFF8EB] border border-[#E6C785] py-2 px-1"
                          >
                            <span className="block text-[10px] text-[#8B6A36] font-bold">
                              {POSITION_LABELS[idx]}
                            </span>
                            <span
                              className={`font-serif-tc text-xl font-black ${
                                pc.isRed ? 'text-[#C81E3A]' : 'text-[#1F1B22]'
                              }`}
                            >
                              {pc.character}
                            </span>
                          </div>
                        ))}
                      </div>

                      <p className="text-[11px] text-[#5C3A42] leading-relaxed">
                        {fullReading.peachFormationSummary}
                      </p>
                    </section>

                    {/* 5 Personalized Dual-Voice Sections */}
                    {fullReading.sections.map((sec) => (
                      <LoveSectionCard key={sec.id} section={sec} />
                    ))}

                    {/* 桃花日：連現有行動月曆本月＋下月免費版（不另做桃花月曆） */}
                    <section className="rounded-3xl bg-gradient-to-b from-[#FFF3F6] to-white border border-[#EBBBC8] p-5 space-y-3 shadow-sm">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-[#C84B66]" />
                        <h3 className="font-serif-tc text-base font-black text-[#3B1F27]">
                          想知道這個月哪幾天「桃花日」最旺？
                        </h3>
                      </div>
                      <p className="text-xs text-[#5C3A42] leading-relaxed">
                        你的個人行動月曆已免費開放「本節氣月＋下節氣月」的桃花日、貴人日與進財日，並可一鍵下載固定編號的 .ics 匯入 Google／Apple 行事曆；若想看一整年好日子，可再選購行動月曆 NT${CALENDAR_PRODUCT_PRICING.PROMO_PRICE}／年（每年續費一次・不自動扣款）。
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenActionCalendar(chart)}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D49B4B] to-[#C84B66] text-white font-black text-xs shadow-md hover:brightness-105 transition flex items-center justify-center gap-1.5"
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
