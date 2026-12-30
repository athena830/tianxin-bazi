import React, { useEffect, useState } from 'react';
import { Calendar, Check, Lock, MessageCircle, Plus, Send, Settings, UserCheck } from 'lucide-react';
import {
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

  // New slot form
  const [slotDate, setSlotDate] = useState('');
  const [startTime, setStartTime] = useState('20:00');
  const [durationMin, setDurationMin] = useState('30');
  const [capacity, setCapacity] = useState('1');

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
  const [detailMsgs, setDetailMsgs] = useState<ConsultMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    const data = await fetchAdminConsultOverview();
    setOverview(data);
    if (data?.settings) {
      setDepositPrice(String(data.settings.depositPrice));
      setConsultPrice(String(data.settings.consultPrice));
      setOvertimePrice(String(data.settings.overtimePrice));
      setPricesApproved(data.settings.pricesApproved);
      setClosedMode(data.settings.closedMode);
      setClosedMessage(data.settings.closedMessage);
    }
    if (data?.gcalStatus) {
      setSelectedCalId(data.gcalStatus.calendarId || '');
      setGcalBufferMin(String(data.gcalStatus.bufferMinutes ?? 10));
      setGcalRemDay(String(data.gcalStatus.reminderDayBefore ?? 1440));
      setGcalRemHour(String(data.gcalStatus.reminderHourBefore ?? 60));
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const loadDetail = async (id: string) => {
    setSelectedId(id);
    const res = await fetchAdminConsultBookingDetail(id);
    if (res?.ok && res.booking) {
      setDetailBooking(res.booking);
      setDetailMsgs(res.messages || []);
    }
  };

  useEffect(() => {
    if (!selectedId) return;
    const t = setInterval(() => void loadDetail(selectedId), 5000);
    return () => clearInterval(t);
  }, [selectedId]);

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
    <div className="space-y-3">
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
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAction(selectedId, 'delete_personal_data')}
                className="py-2 rounded-xl bg-white/8 hover:bg-rose-500/20 text-zinc-300 hover:text-rose-200 text-[11px] font-bold"
              >
                依申請刪除個資
              </button>
            </div>

            {/* Live Messages */}
            <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2 max-h-60 overflow-y-auto">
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
              overview.bookings.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => void loadDetail(b.id)}
                  className="w-full text-left rounded-xl bg-[#191622] border border-white/12 hover:border-[#D4AF37]/50 p-3 space-y-1 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">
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
              ))
            )}
          </div>
        )
      ) : subTab === 'slots' ? (
        /* ON-CALL SLOTS MANAGER */
        <div className="space-y-3">
          <form onSubmit={handleAddSlot} className="rounded-xl bg-[#191622] border border-white/12 p-3 space-y-2.5">
            <p className="text-xs font-bold text-[#F3D57C] flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> 新增可預約 On Call 時段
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
                    <Calendar className="w-3.5 h-3.5 text-[#F3D57C]" /> {s.slotDate} {s.startTime}（
                    {s.durationMin} 分）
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
