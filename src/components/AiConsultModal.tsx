import React, { useState } from 'react';
import { KeyRound, Send, Sparkles, X } from 'lucide-react';
import type { GeneratedReport } from '../types/bazi';
import { askTianxinXiangu, getSavedGeminiKey, saveGeminiKey } from '../lib/aiConsult';

interface AiConsultModalProps {
  open: boolean;
  report: GeneratedReport;
  onClose: () => void;
}

interface ChatMessage {
  role: 'xiangu' | 'user';
  text: string;
  source?: 'gemini' | 'engine';
}

const SUGGESTED_QUESTIONS = [
  '我今年適不適合換工作或自己出來做？',
  '我的正緣大概什麼時候會出現？要注意什麼雷？',
  '這兩年怎麼做財運最容易翻倍？',
  '我現在走的大運，最該避開哪件事？',
];

export const AiConsultModal: React.FC<AiConsultModalProps> = ({ open, report, onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'xiangu',
      text: `${report.input.name}，終身命盤看完了還有哪裡不甘心？這張「免費提問券」仙姑給你開特例——把你最卡關的那件事直接丟過來問吧。`,
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [apiKey, setApiKey] = useState(() => getSavedGeminiKey());
  const [keySavedToast, setKeySavedToast] = useState(false);

  if (!open) return null;

  const handleSend = async (qText?: string) => {
    const text = (qText ?? inputText).trim();
    if (!text || loading) return;
    setInputText('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);
    try {
      const res = await askTianxinXiangu(text, report, apiKey);
      setMessages((prev) => [...prev, { role: 'xiangu', text: res.reply, source: res.source }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-[430px] h-[86vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#111015] border border-[#D4AF37]/30 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 bg-[#181219] border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/ch1-essence.jpg"
              alt="天心仙姑"
              className="w-9 h-9 rounded-full object-cover border border-[#D4AF37]/60"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-serif-tc text-sm font-bold text-white">天心仙姑・壇前追問</h3>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#C81E3A]/30 text-[#FF8CA6]">
                  {apiKey ? 'Gemini Live' : '命理引擎'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                已載入 {report.chart.dayMaster}
                {report.chart.dayMasterWuxing}日主（{report.chart.strength}）命盤
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowKeyConfig((v) => !v)}
              title="設定 Gemini API Key"
              className={`p-2 rounded-full transition ${
                apiKey ? 'text-[#D4AF37] bg-[#D4AF37]/15' : 'text-zinc-400 hover:text-white hover:bg-white/10'
              }`}
            >
              <KeyRound className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Optional Gemini API Key panel */}
        {showKeyConfig && (
          <div className="px-4 py-3 bg-[#1B1520] border-b border-[#D4AF37]/25 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#E8C96D] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> 選配：填入 Gemini API Key 開啟即時 AI 批命
              </p>
              {keySavedToast && <span className="text-[11px] text-emerald-400">已儲存！</span>}
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy...（留空則使用內建八字規則引擎）"
                className="flex-1 px-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                onClick={() => {
                  saveGeminiKey(apiKey);
                  setKeySavedToast(true);
                  setTimeout(() => setKeySavedToast(false), 1800);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-black text-xs font-bold hover:bg-[#e5c252]"
              >
                儲存
              </button>
            </div>
            <p className="text-[10px] text-zinc-400">
              金鑰僅儲存在你的瀏覽器 localStorage，直接向 Google Gemini API 請求。
            </p>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start items-start gap-2.5'}`}
            >
              {m.role === 'xiangu' && (
                <img
                  src="/images/ch1-essence.jpg"
                  alt="仙姑"
                  className="w-7 h-7 rounded-full object-cover border border-[#C81E3A]/60 shrink-0 mt-1"
                />
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[#C81E3A] text-white rounded-tr-sm'
                    : 'bg-[#1D1A22] border border-white/10 text-[#F2EDE6] rounded-tl-sm'
                }`}
              >
                {m.text}
                {m.source === 'gemini' && (
                  <p className="text-[10px] text-[#D4AF37] mt-1.5">✦ Gemini 即時批命</p>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#E8C96D] pl-9 animate-pulse">
              <Sparkles className="w-3.5 h-3.5" /> 天心仙姑正在起卦翻盤…
            </div>
          )}

          {/* Suggested questions */}
          {messages.length <= 2 && !loading && (
            <div className="pt-2 space-y-2">
              <p className="text-[11px] text-zinc-400">善信常問：</p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="text-left text-xs px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-zinc-200 hover:border-[#C81E3A] hover:bg-[#C81E3A]/15 transition"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 bg-[#15131A] border-t border-white/10 flex items-center gap-2"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="輸入你想追問感情、財運或事業的問題…"
            className="flex-1 px-3.5 py-2.5 rounded-full bg-white/5 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C81E3A]"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || loading}
            className="w-10 h-10 rounded-full bg-[#C81E3A] text-white flex items-center justify-center disabled:opacity-40 hover:bg-[#df2645] transition shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
