import type { BirthInput, GeneratedReport } from '../types/bazi';
import { calculateBaziChart } from './baziEngine';
import {
  ALL_PIECES,
  buildChessLifeChart,
  type ChessLifeChart,
  type ChessPiece,
  type CrossAnalysis,
} from './chessEngine';
import { generateTianxinReport } from './reportGenerator';

const STORAGE_KEY = 'tianxin_bazi_reports_v5';
const SEALED_CHESS_LIST_KEY = 'tianxin_sealed_chess_list_v1';
const QUICK_CHESS_KEY = 'tianxin_quick_chess_history_v1';

export interface SavedQuickChess {
  id: string;
  createdAt: string;
  topic: string;
  pieces: ChessPiece[];
  analysis: CrossAnalysis;
}

/**
 * Exact 32 pieces from the user's purple-mat reference photo:
 * Row 1: 帥
 * Row 2 (總格): 包 傌 俥
 * Row 3: 仕
 * Row 4 (學習格 11-20): 卒 士 車
 * Row 5: 仕
 * Row 6 (情感格 21-30): 兵 象 炮
 * Row 7: 馬
 * Row 8 (事業格 31-40): 兵 相 卒
 * Row 9: 包
 * Row 10 (41-50): 俥 兵 卒
 * Row 11: 卒
 * Row 12 (51-60): 炮 馬 車
 * Row 13: 卒
 * Row 14 (61-70): 兵 傌 兵
 * Row 15: 將
 * Row 16 (71-80): 象 相 士
 */
export function createReferencePhoto32Pieces(): ChessPiece[] {
  const chars = [
    '帥',
    '包', '傌', '俥',
    '仕',
    '卒', '士', '車',
    '仕',
    '兵', '象', '炮',
    '馬',
    '兵', '相', '卒',
    '包',
    '俥', '兵', '卒',
    '卒',
    '炮', '馬', '車',
    '卒',
    '兵', '傌', '兵',
    '將',
    '象', '相', '士',
  ];
  const used = new Set<number>();
  return chars.map((ch) => {
    const found = ALL_PIECES.find((p) => p.character === ch && !used.has(p.index));
    if (!found) throw new Error(`Missing piece ${ch}`);
    used.add(found.index);
    return found;
  });
}

function createSampleReport(): GeneratedReport {
  const sampleInput: BirthInput = {
    id: 'order_tianxin_demo_001',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    targetRelation: '我自己（限本人排盤）',
    name: '林沐晴（32顆雙修範例）',
    gender: 'female',
    calendarType: 'solar',
    year: 1995,
    month: 7,
    day: 18,
    hour: 12,
    minute: 30,
    birthCity: '台北市',
    focusArea: 'wealth',
    worryNote: '今年想換跑道又怕踩雷，想知道財運、正緣與到 80 歲的完整生命劇情。',
    email: 'demo@tianxin.tw',
    revealSensitiveWarnings: true,
  };
  const chart = calculateBaziChart(sampleInput);
  const chessLifeChart = buildChessLifeChart(
    createReferencePhoto32Pieces(),
    sampleInput.name,
    'manual',
    'chess_demo_32_001',
    sampleInput.createdAt
  );
  return generateTianxinReport(sampleInput, chart, chessLifeChart);
}

export function loadReports(): GeneratedReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = [createSampleReport()];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as GeneratedReport[];
    if (
      !Array.isArray(parsed) ||
      parsed.length === 0 ||
      !parsed[0].chessLifeChart ||
      !Array.isArray(parsed[0].chessLifeChart.pieces32) ||
      parsed[0].chessLifeChart.pieces32.length !== 32
    ) {
      const seeded = [createSampleReport()];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed;
  } catch {
    return [createSampleReport()];
  }
}

export function saveReport(report: GeneratedReport): GeneratedReport[] {
  const existing = loadReports().filter((r) => r.id !== report.id);
  const updated = [report, ...existing];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function deleteReport(id: string): GeneratedReport[] {
  const updated = loadReports().filter((r) => r.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadAllSealedChessCharts(): ChessLifeChart[] {
  try {
    const raw = localStorage.getItem(SEALED_CHESS_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChessLifeChart[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((c) => c && Array.isArray(c.pieces32) && c.pieces32.length === 32);
  } catch {
    return [];
  }
}

export function saveSealedChessChart(chart: ChessLifeChart): ChessLifeChart[] {
  const existing = loadAllSealedChessCharts().filter((c) => c.id !== chart.id);
  const updated = [chart, ...existing];
  try {
    localStorage.setItem(SEALED_CHESS_LIST_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadQuickChessList(): SavedQuickChess[] {
  try {
    const raw = localStorage.getItem(QUICK_CHESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedQuickChess[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuickChess(item: SavedQuickChess): SavedQuickChess[] {
  const existing = loadQuickChessList().filter((q) => q.id !== item.id);
  const updated = [item, ...existing];
  try {
    localStorage.setItem(QUICK_CHESS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function deleteQuickChess(id: string): SavedQuickChess[] {
  const updated = loadQuickChessList().filter((q) => q.id !== id);
  try {
    localStorage.setItem(QUICK_CHESS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

// ==================== CLOUDFLARE D1 SYNC HELPERS ====================
// Falls back gracefully to localStorage when running pure Vite dev without Worker API.

export async function syncReportsFromCloud(): Promise<GeneratedReport[] | null> {
  try {
    const res = await fetch('/api/reports');
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: GeneratedReport[] };
    if (!Array.isArray(data.items) || data.items.length === 0) return null;
    const valid = data.items.filter(
      (r) => r?.chessLifeChart?.pieces32 && r.chessLifeChart.pieces32.length === 32
    );
    if (valid.length === 0) return null;
    const local = loadReports();
    const mergedMap = new Map<string, GeneratedReport>();
    for (const r of [...valid, ...local]) mergedMap.set(r.id, r);
    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return null;
  }
}

export async function pushReportToCloud(report: GeneratedReport): Promise<void> {
  try {
    await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
  } catch {
    // ignore offline / local dev
  }
}

export async function deleteReportFromCloud(id: string): Promise<void> {
  try {
    await fetch(`/api/reports/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore
  }
}

export async function syncSealedChartsFromCloud(): Promise<ChessLifeChart[] | null> {
  try {
    const res = await fetch('/api/sealed-charts');
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: ChessLifeChart[] };
    if (!Array.isArray(data.items) || data.items.length === 0) return null;
    const local = loadAllSealedChessCharts();
    const map = new Map<string, ChessLifeChart>();
    for (const c of [...data.items, ...local]) {
      if (c?.pieces32?.length === 32) map.set(c.id, c);
    }
    const merged = Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    localStorage.setItem(SEALED_CHESS_LIST_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return null;
  }
}

export async function pushSealedChartToCloud(chart: ChessLifeChart): Promise<void> {
  try {
    await fetch('/api/sealed-charts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(chart),
    });
  } catch {
    // ignore
  }
}

export async function syncQuickChessFromCloud(): Promise<SavedQuickChess[] | null> {
  try {
    const res = await fetch('/api/quick-chess');
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: SavedQuickChess[] };
    if (!Array.isArray(data.items) || data.items.length === 0) return null;
    const local = loadQuickChessList();
    const map = new Map<string, SavedQuickChess>();
    for (const q of [...data.items, ...local]) map.set(q.id, q);
    const merged = Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    localStorage.setItem(QUICK_CHESS_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return null;
  }
}

export async function pushQuickChessToCloud(item: SavedQuickChess): Promise<void> {
  try {
    await fetch('/api/quick-chess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
  } catch {
    // ignore
  }
}

export async function deleteQuickChessFromCloud(id: string): Promise<void> {
  try {
    await fetch(`/api/quick-chess/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore
  }
}
