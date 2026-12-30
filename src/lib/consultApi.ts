// ==================== 專人一對一諮詢 Frontend API Client ====================

export interface ConsultPublicStatus {
  ok: boolean;
  availability: 'open' | 'full' | 'closed';
  closedMode: boolean;
  closedMessage: string;
  openSlotsCount: number;
  pricesApproved: boolean;
  pricing: {
    depositPrice: number;
    consultPrice: number;
    overtimePrice: number;
  } | null;
  waitingQuotes: string[];
  oaUrl: string;
}

export interface ConsultSlotPublic {
  id: string;
  slotDate: string;
  startTime: string;
  durationMin: number;
  remaining: number;
}

export interface ConsultBookingItem {
  id: string;
  slotId: string;
  slotDate: string;
  startTime: string;
  durationMin: number;
  chartId: string;
  nickname: string;
  gender: string;
  calendarType: string;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
  birthHour: number | null;
  birthMinute: number | null;
  birthTimeUncertain: boolean;
  topic: string;
  question: string;
  email: string;
  forOther: boolean;
  note: string;
  status:
    | 'draft'
    | 'pending_payment'
    | 'payment_review'
    | 'confirmed'
    | 'waiting'
    | 'in_session'
    | 'completed'
    | 'cancelled'
    | 'waitlist';
  paymentMethod: string;
  depositAmount: number;
  consultAmount: number;
  depositPaid: boolean;
  consultPaid: boolean;
  holdExpiresAt: string;
  waitlistNotifiedAt: string;
  waitlistExpiresAt: string;
  rescheduleCount: number;
  refundStatus: string;
  sessionStartedAt: string;
  sessionEndedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsultMessage {
  id: string;
  senderRole: 'user' | 'helper' | 'xiangu' | 'system';
  content: string;
  createdAt: string;
}

export interface ConsultMeResponse {
  ok: boolean;
  isOaFriend: boolean;
  oaUrl: string;
  closedMode: boolean;
  closedMessage: string;
  pricesApproved: boolean;
  pricing: {
    depositPrice: number;
    consultPrice: number;
    overtimePrice: number;
  } | null;
  waitingQuotes: string[];
  slots: ConsultSlotPublic[];
  bookings: ConsultBookingItem[];
}

export interface AdminConsultOverview {
  ok: boolean;
  oaQuotaStatus: {
    configured: boolean;
    monthlyLimit: number | null;
    monthlyUsed: number | null;
    note: string;
  };
  emailAlertStatus?: {
    configured: boolean;
    adminEmail: string;
  };
  gcalStatus?: {
    oauthConfigured: boolean;
    connected: boolean;
    authStatus: string;
    calendarId: string;
    calendarSummary: string;
    bufferMinutes: number;
    reminderDayBefore: number;
    reminderHourBefore: number;
    lastError: string;
    minimalScopes: string;
    calendarBlockedSlotIds: string[];
    syncFailedEvents: Array<{
      bookingId: string;
      syncStatus: string;
      lastError: string;
      updatedAt: string;
    }>;
    conflictWarnings: Array<{
      bookingId: string;
      nickname: string;
      slotDate: string;
      startTime: string;
    }>;
    driftWarnings: Array<{
      bookingId: string;
      nickname: string;
      reason: string;
    }>;
  };
  settings: {
    depositPrice: number;
    consultPrice: number;
    overtimePrice: number;
    pricesApproved: boolean;
    closedMode: boolean;
    closedMessage: string;
    waitingQuotes: string[];
    updatedAt: string;
  };
  slots: Array<{
    id: string;
    slotDate: string;
    startTime: string;
    durationMin: number;
    capacity: number;
    bookedCount: number;
    status: string;
    note: string;
  }>;
  bookings: Array<{
    id: string;
    userId: string;
    lineName: string;
    nickname: string;
    gender: string;
    topic: string;
    slotId: string;
    slotDate: string;
    startTime: string;
    durationMin: number;
    chartId: string;
    status: string;
    paymentMethod: string;
    depositAmount: number;
    consultAmount: number;
    depositPaid: boolean;
    consultPaid: boolean;
    refundStatus: string;
    isOaFriend: boolean;
    hasEmail: boolean;
    userMsgCount?: number;
    lastUserMsgAt?: string;
    lastNotification: {
      eventType: string;
      channel: string;
      status: string;
      errorDetail: string;
      createdAt: string;
    } | null;
    createdAt: string;
    updatedAt: string;
  }>;
}

export async function fetchConsultPublicStatus(): Promise<ConsultPublicStatus | null> {
  try {
    const res = await fetch('/api/consult/public-status');
    if (!res.ok) return null;
    return (await res.json()) as ConsultPublicStatus;
  } catch {
    return null;
  }
}

export async function fetchConsultMe(): Promise<ConsultMeResponse | null> {
  try {
    const res = await fetch('/api/consult/me', { credentials: 'include' });
    if (!res.ok) return null;
    return (await res.json()) as ConsultMeResponse;
  } catch {
    return null;
  }
}

export async function saveConsultBookingDraft(payload: {
  id?: string;
  chartId?: string;
  nickname: string;
  gender: string;
  calendarType: string;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
  birthHour: number | null;
  birthMinute: number;
  birthTimeUncertain: boolean;
  topic: string;
  question: string;
  email: string;
  forOther: boolean;
  consentOther: boolean;
  consentPrivacy: boolean;
  consentNotify: boolean;
  note: string;
}): Promise<{ ok: boolean; id?: string; error?: string; offLimits?: boolean }> {
  try {
    const res = await fetch('/api/consult/bookings', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; id?: string; error?: string; offLimits?: boolean };
  } catch {
    return { ok: false, error: '無法連線伺服器，請稍後再試' };
  }
}

export async function holdConsultSlot(
  bookingId: string,
  slotId: string
): Promise<{ ok: boolean; holdExpiresAt?: string; slotFull?: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/consult/bookings/${encodeURIComponent(bookingId)}/hold-slot`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slotId }),
    });
    return (await res.json()) as {
      ok: boolean;
      holdExpiresAt?: string;
      slotFull?: boolean;
      error?: string;
    };
  } catch {
    return { ok: false, error: '無法保留時段，請稍後再試' };
  }
}

export async function joinConsultWaitlist(
  bookingId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/consult/bookings/${encodeURIComponent(bookingId)}/waitlist`, {
      method: 'POST',
      credentials: 'include',
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: '登記候補失敗，請稍後再試' };
  }
}

export async function confirmFreeConsultDeposit(
  bookingId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/consult/bookings/${encodeURIComponent(bookingId)}/confirm-free-deposit`, {
      method: 'POST',
      credentials: 'include',
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: '確認預約失敗，請稍後再試' };
  }
}

export async function submitConsultBankTransfer(
  bookingId: string,
  phase: 'deposit' | 'consult',
  lastFiveDigits: string
): Promise<{ ok: boolean; merchantTradeNo?: string; message?: string; error?: string }> {
  try {
    const res = await fetch(
      `/api/consult/bookings/${encodeURIComponent(bookingId)}/bank-transfer`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phase, lastFiveDigits }),
      }
    );
    return (await res.json()) as {
      ok: boolean;
      merchantTradeNo?: string;
      message?: string;
      error?: string;
    };
  } catch {
    return { ok: false, error: '送出轉帳回報失敗，請稍後再試' };
  }
}

export async function cancelConsultBooking(
  bookingId: string,
  refundPreference: 'refund' | 'credit' = 'refund'
): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch(`/api/consult/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refundPreference }),
    });
    return (await res.json()) as { ok: boolean; message?: string; error?: string };
  } catch {
    return { ok: false, error: '取消預約失敗，請稍後再試' };
  }
}

export async function rescheduleConsultBooking(
  bookingId: string,
  newSlotId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/consult/bookings/${encodeURIComponent(bookingId)}/reschedule`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newSlotId }),
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: '改期失敗，請稍後再試' };
  }
}

export async function fetchConsultBookingDetail(bookingId: string): Promise<{
  ok: boolean;
  isOaFriend?: boolean;
  queuePosition?: number;
  booking?: ConsultBookingItem;
  messages?: ConsultMessage[];
} | null> {
  try {
    const res = await fetch(`/api/consult/bookings/${encodeURIComponent(bookingId)}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      ok: boolean;
      isOaFriend?: boolean;
      queuePosition?: number;
      booking?: ConsultBookingItem;
      messages?: ConsultMessage[];
    };
  } catch {
    return null;
  }
}

export async function sendConsultMessage(
  bookingId: string,
  content: string
): Promise<{ ok: boolean; message?: ConsultMessage; helperReply?: ConsultMessage | null; error?: string }> {
  try {
    const res = await fetch(`/api/consult/bookings/${encodeURIComponent(bookingId)}/messages`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
    return (await res.json()) as {
      ok: boolean;
      message?: ConsultMessage;
      helperReply?: ConsultMessage | null;
      error?: string;
    };
  } catch {
    return { ok: false, error: '發送失敗，請稍後再試' };
  }
}

// === Admin APIs ===
export async function fetchAdminConsultOverview(): Promise<AdminConsultOverview | null> {
  try {
    const res = await fetch('/api/admin/consult/overview', { credentials: 'include' });
    if (!res.ok) return null;
    return (await res.json()) as AdminConsultOverview;
  } catch {
    return null;
  }
}

export async function saveAdminConsultSettings(payload: {
  depositPrice?: number;
  consultPrice?: number;
  overtimePrice?: number;
  pricesApproved?: boolean;
  closedMode?: boolean;
  closedMessage?: string;
  waitingQuotes?: string[];
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/admin/consult/settings', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: '儲存設定失敗' };
  }
}

export async function createAdminConsultSlot(payload: {
  slotDate: string;
  startTime: string;
  durationMin: number;
  capacity: number;
  note?: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const res = await fetch('/api/admin/consult/slots', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; id?: string; error?: string };
  } catch {
    return { ok: false, error: '新增時段失敗' };
  }
}

export async function batchCreateAdminConsultSlots(payload: {
  daysAhead: number;
  rules: Array<{
    weekdays: number[];
    startTime: string;
    endTime: string;
    durationMin: number;
    breakMin: number;
    capacity: number;
  }>;
}): Promise<{ ok: boolean; createdCount?: number; skippedCount?: number; error?: string }> {
  try {
    const res = await fetch('/api/admin/consult/slots/batch', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as {
      ok: boolean;
      createdCount?: number;
      skippedCount?: number;
      error?: string;
    };
  } catch {
    return { ok: false, error: '批次新增時段失敗' };
  }
}

export async function updateAdminConsultSlot(
  slotId: string,
  payload: { action?: 'close' | 'open' | 'cancel_slot'; capacity?: number }
): Promise<{ ok: boolean; affectedCount?: number; error?: string }> {
  try {
    const res = await fetch(`/api/admin/consult/slots/${encodeURIComponent(slotId)}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; affectedCount?: number; error?: string };
  } catch {
    return { ok: false, error: '更新時段失敗' };
  }
}

export interface AdminLinkedChessPiece {
  index?: number;
  character?: string;
  isRed?: boolean;
  name?: string;
  color?: string;
}

export interface AdminLinkedReport {
  id: string;
  ownerName: string;
  dayMaster: string;
  chart?: unknown;
  chessLifeChart?: {
    ownerName?: string;
    stages?: Array<{
      stageIndex: number;
      shortLabel: string;
      title: string;
      ageRange: string;
      domain: string;
      analysis: {
        pieces: AdminLinkedChessPiece[];
        formations: Array<{ name: string; description?: string }>;
      };
    }>;
    allFormationNames?: string[];
  } | null;
  chapters?: Array<{
    chapterNum: number;
    badge: string;
    title: string;
    hook?: string;
    sections: Array<{
      id: string;
      chapterNum: number;
      sectionNum: number;
      title: string;
      speechBubble?: string;
      subBubble?: string;
      blocks: Array<{
        type: string;
        text?: string;
        label?: string;
        tone?: string;
        caption?: string;
        headers?: string[];
        rows?: string[][];
      }>;
    }>;
  }> | null;
}

export async function fetchAdminConsultBookingDetail(bookingId: string): Promise<{
  ok: boolean;
  booking?: Record<string, unknown>;
  linkedReport?: AdminLinkedReport | null;
  peachPieces?: AdminLinkedChessPiece[] | null;
  userSavedCharts?: Array<{ id: string; ownerName: string; dayMaster: string; createdAt: string }>;
  messages?: ConsultMessage[];
} | null> {
  try {
    const res = await fetch(`/api/admin/consult/bookings/${encodeURIComponent(bookingId)}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      ok: boolean;
      booking?: Record<string, unknown>;
      messages?: ConsultMessage[];
    };
  } catch {
    return null;
  }
}

export async function runAdminConsultBookingAction(
  bookingId: string,
  action: 'start_session' | 'end_session' | 'mark_refunded' | 'delete_personal_data',
  note?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(
      `/api/admin/consult/bookings/${encodeURIComponent(bookingId)}/action`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, note }),
      }
    );
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: '執行失敗' };
  }
}

export async function sendAdminConsultReply(
  bookingId: string,
  content: string
): Promise<{ ok: boolean; message?: ConsultMessage; error?: string }> {
  try {
    const res = await fetch(
      `/api/admin/consult/bookings/${encodeURIComponent(bookingId)}/reply`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      }
    );
    return (await res.json()) as { ok: boolean; message?: ConsultMessage; error?: string };
  } catch {
    return { ok: false, error: '回覆發送失敗' };
  }
}

export async function fetchAdminGcalCalendars(): Promise<{
  ok: boolean;
  items: Array<{ id: string; summary: string; primary: boolean }>;
  error?: string;
}> {
  try {
    const res = await fetch('/api/admin/consult/gcal/calendars', { credentials: 'include' });
    return (await res.json()) as {
      ok: boolean;
      items: Array<{ id: string; summary: string; primary: boolean }>;
      error?: string;
    };
  } catch {
    return { ok: false, items: [], error: '無法讀取行事曆清單' };
  }
}

export async function selectAdminGcalCalendar(payload: {
  calendarId: string;
  calendarSummary: string;
  bufferMinutes: number;
  reminderDayBefore: number;
  reminderHourBefore: number;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/admin/consult/gcal/select', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: '儲存工作室行事曆失敗' };
  }
}

export async function disconnectAdminGcal(): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/admin/consult/gcal/disconnect', {
      method: 'POST',
      credentials: 'include',
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: '斷開連接失敗' };
  }
}

export async function retryAdminGcalSync(
  bookingId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(
      `/api/admin/consult/gcal/retry/${encodeURIComponent(bookingId)}`,
      {
        method: 'POST',
        credentials: 'include',
      }
    );
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: '重試同步失敗' };
  }
}
