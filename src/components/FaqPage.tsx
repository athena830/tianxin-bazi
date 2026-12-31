import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, HelpCircle } from 'lucide-react';
import {
  FAQ_CATEGORIES,
  getAllFaqItems,
  getFaqByIds,
  type FaqCategoryId,
  type FaqItem,
} from '../data/faqData';
import { SiteFooter, type LegalRoute } from './SiteFooter';

interface FaqPageProps {
  onBack: () => void;
  onNavigateLegal: (route: LegalRoute) => void;
}

export const FaqPage: React.FC<FaqPageProps> = ({ onBack, onNavigateLegal }) => {
  const allItems = useMemo(() => getAllFaqItems(), []);
  const [activeCat, setActiveCat] = useState<FaqCategoryId | 'all'>('all');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const [highlightId, setHighlightId] = useState<string>('');

  // Auto-expand and scroll to #anchor (e.g. /faq#transfer-fill or /faq#cat-love)
  useEffect(() => {
    const applyHash = () => {
      const rawHash = window.location.hash.replace(/^#/, '').trim();
      if (!rawHash) return;
      if (rawHash.startsWith('cat-')) {
        const cat = rawHash.slice(4) as FaqCategoryId;
        if (FAQ_CATEGORIES.some((c) => c.id === cat)) {
          setActiveCat(cat);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      const matched = allItems.find((i) => i.id === rawHash);
      if (matched) {
        setActiveCat('all');
        setOpenIds((prev) => ({ ...prev, [matched.id]: true }));
        setHighlightId(matched.id);
        setTimeout(() => {
          const el = document.getElementById(matched.id);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [allItems]);

  // Inject FAQPage JSON-LD matching visible text cleanly
  useEffect(() => {
    const scriptId = 'tx-faq-jsonld';
    const existing = document.getElementById(scriptId);
    if (existing) existing.remove();
    const script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: allItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [allItems]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const visibleCategories =
    activeCat === 'all'
      ? FAQ_CATEGORIES
      : FAQ_CATEGORIES.filter((c) => c.id === activeCat);

  return (
    <div className="min-h-screen bg-[#08070B] text-[#F2EDE6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto px-4 pt-5 pb-10 flex-1 space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-[#F3D57C] transition"
        >
          <ArrowLeft className="w-4 h-4" /> 返回天心仙姑
        </button>

        <header className="space-y-1.5">
          <p className="text-[11px] font-bold tracking-widest text-[#D4AF37] uppercase flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" /> FAQ
          </p>
          <h1 className="font-serif-tc text-2xl font-black text-white">常見問題</h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            購買前與購買後的常見疑問都在這裡；點擊問題即可展開答案，價格一律以最新收費說明為準。
          </p>
        </header>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="常見問題分類">
          <button
            type="button"
            role="tab"
            aria-selected={activeCat === 'all'}
            onClick={() => setActiveCat('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
              activeCat === 'all'
                ? 'bg-[#C81E3A] text-white border-[#F3D57C]/50'
                : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:border-white/25'
            }`}
          >
            全部 ({allItems.length})
          </button>
          {FAQ_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={activeCat === cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                activeCat === cat.id
                  ? 'bg-[#C81E3A] text-white border-[#F3D57C]/50'
                  : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:border-white/25'
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>

        {/* Categories & Accordions */}
        <div className="space-y-5">
          {visibleCategories.map((cat) => {
            const catItems = allItems.filter((i) => i.category === cat.id);
            return (
              <section key={cat.id} id={`cat-${cat.id}`} className="space-y-2.5">
                <h2 className="text-sm font-black text-[#F3D57C] flex items-center gap-2">
                  <span className="w-1 h-4 rounded-full bg-[#C81E3A]" aria-hidden="true" />
                  {cat.label}
                </h2>
                <div className="space-y-2">
                  {catItems.map((item) => {
                    const isOpen = Boolean(openIds[item.id]);
                    const isHighlighted = highlightId === item.id;
                    return (
                      <div
                        key={item.id}
                        id={item.id}
                        className={`rounded-2xl bg-[#14111C] border transition overflow-hidden ${
                          isHighlighted
                            ? 'border-[#FFE184] ring-2 ring-[#FFE184]/40'
                            : 'border-white/10'
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={`faq-panel-${item.id}`}
                          onClick={() => toggleItem(item.id)}
                          className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-white/[0.03] transition"
                        >
                          <span className="text-[13px] font-bold text-white leading-snug">
                            Q：{item.question}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#F3D57C] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div
                            id={`faq-panel-${item.id}`}
                            className="px-4 pb-4 pt-1 border-t border-white/8 text-xs text-zinc-200 leading-relaxed whitespace-pre-line"
                          >
                            {item.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Helpful Footer Links */}
        <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 text-xs text-zinc-300 space-y-2">
          <p className="font-bold text-[#F3D57C]">還有其他問題嗎？</p>
          <p className="leading-relaxed">
            可查看{' '}
            <button
              type="button"
              onClick={() => onNavigateLegal('pricing')}
              className="text-[#FFE184] underline font-bold"
            >
              收費說明
            </button>
            、
            <button
              type="button"
              onClick={() => onNavigateLegal('terms')}
              className="text-[#FFE184] underline font-bold"
            >
              使用條款
            </button>
            、
            <button
              type="button"
              onClick={() => onNavigateLegal('privacy')}
              className="text-[#FFE184] underline font-bold"
            >
              隱私權政策
            </button>
            ，或直接來信{' '}
            <a href="mailto:yurain9283@gmail.com" className="text-[#FFE184] underline">
              yurain9283@gmail.com
            </a>
            。
          </p>
        </div>
      </div>

      <SiteFooter onNavigateLegal={onNavigateLegal} />
    </div>
  );
};

// ==================== Reusable Product-Bottom FAQ Section (Same Source of Truth) ====================
interface ProductFaqSectionProps {
  title?: string;
  itemIds: string[];
  categoryAnchor?: FaqCategoryId;
  onOpenFaq?: (hash?: string) => void;
}

export const ProductFaqSection: React.FC<ProductFaqSectionProps> = ({
  title = '常見問題',
  itemIds,
  categoryAnchor,
  onOpenFaq,
}) => {
  const items: FaqItem[] = useMemo(() => getFaqByIds(itemIds), [itemIds]);
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  if (items.length === 0) return null;

  const faqHref = categoryAnchor ? `/faq#cat-${categoryAnchor}` : '/faq';

  return (
    <section className="rounded-2xl bg-[#13101B] border border-[#D4AF37]/25 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-black text-[#F3D57C] flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5" /> {title}
        </h3>
        <a
          href={faqHref}
          onClick={(e) => {
            if (onOpenFaq) {
              e.preventDefault();
              onOpenFaq(categoryAnchor ? `cat-${categoryAnchor}` : undefined);
            }
          }}
          className="text-[11px] font-bold text-[#FF9BB0] hover:underline"
        >
          看全部常見問題 ›
        </a>
      </div>

      <div className="space-y-1.5">
        {items.map((item) => {
          const isOpen = Boolean(openIds[item.id]);
          return (
            <div
              key={item.id}
              className="rounded-xl bg-black/35 border border-white/10 overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.03] transition"
              >
                <span className="text-xs font-bold text-zinc-100 leading-snug">{item.question}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#F3D57C] shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-3 pb-3 pt-1 border-t border-white/8 text-[11px] text-zinc-300 leading-relaxed">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
