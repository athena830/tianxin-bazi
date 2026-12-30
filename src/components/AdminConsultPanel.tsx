import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, Calendar, Check, ChevronDown, ChevronUp, Lock, Mail, MessageCircle, Plus, Send, Settings, UserCheck } from 'lucide-react';
import { calculateBaziChart } from '../lib/baziEngine';
import type { BaziChart } from '../types/bazi';
import {
  clearPageTitleFlash,
  flashPageTitle,
  getBrowserNotifPermission,
  getSoundEnabled,
  playNotifyChime,
  requestBrowserNotifPermission,
  sendBrowserNotification,
  setSoundEnabled,
  unlockNotifyAudio,
} from '../lib/notifySound';
import {
  batchCreateAdminConsultSlots,
  createAdminConsultSlot,
  disconnectAdminGcal,
  fetchAdminConsultBookingDetail,
  fetchAdminConsultOverview,
  fetchAdminGcalCalendars,
  retryAdminGcalSync,
  runAdminConsultBookingAction,
  saveAdminConsultSettings,
  selectAdminGcalCalendar,
  sendAdminConsultReply,
  updateAdminConsultSlot,
  type AdminConsultOverview,
  type AdminLinkedChessPiece,
  type AdminLinkedReport,
  type ConsultMessage,
} from '../lib/consultApi';

interface AdminConsultPanelProps {
  onToast: (msg: string) => void;
}

export const AdminConsultPanel: React.FC<AdminConsultPanelProps> = ({ onToast }) => {
  const [overview, setOverview] = useState<AdminConsultOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'bookings' | 'slots' | 'gcal' | 'settings'>('bookings');

  // Google Calendar Studio Picker states
  const [gcalList, setGcalList] = useState<Array<{ id: string; summary: string; primary: boolean }>>([]);
  const [selectedCalId, setSelectedCalId] = useState('');
  const [gcalBufferMin, setGcalBufferMin] = useState('10');
  const [gcalRemDay, setGcalRemDay] = useState('1440');
  const [gcalRemHour, setGcalRemHour] = useState('60');
  const [loadingGcalList, setLoadingGcalList] = useState(false);

  // New slot form (default 50 min)
  const [slotDate, setSlotDate] = useState('');
  const [startTime, setStartTime] = useState('18:00');
  const [durationMin, setDurationMin] = useState('50');
  const [capacity, setCapacity] = useState('1');

  // Weekly batch schedule form (pre-filled with 站長 standard schedule)
  const [batchDays, setBatchDays] = useState(14);
  const [weekdayStart, setWeekdayStart] = useState('18:00');
  const [weekdayEnd, setWeekdayEnd] = useState('21:00');
  const [weekendStart, setWeekendStart] = useState('09:00');
  const [weekendEnd, setWeekendEnd] = useState('21:00');
  const [batchDur, setBatchDur] = useState('50');
  const [batchBreak, setBatchBreak] = useState('10');
  const [batchCap, setBatchCap] = useState('1');

  // Settings form
  const [depositPrice, setDepositPrice] = useState('199');
  const [consultPrice, setConsultPrice] = useState('680');
  const [overtimePrice, setOvertimePrice] = useState('340');
  const [pricesApproved, setPricesApproved] = useState(false);
  const [closedMode, setClosedMode] = useState(false);
  const [closedMessage, setClosedMessage] = useState('');

  // Selected booking live chat & detail
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailBooking, setDetailBooking] = useState<Record<string, unknown> | null>(null);
  const [detailLinkedReport, setDetailLinkedReport] = useState<AdminLinkedReport | null>(null);
  const [detailPeachPieces, setDetailPeachPieces] = useState<AdminLinkedChessPiece[] | null>(null);
  const [detailUserCharts, setDetailUserCharts] = useState<
    Array<{ id: string; ownerName: string; dayMaster: string; createdAt: string }>
  >([]);
  const [showChartPanel, setShowChartPanel] = useState(true);
  const [expandedSectionIds, setExpandedSectionIds] = useState<Record<string, boolean>>({});
  const [detailMsgs, setDetailMsgs] = useState<ConsultMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const toggleReportSection = (secId: string) => {
    setExpandedSectionIds((prev) => ({ ...prev, [secId]: !prev[secId] }));
  };

  // Instant Bazi chart computed from guest's booking birth data (or linked report chart)
  const computedBaziChart: BaziChart | null = useMemo(() => {
    if (detailLinkedReport?.chart) {
      return detailLinkedReport.chart as BaziChart;
    }
    if (!detailBooking) return null;
    const y = Number(detailBooking.birth_year);
    const m = Number(detailBooking.birth_month);
    const d = Number(detailBooking.birth_day);
    if (!y || !m || !d) return null;
    try {
      const uncertain = detailBooking.birth_time_uncertain === 1;
      const hourVal =
        !uncertain && detailBooking.birth_hour !== null && detailBooking.birth_hour !== undefined && detailBooking.birth_hour !== ''
          ? Number(detailBooking.birth_hour)
          : null;
      return calculateBaziChart({
        id: String(detailBooking.id || 'consult'),
        createdAt: String(detailBooking.created_at || new Date().toISOString()),
        targetRelation: detailBooking.for_other === 1 ? '親友' : '本人',
        name: String(detailBooking.nickname || '善信'),
        gender: detailBooking.gender === 'male' ? 'male' : 'female',
        calendarType: detailBooking.calendar_type === 'lunar' ? 'lunar' : 'solar',
        year: y,
        month: m,
        day: d,
        hour: Number.isFinite(hourVal) ? hourVal : null,
        minute: Number(detailBooking.birth_minute) || 0,
        birthCity: '台灣',
        focusArea: 'love',
        worryNote: String(detailBooking.question || ''),
        email: '',
      });
    } catch {
      return null;
    }
  }, [detailBooking, detailLinkedReport]);

  // Live sound / desktop notification / unread tracking
  const [soundOn, setSoundOn] = useState<boolean>(() => getSoundEnabled());
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotifPermission()
  );
  const [unreadBookingIds, setUnreadBookingIds] = useState<Record<string, boolean>>({});
  const [liveAlertText, setLiveAlertText] = useState<string>('');
  const prevBookingMapRef = useRef<Map<string, number> | null>(null);
  const prevDetailMsgCountRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const loadOverview = async (silent = false) => {
    if (!silent) setLoading(true);
    const data = await fetchAdminConsultOverview();
    if (!data) {
      if (!silent) setLoading(false);
      return;
    }

    // Detect brand new bookings or new customer messages on background polls
    if (prevBookingMapRef.current) {
      const prevMap = prevBookingMapRef.current;
      let hasNewBooking = false;
      let newMsgNickname = '';
      const newlyUnread: string[] = [];

      for (const b of data.bookings) {
        const count = b.userMsgCount ?? 0;
        if (!prevMap.has(b.id)) {
          hasNewBooking = true;
          newlyUnread.push(b.id);
        } else {
          const prevCount = prevMap.get(b.id) ?? 0;
          if (count > prevCount) {
            newMsgNickname = b.nickname || b.lineName || '善信';
            if (b.id !== selectedId) newlyUnread.push(b.id);
          }
        }
      }

      if (newlyUnread.length > 0) {
        setUnreadBookingIds((prev) => {
          const next = { ...prev };
          for (const id of newlyUnread) next[id] = true;
          return next;
        });
      }

      if (hasNewBooking) {
        playNotifyChime('booking');
        flashPageTitle('【🔔 新預約】');
        setLiveAlertText('收到新的一對一諮詢預約！');
        sendBrowserNotification('天心仙姑後台｜新預約', '有客人送出新的一對一諮詢預約，請查看後台。', 'tx-new-booking');
      } else if (newMsgNickname) {
        playNotifyChime('message');
        flashPageTitle('【🔔 新訊息】');
        setLiveAlertText(`客人「${newMsgNickname}」傳來新訊息！`);
        sendBrowserNotification(
          '天心仙姑後台｜客人新訊息',
          `客人「${newMsgNickname}」剛剛傳了新訊息，請點擊查看回覆。`,
          'tx-new-msg'
        );
      }
    }

    const nextMap = new Map<string, number>();
    for (const b of data.bookings) {
      nextMap.set(b.id, b.userMsgCount ?? 0);
    }
    prevBookingMapRef.current = nextMap;

    setOverview(data);
    if (!silent && data.settings) {
      setDepositPrice(String(data.settings.depositPrice));
      setConsultPrice(String(data.settings.consultPrice));
      setOvertimePrice(String(data.settings.overtimePrice));
      setPricesApproved(data.settings.pricesApproved);
      setClosedMode(data.settings.closedMode);
      setClosedMessage(data.settings.closedMessage);
    }
    if (!silent && data.gcalStatus) {
      setSelectedCalId(data.gcalStatus.calendarId || '');
      setGcalBufferMin(String(data.gcalStatus.bufferMinutes ?? 10));
      setGcalRemDay(String(data.gcalStatus.reminderDayBefore ?? 1440));
      setGcalRemHour(String(data.gcalStatus.reminderHourBefore ?? 60));
    }
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    void loadOverview(false);
    const t = setInterval(() => void loadOverview(true), 6000);
    const onFocus = () => clearPageTitleFlash();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', onFocus);
      clearPageTitleFlash();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadDetail = async (id: string, isPoll = false) => {
    if (!isPoll) {
      setSelectedId(id);
      prevDetailMsgCountRef.current = null;
      setUnreadBookingIds((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setLiveAlertText('');
      clearPageTitleFlash();
    }
    const res = await fetchAdminConsultBookingDetail(id);
    if (res?.ok && res.booking) {
      const nextMsgs = res.messages || [];
      if (isPoll && prevDetailMsgCountRef.current !== null && nextMsgs.length > prevDetailMsgCountRef.current) {
        const added = nextMsgs.slice(prevDetailMsgCountRef.current);
        if (added.some((m) => m.senderRole === 'user')) {
          playNotifyChime('message');
          flashPageTitle('【🔔 客人新訊息】');
          const nick = String(res.booking.nickname || '善信');
          setLiveAlertText(`客人「${nick}」傳來新訊息！`);
          sendBrowserNotification(
            '天心仙姑後台｜客人新訊息',
            `客人「${nick}」剛剛在對話室傳了新訊息。`,
            `tx-msg-${id}`
          );
        }
      }
      prevDetailMsgCountRef.current = nextMsgs.length;
      setDetailBooking(res.booking);
      if (!isPoll) {
        setDetailLinkedReport(res.linkedReport || null);
        setDetailPeachPieces(res.peachPieces || null);
        setDetailUserCharts(res.userSavedCharts || []);
        setExpandedSectionIds({});
      }
      setDetailMsgs(nextMsgs);
    }
  };

  useEffect(() => {
    if (!selectedId) return;
    const t = setInterval(() => void loadDetail(selectedId, true), 3000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [detailMsgs.length]);

  const handleToggleSound = () => {
    unlockNotifyAudio();
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      playNotifyChime('message', true);
      onToast('🔔 已開啟新訊息提示音（已播放試聽）');
    } else {
      onToast('🔕 已暫時靜音');
    }
  };

  const handleEnableBrowserNotif = async () => {
    unlockNotifyAudio();
    const perm = await requestBrowserNotifPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      playNotifyChime('booking');
      sendBrowserNotification('天心仙姑後台', '桌面通知已開啟！有新訊息或新預約會立刻彈出提醒。', 'tx-test');
      onToast('✓ 桌面通知已開啟！');
    } else if (perm === 'denied') {
      onToast('瀏覽器已封鎖通知，請從網址列左側鎖頭圖示開啟通知權限');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await saveAdminConsultSettings({
      depositPrice: Number(depositPrice) || 0,
      consultPrice: Number(consultPrice) || 0,
      overtimePrice: Number(overtimePrice) || 0,
      pricesApproved,
      closedMode,
      closedMessage,
    });
    setBusy(false);
    onToast(res.ok ? '✓ 已儲存一對一諮詢設定並寫入稽核紀錄' : res.error || '儲存失敗');
    await loadOverview();
  };

  const formatEndTime = (st: string, dur: number): string => {
    const m = /^(\d{2}):(\d{2})$/.exec(st);
    if (!m) return '';
    const total = Number(m[1]) * 60 + Number(m[2]) + (Number(dur) || 50);
    const hh = String(Math.floor(total / 60) % 24).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const handleBatchCreateSlots = async () => {
    setBusy(true);
    const dur = Math.max(15, Number(batchDur) || 50);
    const brk = Math.max(0, Number(batchBreak) || 10);
    const cap = Math.max(1, Number(batchCap) || 1);
    const res = await batchCreateAdminConsultSlots({
      daysAhead: batchDays,
      rules: [
        {
          weekdays: [1, 2, 3, 4, 5],
          startTime: weekdayStart,
          endTime: weekdayEnd,
          durationMin: dur,
          breakMin: brk,
          capacity: cap,
        },
        {
          weekdays: [0, 6],
          startTime: weekendStart,
          endTime: weekendEnd,
          durationMin: dur,
          breakMin: brk,
          capacity: cap,
        },
      ],
    });
    setBusy(false);
    if (res.ok) {
      onToast(`✓ 已批次建立 ${res.createdCount ?? 0} 個時段（略過重複 ${res.skippedCount ?? 0} 個）`);
      await loadOverview(false);
    } else {
      onToast(res.error || '批次建立失敗');
    }
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotDate || !startTime) return;
    setBusy(true);
    const res = await createAdminConsultSlot({
      slotDate,
      startTime,
      durationMin: Number(durationMin) || 30,
      capacity: Number(capacity) || 1,
    });
    setBusy(false);
    onToast(res.ok ? '✓ 已新增可預約時段' : res.error || '新增失敗');
    if (res.ok) await loadOverview();
  };

  const handleAction = async (
    id: string,
    action: 'start_session' | 'end_session' | 'mark_refunded' | 'delete_personal_data'
  ) => {
    setBusy(true);
    const res = await runAdminConsultBookingAction(id, action);
    setBusy(false);
    if (!res.ok) {
      onToast(res.error || '操作失敗');
      return;
    }
    const labelMap = {
      start_session: '✓ 已切換為天心仙姑本人諮詢並發送通知！',
      end_session: '✓ 已結束本次諮詢並寫入紀錄',
      mark_refunded: '✓ 已標記退費完成',
      delete_personal_data: '✓ 已依申請刪除該筆個資與對話紀錄',
    };
    onToast(labelMap[action]);
    await Promise.all([loadOverview(), loadDetail(id)]);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !replyText.trim()) return;
    setBusy(true);
    const res = await sendAdminConsultReply(selectedId, replyText.trim());
    setBusy(false);
    if (res.ok && res.message) {
      setReplyText('');
      setDetailMsgs((prev) => [...prev, res.message!]);
    } else {
      onToast(res.error || '發送失敗');
    }
  };

  if (loading && !overview) {
    return <p className="text-center text-xs text-zinc-400 py-8">載入一對一諮詢後台資料中…</p>;
  }

  return (
    <div className="space-y-3" onClick={() => unlockNotifyAudio()}>
      {/* Live Alert Banner when a new booking/message arrives */}
      {liveAlertText && (
        <div className="rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#8F152B] border border-[#FFE184]/60 px-3 py-2 flex items-center justify-between gap-2 animate-pulse">
          <span className="text-xs font-black text-white flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-[#FFE184]" /> {liveAlertText}
          </span>
          <button
            type="button"
            onClick={() => {
              setLiveAlertText('');
              clearPageTitleFlash();
            }}
            className="text-[10px] px-2 py-0.5 rounded bg-black/30 text-white font-bold"
          >
            知道了
          </button>
        </div>
      )}

      {/* Sound / Desktop / Email Alert Control Strip */}
      <div className="rounded-xl bg-[#191524] border border-white/12 p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleSound}
            className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 border transition ${
              soundOn
                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                : 'bg-white/8 text-zinc-400 border-white/10'
            }`}
          >
            {soundOn ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
            提示音：{soundOn ? '開' : '關'}
          </button>
          {notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleEnableBrowserNotif()}
              className={`px-2.5 py-1 rounded-lg font-bold border transition ${
                notifPerm === 'granted'
                  ? 'bg-sky-500/20 text-sky-200 border-sky-400/35'
                  : 'bg-amber-500/15 text-amber-200 border-amber-400/30 hover:bg-amber-500/25'
              }`}
            >
              {notifPerm === 'granted' ? '✓ 桌面通知已開' : '開啟桌面通知'}
            </button>
          )}
        </div>
        {overview?.emailAlertStatus && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
              overview.emailAlertStatus.configured
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-white/8 text-zinc-400'
            }`}
            title={`站長通知信箱：${overview.emailAlertStatus.adminEmail}`}
          >
            <Mail className="w-3 h-3" />
            {overview.emailAlertStatus.configured
              ? `Email 通知已開`
              : 'Email 通知未設 (RESEND_API_KEY)'}
          </span>
        )}
      </div>

      {/* OA Quota & Status */}
      {overview && (
        <div className="rounded-xl bg-[#191524] border border-white/12 p-3 text-[11px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#F3D57C]">📡 LINE 官方帳號推播狀態</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                overview.oaQuotaStatus.configured
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              {overview.oaQuotaStatus.configured ? '已設定 Token' : '未設定 Token'}
            </span>
          </div>
          <p className="text-zinc-300">{overview.oaQuotaStatus.note}</p>
          {overview.oaQuotaStatus.monthlyLimit !== null && (
            <p className="text-zinc-400">
              本月已用：{overview.oaQuotaStatus.monthlyUsed ?? 0} /{' '}
              {overview.oaQuotaStatus.monthlyLimit} 則
            </p>
          )}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
        {[
          { id: 'bookings' as const, label: `預約 (${overview?.bookings.length ?? 0})` },
          { id: 'slots' as const, label: `時段 (${overview?.slots.length ?? 0})` },
          {
            id: 'gcal' as const,
            label:
              overview?.gcalStatus?.authStatus === 'token_invalid' ||
              (overview?.gcalStatus?.conflictWarnings?.length ?? 0) > 0
                ? '行事曆 ⚠️'
                : '行事曆',
          },
          { id: 'settings' as const, label: '價格／閉關' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id);
              setSelectedId(null);
            }}
            className={`py-1.5 rounded-lg text-[11px] font-bold transition ${
              subTab === t.id ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'bookings' ? (
        selectedId && detailBooking ? (
          /* ADMIN LIVE CHAT & FULL DETAIL */
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-xs text-[#F3D57C] underline"
            >
              ← 返回預約列表
            </button>

            <div className="rounded-xl bg-[#1A1422] border border-[#D4AF37]/35 p-3 text-xs space-y-1">
              <p className="font-black text-white">
                {String(detailBooking.nickname || '')}（{detailBooking.gender === 'male' ? '男' : '女'}）·{' '}
                {String(detailBooking.topic || '')}
              </p>
              <p className="text-[11px] text-zinc-300">
                生辰（僅站長可見）：{detailBooking.calendar_type === 'lunar' ? '農曆' : '國曆'}{' '}
                {String(detailBooking.birth_year || '')}/{String(detailBooking.birth_month || '')}/
                {String(detailBooking.birth_day || '')}{' '}
                {detailBooking.birth_time_uncertain === 1
                  ? '（不確定時辰）'
                  : `${String(detailBooking.birth_hour ?? '')} 時`}
              </p>
              <p className="text-[11px] text-zinc-200 leading-relaxed">
                問題：{String(detailBooking.question || '')}
              </p>
              {Boolean(detailBooking.chart_id) && (
                <p className="text-[10px] text-[#FF9BB0] font-mono">
                  關聯命盤 ID：{String(detailBooking.chart_id)}
                </p>
              )}
            </div>

            {/* Instant Guest Bazi & Chess Chart Reference Panel (Admin Only) */}
            {(computedBaziChart || detailLinkedReport?.chessLifeChart || detailPeachPieces) && (
              <div className="rounded-xl bg-[#14101D] border border-[#D4AF37]/40 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowChartPanel((v) => !v)}
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/15 transition"
                >
                  <span className="text-xs font-black text-[#FFE184] flex items-center gap-1.5">
                    ☯️ 客人命盤速覽（僅站長可見）
                    {computedBaziChart && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-white font-bold">
                        {computedBaziChart.dayMaster}日主 · {computedBaziChart.strength}
                      </span>
                    )}
                  </span>
                  {showChartPanel ? (
                    <ChevronUp className="w-4 h-4 text-[#F3D57C]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#F3D57C]" />
                  )}
                </button>

                {showChartPanel && (
                  <div className="p-3 space-y-3 text-[11px]">
                    {computedBaziChart && (
                      <>
                        {/* Basic Bazi Summary */}
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-white/8 text-zinc-200">
                            國曆 {computedBaziChart.solarDateStr}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white/8 text-zinc-200">
                            農曆 {computedBaziChart.lunarDateStr}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white/8 text-zinc-200">
                            生肖：{computedBaziChart.zodiac} · {computedBaziChart.currentAge} 歲
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-bold">
                            喜用：{computedBaziChart.favorableElements.join('、')}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 font-bold">
                            忌神：{computedBaziChart.unfavorableElements.join('、')}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold">
                            主導十神：{computedBaziChart.dominantTenGod}
                          </span>
                        </div>

                        {/* 4 Pillars Table */}
                        <div className="grid grid-cols-4 gap-1.5 text-center">
                          {(
                            [
                              computedBaziChart.pillars.hour,
                              computedBaziChart.pillars.day,
                              computedBaziChart.pillars.month,
                              computedBaziChart.pillars.year,
                            ] as const
                          ).map((p) => (
                            <div
                              key={p.label}
                              className={`rounded-lg p-2 border ${
                                p.label === '日柱'
                                  ? 'bg-[#C81E3A]/15 border-[#F3D57C]/50'
                                  : 'bg-black/35 border-white/10'
                              }`}
                            >
                              <p className="text-[10px] text-zinc-400">{p.label}</p>
                              <p className="text-[10px] text-[#F3D57C] font-bold">{p.ganShishen || '—'}</p>
                              <p className="text-base font-serif-tc font-black text-white tracking-wider my-0.5">
                                {p.gan}
                                {p.zhi}
                              </p>
                              <p className="text-[10px] text-zinc-300">{p.zhiShishen || '—'}</p>
                              <p className="text-[9px] text-zinc-400 mt-0.5 truncate">
                                藏：{p.hiddenGans.join('')}
                              </p>
                              <p className="text-[9px] text-zinc-500">{p.diShi}</p>
                            </div>
                          ))}
                        </div>

                        {/* Five Elements Scores */}
                        <div className="grid grid-cols-5 gap-1 text-center text-[10px]">
                          {(['木', '火', '土', '金', '水'] as const).map((el) => (
                            <div key={el} className="rounded bg-white/5 py-1 border border-white/8">
                              <span className="text-zinc-400">{el}</span>{' '}
                              <span className="font-bold text-white">
                                {Math.round(computedBaziChart.wuxingScores[el] ?? 0)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Current DaYun & Timeline */}
                        {computedBaziChart.currentDaYun && (
                          <div className="rounded-lg bg-black/35 border border-white/10 p-2 space-y-1">
                            <p className="text-[10px] font-bold text-[#F3D57C]">
                              目前大運：{computedBaziChart.currentDaYun.ganZhi}（
                              {computedBaziChart.currentDaYun.shishen}，
                              {computedBaziChart.currentDaYun.startAge}–
                              {computedBaziChart.currentDaYun.endAge} 歲 /{' '}
                              {computedBaziChart.currentDaYun.startYear}–
                              {computedBaziChart.currentDaYun.endYear}）
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {computedBaziChart.daYun.slice(0, 8).map((dy) => {
                                const isCur = computedBaziChart.currentDaYun?.index === dy.index;
                                return (
                                  <span
                                    key={dy.index}
                                    className={`text-[9px] px-1.5 py-0.5 rounded border ${
                                      isCur
                                        ? 'bg-[#D4AF37]/25 border-[#FFE184] text-[#FFE184] font-bold'
                                        : 'bg-white/5 border-white/8 text-zinc-400'
                                    }`}
                                  >
                                    {dy.startAge}歲 {dy.ganZhi}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {/* Linked 32-Piece Chess Life Chart (8 Stages — Cross Layout) */}
                    {detailLinkedReport?.chessLifeChart?.stages &&
                      detailLinkedReport.chessLifeChart.stages.length > 0 && (() => {
                        const renderCross5 = (pieces: AdminLinkedChessPiece[], size: 'sm' | 'md' = 'sm') => {
                          const renderPiece = (pc: AdminLinkedChessPiece | undefined, isCenter = false) => {
                            if (!pc) return <span className={size === 'md' ? 'w-8 h-8' : 'w-6 h-6'} />;
                            const charText = pc.character || pc.name || '?';
                            const isRedPiece =
                              typeof pc.isRed === 'boolean' ? pc.isRed : pc.color === 'red';
                            return (
                              <span
                                className={`${
                                  size === 'md' ? 'w-8 h-8 text-sm' : 'w-6 h-6 text-[11px]'
                                } rounded-full font-serif-tc font-black inline-flex items-center justify-center border-2 shadow-sm ${
                                  isRedPiece
                                    ? 'bg-[#2B1016] text-rose-200 border-rose-400/70'
                                    : 'bg-[#12131A] text-zinc-100 border-zinc-400/70'
                                } ${isCenter ? 'ring-2 ring-[#FFE184]/70' : ''}`}
                              >
                                {charText}
                              </span>
                            );
                          };
                          // Fixed order: [0:中, 1:左, 2:右, 3:上, 4:下]
                          return (
                            <div className="inline-grid grid-cols-3 gap-1 place-items-center mx-auto py-1">
                              <span />
                              {renderPiece(pieces[3])}
                              <span />
                              {renderPiece(pieces[1])}
                              {renderPiece(pieces[0], true)}
                              {renderPiece(pieces[2])}
                              <span />
                              {renderPiece(pieces[4])}
                              <span />
                            </div>
                          );
                        };
                        return (
                          <div className="rounded-lg bg-black/35 border border-white/10 p-2 space-y-1.5">
                            <p className="text-[10px] font-bold text-[#FF9BB0]">
                              ♟️ 已封印象棋八宮格命盤（{detailLinkedReport.ownerName}）
                            </p>
                            <div className="grid grid-cols-2 gap-1.5">
                              {detailLinkedReport.chessLifeChart.stages.map((st, idx) => (
                                <div
                                  key={st.stageIndex ?? idx}
                                  className="rounded bg-white/5 p-2 border border-white/8 flex flex-col items-center text-center"
                                >
                                  <p className="text-[10px] font-bold text-zinc-200 mb-0.5">
                                    {st.shortLabel} {st.ageRange ? `(${st.ageRange})` : ''}
                                  </p>
                                  {renderCross5(st.analysis?.pieces || [], 'sm')}
                                  {st.analysis?.formations && st.analysis.formations.length > 0 && (
                                    <p className="text-[9px] text-amber-200/90 mt-1 leading-snug">
                                      {st.analysis.formations.map((f) => f.name).join('、')}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                            {detailLinkedReport.chessLifeChart.allFormationNames &&
                              detailLinkedReport.chessLifeChart.allFormationNames.length > 0 && (
                                <p className="text-[10px] text-amber-200">
                                  全盤命中格局：
                                  {detailLinkedReport.chessLifeChart.allFormationNames.join('、')}
                                </p>
                              )}
                          </div>
                        );
                      })()}

                    {/* Locked Peach Blossom 5 Pieces (Cross Layout) */}
                    {detailPeachPieces && detailPeachPieces.length > 0 && (() => {
                      const renderPeach = (pc: AdminLinkedChessPiece | undefined, isCenter = false) => {
                        if (!pc) return <span className="w-8 h-8" />;
                        const charText = pc.character || pc.name || '?';
                        const isRedPiece =
                          typeof pc.isRed === 'boolean' ? pc.isRed : pc.color === 'red';
                        return (
                          <span
                            className={`w-8 h-8 text-sm rounded-full font-serif-tc font-black inline-flex items-center justify-center border-2 shadow-sm ${
                              isRedPiece
                                ? 'bg-[#2B1016] text-rose-200 border-rose-400/70'
                                : 'bg-[#12131A] text-zinc-100 border-zinc-400/70'
                            } ${isCenter ? 'ring-2 ring-[#FFE184]/80' : ''}`}
                          >
                            {charText}
                          </span>
                        );
                      };
                      return (
                        <div className="rounded-lg bg-black/35 border border-rose-400/25 p-2.5 flex flex-col items-center space-y-1">
                          <p className="text-[10px] font-bold text-[#FF9BB0] self-start">
                            🌸 客人已鎖定桃花格五隻棋
                          </p>
                          <div className="inline-grid grid-cols-3 gap-1.5 place-items-center py-1">
                            <span />
                            {renderPeach(detailPeachPieces[3])}
                            <span />
                            {renderPeach(detailPeachPieces[1])}
                            {renderPeach(detailPeachPieces[0], true)}
                            {renderPeach(detailPeachPieces[2])}
                            <span />
                            {renderPeach(detailPeachPieces[4])}
                            <span />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Full Report Chapters / Pages Accordion (Collapsed by default, click to expand each page) */}
                    {detailLinkedReport?.chapters && detailLinkedReport.chapters.length > 0 && (
                      <div className="rounded-lg bg-black/35 border border-[#D4AF37]/30 p-2 space-y-1.5">
                        <p className="text-[10px] font-black text-[#FFE184]">
                          📖 客人命盤報告各頁內容（點擊展開／收合）
                        </p>
                        <div className="space-y-1">
                          {detailLinkedReport.chapters.map((ch) =>
                            (ch.sections || []).map((sec) => {
                              const secKey = sec.id || `${ch.chapterNum}-${sec.sectionNum}`;
                              const isOpen = Boolean(expandedSectionIds[secKey]);
                              return (
                                <div
                                  key={secKey}
                                  className="rounded-lg bg-white/[0.04] border border-white/10 overflow-hidden"
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleReportSection(secKey)}
                                    className="w-full px-2.5 py-2 text-left flex items-center justify-between gap-2 hover:bg-white/[0.06] transition"
                                  >
                                    <span className="text-[11px] font-bold text-zinc-100 leading-snug">
                                      {ch.chapterNum}-{sec.sectionNum}. {sec.title}
                                    </span>
                                    {isOpen ? (
                                      <ChevronUp className="w-3.5 h-3.5 text-[#F3D57C] shrink-0" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                    )}
                                  </button>
                                  {isOpen && (
                                    <div className="px-2.5 pb-2.5 pt-1 border-t border-white/10 space-y-2 text-[11px] text-zinc-200 leading-relaxed max-h-80 overflow-y-auto">
                                      {sec.speechBubble && (
                                        <p className="italic text-[#FFE184] bg-[#C81E3A]/15 border border-[#F3D57C]/25 rounded-lg p-2">
                                          「{sec.speechBubble}」
                                        </p>
                                      )}
                                      {sec.subBubble && (
                                        <p className="text-zinc-300 text-[10px]">{sec.subBubble}</p>
                                      )}
                                      {(sec.blocks || []).map((blk, bi) => {
                                        if (blk.type === 'heading' && blk.text) {
                                          return (
                                            <p key={bi} className="font-black text-[#F3D57C] pt-1">
                                              {blk.text}
                                            </p>
                                          );
                                        }
                                        if (blk.type === 'paragraph' && blk.text) {
                                          return (
                                            <p key={bi} className="whitespace-pre-line text-zinc-200">
                                              {blk.text}
                                            </p>
                                          );
                                        }
                                        if (blk.type === 'callout' && blk.text) {
                                          return (
                                            <div
                                              key={bi}
                                              className="rounded-lg bg-black/40 border border-white/12 p-2 space-y-0.5"
                                            >
                                              {blk.label && (
                                                <p className="text-[10px] font-black text-[#FF9BB0]">
                                                  {blk.label}
                                                </p>
                                              )}
                                              <p className="whitespace-pre-line text-zinc-200">
                                                {blk.text}
                                              </p>
                                            </div>
                                          );
                                        }
                                        if (blk.type === 'table' && blk.headers && blk.rows) {
                                          return (
                                            <div key={bi} className="overflow-x-auto">
                                              {blk.caption && (
                                                <p className="text-[10px] font-bold text-zinc-400 mb-1">
                                                  {blk.caption}
                                                </p>
                                              )}
                                              <table className="w-full text-[10px] border-collapse">
                                                <thead>
                                                  <tr className="bg-white/10 text-[#F3D57C]">
                                                    {blk.headers.map((h, hi) => (
                                                      <th key={hi} className="px-1.5 py-1 text-left border border-white/10">
                                                        {h}
                                                      </th>
                                                    ))}
                                                  </tr>
                                                </thead>
                                                <tbody>
                                                  {blk.rows.map((row, ri) => (
                                                    <tr key={ri} className="border-b border-white/8">
                                                      {row.map((cell, ci) => (
                                                        <td key={ci} className="px-1.5 py-1 border border-white/10 text-zinc-200">
                                                          {cell}
                                                        </td>
                                                      ))}
                                                    </tr>
                                                  ))}
                                                </tbody>
                                              </table>
                                            </div>
                                          );
                                        }
                                        return null;
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}

                    {detailUserCharts.length > 0 && !detailLinkedReport && (
                      <p className="text-[10px] text-zinc-400">
                        此帳號另有站內命盤：
                        {detailUserCharts.map((c) => `${c.ownerName}(${c.dayMaster})`).join('、')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Session Controls */}
            <div className="grid grid-cols-2 gap-2">
              {detailBooking.status !== 'in_session' && detailBooking.status !== 'completed' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction(selectedId, 'start_session')}
                  className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1"
                >
                  <UserCheck className="w-3.5 h-3.5" /> 開始諮詢（切真人）
                </button>
              )}
              {detailBooking.status === 'in_session' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction(selectedId, 'end_session')}
                  className="py-2 rounded-xl bg-[#C81E3A] text-white text-xs font-black"
                >
                  結束本次諮詢
                </button>
              )}
              {detailBooking.refund_status === 'pending_manual' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction(selectedId, 'mark_refunded')}
                  className="py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
                >
                  標記已人工退費
                </button>
              )}
            </div>

            {/* Live Messages */}
            <div
              ref={chatScrollRef}
              className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2 max-h-60 overflow-y-auto"
            >
              {detailMsgs.map((m) => (
                <div key={m.id} className="text-xs leading-relaxed">
                  <span
                    className={`font-bold mr-1.5 ${
                      m.senderRole === 'xiangu'
                        ? 'text-[#F3D57C]'
                        : m.senderRole === 'user'
                        ? 'text-emerald-300'
                        : 'text-sky-300'
                    }`}
                  >
                    [{m.senderRole === 'xiangu' ? '仙姑本人' : m.senderRole === 'user' ? '客人' : m.senderRole === 'system' ? '系統' : '小幫手'}]
                  </span>
                  <span className="text-zinc-200">{m.content}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendReply} className="flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="以「天心仙姑本人」身分回覆客人…"
                className="flex-1 px-3 py-2 rounded-xl bg-white/8 border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy || !replyText.trim()}
                className="px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#170C10] text-xs font-black flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" /> 送出
              </button>
            </form>
          </div>
        ) : (
          /* BOOKINGS LIST (NO FULL BIRTH DATA IN LIST!) */
          <div className="space-y-2">
            {!overview?.bookings.length ? (
              <p className="text-center text-xs text-zinc-400 py-8">目前還沒有一對一諮詢預約</p>
            ) : (
              overview.bookings.map((b) => {
                const hasUnread = Boolean(unreadBookingIds[b.id]);
                return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => void loadDetail(b.id)}
                  className={`w-full text-left rounded-xl bg-[#191622] border p-3 space-y-1 transition ${
                    hasUnread
                      ? 'border-[#FFE184] bg-[#2A1624] shadow-lg shadow-[#C81E3A]/20'
                      : 'border-white/12 hover:border-[#D4AF37]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      {hasUnread && (
                        <span className="px-1.5 py-0.5 rounded bg-[#C81E3A] text-white text-[9px] font-black">
                          🔔 新訊息
                        </span>
                      )}
                      {b.nickname}（LINE：{b.lineName}）· {b.topic}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-[#F3D57C] font-bold">
                      {b.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    時段：{b.slotDate ? `${b.slotDate} ${b.startTime}` : '未選／候補'} ·{' '}
                    {b.isOaFriend ? '✓ 已加 OA 好友' : b.hasEmail ? '未加 OA（有 Email）' : '未加 OA（僅站內）'}
                  </p>
                  {b.lastNotification && (
                    <p className="text-[10px] text-zinc-400">
                      最近通知：{b.lastNotification.eventType}（{b.lastNotification.channel} /{' '}
                      {b.lastNotification.status}）
                    </p>
                  )}
                </button>
                );
              })
            )}
          </div>
        )
      ) : subTab === 'slots' ? (
        /* ON-CALL SLOTS MANAGER */
        <div className="space-y-3">
          {/* Weekly Batch Generator (Pre-filled with 站長 standard schedule) */}
          <div className="rounded-xl bg-[#1F172A] border border-[#D4AF37]/45 p-3 space-y-2.5">
            <p className="text-xs font-black text-[#FFE184]">
              ⚡ 批次建立每週固定時段（自動略過重複）
            </p>
            <div className="space-y-2 text-[11px]">
              <div className="rounded-lg bg-black/35 border border-white/10 p-2.5 space-y-1.5">
                <p className="text-[11px] font-bold text-zinc-200">週一～週五（平日）</p>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                  <input
                    type="time"
                    value={weekdayStart}
                    onChange={(e) => setWeekdayStart(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <span className="text-zinc-400 font-bold">～</span>
                  <input
                    type="time"
                    value={weekdayEnd}
                    onChange={(e) => setWeekdayEnd(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>
              </div>
              <div className="rounded-lg bg-black/35 border border-white/10 p-2.5 space-y-1.5">
                <p className="text-[11px] font-bold text-zinc-200">週六、週日（假日）</p>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                  <input
                    type="time"
                    value={weekendStart}
                    onChange={(e) => setWeekendStart(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <span className="text-zinc-400 font-bold">～</span>
                  <input
                    type="time"
                    value={weekendEnd}
                    onChange={(e) => setWeekendEnd(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <label className="space-y-0.5">
                <span className="text-[10px] text-zinc-400">每場時長(分)</span>
                <input
                  type="number"
                  value={batchDur}
                  onChange={(e) => setBatchDur(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[10px] text-zinc-400">場間休息(分)</span>
                <input
                  type="number"
                  value={batchBreak}
                  onChange={(e) => setBatchBreak(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[10px] text-zinc-400">每場名額</span>
                <input
                  type="number"
                  value={batchCap}
                  onChange={(e) => setBatchCap(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                />
              </label>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-zinc-300">產生範圍：</span>
              <div className="flex gap-1.5">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setBatchDays(d)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      batchDays === d
                        ? 'bg-[#D4AF37]/25 border-[#FFE184] text-[#FFE184]'
                        : 'bg-white/5 border-white/10 text-zinc-300'
                    }`}
                  >
                    未來 {d} 天
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[10px] text-zinc-400">
              範例場次：18:00–18:50、19:00–19:50、20:00–20:50（Google 工作室行事曆有行程的時段會自動隱藏）
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBatchCreateSlots()}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3D57C] text-[#170C10] text-xs font-black disabled:opacity-50"
            >
              ⚡ 一鍵產生未來 {batchDays} 天固定時段
            </button>
          </div>

          <form onSubmit={handleAddSlot} className="rounded-xl bg-[#191622] border border-white/12 p-3 space-y-2.5">
            <p className="text-xs font-bold text-[#F3D57C] flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> 單筆新增臨時時段
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
              />
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
              />
              <input
                type="number"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                placeholder="時長(分)"
                className="px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
              />
              <input
                type="number"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="名額上限"
                className="px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !slotDate}
              className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#170C10] text-xs font-black disabled:opacity-50"
            >
              新增此時段
            </button>
          </form>

          <div className="space-y-2">
            {(overview?.slots || []).map((s) => (
              <div
                key={s.id}
                className="rounded-xl bg-[#191622] border border-white/12 p-3 flex items-center justify-between gap-2"
              >
                <div className="text-xs">
                  <p className="font-bold text-white flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#F3D57C]" /> {s.slotDate} {s.startTime}–
                    {formatEndTime(s.startTime, s.durationMin)}（{s.durationMin} 分）
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    已預約 {s.bookedCount} / {s.capacity} · 狀態：{s.status}
                  </p>
                  {overview?.gcalStatus?.calendarBlockedSlotIds?.includes(s.id) && (
                    <p className="text-[10px] text-amber-300 font-bold">
                      📅 工作室行事曆此時段已有行程，前台已自動不開放
                    </p>
                  )}
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void updateAdminConsultSlot(s.id, {
                        action: s.status === 'open' ? 'close' : 'open',
                      }).then(() => {
                        onToast('✓ 已更新時段開關');
                        void loadOverview();
                      })
                    }
                    className="px-2 py-1 rounded bg-white/10 text-[10px] text-zinc-200"
                  >
                    {s.status === 'open' ? '關閉' : '重開'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void updateAdminConsultSlot(s.id, { action: 'cancel_slot' }).then((r) => {
                        onToast(`✓ 已取消時段並通知 ${r.affectedCount ?? 0} 位受影響客人`);
                        void loadOverview();
                      })
                    }
                    className="px-2 py-1 rounded bg-rose-500/20 text-[10px] text-rose-200"
                  >
                    取消時段
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : subTab === 'gcal' ? (
        /* GOOGLE STUDIO CALENDAR BIDIRECTIONAL SYNC PANEL */
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#191622] border border-white/12 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#F3D57C]">📅 Google 工作室行事曆雙向同步</span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  overview?.gcalStatus?.authStatus === 'connected' && overview.gcalStatus.calendarId
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : overview?.gcalStatus?.authStatus === 'token_invalid' ||
                      overview?.gcalStatus?.authStatus === 'error'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-white/10 text-zinc-300'
                }`}
              >
                {overview?.gcalStatus?.authStatus === 'token_invalid'
                  ? '⚠️ 授權失效（前台已暫停新預約）'
                  : overview?.gcalStatus?.connected && overview.gcalStatus.calendarId
                  ? '已連接工作室行事曆'
                  : overview?.gcalStatus?.connected
                  ? '已授權・請選定工作室行事曆'
                  : '尚未連接'}
              </span>
            </div>

            <p className="text-[11px] text-zinc-300 leading-relaxed">
              僅連接您指定的「<strong>工作室行事曆</strong>」（讀空檔＋預約成立自動寫入事件），個人與公司行事曆絕不連接、不讀取、不寫入。時區固定為 Asia/Taipei。
            </p>

            {overview?.gcalStatus?.calendarSummary && (
              <p className="text-[11px] text-emerald-300 font-bold">
                目前選定：{overview.gcalStatus.calendarSummary}
              </p>
            )}

            {overview?.gcalStatus?.lastError && (
              <p className="text-[11px] text-rose-300 font-bold">
                錯誤警示：{overview.gcalStatus.lastError}
              </p>
            )}

            <div className="flex gap-2 flex-wrap">
              <a
                href="/api/admin/consult/gcal/connect"
                className="flex-1 py-2 px-3 rounded-lg bg-[#D4AF37] text-[#170C10] font-black text-center"
              >
                {overview?.gcalStatus?.connected ? '重新授權 Google 帳號' : '連接 Google 工作室行事曆'}
              </a>
              {overview?.gcalStatus?.connected && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const r = await disconnectAdminGcal();
                    setBusy(false);
                    onToast(r.ok ? '✓ 已斷開工作室行事曆（已建立事件不會被刪除）' : r.error || '斷開失敗');
                    await loadOverview();
                  }}
                  className="px-3 py-2 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold"
                >
                  斷開連接
                </button>
              )}
            </div>

            {overview?.gcalStatus?.connected && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-200">
                    ⚠️ 請僅選擇「工作室行事曆」，切勿選個人／公司行事曆
                  </span>
                  <button
                    type="button"
                    disabled={loadingGcalList}
                    onClick={async () => {
                      setLoadingGcalList(true);
                      const res = await fetchAdminGcalCalendars();
                      setLoadingGcalList(false);
                      if (res.ok) setGcalList(res.items);
                      else onToast(res.error || '讀取清單失敗');
                    }}
                    className="text-[11px] text-[#F3D57C] underline shrink-0"
                  >
                    {loadingGcalList ? '讀取中…' : '載入行事曆清單'}
                  </button>
                </div>

                {gcalList.length > 0 && (
                  <select
                    value={selectedCalId}
                    onChange={(e) => setSelectedCalId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  >
                    <option value="">— 請明確選擇工作室行事曆 —</option>
                    {gcalList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.summary} {c.primary ? '（主要行事曆・請確認是否為工作室）' : ''}
                      </option>
                    ))}
                  </select>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-zinc-400 block mb-1">前後緩衝(分)</label>
                    <input
                      type="number"
                      value={gcalBufferMin}
                      onChange={(e) => setGcalBufferMin(e.target.value)}
                      className="w-full px-2 py-1.5 rounded bg-black/40 border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-400 block mb-1">前一天提醒(分)</label>
                    <input
                      type="number"
                      value={gcalRemDay}
                      onChange={(e) => setGcalRemDay(e.target.value)}
                      className="w-full px-2 py-1.5 rounded bg-black/40 border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-400 block mb-1">前1小時提醒(分)</label>
                    <input
                      type="number"
                      value={gcalRemHour}
                      onChange={(e) => setGcalRemHour(e.target.value)}
                      className="w-full px-2 py-1.5 rounded bg-black/40 border border-white/15 text-white"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy || !selectedCalId}
                  onClick={async () => {
                    const picked = gcalList.find((c) => c.id === selectedCalId);
                    setBusy(true);
                    const r = await selectAdminGcalCalendar({
                      calendarId: selectedCalId,
                      calendarSummary: picked?.summary || overview?.gcalStatus?.calendarSummary || selectedCalId,
                      bufferMinutes: Number(gcalBufferMin) || 10,
                      reminderDayBefore: Number(gcalRemDay) || 1440,
                      reminderHourBefore: Number(gcalRemHour) || 60,
                    });
                    setBusy(false);
                    onToast(r.ok ? '✓ 已選定工作室行事曆並儲存同步設定' : r.error || '儲存失敗');
                    await loadOverview();
                  }}
                  className="w-full py-2 rounded-lg bg-emerald-600 text-white font-black disabled:opacity-50"
                >
                  確認綁定此工作室行事曆
                </button>
              </div>
            )}
          </div>

          {/* Conflict Warnings */}
          {(overview?.gcalStatus?.conflictWarnings?.length ?? 0) > 0 && (
            <div className="rounded-xl bg-amber-500/12 border border-amber-400/45 p-3 space-y-1.5">
              <p className="font-bold text-amber-200">⚠️ 行程衝突警示（手動行程撞到已成立預約，未自動取消客人）</p>
              {overview!.gcalStatus!.conflictWarnings.map((c) => (
                <p key={c.bookingId} className="text-[11px] text-zinc-200">
                  • {c.nickname}（{c.slotDate} {c.startTime}）— 請至「時段」決定延後或取消並通知客人
                </p>
              ))}
            </div>
          )}

          {/* Manual Drift Warnings */}
          {(overview?.gcalStatus?.driftWarnings?.length ?? 0) > 0 && (
            <div className="rounded-xl bg-sky-500/12 border border-sky-400/45 p-3 space-y-1.5">
              <p className="font-bold text-sky-200">ℹ️ 行事曆手動異動警示</p>
              {overview!.gcalStatus!.driftWarnings.map((d) => (
                <p key={d.bookingId} className="text-[11px] text-zinc-200">
                  • {d.nickname}：{d.reason}
                </p>
              ))}
            </div>
          )}

          {/* Sync Failed Events with 1-Click Retry */}
          {(overview?.gcalStatus?.syncFailedEvents?.length ?? 0) > 0 && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-400/45 p-3 space-y-2">
              <p className="font-bold text-rose-200">❌ 行事曆同步失敗清單（預約本身仍成立）</p>
              {overview!.gcalStatus!.syncFailedEvents.map((ev) => (
                <div key={ev.bookingId} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-200 truncate">
                    {ev.bookingId}：{ev.lastError}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await retryAdminGcalSync(ev.bookingId);
                      onToast(r.ok ? '✓ 已重新同步成功！' : r.error || '重試失敗');
                      await loadOverview();
                    }}
                    className="px-2.5 py-1 rounded bg-[#D4AF37] text-[#170C10] font-black shrink-0"
                  >
                    重試同步
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* SETTINGS: PRICES, APPROVAL & CLOSED MODE */
        <form onSubmit={handleSaveSettings} className="rounded-xl bg-[#191622] border border-white/12 p-3.5 space-y-3 text-xs">
          <p className="font-bold text-[#F3D57C] flex items-center gap-1.5">
            <Settings className="w-3.5 h-3.5" /> 價格與閉關設定（改價僅影響新預約）
          </p>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">預約費 NT$</label>
              <input
                type="number"
                value={depositPrice}
                onChange={(e) => setDepositPrice(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">諮詢費 NT$</label>
              <input
                type="number"
                value={consultPrice}
                onChange={(e) => setConsultPrice(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">超時費 NT$</label>
              <input
                type="number"
                value={overtimePrice}
                onChange={(e) => setOvertimePrice(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
              />
            </div>
          </div>

          <label className="flex items-start gap-2 text-amber-200">
            <input
              type="checkbox"
              checked={pricesApproved}
              onChange={(e) => setPricesApproved(e.target.checked)}
              className="mt-0.5"
            />
            <span>站長已核准以上價格，允許前台顯示價格並開放付款（未勾選前前台一律不顯示建議價）</span>
          </label>

          <label className="flex items-start gap-2 text-zinc-200">
            <input
              type="checkbox"
              checked={closedMode}
              onChange={(e) => setClosedMode(e.target.checked)}
              className="mt-0.5"
            />
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-amber-300" /> 開啟「仙姑閉關模式」（暫停新預約，前台顯示閉關台詞）
            </span>
          </label>

          <div>
            <label className="text-[10px] text-zinc-400 block mb-1">閉關模式前台台詞</label>
            <textarea
              rows={2}
              value={closedMessage}
              onChange={(e) => setClosedMessage(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black flex items-center justify-center gap-1"
          >
            <Check className="w-3.5 h-3.5" /> 儲存設定
          </button>
        </form>
      )}
    </div>
  );
};
