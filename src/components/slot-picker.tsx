import { useMemo } from 'react';
import { ScrollView } from 'react-native';

import type { AvailabilitySlot } from '@/lib/api';
import { dayRanges, fitsAvailability, weekdayOf, WEEKDAYS } from '@/lib/availability';
import { addDays, formatDayLong, formatDayShort, isSameDay, startOfDay } from '@/lib/dates';

import { Card, Chip, Txt, Wrap } from './ui';

const FIRST_HOUR = 6;
const LAST_SLOT_HOUR = 22.5;

const label = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`;

/** Seçili gün ve dakika gelecekte ve (varsa) hocanın çalışma saatleri içinde mi? */
export function isSlotOpen(day: Date, minutes: number, duration: number, hours: AvailabilitySlot[]): boolean {
  return slotStart(day, minutes) > new Date() && fitsAvailability(hours, day, minutes, duration);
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
  dayCount = 28,
  onDayChange,
  onSlotChange,
}: {
  day: Date;
  /** Gün başından itibaren dakika. */
  slot: number | null;
  duration: number;
  /** Hocanın çalışma saatleri; boşsa her saat açık. */
  hours: AvailabilitySlot[];
  dayCount?: number;
  onDayChange: (day: Date) => void;
  onSlotChange: (minutes: number) => void;
}) {
  const days = useMemo(() => Array.from({ length: dayCount }, (_, i) => addDays(startOfDay(new Date()), i)), [dayCount]);
  const slots = useMemo(() => {
    const result: number[] = [];
    for (let m = FIRST_HOUR * 60; m <= LAST_SLOT_HOUR * 60; m += 30) result.push(m);
    return result;
  }, []);
  const now = new Date();
  const dayClosed = (d: Date) => hours.length > 0 && !hours.some((h) => h.weekday === weekdayOf(d));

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
        {hours.length > 0 ? (
          <Txt muted size={13}>
            {dayRanges(hours, weekdayOf(day))
              ? `Hocanın ${WEEKDAYS[weekdayOf(day) - 1]} çalışma saatleri: ${dayRanges(hours, weekdayOf(day))}`
              : `Hocan ${WEEKDAYS[weekdayOf(day) - 1]} günleri çalışmıyor. Başka bir gün seçin.`}
          </Txt>
        ) : null}
        <Wrap>
          {slots.map((m) => (
            <Chip
              key={m}
              label={label(m)}
              selected={slot === m}
              disabled={!isSlotOpen(day, m, duration, hours)}
              onPress={() => onSlotChange(m)}
            />
          ))}
        </Wrap>
      </Card>
    </>
  );
}
