import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  clearPageTitleFlash,
  flashPageTitle,
  getSoundEnabled,
  playNotifyChime,
  sendBrowserNotification,
  setSoundEnabled,
  unlockNotifyAudio,
} from '../lib/notifySound';
import { ProductFaqSection } from './FaqPage';
import type { LineUser } from '../lib/auth';
import type { GeneratedReport } from '../types/bazi';
import {
  cancelConsultBooking,
  confirmFreeConsultDeposit,
  fetchConsultBookingDetail,
  fetchConsultMe,
  fetchConsultPublicStatus,
  holdConsultSlot,
  joinConsultWaitlist,
  rescheduleConsultBooking,
  saveConsultBookingDraft,
  sendConsultMessage,
  submitConsultBankTransfer,
  type ConsultBookingItem,
  type ConsultMeResponse,
  type ConsultMessage,
  type ConsultPublicStatus,
} from '../lib/consultApi';
import { createEcpayOrder, submitEcpayCheckoutForm } from '../lib/payments';

interface OneOnOneConsultProps {
  lineUser: LineUser | null;
  savedCharts: GeneratedReport[];
  initialBookingId?: string | null;
  onLineLogin: () => void;
  onBackHome: () => void;
  onOpenLibrary: () => void;
}

type ConsultStep = 'welcome' | 'form' | 'confirm' | 'slot' | 'payment' | 'room';

const TOPICS = ['感情', '工作', '人生選擇', '其他'] as const;
const OA_URL = 'https://lin.ee/Y32sNpjt';
const OA_QR_IMG = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(OA_URL)}`;

const OaFriendGuideCard: React.FC<{
  compact?: boolean;
  onSkip?: () => void;
}> = ({ compact = false, onSkip }) => (
  <div className="rounded-2xl bg-[#06C755]/10 border border-[#06C755]/45 p-4 space-y-3">
    <div className="flex items-start justify-between gap-3">
      <div className="space-y-1">
        <p className="text-xs font-black text-[#7CF0A6]">
          🔔 加天心仙姑 LINE 官方帳號好友，接收即時通知
        </p>
        <p className="text-[11px] text-zinc-200 leading-relaxed">
          注意：用 LINE 登入網站 ≠ 加入官方帳號好友。加仙姑的 LINE 官方帳號好友，入帳確認、輪到你的時候，我們才能即時通知你；沒加的話只能站內和 Email 通知，可能錯過時段喔（錯過時段不另行補償）。
        </p>
      </div>
      {!compact && (
        <img
          src={OA_QR_IMG}
          alt="天心仙姑 LINE 官方帳號 QR Code"
          className="w-20 h-20 rounded-xl bg-white p-1 shrink-0 border border-white/20"
        />
      )}
    </div>
    <div className="flex items-center gap-2 flex-wrap">
      <a
        href={OA_URL}
        target="_blank"
        rel="noreferrer"
        className="flex-1 py-2.5 px-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-black flex items-center justify-center gap-1.5 transition"
      >
        加入天心仙姑 LINE 官方帳號 <ExternalLink className="w-3.5 h-3.5" />
      </a>
      {onSkip && (
        <button
          type="button"
          onClick={onSkip}
          className="px-3 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] text-zinc-300 font-medium"
        >
          先略過
        </button>
      )}
    </div>
  </div>
);

export const OneOnOneConsult: React.FC<OneOnOneConsultProps> = ({
  lineUser,
  savedCharts,
  initialBookingId = null,
  onLineLogin,
  onBackHome,
  onOpenLibrary,
}) => {
  const [publicStatus, setPublicStatus] = useState<ConsultPublicStatus | null>(null);
  const [meData, setMeData] = useState<ConsultMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<ConsultStep>(initialBookingId ? 'room' : 'welcome');
  const [activeBookingId, setActiveBookingId] = useState<string>(initialBookingId || '');
  const [activeBooking, setActiveBooking] = useState<ConsultBookingItem | null>(null);
  const [messages, setMessages] = useState<ConsultMessage[]>([]);
  const [queuePosition, setQueuePosition] = useState<number>(1);
  const [quoteIdx, setQuoteIdx] = useState(0);

  // Booking form state (NO default birth date, NO default gender!)
  const [chartId, setChartId] = useState('');
  const [nickname, setNickname] = useState('');
  const [gender, setGender] = useState<'' | 'male' | 'female'>('');
  const [calendarType, setCalendarType] = useState<'solar' | 'lunar'>('solar');
  const [birthYear, setBirthYear] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthHour, setBirthHour] = useState('');
  const [birthTimeUncertain, setBirthTimeUncertain] = useState(false);
  const [topic, setTopic] = useState('');
  const [question, setQuestion] = useState('');
  const [email, setEmail] = useState('');
  const [forOther, setForOther] = useState(false);
  const [consentOther, setConsentOther] = useState(false);
  const [consentPrivacy, setConsentPrivacy] = useState(false);
  const [consentNotify, setConsentNotify] = useState(false);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Payment & Slot states
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [holdExpiresAt, setHoldExpiresAt] = useState('');
  const [bankLast5, setBankLast5] = useState('');
  const [createdTransferOrderNo, setCreatedTransferOrderNo] = useState<string>('');
  const [createdTransferAmt, setCreatedTransferAmt] = useState<number>(0);
  const [payMsg, setPayMsg] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  // Chat & Waiting Room states
  const [chatInput, setChatInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [showRescheduleBox, setShowRescheduleBox] = useState(false);
  const [refundPref, setRefundPref] = useState<'refund' | 'credit'>('refund');
  const [roomToast, setRoomToast] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const chatEndRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setRoomToast(msg);
    setTimeout(() => setRoomToast(null), 3500);
  };

  const refreshAll = async () => {
    setLoading(true);
    const pub = await fetchConsultPublicStatus();
    setPublicStatus(pub);
    if (lineUser) {
      const me = await fetchConsultMe();
      setMeData(me);
      if (initialBookingId) {
        setActiveBookingId(initialBookingId);
        setStep('room');
      } else if (me?.bookings?.length) {
        const latest = me.bookings[0];
        if (latest.status === 'draft') {
          setActiveBookingId(latest.id);
          setNickname(latest.nickname || '');
          setGender((latest.gender as '' | 'male' | 'female') || '');
          setCalendarType((latest.calendarType as 'solar' | 'lunar') || 'solar');
          setBirthYear(latest.birthYear ? String(latest.birthYear) : '');
          setBirthMonth(latest.birthMonth ? String(latest.birthMonth) : '');
          setBirthDay(latest.birthDay ? String(latest.birthDay) : '');
          setBirthHour(latest.birthHour !== null ? String(latest.birthHour) : '');
          setBirthTimeUncertain(latest.birthTimeUncertain);
          setTopic(latest.topic || '');
          setQuestion(latest.question || '');
          setEmail(latest.email || '');
          setNote(latest.note || '');
          setChartId(latest.chartId || '');
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineUser?.id, initialBookingId]);

  const [soundOn, setSoundOn] = useState<boolean>(() => getSoundEnabled());
  const prevMsgCountRef = useRef<number | null>(null);

  // Poll live status & messages every 3s in waiting/session room
  useEffect(() => {
    if (step !== 'room' || !activeBookingId || !lineUser) return;
    let active = true;
    prevMsgCountRef.current = null;
    const poll = async (isInitial: boolean) => {
      const detail = await fetchConsultBookingDetail(activeBookingId);
      if (!active || !detail?.ok || !detail.booking) return;
      const nextMsgs = detail.messages || [];
      if (!isInitial && prevMsgCountRef.current !== null && nextMsgs.length > prevMsgCountRef.current) {
        const added = nextMsgs.slice(prevMsgCountRef.current);
        if (added.some((m) => m.senderRole === 'xiangu' || m.senderRole === 'system')) {
          playNotifyChime('message');
          flashPageTitle('【✨ 仙姑回覆】');
          sendBrowserNotification(
            '天心仙姑一對一諮詢',
            '天心仙姑剛剛傳來新訊息，快回到對話室查看！',
            `tx-guest-${activeBookingId}`
          );
        }
      }
      prevMsgCountRef.current = nextMsgs.length;
      setActiveBooking(detail.booking);
      setMessages(nextMsgs);
      if (typeof detail.queuePosition === 'number') setQueuePosition(detail.queuePosition);
    };
    void poll(true);
    const timer = setInterval(() => void poll(false), 3000);
    const onFocus = () => clearPageTitleFlash();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      clearPageTitleFlash();
    };
  }, [step, activeBookingId, lineUser]);

  // Rotate waiting quotes every 8s + countdown tick every 1s
  useEffect(() => {
    const quotes = meData?.waitingQuotes || publicStatus?.waitingQuotes || [];
    if (quotes.length <= 1) return;
    const qTimer = setInterval(() => setQuoteIdx((i) => (i + 1) % quotes.length), 8000);
    return () => clearInterval(qTimer);
  }, [meData?.waitingQuotes, publicStatus?.waitingQuotes]);

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleLinkSavedChart = (cid: string) => {
    setChartId(cid);
    const found = savedCharts.find((c) => c.id === cid);
    if (!found) return;
    setNickname(found.input.name.replace(/（[^）]*範例）/g, '').trim());
    setGender(found.input.gender);
    setCalendarType(found.input.calendarType);
    setBirthYear(String(found.input.year));
    setBirthMonth(String(found.input.month));
    setBirthDay(String(found.input.day));
    if (found.input.hour === null) {
      setBirthTimeUncertain(true);
      setBirthHour('');
    } else {
      setBirthTimeUncertain(false);
      setBirthHour(String(found.input.hour));
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    const res = await saveConsultBookingDraft({
      id: activeBookingId || undefined,
      chartId,
      nickname,
      gender,
      calendarType,
      birthYear: birthYear ? Number(birthYear) : null,
      birthMonth: birthMonth ? Number(birthMonth) : null,
      birthDay: birthDay ? Number(birthDay) : null,
      birthHour: birthTimeUncertain ? null : birthHour ? Number(birthHour) : null,
      birthMinute: 0,
      birthTimeUncertain,
      topic,
      question,
      email,
      forOther,
      consentOther,
      consentPrivacy,
      consentNotify,
      note,
    });
    setSaving(false);
    if (!res.ok || !res.id) {
      setFormError(res.error || '請確認所有必填欄位是否填寫正確');
      return;
    }
    setActiveBookingId(res.id);
    setStep('confirm');
  };

  const handleHoldSlot = async (slotId: string) => {
    setPayError(null);
    setSaving(true);
    const res = await holdConsultSlot(activeBookingId, slotId);
    setSaving(false);
    if (!res.ok) {
      setPayError(res.error || '此時段無法保留');
      return;
    }
    setSelectedSlotId(slotId);
    setHoldExpiresAt(res.holdExpiresAt || '');
    setStep('payment');
  };

  const handleJoinWaitlist = async () => {
    setSaving(true);
    const res = await joinConsultWaitlist(activeBookingId);
    setSaving(false);
    if (!res.ok) {
      setPayError(res.error || '候補登記失敗');
      return;
    }
    setStep('room');
    showToast('✓ 已免費登記候補，有空位釋出會立刻通知您！');
  };

  const handleEcpayConsult = async (phase: 'deposit' | 'consult') => {
    setPayError(null);
    setPaying(true);
    const productType = phase === 'consult' ? 'consult_fee' : 'consult_deposit';
    const res = await createEcpayOrder(productType, '', {
      chartId: activeBookingId,
      chartLabel: `${nickname || '善信'}・${phase === 'consult' ? '一對一諮詢費' : '一對一預約費'}`,
    });
    if (!res.ok || !res.actionUrl || !res.fields) {
      setPaying(false);
      setPayError(res.error || '無法建立綠界訂單');
      return;
    }
    submitEcpayCheckoutForm(res.actionUrl, res.fields);
  };

  const handleFreeDepositConfirm = async () => {
    if (!activeBookingId) return;
    setPaying(true);
    setPayError('');
    setPayMsg('');
    const res = await confirmFreeConsultDeposit(activeBookingId);
    setPaying(false);
    if (!res.ok) {
      setPayError(res.error || '確認預約失敗');
      return;
    }
    setPayMsg('✓ 預約已成立！已為您登記時段，請於等待室稍候仙姑通知。');
    await refreshAll();
    setStep('room');
  };

  const handleBankTransfer = async (phase: 'deposit' | 'consult') => {
    setPayError(null);
    const cleaned = bankLast5.trim();
    if (cleaned && !/^\d{5}$/.test(cleaned)) {
      setPayError('請輸入剛好 5 位數字的轉帳帳號後五碼（例如 12345）');
      return;
    }
    setPaying(true);
    const res = await submitConsultBankTransfer(activeBookingId, phase, cleaned);
    setPaying(false);
    if (!res.ok) {
      setPayError(res.error || '送出轉帳回報失敗');
      return;
    }
    if (res.merchantTradeNo) {
      setCreatedTransferOrderNo(res.merchantTradeNo);
      setCreatedTransferAmt(
        phase === 'consult'
          ? pricing?.consultPrice || activeBooking?.consultAmount || 0
          : pricing?.depositPrice || activeBooking?.depositAmount || 0
      );
    }
    setPayMsg(
      cleaned
        ? '✓ 已收到後五碼，站長對帳後開通，開通會通知你！'
        : '✓ 轉帳訂單已成立！請依下方三步驟完成轉帳並回填帳號後五碼。'
    );
    if (cleaned) {
      setStep('room');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeBookingId) return;
    setSendingMsg(true);
    const res = await sendConsultMessage(activeBookingId, chatInput.trim());
    setSendingMsg(false);
    if (!res.ok) {
      showToast(res.error || '發送失敗');
      return;
    }
    setChatInput('');
    setMessages((prev) => [
      ...prev,
      ...(res.message ? [res.message] : []),
      ...(res.helperReply ? [res.helperReply] : []),
    ]);
  };

  const handleCancel = async () => {
    if (!activeBookingId) return;
    const res = await cancelConsultBooking(activeBookingId, refundPref);
    setShowCancelBox(false);
    if (!res.ok) {
      showToast(res.error || '取消失敗');
      return;
    }
    showToast(res.message || '✓ 已取消預約');
    const detail = await fetchConsultBookingDetail(activeBookingId);
    if (detail?.booking) setActiveBooking(detail.booking);
  };

  const handleReschedule = async (newSlotId: string) => {
    if (!activeBookingId) return;
    const res = await rescheduleConsultBooking(activeBookingId, newSlotId);
    setShowRescheduleBox(false);
    if (!res.ok) {
      showToast(res.error || '改期失敗');
      return;
    }
    showToast('✓ 免費改期成功！');
    const detail = await fetchConsultBookingDetail(activeBookingId);
    if (detail?.booking) setActiveBooking(detail.booking);
  };

  const holdRemainingText = useMemo(() => {
    if (!holdExpiresAt) return '';
    const diff = Math.max(0, Math.floor((Date.parse(holdExpiresAt) - nowTick) / 1000));
    const mm = String(Math.floor(diff / 60)).padStart(2, '0');
    const ss = String(diff % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }, [holdExpiresAt, nowTick]);

  const sessionRemainingText = useMemo(() => {
    if (!activeBooking?.sessionStartedAt || activeBooking.status !== 'in_session') return '';
    const totalSec = (activeBooking.durationMin || 30) * 60;
    const elapsed = Math.floor((nowTick - Date.parse(activeBooking.sessionStartedAt)) / 1000);
    const rem = Math.max(0, totalSec - elapsed);
    const mm = String(Math.floor(rem / 60)).padStart(2, '0');
    const ss = String(rem % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }, [activeBooking, nowTick]);

  const availabilityBadge =
    publicStatus?.availability === 'closed'
      ? { label: '仙姑閉關中', cls: 'bg-zinc-700/60 text-zinc-200 border-zinc-500/40' }
      : publicStatus?.availability === 'full'
      ? { label: '今日額滿・可登記候補', cls: 'bg-amber-500/20 text-amber-200 border-amber-400/40' }
      : { label: '開放預約中', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' };

  const isOaFriend = meData?.isOaFriend ?? false;
  const pricing = meData?.pricing ?? publicStatus?.pricing ?? null;
  const pricesApproved = meData?.pricesApproved ?? publicStatus?.pricesApproved ?? false;
  const waitingQuotes = meData?.waitingQuotes || publicStatus?.waitingQuotes || [];

  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#0B0A0F] border-x border-white/5 flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-14 px-4 bg-[#0B0A0F]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (step === 'welcome' || !lineUser) onBackHome();
            else if (step === 'form') setStep('welcome');
            else if (step === 'confirm') setStep('form');
            else if (step === 'slot') setStep('confirm');
            else if (step === 'payment') setStep('slot');
            else onBackHome();
          }}
          className="flex items-center gap-1 text-xs text-zinc-300 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> 返回
        </button>
        <div className="text-center">
          <p className="font-serif-tc text-sm font-black text-white">專人一對一諮詢</p>
        </div>
        <button
          type="button"
          onClick={onBackHome}
          className="text-[11px] px-2.5 py-1 rounded-full bg-white/8 text-zinc-300 hover:text-white"
        >
          先離開
        </button>
      </header>

      {roomToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[390px] px-4 py-2.5 rounded-2xl bg-[#1A1522]/95 border border-[#D4AF37]/60 text-xs text-[#F3D57C] text-center font-bold shadow-2xl">
          {roomToast}
        </div>
      )}

      <main className="flex-1 p-4 space-y-4 pb-10">
        {loading ? (
          <div className="py-16 text-center text-xs text-zinc-400 animate-pulse">
            正在為您敲開仙姑門口的接待廳…
          </div>
        ) : !lineUser ? (
          /* UNAUTHENTICATED: LINE LOGIN FIRST */
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-b from-[#1E1420] to-[#121018] border border-[#D4AF37]/40 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#F3D57C]">🕯️ 天心仙姑門口接待廳</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${availabilityBadge.cls}`}>
                  {availabilityBadge.label}
                </span>
              </div>
              <h1 className="font-serif-tc text-xl font-black text-white leading-snug">
                天心仙姑本人親自回覆<br />名額有限，先搶先贏
              </h1>
              <div className="rounded-xl bg-black/40 border border-white/10 p-3.5 text-xs text-zinc-200 leading-relaxed space-y-1.5">
                <p className="font-bold text-[#FF9BB0]">🤖 AI 小幫手自我介紹：</p>
                <p>
                  「您好！我是仙姑的小幫手，先幫您登記資料與安排時段，等仙姑有空就換她本人進來跟你聊。小幫手不解盤、不卜卦，所有命理分析都由天心仙姑本人親自回覆。」
                </p>
              </div>
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-3 text-[11px] text-amber-100 leading-relaxed">
                <strong>不接事項明示：</strong>本服務定位為傳統文化與自我反思參考，<strong>不接醫療診斷、法律訴訟、投資決策</strong>。
              </div>
              {pricesApproved && pricing ? (
                <p className="text-xs text-[#F3D57C] font-bold">
                  預約費 NT${pricing.depositPrice}／次（可抵扣）｜真人諮詢 NT${pricing.consultPrice}／30 分鐘
                </p>
              ) : (
                <p className="text-[11px] text-zinc-400">
                  ※ 費用標準將於站長正式核准後公告於本頁與收費說明頁。
                </p>
              )}
              <button
                type="button"
                onClick={onLineLogin}
                className="w-full py-3.5 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white text-sm font-black shadow-lg transition"
              >
                用 LINE 登入・開始預約接待
              </button>
            </div>
          </div>
        ) : step === 'welcome' ? (
          /* STEP 0: HELPER WELCOME & EXISTING BOOKINGS */
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-b from-[#1E1420] to-[#121018] border border-[#D4AF37]/40 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#F3D57C]">🤖 仙姑小幫手接待</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${availabilityBadge.cls}`}>
                  {availabilityBadge.label}
                </span>
              </div>
              <p className="text-xs text-zinc-200 leading-relaxed">
                嗨 {lineUser.displayName}！我是仙姑的小幫手，先幫你把問題與生辰整理好、搶好時段，等天心仙姑本人有空就切換進來跟你一對一文字聊聊。
              </p>
              <ul className="text-[11px] text-zinc-300 space-y-1.5 list-disc pl-4">
                <li>小幫手只負責登記、提醒與安撫等待，<strong>絕不代為解盤或回答命理問題</strong>。</li>
                <li>名額以完成付款為準（先搶先贏），選時段後為您保留 10 分鐘。</li>
                <li><strong>不接事項：</strong>醫療、法律、投資決策不接；卜卦與諮詢僅供文化與自我反思參考。</li>
              </ul>

              {meData?.closedMode && (
                <div className="rounded-xl bg-zinc-800/80 border border-zinc-600/50 p-3 text-xs text-zinc-200 leading-relaxed">
                  🏮 {meData.closedMessage}
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep('form')}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 transition"
              >
                {activeBookingId ? '接續填寫未完成的預約 ›' : '開始登記預約（小幫手引導） ›'}
              </button>
            </div>

            {/* Existing user bookings */}
            {meData && meData.bookings.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-[#F3D57C] px-1">
                  我的預約與諮詢紀錄（{meData.bookings.length}）
                </p>
                {meData.bookings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setActiveBookingId(b.id);
                      setActiveBooking(b);
                      setStep(b.status === 'draft' ? 'form' : b.status === 'pending_payment' ? 'payment' : 'room');
                    }}
                    className="w-full text-left rounded-2xl bg-[#16131E] border border-white/12 hover:border-[#D4AF37]/50 p-3.5 flex items-center justify-between gap-2 transition"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-white truncate">
                        {b.nickname || '未命名'} · {b.topic || '尚未選主題'}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {b.slotDate ? `${b.slotDate} ${b.startTime}` : '尚未選時段／候補'}
                      </p>
                    </div>
                    <span className="text-[10px] px-2.5 py-1 rounded-full bg-white/10 text-[#F3D57C] font-bold shrink-0">
                      {b.status === 'in_session'
                        ? '✨ 諮詢中'
                        : b.status === 'waiting' || b.status === 'confirmed'
                        ? '⏳ 等待中'
                        : b.status === 'payment_review'
                        ? '付款確認中'
                        : b.status === 'waitlist'
                        ? '候補中'
                        : b.status === 'completed'
                        ? '已完成・回看'
                        : b.status === 'cancelled'
                        ? '已取消'
                        : '繼續完成'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : step === 'form' ? (
          /* STEP 1: BOOKING FORM */
          <form onSubmit={handleSaveForm} className="space-y-4">
            <h2 className="font-serif-tc text-lg font-black text-white">步驟 1：填寫預約資料</h2>

            {savedCharts.length > 0 && (
              <div className="rounded-xl bg-[#16131E] border border-[#D4AF37]/30 p-3 space-y-1.5">
                <label className="text-[11px] font-bold text-[#F3D57C] block">
                  （選填）帶入您在本站已建立的命盤（方便仙姑對照）
                </label>
                <select
                  value={chartId}
                  onChange={(e) => handleLinkSavedChart(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                >
                  <option value="">不帶入，手動填寫</option>
                  {savedCharts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.input.name}（{c.input.year}/{c.input.month}/{c.input.day}）
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-3 rounded-2xl bg-[#15121B] border border-white/12 p-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-200">怎麼稱呼你（暱稱）*</label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="輸入暱稱"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-200">性別（必選）*</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { v: 'female' as const, label: '女（坤造）' },
                    { v: 'male' as const, label: '男（乾造）' },
                  ].map((g) => (
                    <button
                      key={g.v}
                      type="button"
                      onClick={() => setGender(g.v)}
                      className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                        gender === g.v
                          ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                          : 'bg-white/[0.03] border-white/12 text-zinc-400'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-200">出生年月日 *</label>
                  <div className="flex gap-1 text-[11px]">
                    {(['solar', 'lunar'] as const).map((ct) => (
                      <button
                        key={ct}
                        type="button"
                        onClick={() => setCalendarType(ct)}
                        className={`px-2 py-0.5 rounded ${
                          calendarType === ct
                            ? 'bg-[#D4AF37] text-[#170C10] font-bold'
                            : 'bg-white/8 text-zinc-400'
                        }`}
                      >
                        {ct === 'solar' ? '國曆' : '農曆'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    placeholder="西元年 (例1995)"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    className="px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <input
                    type="number"
                    placeholder="月 (1-12)"
                    value={birthMonth}
                    onChange={(e) => setBirthMonth(e.target.value)}
                    className="px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <input
                    type="number"
                    placeholder="日 (1-31)"
                    value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)}
                    className="px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-200">出生時間（小時 0–23）*</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={23}
                    disabled={birthTimeUncertain}
                    placeholder="例：14"
                    value={birthHour}
                    onChange={(e) => setBirthHour(e.target.value)}
                    className="flex-1 px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white disabled:opacity-40"
                  />
                  <label className="flex items-center gap-1.5 text-xs text-zinc-300 shrink-0">
                    <input
                      type="checkbox"
                      checked={birthTimeUncertain}
                      onChange={(e) => setBirthTimeUncertain(e.target.checked)}
                    />
                    不確定時辰
                  </label>
                </div>
                {birthTimeUncertain && (
                  <p className="text-[10px] text-amber-200">
                    註：缺少時辰會無法完整判讀晚年與子女宮細節，仙姑將以年月日三柱搭配卜卦為您解讀。
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-200">想問的主題 *</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTopic(t)}
                      className={`py-2 rounded-xl border text-xs font-bold transition ${
                        topic === t
                          ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                          : 'bg-white/[0.03] border-white/12 text-zinc-400'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-200">
                  想問的問題（寫具體一點，限 500 字）*
                </label>
                <textarea
                  rows={4}
                  maxLength={500}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="例：跟目前對象交往兩年，最近常因生活規劃冷戰，想知道接下來的磨合方向…（不接醫療、法律、投資標的）"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white leading-relaxed"
                />
                <p className="text-[10px] text-zinc-400 text-right">{question.length} / 500</p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-200">
                  備用 Email（選填・未加 LINE OA 好友時寄送通知）
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com（不收電話）"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-200">給小幫手的小備註（選填）</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例：想先喝杯茶慢慢來"
                  className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                />
              </div>

              {/* For other person checkbox */}
              <div className="pt-2 border-t border-white/10 space-y-2 text-[11px] text-zinc-200">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={forOther}
                    onChange={(e) => setForOther(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>這次是替親友預約（小幫手提醒：請勿拿未經同意之他人生辰亂問）</span>
                </label>
                {forOther && (
                  <label className="flex items-start gap-2 pl-5 text-amber-200">
                    <input
                      type="checkbox"
                      checked={consentOther}
                      onChange={(e) => setConsentOther(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>我確認已取得當事人本人同意（以具血緣關係之親屬為佳）*</span>
                  </label>
                )}

                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={consentPrivacy}
                    onChange={(e) => setConsentPrivacy(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    我同意提供暱稱、性別、出生日期時間與想問的問題，供天心仙姑本人進行一對一諮詢；並了解不接醫療／法律／投資決策，及取消／改期／退費規則（24 小時前可免費改期一次或退預約費；24 小時內或爽約預約費不退）。*
                  </span>
                </label>

                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={consentNotify}
                    onChange={(e) => setConsentNotify(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    我同意天心仙姑透過 LINE 官方帳號／Email 傳送本次預約、付款與諮詢相關通知（僅限事務通知，不用於行銷推播）。*
                  </span>
                </label>
              </div>
            </div>

            {formError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/45 p-3 text-xs text-rose-200 leading-relaxed flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm disabled:opacity-50"
            >
              {saving ? '小幫手整理資料中…' : '請小幫手複述確認並選擇時段 ›'}
            </button>
          </form>
        ) : step === 'confirm' ? (
          /* STEP 1.5: HELPER RECAP CONFIRMATION + OA FRIEND GUIDE */
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#181322] border border-[#D4AF37]/40 p-4 space-y-3">
              <p className="text-xs font-black text-[#F3D57C]">🤖 小幫手幫您複述確認：</p>
              <div className="rounded-xl bg-black/40 border border-white/10 p-3 text-xs text-zinc-200 space-y-1.5 leading-relaxed">
                <p>稱呼：<strong>{nickname}</strong>（{gender === 'female' ? '女' : '男'}）</p>
                <p>
                  生辰：{calendarType === 'solar' ? '國曆' : '農曆'} {birthYear}/{birthMonth}/{birthDay}{' '}
                  {birthTimeUncertain ? '（不確定時辰）' : `${birthHour} 時`}
                </p>
                <p>主題：<strong className="text-[#FF9BB0]">{topic}</strong></p>
                <p>問題：{question}</p>
              </div>
              <p className="text-[11px] text-zinc-400">
                確認無誤後，下一步為您挑選仙姑的 on call 可預約時段。
              </p>
            </div>

            {!isOaFriend && <OaFriendGuideCard />}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStep('form')}
                className="py-3 rounded-xl bg-white/10 text-zinc-200 text-xs font-bold"
              >
                返回修改
              </button>
              <button
                type="button"
                onClick={() => setStep('slot')}
                className="py-3 rounded-xl bg-[#C81E3A] text-white text-xs font-black"
              >
                確認無誤・選時段 ›
              </button>
            </div>
          </div>
        ) : step === 'slot' ? (
          /* STEP 2: SELECT ON-CALL SLOT OR WAITLIST */
          <div className="space-y-4">
            <h2 className="font-serif-tc text-lg font-black text-white">步驟 2：選擇預約時段</h2>
            <p className="text-xs text-zinc-300 leading-relaxed">
              名額以完成付款為準（先搶先贏）。點選時段後會先為您鎖定保留 10 分鐘完成付款。
            </p>

            {payError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/45 p-3 text-xs text-rose-200">
                {payError}
              </div>
            )}

            {meData && meData.slots.filter((s) => s.remaining > 0).length > 0 && !meData.closedMode ? (
              <div className="space-y-2">
                {meData.slots
                  .filter((s) => s.remaining > 0)
                  .map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={saving}
                      onClick={() => void handleHoldSlot(s.id)}
                      className="w-full text-left rounded-2xl bg-[#16131E] border border-white/12 hover:border-[#D4AF37] p-3.5 flex items-center justify-between gap-2 transition"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-black text-white flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-[#F3D57C]" />
                          {s.slotDate} · {s.startTime}
                          {(() => {
                            const m = /^(\d{2}):(\d{2})$/.exec(s.startTime);
                            if (!m) return '';
                            const t = Number(m[1]) * 60 + Number(m[2]) + (s.durationMin || 50);
                            return `–${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
                          })()}
                        </p>
                        <p className="text-[11px] text-zinc-400">時長 {s.durationMin} 分鐘（真人文字諮詢）</p>
                      </div>
                      <span className="text-xs font-black px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                        剩 {s.remaining} 位
                      </span>
                    </button>
                  ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#18141E] border border-amber-400/40 p-5 text-center space-y-3">
                <p className="text-sm font-black text-[#F3D57C]">
                  {meData?.closedMode ? '🏮 仙姑閉關修煉中' : '目前可預約時段已額滿'}
                </p>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {meData?.closedMode
                    ? meData.closedMessage
                    : '您可免費登記候補（不收費）；有空位釋出會依序通知，並為您保留 30 分鐘確認與付款。'}
                </p>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleJoinWaitlist()}
                  className="w-full py-3 rounded-xl bg-[#D4AF37] text-[#170C10] text-xs font-black"
                >
                  免費登記候補（不收費）
                </button>
              </div>
            )}
          </div>
        ) : step === 'payment' ? (
          /* STEP 3: PAYMENT (ECPAY + BANK TRANSFER) */
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#1A1420] border border-[#D4AF37]/45 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-tc text-base font-black text-white">步驟 3：完成預約付款</h2>
                {holdRemainingText && (
                  <span className="text-xs font-mono font-bold text-amber-300 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> 保留 {holdRemainingText}
                  </span>
                )}
              </div>

              {!pricesApproved || !pricing ? (
                <div className="rounded-xl bg-amber-500/12 border border-amber-400/40 p-3.5 text-xs text-amber-100 leading-relaxed">
                  目前一對一諮詢費用尚待站長正式核准定價，暫未開放付款；您的預約草稿與問題已安全保留。
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-black/40 border border-white/10 p-3 text-xs text-zinc-200 space-y-1">
                    <div className="flex justify-between">
                      <span>預約費（訂金，可抵扣諮詢費）</span>
                      <strong className="text-[#F3D57C]">NT${pricing.depositPrice}</strong>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>真人諮詢費</span>
                      <span>NT${pricing.consultPrice}／{activeBooking?.durationMin || 50} 分鐘</span>
                    </div>
                  </div>

                  {pricing.depositPrice === 0 ? (
                    <button
                      type="button"
                      disabled={paying}
                      onClick={() => void handleFreeDepositConfirm()}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white text-xs font-black disabled:opacity-50 shadow-lg"
                    >
                      {paying ? '確認預約中…' : '✓ 本次免預約費（NT$0），立即確認預約'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={paying}
                        onClick={() => void handleEcpayConsult('deposit')}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white text-xs font-black disabled:opacity-50"
                      >
                        {paying ? '前往綠界結帳頁…' : `綠界安全付款（信用卡／ATM）NT$${pricing.depositPrice}`}
                      </button>

                      <div className="rounded-xl bg-white/[0.04] border border-white/12 p-3 space-y-2">
                        <p className="text-xs font-bold text-white">或使用銀行轉帳（人工對帳，需回填後五碼）</p>
                        <p className="text-[11px] text-zinc-300 leading-relaxed">
                          ※ 使用上方綠界信用卡／ATM 虛擬帳號者，入帳後會<strong>自動開通，不用回填後五碼</strong>。若改用銀行轉帳至站方帳戶，建立轉帳訂單後請回填 5 位數字帳號後五碼加速對帳，不用另外私訊站長。
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={5}
                            value={bankLast5}
                            onChange={(e) => setBankLast5(e.target.value.replace(/\D/g, '').slice(0, 5))}
                            placeholder="轉帳帳號後五碼（5 位數字）"
                            className="flex-1 px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                          />
                          <button
                            type="button"
                            disabled={paying}
                            onClick={() => void handleBankTransfer('deposit')}
                            className="px-3.5 py-2 rounded-lg bg-[#D4AF37] text-[#170C10] text-xs font-black shrink-0"
                          >
                            建立轉帳單
                          </button>
                        </div>
                      </div>

                      {createdTransferOrderNo && (
                        <div className="rounded-xl bg-[#221524] border-2 border-[#F3D57C]/70 p-3.5 space-y-2.5 text-xs">
                          <p className="font-black text-[#FFE184]">📋 訂單成立・待轉帳與回填後五碼</p>
                          <p className="text-[11px] text-zinc-200 font-mono">
                            訂單編號：{createdTransferOrderNo} · 應繳 NT${createdTransferAmt}
                          </p>
                          <ol className="text-[11px] text-zinc-200 space-y-1 list-decimal list-inside leading-relaxed">
                            <li>完成銀行轉帳</li>
                            <li>回填轉帳帳號後五碼（必填，加速站長對帳）</li>
                            <li>站長對帳後開通並通知您，不用另外私訊站長</li>
                          </ol>
                          <div className="flex items-center gap-2 pt-1">
                            <a
                              href={`/library?section=payments&order=${encodeURIComponent(createdTransferOrderNo)}#payment-${encodeURIComponent(createdTransferOrderNo)}`}
                              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white text-xs font-black text-center"
                            >
                              立即回填後五碼 ›
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                setStep('room');
                              }}
                              className="px-3 py-2.5 rounded-xl bg-white/10 text-zinc-200 text-xs font-bold"
                            >
                              稍後再填
                            </button>
                          </div>
                          <p className="text-[10px] text-zinc-400">
                            未回填的訂單會在「收藏庫」最上方提醒你，隨時可一鍵回來補填。
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {payError && <p className="text-xs text-rose-300 font-bold">{payError}</p>}
              {payMsg && <p className="text-xs text-emerald-300 font-bold">{payMsg}</p>}
            </div>

            {!isOaFriend && <OaFriendGuideCard compact />}
          </div>
        ) : (
          /* STEP 4: WAITING ROOM & LIVE TEXT CHAT WITH 天心仙姑本人 */
          <div className="space-y-4" onClick={() => unlockNotifyAudio()}>
            {/* Sound toggle bar for guest */}
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  unlockNotifyAudio();
                  const next = !soundOn;
                  setSoundOn(next);
                  setSoundEnabled(next);
                  if (next) playNotifyChime('message', true);
                }}
                className={`text-[11px] px-2.5 py-1 rounded-full font-bold flex items-center gap-1 border transition ${
                  soundOn
                    ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35'
                    : 'bg-white/8 text-zinc-400 border-white/10'
                }`}
              >
                {soundOn ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
                新訊息提示音：{soundOn ? '開' : '關'}
              </button>
            </div>
            {/* Live Mode Banner */}
            {activeBooking?.status === 'in_session' ? (
              <div className="rounded-2xl bg-gradient-to-r from-[#5A1123] via-[#3A101E] to-[#261224] border-2 border-[#F3D57C] p-4 flex items-center justify-between gap-2 shadow-xl">
                <div className="space-y-0.5">
                  <p className="text-xs font-black text-[#F3D57C] flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" /> ✨ 天心仙姑本人已上線（真人一對一諮詢中）
                  </p>
                  <p className="text-[11px] text-zinc-200">現在回覆您的是天心仙姑本人，請放心對話。</p>
                </div>
                {sessionRemainingText && (
                  <span className="font-mono text-sm font-black text-white bg-black/40 px-2.5 py-1 rounded-lg border border-[#F3D57C]/50 shrink-0">
                    {sessionRemainingText}
                  </span>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#171322] border border-[#D4AF37]/40 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#F3D57C]">
                    {activeBooking?.status === 'completed'
                      ? '✓ 本次一對一諮詢已完成（可隨時回看紀錄）'
                      : activeBooking?.status === 'cancelled'
                      ? '已取消預約'
                      : activeBooking?.status === 'waitlist'
                      ? '⏳ 候補登記中（有空位將立即通知）'
                      : activeBooking?.status === 'payment_review'
                      ? '⏳ 付款確認中（轉帳後免聯絡，入帳即通知）'
                      : '🕯️ 正在仙姑門口等候中…'}
                  </span>
                  {activeBooking?.slotDate && (
                    <span className="text-[11px] text-zinc-300 font-mono">
                      {activeBooking.slotDate} {activeBooking.startTime}
                    </span>
                  )}
                </div>

                {(activeBooking?.status === 'payment_review' && activeBooking?.paymentMethod === 'bank_transfer') && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-400/45 p-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-amber-100 leading-snug">
                      🏦 若尚未填寫銀行轉帳後五碼，請點擊前往補填以加速對帳。
                    </span>
                    <a
                      href="/library?section=payments#payments-section"
                      className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#170C10] text-[11px] font-black shrink-0"
                    >
                      立即回填 ›
                    </a>
                  </div>
                )}

                {(activeBooking?.status === 'waiting' || activeBooking?.status === 'confirmed') && (
                  <>
                    <p className="text-xs text-zinc-100 leading-relaxed italic bg-black/35 rounded-xl px-3.5 py-2.5 border border-white/10">
                      「{waitingQuotes[quoteIdx] || '仙姑正在跟裡面的客人談，談完就換你，先喝杯茶等一下。'}」
                    </p>
                    <p className="text-[11px] text-zinc-300">
                      您目前的排隊序位：<strong className="text-[#F3D57C]">第 {queuePosition} 位</strong>（狀態會自動即時更新，無需重新整理）
                    </p>
                  </>
                )}

                {activeBooking &&
                  activeBooking.status !== 'completed' &&
                  activeBooking.status !== 'cancelled' && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowRescheduleBox((v) => !v)}
                        className="px-3 py-1.5 rounded-lg bg-white/8 text-[11px] text-zinc-200 hover:bg-white/15"
                      >
                        改期（24 小時前免費）
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCancelBox((v) => !v)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-[11px] text-rose-200"
                      >
                        取消預約
                      </button>
                    </div>
                  )}

                {showCancelBox && (
                  <div className="rounded-xl bg-black/45 border border-rose-500/35 p-3 space-y-2 text-xs">
                    <p className="text-zinc-200">
                      24 小時前取消可選「原方式退費」或「保留預約費抵下次」；24 小時內取消預約費不退。
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setRefundPref('refund')}
                        className={`flex-1 py-1.5 rounded-lg border text-[11px] ${
                          refundPref === 'refund'
                            ? 'bg-rose-500/25 border-rose-400 text-white'
                            : 'bg-white/5 border-white/10 text-zinc-400'
                        }`}
                      >
                        原方式退費
                      </button>
                      <button
                        type="button"
                        onClick={() => setRefundPref('credit')}
                        className={`flex-1 py-1.5 rounded-lg border text-[11px] ${
                          refundPref === 'credit'
                            ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#F3D57C]'
                            : 'bg-white/5 border-white/10 text-zinc-400'
                        }`}
                      >
                        保留抵下次
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCancel()}
                      className="w-full py-2 rounded-lg bg-rose-600 text-white font-bold text-xs"
                    >
                      確定取消預約
                    </button>
                  </div>
                )}

                {showRescheduleBox && meData && (
                  <div className="rounded-xl bg-black/45 border border-[#D4AF37]/35 p-3 space-y-2">
                    <p className="text-[11px] text-[#F3D57C] font-bold">選擇新時段（免費改期一次）：</p>
                    {meData.slots.filter((s) => s.remaining > 0 && s.id !== activeBooking?.slotId).length === 0 ? (
                      <p className="text-[11px] text-zinc-400">目前沒有其他可選時段</p>
                    ) : (
                      meData.slots
                        .filter((s) => s.remaining > 0 && s.id !== activeBooking?.slotId)
                        .map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => void handleReschedule(s.id)}
                            className="w-full py-2 px-3 rounded-lg bg-white/8 hover:bg-[#D4AF37]/20 text-left text-xs text-white flex justify-between"
                          >
                            <span>
                              {s.slotDate} {s.startTime}
                              {(() => {
                                const m = /^(\d{2}):(\d{2})$/.exec(s.startTime);
                                if (!m) return '';
                                const t = Number(m[1]) * 60 + Number(m[2]) + (s.durationMin || 50);
                                return `–${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
                              })()}
                            </span>
                            <span className="text-emerald-300">剩 {s.remaining} 位</span>
                          </button>
                        ))
                    )}
                  </div>
                )}
              </div>
            )}

            {!isOaFriend && activeBooking?.status !== 'completed' && (
              <OaFriendGuideCard compact />
            )}

            {/* Chat Messages Stream */}
            <div className="rounded-2xl bg-[#121019] border border-white/12 p-3.5 space-y-3 min-h-[260px] max-h-[420px] overflow-y-auto">
              {messages.map((m) => {
                if (m.senderRole === 'system') {
                  return (
                    <div
                      key={m.id}
                      className="text-center text-[11px] text-[#F3D57C] bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-xl px-3 py-2 leading-relaxed"
                    >
                      {m.content}
                    </div>
                  );
                }
                const isUser = m.senderRole === 'user';
                const isXiangu = m.senderRole === 'xiangu';
                return (
                  <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <span
                      className={`text-[10px] font-bold mb-1 px-1 ${
                        isXiangu
                          ? 'text-[#F3D57C]'
                          : isUser
                          ? 'text-zinc-400'
                          : 'text-sky-300'
                      }`}
                    >
                      {isXiangu ? '🏮 天心仙姑本人' : isUser ? '我' : '🤖 AI 小幫手（僅接待記錄）'}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                        isUser
                          ? 'bg-[#C81E3A]/30 border border-[#C81E3A]/50 text-white'
                          : isXiangu
                          ? 'bg-gradient-to-br from-[#2B121D] to-[#1D1220] border-2 border-[#D4AF37]/65 text-[#FFF5E8] shadow-lg'
                          : 'bg-sky-950/40 border border-sky-400/30 text-sky-100'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Message Input */}
            {activeBooking?.status !== 'completed' && activeBooking?.status !== 'cancelled' ? (
              <form onSubmit={handleSendChat} className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={
                    activeBooking?.status === 'in_session'
                      ? '輸入訊息給天心仙姑本人…'
                      : '等待中可補充想問的問題（小幫手會先記下來）…'
                  }
                  className="flex-1 px-3.5 py-3 rounded-xl bg-white/8 border border-white/15 text-xs text-white placeholder:text-zinc-400"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !chatInput.trim()}
                  className="p-3 rounded-xl bg-[#C81E3A] hover:brightness-110 text-white disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="flex-1 py-3 rounded-xl bg-white/10 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4 text-[#F3D57C]" /> 回收藏庫查看
                </button>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="flex-1 py-3 rounded-xl bg-[#C81E3A] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" /> 逛逛其他服務
                </button>
              </div>
            )}
          </div>
        )}

        {/* Product-bottom FAQ (Same Source of Truth as /faq) */}
        <div className="pt-4">
          <ProductFaqSection
            title="一對一諮詢常見問題"
            itemIds={[
              'consult-human-or-ai',
              'consult-pricing',
              'consult-line-oa',
              'consult-cancel-reschedule',
              'transfer-fill',
            ]}
            categoryAnchor="consult"
          />
        </div>
      </main>
    </div>
  );
};
