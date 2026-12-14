import React, { useState } from 'react';
import { RotateCcw, Sparkles, X } from 'lucide-react';

interface JiaobeiModalProps {
  open: boolean;
  onClose: () => void;
}

type CupOutcome = {
  type: '聖杯' | '笑杯' | '陰杯';
  subtitle: string;
  color: string;
  leftUp: boolean;
  rightUp: boolean;
  message: string;
};

const OUTCOMES: CupOutcome[] = [
  {
    type: '聖杯',
    subtitle: '一正一反・神明應允大吉',
    color: 'text-[#F3D57C]',
    leftUp: true,
    rightUp: false,
    message: '天心仙姑准了！你心裡想的那件事方向沒錯，別再左顧右盼，趁著這股氣勢直接往前推就對了。',
  },
  {
    type: '笑杯',
    subtitle: '兩面皆平・仙姑笑而不語',
    color: 'text-[#FF9BB0]',
    leftUp: true,
    rightUp: true,
    message: '你自己心裡早就有答案，只是還想聽仙姑哄你一句對吧？把條件想清楚、別貪心，答案自然明朗。',
  },
  {
    type: '陰杯',
    subtitle: '兩面皆凸・時機未到先緩',
    color: 'text-zinc-300',
    leftUp: false,
    rightUp: false,
    message: '先踩煞車！這件事現在硬衝容易吃暗虧，不是不行，是火候還沒到。先把底牌捏穩，過幾天再看。',
  },
];

export const JiaobeiModal: React.FC<JiaobeiModalProps> = ({ open, onClose }) => {
  const [question, setQuestion] = useState('');
  const [tossing, setTossing] = useState(false);
  const [result, setResult] = useState<CupOutcome | null>(null);

  if (!open) return null;

  const handleToss = () => {
    if (tossing) return;
    setTossing(true);
    setResult(null);
    setTimeout(() => {
      // Traditional probability: 50% 聖杯, 25% 笑杯, 25% 陰杯
      const r = Math.random();
      const pick = r < 0.5 ? OUTCOMES[0] : r < 0.75 ? OUTCOMES[1] : OUTCOMES[2];
      setResult(pick);
      setTossing(false);
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[400px] rounded-3xl bg-gradient-to-b from-[#1B1015] to-[#0D0B10] border border-[#D4AF37]/35 p-5 shadow-2xl space-y-5 relative overflow-hidden">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-1 pt-1">
          <p className="text-[11px] tracking-[0.2em] text-[#D4AF37] uppercase">Taiwan Shrine Ritual</p>
          <h3 className="font-serif-tc text-xl font-black text-white">台灣玄壇・擲聖杯請示</h3>
          <p className="text-xs text-zinc-400">心中默念一件二選一的小事，向天心仙姑求個指示</p>
        </div>

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="（選填）例如：這週該不該主動密他？"
          className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C81E3A]"
        />

        {/* Moon blocks visual */}
        <div className="h-36 rounded-2xl bg-black/40 border border-white/5 flex items-center justify-center gap-6 relative">
          {tossing ? (
            <div className="flex gap-6 animate-bounce">
              <div className="w-16 h-9 rounded-full bg-gradient-to-br from-[#D9233E] to-[#7A0C1E] border border-[#FF7A90]/40 rotate-[-25deg] shadow-lg" />
              <div className="w-16 h-9 rounded-full bg-gradient-to-br from-[#D9233E] to-[#7A0C1E] border border-[#FF7A90]/40 rotate-[25deg] shadow-lg" />
            </div>
          ) : result ? (
            <div className="flex flex-col items-center gap-3">
              <div className="flex gap-6">
                <div
                  className={`w-16 h-9 rounded-full border shadow-lg transition-all rotate-[-18deg] flex items-center justify-center text-[10px] font-bold ${
                    result.leftUp
                      ? 'bg-gradient-to-br from-[#F4B8A8] to-[#C84B31] border-[#FFD3C4] text-[#450A0A]'
                      : 'bg-gradient-to-br from-[#C81E3A] to-[#680A1A] border-[#FF6B81]/50 text-[#FFD6DF]'
                  }`}
                >
                  {result.leftUp ? '平' : '凸'}
                </div>
                <div
                  className={`w-16 h-9 rounded-full border shadow-lg transition-all rotate-[18deg] flex items-center justify-center text-[10px] font-bold ${
                    result.rightUp
                      ? 'bg-gradient-to-br from-[#F4B8A8] to-[#C84B31] border-[#FFD3C4] text-[#450A0A]'
                      : 'bg-gradient-to-br from-[#C81E3A] to-[#680A1A] border-[#FF6B81]/50 text-[#FFD6DF]'
                  }`}
                >
                  {result.rightUp ? '平' : '凸'}
                </div>
              </div>
              <div className="text-center">
                <p className={`font-serif-tc text-2xl font-black ${result.color}`}>{result.type}</p>
                <p className="text-[11px] text-zinc-400">{result.subtitle}</p>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-2">
              <div className="flex justify-center gap-4 opacity-90">
                <div className="w-14 h-8 rounded-full bg-gradient-to-br from-[#C81E3A] to-[#680A1A] border border-[#D4AF37]/40 rotate-[-15deg]" />
                <div className="w-14 h-8 rounded-full bg-gradient-to-br from-[#C81E3A] to-[#680A1A] border border-[#D4AF37]/40 rotate-[15deg]" />
              </div>
              <p className="text-xs text-zinc-400">點擊下方按鈕擲筊請示</p>
            </div>
          )}
        </div>

        {result && (
          <div className="rounded-xl bg-[#1A1318] border border-[#D4AF37]/25 p-3.5 space-y-1">
            <p className="text-[11px] text-[#E8C96D] font-bold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> 天心仙姑解筊
            </p>
            <p className="text-sm text-zinc-200 leading-relaxed">{result.message}</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleToss}
          disabled={tossing}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-bold text-sm shadow-lg crimson-glow hover:brightness-110 active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {tossing ? (
            '筊杯落地中…'
          ) : result ? (
            <>
              <RotateCcw className="w-4 h-4" /> 再擲一次
            </>
          ) : (
            '🙏 誠心擲筊請示'
          )}
        </button>
      </div>
    </div>
  );
};
