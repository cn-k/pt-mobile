import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';

import type { Availability, BusyRange } from '@/lib/api';
import { dayRanges, fitsAvailability, slotsOn, weekdayOf, WEEKDAYS } from '@/lib/availability';
import { addDays, formatDayLong, formatDayShort, isSameDay, startOfDay } from '@/lib/dates';

import { Button, Card, Chip, Txt, Wrap } from './ui';

/** Varsayılan görünen saat aralığı (başlangıç dakikası); gece ve erken saatler "göster" ile ya da o saatte açık varsa kendiliğinden açılır. */
const DAY_FIRST = 6 * 60;
const DAY_LAST = 22 * 60 + 30;
const ALL_LAST = 23 * 60 + 30;
const range = (from: number, to: number) => Array.from({ length: (to - from) / 30 + 1 }, (_, i) => from + i * 30);
const DAY_SLOTS = range(DAY_FIRST, DAY_LAST);
const ALL_SLOTS = range(0, ALL_LAST);
const NIGHT_SLOTS = ALL_SLOTS.filter((m) => m < DAY_FIRST || m > DAY_LAST);

const label = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`;

/** Seçili gün ve dakika gelecekte, (varsa) hocanın çalışma saatleri içinde ve hocanın başka dersiyle çakışmıyor mu? */
export function isSlotOpen(
  day: Date,
  minutes: number,
  duration: number,
  hours: Availability | undefined,
  busy?: BusyRange[],
): boolean {
  return slotStart(day, minutes) > new Date() && fitsAvailability(hours, day, minutes, duration) && !isBusy(day, minutes, duration, busy);
}

/** Bu saat aralığı hocanın dolu saatlerinden biriyle çakışıyor mu? */
export function isBusy(day: Date, minutes: number, duration: number, busy: BusyRange[] | undefined): boolean {
  if (!busy || busy.length === 0) return false;
  const start = slotStart(day, minutes).getTime();
  const end = start + duration * 60000;
  return busy.some((b) => new Date(b.startsAt).getTime() < end && new Date(b.endsAt).getTime() > start);
}

export function slotStart(day: Date, minutes: number): Date {
  const start = new Date(day);
  start.setMinutes(minutes);
  return start;
}

/** Gün ve saat seçimi. Saatler 30 dakikalık adımlarla seçilir, böylece backend kuralıyla uyumlu kalır. */
export function SlotPicker({
  day,
  slot,
  duration,
  hours,
  busy,
  current,
  dayCount = 28,
  past = false,
  firstDay,
  onDayChange,
  onSlotChange,
}: {
  day: Date;
  /** Gün başından itibaren dakika. */
  slot: number | null;
  duration: number;
  /** Hocanın çalışma saatleri; verilmezse her saat açık. */
  hours?: Availability;
  /** Hocanın dolu saatleri; bu saatler seçilemez ve "dolu" yazar. */
  busy?: BusyRange[];
  /** Saati değiştirilen dersin şimdiki başlangıcı; ızgarada işaretli ve seçilemez görünür. */
  current?: Date;
  dayCount?: number;
  /** Geçmiş saatler de seçilebilir (yapılmış kişisel antrenman). */
  past?: boolean;
  /** İlk gün; verilmezse bugün. */
  firstDay?: Date;
  onDayChange: (day: Date) => void;
  onSlotChange: (minutes: number) => void;
}) {
  const firstTime = firstDay?.getTime();
  const days = useMemo(
    () => Array.from({ length: dayCount }, (_, i) => addDays(startOfDay(firstTime === undefined ? new Date() : new Date(firstTime)), i)),
    [dayCount, firstTime],
  );
  const [showNight, setShowNight] = useState(false);
  const now = new Date();
  const dayClosed = (d: Date) => slotsOn(hours, d)?.some((h) => h.weekday === weekdayOf(d)) === false;
  const open = slotsOn(hours, day);
  const ranges = open ? dayRanges(open, weekdayOf(day)) : '';
  // Gece/erken saatler: hocanın o gün bu saatlerde açık saati varsa ya da seçili/şimdiki saat oradaysa kendiliğinden açılır.
  const isNight = (m: number) => m < DAY_FIRST || m > DAY_LAST;
  const nightForced =
    (slot !== null && isNight(slot)) ||
    (current !== undefined && isNight(current.getHours() * 60 + current.getMinutes()) && isSameDay(current, day)) ||
    (open !== null && NIGHT_SLOTS.some((m) => fitsAvailability(hours, day, m, 30)));
  const slots = showNight || nightForced ? ALL_SLOTS : DAY_SLOTS;

  return (
    <>
      <Card>
        <Txt bold>Gün</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {days.map((d) => (
            <Chip
              key={d.toISOString()}
              label={isSameDay(d, now) ? 'Bugün' : formatDayShort(d)}
              selected={isSameDay(d, day)}
              disabled={dayClosed(d)}
              onPress={() => onDayChange(d)}
            />
          ))}
        </ScrollView>
        <Txt muted size={13}>
          {formatDayLong(day)}
        </Txt>
      </Card>

      <Card>
        <Txt bold>Saat</Txt>
        {open ? (
          <Txt muted size={13}>
            {ranges
              ? `Hocanın ${WEEKDAYS[weekdayOf(day) - 1]} çalışma saatleri: ${ranges}`
              : `Hocan bu ${WEEKDAYS[weekdayOf(day) - 1]} çalışmıyor. Başka bir gün seçin.`}
          </Txt>
        ) : null}
        <Wrap>
          {slots.map((m) => {
            const isCurrent = current !== undefined && slotStart(day, m).getTime() === current.getTime();
            const taken = !isCurrent && isBusy(day, m, duration, busy);
            return (
              <Chip
                key={m}
                label={isCurrent ? `${label(m)} · şimdiki` : taken ? `${label(m)} · dolu` : label(m)}
                selected={slot === m}
                disabled={isCurrent || (!past && !isSlotOpen(day, m, duration, hours, busy))}
                onPress={() => onSlotChange(m)}
              />
            );
          })}
        </Wrap>
        {!nightForced ? (
          <Button
            small
            variant="secondary"
            title={showNight ? 'Gece ve erken saatleri gizle' : 'Gece ve erken saatleri göster (00:00–06:00, 23:00–24:00)'}
            onPress={() => setShowNight((v) => !v)}
          />
        ) : null}
      </Card>
    </>
  );
}
