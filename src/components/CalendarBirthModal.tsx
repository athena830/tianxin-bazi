import React, { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, Sparkles, X } from 'lucide-react';
import type { CalendarType, Gender } from '../types/bazi';
import { CITY_LONGITUDES } from '../lib/baziEngine';

export interface CalendarBirthFormValue {
  name: string;
  gender: Gender;
  calendarType: CalendarType;
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number;
  birthCity: string;
}

interface CalendarBirthModalProps {
  open: boolean;
  mode: 'create' | 'correct';
  requireLoginOnSubmit?: boolean;
  initial?: Partial<CalendarBirthFormValue>;
  submitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (value: CalendarBirthFormValue) => void;
}

const CITY_OPTIONS = Object.keys(CITY_LONGITUDES);

export const CalendarBirthModal: React.FC<CalendarBirthModalProps> = ({
  open,
  mode,
  requireLoginOnSubmit = false,
  initial,
  submitting = false,
  error = null,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState(initial?.name ?? '');
  const [gender, setGender] = useState<Gender | null>(
    mode === 'correct' && initial?.gender ? initial.gender : null
  );
  const [calendarType, setCalendarType] = useState<CalendarType>(
    initial?.calendarType ?? 'solar'
  );
  const [year, setYear] = useState(initial?.year ?? 1995);
  const [month, setMonth] = useState(initial?.month ?? 6);
  const [day, setDay] = useState(initial?.day ?? 15);
  const [unknownHour, setUnknownHour] = useState(initial?.hour === null);
  const [hour, setHour] = useState(initial?.hour ?? 12);
  const [minute, setMinute] = useState(initial?.minute ?? 0);
  const [birthCity, setBirthCity] = useState(initial?.birthCity ?? '台北市');

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? '');
    setGender(mode === 'correct' && initial?.gender ? initial.gender : null);
    setCalendarType(initial?.calendarType ?? 'solar');
    setYear(initial?.year ?? 1995);
    setMonth(initial?.month ?? 6);
    setDay(initial?.day ?? 15);
    setUnknownHour(initial?.hour === null);
    setHour(initial?.hour ?? 12);
    setMinute(initial?.minute ?? 0);
    setBirthCity(initial?.birthCity ?? '台北市');
  }, [open, mode, initial]);

  if (!open) return null;

  const canSubmit = name.trim().length > 0 && gender !== null && !submitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !gender) return;
    onSubmit({
      name: name.trim(),
      gender,
      calendarType,
      year: Math.max(1920, Math.min(2030, Number(year) || 1995)),
      month: Math.max(1, Math.min(12, Number(month) || 1)),
      day: Math.max(1, Math.min(31, Number(day) || 1)),
      hour: unknownHour ? null : Math.max(0, Math.min(23, Number(hour) || 0)),
      minute: unknownHour ? 0 : Math.max(0, Math.min(59, Number(minute) || 0)),
      birthCity,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[430px] max-h-[92vh] bg-[#12101A] border border-[#D4AF37]/40 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 bg-[#1A1424]">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#F3D57C]" />
            <h3 className="font-serif-tc text-sm font-black text-white">
              {mode === 'correct' ? '生辰填錯・免費修正一次' : '輸入生辰・開啟專屬行動月曆'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 text-zinc-200 hover:text-white"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          {mode === 'correct' ? (
            <div className="rounded-xl bg-amber-500/15 border border-amber-400/45 p-3 text-[11px] text-amber-100 leading-relaxed flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <p>
                每份已解鎖命盤提供<strong>免費修正生辰 1 次</strong>（不需再付 NT$49），修正後立即重新計算全年好日子，修正紀錄將留存後台備查，確認無誤再送出。
              </p>
            </div>
          ) : (
            <p className="text-xs text-zinc-300 leading-relaxed">
              {requireLoginOnSubmit
                ? '輸入出生資料後點擊下方按鈕以 LINE 登入（生辰會自動保留不遺失），登入完成立即免費看本月＋下個月好日子。'
                : '輸入出生資料後立即免費看本月＋下個月好日子，未來升級「終身命盤」也會自動沿用這份生辰，免重複填寫。'}
            </p>
          )}

          {/* Name */}
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-300 font-bold">
              暱稱／稱呼（可區分多份命盤，如「自己」「老公」）
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="輸入暱稱或姓名"
              maxLength={24}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {/* Gender (Unselected by default, required) */}
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-300 font-bold">
              選擇性別（<span className="text-[#FF9BB0]">必選</span>，決定八字大運順逆排法）
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'female' as Gender, label: '女性（坤造）' },
                { id: 'male' as Gender, label: '男性（乾造）' },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGender(g.id)}
                  className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                    gender === g.id
                      ? 'bg-[#C81E3A]/25 border-[#C81E3A] text-white'
                      : 'bg-white/[0.03] border-white/12 text-zinc-300 hover:border-white/30'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            {name.trim().length > 0 && gender === null && (
              <p className="text-[11px] text-[#F3D57C]">請點選「女性」或「男性」才能繼續</p>
            )}
          </div>

          {/* Calendar Type + Date */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-zinc-300 font-bold">出生年月日</label>
              <div className="inline-flex rounded-lg bg-white/5 p-0.5 border border-white/10">
                {(['solar', 'lunar'] as CalendarType[]).map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => setCalendarType(ct)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                      calendarType === ct ? 'bg-[#C81E3A] text-white' : 'text-zinc-400'
                    }`}
                  >
                    {ct === 'solar' ? '國曆 (西元)' : '農曆'}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">年份</span>
                <input
                  type="number"
                  min={1920}
                  max={2030}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || 1995)}
                  className="w-full px-2.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-center text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">月份</span>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="w-full px-2 py-2.5 rounded-xl bg-[#1A1624] border border-white/15 text-center text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {m} 月
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">日期</span>
                <select
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                  className="w-full px-2 py-2.5 rounded-xl bg-[#1A1624] border border-white/15 text-center text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d} 日
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Birth Time */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-zinc-300 font-bold">出生時間</label>
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unknownHour}
                  onChange={(e) => setUnknownHour(e.target.checked)}
                  className="accent-[#D4AF37]"
                />
                忘記出生時間
              </label>
            </div>
            {!unknownHour && (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={hour}
                  onChange={(e) => setHour(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#1A1624] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')} 時
                    </option>
                  ))}
                </select>
                <select
                  value={minute}
                  onChange={(e) => setMinute(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#1A1624] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  {[0, 15, 30, 45].map((m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, '0')} 分
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Birth City */}
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-300 font-bold">出生地點（真太陽時校正）</label>
            <select
              value={birthCity}
              onChange={(e) => setBirthCity(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#1A1624] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
            >
              {CITY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="text-xs text-rose-300 font-bold text-center">{error}</p>}

          <button
            type="submit"
            disabled={!canSubmit}
            className={`w-full py-3.5 rounded-xl font-black text-sm hover:brightness-110 disabled:opacity-40 transition flex items-center justify-center gap-1.5 shadow-lg ${
              requireLoginOnSubmit
                ? 'bg-[#06C755] text-white'
                : 'bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {submitting
              ? '儲存並計算中…'
              : mode === 'correct'
              ? '確認修正生辰（限一次・重新計算）'
              : requireLoginOnSubmit
              ? '儲存生辰並用 LINE 登入・免費看本月＋下個月'
              : '立即看我的本月＋下個月好日子'}
          </button>
        </form>
      </div>
    </div>
  );
};
