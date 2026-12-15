import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Home,
  LayoutGrid,
  Share2,
  X,
} from 'lucide-react';
import type { GeneratedReport, ReportChapter, ReportSection } from '../types/bazi';
import { BaziChartCard } from './BaziChartCard';
import { ChessLifeChartCard } from './ChessLifeChartCard';
import { GlossaryDrawer } from './GlossaryDrawer';
import { GlossaryText } from './GlossaryText';

interface ReportReaderProps {
  report: GeneratedReport;
  onBackHome: () => void;
  onOpenLibrary: () => void;
}

type ReaderPage =
  | { kind: 'cover'; label: string; chapterNum: number }
  | { kind: 'chapter_intro'; label: string; chapterNum: number; chapter: ReportChapter }
  | { kind: 'section'; label: string; chapterNum: number; section: ReportSection }
  | { kind: 'summary'; label: string; chapterNum: number };

export const ReportReader: React.FC<ReportReaderProps> = ({
  report,
  onBackHome,
  onOpenLibrary,
}) => {
  const [showSplash, setShowSplash] = useState(true);
  const [pageIndex, setPageIndex] = useState(0);
  const [tocOpen, setTocOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [glossaryTerm, setGlossaryTerm] = useState<string | null>(null);
  const [showGlossaryTip, setShowGlossaryTip] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const pages: ReaderPage[] = useMemo(() => {
    const list: ReaderPage[] = [{ kind: 'cover', label: '命書封面', chapterNum: 0 }];
    for (const ch of report.chapters) {
      list.push({ kind: 'chapter_intro', label: `${ch.badge}扉頁`, chapterNum: ch.chapterNum, chapter: ch });
      for (const sec of ch.sections) {
        list.push({
          kind: 'section',
          label: `${ch.chapterNum}-${sec.sectionNum} ${sec.title}`,
          chapterNum: ch.chapterNum,
          section: sec,
        });
      }
    }
    list.push({ kind: 'summary', label: '報告摘要', chapterNum: 5 });
    return list;
  }, [report]);

  const currentPage = pages[pageIndex] || pages[0];

  const goToPage = (idx: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, idx));
    setPageIndex(clamped);
    setTocOpen(false);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openGlossaryWith = (term: string | null) => {
    setGlossaryTerm(term);
    setGlossaryOpen(true);
    setShowGlossaryTip(false);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const handleDownloadSummary = () => {
    const lines = [
      `【天心仙姑・真言八字命書摘要】`,
      `善信：${report.input.name}（${report.input.gender === 'female' ? '女' : '男'}）`,
      `生辰：${report.chart.solarDateStr} / ${report.chart.lunarDateStr}`,
      `四柱：${report.chart.pillars.year.gan}${report.chart.pillars.year.zhi}年 ${report.chart.pillars.month.gan}${report.chart.pillars.month.zhi}月 ${report.chart.pillars.day.gan}${report.chart.pillars.day.zhi}日 ${report.chart.pillars.hour.gan}${report.chart.pillars.hour.zhi}時`,
      `日主：${report.chart.dayMaster}${report.chart.dayMasterWuxing}（${report.chart.strength}）｜主格：${report.chart.dominantTenGod}`,
      `喜用神：${report.chart.favorableElements.join('、')}｜忌神：${report.chart.unfavorableElements.join('、')}`,
      ``,
      ...report.chapters.map(
        (c) => `${c.badge}｜${c.title}\n• ${c.summaryCard.headline}\n• ${c.summaryCard.takeaway}\n`
      ),
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `天心仙姑命書摘要_${report.input.name}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已下載各章摘要檔案！');
  };

  const handleShare = async () => {
    const shareText = `我在「天心仙姑 八字」測出是【${report.chart.dayMaster}${report.chart.dayMasterWuxing}日主・${report.chart.dominantTenGod}主格】，喜用神是「${report.chart.favorableElements.join('、')}」，點破得太準了！`;
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('已複製命書精華文案，快去分享吧！');
    } catch {
      showToast('分享文案已準備好');
    }
  };

  // Ritual Splash Overlay
  if (showSplash) {
    return (
      <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#070609] relative flex flex-col items-center justify-center px-8 text-center overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(200,30,58,0.28),transparent_60%)]" />
        <button
          type="button"
          onClick={() => setShowSplash(false)}
          className="absolute top-6 right-5 text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-full border border-white/15 bg-black/40 z-10"
        >
          Skip ›
        </button>

        <div className="relative z-10 space-y-6 animate-float-slow">
          <div className="w-24 h-24 mx-auto rounded-full border-2 border-[#D4AF37]/60 bg-gradient-to-b from-[#2A0B14] to-[#0E090C] flex items-center justify-center shadow-[0_0_50px_rgba(200,30,58,0.45)]">
            <span className="font-serif-tc text-4xl font-black text-[#F3D57C]">天心</span>
          </div>
          <div className="space-y-2">
            <p className="text-[11px] tracking-[0.35em] text-[#D4AF37] uppercase">
              Tianxin Xiangu Sacred Bazi
            </p>
            <h1 className="font-serif-tc text-2xl font-black text-white">
              {report.input.name} 的真言命書已啟封
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {report.chart.dayMaster}
              {report.chart.dayMasterWuxing}日主 · {report.chart.dominantTenGod}主格 ·{' '}
              {report.chart.strength}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSplash(false)}
            className="px-8 py-3.5 rounded-full bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-bold text-sm crimson-glow hover:brightness-110 transition"
          >
            點擊掀開命書
          </button>
        </div>
      </div>
    );
  }

  const contextTerms = [
    '日主',
    report.chart.dayMaster,
    report.chart.dominantTenGod,
    report.chart.strength === '中和' ? '大運' : report.chart.strength,
    '用神',
    '忌神',
    '夫妻宮',
    ...report.chart.shenShaAll.slice(0, 3),
  ];

  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#0D0C10] flex flex-col relative shadow-2xl border-x border-white/5">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 h-14 px-4 bg-[#0D0C10]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="p-2 -ml-2 rounded-full text-zinc-300 hover:text-white hover:bg-white/10"
          title="回到首頁"
        >
          <Home className="w-5 h-5" />
        </button>

        <div className="text-center">
          <p className="font-serif-tc text-sm font-bold text-white leading-tight">
            天心仙姑・真言命書
          </p>
          <p className="text-[10px] text-zinc-400">
            {pageIndex + 1} / {pages.length} · {currentPage.label}
          </p>
        </div>

        <div className="flex items-center gap-1 -mr-1">
          <button
            type="button"
            onClick={handleDownloadSummary}
            className="p-2 rounded-full text-zinc-300 hover:text-white hover:bg-white/10"
            title="下載摘要"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="p-2 rounded-full text-zinc-300 hover:text-white hover:bg-white/10"
            title="分享"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="h-0.5 w-full bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-[#C81E3A] to-[#D4AF37] transition-all duration-300"
          style={{ width: `${((pageIndex + 1) / pages.length) * 100}%` }}
        />
      </div>

      {/* Main Scrollable Page Body */}
      <main ref={scrollRef} className="flex-1 overflow-y-auto pb-28">
        {/* 1. FULL-BLEED COVER */}
        {currentPage.kind === 'cover' && (
          <div className="relative min-h-[78vh] flex flex-col justify-end overflow-hidden">
            <img
              src="/images/cover-xiangu.jpg"
              alt="天心仙姑封面"
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C10] via-[#0D0C10]/55 to-black/25" />

            <div className="relative z-10 px-6 pb-10 pt-36 space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C81E3A]/85 text-white text-xs font-bold tracking-wider">
                <span>✦ 專屬啟封命書</span>
                <span>·</span>
                <span>
                  {report.chart.dayMaster}
                  {report.chart.dayMasterWuxing}日主
                </span>
              </div>

              <h1 className="font-serif-tc text-3xl font-black text-white leading-snug drop-shadow-lg">
                天心仙姑
                <br />
                <span className="text-[#F3D57C]">暗黑玄壇・真言八字</span>
              </h1>

              <p className="text-sm text-zinc-200 leading-relaxed">
                「{report.input.name}，進了這道門就別裝鎮定。四柱八字已經排好，今天仙姑不說好聽話，只講能救你的真話。」
              </p>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => goToPage(1)}
                  className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-bold text-sm crimson-glow hover:brightness-110 transition"
                >
                  開始翻閱第一章 ›
                </button>
                <button
                  type="button"
                  onClick={() => setTocOpen(true)}
                  className="px-4 py-3.5 rounded-xl bg-black/60 border border-[#D4AF37]/40 text-[#F3D57C] text-sm font-medium"
                >
                  看目錄
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. CHAPTER INTRO SCROLL PAGE */}
        {currentPage.kind === 'chapter_intro' && (
          <div className="px-5 py-8 min-h-[75vh] flex flex-col justify-center">
            <div className="scroll-parchment rounded-3xl p-6 border border-[#D4AF37]/40 space-y-6 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-md bg-black/50 border border-[#D4AF37]/50 text-[#F3D57C] font-serif-tc text-xs font-bold tracking-widest">
                  {currentPage.chapter.badge}
                </span>
                <span className="text-[11px] text-[#FF9BB0]/80 tracking-widest">天心真言</span>
              </div>

              <div className="space-y-3">
                <h2 className="font-serif-tc text-2xl font-black text-white leading-snug">
                  {currentPage.chapter.title}
                </h2>
                <p className="text-sm text-[#F5DDD8] leading-relaxed italic border-l-2 border-[#D4AF37] pl-3">
                  {currentPage.chapter.hook}
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <p className="text-[11px] uppercase tracking-widest text-[#E8C96D]/80">
                  本章揭密重點
                </p>
                {currentPage.chapter.previewBullets.map((b, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-black/35 border border-white/10 px-3.5 py-2.5 space-y-0.5"
                  >
                    <span className="text-xs font-bold text-[#F3D57C]">{b.tag}</span>
                    <p className="text-xs text-zinc-200 leading-relaxed">{b.text}</p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => goToPage(pageIndex + 1)}
                className="w-full py-3 rounded-xl bg-white text-[#19090D] font-bold text-sm hover:bg-[#F3D57C] transition"
              >
                進入{currentPage.chapter.badge}內文 ›
              </button>
            </div>
          </div>
        )}

        {/* 3. SECTION READING PAGE */}
        {currentPage.kind === 'section' && (
          <article className="px-5 py-6 space-y-6">
            {/* Seal + Section Title */}
            <div className="space-y-2">
              <span className="inline-block px-2.5 py-0.5 rounded bg-[#C81E3A]/20 border border-[#C81E3A]/50 text-[#FF8CA6] text-[11px] font-bold">
                第 {currentPage.section.chapterNum} 章 · 第 {currentPage.section.sectionNum} 節
              </span>
              <h2 className="font-serif-tc text-xl font-black text-[#FFF5EE] leading-snug">
                {currentPage.section.title}
              </h2>
            </div>

            {/* Webtoon Illustration Panel + Speech Bubbles */}
            <div className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/25 shadow-xl bg-black">
              <img
                src={currentPage.section.image}
                alt={currentPage.section.title}
                className="w-full aspect-video object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

              {/* Manhwa speech bubble */}
              <div className="absolute bottom-3 left-3 right-3 space-y-1.5">
                <div className="inline-block max-w-[92%] rounded-2xl rounded-bl-sm bg-[#FFF9F2] text-[#140B0E] px-3.5 py-2 shadow-lg border-2 border-[#1A0D12]">
                  <p className="text-xs font-bold leading-snug">
                    「{currentPage.section.speechBubble}」
                  </p>
                </div>
                {currentPage.section.subBubble && (
                  <div>
                    <span className="inline-block rounded-full bg-black/75 border border-[#D4AF37]/40 px-2.5 py-0.5 text-[10px] text-[#F3D57C]">
                      ✦ {currentPage.section.subBubble}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Rich Content Blocks */}
            <div className="space-y-4">
              {currentPage.section.blocks.map((block, bIdx) => {
                if (block.type === 'bazi_chart') {
                  return (
                    <BaziChartCard
                      key={bIdx}
                      input={report.input}
                      chart={report.chart}
                      onSelectTerm={(t) => openGlossaryWith(t)}
                    />
                  );
                }

                if (block.type === 'chess_life_chart') {
                  return (
                    <ChessLifeChartCard
                      key={bIdx}
                      chart={report.chessLifeChart}
                      initialStage={block.initialStage ?? 0}
                    />
                  );
                }

                if (block.type === 'heading') {
                  return (
                    <h3
                      key={bIdx}
                      className="font-serif-tc text-base font-bold text-[#F3D57C] pt-2 border-l-3 border-[#C81E3A] pl-3"
                    >
                      <GlossaryText text={block.text} onSelectTerm={(t) => openGlossaryWith(t)} />
                    </h3>
                  );
                }

                if (block.type === 'paragraph') {
                  return (
                    <p
                      key={bIdx}
                      className="text-[15px] text-[#E6E0D8] leading-[1.85] tracking-wide"
                    >
                      <GlossaryText text={block.text} onSelectTerm={(t) => openGlossaryWith(t)} />
                    </p>
                  );
                }

                if (block.type === 'callout') {
                  const isGold = block.tone === 'gold';
                  const isIceberg = block.tone === 'iceberg';
                  return (
                    <div
                      key={bIdx}
                      className={`rounded-2xl p-4 border space-y-1.5 ${
                        isIceberg
                          ? 'bg-gradient-to-b from-[#151A2E] to-[#10121E] border-sky-400/35'
                          : isGold
                          ? 'bg-[#D4AF37]/10 border-[#D4AF37]/35'
                          : 'bg-[#C81E3A]/12 border-[#C81E3A]/40'
                      }`}
                    >
                      <p
                        className={`text-xs font-bold ${
                          isIceberg
                            ? 'text-sky-300'
                            : isGold
                            ? 'text-[#F3D57C]'
                            : 'text-[#FF8CA6]'
                        }`}
                      >
                        {isIceberg ? '' : '✦ '}
                        {block.label}
                      </p>
                      <p className="text-sm text-[#F5EFE6] leading-relaxed whitespace-pre-line">
                        <GlossaryText text={block.text} onSelectTerm={(t) => openGlossaryWith(t)} />
                      </p>
                    </div>
                  );
                }

                if (block.type === 'table') {
                  return (
                    <div
                      key={bIdx}
                      className="rounded-2xl overflow-hidden border border-[#D4AF37]/25 bg-[#15131A]"
                    >
                      {block.caption && (
                        <div className="px-3.5 py-2.5 bg-[#1E1722] border-b border-white/10 text-xs font-bold text-[#F3D57C]">
                          {block.caption}
                        </div>
                      )}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-white/[0.04] text-zinc-300 border-b border-white/10">
                              {block.headers.map((h, hi) => (
                                <th key={hi} className="px-3 py-2.5 font-bold whitespace-nowrap">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/10">
                            {block.rows.map((row, ri) => (
                              <tr key={ri} className="hover:bg-white/[0.02]">
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className={`px-3 py-2.5 align-top leading-relaxed whitespace-pre-line ${
                                      ci === 0
                                        ? 'font-bold text-[#F3D57C] whitespace-nowrap'
                                        : 'text-zinc-200'
                                    }`}
                                  >
                                    <GlossaryText
                                      text={cell}
                                      onSelectTerm={(t) => openGlossaryWith(t)}
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                }

                return null;
              })}
            </div>

            {/* Bottom Next Page Nudge */}
            <div className="pt-4">
              <button
                type="button"
                onClick={() => goToPage(pageIndex + 1)}
                className="w-full py-3.5 rounded-xl bg-white/5 border border-white/15 text-sm font-bold text-white hover:border-[#C81E3A] hover:bg-[#C81E3A]/15 transition flex items-center justify-center gap-1"
              >
                前往下一頁：{pages[pageIndex + 1]?.label} <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </article>
        )}

        {/* 4. END-OF-REPORT SUMMARY & RETENTION FUNNEL */}
        {currentPage.kind === 'summary' && (
          <div className="px-5 py-6 space-y-6">
            {/* Hero Summary Banner */}
            <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/35">
              <img
                src="/images/ch4-destiny.jpg"
                alt="報告摘要"
                className="w-full h-44 object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C10] via-[#0D0C10]/60 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 space-y-1">
                <span className="text-[11px] font-bold text-[#F3D57C] tracking-widest">
                  FINAL SUMMARY
                </span>
                <h2 className="font-serif-tc text-xl font-black text-white">
                  「別的我不管，至少這四點，你必須記住。」
                </h2>
              </div>
            </div>

            {/* 4 Chapter Recap Cards */}
            <div className="space-y-3">
              {report.chapters.map((ch) => (
                <div
                  key={ch.chapterNum}
                  className="rounded-2xl p-4 bg-[#16141C] border border-white/10 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#FF8CA6]">{ch.badge}</span>
                    <span className="text-[11px] text-[#E8C96D] font-medium">
                      {ch.summaryCard.headline}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-200 leading-relaxed">{ch.summaryCard.takeaway}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleDownloadSummary}
              className="w-full py-3 rounded-xl bg-white/5 border border-[#D4AF37]/35 text-[#F3D57C] text-sm font-bold hover:bg-[#D4AF37]/15 transition flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" /> 儲存各章摘要 (.txt)
            </button>

            <a
              href="https://lin.ee/Y32sNpjt"
              target="_blank"
              rel="noreferrer"
              className="w-full py-3.5 rounded-xl bg-[#06C755]/20 border border-[#06C755]/50 text-[#7CF0A6] text-sm font-bold hover:bg-[#06C755]/30 transition flex items-center justify-center gap-2"
            >
              預約天心仙姑一對一深度解盤（LINE 官方帳號） <ExternalLink className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={onOpenLibrary}
              className="w-full py-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-zinc-300 hover:text-white transition"
            >
              前往「報告收藏庫」查看全部命書 ›
            </button>
          </div>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1F1722] border border-[#D4AF37]/50 text-xs text-[#F3D57C] shadow-xl">
          {toast}
        </div>
      )}

      {/* Bottom Floating Glassmorphic Toolbar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[406px] z-30">
        {showGlossaryTip && currentPage.kind === 'section' && (
          <div className="flex justify-end pr-12 mb-1.5">
            <button
              type="button"
              onClick={() => openGlossaryWith('日主')}
              className="px-2.5 py-1 rounded-full bg-[#C81E3A] text-white text-[10px] font-bold shadow-lg animate-pulse-soft"
            >
              看不懂術語？點這裡 ↓
            </button>
          </div>
        )}

        <div className="rounded-2xl bg-[#16141C]/92 backdrop-blur-xl border border-white/15 px-3 py-2 flex items-center justify-between shadow-2xl">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pageIndex === 0}
              onClick={() => goToPage(pageIndex - 1)}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-white/10 disabled:opacity-30 transition"
            >
              <ChevronLeft className="w-4 h-4" /> 上一頁
            </button>
            <button
              type="button"
              disabled={pageIndex === pages.length - 1}
              onClick={() => goToPage(pageIndex + 1)}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-white/10 disabled:opacity-30 transition"
            >
              下一頁 <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openGlossaryWith(null)}
              className="flex items-center gap-1 px-3 py-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F3D57C] text-xs font-bold hover:bg-[#D4AF37]/25 transition"
            >
              <BookOpen className="w-3.5 h-3.5" /> 命理辭典
            </button>
            <button
              type="button"
              onClick={() => setTocOpen(true)}
              className="p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 transition"
              title="目錄"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 2-Column Visual Table of Contents Overlay */}
      {tocOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-[430px] max-h-[84vh] flex flex-col rounded-t-3xl bg-[#131218] border-t border-[#D4AF37]/30 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <h3 className="font-serif-tc text-base font-bold text-white">命書目錄（共 {pages.length} 頁）</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">點選任一章節卡片即可直接跳頁閱讀</p>
              </div>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 gap-3">
              {pages.map((p, idx) => {
                const isActive = idx === pageIndex;
                const thumb =
                  p.kind === 'cover'
                    ? '/images/cover-xiangu.jpg'
                    : p.kind === 'section'
                    ? p.section.image
                    : p.kind === 'chapter_intro'
                    ? `/images/ch${p.chapterNum}-${
                        ['essence', 'wealth', 'love', 'destiny'][p.chapterNum - 1]
                      }.jpg`
                    : '/images/ch4-destiny.jpg';

                const tagBadge =
                  p.kind === 'cover'
                    ? '封面'
                    : p.kind === 'chapter_intro'
                    ? p.chapter.badge
                    : p.kind === 'section'
                    ? `${p.section.chapterNum}-${p.section.sectionNum}`
                    : '總結';

                const cardTitle =
                  p.kind === 'cover'
                    ? '雙修終生命書封面'
                    : p.kind === 'chapter_intro'
                    ? p.chapter.title
                    : p.kind === 'section'
                    ? p.section.title
                    : '報告摘要與行動總結';

                const cardDesc =
                  p.kind === 'cover'
                    ? `${report.chart.dayMaster}${report.chart.dayMasterWuxing}日主（${report.chart.strength}）× 32 顆八格全盤`
                    : p.kind === 'chapter_intro'
                    ? p.chapter.previewBullets.map((b) => b.text).join('；')
                    : p.kind === 'section'
                    ? `「${p.section.speechBubble}」`
                    : '四章核心濃縮、用神提醒與下載 .txt 摘要';

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToPage(idx)}
                    className={`text-left rounded-2xl overflow-hidden border transition flex flex-col ${
                      isActive
                        ? 'border-[#C81E3A] ring-2 ring-[#C81E3A]/40 bg-[#231018]'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                    }`}
                  >
                    <div className="relative h-20 w-full overflow-hidden shrink-0">
                      <img src={thumb} alt={cardTitle} className="w-full h-full object-cover opacity-80" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                      <span className="absolute top-1.5 left-2 text-[10px] px-1.5 py-0.5 rounded bg-black/75 border border-[#D4AF37]/30 text-[#F3D57C] font-bold">
                        P.{idx + 1} · {tagBadge}
                      </span>
                    </div>
                    <div className="p-2.5 space-y-1 flex-1">
                      <p className="text-xs font-bold text-white line-clamp-2 leading-snug">
                        {cardTitle}
                      </p>
                      <p className="text-[10px] text-zinc-400 line-clamp-2 leading-relaxed">
                        {cardDesc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Glossary Bottom-Sheet Drawer */}
      <GlossaryDrawer
        open={glossaryOpen}
        initialTerm={glossaryTerm}
        contextTerms={contextTerms}
        onClose={() => setGlossaryOpen(false)}
      />
    </div>
  );
};
