import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, LogOut, Plus, Search, Shield, ShieldCheck, Ticket, Trash2 } from 'lucide-react';
import type { GeneratedReport } from '../types/bazi';
import type { SavedQuickChess } from '../lib/storage';
import type { LineUser } from '../lib/auth';

interface ReportLibraryProps {
  reports: GeneratedReport[];
  quickChessList: SavedQuickChess[];
  lineUser: LineUser | null;
  ticketBalance?: number;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onLineLogin: () => void;
  onLineLogout: () => void;
  onBackHome: () => void;
  onOpenReport: (report: GeneratedReport) => void;
  onOpenCalendar?: (report: GeneratedReport) => void;
  onDeleteReport: (id: string) => void;
  onOpenQuickChess: (item: SavedQuickChess) => void;
  onDeleteQuickChess: (id: string) => void;
  onStartNew: () => void;
  onStartQuickChess: () => void;
}

type LibraryTab = 'all' | 'life' | 'quick';

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
}

export const ReportLibrary: React.FC<ReportLibraryProps> = ({
  reports,
  quickChessList,
  lineUser,
  ticketBalance = 0,
  isAdmin = false,
  onOpenAdmin,
  onLineLogin,
  onLineLogout,
  onBackHome,
  onOpenReport,
  onOpenCalendar,
  onDeleteReport,
  onOpenQuickChess,
  onDeleteQuickChess,
  onStartNew,
  onStartQuickChess,
}) => {
  const [tab, setTab] = useState<LibraryTab>('all');
  const [emailQuery, setEmailQuery] = useState('');
  const [appliedFilter, setAppliedFilter] = useState('');

  const visibleReports = useMemo(() => {
    if (tab === 'quick') return [];
    const q = appliedFilter.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter(
      (r) =>
        r.input.email.toLowerCase().includes(q) ||
        r.input.name.toLowerCase().includes(q)
    );
  }, [reports, appliedFilter, tab]);

  const visibleQuick = useMemo(() => {
    if (tab === 'life') return [];
    const q = appliedFilter.trim().toLowerCase();
    if (!q) return quickChessList;
    return quickChessList.filter(
      (item) =>
        item.topic.toLowerCase().includes(q) ||
        item.analysis.formations.some((f) => f.name.toLowerCase().includes(q))
    );
  }, [quickChessList, appliedFilter, tab]);

  const totalShown = visibleReports.length + visibleQuick.length;

  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#0B0B0E] flex flex-col border-x border-white/5 pb-28">
      <header className="h-14 px-4 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={onBackHome}
          className="p-2 -ml-2 rounded-full text-zinc-300 hover:text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="font-serif-tc text-base font-black tracking-wider text-[#FF5C85]"
        >
          天心仙姑
        </button>
        <div className="w-9" />
      </header>

      <div className="px-5 pt-6 space-y-5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h1 className="font-serif-tc text-2xl font-black text-white">報告收藏庫</h1>
            <p className="text-xs text-zinc-400 mt-1">
              終生雙修命書與象棋單卦快占皆自動保存於此
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#C81E3A] text-white text-xs font-bold hover:brightness-110 transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> 新增排盤
          </button>
        </div>

        {/* LINE Account Isolation Banner */}
        {lineUser ? (
          <div className="rounded-2xl bg-[#06C755]/10 border border-[#06C755]/35 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {lineUser.pictureUrl ? (
                  <img
                    src={lineUser.pictureUrl}
                    alt={lineUser.displayName}
                    className="w-9 h-9 rounded-full object-cover border border-[#06C755]/60 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#06C755] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    LINE
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{lineUser.displayName}</p>
                  <p className="text-[10px] text-[#7CF0A6] flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> LINE 個人雲端隔離同步中
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLineLogout}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] text-zinc-200 flex items-center gap-1 shrink-0"
              >
                <LogOut className="w-3 h-3" /> 登出
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F3D57C]">
                <Ticket className="w-3.5 h-3.5" /> 象棋單卦券：{ticketBalance} 張
              </span>
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3D57C] text-[11px] font-bold flex items-center gap-1 hover:bg-[#D4AF37]/30 transition"
                >
                  <Shield className="w-3 h-3" /> 仙姑評價審核
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#16131E] border border-[#06C755]/35 p-4 space-y-2.5">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 用 LINE 登入・隔離你的專屬收藏庫
              </p>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                未登入時資料僅暫存於目前手機；登入 LINE 後，你的 32 顆終生命盤、雙修命書與單卦將加密隔離保存在雲端，換手機也能隨時調閱。
              </p>
            </div>
            <button
              type="button"
              onClick={onLineLogin}
              className="w-full py-2.5 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition shadow-lg"
            >
              用 LINE 帳號登入
            </button>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/10">
          {[
            { id: 'all' as LibraryTab, label: `全部 (${reports.length + quickChessList.length})` },
            { id: 'life' as LibraryTab, label: `雙修命書 (${reports.length})` },
            { id: 'quick' as LibraryTab, label: `象棋單卦 (${quickChessList.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2 rounded-lg text-[11px] font-bold transition ${
                tab === t.id ? 'bg-[#C81E3A] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedFilter(emailQuery);
          }}
          className="space-y-1.5"
        >
          <div className="flex items-center gap-2 rounded-full bg-white/[0.05] border border-white/12 p-1.5 pl-4">
            <Search className="w-4 h-4 text-zinc-500 shrink-0" />
            <input
              type="text"
              value={emailQuery}
              onChange={(e) => {
                setEmailQuery(e.target.value);
                if (!e.target.value.trim()) setAppliedFilter('');
              }}
              placeholder="搜尋姓名、問題或格局"
              className="flex-1 bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-white/12 hover:bg-[#C81E3A] text-white text-xs font-bold transition"
            >
              查詢
            </button>
          </div>
        </form>

        {/* Saved Items List */}
        <div className="space-y-3 pt-1">
          {totalShown === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center space-y-3">
              <p className="text-sm text-zinc-400">
                {tab === 'quick' && !appliedFilter
                  ? '目前還沒有象棋單卦快占紀錄'
                  : '找不到符合條件的收藏紀錄'}
              </p>
              {tab === 'quick' && !appliedFilter ? (
                <button
                  type="button"
                  onClick={onStartQuickChess}
                  className="px-4 py-2 rounded-full bg-[#C81E3A] text-white text-xs font-bold"
                >
                  ♟️ 立即抽一卦試試
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEmailQuery('');
                    setAppliedFilter('');
                    setTab('all');
                  }}
                  className="text-xs text-[#FF8CA6] underline"
                >
                  顯示全部收藏
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Dual Bazi + 32-Piece Life Reports */}
              {visibleReports.map((r) => {
                const isDemo = r.id === 'order_tianxin_demo_001';
                const cleanName = r.input.name
                  .replace(/（32顆雙修範例）|（32 顆象棋・雙修範例）|\(32顆雙修範例\)/g, '')
                  .trim();
                const displayEmail =
                  !isDemo && r.input.email && !r.input.email.includes('demo@')
                    ? r.input.email
                    : '';

                return (
                  <div
                    key={r.id}
                    onClick={() => onOpenReport(r)}
                    className="group flex items-start gap-3 p-3.5 rounded-2xl bg-[#14131A] border border-white/12 hover:border-[#C81E3A]/60 transition cursor-pointer"
                  >
                    <img
                      src="/images/cover-xiangu.jpg"
                      alt="天心仙姑命書"
                      className="w-16 h-16 rounded-xl object-cover object-top border border-[#D4AF37]/30 shrink-0 bg-[#2B1018]"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <h3 className="font-serif-tc text-sm font-bold text-white leading-snug break-words">
                        終生命書・{cleanName}
                        {isDemo ? '（雙修範例）' : ''}
                      </h3>
                      <p className="text-[11px] text-[#E8C96D]">
                        {r.chart.dayMaster}
                        {r.chart.dayMasterWuxing}日主 · {r.chart.dominantTenGod}
                      </p>
                      <p className="text-[11px] text-zinc-300">
                        {formatDateTime(r.createdAt)}
                        {displayEmail ? ` · ${displayEmail}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#F3D57C] border border-[#D4AF37]/35">
                        {isDemo ? '5頁範例' : '終生命書'}
                      </span>
                      {onOpenCalendar && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenCalendar(r);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[11px] font-bold text-[#F3D57C] hover:bg-[#D4AF37]/25 transition"
                        >
                          <Calendar className="w-3 h-3" /> 2027月曆
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteReport(r.id);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] text-[11px] text-zinc-300 hover:text-rose-300 hover:bg-rose-500/15 transition"
                      >
                        <Trash2 className="w-3 h-3" /> 刪除
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Saved Quick Chess Divinations */}
              {visibleQuick.map((q) => {
                const cmp =
                  q.analysis.gains > q.analysis.losses
                    ? '>'
                    : q.analysis.gains < q.analysis.losses
                    ? '<'
                    : '=';
                const formTags =
                  q.analysis.formations.map((f) => f.name).slice(0, 2).join('、') || '穩健平局';

                return (
                  <div
                    key={q.id}
                    onClick={() => onOpenQuickChess(q)}
                    className="group flex items-start gap-3 p-3.5 rounded-2xl bg-[#161221] border border-[#D4AF37]/25 hover:border-[#D4AF37]/60 transition cursor-pointer"
                  >
                    {/* Mini 5-piece preview icon */}
                    <div className="w-16 h-16 rounded-xl bg-black/50 border border-[#D4AF37]/30 flex flex-col items-center justify-center shrink-0">
                      <span
                        className={`w-7 h-7 rounded-full bg-[#FFF7E8] border border-[#D4AF37] flex items-center justify-center font-serif-tc text-sm font-black ${
                          q.pieces[0]?.isRed ? 'text-[#C81E3A]' : 'text-[#141418]'
                        }`}
                      >
                        {q.pieces[0]?.character || '棋'}
                      </span>
                      <span className="text-[9px] text-[#E8C96D] mt-1 font-bold">
                        {q.analysis.gains} {cmp} {q.analysis.losses}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <h3 className="font-serif-tc text-sm font-bold text-white leading-snug break-words">
                        ♟️ {q.topic}
                      </h3>
                      <p className="text-[11px] text-[#FF9BB0] leading-snug">
                        {formTags}
                      </p>
                      <p className="text-[11px] text-zinc-300">
                        {formatDateTime(q.createdAt)} · 五顆十字：
                        {q.pieces.map((p) => p.character).join(' ')}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/20 text-[#FF9BB0] border border-[#C81E3A]/35">
                        象棋單卦
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteQuickChess(q.id);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] text-[11px] text-zinc-300 hover:text-rose-300 hover:bg-rose-500/15 transition"
                      >
                        <Trash2 className="w-3 h-3" /> 刪除
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
