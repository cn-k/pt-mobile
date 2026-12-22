import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, dayShortName, formatDayLong, formatWeekRange, isSameDay } from '@/lib/dates';

import { IconButton, Row, Txt, useColors } from './ui';

/**
 * Hafta başlığı (‹ 28 Aralık - 3 Ocak ›) ve yedi günlük şerit. Takvim ve Çalışma saatleri aynı görünümü kullanır;
 * her günün altındaki işaret ve ekran okuyucu metni ekrana göre `marks` ve `describe` ile verilir.
 */
export function WeekStrip({
  weekStart,
  selected,
  onSelect,
  onPrevWeek,
  onNextWeek,
  title,
  marks,
  describe,
}: {
  /** Haftanın pazartesisi. */
  weekStart: Date;
  selected: Date;
  onSelect: (day: Date) => void;
  /** Verilmezse (ya da undefined) ilgili ok görünmez, örneğin geçmişe gidilemeyen ekranda. */
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
  /** Varsayılan: "28 Aralık - 3 Ocak". */
  title?: string;
  /** Günün altındaki küçük işaret (nokta, "Kapalı" vb.). */
  marks?: (day: Date) => ReactNode;
  describe?: (day: Date) => string;
}) {
  const c = useColors();
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  return (
    <View style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        {onPrevWeek ? (
          <IconButton icon="chevronLeft" accessibilityLabel="Önceki hafta" onPress={onPrevWeek} />
        ) : (
          <View style={{ width: 36, height: 36 }} />
        )}
        <Txt bold>{title ?? formatWeekRange(weekStart)}</Txt>
        {onNextWeek ? (
          <IconButton icon="chevron" accessibilityLabel="Sonraki hafta" onPress={onNextWeek} />
        ) : (
          <View style={{ width: 36, height: 36 }} />
        )}
      </Row>
      <Row style={{ gap: 4 }}>
        {days.map((day) => {
          const isSelected = isSameDay(day, selected);
          const isToday = isSameDay(day, today);
          const fg = isSelected || isToday ? c.primary : c.text;
          return (
            <Pressable
              key={day.toISOString()}
              onPress={() => onSelect(day)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={describe ? describe(day) : formatDayLong(day)}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: 8,
                borderRadius: 14,
                gap: 2,
                backgroundColor: isSelected ? c.primaryTint : c.card,
                borderWidth: 1.5,
                borderColor: isSelected ? c.primary : 'transparent',
              }}>
              <Txt size={12} color={isSelected ? c.primary : c.muted}>
                {dayShortName(day)}
              </Txt>
              <Txt bold size={17} color={fg}>
                {day.getDate()}
              </Txt>
              {marks ? marks(day) : null}
            </Pressable>
          );
        })}
      </Row>
    </View>
  );
}
