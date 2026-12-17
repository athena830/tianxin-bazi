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
 * Generates an RFC 5545 compliant UTF-8 .ics calendar file strictly within [rangeStart, rangeEnd]:
 * 1. Monthly focus all-day event with FIXED UID based on chartId + true solar-term month (fullStartDate),
 *    so importing the full 1-year .ics after a free 2-month .ics cleanly overwrites the same month without duplicates.
 * 2. One merged all-day event per lucky day with FIXED UID (chartId + date + lucky).
 * 3. Supports SEQUENCE increments & STATUS:CANCELLED events after a 1-time birth correction so previously imported
 *    calendars update/remove stale dates cleanly.
 */
export function generateBaziCalendarIcs(
  calendar: CalendarResult,
  allowedMonths: CalendarMonth[],
  options: {
    rangeStart: string;
    rangeEnd: string;
    chartId: string;
    sequence?: number;
    cancelledLuckyDates?: string[];
  }
): string {
  const nowStamp = formatUtcStamp(new Date());
  const { rangeStart, rangeEnd, chartId } = options;
  const sequence = Math.max(0, Math.round(options.sequence ?? 0));
  const safeChartId = (chartId || 'default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'default';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tianxin Xiangu//Bazi Action Calendar//ZH-TW',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`天心仙姑・${calendar.ownerName} 行動月曆`)}`,
    'X-WR-TIMEZONE:Asia/Taipei',
  ];

  // Deduplicate by dateStr for lucky days
  const emittedLuckyDates = new Set<string>();

  for (const m of allowedMonths) {
    // 1. Monthly focus event: UID strictly bound to chartId + true solar-term start (m.fullStartDate), NOT clipped startDate!
    const eventStart = m.startDate < rangeStart ? rangeStart : m.startDate;
    if (eventStart <= rangeEnd && eventStart >= rangeStart) {
      const monthStartDt = ymdToIcsDate(eventStart);
      const monthNextDt = nextDayIcsDate(eventStart);
      const stableSolarMonthKey = ymdToIcsDate(m.fullStartDate || m.startDate);
      const monthSummary = `【天心月曆】${m.keyword}（${m.solarTermName}換月・${m.ganZhi}）`;
      const monthDesc = [
        `節氣月區間：${m.startDate} ～ ${m.endDate}`,
        `月柱：${m.ganZhi}（${m.tenGod}｜${m.isFavorable ? '喜用神加分' : m.isUnfavorable ? '忌神提醒' : '平穩轉換'}）`,
        `適合做：${m.goodFor.join('、')}`,
        `先避開：${m.avoid.join('、')}`,
        `— 天心仙姑八字行動月曆（bazi.yuhuang.site）`,
      ].join('\n');

      lines.push(
        'BEGIN:VEVENT',
        `UID:tianxin-${safeChartId}-${stableSolarMonthKey}-month@bazi.yuhuang.site`,
        `DTSTAMP:${nowStamp}`,
        `SEQUENCE:${sequence}`,
        `DTSTART;VALUE=DATE:${monthStartDt}`,
        `DTEND;VALUE=DATE:${monthNextDt}`,
        `SUMMARY:${escapeIcsText(monthSummary)}`,
        `DESCRIPTION:${escapeIcsText(monthDesc)}`,
        'STATUS:CONFIRMED',
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      );
    }

    // 2. Lucky days (strictly excluding avoid days and any date outside [rangeStart, rangeEnd])
    for (const day of m.luckyDays) {
      if (day.isAvoid) continue;
      if (day.dateStr < rangeStart || day.dateStr > rangeEnd) continue;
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
        `UID:tianxin-${safeChartId}-${dtStart}-lucky@bazi.yuhuang.site`,
        `DTSTAMP:${nowStamp}`,
        `SEQUENCE:${sequence}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(desc)}`,
        'STATUS:CONFIRMED',
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      );
    }
  }

  // 3. Emit STATUS:CANCELLED events for dates removed after a 1-time birth correction
  if (options.cancelledLuckyDates && options.cancelledLuckyDates.length > 0) {
    const cancelSeq = Math.max(1, sequence);
    for (const oldDate of options.cancelledLuckyDates) {
      if (emittedLuckyDates.has(oldDate)) continue;
      const dtStart = ymdToIcsDate(oldDate);
      const dtEnd = nextDayIcsDate(oldDate);
      lines.push(
        'BEGIN:VEVENT',
        `UID:tianxin-${safeChartId}-${dtStart}-lucky@bazi.yuhuang.site`,
        `DTSTAMP:${nowStamp}`,
        `SEQUENCE:${cancelSeq}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `SUMMARY:${escapeIcsText('【天心】已因生辰修正取消此日提醒')}`,
        'STATUS:CANCELLED',
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadIcsFile(icsContent: string, filename = '天心仙姑行動月曆.ics'): void {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
