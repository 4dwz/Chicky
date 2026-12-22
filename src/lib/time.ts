// Time helpers for Asia/Amman.
// Jordan has used UTC+3 all year since 2022 (no daylight saving), so a fixed
// offset is exact and does not depend on the phone's own time zone setting.
// In the full app the server decides times; this file only formats them.

export const AMMAN_OFFSET_MIN = 180;
const OFFSET_MS = AMMAN_OFFSET_MIN * 60_000;
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** 'YYYY-MM-DD' for the Amman calendar date of a moment. */
export function dateKey(ms: number): string {
  const d = new Date(ms + OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * A working day runs from 5 AM to 5 AM, so closing tasks done (or missed)
 * after midnight still belong to the night that just ended.
 */
export const DAY_CUTOFF_MIN = 5 * 60;
export function businessDate(ms: number): string {
  return dateKey(ms - DAY_CUTOFF_MIN * MIN);
}

/** UTC ms of Amman midnight at the start of the given date key. */
export function startOfDay(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - OFFSET_MS;
}

export function addDays(key: string, days: number): string {
  return dateKey(startOfDay(key) + days * DAY + 2 * HOUR);
}

/** 'HH:mm' -> minutes after midnight. */
export function hhmmToMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minToHhmm(total: number): string {
  const t = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60);
  const m = t % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Amman local time on a date -> UTC ms. Minutes can exceed 1440 (after midnight). */
export function atMinutes(key: string, minutes: number): number {
  return startOfDay(key) + minutes * MIN;
}

export function minutesOfDay(ms: number): number {
  const d = new Date(ms + OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function formatClock(ms: number, lang: 'ar' | 'en'): string {
  return formatHhmm(minToHhmm(minutesOfDay(ms)), lang);
}

/** 12-hour clock, as people in Jordan read it: 10:45 ص / 10:45 AM */
export function formatHhmm(hhmm: string, lang: 'ar' | 'en'): string {
  const total = hhmmToMin(hhmm);
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const am = h24 < 12;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const suffix = lang === 'ar' ? (am ? 'ص' : 'م') : am ? 'AM' : 'PM';
  return `${h12}:${String(m).padStart(2, '0')}\u00A0${suffix}`;
}

const MONTHS_AR = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS_SHORT_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
export const WEEKDAYS_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function weekday(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function monthName(key: string, lang: 'ar' | 'en'): string {
  const m = Number(key.split('-')[1]) - 1;
  const y = key.split('-')[0];
  return `${lang === 'ar' ? MONTHS_AR[m] : MONTHS_EN[m]} ${y}`;
}

export function formatDate(key: string, lang: 'ar' | 'en'): string {
  const [y, m, d] = key.split('-').map(Number);
  const wd = weekday(key);
  return lang === 'ar'
    ? `${DAYS_AR[wd]} ${d} ${MONTHS_AR[m - 1]}`
    : `${DAYS_EN[wd]}, ${d} ${MONTHS_EN[m - 1]} ${y}`;
}

export function daysInMonth(key: string): number {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
