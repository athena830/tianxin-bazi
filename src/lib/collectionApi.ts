import type { CalendarSubscriptionStatus } from '../types/calendar';

export interface ChartAnnualYearStatus {
  year: number;
  unlocked: boolean;
  isExpired: boolean;
  unlockedAt: string | null;
}

export interface ChartCollectionEntitlement {
  chartId: string;
  lifeReport: {
    unlocked: boolean;
    createdAt: string | null;
  };
  calendar: {
    status: CalendarSubscriptionStatus;
    unlockStart: string | null;
    unlockEnd: string | null;
    lastUnlockEnd: string | null;
    hasExpiredSub: boolean;
    daysRemaining: number | null;
    isExpiringSoon: boolean;
    canDownloadIcs: boolean;
  };
  love: {
    unlocked: boolean;
    includedByLifeReport: boolean;
    unlockedAt: string | null;
  };
  annual: {
    currentYear: number;
    unlockedCurrentYear: boolean;
    years: ChartAnnualYearStatus[];
  };
}

export interface CollectionStatusResponse {
  ok: boolean;
  todayYmd: string;
  currentAnnualYear: number;
  byChartId: Record<string, ChartCollectionEntitlement>;
}

export async function fetchCollectionStatus(): Promise<CollectionStatusResponse | null> {
  try {
    const res = await fetch('/api/collection/status', {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as CollectionStatusResponse;
    if (!data?.ok) return null;
    return data;
  } catch {
    return null;
  }
}
