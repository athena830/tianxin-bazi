import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  analyzeFivePieceCross,
  draw5QuickPieces,
  type ChessPiece,
  type CrossAnalysis,
} from '../lib/chessEngine';
import type { SavedQuickChess } from '../lib/storage';
import { weaveQuickChessReading, type QuickChessDeepReading } from '../lib/storyWeaver';

interface QuickChessModalProps {
  open: boolean;
  initialSaved?: SavedQuickChess | null;
  onSaved?: (item: SavedQuickChess) => Promise<boolean> | void;
  onClose: () => void;
}

export const QuickChessModal: React.FC<QuickChessModalProps> = ({
  open,
  initialSaved,
  onSaved,
  onClose,
}) => {
  const [topic, setTopic] = useState('');
  const [phase, setPhase] = useState<'setup' | 'flipping' | 'result'>('setup');
  const [pieces, setPieces] = useState<ChessPiece[]>([]);
  const [revealedCount, setRevealedCount] = useState(0);
  const [analysis, setAnalysis] = useState<CrossAnalysis | null>(null);
  const [aiReading, setAiReading] = useState<QuickChessDeepReading | null>(null);
  const [aiPowered, setAiPowered] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'none' | 'cloud' | 'local'>('none');

  useEffect(() => {
    if (!open) {
      setPhase('setup');
      setPieces([]);
      setRevealedCount(0);
      setAnalysis(null);
      setAiReading(null);
      setAiPowered(false);
      setAiLoading(false);
      setTopic('');
      setSaveStatus('none');
      return;
    }
    if (initialSaved) {
      setTopic(initialSaved.topic);
      setPieces(initialSaved.pieces);
      setRevealedCount(5);
      setAnalysis(initialSaved.analysis);
      setAiReading(initialSaved.aiReading || null);
      setAiPowered(Boolean(initialSaved.aiPowered));
      setAiLoading(false);
      setPhase('result');
      setSaveStatus('none');
    }
  }, [open, initialSaved]);

  if (!open) return null;

  const handleDraw = () => {
    const drawn = draw5QuickPieces();
    const labelTopic = topic.trim() || '即時象棋單卦';
    setPieces(drawn);
    setRevealedCount(0);
    setAiReading(null);
    setAiPowered(false);
    setAiLoading(false);
    setSaveStatus('none');
    setPhase('flipping');

    // Exact PDF Section 03 flip sequence: 中(0)→左(1)→右(2)→上(3)→下(4)
    [1, 2, 3, 4, 5].forEach((step) => {
      setTimeout(() => {
        setRevealedCount(step);
      }, step * 500);
    });

    setTimeout(async () => {
      const result = analyzeFivePieceCross(drawn);
      setAnalysis(result);
      setPhase('result');
      setAiLoading(true);

      let finalReading: QuickChessDeepReading | undefined;
      let isAi = false;
      try {
        const res = await fetch('/api/ai/quick-chess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: labelTopic,
            pieces: drawn.map((p) => ({ character: p.character, isRed: p.isRed })),
            gains: result.gains,
            losses: result.losses,
            mySideIsRed: result.mySideIsRed,
            formations: result.formations,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { ok?: boolean; reading?: QuickChessDeepReading };
          if (data.ok && data.reading?.situationParagraphs?.length) {
            finalReading = data.reading;
            isAi = true;
          }
        }
      } catch {
        // graceful fallback to local storyWeaver
      } finally {
        setAiLoading(false);
      }

      if (finalReading) {
        setAiReading(finalReading);
        setAiPowered(true);
      }

      const savedItem: SavedQuickChess = {
        id: `quick_chess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        topic: labelTopic,
        pieces: drawn,
        analysis: result,
        aiReading: finalReading,
        aiPowered: isAi,
      };
      const syncedToCloud = await onSaved?.(savedItem);
      setSaveStatus(syncedToCloud ? 'cloud' : 'local');
    }, 5 * 500 + 300);
  };

  const renderTile = (posIdx: number, label: string) => {
    const piece = pieces[posIdx];
    const revealed = posIdx < revealedCount;
    return (
      <div className="flex flex-col items-center gap-1">
        <div
          className={`w-14 h-14 rounded-full flex items-center justify-center font-serif-tc text-2xl font-black border-2 transition-all duration-300 ${
            revealed && piece
              ? `bg-[#FFF7E8] ${
                  posIdx === 0
                    ? 'border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.7)]'
                    : 'border-[#C81E3A]/80 shadow-lg'
                } ${piece.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'}`
              : 'bg-gradient-to-br from-[#2B151D] to-[#120D14] border-[#D4AF37]/35 text-[#D4AF37]/50'
          }`}
        >
          {revealed && piece ? piece.character : '棋'}
        </div>
        <span className="text-[10px] text-zinc-400">{label}</span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-[430px] max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#121017] border border-[#D4AF37]/35 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#19131C] border-b border-white/10">
          <div>
            <h3 className="font-serif-tc text-base font-black text-white">天心仙姑・象棋單卦快占</h3>
            <p className="text-[11px] text-[#E8C96D]">看見因，走出局（自動歸檔至報告收藏庫）</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {phase === 'setup' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#1A141E] border border-white/10 p-4 text-xs text-zinc-300 leading-relaxed space-y-1.5">
                <p className="text-[#F3D57C] font-bold">✦ 一卦一事・心念共振</p>
                <p>
                  適合針對單一具體問題（例如：「這三個月轉職到新公司好嗎？」「我和這個人接下來三個月互動走向？」）抽取五顆十字棋局，結果會自動存入「報告收藏庫」方便隨時回顧。
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">想占卜的具體問題（選填）</label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="例如：未來三個月這份新合作會順利嗎？"
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C81E3A]"
                />
              </div>

              <button
                type="button"
                onClick={handleDraw}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#F3D57C]" /> 誠心默念・開始抽五顆棋
              </button>
            </div>
          )}

          {(phase === 'flipping' || phase === 'result') && (
            <div className="space-y-5">
              <div className="text-center space-y-1">
                {topic.trim() && (
                  <p className="text-xs text-[#F3D57C] font-bold">【{topic.trim()}】</p>
                )}
                {saveStatus === 'cloud' && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" /> 已同步存入 LINE 個人雲端收藏庫
                  </span>
                )}
                {saveStatus === 'local' && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#F3D57C]">
                    <CheckCircle2 className="w-3 h-3" /> 已暫存本機收藏庫（登入 LINE 可雲端保存）
                  </span>
                )}
              </div>

              {/* Cross Layout: 上(3) / 左(1) 中(0) 右(2) / 下(4) */}
              <div className="rounded-2xl bg-black/45 border border-[#D4AF37]/25 py-5 flex flex-col items-center gap-2.5">
                {renderTile(3, '上')}
                <div className="flex items-center gap-5">
                  {renderTile(1, '左')}
                  {renderTile(0, '中・自己')}
                  {renderTile(2, '右')}
                </div>
                {renderTile(4, '下')}
              </div>

              {phase === 'flipping' && (
                <p className="text-center text-xs text-[#E8C96D] animate-pulse">
                  依序翻牌中：中 → 左 → 右 → 上 → 下…
                </p>
              )}

              {phase === 'result' && analysis && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#1E141C] border border-[#C81E3A]/40 p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-zinc-400">
                        我方為{analysis.mySideIsRed ? '紅方' : '黑方'}（中央「{analysis.pieces[0].character}」）
                      </p>
                      <p className="text-base font-black text-white mt-0.5">
                        收獲 <span className="text-[#F3D57C]">{analysis.gains}</span> 分{' '}
                        {analysis.gains > analysis.losses
                          ? '>'
                          : analysis.gains < analysis.losses
                          ? '<'
                          : '='}{' '}
                        付出 <span className="text-[#FF8CA6]">{analysis.losses}</span> 分
                      </p>
                    </div>
                    {analysis.hasGoodFriendHalf && (
                      <span className="text-[10px] px-2 py-1 rounded-lg bg-[#D4AF37]/15 text-[#F3D57C]">
                        好朋友減半
                      </span>
                    )}
                  </div>

                  {/* Clean Formation Name Badges ONLY */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#F3D57C]">本卦格局</p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.formations.length === 0 ? (
                        <span className="text-xs px-3 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
                          穩健平局
                        </span>
                      ) : (
                        Array.from(new Set(analysis.formations.map((f) => f.name))).map((fname) => (
                          <span
                            key={fname}
                            className="text-xs px-3 py-1 rounded-full bg-[#C81E3A]/20 border border-[#C81E3A]/45 text-[#FFD0DB] font-bold"
                          >
                            ✦ {fname}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  {/* 3-Layer Deep Reading: 直斷現況 → 冰山下的問題 → 對症破解之法 */}
                  {aiLoading ? (
                    <div className="rounded-2xl bg-[#1A141E] border border-[#D4AF37]/35 p-6 text-center space-y-2.5">
                      <Sparkles className="w-6 h-6 text-[#F3D57C] mx-auto animate-pulse" />
                      <p className="font-serif-tc text-sm font-bold text-[#F3D57C]">
                        天心仙姑正在針對你的問題親批解卦…
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        正在結合五顆棋象與格局深挖冰山下的真正卡點
                      </p>
                    </div>
                  ) : (
                    (() => {
                      const reading = aiReading || weaveQuickChessReading(topic, analysis);
                      return (
                        <div className="space-y-3">
                          {/* Layer 1: 針對問題直斷現況 */}
                          <div className="rounded-2xl bg-[#1A141E] border border-[#D4AF37]/30 p-4 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-[#F3D57C]">
                                ✦ 天心仙姑直斷現況
                              </p>
                              {aiPowered && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F3D57C] font-bold">
                                  AI 親批
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-bold text-[#FF9BB0]">
                              {reading.situationHeadline}
                            </p>
                            <div className="space-y-2">
                              {reading.situationParagraphs.map((para, idx) => (
                                <p
                                  key={idx}
                                  className="text-xs text-zinc-200 leading-[1.8]"
                                >
                                  {para}
                                </p>
                              ))}
                            </div>
                          </div>

                          {/* Layer 2: 冰山下的真正問題 */}
                          <div className="rounded-2xl bg-gradient-to-b from-[#16192B] to-[#11121D] border border-sky-400/30 p-4 space-y-2">
                            <p className="text-xs font-bold text-sky-300">
                              🧊 {reading.icebergTitle}
                            </p>
                            <div className="space-y-2">
                              {reading.icebergParagraphs.map((para, idx) => (
                                <p
                                  key={idx}
                                  className="text-xs text-zinc-200 leading-[1.8]"
                                >
                                  {para}
                                </p>
                              ))}
                            </div>
                          </div>

                          {/* Layer 3: 針對冰山下的破解之法 */}
                          <div className="rounded-2xl bg-gradient-to-b from-[#2A1019] to-[#160F15] border border-[#C81E3A]/45 p-4 space-y-2.5">
                            <p className="text-xs font-bold text-[#F3D57C]">
                              🗡️ 天心破解之法（對準冰山根源拆局）
                            </p>
                            <div className="space-y-2.5">
                              {reading.remedySteps.map((st, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1"
                                >
                                  <p className="text-[11px] font-bold text-[#FF9BB0]">
                                    {st.stepLabel}
                                  </p>
                                  <p className="text-xs text-zinc-200 leading-[1.75]">
                                    {st.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  )}

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPhase('setup');
                        setTopic('');
                        setSaveStatus('none');
                      }}
                      className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> 再抽一卦
                    </button>
                    <a
                      href="https://lin.ee/Y32sNpjt"
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-3 rounded-xl bg-[#06C755]/20 border border-[#06C755]/50 text-[#7CF0A6] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#06C755]/30 transition"
                    >
                      想深入了解卦象？加入天心仙姑 LINE 官方帳號 <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
