import type { ChessLifeChart } from '../lib/chessEngine';

export type CalendarType = 'solar' | 'lunar';
export type Gender = 'female' | 'male';
export type Wuxing = '木' | '火' | '土' | '金' | '水';
export type FocusArea = 'love' | 'wealth' | 'career' | 'luck';

export interface BirthInput {
  id: string;
  createdAt: string;
  targetRelation: string; // 本人或已獲本人同意之親友
  name: string;
  gender: Gender;
  calendarType: CalendarType;
  year: number;
  month: number;
  day: number;
  hour: number | null; // null = 不知道時間
  minute: number;
  birthCity: string;
  focusArea: FocusArea;
  worryNote: string;
  email: string;
  revealSensitiveWarnings?: boolean; // 離婚與人生大劫：不想知道就不講，想知道告知化解方式
}

export interface PillarData {
  label: '時柱' | '日柱' | '月柱' | '年柱';
  gan: string;
  zhi: string;
  ganWuxing: Wuxing | null;
  zhiWuxing: Wuxing | null;
  ganShishen: string;
  zhiShishen: string;
  hiddenGans: string[];
  naYin: string;
  diShi: string; // 十二運星
  shenSha: string[];
}

export interface DaYunItem {
  index: number;
  startAge: number;
  endAge: number;
  startYear: number;
  endYear: number;
  ganZhi: string;
  gan: string;
  zhi: string;
  ganWuxing: Wuxing;
  zhiWuxing: Wuxing;
  shishen: string;
}

export interface BaziChart {
  solarDateStr: string;
  lunarDateStr: string;
  trueSolarOffsetMin: number;
  zodiac: string;
  pillars: {
    hour: PillarData;
    day: PillarData;
    month: PillarData;
    year: PillarData;
  };
  dayMaster: string;
  dayMasterWuxing: Wuxing;
  dayMasterYinYang: '陽' | '陰';
  wuxingScores: Record<Wuxing, number>;
  strength: '身強' | '身弱' | '中和';
  strengthScore: number;
  favorableElements: Wuxing[]; // 喜用神
  unfavorableElements: Wuxing[]; // 忌神
  dominantTenGod: string;
  shenShaAll: string[];
  daYun: DaYunItem[];
  currentAge: number;
  currentDaYun: DaYunItem | null;
}

export type ReportBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'callout'; label: string; text: string; tone?: 'crimson' | 'gold' | 'iceberg' }
  | { type: 'table'; caption?: string; headers: string[]; rows: string[][] }
  | { type: 'bazi_chart' }
  | { type: 'chess_life_chart'; initialStage?: number };

export interface ReportSection {
  id: string;
  chapterNum: number;
  sectionNum: number;
  title: string;
  speechBubble: string;
  subBubble?: string;
  image: string;
  blocks: ReportBlock[];
}

export interface ReportChapter {
  chapterNum: number;
  badge: string;
  title: string;
  hook: string;
  previewBullets: { tag: string; text: string }[];
  sections: ReportSection[];
  summaryCard: {
    headline: string;
    takeaway: string;
  };
}

export interface GeneratedReport {
  id: string;
  input: BirthInput;
  chart: BaziChart;
  chessLifeChart: ChessLifeChart;
  chapters: ReportChapter[];
  createdAt: string;
}

export interface GlossaryEntry {
  term: string;
  category: '天干' | '地支' | '十神' | '十二運星' | '神煞' | '核心概念';
  shortTag: string;
  metaphor: string;
  explanation: string;
  xianguTip: string;
}
