import React from 'react';
import type { BaziChart, BirthInput, PillarData, Wuxing } from '../types/bazi';

interface BaziChartCardProps {
  input: BirthInput;
  chart: BaziChart;
  onSelectTerm: (term: string) => void;
}

const WUXING_TILE_STYLES: Record<Wuxing, string> = {
  木: 'from-[#14532D] to-[#0B2E1A] border-[#22C55E]/50 text-[#86EFAC]',
  火: 'from-[#881337] to-[#4C0519] border-[#FB7185]/55 text-[#FDA4AF]',
  土: 'from-[#78350F] to-[#451A03] border-[#F59E0B]/50 text-[#FDE68A]',
  金: 'from-[#3F3F46] to-[#18181B] border-[#D4D4D8]/50 text-[#F4F4F5]',
  水: 'from-[#1E3A8A] to-[#0F172A] border-[#60A5FA]/50 text-[#93C5FD]',
};

const WUXING_BAR_COLORS: Record<Wuxing, string> = {
  木: 'bg-emerald-500',
  火: 'bg-rose-500',
  土: 'bg-amber-500',
  金: 'bg-zinc-300',
  水: 'bg-sky-500',
};

const WUXING_EMOJI: Record<Wuxing, string> = {
  木: '🌿',
  火: '🔥',
  土: '⛰️',
  金: '⚔️',
  水: '💧',
};

export const BaziChartCard: React.FC<BaziChartCardProps> = ({ input, chart, onSelectTerm }) => {
  const pillars: PillarData[] = [
    chart.pillars.hour,
    chart.pillars.day,
    chart.pillars.month,
    chart.pillars.year,
  ];

  return (
    <div className="rounded-2xl bg-gradient-to-b from-[#17131A] to-[#100E13] border border-[#D4AF37]/30 p-4 shadow-xl space-y-4">
      {/* Header info */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectTerm(chart.dayMaster)}
            className={`w-12 h-12 rounded-xl bg-gradient-to-br border flex flex-col items-center justify-center shadow-inner ${
              WUXING_TILE_STYLES[chart.dayMasterWuxing]
            }`}
          >
            <span className="font-serif-tc text-xl font-black leading-none">{chart.dayMaster}</span>
            <span className="text-[10px] opacity-85 mt-0.5">{chart.dayMasterWuxing}日主</span>
          </button>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-serif-tc font-bold text-base text-white">{input.name}</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                {input.gender === 'female' ? '坤造・女' : '乾造・男'}
              </span>
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#C81E3A]/25 text-[#FF8CA6]">
                屬{chart.zodiac}
              </span>
            </div>
            <p className="text-[11px] text-zinc-300 mt-0.5">{chart.solarDateStr}</p>
            <p className="text-[11px] text-zinc-300">
              {chart.lunarDateStr}
              {chart.trueSolarOffsetMin !== 0 &&
                ` · ${input.birthCity}真太陽時 ${chart.trueSolarOffsetMin > 0 ? '+' : ''}${chart.trueSolarOffsetMin}分`}
            </p>
          </div>
        </div>
      </div>

      {/* Beginner Reading Guide */}
      <div className="rounded-xl bg-[#1F1726]/90 border border-[#D4AF37]/30 px-3.5 py-2.5 text-[11px] text-zinc-200 leading-relaxed space-y-1">
        <p className="font-bold text-[#F3D57C]">📖 新手 30 秒看懂四柱盤</p>
        <p>
          • <span className="text-white font-semibold">閱讀順序由右至左</span>：從最右邊「年柱」往左看到「時柱」（年→月→日→時）。
        </p>
        <p>
          • <span className="text-white font-semibold">日主</span>是日柱天干，代表「你自己」；<span className="text-white font-semibold">喜用神</span>是能幫你加分平衡的五行，<span className="text-white font-semibold">忌神</span>則是容易消耗你的五行。
        </p>
      </div>

      {/* Four Pillars 4-Column Grid */}
      <div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {pillars.map((p) => (
            <div key={p.label} className="space-y-1.5">
              <p className="text-[11px] text-zinc-400 font-medium">{p.label}</p>

              {/* Gan Shishen */}
              <button
                type="button"
                onClick={() => p.ganShishen !== '未知' && onSelectTerm(p.ganShishen)}
                className={`w-full text-[11px] py-0.5 rounded ${
                  p.ganShishen === '日主'
                    ? 'bg-[#C81E3A]/30 text-[#FF9BB0] font-bold'
                    : 'text-zinc-300 hover:text-[#E8C96D]'
                }`}
              >
                {p.ganShishen}
              </button>

              {/* Heavenly Stem Tile */}
              <button
                type="button"
                disabled={p.gan === '?'}
                onClick={() => p.gan !== '?' && onSelectTerm(p.gan)}
                className={`w-full aspect-square rounded-xl bg-gradient-to-br border flex flex-col items-center justify-center transition hover:scale-[1.03] active:scale-95 ${
                  p.ganWuxing
                    ? WUXING_TILE_STYLES[p.ganWuxing]
                    : 'from-zinc-900 to-zinc-950 border-white/10 text-zinc-600'
                }`}
              >
                <span className="font-serif-tc text-2xl font-black leading-none">{p.gan}</span>
                <span className="text-[10px] opacity-80 mt-1">{p.ganWuxing || '未知'}</span>
              </button>

              {/* Earthly Branch Tile */}
              <button
                type="button"
                disabled={p.zhi === '?'}
                onClick={() => p.zhi !== '?' && onSelectTerm(p.zhi)}
                className={`w-full aspect-square rounded-xl bg-gradient-to-br border flex flex-col items-center justify-center transition hover:scale-[1.03] active:scale-95 ${
                  p.zhiWuxing
                    ? WUXING_TILE_STYLES[p.zhiWuxing]
                    : 'from-zinc-900 to-zinc-950 border-white/10 text-zinc-600'
                }`}
              >
                <span className="font-serif-tc text-2xl font-black leading-none">{p.zhi}</span>
                <span className="text-[10px] opacity-80 mt-1">{p.zhiWuxing || '未知'}</span>
              </button>

              {/* Zhi Shishen */}
              <button
                type="button"
                onClick={() => p.zhiShishen && p.zhiShishen !== '未知' && onSelectTerm(p.zhiShishen)}
                className="w-full text-[11px] text-zinc-300 hover:text-[#E8C96D]"
              >
                {p.zhiShishen || '—'}
              </button>

              {/* 十二運星 */}
              <button
                type="button"
                onClick={() => p.diShi && p.diShi !== '—' && onSelectTerm(p.diShi)}
                className="w-full text-[10px] py-1 rounded bg-white/[0.04] text-[#E8C96D] hover:bg-white/10"
              >
                {p.diShi}
              </button>

              {/* 神煞 */}
              <div className="min-h-[34px] flex flex-col items-center gap-1 pt-0.5">
                {p.shenSha.length > 0 ? (
                  p.shenSha.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onSelectTerm(s)}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-[#C81E3A]/15 border border-[#C81E3A]/30 text-[#FF9BB0] hover:bg-[#C81E3A]/30"
                    >
                      {s}
                    </button>
                  ))
                ) : (
                  <span className="text-[10px] text-zinc-600">—</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="text-center text-[11px] text-zinc-300 mt-3">
          👆 點選命盤上任意文字，即可開啟「天心命理辭典」白話解說
        </p>
      </div>

      {/* Five Elements Bar & Strength/Use-God Pills */}
      <div className="pt-3 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
          <span className="text-zinc-300">五行能量分布</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onSelectTerm(chart.strength === '中和' ? '日主' : chart.strength)}
              className="px-2 py-0.5 rounded-full bg-white/10 text-white font-medium text-[11px]"
            >
              {chart.strength}
            </button>
            <button
              type="button"
              onClick={() => onSelectTerm('用神')}
              className="px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F3D57C] border border-[#D4AF37]/35 font-medium text-[11px]"
            >
              喜用神：{chart.favorableElements.join('、')}
            </button>
            <button
              type="button"
              onClick={() => onSelectTerm('忌神')}
              className="px-2 py-0.5 rounded-full bg-[#C81E3A]/20 text-[#FF9BB0] border border-[#C81E3A]/35 font-medium text-[11px]"
            >
              忌神：{chart.unfavorableElements[0]}
            </button>
          </div>
        </div>

        <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-zinc-900">
          {(['木', '火', '土', '金', '水'] as Wuxing[]).map((wx) => (
            <div
              key={wx}
              style={{ width: `${Math.max(chart.wuxingScores[wx], 2)}%` }}
              className={`${WUXING_BAR_COLORS[wx]} transition-all`}
              title={`${wx} ${chart.wuxingScores[wx]}%`}
            />
          ))}
        </div>

        <div className="grid grid-cols-5 gap-1 text-center">
          {(['木', '火', '土', '金', '水'] as Wuxing[]).map((wx) => (
            <div key={wx} className="text-[11px] text-zinc-300">
              <span>{WUXING_EMOJI[wx]}</span> {wx}{' '}
              <span className="text-zinc-400">{chart.wuxingScores[wx]}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
