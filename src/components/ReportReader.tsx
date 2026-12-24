import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Flame,
  Home,
  LayoutGrid,
  Share2,
  X,
} from 'lucide-react';
import type { GeneratedReport, ReportChapter, ReportSection } from '../types/bazi';
import type { LineUser } from '../lib/auth';
import { BaziChartCard } from './BaziChartCard';
import { ChessLifeChartCard } from './ChessLifeChartCard';
import { GlossaryDrawer } from './GlossaryDrawer';
import { GlossaryText } from './GlossaryText';
import { ReviewFormCard } from './ReviewFormCard';
import { getLifeReportPriceInfo } from '../lib/pricing';
import { fetchCalendarStatus } from '../lib/calendarApi';
import { SafeImage } from './SafeImage';
import { getDayMasterVideo } from '../lib/dayMasterVideos';
import { DayMasterVideoOverlay } from './DayMasterVideoOverlay';

interface ReportReaderProps {
  report: GeneratedReport;
  previewMode?: boolean;
  lineUser?: LineUser | null;
  onLineLogin?: () => void;
  onStartOwnReport?: () => void;
  onOpenCalendar?: (report: GeneratedReport) => void;
  onBackHome: () => void;
  onOpenLibrary: () => void;
}

type ReaderPage =
  | { kind: 'cover'; label: string; chapterNum: number }
  | { kind: 'chapter_intro'; label: string; chapterNum: number; chapter: ReportChapter }
  | { kind: 'section'; label: string; chapterNum: number; section: ReportSection }
  | { kind: 'summary'; label: string; chapterNum: number };

function splitDisplayName(rawName: string, isSample: boolean): { name: string; subtitle: string } {
  const cleaned = rawName
    .replace(/（[^）]*範例）|\([^)]*範例\)/g, '')
    .trim();
  return {
    name: cleaned || '林沐晴',
    subtitle: isSample ? '終身命盤・5 頁精選範例' : '兩套命盤，看你一生｜終身命盤',
  };
}

export const ReportReader: React.FC<ReportReaderProps> = ({
  report,
  previewMode = false,
  lineUser = null,
  onLineLogin,
  onStartOwnReport,
  onOpenCalendar,
  onBackHome,
  onOpenLibrary,
}) => {
  // Ritual stage: 'splash' (點擊掀開終身命盤) -> 'video' (十天干專屬影片) -> 'reading' (第 1 頁起)
  const [stage, setStage] = useState<'splash' | 'video' | 'reading'>('splash');
  const [pageIndex, setPageIndex] = useState(0);
  const [tocOpen, setTocOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [glossaryTerm, setGlossaryTerm] = useState<string | null>(null);
  const [showGlossaryTip, setShowGlossaryTip] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [calUnlockedUntil, setCalUnlockedUntil] = useState<string | null>(null);

  // Check if this chart's Action Calendar is already unlocked (so upgraded users aren't pitched again)
  useEffect(() => {
    if (previewMode || !lineUser || !report.id) {
      setCalUnlockedUntil(null);
      return;
    }
    let active = true;
    fetchCalendarStatus(report.id).then((st) => {
      if (!active) return;
      setCalUnlockedUntil(st.status === 'active' && st.unlockEnd ? st.unlockEnd : null);
    });
    return () => {
      active = false;
    };
  }, [report.id, lineUser?.id, previewMode]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageHeadingRef = useRef<HTMLHeadingElement>(null);

  const isSampleReport = previewMode || report.id === 'order_tianxin_demo_001';
  const displayTitle = splitDisplayName(report.input.name, isSampleReport);
  const dayMasterVideo = useMemo(
    () => getDayMasterVideo(report.chart.dayMaster),
    [report.chart.dayMaster]
  );

  const pages: ReaderPage[] = useMemo(() => {
    if (previewMode) {
      const sBazi = report.chapters[0]?.sections[0]; // 原第 3 頁：四柱＋32 顆象棋總盤
      const sLove = report.chapters[2]?.sections[0]; // 原第 11 頁：正緣檔案
      const sAction = report.chapters[3]?.sections[2]; // 原第 17 頁：行動清單與開運處方
      const list: ReaderPage[] = [{ kind: 'cover', label: '終身命盤範例封面', chapterNum: 0 }];
      if (sBazi) {
        list.push({
          kind: 'section',
          label: '四柱八字 × 32 顆象棋總盤',
          chapterNum: 1,
          section: sBazi,
        });
      }
      if (sLove) {
        list.push({
          kind: 'section',
          label: '專屬正緣檔案 × 情感格',
          chapterNum: 3,
          section: sLove,
        });
      }
      if (sAction) {
        list.push({
          kind: 'section',
          label: '開運行動清單 × 用神處方',
          chapterNum: 4,
          section: sAction,
        });
      }
      list.push({ kind: 'summary', label: '範例總結與排我的終身命盤', chapterNum: 5 });
      return list;
    }

    const list: ReaderPage[] = [{ kind: 'cover', label: '終身命盤封面', chapterNum: 0 }];
    for (const ch of report.chapters) {
      list.push({
        kind: 'chapter_intro',
        label: `${ch.badge}扉頁`,
        chapterNum: ch.chapterNum,
        chapter: ch,
      });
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
  }, [report, previewMode]);

  const currentPage = pages[pageIndex] || pages[0];
  const isLastPage = pageIndex >= pages.length - 1;

  // Reset page index & ritual stage every time a report is opened (including sample preview)
  useEffect(() => {
    setPageIndex(0);
    setStage('splash');
    setTocOpen(false);
  }, [report.id, previewMode]);

  // P0: Always scroll back to top & move keyboard/screen-reader focus to the page title on page turn
  useEffect(() => {
    if (stage !== 'reading') return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    scrollRef.current?.scrollTo({ top: 0 });
    const raf = requestAnimationFrame(() => {
      pageHeadingRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [pageIndex, stage]);

  const goToPage = (idx: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, idx));
    setPageIndex(clamped);
    setTocOpen(false);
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
      `【天心仙姑・終身命盤摘要】`,
      `善信：${displayTitle.name}（${report.input.gender === 'female' ? '女' : '男'}）`,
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
    a.download = `天心仙姑終身命盤摘要_${displayTitle.name}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已下載各章摘要檔案！');
  };

  const handleShare = async () => {
    const shareText = `我在「天心仙姑 八字 × 32 顆象棋」測出【${report.chart.dayMaster}${report.chart.dayMasterWuxing}日主・${report.chart.dominantTenGod}主格】，喜用神是「${report.chart.favorableElements.join('、')}」！\nhttps://bazi.yuhuang.site`;
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('已複製終身命盤精華文案與連結！');
    } catch {
      showToast('分享文案已準備好');
    }
  };

  // Stage 1: Ritual Splash Overlay (Full Report + Sample Preview)
  if (stage === 'splash') {
    return (
      <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#070609] relative flex flex-col items-center justify-center px-8 text-center overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(200,30,58,0.28),transparent_60%)]" />
        <button
          type="button"
          onClick={() => setStage('reading')}
          className="absolute top-6 right-5 text-xs text-zinc-200 hover:text-white px-3 py-1.5 rounded-full border border-white/20 bg-black/50 z-10"
        >
          略過 ›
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
              {displayTitle.name} 的終身命盤{isSampleReport ? '範例' : '已啟封'}
            </h1>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {report.chart.dayMaster}
              {report.chart.dayMasterWuxing}日主 · {report.chart.dominantTenGod}主格 ·{' '}
              {report.chart.strength}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStage(dayMasterVideo ? 'video' : 'reading')}
            className="px-8 py-3.5 rounded-full bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-bold text-sm crimson-glow hover:brightness-110 transition"
          >
            點擊掀開終身命盤
          </button>
        </div>
      </div>
    );
  }

  // Stage 2: Day Master 10-Heavenly-Stem Element Video (with audio/narration + Skip button)
  if (stage === 'video' && dayMasterVideo) {
    return (
      <DayMasterVideoOverlay
        videoInfo={dayMasterVideo}
        ownerName={displayTitle.name}
        isSample={isSampleReport}
        onFinish={() => setStage('reading')}
      />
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
      <header className="sticky top-0 z-30 bg-[#0D0C10]/95 backdrop-blur-md border-b border-white/10">
        <div className="h-14 px-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-zinc-200 hover:text-white hover:bg-white/10 text-xs font-medium shrink-0"
          >
            <Home className="w-4 h-4" />
            <span>首頁</span>
          </button>

          <div className="text-center min-w-0 flex-1">
            <p className="font-serif-tc text-sm font-bold text-white leading-tight truncate">
              {previewMode ? '終身命盤・精選預覽' : '天心仙姑・終身命盤'}
            </p>
            <p className="text-[11px] text-[#E8C96D] font-medium truncate">
              第 {pageIndex + 1} / {pages.length} 頁 · {currentPage.label}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleDownloadSummary}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-zinc-200 hover:text-white hover:bg-white/10 text-[11px] font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>摘要</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-zinc-200 hover:text-white hover:bg-white/10 text-[11px] font-medium"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>分享</span>
            </button>
          </div>
        </div>

        {/* Persistent Preview Banner */}
        {previewMode && (
          <div className="px-4 py-1.5 bg-gradient-to-r from-[#3A101C] via-[#261224] to-[#3A101C] border-t border-[#D4AF37]/30 flex items-center justify-between gap-2">
            <p className="text-[11px] text-[#F7DF94] font-medium leading-snug">
              ✦ 這是範例，你的終身命盤會依你的出生資料排
            </p>
            {onStartOwnReport && (
              <button
                type="button"
                onClick={onStartOwnReport}
                className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#C81E3A] text-white text-[10px] font-bold hover:brightness-110 transition"
              >
                排我的終身命盤
              </button>
            )}
          </div>
        )}

        {/* Progress Bar */}
        <div className="h-0.5 w-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#C81E3A] to-[#D4AF37] transition-all duration-300"
            style={{ width: `${((pageIndex + 1) / pages.length) * 100}%` }}
          />
        </div>
      </header>

      {/* Main Scrollable Page Body — Extra bottom padding so floating toolbar never covers content */}
      <main
        ref={scrollRef}
        className="flex-1 pb-36"
        style={{ paddingBottom: 'calc(9.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* 1. FULL-BLEED COVER */}
        {currentPage.kind === 'cover' && (
          <div className="relative min-h-[72vh] flex flex-col justify-end overflow-hidden bg-gradient-to-b from-[#2B1018] to-[#0D0C10]">
            <SafeImage
              src="/images/cover-xiangu.jpg"
              alt="天心仙姑終身命盤封面"
              fallbackTitle={displayTitle.name}
              fallbackSubtitle={displayTitle.subtitle}
              className="absolute inset-0 w-full h-full"
              imgClassName="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C10] via-[#0D0C10]/55 to-black/15" />

            <div className="relative z-10 px-6 pb-8 pt-40 space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C81E3A]/90 text-white text-xs font-bold tracking-wider">
                <span>✦ {previewMode ? '5 頁精選預覽' : '專屬啟封終身命盤'}</span>
                <span>·</span>
                <span>
                  {report.chart.dayMaster}
                  {report.chart.dayMasterWuxing}日主
                </span>
              </div>

              <div className="space-y-1.5">
                <h1
                  ref={pageHeadingRef}
                  tabIndex={-1}
                  className="font-serif-tc text-3xl font-black text-white leading-snug drop-shadow-lg focus:outline-none"
                >
                  {displayTitle.name}
                </h1>
                <p className="font-serif-tc text-lg font-bold text-[#F3D57C] tracking-wide">
                  {displayTitle.subtitle}
                </p>
              </div>

              <p className="text-sm text-zinc-100 leading-relaxed">
                {previewMode
                  ? '先用 5 頁精選預覽看看「兩套命盤，看你一生」如何雙盤對照；看完點「排我的終身命盤」，就會依你的真實生辰與親手落子 32 支象棋，寫成你的完整終身命盤。'
                  : `「${displayTitle.name}，進了這道門就別裝鎮定。四柱八字與 32 顆象棋已經排好，今天仙姑不說好聽話，只講能救你的真話。」`}
              </p>

              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => goToPage(1)}
                  className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-bold text-sm crimson-glow hover:brightness-110 transition"
                >
                  {previewMode ? '翻閱第 2 頁：四柱總盤 ›' : '開始翻閱第一章 ›'}
                </button>
                <button
                  type="button"
                  onClick={() => setTocOpen(true)}
                  className="px-4 py-3.5 rounded-xl bg-black/65 border border-[#D4AF37]/50 text-[#F3D57C] text-sm font-bold shrink-0"
                >
                  看目錄
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. CHAPTER INTRO SCROLL PAGE (Full report only) */}
        {currentPage.kind === 'chapter_intro' && (
          <div className="px-5 py-7 min-h-[70vh] flex flex-col justify-center">
            <div className="scroll-parchment rounded-3xl p-6 border border-[#D4AF37]/40 space-y-6 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-md bg-black/50 border border-[#D4AF37]/50 text-[#F3D57C] font-serif-tc text-xs font-bold tracking-widest">
                  {currentPage.chapter.badge}
                </span>
                <span className="text-[11px] text-[#FFB4C4] tracking-widest">天心真言</span>
              </div>

              <div className="space-y-3">
                <h2
                  ref={pageHeadingRef}
                  tabIndex={-1}
                  className="font-serif-tc text-2xl font-black text-white leading-snug focus:outline-none"
                >
                  {currentPage.chapter.title}
                </h2>
                <p className="text-sm text-[#F5DDD8] leading-relaxed italic border-l-2 border-[#D4AF37] pl-3">
                  {currentPage.chapter.hook}
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <p className="text-[11px] uppercase tracking-widest text-[#F3D57C]">
                  本章揭密重點
                </p>
                {currentPage.chapter.previewBullets.map((b, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-black/40 border border-white/15 px-3.5 py-2.5 space-y-1"
                  >
                    <span className="inline-block text-xs font-bold text-[#F3D57C]">
                      {b.tag.replace(/^\[|\]$/g, '').trim()}
                    </span>
                    <p className="text-xs text-zinc-100 leading-relaxed">{b.text}</p>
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
          <article className="px-4 py-5 space-y-5">
            {/* Seal + Section Title */}
            <div className="space-y-2">
              <span className="inline-block px-2.5 py-0.5 rounded bg-[#C81E3A]/25 border border-[#C81E3A]/55 text-[#FF9BB0] text-[11px] font-bold">
                {previewMode
                  ? `精選預覽 · 第 ${pageIndex + 1} / ${pages.length} 頁`
                  : `第 ${currentPage.section.chapterNum} 章 · 第 ${currentPage.section.sectionNum} 節`}
              </span>
              <h2
                ref={pageHeadingRef}
                tabIndex={-1}
                className="font-serif-tc text-xl font-black text-[#FFF5EE] leading-snug focus:outline-none"
              >
                {currentPage.section.title}
              </h2>
            </div>

            {/* Sleek Illustration Banner (never half-screen black void) + High-Contrast Speech Bubble */}
            <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/30 shadow-xl bg-[#1A1320]">
              <div className="relative h-44 w-full">
                <SafeImage
                  src={currentPage.section.image}
                  alt={currentPage.section.title}
                  fallbackTitle={currentPage.section.title}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A1320] via-transparent to-transparent" />
              </div>

              <div className="px-3.5 pb-3.5 -mt-6 relative z-10 space-y-1.5">
                <div className="inline-block max-w-full rounded-2xl rounded-bl-sm bg-[#FFF9F2] text-[#140B0E] px-3.5 py-2 shadow-lg border-2 border-[#1A0D12]">
                  <p className="text-xs font-bold leading-snug">
                    「{currentPage.section.speechBubble}」
                  </p>
                </div>
                {currentPage.section.subBubble && (
                  <div>
                    <span className="inline-block rounded-full bg-black/75 border border-[#D4AF37]/45 px-2.5 py-0.5 text-[11px] text-[#F3D57C]">
                      ✦ {currentPage.section.subBubble}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Rich Content Blocks */}
            <div className="space-y-4">
              {currentPage.section.blocks.map((block, bIdx) => {
                const blockKey = `${currentPage.section.id}-${bIdx}`;

                if (block.type === 'bazi_chart') {
                  return (
                    <BaziChartCard
                      key={blockKey}
                      input={report.input}
                      chart={report.chart}
                      onSelectTerm={(t) => openGlossaryWith(t)}
                    />
                  );
                }

                if (block.type === 'chess_life_chart') {
                  return (
                    <ChessLifeChartCard
                      key={blockKey}
                      chart={report.chessLifeChart}
                      initialStage={block.initialStage ?? 0}
                    />
                  );
                }

                if (block.type === 'heading') {
                  return (
                    <h3
                      key={blockKey}
                      className="font-serif-tc text-base font-bold text-[#F3D57C] pt-2 border-l-3 border-[#C81E3A] pl-3"
                    >
                      <GlossaryText text={block.text} onSelectTerm={(t) => openGlossaryWith(t)} />
                    </h3>
                  );
                }

                if (block.type === 'paragraph') {
                  return (
                    <p
                      key={blockKey}
                      className="text-[15px] text-[#EFE9E1] leading-[1.85] tracking-wide"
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
                      key={blockKey}
                      className={`rounded-2xl p-4 border space-y-1.5 ${
                        isIceberg
                          ? 'bg-gradient-to-b from-[#151A2E] to-[#10121E] border-sky-400/40'
                          : isGold
                          ? 'bg-[#D4AF37]/12 border-[#D4AF37]/40'
                          : 'bg-[#C81E3A]/15 border-[#C81E3A]/45'
                      }`}
                    >
                      <p
                        className={`text-xs font-bold ${
                          isIceberg
                            ? 'text-sky-300'
                            : isGold
                            ? 'text-[#F3D57C]'
                            : 'text-[#FF9BB0]'
                        }`}
                      >
                        {isIceberg ? '' : '✦ '}
                        {block.label}
                      </p>
                      <p className="text-sm text-[#F7F1E9] leading-relaxed whitespace-pre-line">
                        <GlossaryText text={block.text} onSelectTerm={(t) => openGlossaryWith(t)} />
                      </p>
                    </div>
                  );
                }

                if (block.type === 'table') {
                  // P0: Mobile-first stacked cards so tables are NEVER clipped on the right
                  const isTwoCol = block.headers.length === 2;
                  const isThreeCol = block.headers.length === 3;
                  return (
                    <div
                      key={blockKey}
                      className="rounded-2xl overflow-hidden border border-[#D4AF37]/30 bg-[#15131A]"
                    >
                      {block.caption && (
                        <div className="px-3.5 py-2.5 bg-[#1F1725] border-b border-white/10 text-xs font-bold text-[#F3D57C]">
                          {block.caption}
                        </div>
                      )}

                      {isTwoCol ? (
                        <div className="divide-y divide-white/10">
                          {block.rows.map((row, ri) => (
                            <div key={ri} className="p-3.5 space-y-1">
                              <p className="text-xs font-bold text-[#F3D57C]">{row[0]}</p>
                              <p className="text-xs text-zinc-100 leading-relaxed whitespace-pre-line">
                                <GlossaryText
                                  text={row[1] || ''}
                                  onSelectTerm={(t) => openGlossaryWith(t)}
                                />
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : isThreeCol ? (
                        <div className="divide-y divide-white/10">
                          {block.rows.map((row, ri) => (
                            <div key={ri} className="p-3.5 space-y-2">
                              <div className="flex items-start justify-between gap-2 flex-wrap">
                                <span className="text-xs font-black text-[#F3D57C] whitespace-pre-line leading-snug">
                                  {row[0]}
                                </span>
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/15 text-zinc-100 font-medium whitespace-pre-line">
                                  <GlossaryText
                                    text={row[1] || ''}
                                    onSelectTerm={(t) => openGlossaryWith(t)}
                                  />
                                </span>
                              </div>
                              <div className="rounded-xl bg-black/30 border border-white/10 px-3 py-2">
                                <p className="text-[10px] text-zinc-300 font-bold mb-0.5">
                                  {block.headers[2]}
                                </p>
                                <p className="text-xs text-zinc-100 leading-relaxed whitespace-pre-line">
                                  <GlossaryText
                                    text={row[2] || ''}
                                    onSelectTerm={(t) => openGlossaryWith(t)}
                                  />
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <>
                          <div className="px-3.5 py-1.5 bg-white/[0.03] border-b border-white/10 text-[10px] text-zinc-300">
                            ← 左右滑動查看完整表格 →
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="bg-white/[0.05] text-zinc-200 border-b border-white/10">
                                  {block.headers.map((h, hi) => (
                                    <th key={hi} className="px-3 py-2.5 font-bold whitespace-nowrap">
                                      {h}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/10">
                                {block.rows.map((row, ri) => (
                                  <tr key={ri}>
                                    {row.map((cell, ci) => (
                                      <td
                                        key={ci}
                                        className={`px-3 py-2.5 align-top leading-relaxed whitespace-pre-line ${
                                          ci === 0
                                            ? 'font-bold text-[#F3D57C] whitespace-nowrap'
                                            : 'text-zinc-100'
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
                        </>
                      )}
                    </div>
                  );
                }

                return null;
              })}
            </div>

            {/* Bottom Next Page Nudge */}
            {!isLastPage && (
              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => goToPage(pageIndex + 1)}
                  className="w-full py-3.5 rounded-xl bg-white/8 border border-white/20 text-sm font-bold text-white hover:border-[#C81E3A] hover:bg-[#C81E3A]/20 transition flex items-center justify-center gap-1"
                >
                  {previewMode
                    ? `前往第 ${pageIndex + 2} 頁：${pages[pageIndex + 1]?.label}`
                    : `前往下一頁：${pages[pageIndex + 1]?.label}`}{' '}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </article>
        )}

        {/* 4. END-OF-REPORT SUMMARY & RETENTION FUNNEL */}
        {currentPage.kind === 'summary' && (
          <div className="px-4 py-5 space-y-5">
            {/* Hero Summary Banner */}
            <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/40 bg-[#1B1320]">
              <SafeImage
                src="/images/ch4-destiny.jpg"
                alt="報告摘要"
                fallbackTitle="四章核心濃縮摘要"
                className="w-full h-44"
                imgClassName="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C10] via-[#0D0C10]/55 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 space-y-1">
                <span className="text-[11px] font-bold text-[#F3D57C] tracking-widest">
                  {previewMode ? 'PREVIEW SUMMARY · 第 5 / 5 頁' : 'FINAL SUMMARY'}
                </span>
                <h2
                  ref={pageHeadingRef}
                  tabIndex={-1}
                  className="font-serif-tc text-xl font-black text-white focus:outline-none"
                >
                  「別的我不管，至少這四點，你必須記住。」
                </h2>
              </div>
            </div>

            {/* Prominent CTA in Preview Mode */}
            {previewMode && onStartOwnReport && (
              <div className="rounded-2xl p-4 bg-gradient-to-br from-[#34101C] via-[#1E121B] to-[#141018] border border-[#D4AF37]/50 space-y-3 shadow-xl">
                <p className="text-xs font-bold text-[#F3D57C]">
                  ✦ 兩套命盤，看你一生——輪到排你自己的終身命盤
                </p>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  八字看先天命盤，象棋卜卦 32 支看 0 到 80 歲，雙盤對照，寫成你的完整 <span className="text-[#F3D57C] font-bold ml-0.5">18 頁終身命盤</span>（含總格、事業格、情感格與 0–80 歲流年）。
                </p>
                {(() => {
                  const lifePrice = getLifeReportPriceInfo();
                  return (
                    <>
                      <div className="bg-black/40 border border-[#D4AF37]/30 rounded-xl px-3.5 py-2 text-xs text-center">
                        <span className="text-[#F3D57C] font-black leading-snug">
                          {lifePrice.priceBannerText}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={onStartOwnReport}
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-black text-sm crimson-glow hover:brightness-110 transition flex items-center justify-center gap-2"
                      >
                        <Flame className="w-4 h-4 text-[#F3D57C]" /> 排我的終身命盤（NT${lifePrice.currentPrice}）
                      </button>
                    </>
                  );
                })()}
              </div>
            )}

            {/* 4 Chapter Recap Cards */}
            <div className="space-y-3">
              {report.chapters.map((ch) => (
                <div
                  key={ch.chapterNum}
                  className="rounded-2xl p-4 bg-[#16141C] border border-white/12 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-[#FF9BB0]">{ch.badge}</span>
                    <span className="text-[11px] text-[#F3D57C] font-medium">
                      {ch.summaryCard.headline}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-100 leading-relaxed">{ch.summaryCard.takeaway}</p>
                </div>
              ))}
            </div>

            {onOpenCalendar && (
              <button
                type="button"
                onClick={() => onOpenCalendar(report)}
                className={`w-full py-3.5 px-3 rounded-xl border text-xs font-black hover:brightness-110 transition flex items-center justify-center gap-1.5 shadow-lg ${
                  calUnlockedUntil
                    ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                    : 'bg-gradient-to-r from-[#2B1424] to-[#1A1328] border-[#D4AF37]/55 text-[#F3D57C]'
                }`}
              >
                <Calendar className="w-4 h-4 shrink-0" />
                {calUnlockedUntil
                  ? `✓ 行動月曆已解鎖（至 ${calUnlockedUntil.replace(/-/g, '/')}）· 直接進入 ›`
                  : '看我的行動月曆（本月＋下個月免費，NT$49 解鎖一整年）'}
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadSummary}
              className="w-full py-3 rounded-xl bg-white/8 border border-[#D4AF37]/40 text-[#F3D57C] text-sm font-bold hover:bg-[#D4AF37]/15 transition flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" /> 儲存各章摘要 (.txt)
            </button>

            {/* Entry Point A: Real User Review Form (+3 Quick Chess Tickets on approval) */}
            {!previewMode && onLineLogin && (
              <ReviewFormCard
                lineUser={lineUser}
                onLineLogin={onLineLogin}
                sourceType="life_report"
                sourceId={report.id}
                dayMasterTag={`${report.chart.dayMaster}${report.chart.dayMasterWuxing}日主 × ${
                  report.chessLifeChart.stages[0]?.analysis.formations[0]?.name || report.chart.dominantTenGod
                }`}
                defaultName={displayTitle.name}
                defaultCity={report.input.birthCity}
              />
            )}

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
              className="w-full py-3 rounded-xl bg-white/[0.06] border border-white/15 text-xs text-zinc-200 hover:text-white transition"
            >
              前往「報告收藏庫」查看全部終身命盤 ›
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
      <div
        className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[406px] z-30"
        style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {showGlossaryTip && currentPage.kind === 'section' && (
          <div className="flex justify-end pr-2 mb-1.5">
            <div className="inline-flex items-center gap-1 rounded-full bg-[#C81E3A] text-white text-[10px] font-bold shadow-lg pl-2.5 pr-1 py-0.5">
              <button type="button" onClick={() => openGlossaryWith('日主')}>
                術語不懂？點辭典
              </button>
              <button
                type="button"
                onClick={() => setShowGlossaryTip(false)}
                aria-label="收合提示"
                className="p-0.5 rounded-full hover:bg-black/25"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-[#16141C]/95 backdrop-blur-xl border border-white/15 px-2 py-2 flex items-center justify-between gap-1 shadow-2xl">
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={pageIndex === 0}
              onClick={() => goToPage(pageIndex - 1)}
              className="flex items-center gap-0.5 px-2 py-2 rounded-xl text-xs font-medium text-zinc-100 hover:bg-white/10 disabled:opacity-30 transition whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" /> 上一頁
            </button>

            {!isLastPage ? (
              <button
                type="button"
                onClick={() => goToPage(pageIndex + 1)}
                className="flex items-center gap-0.5 px-2 py-2 rounded-xl text-xs font-medium text-zinc-100 hover:bg-white/10 transition whitespace-nowrap"
              >
                下一頁 <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : previewMode && onStartOwnReport ? (
              <button
                type="button"
                onClick={onStartOwnReport}
                className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#C81E3A] text-white text-xs font-bold hover:brightness-110 transition whitespace-nowrap"
              >
                <Flame className="w-3.5 h-3.5 text-[#F3D57C] shrink-0" /> 排我的終身命盤
              </button>
            ) : (
              <button
                type="button"
                onClick={onBackHome}
                className="flex items-center gap-1 px-2 py-2 rounded-xl bg-white/10 text-zinc-100 text-xs font-medium hover:bg-white/20 transition whitespace-nowrap"
              >
                <Home className="w-3.5 h-3.5 shrink-0" /> 回首頁
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openGlossaryWith(null)}
              className="flex items-center gap-1 px-2 py-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#F3D57C] text-xs font-bold hover:bg-[#D4AF37]/25 transition whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" /> 辭典
            </button>
            <button
              type="button"
              onClick={() => setTocOpen(true)}
              className="flex items-center gap-1 px-2 py-2 rounded-xl bg-white/12 text-white text-xs font-bold hover:bg-white/20 transition whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" /> 目錄
            </button>
          </div>
        </div>
      </div>

      {/* 2-Column Visual Table of Contents Overlay */}
      {tocOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-[430px] max-h-[85vh] flex flex-col rounded-t-3xl bg-[#14121B] border-t border-[#D4AF37]/40 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
              <div>
                <h3 className="font-serif-tc text-base font-bold text-white">
                  {previewMode ? `精選預覽目錄（共 ${pages.length} 頁）` : `終身命盤目錄（共 ${pages.length} 頁）`}
                </h3>
                <p className="text-[11px] text-zinc-300 mt-0.5">點選任一卡片即可直接跳頁閱讀</p>
              </div>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-zinc-200 hover:text-white bg-white/10"
              >
                <X className="w-4 h-4" /> 關閉
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 gap-3 content-start auto-rows-max">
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
                    ? previewMode
                      ? ''
                      : `${p.section.chapterNum}-${p.section.sectionNum}`
                    : '總結';

                const cardTitle =
                  p.kind === 'cover'
                    ? previewMode
                      ? `${displayTitle.name}・終身命盤範例`
                      : '終身命盤封面'
                    : p.kind === 'chapter_intro'
                    ? p.chapter.title
                    : p.kind === 'section'
                    ? previewMode
                      ? p.label
                      : p.section.title
                    : previewMode
                    ? '總結與排我的終身命盤'
                    : '報告摘要與行動總結';

                const cardDesc =
                  p.kind === 'cover'
                    ? `${report.chart.dayMaster}${report.chart.dayMasterWuxing}日主（${report.chart.strength}）× 32 顆象棋`
                    : p.kind === 'chapter_intro'
                    ? p.chapter.previewBullets.map((b) => b.text).join('；')
                    : p.kind === 'section'
                    ? `「${p.section.speechBubble}」`
                    : '四章重點濃縮與專屬排盤入口';

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToPage(idx)}
                    className={`text-left rounded-2xl overflow-hidden border transition flex flex-col ${
                      isActive
                        ? 'border-[#C81E3A] ring-2 ring-[#C81E3A]/50 bg-[#26121C]'
                        : 'border-white/15 bg-[#1C1826] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <div className="relative h-24 w-full overflow-hidden shrink-0">
                      <SafeImage
                        src={thumb}
                        alt={cardTitle}
                        fallbackTitle={cardTitle}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover object-top"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#1C1826] via-transparent to-black/20" />
                      <span className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded bg-black/80 border border-[#D4AF37]/45 text-[#F3D57C] font-bold">
                        {tagBadge ? `第 ${idx + 1} 頁 · ${tagBadge}` : `第 ${idx + 1} 頁`}
                      </span>
                    </div>
                    <div className="p-2.5 space-y-1">
                      <p className="text-xs font-bold text-white leading-snug line-clamp-2">
                        {cardTitle}
                      </p>
                      <p className="text-[11px] text-zinc-300 line-clamp-2 leading-relaxed">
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
