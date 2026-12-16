import React, { useMemo, useState } from 'react';
import { BookOpen, Search, Star, X } from 'lucide-react';
import { GLOSSARY_ENTRIES, GLOSSARY_MAP } from '../data/glossary';

interface GlossaryDrawerProps {
  open: boolean;
  initialTerm: string | null;
  contextTerms: string[];
  onClose: () => void;
}

export const GlossaryDrawer: React.FC<GlossaryDrawerProps> = ({
  open,
  initialTerm,
  contextTerms,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedTerm, setSelectedTerm] = useState<string | null>(initialTerm);
  const [showSurvey, setShowSurvey] = useState(false);
  const [rating, setRating] = useState(0);

  React.useEffect(() => {
    if (open) {
      setSelectedTerm(initialTerm);
      setQuery('');
      setShowSurvey(false);
    }
  }, [open, initialTerm]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return GLOSSARY_ENTRIES;
    return GLOSSARY_ENTRIES.filter(
      (e) =>
        e.term.includes(q) ||
        e.shortTag.includes(q) ||
        e.category.includes(q) ||
        e.explanation.includes(q)
    );
  }, [query]);

  if (!open) return null;

  const activeEntry = selectedTerm ? GLOSSARY_MAP[selectedTerm] : null;

  const handleRequestClose = () => {
    if (selectedTerm && !showSurvey && rating === 0) {
      setShowSurvey(true);
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-[430px] max-h-[82vh] flex flex-col rounded-t-3xl bg-[#131217] border-t border-[#D4AF37]/30 shadow-2xl overflow-hidden">
        {/* Handle & Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="font-serif-tc text-base font-bold text-[#F5EFE6]">天心命理辭典</h3>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#C81E3A]/20 text-[#FF8CA6]">
              {GLOSSARY_ENTRIES.length} 條白話解
            </span>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition"
            aria-label="關閉辭典"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {showSurvey ? (
          <div className="p-6 text-center space-y-4">
            <p className="text-sm text-[#D4AF37] font-medium">仙姑小調查</p>
            <h4 className="font-serif-tc text-lg font-bold text-white">剛才的術語白話解說有幫到你嗎？</h4>
            <div className="flex justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => {
                    setRating(star);
                    setTimeout(onClose, 380);
                  }}
                  className="p-1.5 transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= rating ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-zinc-600'
                    }`}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-zinc-400 hover:text-zinc-200 underline"
            >
              先跳過，直接回到命盤
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* Search input */}
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.trim()) setSelectedTerm(null);
                }}
                placeholder="搜尋術語，例如：七殺、用神、桃花、夫妻宮…"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C81E3A]"
              />
            </div>

            {/* Contextual chips */}
            {contextTerms.length > 0 && !query && (
              <div>
                <p className="text-[11px] text-zinc-400 mb-2">本頁常見術語</p>
                <div className="flex flex-wrap gap-1.5">
                  {contextTerms.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSelectedTerm(t)}
                      className={`px-2.5 py-1 rounded-full text-xs transition ${
                        selectedTerm === t
                          ? 'bg-[#C81E3A] text-white font-medium'
                          : 'bg-white/5 text-zinc-300 border border-white/10 hover:border-[#D4AF37]/50'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Selected Term Detail Card */}
            {activeEntry && (
              <div className="rounded-2xl p-4 bg-gradient-to-br from-[#231018] to-[#16131A] border border-[#C81E3A]/45 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-serif-tc text-2xl font-black text-white">
                      {activeEntry.term}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#D4AF37]/15 text-[#E8C96D] border border-[#D4AF37]/30">
                      {activeEntry.category}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTerm(null)}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    查看全部
                  </button>
                </div>
                <p className="text-xs font-semibold text-[#FF8CA6]">{activeEntry.shortTag}</p>
                <div className="rounded-xl bg-black/35 px-3 py-2.5 border border-white/5">
                  <p className="text-xs text-zinc-400 mb-0.5">一句白話比喻</p>
                  <p className="text-sm text-[#F7F1E8] font-medium">{activeEntry.metaphor}</p>
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">{activeEntry.explanation}</p>
                <div className="pt-2 border-t border-white/10 flex items-start gap-2">
                  <span className="shrink-0 text-[11px] px-1.5 py-0.5 rounded bg-[#C81E3A] text-white font-bold">
                    仙姑說
                  </span>
                  <p className="text-xs text-[#E8C96D] leading-relaxed">{activeEntry.xianguTip}</p>
                </div>
              </div>
            )}

            {/* List of entries */}
            <div className="space-y-2 pb-4">
              <p className="text-[11px] text-zinc-400">
                {query ? `搜尋結果（${filtered.length}）` : '全部術語索引'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {filtered.map((entry) => (
                  <button
                    key={entry.term}
                    type="button"
                    onClick={() => setSelectedTerm(entry.term)}
                    className={`text-left p-3 rounded-xl border transition ${
                      selectedTerm === entry.term
                        ? 'bg-[#C81E3A]/20 border-[#C81E3A] text-white'
                        : 'bg-white/[0.03] border-white/10 hover:border-white/25 text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif-tc font-bold text-sm">{entry.term}</span>
                      <span className="text-[10px] text-zinc-400">{entry.category}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">{entry.shortTag}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
