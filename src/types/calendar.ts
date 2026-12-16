import type { Wuxing } from './bazi';

export type LuckyDayType = 'wealth' | 'noble' | 'peach' | 'career' | 'avoid';

export type CalendarSubscriptionStatus = 'active' | 'grace' | 'free';

export interface LuckyDay {
  dateStr: string; // YYYY-MM-DD
  year: number;
  month: number;
  day: number;
  weekday: string; // 一..日
  ganZhi: string;
  gan: string;
  zhi: string;
  types: LuckyDayType[];
  labels: string[]; // e.g. ['強進財', '貴人']
  isStrongWealth?: boolean;
  isAvoid?: boolean;
  score: number;
  title: string; // Short event title e.g. '強進財＋貴人｜適合談錢收款'
  goodFor: string; // Actionable advice
  reason: string; // Explicit "為什麼" explanation
}

export interface CalendarMonth {
  index: number; // 1..N sequential within the queried range
  year: number; // Calendar year of startDate
  solarTermName: string; // 小寒, 立春, 驚蟄, ...
  startDate: string; // YYYY-MM-DD (clipped to requested rangeStart)
  endDate: string; // YYYY-MM-DD (clipped to requested rangeEnd)
  fullStartDate: string; // YYYY-MM-DD (true solar-term month start)
  fullEndDate: string; // YYYY-MM-DD (true solar-term month end)
  isPartial: boolean;
  ganZhi: string;
  gan: string;
  zhi: string;
  tenGod: string;
  wuxing: Wuxing;
  isFavorable: boolean;
  isUnfavorable: boolean;
  keyword: string; // e.g. 貴人月 / 進財月 / 守成月 / 桃花月
  goodFor: string[]; // 2-3 items
  avoid: string[]; // 1-2 items
  luckyDays: LuckyDay[];
  avoidDays: LuckyDay[];
}

export interface CalendarResult {
  rangeStart: string; // YYYY-MM-DD
  rangeEnd: string; // YYYY-MM-DD
  ownerName: string;
  dayMaster: string;
  dayMasterWuxing: Wuxing;
  strength: '身強' | '身弱' | '中和';
  favorableElements: Wuxing[];
  unfavorableElements: Wuxing[];
  months: CalendarMonth[];
  allLuckyDays: LuckyDay[];
  allAvoidDays: LuckyDay[];
}
