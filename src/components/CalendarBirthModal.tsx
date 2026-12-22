import React, { useEffect, useState } from 'react';
import { AlertTriangle, Sparkles, X } from 'lucide-react';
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
  initial?: Partial<CalendarBirthFormValue>;
  submitLabel?: string;
  submitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (value: CalendarBirthFormValue) => void;
}

const CITY_OPTIONS = Object.keys(CITY_LONGITUDES);

function validateRealDate(
  calendarType: CalendarType,
  yearStr: string,
  monthStr: string,
  dayStr: string
): { ok: true; year: number; month: number; day: number } | { ok: false; message: string } {
  if (!yearStr.trim() || !monthStr.trim() || !dayStr.trim()) {
    return { ok: false, message: '' };
  }
  const y = Number(yearStr);
  const m = Number(monthStr);
  const d = Number(dayStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return { ok: false, message: '出生年月日必須為整數' };
  }
  if (y < 1920 || y > 2030) {
    return { ok: false, message: '出生年份請介於 1920 至 2030 年' };
  }
  if (m < 1 || m > 12) {
    return { ok: false, message: '月份請選擇 1 至 12 月' };
  }
  if (calendarType === 'solar') {
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
      return { ok: false, message: `國曆 ${y}/${m}/${d} 不是真實存在的日期，請重新確認` };
    }
  } else if (d < 1 || d > 30) {
    return { ok: false, message: '農曆日期請介於 1 至 30 日' };
  }
  return { ok: true, year: y, month: m, day: d };
}

export const CalendarBirthModal: React.FC<CalendarBirthModalProps> = ({
  open,
  mode,
  initial,
  submitLabel,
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
  // Strictly empty by default in 'create' mode (no 1995-06-15 placeholder default!)
  const [yearStr, setYearStr] = useState(
    mode === 'correct' && initial?.year ? String(initial.year) : ''
  );
  const [monthStr, setMonthStr] = useState(
    mode === 'correct' && initial?.month ? String(initial.month) : ''
  );
  const [dayStr, setDayStr] = useState(
    mode === 'correct' && initial?.day ? String(initial.day) : ''
  );
  const [unknownHour, setUnknownHour] = useState(
    mode === 'correct' ? initial?.hour === null : false
  );
  const [hourStr, setHourStr] = useState(
    mode === 'correct' && initial?.hour !== null && initial?.hour !== undefined
      ? String(initial.hour)
      : ''
  );
  const [minute, setMinute] = useState(mode === 'correct' ? initial?.minute ?? 0 : 0);
  const [birthCity, setBirthCity] = useState(initial?.birthCity ?? '台北市');

  useEffect(() => {
    if (!open) return;
    setName(mode === 'correct' ? initial?.name ?? '' : '');
    setGender(mode === 'correct' && initial?.gender ? initial.gender : null);
    setCalendarType(mode === 'correct' ? initial?.calendarType ?? 'solar' : 'solar');
    setYearStr(mode === 'correct' && initial?.year ? String(initial.year) : '');
    setMonthStr(mode === 'correct' && initial?.month ? String(initial.month) : '');
    setDayStr(mode === 'correct' && initial?.day ? String(initial.day) : '');
    setUnknownHour(mode === 'correct' ? initial?.hour === null : false);
    setHourStr(
      mode === 'correct' && initial?.hour !== null && initial?.hour !== undefined
        ? String(initial.hour)
        : ''
    );
    setMinute(mode === 'correct' ? initial?.minute ?? 0 : 0);
    setBirthCity(mode === 'correct' ? initial?.birthCity ?? '台北市' : '台北市');
  }, [open, mode, initial]);

  if (!open) return null;

  const dateCheck = validateRealDate(calendarType, yearStr, monthStr, dayStr);
  const hourValid =
    unknownHour || (hourStr.trim() !== '' && Number.isInteger(Number(hourStr)) && Number(hourStr) >= 0 && Number(hourStr) <= 23);

  const canSubmit =
    name.trim().length > 0 &&
    gender !== null &&
    dateCheck.ok &&
    hourValid &&
    birthCity.trim().length > 0 &&
    !submitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !gender || !dateCheck.ok) return;
    onSubmit({
      name: name.trim(),
      gender,
      calendarType,
      year: dateCheck.year,
      month: dateCheck.month,
      day: dateCheck.day,
      hour: unknownHour ? null : Number(hourStr),
      minute: unknownHour ? 0 : minute,
      birthCity,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[430px] max-h-[92vh] bg-[#12101A] border border-[#D4AF37]/40 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 bg-[#1A1424]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#F3D57C]" />
            <h3 className="font-serif-tc text-sm font-black text-white">
              {mode === 'correct' ? '生辰填錯・免費修正一次' : '建立個人生辰資料'}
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
                每份已解鎖命盤提供<strong>免費修正生辰 1 次</strong>（不需重複付費），修正後將立即重新計算八字內容，修正紀錄會留存後台備查，請確認無誤再送出。
              </p>
            </div>
          ) : (
            <p className="text-xs text-zinc-300 leading-relaxed">
              這份生辰將綁定於您的 LINE 帳號，送出後即可立即開啟個人化預覽，未來使用<strong className="text-[#F3D57C]">終身命盤、感情正緣或其他個人服務</strong>時也會直接沿用，免重複填寫。
            </p>
          )}

          {/* Name */}
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-300 font-bold">
              暱稱／稱呼（<span className="text-[#FF9BB0]">必填</span>，可區分多份命盤如「自己」「老公」）
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="請輸入暱稱或姓名"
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
              <p className="text-[11px] text-[#F3D57C]">請點選「女性」或「男性」</p>
            )}
          </div>

          {/* Calendar Type + Date (Strictly empty initially, no 1995-06-15 default) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-zinc-300 font-bold">
                出生年月日（<span className="text-[#FF9BB0]">必填</span>）
              </label>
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
                <span className="text-[10px] text-zinc-400">西元年</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1920}
                  max={2030}
                  value={yearStr}
                  onChange={(e) => setYearStr(e.target.value)}
                  placeholder="如 1992"
                  className="w-full px-2.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-center text-sm font-bold text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">月份</span>
                <select
                  value={monthStr}
                  onChange={(e) => setMonthStr(e.target.value)}
                  className="w-full px-2 py-2.5 rounded-xl bg-[#1A1624] border border-white/15 text-center text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="">請選擇</option>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={String(m)}>
                      {m} 月
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">日期</span>
                <select
                  value={dayStr}
                  onChange={(e) => setDayStr(e.target.value)}
                  className="w-full px-2 py-2.5 rounded-xl bg-[#1A1624] border border-white/15 text-center text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="">請選擇</option>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={String(d)}>
                      {d} 日
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {!dateCheck.ok && dateCheck.message && (
              <p className="text-[11px] text-rose-300 font-bold">{dateCheck.message}</p>
            )}
          </div>

          {/* Birth Time (Required: either select hour OR check unknown) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-zinc-300 font-bold">
                出生時間（<span className="text-[#FF9BB0]">必填</span>）
              </label>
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
                  value={hourStr}
                  onChange={(e) => setHourStr(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#1A1624] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="">請選擇時辰</option>
                  {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                    <option key={h} value={String(h)}>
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
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] font-black text-sm hover:brightness-110 disabled:opacity-40 transition flex items-center justify-center gap-1.5 shadow-lg"
          >
            <Sparkles className="w-4 h-4" />
            {submitting
              ? '儲存並計算中…'
              : mode === 'correct'
              ? '確認修正生辰（限一次・重新計算）'
              : submitLabel || '儲存生辰並開始查看'}
          </button>
        </form>
      </div>
    </div>
  );
};
