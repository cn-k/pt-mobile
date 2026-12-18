import type { Availability, AvailabilitySlot } from '@/lib/api';
import { startOfWeek, toLocalDateString } from '@/lib/dates';

export const WEEKDAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/** "09:30" -> 570 */
export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** 570 -> "09:30" */
export function fromMinutes(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** JS Date -> 1 (Pazartesi) ... 7 (Pazar) */
export function weekdayOf(date: Date): number {
  return date.getDay() === 0 ? 7 : date.getDay();
}

/** O tarihte geçerli aralıklar (o haftaya özel düzen varsa o); saat sınırı yoksa null. */
export function slotsOn(hours: Availability | undefined, date: Date): AvailabilitySlot[] | null {
  if (!hours) return null;
  const week = toLocalDateString(startOfWeek(date));
  const special = hours.weeks?.find((w) => w.weekStart === week);
  if (special) return special.slots;
  return (hours.restricted ?? hours.slots.length > 0) ? hours.slots : null;
}

/** Sınır yoksa her ders uygundur; varsa ders o günün aralıklarından birine tamamen sığmalı. */
export function fitsAvailability(hours: Availability | undefined, date: Date, startMinutes: number, durationMinutes: number): boolean {
  const slots = slotsOn(hours, date);
  if (!slots) return true;
  const end = startMinutes + durationMinutes;
  return slots.some((s) => s.weekday === weekdayOf(date) && startMinutes >= toMinutes(s.start) && end <= toMinutes(s.end));
}

export function dayRanges(slots: AvailabilitySlot[], weekday: number): string {
  return slots
    .filter((s) => s.weekday === weekday)
    .map((s) => `${s.start}–${s.end}`)
    .join(', ');
}

/** Profil satırı için kısa özet: "Pzt–Cum 09:00–18:00 · Cmt 10:00–14:00" */
export function summarize(slots: AvailabilitySlot[]): string {
  const byDay = WEEKDAYS.map((_, i) => dayRanges(slots, i + 1));
  const parts: string[] = [];
  let i = 0;
  while (i < 7) {
    if (!byDay[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < 7 && byDay[j + 1] === byDay[i]) j++;
    parts.push(`${j > i ? `${SHORT[i]}–${SHORT[j]}` : SHORT[i]} ${byDay[i]}`);
    i = j + 1;
  }
  return parts.join(' · ');
}
