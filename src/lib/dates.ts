/** Tarih yardımcıları. Uygulama şimdilik sadece Türkiye için; cihaz saati Türkiye saati kabul edilir. */

const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

/** Haftanın Pazartesi 00:00'ı. */
export function startOfWeek(d: Date): Date {
  const r = startOfDay(d);
  const day = (r.getDay() + 6) % 7; // Pazartesi = 0
  r.setDate(r.getDate() - day);
  return r;
}

export function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const pad = (n: number) => String(n).padStart(2, '0');

export function formatTime(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** "Pazartesi, 5 Ocak" */
export function formatDayLong(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** Ay "YYYY-MM" metniyle taşınır; metin sırası zaman sırasıdır. */
export const currentMonth = (): string => toLocalDateString(new Date()).slice(0, 7);

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return toLocalDateString(new Date(y, m - 1 + n, 1)).slice(0, 7);
}

/** "Aralık 2026" */
export function formatMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** "Pzt 5" */
export function formatDayShort(d: Date): string {
  return `${DAYS_SHORT[d.getDay()]} ${d.getDate()}`;
}

/** "Pzt" */
export function dayShortName(d: Date): string {
  return DAYS_SHORT[d.getDay()];
}

export function dayName(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return DAYS[date.getDay()];
}

/** "5 Oca" */
export function formatDateShort(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

/** "5 - 11 Ocak" veya "29 Aralık - 4 Ocak" */
export function formatWeekRange(weekStart: Date): string {
  const end = addDays(weekStart, 6);
  if (weekStart.getMonth() === end.getMonth()) {
    return `${weekStart.getDate()} - ${end.getDate()} ${MONTHS[end.getMonth()]}`;
  }
  return `${weekStart.getDate()} ${MONTHS[weekStart.getMonth()]} - ${end.getDate()} ${MONTHS[end.getMonth()]}`;
}

/** Yerel tarihi "YYYY-MM-DD" olarak döndürür (repeatUntil için). */
export function toLocalDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}
