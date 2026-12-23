import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Lock, Sparkles } from 'lucide-react';
import { STAGE_META, type ChessLifeChart, type ChessPiece } from '../lib/chessEngine';
import {
  describeBalanceOutcome,
  getFormationThreeLayers,
  getPieceGuide,
  normalizeFormationName,
} from '../lib/xiangqiGuide';

interface ChessLifeChartCardProps {
  chart: ChessLifeChart;
  initialStage?: number;
}

const PieceDisc: React.FC<{
  piece: ChessPiece;
  highlighted: boolean;
  isCenter?: boolean;
}> = ({ piece, highlighted, isCenter }) => (
  <div
    className={`w-7 h-7 rounded-full flex items-center justify-center font-serif-tc text-xs font-black select-none transition-all duration-200 border ${
      highlighted
        ? isCenter
          ? 'bg-[#FFF8EB] border-[#D4AF37] ring-1 ring-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.8)] scale-110'
          : 'bg-[#FFF6E6] border-[#C81E3A] shadow-[0_0_10px_rgba(200,30,58,0.45)]'
        : 'bg-[#25212B] border-white/15 opacity-40'
    } ${
      highlighted
        ? piece.isRed
          ? 'text-[#C81E3A]'
          : 'text-[#141418]'
        : piece.isRed
        ? 'text-[#F08A9B]'
        : 'text-zinc-300'
    }`}
  >
    {piece.character}
  </div>
);

export const ChessLifeChartCard: React.FC<ChessLifeChartCardProps> = ({
  chart,
  initialStage = 0,
}) => {
  const [activeStage, setActiveStage] = useState(initialStage);
  const [selectedFormation, setSelectedFormation] = useState<string | null>(null);

  useEffect(() => {
    setActiveStage(initialStage);
  }, [initialStage]);

  useEffect(() => {
    setSelectedFormation(null);
  }, [activeStage]);

  const stage = chart.stages[activeStage] || chart.stages[0];
  const { analysis } = stage;
  const p = chart.pieces32;
  const uniqueFormationNames = Array.from(
    new Set(analysis.formations.map((f) => normalizeFormationName(f.name)))
  );
  const stageDomain: 'overall' | 'career' | 'love' =
    activeStage === 2 ? 'love' : activeStage === 3 ? 'career' : 'overall';
  const selectedThreeLayers = selectedFormation
    ? getFormationThreeLayers(selectedFormation, stageDomain)
    : null;

  // Highlighted piece indices in pieces32 for stage k (0..6: 4k..4k+4; stage 7: 28..31)
  const startIdx = activeStage * 4;
  const endIdx = activeStage === 7 ? 31 : startIdx + 4;
  const isHighlighted = (idx: number) => idx >= startIdx && idx <= endIdx;
  const isCenterIdx = (idx: number) => idx === startIdx + 2;

  const stageBalance = describeBalanceOutcome(analysis.gains, analysis.losses, 'overall');
  const totalBalance = describeBalanceOutcome(chart.totalGains, chart.totalLosses, 'overall');
  const centerGuide = getPieceGuide(analysis.pieces[0]);

  return (
    <div className="rounded-2xl bg-gradient-to-b from-[#191324] to-[#0F0D15] border border-[#D4AF37]/35 p-4 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <span className="text-[11px] font-bold text-[#F3D57C] flex items-center gap-1">
            <Lock className="w-3 h-3" /> 一生一次・32 顆象棋終身命盤
          </span>
          <p className="text-[11px] text-zinc-300 mt-0.5">
            總格至 80 歲全盤｜<span className="text-[#F3D57C] font-bold">{totalBalance.shortTag}</span>
          </p>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/20 border border-[#C81E3A]/40 text-[#FF9BB0] shrink-0">
          32顆封印
        </span>
      </div>

      {/* Beginner Note for 總格 & 收穫/付出 (Result-oriented, NO internal scoring rules!) */}
      <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2 text-[11px] text-zinc-300 leading-relaxed">
        <span className="text-[#F3D57C] font-bold">白話說明：</span>
        最上方第一組「總格」看一生底色，往下每十年一格。點擊各階段可切換檢視該階段主棋、命中格局與收穫付出態勢（有格局不等於好卦，重點在看懂該付出什麼、能收穫什麼）。
      </div>

      {/* 8-Stage Selector Pills */}
      <div className="grid grid-cols-4 gap-1">
        {chart.stages.map((st) => (
          <button
            key={st.stageIndex}
            type="button"
            onClick={() => setActiveStage(st.stageIndex)}
            className={`py-1.5 px-1 rounded-lg text-[10px] font-bold transition border ${
              activeStage === st.stageIndex
                ? 'bg-[#C81E3A] border-[#FF7A94] text-white'
                : 'bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white'
            }`}
          >
            {st.shortLabel}
          </button>
        ))}
      </div>

      {/* Split View: Left = Pixel-Aligned 32-Piece 8-Stage Mat, Right = Active Stage Analysis */}
      <div className="grid grid-cols-[156px_1fr] gap-2.5 items-start">
        <div className="rounded-xl bg-[#1A132B]/90 border border-[#D4AF37]/25 py-3 px-2 space-y-1">
          {STAGE_META.map((meta, k) => {
            const topIdx = k * 4;
            const leftIdx = k * 4 + 1;
            const centerIdx = k * 4 + 2;
            const rightIdx = k * 4 + 3;
            return (
              <div key={k} className="space-y-1">
                {/* Single spine piece — strictly in Column 2 */}
                <div className="grid grid-cols-[28px_28px_28px_1fr] gap-x-1 items-center">
                  <div />
                  <button
                    type="button"
                    onClick={() => setActiveStage(k)}
                    className="flex justify-center focus:outline-none"
                    title={meta.title}
                  >
                    <PieceDisc piece={p[topIdx]} highlighted={isHighlighted(topIdx)} />
                  </button>
                  <div />
                  <div />
                </div>

                {/* 3-piece row — strictly Columns 1, 2, 3 + Column 4 label */}
                <div
                  onClick={() => setActiveStage(k)}
                  className="grid grid-cols-[28px_28px_28px_1fr] gap-x-1 items-center cursor-pointer"
                  title={`點擊檢視 ${meta.title}`}
                >
                  <div className="flex justify-center">
                    <PieceDisc piece={p[leftIdx]} highlighted={isHighlighted(leftIdx)} />
                  </div>
                  <div className="flex justify-center">
                    <PieceDisc
                      piece={p[centerIdx]}
                      highlighted={isHighlighted(centerIdx)}
                      isCenter={isCenterIdx(centerIdx)}
                    />
                  </div>
                  <div className="flex justify-center">
                    <PieceDisc piece={p[rightIdx]} highlighted={isHighlighted(rightIdx)} />
                  </div>
                  <span
                    className={`pl-1 text-[9px] font-bold whitespace-nowrap truncate ${
                      activeStage === k ? 'text-[#F3D57C]' : 'text-zinc-300'
                    }`}
                  >
                    {meta.shortLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Active Stage Details */}
        <div className="space-y-2.5 min-w-0">
          <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-1">
            <span className="text-xs font-bold text-[#F3D57C]">{stage.title}</span>
            <p className="text-[11px] text-zinc-400">
              {stage.ageRange} · {stage.domain}
            </p>
            <p className="text-[11px] text-zinc-300 pt-1">
              本格主棋：
              <span
                className={`font-bold ${
                  analysis.mySideIsRed ? 'text-[#FF8CA6]' : 'text-zinc-100'
                }`}
              >
                {centerGuide.colorTag}
              </span>
            </p>
          </div>

          <div className="rounded-xl bg-[#1E141B] border border-[#C81E3A]/35 p-3 space-y-1.5">
            <p className="text-[10px] text-zinc-300">本格收穫與付出態勢</p>
            <p className="text-xs font-black text-[#F3D57C]">
              {stageBalance.shortTag}
            </p>
            <p className="text-[10px] text-zinc-300 leading-relaxed">
              {analysis.gains > analysis.losses
                ? '代表這段時期回報大於消耗，順勢出手容易看到成果。'
                : analysis.gains < analysis.losses
                ? '代表這段時期容易投入多於回報，須先設好界線再承擔。'
                : '代表投入與回報持平，一分耕耘換一分實得。'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#D4AF37]" /> 本格格局標籤（{uniqueFormationNames.length}）
            </p>
            {uniqueFormationNames.length === 0 ? (
              <span className="inline-block text-[11px] px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-zinc-400">
                穩健蓄力局
              </span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {uniqueFormationNames.map((fname) => {
                  const isOpen = selectedFormation === fname;
                  return (
                    <button
                      key={fname}
                      type="button"
                      onClick={() => setSelectedFormation(isOpen ? null : fname)}
                      aria-expanded={isOpen}
                      className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border font-bold transition ${
                        isOpen
                          ? 'bg-[#C81E3A]/45 border-[#F3D57C] text-white shadow-[0_0_10px_rgba(243,213,124,0.35)]'
                          : 'bg-[#C81E3A]/20 border-[#C81E3A]/45 text-[#FFD0DB] hover:border-[#F3D57C]/70 hover:bg-[#C81E3A]/30'
                      }`}
                    >
                      <span>✦ {fname}</span>
                      {isOpen ? (
                        <ChevronUp className="w-3 h-3 shrink-0 text-[#F3D57C]" />
                      ) : (
                        <ChevronDown className="w-3 h-3 shrink-0 opacity-80" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="text-[10px] text-zinc-300 leading-relaxed">
              {uniqueFormationNames.length > 0
                ? '點擊任一格局標籤，立即展開「長什麼樣／為什麼／做什麼」三層解說'
                : '完整情境劇情、注意事項與天心破解之法詳見下方命盤內文'}
            </p>
          </div>
        </div>
      </div>

      {/* Expandable 3-Layer Formation Detail Card (Right on the 8-grid view!) */}
      {selectedThreeLayers && (
        <div className="rounded-xl bg-gradient-to-b from-[#231420] to-[#14101B] border border-[#F3D57C]/45 p-3.5 space-y-2.5 shadow-lg">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <span className="text-xs font-black text-[#F3D57C]">
              ✦ {selectedThreeLayers.title}・三層解說
            </span>
            <button
              type="button"
              onClick={() => setSelectedFormation(null)}
              className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-300 hover:text-white transition"
            >
              收合 ✕
            </button>
          </div>

          <div className="space-y-2 text-[11px] leading-relaxed text-zinc-200">
            <div>
              <p className="font-bold text-[#FF9BB0] mb-0.5">① 在你身上長什麼樣</p>
              <p>{selectedThreeLayers.whatItLooksLike}</p>
            </div>
            <div className="rounded-lg bg-sky-950/35 border border-sky-400/25 p-2.5">
              <p className="font-bold text-sky-200 mb-0.5">🧊 ② 冰山下為什麼會這樣</p>
              <p className="text-sky-100/90">{selectedThreeLayers.icebergWhy}</p>
            </div>
            <div>
              <p className="font-bold text-[#F3D57C] mb-1">🗡️ ③ 你可以做什麼</p>
              <ul className="space-y-1">
                {selectedThreeLayers.actions.map((act, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-[#F3D57C] font-bold shrink-0">{idx + 1}.</span>
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Per-Piece Red/Black Quick Guide for Active Stage (Dynamic count + deduplicated identical pieces) */}
      <div className="rounded-xl bg-black/35 border border-[#D4AF37]/25 p-3 space-y-1.5">
        <p className="text-[11px] font-bold text-[#F3D57C]">
          ♟️ 「{stage.shortLabel}」{analysis.pieces.length} 棋逐隻解讀
        </p>
        <div className="space-y-1">
          {(() => {
            const grouped: Array<{ piece: ChessPiece; count: number }> = [];
            for (const pc of analysis.pieces) {
              const found = grouped.find((item) => item.piece.character === pc.character);
              if (found) found.count += 1;
              else grouped.push({ piece: pc, count: 1 });
            }
            return grouped.map(({ piece: pc, count }) => {
              const g = getPieceGuide(pc);
              const desc =
                stage.stageIndex === 2
                  ? g.love
                  : stage.stageIndex === 3
                  ? `${g.career}｜財運流通：${g.wealth}`
                  : g.overall;
              const label = count > 1 ? `${g.colorTag} ×${count}` : g.colorTag;
              return (
                <p key={pc.character} className="text-[11px] text-zinc-200 leading-relaxed">
                  <span className={`font-bold ${pc.isRed ? 'text-[#FF9BB0]' : 'text-[#F3D57C]'}`}>
                    【{label}】
                  </span>
                  {desc}
                </p>
              );
            });
          })()}
        </div>
      </div>

      <p className="text-center text-[10px] text-zinc-300">
        👆 點擊左側 32 顆命盤或上方「總格～71-80歲」按鈕，可切換檢視每一段生命棋局
      </p>
    </div>
  );
};
