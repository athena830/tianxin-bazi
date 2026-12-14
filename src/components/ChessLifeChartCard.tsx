import React, { useState } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import { STAGE_META, type ChessLifeChart, type ChessPiece } from '../lib/chessEngine';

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
  const [expandedFormation, setExpandedFormation] = useState<number | null>(0);

  const stage = chart.stages[activeStage] || chart.stages[0];
  const { analysis } = stage;
  const p = chart.pieces32;

  // Highlighted piece indices in pieces32 for stage k (0..6: 4k..4k+4; stage 7: 28..31)
  const startIdx = activeStage * 4;
  const endIdx = activeStage === 7 ? 31 : startIdx + 4;
  const isHighlighted = (idx: number) => idx >= startIdx && idx <= endIdx;
  const isCenterIdx = (idx: number) => idx === startIdx + 2;

  const cmp =
    analysis.gains > analysis.losses ? '>' : analysis.gains < analysis.losses ? '<' : '=';

  return (
    <div className="rounded-2xl bg-gradient-to-b from-[#191324] to-[#0F0D15] border border-[#D4AF37]/35 p-4 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <span className="text-[11px] font-bold text-[#F3D57C] flex items-center gap-1">
            <Lock className="w-3 h-3" /> 一生一次・32 顆八格象棋命盤
          </span>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            總格至 80 歲全盤｜總收獲{' '}
            <span className="text-[#F3D57C] font-bold">{chart.totalGains}</span> vs 總付出{' '}
            <span className="text-[#FF8CA6] font-bold">{chart.totalLosses}</span>
          </p>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/20 border border-[#C81E3A]/40 text-[#FF9BB0] shrink-0">
          32顆封印
        </span>
      </div>

      {/* 8-Stage Selector Pills */}
      <div className="grid grid-cols-4 gap-1">
        {chart.stages.map((st) => (
          <button
            key={st.stageIndex}
            type="button"
            onClick={() => {
              setActiveStage(st.stageIndex);
              setExpandedFormation(0);
            }}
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
                      activeStage === k ? 'text-[#F3D57C]' : 'text-zinc-500'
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
              我方（中央）：
              <span
                className={`font-bold ${
                  analysis.mySideIsRed ? 'text-[#FF8CA6]' : 'text-zinc-100'
                }`}
              >
                {analysis.mySideIsRed ? '紅方' : '黑方'}「{analysis.pieces[0].character}」
              </span>
            </p>
          </div>

          <div className="rounded-xl bg-[#1E141B] border border-[#C81E3A]/35 p-3">
            <p className="text-[10px] text-zinc-400 mb-1">本格計分（收獲 vs 付出）</p>
            <div className="flex items-center justify-between text-sm font-black">
              <div className="text-[#F3D57C]">
                收獲 <span className="text-lg">{analysis.gains}</span>
              </div>
              <span className="text-zinc-400 font-bold">{cmp}</span>
              <div className="text-[#FF8CA6]">
                付出 <span className="text-lg">{analysis.losses}</span>
              </div>
            </div>
            {(analysis.hasGoodFriendHalf || analysis.protectedColor) && (
              <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-white/10">
                {analysis.hasGoodFriendHalf && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D4AF37]/15 text-[#F3D57C]">
                    好朋友格・減半
                  </span>
                )}
                {analysis.protectedColor && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                    {analysis.protectedColor === 'red' ? '紅方免吃' : '黑方免吃'}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#D4AF37]" /> 本格成立格局（{analysis.formations.length}）
            </p>
            {analysis.formations.length === 0 ? (
              <p className="text-xs text-zinc-400 bg-white/[0.03] rounded-xl p-2.5 border border-white/5">
                本格無特殊格局，代表此階段能量平穩，照自身節奏穩步推進即可。
              </p>
            ) : (
              <div className="space-y-1.5">
                {analysis.formations.map((f, idx) => {
                  const isOpen = expandedFormation === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-xl bg-white/[0.03] border border-white/10 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedFormation(isOpen ? null : idx)}
                        className="w-full px-2.5 py-2 flex items-center justify-between text-left"
                      >
                        <span className="text-xs font-bold text-[#F3D57C]">{f.name}</span>
                        <span className="text-[10px] text-zinc-400">{isOpen ? '收起' : '展開'}</span>
                      </button>
                      {isOpen && (
                        <div className="px-2.5 pb-2.5 text-[11px] text-zinc-300 leading-relaxed border-t border-white/5 pt-2">
                          {f.description}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="text-center text-[10px] text-zinc-500">
        👆 點擊左側 32 顆命盤或上方「總格～71-80歲」按鈕，可切換檢視每一段生命棋局
      </p>
    </div>
  );
};
