import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Card, Chip, Row, SectionTitle, Txt, Wrap, useColors } from '@/components/ui';
import { type Measurement } from '@/lib/api';
import { bmi, bodyMasses, waistHeight } from '@/lib/body-metrics';
import { formatBirthDate } from '@/lib/profile';

type NumKey =
  | 'weightKg'
  | 'bodyFatPct'
  | 'musclePct'
  | 'waistCm'
  | 'hipCm'
  | 'chestCm'
  | 'armCm'
  | 'thighCm'
  | 'calfCm'
  | 'neckCm'
  | 'heightCm';

const METRICS: { key: NumKey; label: string; unit: string }[] = [
  { key: 'weightKg', label: 'Kilo', unit: 'kg' },
  { key: 'bodyFatPct', label: 'Yağ oranı', unit: '%' },
  { key: 'musclePct', label: 'Kas oranı', unit: '%' },
  { key: 'waistCm', label: 'Bel', unit: 'cm' },
  { key: 'hipCm', label: 'Kalça', unit: 'cm' },
  { key: 'chestCm', label: 'Göğüs', unit: 'cm' },
  { key: 'armCm', label: 'Kol', unit: 'cm' },
  { key: 'thighCm', label: 'Bacak', unit: 'cm' },
  { key: 'calfCm', label: 'Baldır', unit: 'cm' },
  { key: 'neckCm', label: 'Boyun', unit: 'cm' },
];

const MAX_POINTS = 12;
const CHART_HEIGHT = 120;

function fmt(n: number, digits = 1): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: digits });
}

function withUnit(n: number, unit: string): string {
  return unit === '%' ? `%${fmt(n)}` : `${fmt(n)} ${unit}`;
}

function signed(n: number, digits = 1): string {
  const r = Math.round(n * 10 ** digits) / 10 ** digits;
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${fmt(Math.abs(r), digits)}`;
}

/** Tarihe kadar (o gün dahil) girilmiş en yeni değer; tipler arası karşılaştırma için son bilinen değer taşınır. */
function valueAt(items: Measurement[], key: NumKey, on: string): number | null {
  return items.find((m) => m.measuredOn <= on && m[key] != null)?.[key] ?? null;
}

/**
 * Ölçüm geçmişinin grafikleri tek ekranda: seçilen ölçünün gelişimi (yağ ve yağsız kütle de bir seçenek),
 * altında açılıp kapanan iki tarih karşılaştırması. Sütunlara dokununca o ölçümün değeri görünür. items: en yeniden en eskiye.
 */
export function MeasurementCharts({ items, showEval }: { items: Measurement[]; showEval: boolean }) {
  const [compare, setCompare] = useState(false);
  const dates = [...new Set(items.map((m) => m.measuredOn))];
  if (dates.length < 2) return null;

  return (
    <>
      <SectionTitle>Gelişim</SectionTitle>
      <TrendCard items={items} />
      <Pressable
        onPress={() => setCompare(!compare)}
        accessibilityRole="button"
        accessibilityState={{ expanded: compare }}>
        <Card>
          <Row>
            <Txt bold style={{ flex: 1 }}>
              İki tarihi karşılaştır
            </Txt>
            <Txt muted>{compare ? '▴' : '▾'}</Txt>
          </Row>
        </Card>
      </Pressable>
      {compare ? <CompareCard items={items} dates={dates} showEval={showEval} /> : null}
    </>
  );
}

/** Sütunlar eskiden yeniye dizilir; seçili sütun vurgulanır. */
function Columns({
  values,
  colors,
  selected,
  onSelect,
}: {
  values: number[];
  colors: string[];
  selected: number;
  onSelect: (i: number) => void;
}) {
  const c = useColors();
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: CHART_HEIGHT }}>
      {values.map((v, i) => (
        <Pressable
          key={i}
          onPress={() => onSelect(i)}
          accessibilityRole="button"
          style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
          <View
            style={{
              height: 16 + ((v - min) / span) * (CHART_HEIGHT - 16),
              borderRadius: 5,
              backgroundColor: colors[i],
              opacity: i === selected ? 1 : 0.45,
              borderWidth: i === selected ? 2 : 0,
              borderColor: c.text,
            }}
          />
        </Pressable>
      ))}
    </View>
  );
}

type TrendKey = NumKey | 'composition';

function TrendCard({ items }: { items: Measurement[] }) {
  const available = METRICS.filter((m) => items.filter((x) => x[m.key] != null).length >= 2);
  // Kilo ve yağ oranı aynı kayıtta en az iki kez girilmişse yağ / yağsız kütle de seçilebilir.
  const hasComposition = items.filter((m) => m.weightKg != null && m.bodyFatPct != null).length >= 2;
  const [key, setKey] = useState<TrendKey>(available[0]?.key ?? 'weightKg');
  const metric = available.find((m) => m.key === key);
  const composition = key === 'composition' && hasComposition;
  if (!composition && !metric && !available[0]) {
    return (
      <Card>
        <Txt muted>Grafik için aynı ölçümden en az iki kayıt gerekir.</Txt>
      </Card>
    );
  }
  const shown = metric ?? available[0];

  return (
    <Card style={{ gap: 12 }}>
      <Wrap>
        {available.map((m) => (
          <Chip key={m.key} label={m.label} selected={!composition && m.key === shown.key} onPress={() => setKey(m.key)} />
        ))}
        {hasComposition ? <Chip label="Yağ / yağsız kütle" selected={composition} onPress={() => setKey('composition')} /> : null}
      </Wrap>
      {composition ? <CompositionBody items={items} /> : <TrendBody key={shown.key} items={items} metric={shown} />}
    </Card>
  );
}

function TrendBody({ items, metric }: { items: Measurement[]; metric: (typeof METRICS)[number] }) {
  const c = useColors();
  const [pick, setPick] = useState<number | null>(null);
  const points = items.filter((m) => m[metric.key] != null).slice(0, MAX_POINTS).reverse();
  const values = points.map((m) => m[metric.key] as number);
  const selected = Math.min(pick ?? values.length - 1, values.length - 1);
  // Yağ oranında yöntem değişince sahte bir sıçrama olmasın: sütun rengi kaynağı gösterir.
  const mixed = metric.key === 'bodyFatPct' && new Set(points.map((m) => m.bodyFatSource ?? 'unknown')).size > 1;
  const colors = points.map((m) =>
    mixed ? (m.bodyFatSource === 'skinfold' ? c.accent.purple : c.accent.blue) : c.primary,
  );
  const first = values[0];
  const last = values[values.length - 1];

  return (
    <>
      <Row style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold size={24}>
            {withUnit(values[selected], metric.unit)}
          </Txt>
          <Txt muted size={12}>
            {formatBirthDate(points[selected].measuredOn)}
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Txt bold>
            {signed(last - first)} {metric.unit === '%' ? 'puan' : metric.unit}
          </Txt>
          <Txt muted size={12}>
            {formatBirthDate(points[0].measuredOn)} tarihinden bu yana
          </Txt>
        </View>
      </Row>
      <Columns values={values} colors={colors} selected={selected} onSelect={setPick} />
      <Row>
        <Txt muted size={12} style={{ flex: 1 }}>
          {formatBirthDate(points[0].measuredOn)}
        </Txt>
        <Txt muted size={12}>
          {formatBirthDate(points[points.length - 1].measuredOn)}
        </Txt>
      </Row>
      {mixed ? (
        <Txt muted size={12}>
          Mor: deri kıvrımı · Mavi: cihaz. Yöntem değişince değerler birebir karşılaştırılamaz.
        </Txt>
      ) : null}
    </>
  );
}

/** Her ölçümde kilo, yağsız kütle (alt) ve yağ kütlesi (üst) olarak ikiye bölünür. */
function CompositionBody({ items }: { items: Measurement[] }) {
  const c = useColors();
  const points = items
    .filter((m) => m.weightKg != null && m.bodyFatPct != null)
    .slice(0, MAX_POINTS)
    .reverse()
    .map((m) => ({ on: m.measuredOn, weight: m.weightKg as number, ...bodyMasses(m.weightKg as number, m.bodyFatPct as number) }));
  const [pick, setPick] = useState<number | null>(null);
  const selected = Math.min(pick ?? points.length - 1, points.length - 1);
  const max = Math.max(...points.map((p) => p.weight));
  const min = Math.min(...points.map((p) => p.weight)) * 0.85;
  const span = max - min || 1;
  const now = points[selected];
  const firstP = points[0];
  const lastP = points[points.length - 1];

  return (
    <>
      <Row style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold size={20}>
            {fmt(now.lean)} kg yağsız
          </Txt>
          <Txt muted size={13}>
            {fmt(now.fat)} kg yağ · {formatBirthDate(now.on)}
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Txt size={13}>Yağsız {signed(lastP.lean - firstP.lean)} kg</Txt>
          <Txt size={13}>Yağ {signed(lastP.fat - firstP.fat)} kg</Txt>
        </View>
      </Row>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: CHART_HEIGHT }}>
        {points.map((p, i) => {
          const total = 12 + ((p.weight - min) / span) * (CHART_HEIGHT - 12);
          const fatShare = p.fat / p.weight;
          return (
            <Pressable
              key={p.on + i}
              onPress={() => setPick(i)}
              accessibilityRole="button"
              style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
              <View
                style={{
                  height: total,
                  borderRadius: 5,
                  overflow: 'hidden',
                  opacity: i === selected ? 1 : 0.45,
                  borderWidth: i === selected ? 2 : 0,
                  borderColor: c.text,
                }}>
                <View style={{ flex: fatShare, backgroundColor: c.accent.orange }} />
                <View style={{ flex: 1 - fatShare, backgroundColor: c.primary }} />
              </View>
            </Pressable>
          );
        })}
      </View>
      <Row style={{ gap: 14 }}>
        <Legend color={c.primary} label="Yağsız kütle" />
        <Legend color={c.accent.orange} label="Yağ kütlesi" />
      </Row>
      <Txt muted size={12}>
        Kilo ve yağ oranı aynı ölçümde girildiğinde hesaplanır; yağ oranındaki yöntem farkı kütleleri de etkiler.
      </Txt>
    </>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Row style={{ gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Txt muted size={12}>
        {label}
      </Txt>
    </Row>
  );
}

/** İki tarihi seçip aralarındaki farkı gösterir; varsayılan ilk ve son ölçüm. dates: en yeniden en eskiye. */
function CompareCard({ items, dates, showEval }: { items: Measurement[]; dates: string[]; showEval: boolean }) {
  const [from, setFrom] = useState(dates[dates.length - 1]);
  const [to, setTo] = useState(dates[0]);
  const [a, b] = from <= to ? [from, to] : [to, from];
  const recent = dates.slice(0, MAX_POINTS);

  const rows = METRICS.flatMap((m) => {
    const x = valueAt(items, m.key, a);
    const y = valueAt(items, m.key, b);
    return x == null || y == null ? [] : [{ label: m.label, unit: m.unit, from: x, to: y, text: `${fmt(x)} → ${withUnit(y, m.unit)}` }];
  });
  // Çocuklarda boy değişir: yalnızca o tarihte bilinen boy kullanılır, sonradan girilen değer taşınmaz.
  const height = valueAt(items, 'heightCm', b);
  const w1 = valueAt(items, 'weightKg', a);
  const w2 = valueAt(items, 'weightKg', b);
  const waist1 = valueAt(items, 'waistCm', a);
  const waist2 = valueAt(items, 'waistCm', b);
  const ratios =
    showEval && height
      ? [
          w1 != null && w2 != null
            ? { label: 'BMI', from: bmi(w1, height), to: bmi(w2, height), digits: 1 }
            : null,
          waist1 != null && waist2 != null
            ? { label: 'Bel / boy', from: waistHeight(waist1, height), to: waistHeight(waist2, height), digits: 2 }
            : null,
        ].filter((r): r is { label: string; from: number; to: number; digits: number } => r != null)
      : [];

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 6 }}>
        <Txt muted size={12}>
          Başlangıç
        </Txt>
        <Wrap>
          {recent.map((d) => (
            <Chip key={d} label={formatBirthDate(d)} selected={d === from} onPress={() => setFrom(d)} />
          ))}
        </Wrap>
      </View>
      <View style={{ gap: 6 }}>
        <Txt muted size={12}>
          Bitiş
        </Txt>
        <Wrap>
          {recent.map((d) => (
            <Chip key={d} label={formatBirthDate(d)} selected={d === to} onPress={() => setTo(d)} />
          ))}
        </Wrap>
      </View>
      {a === b ? (
        <Txt muted>Karşılaştırmak için iki farklı tarih seç.</Txt>
      ) : rows.length === 0 && ratios.length === 0 ? (
        <Txt muted>Bu iki tarihte ortak ölçü yok.</Txt>
      ) : (
        <View style={{ gap: 8 }}>
          {rows.map((r) => (
            <Row key={r.label}>
              <Txt style={{ flex: 1 }}>{r.label}</Txt>
              <Txt muted size={13}>
                {r.text}
              </Txt>
              <Txt bold style={{ width: 84, textAlign: 'right' }}>
                {signed(r.to - r.from)} {r.unit === '%' ? 'puan' : r.unit}
              </Txt>
            </Row>
          ))}
          {ratios.map((r) => (
            <Row key={r.label}>
              <Txt style={{ flex: 1 }}>{r.label}</Txt>
              <Txt muted size={13}>
                {fmt(r.from, r.digits)} → {fmt(r.to, r.digits)}
              </Txt>
              <Txt bold style={{ width: 84, textAlign: 'right' }}>
                {signed(r.to - r.from, r.digits)}
              </Txt>
            </Row>
          ))}
        </View>
      )}
      <Txt muted size={12}>
        Bir tarihte girilmemiş ölçü için o tarihten önceki son değer kullanılır.
      </Txt>
    </Card>
  );
}
