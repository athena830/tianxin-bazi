import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  EyeOff,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  analyzeFivePieceCross,
  draw5QuickPieces,
  type ChessPiece,
  type CrossAnalysis,
} from '../lib/chessEngine';
import type { LineUser } from '../lib/auth';
import { createEcpayOrder, submitEcpayCheckoutForm } from '../lib/payments';
import { consumeQuickChessTicket } from '../lib/reviews';
import type { SavedQuickChess } from '../lib/storage';
import { weaveQuickChessReading, type QuickChessDeepReading } from '../lib/storyWeaver';
import {
  describeBalanceOutcome,
  getPieceGuide,
  normalizeFormationName,
} from '../lib/xiangqiGuide';
import { ReviewFormCard } from './ReviewFormCard';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface QuickChessModalProps {
  open: boolean;
  initialSaved?: SavedQuickChess | null;
  initialHidden?: boolean;
  lineUser?: LineUser | null;
  ticketBalance?: number;
  onTicketBalanceChange?: (next: number) => void;
  onLineLogin?: () => void;
  onAutoArchive?: (item: SavedQuickChess, keepCurrentVisibility?: boolean) => void;
  onSaved?: (item: SavedQuickChess) => Promise<boolean> | void;
  onUnsaved?: (id: string) => void;
  onClose: () => void;
}

const STEP_LABELS = ['中・代表自己', '左・眼前人際', '右・直接互動', '上・外在大勢', '下・根基後路'];

export const QuickChessModal: React.FC<QuickChessModalProps> = ({
  open,
  initialSaved,
  initialHidden = false,
  lineUser = null,
  ticketBalance = 0,
  onTicketBalanceChange,
  onLineLogin,
  onAutoArchive,
  onSaved,
  onUnsaved,
  onClose,
}) => {
  const [topic, setTopic] = useState('');
  const [phase, setPhase] = useState<'setup' | 'shuffling' | 'picking' | 'result'>('setup');
  const [pieces, setPieces] = useState<ChessPiece[]>([]);
  const [revealedCount, setRevealedCount] = useState(0);
  const [analysis, setAnalysis] = useState<CrossAnalysis | null>(null);
  const [aiReading, setAiReading] = useState<QuickChessDeepReading | null>(null);
  const [aiPowered, setAiPowered] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  // User-controlled bookmarking
  const [currentId, setCurrentId] = useState<string>('');
  const [createdAt, setCreatedAt] = useState<string>('');
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [saveHint, setSaveHint] = useState<string | null>(null);
  const [confirmRedraw, setConfirmRedraw] = useState(false);
  const [confirmDeleteBookmark, setConfirmDeleteBookmark] = useState(false);
  const [consumingTicket, setConsumingTicket] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [buyingTickets, setBuyingTickets] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);

  const handleBuyTicketsEcpay = async () => {
    setBuyError(null);
    if (!lineUser) {
      onLineLogin?.();
      return;
    }
    setBuyingTickets(true);
    const res = await createEcpayOrder('quick_chess_2pack');
    if (!res.ok || !res.actionUrl || !res.fields) {
      setBuyingTickets(false);
      setBuyError(res.error || '無法建立綠界訂單，請稍後再試');
      return;
    }
    submitEcpayCheckoutForm(res.actionUrl, res.fields);
  };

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
      setCurrentId('');
      setCreatedAt('');
      setIsBookmarked(false);
      setIsHidden(false);
      setSaveHint(null);
      setConfirmRedraw(false);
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
      setCurrentId(initialSaved.id);
      setCreatedAt(initialSaved.createdAt);
      setIsBookmarked(!initialHidden);
      setIsHidden(Boolean(initialHidden));
      setSaveHint(null);
      setConfirmRedraw(false);
      setPhase('result');
    }
  }, [open, initialSaved, initialHidden]);

  if (!open) return null;

  const showTempHint = (msg: string) => {
    setSaveHint(msg);
    setTimeout(() => setSaveHint(null), 2600);
  };

  // Start ritual: verify & deduct 1 Quick Chess ticket on backend, then shuffle and lay 5 face-down tiles
  const handleStartShuffle = async () => {
    setTicketError(null);
    if (!lineUser) {
      setTicketError('請先登入 LINE 帳號（首次登入免費送 1 張體驗單卦券）');
      return;
    }
    if (ticketBalance < 1) {
      setTicketError('目前象棋單卦券剩餘 0 張，請先透過留評價獲贈 2 張券或加購單卦券組');
      return;
    }

    setConsumingTicket(true);
    const res = await consumeQuickChessTicket();
    setConsumingTicket(false);

    if (!res.ok) {
      if (typeof res.tickets === 'number') onTicketBalanceChange?.(res.tickets);
      setTicketError(res.error || '單卦券不足，無法開占');
      return;
    }
    if (typeof res.tickets === 'number') {
      onTicketBalanceChange?.(res.tickets);
    }

    const drawn = draw5QuickPieces();
    setPieces(drawn);
    setRevealedCount(0);
    setAnalysis(null);
    setAiReading(null);
    setAiPowered(false);
    setAiLoading(false);
    setCurrentId(`quick_chess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    setCreatedAt(new Date().toISOString());
    setIsBookmarked(false);
    setIsHidden(false);
    setConfirmRedraw(false);
    setPhase('shuffling');

    setTimeout(() => {
      setPhase('picking');
    }, 850);
  };

  const finalizeReading = async (drawn: ChessPiece[]) => {
    const labelTopic = topic.trim() || '即時象棋單卦';
    const result = analyzeFivePieceCross(drawn);
    const recordId =
      currentId || `quick_chess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const recordCreatedAt = createdAt || new Date().toISOString();
    if (!currentId) setCurrentId(recordId);
    if (!createdAt) setCreatedAt(recordCreatedAt);

    setAnalysis(result);
    setPhase('result');
    setAiLoading(true);

    // 抽完即自動封存至「已隱藏項目」（未點收藏也不遺失；點「收藏」即移至主清單）
    const baseItem: SavedQuickChess = {
      id: recordId,
      createdAt: recordCreatedAt,
      topic: labelTopic,
      pieces: drawn,
      analysis: result,
      aiPowered: false,
    };
    onAutoArchive?.(baseItem, false);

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
          setAiReading(data.reading);
          setAiPowered(true);
          onAutoArchive?.(
            {
              ...baseItem,
              aiReading: data.reading,
              aiPowered: true,
            },
            true
          );
        }
      }
    } catch {
      // Graceful fallback to local storyWeaver
    } finally {
      setAiLoading(false);
    }
  };

  const handleTapTile = (posIdx: number) => {
    if (phase !== 'picking') return;
    // Enforce exact ritual sequence: 中(0) → 左(1) → 右(2) → 上(3) → 下(4)
    if (posIdx !== revealedCount) return;
    const next = revealedCount + 1;
    setRevealedCount(next);
    if (next === 5) {
      setTimeout(() => {
        void finalizeReading(pieces);
      }, 320);
    }
  };

  const activeReading = analysis ? aiReading || weaveQuickChessReading(topic, analysis) : null;

  const handleToggleBookmark = async () => {
    if (!analysis || pieces.length < 5) return;
    if (isBookmarked) {
      setConfirmDeleteBookmark(true);
      return;
    }
    const labelTopic = topic.trim() || '即時象棋單卦';
    const item: SavedQuickChess = {
      id: currentId || `quick_chess_${Date.now()}`,
      createdAt: createdAt || new Date().toISOString(),
      topic: labelTopic,
      pieces,
      analysis,
      aiReading: aiReading || undefined,
      aiPowered,
    };
    const syncedToCloud = await onSaved?.(item);
    setIsBookmarked(true);
    setIsHidden(false);
    showTempHint(
      syncedToCloud ? '✓ 已收藏至 LINE 雲端收藏庫' : '✓ 已收藏至本機收藏庫（登入 LINE 可雲端同步）'
    );
  };

  const handleDownloadResultImage = () => {
    if (!analysis || !activeReading || pieces.length < 5) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, 960);
    bg.addColorStop(0, '#1D0F18');
    bg.addColorStop(1, '#0C0B10');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 720, 960);

    // Gold border
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 672, 912);

    // Header
    ctx.fillStyle = '#F3D57C';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('天心仙姑・象棋單卦快占', 360, 82);

    const qText = `問題：${(topic.trim() || '即時象棋單卦').slice(0, 26)}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(qText, 360, 134);

    // Draw 5 pieces cross
    const coords: Array<[number, number, string]> = [
      [360, 285, '中'],
      [250, 285, '左'],
      [470, 285, '右'],
      [360, 195, '上'],
      [360, 375, '下'],
    ];
    coords.forEach(([x, y], idx) => {
      const pc = pieces[idx];
      ctx.beginPath();
      ctx.arc(x, y, 36, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF7E8';
      ctx.fill();
      ctx.lineWidth = idx === 0 ? 4 : 2.5;
      ctx.strokeStyle = idx === 0 ? '#D4AF37' : '#C81E3A';
      ctx.stroke();

      ctx.fillStyle = pc.isRed ? '#C81E3A' : '#141418';
      ctx.font = 'bold 34px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pc.character, x, y + 2);
    });

    ctx.textBaseline = 'alphabetic';
    const canvasBal = describeBalanceOutcome(analysis.gains, analysis.losses, 'overall');
    const canvasCenter = getPieceGuide(analysis.pieces[0]);
    ctx.fillStyle = '#F3D57C';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(
      `主棋「${canvasCenter.colorTag}」｜${canvasBal.shortTag}`,
      360,
      462
    );

    // Wrap verdict text
    const wrapLines = (text: string, maxChars: number): string[] => {
      const out: string[] = [];
      let line = '';
      for (const ch of text) {
        line += ch;
        if (line.length >= maxChars) {
          out.push(line);
          line = '';
        }
      }
      if (line) out.push(line);
      return out;
    };

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FF9BB0';
    ctx.font = 'bold 22px sans-serif';
    let yCursor = 520;
    for (const ln of wrapLines(activeReading.situationHeadline, 26).slice(0, 2)) {
      ctx.fillText(ln, 56, yCursor);
      yCursor += 34;
    }

    ctx.fillStyle = '#F2EDE6';
    ctx.font = '20px sans-serif';
    yCursor += 10;
    for (const ln of wrapLines(activeReading.situationParagraphs[0] || '', 28).slice(0, 8)) {
      ctx.fillText(ln, 56, yCursor);
      yCursor += 32;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#D4AF37';
    ctx.font = '18px sans-serif';
    ctx.fillText('bazi.yuhuang.site｜看見因，走出局', 360, 902);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `天心仙姑單卦_${Date.now()}.png`;
    a.click();
    showTempHint('✓ 已下載單卦結果圖 (.png)');
  };

  const renderTile = (posIdx: number, label: string) => {
    const piece = pieces[posIdx];
    const revealed = posIdx < revealedCount;
    const isNextToTap = phase === 'picking' && posIdx === revealedCount;

    return (
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          onClick={() => handleTapTile(posIdx)}
          disabled={phase !== 'picking' || !isNextToTap}
          className={`w-14 h-14 rounded-full flex items-center justify-center font-serif-tc text-2xl font-black border-2 transition-all duration-300 ${
            revealed && piece
              ? `bg-[#FFF7E8] animate-flip-reveal ${
                  posIdx === 0
                    ? 'border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.75)]'
                    : 'border-[#C81E3A]/85 shadow-lg'
                } ${piece.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'}`
              : isNextToTap
              ? 'bg-gradient-to-br from-[#4D1627] to-[#210D16] border-[#F3D57C] text-[#F3D57C] shadow-[0_0_18px_rgba(243,213,124,0.65)] scale-105 cursor-pointer animate-pulse'
              : 'bg-gradient-to-br from-[#2B151D] to-[#120D14] border-[#D4AF37]/30 text-[#D4AF37]/50'
          }`}
        >
          {revealed && piece ? piece.character : isNextToTap ? '點' : '棋'}
        </button>
        <span
          className={`text-[10px] font-medium ${
            isNextToTap ? 'text-[#F3D57C] font-bold' : 'text-zinc-300'
          }`}
        >
          {label}
        </span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-[430px] max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#121017] border border-[#D4AF37]/35 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#19131C] border-b border-white/10 shrink-0">
          <div>
            <h3 className="font-serif-tc text-base font-black text-white">天心仙姑・象棋單卦快占</h3>
            <p className="text-[11px] text-[#E8C96D]">看見因，走出局｜一卦一事直斷結論</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-zinc-200 hover:text-white bg-white/10"
          >
            <X className="w-4 h-4" /> 關閉
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {phase === 'setup' && (
            <div className="space-y-4">
              {lineUser ? (
                <div
                  className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs border ${
                    ticketBalance > 0
                      ? 'bg-[#D4AF37]/12 border-[#D4AF37]/40'
                      : 'bg-[#C81E3A]/15 border-[#C81E3A]/45'
                  }`}
                >
                  <span className="text-[#F3D57C] font-bold">
                    🎟️ 我的象棋單卦券（每次抽卦消耗 1 張）
                  </span>
                  <span
                    className={`font-black ${
                      ticketBalance > 0 ? 'text-white' : 'text-[#FF9BB0]'
                    }`}
                  >
                    {ticketBalance} 張
                  </span>
                </div>
              ) : (
                <div className="rounded-xl bg-[#06C755]/12 border border-[#06C755]/45 p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-[#7CF0A6]">
                    🎁 新客首次 LINE 登入，免費領 1 張象棋單卦體驗券
                  </p>
                  <p className="text-[11px] text-zinc-200 leading-relaxed">
                    為防止惡意濫用，象棋單卦快占需登入 LINE 並使用單卦券（首次登入免費贈 1 張；留評價審核通過再贈 2 張）。
                  </p>
                  {onLineLogin && (
                    <button
                      type="button"
                      onClick={onLineLogin}
                      className="w-full py-2.5 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition"
                    >
                      用 LINE 登入・立即領 1 張體驗券
                    </button>
                  )}
                </div>
              )}

              {lineUser && ticketBalance <= 0 && (
                <div className="rounded-2xl bg-[#24121B] border border-[#C81E3A]/50 p-4 space-y-2.5">
                  <p className="text-xs font-black text-[#FF9BB0]">
                    🎟️ 您的象棋單卦券已用完（目前 0 張）
                  </p>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    想繼續抽象棋單卦快占？您可以透過以下方式免費獲得單卦券：
                  </p>
                  <ul className="text-[11px] text-zinc-200 space-y-1.5 list-disc pl-4 leading-relaxed">
                    <li>
                      到「收藏庫」打開您排過的 <span className="text-[#F3D57C] font-bold">終身命盤</span>，於總結頁送出真實評價，仙姑審核通過立刻贈 <span className="text-[#F3D57C] font-bold">2 張單卦券</span>（每份命盤限領一次）！
                    </li>
                    <li>
                      或直接加購單卦券組，立即繼續請示下一題。
                    </li>
                  </ul>

                  <button
                    type="button"
                    disabled={buyingTickets}
                    onClick={handleBuyTicketsEcpay}
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] text-xs font-black hover:brightness-110 disabled:opacity-50 transition shadow-lg flex items-center justify-center gap-1.5 flex-wrap"
                  >
                    {buyingTickets ? (
                      <span>正在前往綠界安全結帳頁…</span>
                    ) : (
                      <>
                        <span>🎟️ 立即加購單卦券（2 張組）</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#C81E3A] text-white text-[11px] font-black">
                          NT$ 99
                        </span>
                      </>
                    )}
                  </button>

                  {buyError && (
                    <p className="text-[11px] text-rose-300 font-bold text-center">{buyError}</p>
                  )}

                  <a
                    href="https://lin.ee/Y32sNpjt"
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 rounded-xl bg-[#06C755]/20 border border-[#06C755]/50 text-[#7CF0A6] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#06C755]/30 transition"
                  >
                    聯繫天心仙姑 LINE 官方帳號（加值／一對一解卦） <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              <div className="rounded-2xl bg-[#1A141E] border border-white/12 p-4 text-xs text-zinc-200 leading-relaxed space-y-1.5">
                <p className="text-[#F3D57C] font-bold">✦ 一卦一事・親手翻開五顆十字</p>
                <p>
                  請輸入一個具體問題（含時間點更準，例如：「我明年適合換工作嗎？」「這段關係未來三個月走向？」），按下洗牌後，由你親手依序點選五顆蓋牌翻開。
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-zinc-200 font-medium">
                  想占卜的具體問題
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="例如：我明年適合換工作嗎？"
                  className="w-full px-4 py-3 rounded-xl bg-white/8 border border-white/20 text-sm text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#C81E3A]"
                />
              </div>

              <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 text-[11px] text-zinc-300 leading-relaxed">
                🔒 保存說明：抽卦完成後系統會自動為你保留紀錄（登入 LINE 可雲端同步）。點選「收藏」會顯示在收藏庫主清單；未點收藏也會自動收進收藏庫下方的「已隱藏項目」中，隨時可找回不怕遺失。
              </div>

              {ticketError && (
                <p className="text-xs text-rose-300 font-bold text-center">{ticketError}</p>
              )}

              <button
                type="button"
                disabled={!lineUser || ticketBalance < 1 || consumingTicket}
                onClick={handleStartShuffle}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#F3D57C]" />
                {consumingTicket
                  ? '正在核銷 1 張單卦券…'
                  : !lineUser
                  ? '請先於上方登入 LINE 領取體驗券'
                  : ticketBalance < 1
                  ? '單卦券不足（目前 0 張）'
                  : '誠心默念・使用 1 張單卦券並洗牌'}
              </button>

              <div className="text-center pt-0.5">
                <a
                  href="/faq#cat-quick_chess"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F3D57C]/90 hover:text-[#FFE184] hover:underline transition"
                >
                  快占常見問題 ›
                </a>
              </div>
            </div>
          )}

          {phase === 'shuffling' && (
            <div className="py-14 text-center space-y-4">
              <div className="flex items-center justify-center gap-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-14 h-14 rounded-full bg-gradient-to-br from-[#3D1522] to-[#150D14] border-2 border-[#D4AF37]/60 flex items-center justify-center font-serif-tc text-xl font-black text-[#F3D57C] animate-shuffle"
                  >
                    棋
                  </div>
                ))}
              </div>
              <p className="font-serif-tc text-sm font-bold text-[#F3D57C]">
                正在洗牌中，請在心裡默念你的問題…
              </p>
            </div>
          )}

          {(phase === 'picking' || phase === 'result') && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                {topic.trim() && (
                  <p className="text-xs text-[#F3D57C] font-bold">【{topic.trim()}】</p>
                )}
                {saveHint && (
                  <span className="inline-flex items-center gap-1 text-[11px] px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {saveHint}
                  </span>
                )}
              </div>

              {/* Cross Layout: 上(3) / 左(1) 中(0) 右(2) / 下(4) */}
              <div className="rounded-2xl bg-black/45 border border-[#D4AF37]/30 py-5 flex flex-col items-center gap-2.5">
                {renderTile(3, '上')}
                <div className="flex items-center gap-5">
                  {renderTile(1, '左')}
                  {renderTile(0, '中・自己')}
                  {renderTile(2, '右')}
                </div>
                {renderTile(4, '下')}
              </div>

              {phase === 'picking' && (
                <div className="rounded-xl bg-[#24131D] border border-[#D4AF37]/40 p-3.5 text-center space-y-1">
                  <p className="text-xs font-bold text-[#F3D57C]">
                    請親手點選發光蓋牌（第 {revealedCount + 1} / 5 顆：{STEP_LABELS[revealedCount]}）
                  </p>
                  <p className="text-[11px] text-zinc-300">
                    翻牌順序：中 → 左 → 右 → 上 → 下，五顆全開即刻解卦
                  </p>
                </div>
              )}

              {phase === 'result' && analysis && (
                <div className="space-y-4">
                  {/* Score + Color Legend + Calculation Rule */}
                  <div className="rounded-2xl bg-[#1E141C] border border-[#C81E3A]/45 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-zinc-300">
                          我方為
                          <span
                            className={`font-bold mx-1 ${
                              analysis.mySideIsRed ? 'text-[#FF8CA6]' : 'text-white'
                            }`}
                          >
                            {analysis.mySideIsRed ? '紅方' : '黑方'}
                          </span>
                          （以中央「{analysis.pieces[0].character}」為準）
                        </p>
                        <p className="text-sm font-black text-[#F3D57C] mt-1">
                          {describeBalanceOutcome(analysis.gains, analysis.losses, 'overall').shortTag}
                        </p>
                      </div>
                    </div>

                    {/* Color Legend */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] pt-2 border-t border-white/10">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#C81E3A]/20 text-[#FF9BB0] border border-[#C81E3A]/40">
                        ● 紅棋：{analysis.mySideIsRed ? '我方（帥仕相俥傌炮兵）' : '外在／對方'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-zinc-200 border border-white/20">
                        ● 黑棋：{analysis.mySideIsRed ? '外在／對方' : '我方（將士象車馬包卒）'}
                      </span>
                    </div>

                    <p className="text-[11px] text-zinc-300 leading-relaxed">
                      算法說明：我方棋子能吃掉敵方計「收穫」、被敵方吃掉計「付出」（大吃小、兵卒吃將帥）。收穫＞付出代表順勢有回報；付出＞收穫代表容易白忙或須先談清條件。
                    </p>
                  </div>

                  {/* Clean Formation Name Badges ONLY */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#F3D57C]">本卦格局</p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.formations.length === 0 ? (
                        <span className="text-xs px-3 py-1 rounded-full bg-white/8 border border-white/15 text-zinc-200">
                          穩健平局
                        </span>
                      ) : (
                        Array.from(
                          new Set(analysis.formations.map((f) => normalizeFormationName(f.name)))
                        ).map((fname) => (
                          <span
                            key={fname}
                            className="text-xs px-3 py-1 rounded-full bg-[#C81E3A]/25 border border-[#C81E3A]/50 text-[#FFD0DB] font-bold"
                          >
                            ✦ {fname}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  {/* 3-Layer Deep Reading: Direct Verdict First → Iceberg → Remedies */}
                  {aiLoading ? (
                    <div className="rounded-2xl bg-[#1A141E] border border-[#D4AF37]/35 p-6 text-center space-y-2.5">
                      <Sparkles className="w-6 h-6 text-[#F3D57C] mx-auto animate-pulse" />
                      <p className="font-serif-tc text-sm font-bold text-[#F3D57C]">
                        天心仙姑正在針對你的問題親批結論…
                      </p>
                      <p className="text-[11px] text-zinc-300">
                        正在結合五顆棋象與格局給出明確結論、時機與破解之法
                      </p>
                    </div>
                  ) : (
                    activeReading && (
                      <div className="space-y-3">
                        {/* Layer 1: Direct Conclusion + Situation */}
                        <div className="rounded-2xl bg-[#1A141E] border border-[#D4AF37]/35 p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#F3D57C]">
                              ✦ 天心仙姑直斷結論與現況
                            </p>
                            {aiPowered && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#F3D57C] font-bold">
                                AI 親批
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-black text-[#FF9BB0] leading-snug">
                            {activeReading.situationHeadline}
                          </p>
                          <div className="space-y-2">
                            {activeReading.situationParagraphs.map((para, idx) => (
                              <p
                                key={idx}
                                className={`text-xs leading-[1.8] ${
                                  idx === 0
                                    ? 'text-white font-medium bg-black/30 rounded-xl p-3 border border-[#D4AF37]/25'
                                    : 'text-zinc-200'
                                }`}
                              >
                                {para}
                              </p>
                            ))}
                          </div>
                        </div>

                        {/* Layer 2: Iceberg */}
                        <div className="rounded-2xl bg-gradient-to-b from-[#16192B] to-[#11121D] border border-sky-400/35 p-4 space-y-2">
                          <p className="text-xs font-bold text-sky-300">
                            🧊 {activeReading.icebergTitle}
                          </p>
                          <div className="space-y-2">
                            {activeReading.icebergParagraphs.map((para, idx) => (
                              <p key={idx} className="text-xs text-zinc-100 leading-[1.8]">
                                {para}
                              </p>
                            ))}
                          </div>
                        </div>

                        {/* Layer 3: Remedies */}
                        <div className="rounded-2xl bg-gradient-to-b from-[#2A1019] to-[#160F15] border border-[#C81E3A]/45 p-4 space-y-2.5">
                          <p className="text-xs font-bold text-[#F3D57C]">
                            🗡️ 天心破解之法（對準冰山根源拆局）
                          </p>
                          <div className="space-y-2.5">
                            {activeReading.remedySteps.map((st, idx) => (
                              <div
                                key={idx}
                                className="rounded-xl bg-black/35 border border-white/12 p-3 space-y-1"
                              >
                                <p className="text-[11px] font-bold text-[#FF9BB0]">
                                  {st.stepLabel}
                                </p>
                                <p className="text-xs text-zinc-100 leading-[1.75]">{st.text}</p>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Entry Point B: Quick Chess Review Form (+3 Quick Chess Tickets on approval) */}
                        {onLineLogin && (
                          <ReviewFormCard
                            compact
                            lineUser={lineUser}
                            onLineLogin={onLineLogin}
                            sourceType="quick_chess"
                            sourceId={currentId || `quick_${Date.now()}`}
                            dayMasterTag={`象棋單卦 × ${
                              analysis.formations[0]?.name || `中央${analysis.pieces[0].character}`
                            }`}
                            defaultName={lineUser?.displayName}
                          />
                        )}

                        <a
                          href="https://lin.ee/Y32sNpjt"
                          target="_blank"
                          rel="noreferrer"
                          className="w-full py-3 rounded-xl bg-[#06C755]/20 border border-[#06C755]/50 text-[#7CF0A6] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#06C755]/30 transition"
                        >
                          想深入了解卦象？加入天心仙姑 LINE 官方帳號{' '}
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fixed Bottom Action Bar (Always visible in Result phase without scrolling!) */}
        {phase === 'result' && analysis && (
          <div className="shrink-0 px-4 py-3 bg-[#19131C] border-t border-white/12 space-y-2">
            {confirmRedraw ? (
              <div className="flex items-center justify-between gap-2 bg-black/45 border border-[#C81E3A]/50 rounded-xl px-3 py-2">
                <span className="text-xs text-zinc-100 font-medium">
                  確定清空目前卦象、重新抽一卦？
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmRedraw(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 text-zinc-200 text-xs font-medium"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmRedraw(false);
                      setPhase('setup');
                      setTopic('');
                      setIsBookmarked(false);
                      setIsHidden(false);
                      setSaveHint(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#C81E3A] text-white text-xs font-bold"
                  >
                    確定重抽
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleToggleBookmark}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
                    isBookmarked
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37]/60 text-[#F3D57C]'
                      : 'bg-white/8 border-white/15 text-zinc-300 hover:border-[#D4AF37]/50 hover:text-white'
                  }`}
                >
                  {isBookmarked ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5 shrink-0" /> 已收藏
                    </>
                  ) : isHidden ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 shrink-0" /> 已隱藏
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5 shrink-0" /> 收藏
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadResultImage}
                  className="py-2.5 px-2 rounded-xl bg-white/8 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-white/15 transition"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" /> 下載結果圖
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmRedraw(true)}
                  className="py-2.5 px-2 rounded-xl bg-[#C81E3A]/25 border border-[#C81E3A]/50 text-[#FFB4C4] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#C81E3A]/40 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" /> 重抽
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        open={confirmDeleteBookmark}
        variant="neutral"
        title="確認從收藏庫隱藏此單卦紀錄"
        confirmLabel="確定隱藏"
        targetSummary={`♟️ ${topic.trim() || '即時象棋單卦'}`}
        targetSubtext={createdAt ? `占卜時間：${createdAt.slice(0, 10).replace(/-/g, '/')}` : undefined}
        consequence="隱藏後只會從收藏庫主清單收起，不會刪除您的卦象資料；隨時可在收藏庫下方「已隱藏項目」恢復顯示。"
        onCancel={() => setConfirmDeleteBookmark(false)}
        onConfirm={() => {
          onUnsaved?.(currentId);
          setIsBookmarked(false);
          setIsHidden(true);
          setConfirmDeleteBookmark(false);
          showTempHint('✓ 已隱藏此筆單卦紀錄（可於收藏庫下方隨時恢復）');
        }}
      />
    </div>
  );
};
