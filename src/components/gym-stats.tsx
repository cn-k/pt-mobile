import { View } from 'react-native';

import type { GymCounts } from '@/lib/api';
import { addMonths, currentMonth, formatMonth } from '@/lib/dates';

import { IconButton, Row, StatTile, Txt } from './ui';

/** "‹ Aralık 2026 ›"; `month` "YYYY-MM", bu aydan ileri gidilmez. */
export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const latest = month >= currentMonth();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <IconButton icon="chevronLeft" accessibilityLabel="Önceki ay" onPress={() => onChange(addMonths(month, -1))} />
      <Txt bold size={16}>
        {formatMonth(month)}
      </Txt>
      {latest ? (
        <View style={{ width: 36 }} />
      ) : (
        <IconButton icon="chevron" accessibilityLabel="Sonraki ay" onPress={() => onChange(addMonths(month, 1))} />
      )}
    </Row>
  );
}

/** Grup derslerinin doluluğu; ders yoksa "-". */
export const occupancy = (n: GymCounts) => (n.classCapacity > 0 ? `%${Math.round((n.classSeats / n.classCapacity) * 100)}` : '-');

/** Yapılan dersler, grup dersi doluluğu ve iptaller: hocanın sayfasında kendi sayıları. */
export function CountTiles({ counts }: { counts: GymCounts }) {
  return (
    <>
      <Row style={{ gap: 10 }}>
        <StatTile icon="person" accent="blue" value={String(counts.lessons)} label="Özel ders" />
        <StatTile icon="users" accent="teal" value={String(counts.classes)} label="Grup dersi" />
      </Row>
      <Row style={{ gap: 10 }}>
        <StatTile icon="chart" accent="purple" value={occupancy(counts)} label="Grup dersi doluluğu" />
        <StatTile icon="xmark" accent="orange" value={String(counts.cancelled)} label="İptal edilen ders" />
      </Row>
      {counts.noShow > 0 ? (
        <Txt muted size={14}>
          Ayrıca öğrencisi gelmeyen {counts.noShow} özel ders var.
        </Txt>
      ) : null}
    </>
  );
}
