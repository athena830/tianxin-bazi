import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Heart,
  Home,
  MessageCircle,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react';
import {
  fetchAuthState,
  logoutLine,
  startLineLogin,
  type LineUser,
} from './lib/auth';
import { fetchPublicReviews, type PublicReview } from './lib/reviews';
import {
  clearPendingLifeOrder,
  fetchOrderStatus,
  fetchPendingLifeUnlocks,
  loadPendingLifeOrder,
  markLifeOrderClaimed,
  type PendingLifeUnlockItem,
} from './lib/payments';
import type { BirthInput, GeneratedReport } from './types/bazi';
import type { ChessLifeChart } from './lib/chessEngine';
import { calculateBaziChart } from './lib/baziEngine';
import {
  enhanceReportWithBackendAI,
  generateTianxinReport,
  upgradeSavedReportWithXiangqiV2,
} from './lib/reportGenerator';
import {
  createSampleReport,
  loadHiddenItems,
  loadQuickChessList,
  loadReports,
  pushHiddenItemToCloud,
  pushQuickChessToCloud,
  pushReportToCloud,
  saveQuickChess,
  saveReport,
  setHiddenItemLocal,
  syncHiddenItemsFromCloud,
  syncQuickChessFromCloud,
  syncReportsFromCloud,
  type HiddenItemsState,
  type SavedQuickChess,
} from './lib/storage';
import {
  ONBOARDING_DRAFT_KEY,
  OnboardingFunnel,
  type PrefillBirthProfile,
} from './components/OnboardingFunnel';
import { ReportReader } from './components/ReportReader';
import { ReportLibrary } from './components/ReportLibrary';
import { QuickChessModal } from './components/QuickChessModal';
import { AdminReviewModal } from './components/AdminReviewModal';
import { BaziCalendar } from './components/BaziCalendar';
import { LovePage } from './components/LovePage';
import { getLifeReportPriceInfo, LOVE_PRODUCT_PRICING } from './lib/pricing';
import {
  fetchCalendarProfiles,
  type CalendarBirthProfile,
} from './lib/calendarApi';
import type { CalendarBirthFormValue } from './components/CalendarBirthModal';
import { SafeImage } from './components/SafeImage';
import { SiteFooter, type LegalRoute } from './components/SiteFooter';
import { LegalPages } from './components/LegalPages';
import { FaqPage, ProductFaqSection } from './components/FaqPage';
import { OneOnOneConsult } from './components/OneOnOneConsult';
import {
  fetchConsultMe,
  fetchConsultPublicStatus,
  type ConsultBookingItem,
  type ConsultPublicStatus,
} from './lib/consultApi';

const POST_LOGIN_INTENT_KEY = 'tianxin_post_login_intent_v1';

type ViewMode =
  | 'home'
  | 'onboarding'
  | 'reader'
  | 'library'
  | 'calendar'
  | 'love'
  | 'consult'
  | 'terms'
  | 'privacy'
  | 'pricing'
  | 'faq';

function getLegalRouteFromPath(pathname: string): LegalRoute | null {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/terms') return 'terms';
  if (clean === '/privacy') return 'privacy';
  if (clean === '/pricing') return 'pricing';
  if (clean === '/faq') return 'faq';
  return null;
}

const REVIEWS = [
  {
    dayMaster: '丙火日干🔥 × 眾星拱月格',
    user: '台北・陳**',
    repeat: '第 4 次請示',
    text: '把八字跟象棋命盤合起來看真的太準！八字看出我這幾年大運轉換，象棋事業格直接點破我「付出比收穫多」的盲點，看完馬上決定調整方向！',
  },
  {
    dayMaster: '癸水日干💧 × 十字天助格',
    user: '台中・林**',
    repeat: '第 3 次請示',
    text: '一生只能排一次的 32 顆象棋命盤超有儀式感！而且四柱上的字跟術語點了就有白話辭典，連 80 歲生命劇本都整理得清清楚楚。',
  },
  {
    dayMaster: '庚金日干⚔️ × 事業格',
    user: '高雄・吳**',
    repeat: '第 5 次請示',
    text: '平常用「象棋單卦快占」問近期工作選擇，大方向就回來翻終身命盤，真的有「看見因，走出局」的感覺！',
  },
  {
    dayMaster: '乙木日干🌿 × 情感格・正桃花',
    user: '新北・黃**',
    repeat: '第 2 次請示',
    text: '第三章正緣檔案跟情感格直接說中我這兩年感情裡一直隱忍的點，「冰山下的真正問題」那段我看完直接起雞皮疙瘩，終於懂得設底線。',
  },
  {
    dayMaster: '戊土日干⛰️ × 富貴格',
    user: '桃園・張**',
    repeat: '第 3 次請示',
    text: '以前算命都只講好聽話，天心仙姑直接點出我事業格漏財的習慣，連開運方位跟忌神避雷表都寫得很具體，照著調整踏實很多。',
  },
  {
    dayMaster: '辛金日干⚔️ × 象棋單卦快占',
    user: '台南・許**',
    repeat: '第 2 次請示',
    text: '抽單卦問明年適不適合換工作，第一句就直接給我結論跟談薪判斷條件，不會含糊帶過，親手翻五顆棋也很有臨場感！',
  },
];

export default function App() {
  const [view, setView] = useState<ViewMode>(() => {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    const legalFromUrl = getLegalRouteFromPath(path);
    if (legalFromUrl) return legalFromUrl;
    if (path === '/onboarding') return 'onboarding';
    if (path === '/library') return 'library';
    if (path === '/consult') return 'consult';
    try {
      if (
        sessionStorage.getItem(ONBOARDING_DRAFT_KEY) ||
        localStorage.getItem(ONBOARDING_DRAFT_KEY)
      ) {
        return 'onboarding';
      }
    } catch {
      // ignore
    }
    return 'home';
  });

  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname.replace(/\/+$/, '') || '/';
      const legalFromUrl = getLegalRouteFromPath(path);
      if (legalFromUrl) {
        setView(legalFromUrl);
      } else if (path === '/onboarding') {
        setView('onboarding');
      } else if (path === '/library') {
        setView('library');
      } else if (path === '/consult') {
        setView('consult');
      } else {
        setView((prev) =>
          prev === 'terms' ||
          prev === 'privacy' ||
          prev === 'pricing' ||
          prev === 'faq' ||
          prev === 'onboarding' ||
          prev === 'library' ||
          prev === 'consult'
            ? 'home'
            : prev
        );
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep browser URL synced for /onboarding and /library so LINE login returnTo always lands back on the exact page
  useEffect(() => {
    try {
      const curPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (view === 'onboarding' && curPath !== '/onboarding') {
        window.history.pushState({}, '', '/onboarding');
      } else if (view === 'library' && curPath !== '/library') {
        window.history.pushState({}, '', '/library');
      } else if (view === 'consult' && curPath !== '/consult') {
        window.history.pushState({}, '', '/consult');
      } else if (view === 'home' && curPath !== '/') {
        window.history.pushState({}, '', '/');
      }
    } catch {
      // ignore
    }
  }, [view]);

  const handleNavigateLegal = (route: LegalRoute) => {
    try {
      if (window.location.pathname !== `/${route}`) {
        window.history.pushState({}, '', `/${route}`);
      }
    } catch {
      // ignore
    }
    setView(route);
  };

  const handleBackHome = () => {
    try {
      if (getLegalRouteFromPath(window.location.pathname)) {
        window.history.pushState({}, '', '/');
      }
    } catch {
      // ignore
    }
    setView('home');
  };
  const [reports, setReports] = useState<GeneratedReport[]>(() => loadReports());
  const [calendarProfiles, setCalendarProfiles] = useState<CalendarBirthProfile[]>([]);
  const [prefillBirthProfile, setPrefillBirthProfile] = useState<PrefillBirthProfile | null>(null);
  const [quickChessList, setQuickChessList] = useState<SavedQuickChess[]>(() =>
    loadQuickChessList()
  );
  const [hiddenItems, setHiddenItems] = useState<HiddenItemsState>(() => loadHiddenItems());
  const [activeReport, setActiveReport] = useState<GeneratedReport | null>(null);
  const [readerPreviewMode, setReaderPreviewMode] = useState(false);
  const [calendarReport, setCalendarReport] = useState<GeneratedReport | null>(null);
  const [calendarAutoOpenForm, setCalendarAutoOpenForm] = useState(false);
  const [calendarReturnView, setCalendarReturnView] = useState<'reader' | 'library' | 'home'>('library');
  const [loveChart, setLoveChart] = useState<GeneratedReport | null>(null);
  const [loveAutoOpenForm, setLoveAutoOpenForm] = useState(false);
  const [loveReturnView, setLoveReturnView] = useState<'library' | 'home'>('home');
  const [quickChessOpen, setQuickChessOpen] = useState(false);
  const [viewingQuickChess, setViewingQuickChess] = useState<SavedQuickChess | null>(null);
  const [lineUser, setLineUser] = useState<LineUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [ticketBalance, setTicketBalance] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [publicReviews, setPublicReviews] = useState<PublicReview[]>([]);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [authToast, setAuthToast] = useState<string | null>(null);
  const [paidCreditOrder, setPaidCreditOrder] = useState<PendingLifeUnlockItem | null>(null);
  const [consultPublic, setConsultPublic] = useState<ConsultPublicStatus | null>(null);
  const [consultBookings, setConsultBookings] = useState<ConsultBookingItem[]>([]);
  const [activeConsultBookingId, setActiveConsultBookingId] = useState<string | null>(null);
  const [liveCount, setLiveCount] = useState(36);
  const [heroSlide, setHeroSlide] = useState(0);
  const heroCarouselRef = useRef<HTMLDivElement>(null);
  const demoReport = useMemo(() => createSampleReport(), []);
  const lifePrice = getLifeReportPriceInfo();

  const scrollToHeroSlide = (idx: number) => {
    const el = heroCarouselRef.current;
    if (!el) return;
    setHeroSlide(idx);
    const target = el.children[idx] as HTMLElement | undefined;
    el.scrollTo({ left: target ? target.offsetLeft : idx * el.clientWidth, behavior: 'smooth' });
  };

  const handleHeroScroll = () => {
    const el = heroCarouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== heroSlide) setHeroSlide(idx);
  };

  const refreshPublicReviews = async () => {
    const data = await fetchPublicReviews();
    setPublicReviews(data.items);
  };

  const showAuthToast = (msg: string) => {
    setAuthToast(msg);
    setTimeout(() => setAuthToast(null), 3600);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveCount((c) => Math.max(24, Math.min(52, c + (Math.random() > 0.5 ? 1 : -1))));
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // Check LINE login session, ECPay return status & hydrate user's isolated D1 vault
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loginStatus = params.get('login');
    const paymentStatus = params.get('payment');
    const paymentProduct = params.get('product');
    const paymentOrder = params.get('order');

    if (loginStatus) {
      if (loginStatus === 'success') showAuthToast('✓ LINE 登入成功！已切換至你的專屬雲端收藏庫');
      else if (loginStatus === 'unconfigured')
        showAuthToast('LINE 登入尚未設定 Channel ID / Secret，請先至 Cloudflare 後台填入');
      else showAuthToast('LINE 登入未完成，請再試一次');
    }

    if (paymentStatus) {
      if (paymentStatus === 'success') {
        if (paymentProduct === 'quick_chess_2pack' || paymentProduct === 'quick_chess_3pack') {
          showAuthToast('🎉 付款成功！2 張象棋單卦券已自動入帳您的 LINE 帳號');
        } else if (paymentProduct === 'calendar_annual' || paymentProduct === 'calendar_2027') {
          showAuthToast('🎉 付款成功！行動月曆已為您解鎖／續費一整年，隨時可下載 .ics');
        } else if (paymentProduct === 'love_report') {
          showAuthToast('🌸 付款成功！感情正緣完整版已為您解鎖，快來抽取桃花格');
        } else if (paymentProduct === 'life_report') {
          showAuthToast('🎉 付款成功！正在為您啟封專屬 18 頁終身命盤…');
        } else {
          showAuthToast('🎉 綠界付款成功！權益已自動開通');
        }
      } else if (paymentStatus === 'verifying') {
        showAuthToast('⏳ 付款確認中！入帳確認後會自動開通，不用另外聯絡我們；可於收藏庫查看進度。');
      } else if (paymentStatus === 'pending' || paymentStatus === 'return') {
        showAuthToast('🏦 訂單已建立！可於收藏庫查看轉帳帳號、期限並填寫後五碼，入帳後自動開通。');
      } else {
        showAuthToast('付款未完成或驗證失敗，請再試一次或聯繫 LINE 官方帳號');
      }
    }

    if (loginStatus || paymentStatus) {
      window.history.replaceState({}, '', window.location.pathname);
    }

    void refreshPublicReviews();
    void fetchConsultPublicStatus().then((st) => setConsultPublic(st));

    fetchAuthState().then(async (state) => {
      setLineUser(state.user);
      setTicketBalance(state.tickets);
      setIsAdmin(state.isAdmin);
      if (state.authenticated) {
        // Auto-unlock pending 18-page life report after returning from ECPay
        if (
          paymentOrder &&
          (paymentStatus === 'success' || paymentStatus === 'verifying' || paymentStatus === 'return') &&
          paymentProduct === 'life_report'
        ) {
          const orderCheck = await fetchOrderStatus(paymentOrder);
          const pending = loadPendingLifeOrder();
          if (orderCheck.ok && orderCheck.status === 'paid' && pending && pending.merchantTradeNo === paymentOrder) {
            clearPendingLifeOrder();
            void handleCompleteOnboarding(pending.input, pending.chessLifeChart);
          }
        }

        const cloudReports = await syncReportsFromCloud();
        let resolvedReports = cloudReports ?? reports;
        if (cloudReports) setReports(cloudReports);

        // Auto-unlock any paid life_report orders (handles ATM/CVS bank transfers & Admin manual confirmations)
        const pendingLifeUnlocks = await fetchPendingLifeUnlocks();
        if (pendingLifeUnlocks.length > 0) {
          let unlockedAny = false;
          let fallbackCredit: PendingLifeUnlockItem | null = null;
          for (const item of pendingLifeUnlocks) {
            if (item.pendingPayload?.input && item.pendingPayload?.chessLifeChart) {
              const bazi = calculateBaziChart(item.pendingPayload.input);
              const baseRep = generateTianxinReport(
                item.pendingPayload.input,
                bazi,
                item.pendingPayload.chessLifeChart
              );
              const finalRep = await enhanceReportWithBackendAI(baseRep);
              saveReport(finalRep);
              void pushReportToCloud(finalRep);
              void markLifeOrderClaimed(item.merchantTradeNo, finalRep.id);
              resolvedReports = [finalRep, ...resolvedReports.filter((r) => r.id !== finalRep.id)];
              unlockedAny = true;
            } else if (!fallbackCredit) {
              fallbackCredit = item;
            }
          }
          if (unlockedAny) {
            setReports(resolvedReports);
            showAuthToast('🎉 您的款項已確認，終身命盤已自動開通並存入收藏庫！');
          }
          setPaidCreditOrder(fallbackCredit);
        } else {
          setPaidCreditOrder(null);
        }

        const cloudCalProfiles = await fetchCalendarProfiles();
        setCalendarProfiles(cloudCalProfiles);

        // 核心原則：先登入，再填生日。登入完成後若帶有「開啟行動月曆」意圖，自動進入月曆（有命盤帶入、無命盤才開生日表單）
        try {
          const postLoginIntent = sessionStorage.getItem(POST_LOGIN_INTENT_KEY);
          if (postLoginIntent === 'open_calendar') {
            sessionStorage.removeItem(POST_LOGIN_INTENT_KEY);
            const reportIds = new Set(resolvedReports.map((r) => r.id));
            const standaloneShells = cloudCalProfiles
              .filter((p) => !reportIds.has(p.chartId))
              .map(profileToCalendarShell);
            const mergedCharts = [...resolvedReports, ...standaloneShells];
            if (mergedCharts.length > 0) {
              setCalendarReport(mergedCharts[0]);
              setCalendarAutoOpenForm(false);
            } else {
              setCalendarReport(demoReport);
              setCalendarAutoOpenForm(true);
            }
            setCalendarReturnView('home');
            setView('calendar');
          } else if (postLoginIntent === 'open_love') {
            sessionStorage.removeItem(POST_LOGIN_INTENT_KEY);
            const reportIds = new Set(resolvedReports.map((r) => r.id));
            const standaloneShells = cloudCalProfiles
              .filter((p) => !reportIds.has(p.chartId))
              .map(profileToCalendarShell);
            const mergedCharts = [...resolvedReports, ...standaloneShells];
            if (mergedCharts.length > 0) {
              setLoveChart(mergedCharts[0]);
              setLoveAutoOpenForm(false);
            } else {
              setLoveChart(demoReport);
              setLoveAutoOpenForm(true);
            }
            setLoveReturnView('home');
            setView('love');
          }
        } catch {
          // ignore
        }

        const cloudQuick = await syncQuickChessFromCloud();
        if (cloudQuick) {
          // If user drew quick chess locally right before logging in, push those up to their LINE vault too
          const localQuick = loadQuickChessList();
          const cloudIds = new Set(cloudQuick.map((q) => q.id));
          const missingLocal = localQuick.filter((q) => !cloudIds.has(q.id));
          if (missingLocal.length > 0) {
            await Promise.all(missingLocal.map((item) => pushQuickChessToCloud(item)));
            const merged = [...missingLocal, ...cloudQuick].sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
            setQuickChessList(merged);
          } else {
            setQuickChessList(cloudQuick);
          }
        }

        const cloudHidden = await syncHiddenItemsFromCloud();
        if (cloudHidden) {
          setHiddenItems(cloudHidden);
        }
        const consultMe = await fetchConsultMe();
        if (consultMe?.bookings) {
          setConsultBookings(consultMe.bookings);
        }
      }
    }).finally(() => {
      setAuthLoaded(true);
    });
  }, []);

  const handleLineLogout = async () => {
    await logoutLine();
    setLineUser(null);
    setTicketBalance(0);
    setIsAdmin(false);
    setCalendarProfiles([]);
    setReports(loadReports());
    setQuickChessList(loadQuickChessList());
    setHiddenItems(loadHiddenItems());
    setPaidCreditOrder(null);
    showAuthToast('已登出 LINE 帳號');
  };

  const handleCompleteOnboarding = async (input: BirthInput, chessLifeChart: ChessLifeChart) => {
    const chart = calculateBaziChart(input);
    const baseReport = generateTianxinReport(input, chart, chessLifeChart);
    const finalReport = await enhanceReportWithBackendAI(baseReport);
    saveReport(finalReport);
    setReports((prev) => [finalReport, ...prev.filter((r) => r.id !== finalReport.id)]);
    void pushReportToCloud(finalReport);
    if (paidCreditOrder) {
      void markLifeOrderClaimed(paidCreditOrder.merchantTradeNo, finalReport.id);
      setPaidCreditOrder(null);
    }
    setActiveReport(finalReport);
    setReaderPreviewMode(false);
    setView('reader');
  };

  const handleOpenReport = (report: GeneratedReport) => {
    setActiveReport(upgradeSavedReportWithXiangqiV2(report));
    setReaderPreviewMode(report.id === 'order_tianxin_demo_001');
    setView('reader');
  };

  const handleOpenDemoPreview = (report: GeneratedReport) => {
    setActiveReport(report);
    setReaderPreviewMode(true);
    setView('reader');
  };

  const handleOpenCalendar = (report: GeneratedReport, from: 'reader' | 'library' | 'home') => {
    setCalendarReport(report);
    setCalendarAutoOpenForm(false);
    setCalendarReturnView(from);
    setView('calendar');
  };

  const handleSetChartHidden = (id: string, hidden: boolean) => {
    const next = setHiddenItemLocal('chart', id, hidden);
    setHiddenItems(next);
    if (lineUser) {
      void pushHiddenItemToCloud('chart', id, hidden);
    }
  };

  const handleAutoArchiveQuickChess = (
    item: SavedQuickChess,
    keepCurrentVisibility = false
  ) => {
    saveQuickChess(item);
    setQuickChessList((prev) => [item, ...prev.filter((q) => q.id !== item.id)]);
    void pushQuickChessToCloud(item);
    if (!keepCurrentVisibility) {
      const next = setHiddenItemLocal('quick_chess', item.id, true);
      setHiddenItems(next);
      if (lineUser) {
        void pushHiddenItemToCloud('quick_chess', item.id, true);
      }
    }
  };

  const handleSaveQuickChess = async (item: SavedQuickChess): Promise<boolean> => {
    saveQuickChess(item);
    setQuickChessList((prev) => [item, ...prev.filter((q) => q.id !== item.id)]);
    // Ensure newly bookmarked item is visible
    if (hiddenItems.quickChess.includes(item.id)) {
      const next = setHiddenItemLocal('quick_chess', item.id, false);
      setHiddenItems(next);
      if (lineUser) void pushHiddenItemToCloud('quick_chess', item.id, false);
    }
    return pushQuickChessToCloud(item);
  };

  const handleSetQuickChessHidden = (id: string, hidden: boolean) => {
    const next = setHiddenItemLocal('quick_chess', id, hidden);
    setHiddenItems(next);
    if (lineUser) {
      void pushHiddenItemToCloud('quick_chess', id, hidden);
    }
  };

  const handleOpenNewQuickChess = () => {
    setViewingQuickChess(null);
    setQuickChessOpen(true);
  };

  const handleOpenSavedQuickChess = (item: SavedQuickChess) => {
    setViewingQuickChess(item);
    setQuickChessOpen(true);
  };

  // Convert standalone CalendarBirthProfile into a lightweight GeneratedReport shell for BaziCalendar
  const profileToCalendarShell = (p: CalendarBirthProfile): GeneratedReport => {
    const birthInput: BirthInput = {
      id: p.chartId,
      createdAt: p.createdAt,
      targetRelation: '本人',
      name: p.name,
      gender: p.gender,
      calendarType: p.calendarType,
      year: p.year,
      month: p.month,
      day: p.day,
      hour: p.hour,
      minute: p.minute,
      birthCity: p.birthCity,
      focusArea: 'wealth',
      worryNote: '',
      email: '',
      revealSensitiveWarnings: true,
    };
    return {
      id: p.chartId,
      createdAt: p.createdAt,
      input: birthInput,
      chart: calculateBaziChart(birthInput),
      chessLifeChart: demoReport.chessLifeChart,
      chapters: [],
    };
  };

  // Unified chart list for Action Calendar: full 終身命盤 + standalone calendar profiles (deduplicated by chartId)
  const allCalendarCharts = useMemo(() => {
    const reportIds = new Set(reports.map((r) => r.id));
    const standaloneShells = calendarProfiles
      .filter((p) => !reportIds.has(p.chartId))
      .map(profileToCalendarShell);
    return [...reports, ...standaloneShells];
  }, [reports, calendarProfiles]);

  const startCalendarLineLogin = () => {
    try {
      sessionStorage.setItem(POST_LOGIN_INTENT_KEY, 'open_calendar');
    } catch {
      // ignore
    }
    startLineLogin();
  };

  const handleOpenStandaloneCalendar = () => {
    // 核心原則：先登入，再填生日。未登入時進入月曆頁直接顯示「推薦：用 LINE 登入永久保存」卡片（不開啟生日表單）
    if (!lineUser) {
      setCalendarReport(demoReport);
      setCalendarAutoOpenForm(false);
    } else if (allCalendarCharts.length > 0) {
      setCalendarReport(allCalendarCharts[0]);
      setCalendarAutoOpenForm(false);
    } else {
      setCalendarReport(demoReport);
      setCalendarAutoOpenForm(true);
    }
    setCalendarReturnView('home');
    setView('calendar');
  };

  const startLoveLineLogin = () => {
    try {
      sessionStorage.setItem(POST_LOGIN_INTENT_KEY, 'open_love');
    } catch {
      // ignore
    }
    startLineLogin();
  };

  const handleOpenStandaloneLove = (specificChart?: GeneratedReport, from: 'home' | 'library' = 'home') => {
    if (specificChart) {
      setLoveChart(specificChart);
      setLoveAutoOpenForm(false);
    } else if (!lineUser) {
      setLoveChart(demoReport);
      setLoveAutoOpenForm(false);
    } else if (allCalendarCharts.length > 0) {
      setLoveChart(allCalendarCharts[0]);
      setLoveAutoOpenForm(false);
    } else {
      setLoveChart(demoReport);
      setLoveAutoOpenForm(true);
    }
    setLoveReturnView(from);
    setView('love');
  };

  const handleCalendarProfileCreated = (profile: CalendarBirthProfile) => {
    const shell = profileToCalendarShell(profile);
    setCalendarProfiles((prev) => [profile, ...prev.filter((p) => p.chartId !== profile.chartId)]);
    setCalendarReport(shell);
    setLoveChart(shell);
  };

  const handleCalendarBirthCorrected = (chartId: string, updated: CalendarBirthFormValue) => {
    setCalendarProfiles((prev) => {
      const exists = prev.some((p) => p.chartId === chartId);
      const now = new Date().toISOString();
      if (!exists) return prev;
      return prev.map((p) =>
        p.chartId === chartId ? { ...p, ...updated, birthEditCount: 1, updatedAt: now } : p
      );
    });
    setCalendarReport((prev) => {
      if (!prev || prev.id !== chartId) return prev;
      const nextInput: BirthInput = { ...prev.input, ...updated };
      return { ...prev, input: nextInput, chart: calculateBaziChart(nextInput) };
    });
    setLoveChart((prev) => {
      if (!prev || prev.id !== chartId) return prev;
      const nextInput: BirthInput = { ...prev.input, ...updated };
      return { ...prev, input: nextInput, chart: calculateBaziChart(nextInput) };
    });
    setReports((prev) =>
      prev.map((r) => {
        if (r.id !== chartId) return r;
        const nextInput: BirthInput = { ...r.input, ...updated };
        const updatedReport: GeneratedReport = {
          ...r,
          input: nextInput,
          chart: calculateBaziChart(nextInput),
        };
        saveReport(updatedReport);
        void pushReportToCloud(updatedReport);
        return updatedReport;
      })
    );
  };

  const handleUpgradeFromCalendar = (r: GeneratedReport) => {
    setPrefillBirthProfile({
      chartId: r.id,
      name: r.input.name,
      gender: r.input.gender,
      calendarType: r.input.calendarType,
      year: r.input.year,
      month: r.input.month,
      day: r.input.day,
      hour: r.input.hour,
      minute: r.input.minute,
      birthCity: r.input.birthCity,
    });
    setView('onboarding');
  };

  const [deepLinkOrderNo] = useState<string>(() => {
    const p = new URLSearchParams(window.location.search);
    return (p.get('order') || '').trim();
  });
  const [deepLinkOpenPayments] = useState<boolean>(() => {
    const p = new URLSearchParams(window.location.search);
    return p.get('section') === 'payments' || Boolean(p.get('order'));
  });

  const handleOpenFaq = (hash?: string) => {
    try {
      const target = hash ? `/faq#${hash}` : '/faq';
      window.history.pushState({}, '', target);
    } catch {
      // ignore
    }
    setView('faq');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (view === 'faq') {
    return (
      <FaqPage
        onBack={handleBackHome}
        onNavigateLegal={handleNavigateLegal}
      />
    );
  }

  if (view === 'terms' || view === 'privacy' || view === 'pricing') {
    return (
      <LegalPages
        route={view}
        onBackHome={handleBackHome}
        onNavigateLegal={handleNavigateLegal}
        onStartLifeReport={() => {
          handleBackHome();
          setPrefillBirthProfile(null);
          setView('onboarding');
        }}
        onOpenLove={() => {
          handleBackHome();
          handleOpenStandaloneLove(undefined, 'home');
        }}
        onOpenCalendar={() => {
          handleBackHome();
          handleOpenStandaloneCalendar();
        }}
      />
    );
  }

  if (view === 'onboarding') {
    const reportIds = new Set(reports.map((r) => r.id));
    const savedBirthProfiles: PrefillBirthProfile[] = allCalendarCharts.map((c) => ({
      chartId: c.id,
      name: c.input.name,
      gender: c.input.gender,
      calendarType: c.input.calendarType,
      year: c.input.year,
      month: c.input.month,
      day: c.input.day,
      hour: c.input.hour,
      minute: c.input.minute,
      birthCity: c.input.birthCity,
      hasLifeReport: reportIds.has(c.id),
    }));
    return (
      <>
        <OnboardingFunnel
          lineUser={lineUser}
          authLoading={!authLoaded}
          initialBirthProfile={prefillBirthProfile}
          savedBirthProfiles={savedBirthProfiles}
          paidCreditOrder={paidCreditOrder}
          onOpenExistingReport={(chartId) => {
            const found = reports.find((r) => r.id === chartId);
            if (found) {
              setPrefillBirthProfile(null);
              handleOpenReport(found);
            }
          }}
          onLineLogin={() => startLineLogin('/onboarding')}
          onCancel={() => {
            setPrefillBirthProfile(null);
            setView('home');
          }}
          onComplete={(input, chessLifeChart) => {
            setPrefillBirthProfile(null);
            void handleCompleteOnboarding(input, chessLifeChart);
          }}
        />
        <SiteFooter onNavigateLegal={handleNavigateLegal} />
      </>
    );
  }

  if (view === 'consult') {
    return (
      <>
        <OneOnOneConsult
          lineUser={lineUser}
          savedCharts={allCalendarCharts}
          initialBookingId={activeConsultBookingId}
          onLineLogin={() => startLineLogin('/consult')}
          onBackHome={() => {
            setActiveConsultBookingId(null);
            setView('home');
          }}
          onOpenLibrary={() => {
            setActiveConsultBookingId(null);
            setView('library');
          }}
        />
        <SiteFooter onNavigateLegal={handleNavigateLegal} />
      </>
    );
  }

  if (view === 'love' && loveChart) {
    const hasFullReport = reports.some((r) => r.id === loveChart.id);
    return (
      <LovePage
        chart={loveChart}
        isSample={loveChart.id === demoReport.id}
        autoOpenBirthForm={loveAutoOpenForm}
        savedCharts={allCalendarCharts}
        hasFullLifeReport={hasFullReport}
        lineUser={lineUser}
        onLineLogin={startLoveLineLogin}
        onSelectChart={(c) => setLoveChart(c)}
        onProfileCreated={handleCalendarProfileCreated}
        onBirthCorrected={handleCalendarBirthCorrected}
        onOpenActionCalendar={(c) => handleOpenCalendar(c, 'home')}
        onNavigateLegal={handleNavigateLegal}
        onBack={() => setView(loveReturnView)}
      />
    );
  }

  if (view === 'calendar' && calendarReport) {
    const hasFullReport = reports.some((r) => r.id === calendarReport.id);
    return (
      <>
        <BaziCalendar
          report={calendarReport}
          isSample={calendarReport.id === demoReport.id}
          autoOpenBirthForm={calendarAutoOpenForm}
          hasFullLifeReport={hasFullReport}
          savedReports={allCalendarCharts}
          onSelectReport={(r) => setCalendarReport(r)}
          onProfileCreated={handleCalendarProfileCreated}
          onBirthCorrected={handleCalendarBirthCorrected}
          onUpgradeToLifeReport={handleUpgradeFromCalendar}
          onStartOwnReport={() => {
            setPrefillBirthProfile(null);
            setView('onboarding');
          }}
          lineUser={lineUser}
          onLineLogin={startCalendarLineLogin}
          onBack={() => setView(calendarReturnView)}
        />
        <SiteFooter onNavigateLegal={handleNavigateLegal} />
      </>
    );
  }

  if (view === 'reader' && activeReport) {
    return (
      <>
        <ReportReader
          report={activeReport}
          previewMode={readerPreviewMode}
          lineUser={lineUser}
          onLineLogin={startLineLogin}
          onStartOwnReport={() => {
            setReaderPreviewMode(false);
            setView('onboarding');
          }}
          onOpenCalendar={(r) => handleOpenCalendar(r, 'reader')}
          onBackHome={() => setView('home')}
          onOpenLibrary={() => setView('library')}
        />
        <SiteFooter onNavigateLegal={handleNavigateLegal} />
      </>
    );
  }

  if (view === 'library') {
    const reportIdSet = new Set(reports.map((r) => r.id));
    const hiddenChartIdSet = new Set(hiddenItems.charts);
    const hiddenQuickIdSet = new Set(hiddenItems.quickChess);
    return (
      <>
        {authToast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[390px] px-4 py-2.5 rounded-2xl bg-[#1A1522]/95 border border-[#D4AF37]/55 text-xs text-white text-center shadow-2xl">
            {authToast}
          </div>
        )}
        <ReportLibrary
          charts={allCalendarCharts}
          reportIds={reportIdSet}
          quickChessList={quickChessList}
          hiddenChartIds={hiddenChartIdSet}
          hiddenQuickIds={hiddenQuickIdSet}
          lineUser={lineUser}
          authLoading={!authLoaded}
          ticketBalance={ticketBalance}
          isAdmin={isAdmin}
          consultBookings={consultBookings}
          onOpenConsult={(bid) => {
            setActiveConsultBookingId(bid || null);
            setView('consult');
          }}
          focusOrderNo={deepLinkOrderNo}
          autoOpenPayments={deepLinkOpenPayments}
          onOpenFaq={handleOpenFaq}
          paidCreditOrder={paidCreditOrder}
          onClaimPaidCredit={() => {
            setPrefillBirthProfile(null);
            setView('onboarding');
          }}
          onOpenAdmin={() => setAdminModalOpen(true)}
          onLineLogin={() => {
            const ret = `${window.location.pathname}${window.location.search}${window.location.hash}`;
            startLineLogin(ret.startsWith('/') ? ret : '/library');
          }}
          onLineLogout={handleLineLogout}
          onBackHome={() => setView('home')}
          onOpenReport={handleOpenReport}
          onBuyLifeReport={handleUpgradeFromCalendar}
          onOpenCalendar={(c) => handleOpenCalendar(c, 'library')}
          onOpenLove={(c) => handleOpenStandaloneLove(c, 'library')}
          onHideReport={(id) => handleSetChartHidden(id, true)}
          onUnhideReport={(id) => handleSetChartHidden(id, false)}
          onOpenQuickChess={handleOpenSavedQuickChess}
          onHideQuickChess={(id) => handleSetQuickChessHidden(id, true)}
          onUnhideQuickChess={(id) => handleSetQuickChessHidden(id, false)}
          onStartNew={() => {
            setPrefillBirthProfile(null);
            setView('onboarding');
          }}
          onStartQuickChess={handleOpenNewQuickChess}
        />
        <SiteFooter onNavigateLegal={handleNavigateLegal} hasBottomNav />
        <BottomNav
          active="library"
          onHome={() => setView('home')}
          onStart={() => setView('onboarding')}
          onQuickChess={handleOpenNewQuickChess}
          onLibrary={() => setView('library')}
        />
        <QuickChessModal
          open={quickChessOpen}
          initialSaved={viewingQuickChess}
          initialHidden={Boolean(
            viewingQuickChess && hiddenItems.quickChess.includes(viewingQuickChess.id)
          )}
          lineUser={lineUser}
          ticketBalance={ticketBalance}
          onTicketBalanceChange={setTicketBalance}
          onLineLogin={startLineLogin}
          onAutoArchive={handleAutoArchiveQuickChess}
          onSaved={handleSaveQuickChess}
          onUnsaved={(id) => handleSetQuickChessHidden(id, true)}
          onClose={() => {
            setQuickChessOpen(false);
            setViewingQuickChess(null);
          }}
        />
        <AdminReviewModal
          open={adminModalOpen}
          ticketBalance={ticketBalance}
          onTicketBalanceChange={setTicketBalance}
          onClose={() => setAdminModalOpen(false)}
          onApprovedChanged={() => {
            void refreshPublicReviews();
    void fetchConsultPublicStatus().then((st) => setConsultPublic(st));
            void fetchAuthState().then((s) => setTicketBalance(s.tickets));
          }}
        />
      </>
    );
  }

  // HOME SHRINE LANDING — demoReport is memoized at top-level so hooks order never changes
  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto shrine-bg border-x border-white/5 relative overflow-hidden">
      {/* Top Brand Header */}
      <header className="sticky top-0 z-30 h-14 px-4 bg-[#0B0B0E]/85 backdrop-blur-md border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src="/icon-192.png"
            alt="天心仙姑 Icon"
            className="w-8 h-8 rounded-lg object-cover border border-[#D4AF37]/40 shadow-sm"
          />
          <span className="font-serif-tc text-base font-black tracking-wide text-white">
            天心仙姑 <span className="text-[#FF5C85] text-xs font-normal">八字 × 象棋</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!authLoaded ? (
            <span className="text-[11px] px-2.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-zinc-400 animate-pulse">
              讀取中…
            </span>
          ) : lineUser ? (
            <button
              type="button"
              onClick={() => setView('library')}
              className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#06C755]/15 border border-[#06C755]/45 text-[11px] text-[#7CF0A6] font-bold"
              title={`已登入 LINE：${lineUser.displayName}`}
            >
              {lineUser.pictureUrl && (
                <img
                  src={lineUser.pictureUrl}
                  alt={lineUser.displayName}
                  className="w-4 h-4 rounded-full object-cover"
                />
              )}
              <span className="max-w-[56px] truncate">{lineUser.displayName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startLineLogin()}
              className="text-[11px] px-2.5 py-1.5 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white font-bold transition"
            >
              LINE 登入
            </button>
          )}
          <button
            type="button"
            onClick={() => setView('library')}
            className="text-xs px-2.5 py-1.5 rounded-full bg-white/5 border border-white/12 text-zinc-200 hover:border-[#D4AF37]/50 transition"
          >
            {authLoaded
              ? `收藏庫 (${
                  allCalendarCharts.filter((c) => !hiddenItems.charts.includes(c.id)).length +
                  quickChessList.filter((q) => !hiddenItems.quickChess.includes(q.id)).length
                })`
              : '收藏庫'}
          </button>
        </div>
      </header>

      {authToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[390px] px-4 py-2.5 rounded-2xl bg-[#1A1522]/95 border border-[#06C755]/60 text-xs text-white text-center shadow-2xl">
          {authToast}
        </div>
      )}

      {paidCreditOrder && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => {
              setPrefillBirthProfile(null);
              setView('onboarding');
            }}
            className="w-full text-left rounded-2xl bg-gradient-to-r from-[#2A1B0E] via-[#261420] to-[#1D1224] border-2 border-[#F3D57C]/75 p-3.5 space-y-1 shadow-xl hover:brightness-110 transition"
          >
            <p className="text-xs font-black text-[#F3D57C]">
              🎉 您的終身命盤款項已確認（NT${paidCreditOrder.amount}）
            </p>
            <p className="text-[11px] text-zinc-100 leading-relaxed">
              點擊立即免費啟封您的 18 頁終身命盤（無需再付款），完成後永久保存於收藏庫 ›
            </p>
          </button>
        </div>
      )}

      {/* Swipeable Hero Poster Carousel: 1. 終身命盤 | 2. 感情正緣 | 3. 行動月曆 */}
      <section className="px-4 pt-5 space-y-2.5">
        <div
          ref={heroCarouselRef}
          onScroll={handleHeroScroll}
          className="flex overflow-x-auto snap-x snap-mandatory rounded-3xl border border-[#D4AF37]/35 shadow-2xl"
          style={{ scrollbarWidth: 'none' }}
        >
          {/* SLIDE 1: Original 終身命盤 Hero Poster (天心仙姑) */}
          <div className="relative w-full shrink-0 snap-center overflow-hidden">
            <SafeImage
              src="/images/cover-xiangu.jpg"
              alt="天心仙姑主視覺"
              fallbackTitle="天心仙姑｜八字 × 32 顆象棋命盤"
              className="w-full aspect-[3/4]"
              imgClassName="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/45 to-black/15 pointer-events-none" />

            {/* Live active counter pill */}
            <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between pointer-events-none">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-[11px] text-zinc-200">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                👀 目前有 {liveCount} 人正在壇前問事
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#C81E3A]/85 text-[10px] font-bold text-white">
                一生一次定盤
              </span>
            </div>

            {/* Right arrow to Slide 2 (感情正緣) */}
            <button
              type="button"
              onClick={() => scrollToHeroSlide(1)}
              aria-label="往左滑看感情正緣"
              className="absolute right-2.5 top-[34%] -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/65 backdrop-blur-md border border-[#D4AF37]/55 text-[#F3D57C] flex items-center justify-center hover:bg-black/85 active:scale-95 transition shadow-lg cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Hero Copy + Primary CTA */}
            <div className="absolute bottom-0 left-0 right-0 z-10 p-5 space-y-3">
              <p className="text-xs font-bold text-[#F3D57C] tracking-widest">
                ✦ 看見因，走出局｜以棋問道，以心觀象
              </p>
              <h1 className="font-serif-tc text-2xl font-black text-white leading-snug">
                兩套命盤，看你一生
                <span className="block text-[13px] font-normal text-zinc-200 mt-1.5 leading-relaxed">
                  八字看先天命盤，象棋卜卦 32 支看 0 到 80 歲，雙盤對照，寫成你的終身命盤
                </span>
              </h1>

              <div className="pt-1 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setPrefillBirthProfile(null);
                    setView('onboarding');
                  }}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 active:scale-[0.99] transition flex items-center justify-center gap-2"
                >
                  <Flame className="w-4 h-4 text-[#F3D57C]" /> 排我的終身命盤（NT${lifePrice.currentPrice}）
                </button>

                <div className="flex items-center justify-center text-center text-[11px] bg-black/50 rounded-lg py-1.5 px-3 border border-[#D4AF37]/30">
                  <span className="text-[#F3D57C] font-bold leading-snug">
                    {lifePrice.priceBannerText}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {demoReport && (
                    <button
                      type="button"
                      onClick={() => handleOpenDemoPreview(demoReport)}
                      className="py-2.5 px-2 rounded-xl bg-black/65 backdrop-blur-md border border-[#D4AF37]/40 text-[#F3D57C] text-xs font-bold hover:bg-black/80 transition"
                    >
                      看終身命盤範例（5頁）›
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenNewQuickChess}
                    className="py-2.5 px-2 rounded-xl bg-black/60 backdrop-blur-md border border-white/20 text-white text-xs font-bold hover:border-[#C81E3A] transition"
                  >
                    ♟️ 象棋單卦快占
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SLIDE 2: Standalone Love (感情正緣・天心仙姑國風紅金質感) */}
          <div className="relative w-full shrink-0 snap-center overflow-hidden">
            <SafeImage
              src="/images/love-hero-home.jpg"
              alt="感情正緣｜八字 × 桃花格"
              fallbackTitle="感情正緣｜八字 × 桃花格"
              className="w-full aspect-[3/4]"
              imgClassName="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/45 to-black/15 pointer-events-none" />

            {/* Top badges */}
            <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between pointer-events-none">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-[#FF9BB0]/45 text-[11px] text-[#FFD1DC] font-bold">
                <Heart className="w-3.5 h-3.5 fill-[#FF5C85] text-[#FF5C85]" /> 感情正緣
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#C81E3A]/90 text-[10px] font-black text-white">
                新上架・免費預覽
              </span>
            </div>

            {/* Left arrow back to Slide 1 (終身命盤) */}
            <button
              type="button"
              onClick={() => scrollToHeroSlide(0)}
              aria-label="往右滑回終身命盤"
              className="absolute left-2.5 top-[34%] -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/65 backdrop-blur-md border border-[#D4AF37]/55 text-[#F3D57C] flex items-center justify-center hover:bg-black/85 active:scale-95 transition shadow-lg cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Right arrow to Slide 3 (行動月曆) */}
            <button
              type="button"
              onClick={() => scrollToHeroSlide(2)}
              aria-label="往左滑看行動月曆"
              className="absolute right-2.5 top-[34%] -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/65 backdrop-blur-md border border-[#D4AF37]/55 text-[#F3D57C] flex items-center justify-center hover:bg-black/85 active:scale-95 transition shadow-lg cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Love Hero Copy + CTA */}
            <div className="absolute bottom-0 left-0 right-0 z-10 p-5 space-y-3">
              <p className="text-xs font-bold text-[#F3D57C] tracking-widest">
                🌸 八字＋桃花格｜天使仙仙 👼 × 惡魔姑姑 😈
              </p>
              <h2 className="font-serif-tc text-2xl font-black text-white leading-snug">
                他是不是喜歡我？醒醒吧。
                <span className="block text-[13px] font-normal text-zinc-200 mt-1.5 leading-relaxed">
                  你的正緣，什麼時候出現？先免費看感情特質預覽，付費抽桃花格展開完整解盤
                </span>
              </h2>

              <div className="pt-1 space-y-2">
                <button
                  type="button"
                  onClick={() => handleOpenStandaloneLove(undefined, 'home')}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#E85D90] to-[#C83B72] text-white font-black text-sm shadow-[0_0_24px_rgba(232,93,144,0.45)] hover:brightness-110 active:scale-[0.99] transition flex items-center justify-center gap-2"
                >
                  <Heart className="w-4 h-4 fill-[#FFE0EC] text-[#FFE0EC]" /> 進入感情正緣（免費預覽）
                </button>

                <div className="flex items-center justify-center text-center text-[11px] bg-black/55 rounded-lg py-1.5 px-3 border border-[#D4AF37]/30">
                  <span className="text-[#F3D57C] font-bold leading-snug">
                    獨立戀愛解盤・完整版 NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}（一次付款解鎖單一命盤）
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* SLIDE 3: Standalone Action Calendar Hero Poster */}
          <div className="relative w-full shrink-0 snap-center overflow-hidden">
            <SafeImage
              src="/images/calendar-hero.jpg"
              alt="天心仙姑個人行動月曆主視覺"
              fallbackTitle="天心仙姑｜個人八字行動月曆"
              className="w-full aspect-[3/4]"
              imgClassName="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/50 to-black/20 pointer-events-none" />

            {/* Top badges */}
            <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between pointer-events-none">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-[#D4AF37]/45 text-[11px] text-[#FFE184] font-bold">
                <Calendar className="w-3.5 h-3.5" /> 個人八字行動月曆
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#C81E3A]/90 text-[10px] font-black text-white">
                本月＋下個月免費
              </span>
            </div>

            {/* Subtle left-edge swipe arrow back to Slide 2 (感情正緣) */}
            <button
              type="button"
              onClick={() => scrollToHeroSlide(1)}
              aria-label="往右滑回感情正緣"
              className="absolute left-2.5 top-[34%] -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/65 backdrop-blur-md border border-[#D4AF37]/55 text-[#F3D57C] flex items-center justify-center hover:bg-black/85 active:scale-95 transition shadow-lg cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Calendar Hero Copy + Primary CTA */}
            <div className="absolute bottom-0 left-0 right-0 z-10 p-5 space-y-3">
              <p className="text-xs font-bold text-[#F3D57C] tracking-widest">
                ✦ 依節氣換月｜支援 Google／Apple 行事曆
              </p>
              <h2 className="font-serif-tc text-2xl font-black text-white leading-snug">
                貴人・進財・桃花日
                <span className="block text-[13px] font-normal text-zinc-200 mt-1.5 leading-relaxed">
                  免先買命盤也能單獨開通！LINE 登入輸入生辰，直接看本月＋下個月免費好日子與「為什麼」
                </span>
              </h2>

              <div className="pt-1 space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    lineUser
                      ? handleOpenStandaloneCalendar()
                      : handleOpenCalendar(demoReport, 'home')
                  }
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] font-black text-sm shadow-xl hover:brightness-110 active:scale-[0.99] transition flex items-center justify-center gap-2"
                >
                  <Calendar className="w-4 h-4" /> 進入行動月曆（免費預覽）
                </button>

                <div className="flex items-center justify-center text-center text-[11px] bg-black/55 rounded-lg py-1.5 px-3 border border-[#D4AF37]/30">
                  <span className="text-[#F3D57C] font-bold leading-snug">
                    本月＋下個月免費，NT$49 解鎖一整年（原價 NT$99／年・不自動扣款）
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Carousel Switcher Pills & Dots */}
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => scrollToHeroSlide(0)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition flex items-center gap-1.5 border ${
              heroSlide === 0
                ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                : 'bg-white/[0.04] border-white/12 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${heroSlide === 0 ? 'bg-[#FF6B8B]' : 'bg-zinc-500'}`}
            />
            終身命盤
          </button>
          <button
            type="button"
            onClick={() => scrollToHeroSlide(1)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition flex items-center gap-1.5 border ${
              heroSlide === 1
                ? 'bg-[#C81E3A]/25 border-[#FF5C85] text-[#FFD1DC]'
                : 'bg-white/[0.04] border-white/12 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${heroSlide === 1 ? 'bg-[#FF5C85]' : 'bg-zinc-500'}`}
            />
            🌸 感情正緣
          </button>
          <button
            type="button"
            onClick={() => scrollToHeroSlide(2)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition flex items-center gap-1.5 border ${
              heroSlide === 2
                ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#FFE184]'
                : 'bg-white/[0.04] border-white/12 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${heroSlide === 2 ? 'bg-[#F3D57C]' : 'bg-zinc-500'}`}
            />
            行動月曆
          </button>
        </div>
      </section>

      {/* 4 Chapters Feature Strip */}
      <section className="px-4 pt-7 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif-tc text-base font-bold text-white">雙盤合參・四大生命章節</h2>
          <span className="text-[11px] text-[#E8C96D] whitespace-nowrap shrink-0">八字 × 17 大格局</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {[
            { num: '第一章', title: '真實底牌 × 總格＆學習格', desc: '四柱盤＋32 顆象棋全盤總覽', img: '/images/ch1-essence.jpg' },
            { num: '第二章', title: '財富大運 × 事業格(31-40)', desc: '事業戰場與收穫付出比', img: '/images/ch2-wealth.jpg' },
            { num: '第三章', title: '正緣檔案 × 情感格(21-30)', desc: '夫妻宮與正偏桃花貴人', img: '/images/ch3-love.jpg' },
            { num: '第四章', title: '41–80 歲流年 × 開運處方', desc: '完整 80 歲劇本與用神藥方', img: '/images/ch4-destiny.jpg' },
          ].map((c) => (
            <div
              key={c.num}
              onClick={() => setView('onboarding')}
              className="rounded-2xl overflow-hidden bg-[#15131B] border border-white/12 hover:border-[#C81E3A]/60 transition cursor-pointer"
            >
              <div className="relative h-24">
                <SafeImage
                  src={c.img}
                  alt={c.title}
                  fallbackTitle={c.title}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#15131B] via-transparent to-transparent" />
                <span className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded bg-black/75 text-[#F3D57C] font-bold">
                  {c.num}
                </span>
              </div>
              <div className="p-2.5 space-y-0.5">
                <p className="font-serif-tc text-xs font-bold text-white">{c.title}</p>
                <p className="text-[11px] text-zinc-300">{c.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Rolling 1-Year Action Calendar Marketing Banner (Right above Customer Reviews) */}
      <section className="px-4 pt-7">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#2C111E] via-[#1A1224] to-[#111018] border border-[#D4AF37]/45 p-4 shadow-2xl space-y-3.5">
          {/* Subtle Ambient Glow */}
          <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#D4AF37]/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-[#C81E3A]/20 blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#FFE184] text-[10px] font-black tracking-wider">
                <Calendar className="w-3 h-3" /> 排完終身命盤必用・專屬新功能
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A] text-white font-black">
                本月＋下個月免費
              </span>
            </div>

            <h2 className="font-serif-tc text-lg font-black text-white leading-snug">
              把你的「貴人・進財・桃花日」
              <span className="block text-[#F3D57C]">直接裝進手機行事曆！</span>
            </h2>

            <p className="text-xs text-zinc-200 leading-relaxed">
              排完終身命盤免重填生辰，免費看本月和下個月的好日子，<strong className="text-white">NT$49 解鎖一整年</strong>（每年續費一次・不自動扣款），一鍵下載 <code className="text-[#F3D57C]">.ics</code> 匯入 Google／Apple 行事曆。
            </p>
          </div>

          {/* Visual Mini Calendar Graphic (Relative / non-year-specific example) */}
          <div className="relative z-10 rounded-2xl bg-black/45 border border-white/12 p-3 space-y-2">
            <div className="flex items-center justify-between text-[10px] text-zinc-300 pb-1.5 border-b border-white/10">
              <span className="font-bold text-[#F3D57C]">📅 個人行動月曆・範例畫面</span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                <Download className="w-3 h-3" /> 支援 Google / Apple
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-2.5 py-1.5 border border-white/8">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-black text-white shrink-0">本月精選</span>
                  <span className="text-[11px] text-zinc-200 truncate">適合談錢、收款、約會</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/25 border border-[#D4AF37]/50 text-[#FFE184] font-bold shrink-0">
                  強進財＋桃花
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-2.5 py-1.5 border border-white/8">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-black text-white shrink-0">下月精選</span>
                  <span className="text-[11px] text-zinc-200 truncate">適合面試、提案、見貴人</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-bold shrink-0">
                  強進財＋貴人
                </span>
              </div>
            </div>
          </div>

          {/* Pricing & CTA Row */}
          <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5">
            <div className="text-[11px] leading-tight">
              <span className="text-zinc-400 line-through block">原價 NT$99／年</span>
              <span className="text-[#F3D57C] font-black text-xs">NT$49 解鎖一整年</span>
            </div>
            <button
              type="button"
              onClick={() => handleOpenCalendar(demoReport, 'home')}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] text-xs font-black hover:brightness-110 transition shadow-lg shrink-0"
            >
              先看行動月曆範例 ›
            </button>
          </div>
        </div>
      </section>

      {/* Bazi + Chess Tagged Customer Reviews (Real D1 up to 10; pads with fallback until >= 6 real) */}
      <section className="px-4 pt-7 space-y-3">
        <h2 className="font-serif-tc text-base font-bold text-white">
          壇前善信真實評價 <span className="text-[#FF5C85]">🔥</span>
        </h2>

        <p className="text-[11px] text-zinc-300">
          排完完整終身命盤後留下真實心得，審核上架即贈 <span className="text-[#F3D57C] font-bold ml-0.5">2 張象棋單卦券</span> 🎟️
        </p>

        {(() => {
          const realCards = publicReviews.slice(0, 10).map((r) => ({
            id: r.id,
            dayMaster: r.dayMasterTag,
            user: `${r.city ? `${r.city}・` : ''}${r.displayNameMasked}`,
            badge: r.sourceType === 'quick_chess' ? '象棋單卦實測' : '終身命盤實測',
            rating: r.rating,
            text: r.content,
          }));

          const fallbackNeeded = Math.max(0, 6 - realCards.length);
          const fallbackCards = REVIEWS.slice(0, fallbackNeeded).map((rev, idx) => ({
            id: `fallback_${idx}`,
            dayMaster: rev.dayMaster,
            user: rev.user,
            badge: rev.repeat,
            rating: 5,
            text: rev.text,
          }));

          const combined = [...realCards, ...fallbackCards].slice(0, 10);
          const displayed = showAllReviews ? combined : combined.slice(0, 6);

          return (
            <div className="space-y-2.5">
              {displayed.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl p-4 bg-[#14131A] border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/20 text-[#FF9BB0] font-bold">
                        {rev.dayMaster}
                      </span>
                      <span className="text-xs text-zinc-300">{rev.user}</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#F3D57C] font-medium flex items-center gap-1 shrink-0">
                      <UserCheck className="w-3 h-3" /> {rev.badge}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: rev.rating }).map((_, sIdx) => (
                      <Star key={sIdx} className="w-3 h-3 text-[#F3D57C] fill-[#F3D57C]" />
                    ))}
                  </div>
                  <p className="text-xs text-zinc-100 leading-relaxed">{rev.text}</p>
                </div>
              ))}

              {combined.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllReviews((v) => !v)}
                  className="w-full py-2.5 rounded-xl bg-white/[0.05] border border-white/12 text-xs font-bold text-[#F3D57C] hover:bg-white/10 transition"
                >
                  {showAllReviews
                    ? '收合部分評價 ▲'
                    : `查看全部最新 ${combined.length} 則真實評價 ▼`}
                </button>
              )}
            </div>
          );
        })()}
      </section>

      {/* Home Product FAQ (終身命盤 + 轉帳回填, Same Source of Truth as /faq) */}
      <section className="max-w-[430px] mx-auto px-4 mt-8">
        <ProductFaqSection
          title="終身命盤與購買常見問題"
          itemIds={[
            'life-report-diff',
            'birth-time-unknown',
            'for-family-or-partner',
            'life-report-duration',
            'transfer-fill',
          ]}
          categoryAnchor="life_report"
          onOpenFaq={handleOpenFaq}
        />
      </section>

      <div className="mt-8">
        <SiteFooter onNavigateLegal={handleNavigateLegal} hasBottomNav />
      </div>

      {/* Floating Right-Bottom Widgets: 1-on-1 Consult Chat Bubble (top) + Temple Worship (bottom) */}
      <div className="fixed bottom-24 right-4 sm:right-[calc(50%-200px)] z-30 flex flex-col items-end gap-2.5">
        <button
          type="button"
          onClick={() => {
            setActiveConsultBookingId(null);
            setView('consult');
          }}
          title="專人一對一諮詢（天心仙姑本人親回）"
          className="group relative min-w-[126px] flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-full bg-gradient-to-r from-[#2A1424] to-[#1A1328] border border-[#F3D57C]/65 text-white shadow-[0_0_24px_rgba(212,175,55,0.45)] hover:scale-105 active:scale-95 transition"
        >
          <span className="relative flex items-center justify-center w-7 h-7 rounded-full bg-gradient-to-br from-[#F3D57C] to-[#C89B2B] text-[#190D10] shadow-inner shrink-0">
            <MessageCircle className="w-4 h-4 fill-[#190D10]/15" />
            <span
              className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#1F1322] ${
                consultPublic?.availability === 'closed'
                  ? 'bg-zinc-400'
                  : consultPublic?.availability === 'full'
                  ? 'bg-amber-400'
                  : 'bg-emerald-400 animate-pulse'
              }`}
            />
          </span>
          <div className="text-left leading-tight">
            <span className="block text-xs font-black text-[#F3D57C]">專人諮詢</span>
            <span className="block text-[9px] text-zinc-300">
              {consultPublic?.availability === 'closed'
                ? '閉關中'
                : consultPublic?.availability === 'full'
                ? '可候補'
                : '仙姑親回'}
            </span>
          </div>
        </button>

        <a
          href="https://yuhuang.site"
          target="_blank"
          rel="noreferrer"
          title="前往 玉皇宮 yuhuang.site"
          className="min-w-[126px] flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-full bg-gradient-to-r from-[#C81E3A] to-[#8C1025] border border-[#D4AF37]/55 text-white shadow-[0_0_24px_rgba(200,30,58,0.6)] hover:scale-105 active:scale-95 transition"
        >
          <span className="flex items-center justify-center w-7 h-7 rounded-full bg-black/25 border border-[#F3D57C]/40 text-sm shrink-0">
            🏮
          </span>
          <div className="text-left leading-tight">
            <span className="block text-xs font-black text-white">今日參拜</span>
            <span className="block text-[9px] text-[#FFE184]">玉皇宮</span>
          </div>
        </a>
      </div>

      {/* Floating Bottom Pill Navigation */}
      <BottomNav
        active="home"
        onHome={() => setView('home')}
        onStart={() => setView('onboarding')}
        onQuickChess={handleOpenNewQuickChess}
        onLibrary={() => setView('library')}
      />

      <QuickChessModal
        open={quickChessOpen}
        initialSaved={viewingQuickChess}
        initialHidden={Boolean(
          viewingQuickChess && hiddenItems.quickChess.includes(viewingQuickChess.id)
        )}
        lineUser={lineUser}
        ticketBalance={ticketBalance}
        onTicketBalanceChange={setTicketBalance}
        onLineLogin={startLineLogin}
        onAutoArchive={handleAutoArchiveQuickChess}
        onSaved={handleSaveQuickChess}
        onUnsaved={(id) => handleSetQuickChessHidden(id, true)}
        onClose={() => {
          setQuickChessOpen(false);
          setViewingQuickChess(null);
        }}
      />

      <AdminReviewModal
        open={adminModalOpen}
        ticketBalance={ticketBalance}
        onTicketBalanceChange={setTicketBalance}
        onClose={() => setAdminModalOpen(false)}
        onApprovedChanged={() => {
          void refreshPublicReviews();
    void fetchConsultPublicStatus().then((st) => setConsultPublic(st));
          void fetchAuthState().then((s) => setTicketBalance(s.tickets));
        }}
      />
    </div>
  );
}

interface BottomNavProps {
  active: 'home' | 'library';
  onHome: () => void;
  onStart: () => void;
  onQuickChess: () => void;
  onLibrary: () => void;
}

const BottomNav: React.FC<BottomNavProps> = ({
  active,
  onHome,
  onStart,
  onQuickChess,
  onLibrary,
}) => (
  <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[398px] z-30 rounded-full bg-[#16141D]/90 backdrop-blur-xl border border-white/15 px-3 py-2 flex items-center justify-around shadow-2xl">
    <button
      type="button"
      onClick={onHome}
      className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-full transition ${
        active === 'home' ? 'text-[#FF6B8E]' : 'text-zinc-400 hover:text-white'
      }`}
    >
      <Home className="w-4 h-4" />
      <span className="text-[10px] font-medium">首頁</span>
    </button>

    <button
      type="button"
      onClick={onStart}
      className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-zinc-300 hover:text-[#F3D57C] transition"
    >
      <Sparkles className="w-4 h-4 text-[#D4AF37]" />
      <span className="text-[10px] font-medium">象棋命盤</span>
    </button>

    <button
      type="button"
      onClick={onQuickChess}
      className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-zinc-400 hover:text-white transition"
    >
      <span className="text-sm leading-none">♟️</span>
      <span className="text-[10px] font-medium">象棋快占</span>
    </button>

    <button
      type="button"
      onClick={onLibrary}
      className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-full transition ${
        active === 'library' ? 'text-[#FF6B8E]' : 'text-zinc-400 hover:text-white'
      }`}
    >
      <BookMarked className="w-4 h-4" />
      <span className="text-[10px] font-medium">收藏庫</span>
    </button>
  </nav>
);
