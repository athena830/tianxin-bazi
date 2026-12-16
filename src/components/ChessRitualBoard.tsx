import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, RotateCcw, Shuffle, Sparkles } from 'lucide-react';
import { ALL_PIECES, STAGE_META, type ChessPiece } from '../lib/chessEngine';
import { createReferencePhoto32Pieces } from '../lib/storage';

interface ChessRitualBoardProps {
  mode: 'auto' | 'manual';
  onPiecesReady: (pieces32: ChessPiece[]) => void;
}

const PIECE_GROUPS = [
  { char: '帥', isRed: true },
  { char: '仕', isRed: true },
  { char: '相', isRed: true },
  { char: '俥', isRed: true },
  { char: '傌', isRed: true },
  { char: '炮', isRed: true },
  { char: '兵', isRed: true },
  { char: '將', isRed: false },
  { char: '士', isRed: false },
  { char: '象', isRed: false },
  { char: '車', isRed: false },
  { char: '馬', isRed: false },
  { char: '包', isRed: false },
  { char: '卒', isRed: false },
];

/**
 * Traditional 32-piece placement order onto visual board slots (0..31, 8 stages top-to-bottom):
 * Stage 0 (總格):         中(2) → 左(1) → 右(3) → 上(0) → 下(4)     [5 pcs]
 * Stage 1 (學習格 11-20): 中(6) → 左(5) → 右(7) → 下(8)             [4 pcs]
 * Stage 2 (情感格 21-30): 中(10) → 左(9) → 右(11) → 下(12)          [4 pcs]
 * Stage 3 (事業格 31-40): 中(14) → 左(13) → 右(15) → 下(16)         [4 pcs]
 * Stage 4 (41-50歲):      中(18) → 左(17) → 右(19) → 下(20)         [4 pcs]
 * Stage 5 (51-60歲):      中(22) → 左(21) → 右(23) → 下(24)         [4 pcs]
 * Stage 6 (61-70歲):      中(26) → 左(25) → 右(27) → 下(28)         [4 pcs]
 * Stage 7 (71-80歲):      中(30) → 左(29) → 右(31)                  [3 pcs]
 * Total = 5 + 4*6 + 3 = 32 pieces!
 */
const PLACEMENT_ORDER: number[] = [
  2, 1, 3, 0, 4,
  6, 5, 7, 8,
  10, 9, 11, 12,
  14, 13, 15, 16,
  18, 17, 19, 20,
  22, 21, 23, 24,
  26, 25, 27, 28,
  30, 29, 31,
];

const PLACEMENT_STEP_LABELS: string[] = [
  '總格「中」', '總格「左」', '總格「右」', '總格「上」', '總格「下」',
  '學習格「中」', '學習格「左」', '學習格「右」', '學習格「下」',
  '情感格「中」', '情感格「左」', '情感格「右」', '情感格「下」',
  '事業格「中」', '事業格「左」', '事業格「右」', '事業格「下」',
  '41–50歲「中」', '41–50歲「左」', '41–50歲「右」', '41–50歲「下」',
  '51–60歲「中」', '51–60歲「左」', '51–60歲「右」', '51–60歲「下」',
  '61–70歲「中」', '61–70歲「左」', '61–70歲「右」', '61–70歲「下」',
  '71–80歲「中」', '71–80歲「左」', '71–80歲「右」',
];

const SLOT_TO_STEP: Record<number, number> = Object.fromEntries(
  PLACEMENT_ORDER.map((slotIdx, stepIdx) => [slotIdx, stepIdx])
);

function fisherYatesShuffle(arr: ChessPiece[]): ChessPiece[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toBoardSlots(orderedPieces: ChessPiece[]): (ChessPiece | undefined)[] {
  const slots: (ChessPiece | undefined)[] = Array(32).fill(undefined);
  orderedPieces.forEach((piece, stepIdx) => {
    const slotIdx = PLACEMENT_ORDER[stepIdx];
    if (slotIdx !== undefined) slots[slotIdx] = piece;
  });
  return slots;
}

export const ChessRitualBoard: React.FC<ChessRitualBoardProps> = ({ mode, onPiecesReady }) => {
  const [ritualPhase, setRitualPhase] = useState<
    'ready' | 'shuffling' | 'placing' | 'placed' | 'revealing' | 'revealed'
  >('ready');
  const [pledged, setPledged] = useState(false);
  const [shuffledDeck, setShuffledDeck] = useState<ChessPiece[]>(() => fisherYatesShuffle(ALL_PIECES));
  const [pickedDeckIndices, setPickedDeckIndices] = useState<number[]>([]);
  const [revealedCount, setRevealedCount] = useState(0);

  const [manualOrderedPieces, setManualOrderedPieces] = useState<ChessPiece[]>([]);
  const [manualConfirmed, setManualConfirmed] = useState(false);

  const autoBoardSlots = useMemo(() => {
    const ordered = pickedDeckIndices.map((deckIdx) => shuffledDeck[deckIdx]);
    return toBoardSlots(ordered);
  }, [pickedDeckIndices, shuffledDeck]);

  const manualBoardSlots = useMemo(() => toBoardSlots(manualOrderedPieces), [manualOrderedPieces]);

  const handleStartShuffle = () => {
    setRitualPhase('shuffling');
    setPickedDeckIndices([]);
    setRevealedCount(0);
    setTimeout(() => {
      setShuffledDeck(fisherYatesShuffle(ALL_PIECES));
      setRitualPhase('placing');
    }, 1150);
  };

  const handlePickFaceDown = (deckIdx: number) => {
    if (ritualPhase !== 'placing') return;
    if (pickedDeckIndices.includes(deckIdx) || pickedDeckIndices.length >= 32) return;
    const next = [...pickedDeckIndices, deckIdx];
    setPickedDeckIndices(next);
    if (next.length === 32) {
      setRitualPhase('placed');
    }
  };

  const handleQuickPlaceRemaining = () => {
    if (ritualPhase !== 'placing') return;
    const chosen = new Set(pickedDeckIndices);
    const remaining: number[] = [];
    for (let i = 0; i < 32; i++) {
      if (!chosen.has(i)) remaining.push(i);
    }
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
    }
    const next = [...pickedDeckIndices, ...remaining];
    setPickedDeckIndices(next);
    setRitualPhase('placed');
  };

  const handleRevealAll = () => {
    if (ritualPhase !== 'placed') return;
    setRitualPhase('revealing');
    setRevealedCount(0);
    const finalSlots = autoBoardSlots as ChessPiece[];
    for (let i = 1; i <= 32; i++) {
      setTimeout(() => {
        setRevealedCount(i);
        if (i === 32) {
          setRitualPhase('revealed');
          onPiecesReady(finalSlots);
        }
      }, i * 50);
    }
  };

  const handleManualPick = (char: string) => {
    if (manualOrderedPieces.length >= 32 || manualConfirmed) return;
    const usedIds = new Set(manualOrderedPieces.map((p) => p.index));
    const next = ALL_PIECES.find((p) => p.character === char && !usedIds.has(p.index));
    if (next) setManualOrderedPieces((prev) => [...prev, next]);
  };

  const handleLoadSampleInPlacementOrder = () => {
    const sampleSlots = createReferencePhoto32Pieces();
    const ordered = PLACEMENT_ORDER.map((slotIdx) => sampleSlots[slotIdx]);
    setManualOrderedPieces(ordered);
  };

  // Full 32-slot 8-Stage Board Renderer matching the purple mat
  const render32Board = (
    boardSlots: (ChessPiece | undefined)[],
    isStepRevealed: (stepIdx: number) => boolean,
    activeStepIdx: number
  ) => {
    const renderSlot = (slotIdx: number) => {
      const stepIdx = SLOT_TO_STEP[slotIdx];
      const piece = boardSlots[slotIdx];
      const isCurrent = stepIdx === activeStepIdx;
      const revealed = Boolean(piece) && isStepRevealed(stepIdx);

      if (!piece) {
        return (
          <div
            title={`第 ${stepIdx + 1} 顆：${PLACEMENT_STEP_LABELS[stepIdx]}`}
            className={`w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-bold transition-all ${
              isCurrent
                ? 'border-2 border-[#D4AF37] bg-[#D4AF37]/25 text-[#F3D57C] shadow-[0_0_10px_rgba(212,175,55,0.8)] animate-pulse scale-110'
                : 'border border-dashed border-white/20 bg-white/[0.02] text-zinc-600'
            }`}
          >
            {stepIdx + 1}
          </div>
        );
      }

      if (!revealed) {
        return (
          <div
            title={`第 ${stepIdx + 1} 顆 ${PLACEMENT_STEP_LABELS[stepIdx]}（蓋牌）`}
            className="w-7 h-7 rounded-full bg-gradient-to-br from-[#3D1420] via-[#200B12] to-[#12080C] border border-[#D4AF37]/65 flex items-center justify-center shadow"
          >
            <span className="text-[8px] text-[#D4AF37]/80 font-serif-tc">天</span>
          </div>
        );
      }

      return (
        <div
          className={`w-7 h-7 rounded-full bg-[#FFF7E8] border flex items-center justify-center font-serif-tc text-xs font-black shadow animate-flip-reveal ${
            slotIdx % 4 === 2 ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/50' : 'border-[#C81E3A]/80'
          } ${piece.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'}`}
        >
          {piece.character}
        </div>
      );
    };

    return (
      <div className="rounded-2xl bg-[#1A132B]/90 border border-[#D4AF37]/30 py-3 px-2 space-y-1 max-h-[390px] overflow-y-auto">
        {STAGE_META.map((meta, k) => (
          <div key={k} className="space-y-1">
            {/* Single spine piece — strictly Column 2 */}
            <div className="grid grid-cols-[28px_28px_28px_1fr] gap-x-1 items-center">
              <div />
              <div className="flex justify-center">{renderSlot(k * 4)}</div>
              <div />
              <div />
            </div>
            {/* 3-piece row — strictly Columns 1, 2, 3 + Column 4 stage label */}
            <div className="grid grid-cols-[28px_28px_28px_1fr] gap-x-1 items-center">
              <div className="flex justify-center">{renderSlot(k * 4 + 1)}</div>
              <div className="flex justify-center">{renderSlot(k * 4 + 2)}</div>
              <div className="flex justify-center">{renderSlot(k * 4 + 3)}</div>
              <span className="pl-1 text-[9px] text-[#D4AF37]/85 font-bold whitespace-nowrap truncate">
                {meta.shortLabel}
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // ==================== MANUAL MODE (照照片輸入 32 顆) ====================
  if (mode === 'manual') {
    const curStep = manualOrderedPieces.length;
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300">
            依中左右上下→中左右下填入（<strong className="text-[#F3D57C]">{curStep}</strong> / 32）
          </span>
          <div className="flex items-center gap-2">
            {!manualConfirmed && (
              <button
                type="button"
                onClick={handleLoadSampleInPlacementOrder}
                className="text-[11px] text-[#E8C96D] underline"
              >
                帶入範例 32 顆
              </button>
            )}
            {curStep > 0 && !manualConfirmed && (
              <button
                type="button"
                onClick={() => setManualOrderedPieces([])}
                className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-0.5"
              >
                <RotateCcw className="w-3 h-3" /> 重填
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-[156px_1fr] gap-2.5 items-start">
          {render32Board(manualBoardSlots, () => true, curStep)}

          <div className="space-y-3">
            {curStep < 32 ? (
              <>
                <p className="text-[11px] text-zinc-300 leading-relaxed">
                  金光位：第 <strong className="text-[#F3D57C]">{curStep + 1}</strong> 顆 ·{' '}
                  <strong className="text-[#FF9BB0]">{PLACEMENT_STEP_LABELS[curStep]}</strong>
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {PIECE_GROUPS.map((g) => {
                    const usedIds = new Set(manualOrderedPieces.map((p) => p.index));
                    const remaining = ALL_PIECES.filter(
                      (p) => p.character === g.char && !usedIds.has(p.index)
                    ).length;
                    return (
                      <button
                        key={g.char}
                        type="button"
                        disabled={remaining === 0}
                        onClick={() => handleManualPick(g.char)}
                        className={`py-1.5 rounded-xl border flex flex-col items-center justify-center transition ${
                          remaining === 0
                            ? 'opacity-25 bg-zinc-900 border-white/5'
                            : 'bg-[#FFF7E8] border-[#D4AF37]/50 hover:scale-105'
                        }`}
                      >
                        <span
                          className={`font-serif-tc text-sm font-black leading-none ${
                            g.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                          }`}
                        >
                          {g.char}
                        </span>
                        <span className="text-[9px] text-zinc-600 font-bold mt-0.5">
                          剩{remaining}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : manualConfirmed ? (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 p-3.5 space-y-2">
                <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> 已核對並封印 32 顆終生命盤！
                </p>
                <p className="text-[11px] text-zinc-300 leading-relaxed">
                  請點擊下方「下一步」綁定收藏庫，即刻將八字先天命盤與 32 支象棋雙盤對照，寫成你的 0–80 歲終身命盤。
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-[#1E141C] border border-[#D4AF37]/40 p-3.5 space-y-3">
                <p className="text-xs font-bold text-[#F3D57C]">32 顆全數填滿！請最後核對照片</p>
                <p className="text-[11px] text-zinc-300 leading-relaxed">
                  確認左側 32 顆象棋（總格至 71–80 歲）的紅黑字都與您原本的實體命盤一致後，即可封印定盤。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setManualConfirmed(true);
                    onPiecesReady(manualBoardSlots as ChessPiece[]);
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white text-xs font-black crimson-glow"
                >
                  確認無誤・封印並解盤
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTO RITUAL MODE (洗牌 → 32 顆蓋牌盲抽落子 → 全亮翻牌) ====================
  const curStep = pickedDeckIndices.length;

  return (
    <div className="space-y-4">
      {ritualPhase === 'ready' && (
        <div className="rounded-2xl bg-[#16121C] border border-[#D4AF37]/30 p-4 space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#F3D57C]">
              第一步：32 顆全蓋牌洗牌 → 依序落滿全盤（總格至 80 歲）
            </p>
            <p className="text-xs text-zinc-300 leading-relaxed">
              先將全部 32 顆象棋蓋牌洗混。落子順序：<strong className="text-white">總格為中→左→右→上→下，後續學習格、情感格、事業格與 41–80 歲皆為中→左→右→下</strong>，全程蓋牌看不到字，32 顆排滿後一次翻開全亮！
            </p>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-black/35 border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={pledged}
              onChange={(e) => setPledged(e.target.checked)}
              className="mt-0.5 accent-[#C81E3A] w-4 h-4 shrink-0"
            />
            <span className="text-[11px] text-zinc-200 leading-relaxed">
              我確認目前為本人靜心排盤，且了解象棋終生命盤<strong className="text-[#FF9BB0]">一生僅定盤一次、不再重排</strong>。
            </span>
          </label>

          <button
            type="button"
            disabled={!pledged}
            onClick={handleStartShuffle}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow disabled:opacity-35 hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Shuffle className="w-4 h-4 text-[#F3D57C]" /> 誠心洗牌・開始 32 顆蓋牌排盤
          </button>
        </div>
      )}

      {ritualPhase === 'shuffling' && (
        <div className="rounded-2xl bg-black/50 border border-[#D4AF37]/35 py-10 px-4 text-center space-y-5">
          <div className="flex justify-center flex-wrap gap-2 max-w-[260px] mx-auto">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                style={{ animationDelay: `${i * 55}ms` }}
                className="w-9 h-9 rounded-full bg-gradient-to-br from-[#4A1422] to-[#17090E] border-2 border-[#D4AF37]/65 flex items-center justify-center animate-shuffle shadow-lg"
              >
                <span className="text-[10px] font-serif-tc text-[#D4AF37]/80">天</span>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            <p className="font-serif-tc text-base font-bold text-[#F3D57C]">正在玄壇洗牌中…</p>
            <p className="text-xs text-zinc-400">請在心中默念自己的姓名，讓心念與 32 顆象棋共振</p>
          </div>
        </div>
      )}

      {(ritualPhase === 'placing' ||
        ritualPhase === 'placed' ||
        ritualPhase === 'revealing' ||
        ritualPhase === 'revealed') && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-300">
              {ritualPhase === 'placing' && (
                <>
                  蓋牌落子（<strong className="text-[#F3D57C]">{curStep}</strong> / 32）·{' '}
                  <strong className="text-[#FF9BB0]">{PLACEMENT_STEP_LABELS[curStep]}</strong>
                </>
              )}
              {ritualPhase === 'placed' && (
                <span className="text-[#F3D57C] font-bold">✦ 32 顆蓋牌已全數歸位，等待全亮翻牌！</span>
              )}
              {ritualPhase === 'revealing' && (
                <span className="text-[#FF9BB0] font-bold animate-pulse">
                  依落子次序全盤翻開中…（{revealedCount} / 32）
                </span>
              )}
              {ritualPhase === 'revealed' && (
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> 32 顆象棋終生命盤已全亮定局！
                </span>
              )}
            </span>

            {ritualPhase === 'placing' && (
              <button
                type="button"
                onClick={handleQuickPlaceRemaining}
                className="text-[11px] text-[#E8C96D] underline shrink-0"
              >
                快速蓋牌落完
              </button>
            )}
          </div>

          <div className="grid grid-cols-[156px_1fr] gap-2.5 items-start">
            {render32Board(
              autoBoardSlots,
              (stepIdx) => stepIdx < revealedCount,
              ritualPhase === 'placing' ? curStep : -1
            )}

            <div className="space-y-3">
              {ritualPhase === 'placing' && (
                <>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    憑直覺點選一顆蓋牌象棋，落入金光位{' '}
                    <strong className="text-[#F3D57C]">{PLACEMENT_STEP_LABELS[curStep]}</strong>：
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {shuffledDeck.map((_, deckIdx) => {
                      const used = pickedDeckIndices.includes(deckIdx);
                      return (
                        <button
                          key={deckIdx}
                          type="button"
                          disabled={used}
                          onClick={() => handlePickFaceDown(deckIdx)}
                          className={`aspect-square rounded-full border-2 flex items-center justify-center transition-all ${
                            used
                              ? 'opacity-15 border-white/10 bg-zinc-950 scale-90'
                              : 'bg-gradient-to-br from-[#451422] via-[#220B12] to-[#12070B] border-[#D4AF37]/60 hover:border-[#F3D57C] hover:scale-105 active:scale-95 shadow-md'
                          }`}
                          title="蓋牌象棋"
                        >
                          <span className="text-[10px] font-serif-tc text-[#D4AF37]/80">
                            {used ? '' : '棋'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {ritualPhase === 'placed' && (
                <div className="rounded-2xl bg-gradient-to-b from-[#2A0E17] to-[#150E15] border border-[#D4AF37]/50 p-4 space-y-3 text-center">
                  <Sparkles className="w-7 h-7 text-[#F3D57C] mx-auto animate-pulse" />
                  <p className="font-serif-tc text-sm font-black text-white">
                    32 顆蓋牌已全數歸位！
                  </p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    深吸一口氣，點擊下方按鈕依序翻開全部 32 顆象棋，見證你一生一次的終生命盤（總格至 80 歲）。
                  </p>
                  <button
                    type="button"
                    onClick={handleRevealAll}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#E8C96D] to-[#C81E3A] text-white font-black text-xs shadow-xl hover:brightness-110 transition flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-4 h-4" /> 全盤翻開・全亮啟封！
                  </button>
                </div>
              )}

              {ritualPhase === 'revealing' && (
                <div className="rounded-2xl bg-black/40 border border-[#C81E3A]/40 p-4 text-center space-y-2">
                  <p className="font-serif-tc text-sm font-bold text-[#F3D57C]">正在依序亮牌…</p>
                  <p className="text-xs text-zinc-400">32 顆終生棋局即將顯現</p>
                </div>
              )}

              {ritualPhase === 'revealed' && (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-4 space-y-2">
                  <p className="text-xs font-bold text-emerald-300">✦ 32 顆終生命盤已全亮定局</p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    這副 32 顆象棋命盤已鎖定為一生一次的專屬命盤。點擊下方「下一步」完成歸檔，即刻由天心仙姑結合八字為你解盤！
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
