import type { CalendarMonth, CalendarResult } from '../types/calendar';

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function ymdToIcsDate(ymd: string): string {
  return ymd.replace(/-/g, '');
}

function nextDayIcsDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + 1));
  return `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, '0')}${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

function formatUtcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(
    date.getUTCDate()
  ).padStart(2, '0')}T${String(date.getUTCHours()).padStart(2, '0')}${String(
    date.getUTCMinutes()
  ).padStart(2, '0')}${String(date.getUTCSeconds()).padStart(2, '0')}Z`;
}

/**
 * Generates an RFC 5545 compliant UTF-8 .ics calendar file containing:
 * 1. Monthly focus all-day event on the 1st day of each allowed solar-term month
 * 2. One merged all-day event per lucky day (NEVER includes avoid days or locked days)
 */
export function generateBaziCalendarIcs(
  calendar: CalendarResult,
  allowedMonths: CalendarMonth[],
  options?: { freeRangeStart?: string; freeRangeEnd?: string; unlocked?: boolean }
): string {
  const nowStamp = formatUtcStamp(new Date());
  const unlocked = Boolean(options?.unlocked);
  const rangeStart = options?.freeRangeStart || '';
  const rangeEnd = options?.freeRangeEnd || '';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tianxin Xiangu//Bazi Action Calendar 2027//ZH-TW',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`天心仙姑・${calendar.ownerName} ${calendar.year} 行動月曆`)}`,
    'X-WR-TIMEZONE:Asia/Taipei',
  ];

  // Deduplicate by dateStr for lucky days just in case
  const emittedLuckyDates = new Set<string>();

  for (const m of allowedMonths) {
    // 1. Monthly focus event on the 1st day of the solar-term month
    const monthStartDt = ymdToIcsDate(m.startDate);
    const monthNextDt = nextDayIcsDate(m.startDate);
    const monthSummary = `【天心月曆】${m.keyword}（${m.solarTermName}換月・${m.ganZhi}）`;
    const monthDesc = [
      `${calendar.year} 命理第 ${m.index} 月（${m.startDate} ～ ${m.endDate}）`,
      `月柱：${m.ganZhi}（${m.tenGod}｜${m.isFavorable ? '喜用神加分' : m.isUnfavorable ? '忌神提醒' : '平穩轉換'}）`,
      `適合做：${m.goodFor.join('、')}`,
      `先避開：${m.avoid.join('、')}`,
      `— 天心仙姑八字行動月曆（bazi.yuhuang.site）`,
    ].join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:tianxin-month-${calendar.year}-${m.index}-${monthStartDt}@bazi.yuhuang.site`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${monthStartDt}`,
      `DTEND;VALUE=DATE:${monthNextDt}`,
      `SUMMARY:${escapeIcsText(monthSummary)}`,
      `DESCRIPTION:${escapeIcsText(monthDesc)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    );

    // 2. Lucky days (strictly excluding avoid days and out-of-range locked days)
    for (const day of m.luckyDays) {
      if (day.isAvoid) continue;
      if (!unlocked && rangeStart && rangeEnd) {
        if (day.dateStr < rangeStart || day.dateStr > rangeEnd) continue;
      }
      if (emittedLuckyDates.has(day.dateStr)) continue;
      emittedLuckyDates.add(day.dateStr);

      const dtStart = ymdToIcsDate(day.dateStr);
      const dtEnd = nextDayIcsDate(day.dateStr);
      const summary = `【天心】${day.title}`;
      const desc = [
        `當日干支：${day.ganZhi}（星期${day.weekday}）`,
        `標籤：${day.labels.join('＋')}`,
        `適合做：${day.goodFor}`,
        `為什麼：${day.reason}`,
        `— 天心仙姑八字行動月曆（bazi.yuhuang.site）`,
      ].join('\n');

      lines.push(
        'BEGIN:VEVENT',
        `UID:tianxin-day-${dtStart}-${calendar.dayMaster}@bazi.yuhuang.site`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(desc)}`,
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadIcsFile(icsContent: string, filename: string): void {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
