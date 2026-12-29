import { View } from 'react-native';

import type { GymCounts, GymStats } from '@/lib/api';
import { addMonths, currentMonth, formatMonth } from '@/lib/dates';

import { LOW_CREDITS } from './gym-students';
import { Card, IconButton, Loading, Row, StatTile, Txt } from './ui';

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

const occupancy = (n: GymCounts) => (n.classCapacity > 0 ? `%${Math.round((n.classSeats / n.classCapacity) * 100)}` : '-');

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

/** Salon sekmesinin aylık özeti. `lowCredits` bugünün durumudur, bu yüzden yalnızca içinde bulunulan ayda yazar. */
export function GymSummary({
  month,
  onMonth,
  stats,
  lowCredits,
}: {
  month: string;
  onMonth: (month: string) => void;
  stats?: GymStats;
  lowCredits?: number;
}) {
  const total = stats?.total;
  return (
    <Card>
      <MonthPicker month={month} onChange={onMonth} />
      {total ? (
        <View style={{ gap: 8 }}>
          <Line label="Yapılan özel ders" value={String(total.lessons)} />
          <Line label="Yapılan grup dersi" value={String(total.classes)} />
          <Line label="Grup dersi doluluğu" value={occupancy(total)} />
          <Line label="İptal edilen ders" value={String(total.cancelled)} />
          <Line label="Yeni üye" value={String(stats.newMembers)} />
          {month === currentMonth() && lowCredits !== undefined ? (
            <Line label={`Hakkı bitiyor (en fazla ${LOW_CREDITS} hak)`} value={String(lowCredits)} />
          ) : null}
        </View>
      ) : (
        <Loading />
      )}
    </Card>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Txt muted style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt bold>{value}</Txt>
    </Row>
  );
}
