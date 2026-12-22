import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { toneColor } from '@/components/measurement-overview';
import { Card, Chip, Row, SectionTitle, Txt, Wrap, useColors } from '@/components/ui';
import { type Measurement, type Relationship } from '@/lib/api';
import { ageOn } from '@/lib/bodyfat';
import {
  BMI_SCALE,
  WHTR_SCALE,
  bandOf,
  bmi,
  bodyMasses,
  toSex,
  waistHeight,
  waistHip,
  whrScale,
  type Scale,
} from '@/lib/body-metrics';
import { heightFor } from '@/lib/height';
import { formatBirthDate } from '@/lib/profile';
import { useSubjectProfile } from '@/lib/use-subject-profile';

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
  | 'neckCm';

/** Grafikte seçilebilen bir ölçü: kayıtlı ya da kayıttan hesaplanan; scale varsa sütunlar aralık rengiyle boyanır. */
type SeriesDef = {
  key: string;
  label: string;
  unit: string;
  digits: number;
  value: (m: Measurement) => number | null;
  scale?: Scale;
};

const RAW: { key: NumKey; label: string; unit: string }[] = [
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

function withUnit(n: number, unit: string, digits: number): string {
  return unit === '%' ? `%${fmt(n, digits)}` : unit ? `${fmt(n, digits)} ${unit}` : fmt(n, digits);
}

function signed(n: number, digits = 1): string {
  const r = Math.round(n * 10 ** digits) / 10 ** digits;
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${fmt(Math.abs(r), digits)}`;
}

/**
 * Ölçüm geçmişinin grafikleri tek ekranda: seçilen ölçünün gelişimi. Yağ / yağsız kütle bir seçenektir; BMI, bel/boy ve bel/kalça
 * "değerlendirme" sayıldığı için (showEval) yalnızca izin varsa seçilebilir ve sütunlar aralık rengiyle boyanır.
 * Sütunlara dokununca o ölçümün değeri görünür. items: en yeniden en eskiye.
 */
export function MeasurementCharts({ items, rel, showEval }: { items: Measurement[]; rel: Relationship; showEval: boolean }) {
  const profile = useSubjectProfile(rel);
  const sex = toSex(profile?.gender);
  const adultAt = (m: Measurement) => (profile?.birthDate ? ageOn(profile.birthDate, m.measuredOn) >= 18 : false);
  const dates = new Set(items.map((m) => m.measuredOn));

  const defs: SeriesDef[] = RAW.map((r) => ({
    key: r.key,
    label: r.label,
    unit: r.unit,
    digits: 1,
    value: (m: Measurement) => m[r.key] ?? null,
  }));
  if (showEval) {
    defs.push({
      key: 'bmi',
      label: 'BMI',
      unit: '',
      digits: 1,
      value: (m) => {
        const h = m.weightKg != null ? heightFor(items, m, adultAt(m)) : null;
        return m.weightKg != null && h ? bmi(m.weightKg, h.cm) : null;
      },
      scale: BMI_SCALE,
    });
    defs.push({
      key: 'whtr',
      label: 'Bel / boy',
      unit: '',
      digits: 2,
      value: (m) => {
        const h = m.waistCm != null ? heightFor(items, m, adultAt(m)) : null;
        return m.waistCm != null && h ? waistHeight(m.waistCm, h.cm) : null;
      },
      scale: WHTR_SCALE,
    });
    defs.push({
      key: 'whr',
      label: 'Bel / kalça',
      unit: '',
      digits: 2,
      value: (m) => (m.waistCm != null && m.hipCm != null ? waistHip(m.waistCm, m.hipCm) : null),
      scale: sex ? whrScale(sex) : undefined,
    });
  }

  const available = defs.filter((d) => items.filter((m) => d.value(m) != null).length >= 2);
  const hasComposition = items.filter((m) => m.weightKg != null && m.bodyFatPct != null).length >= 2;
  const [key, setKey] = useState<string>(available[0]?.key ?? 'weightKg');
  if (dates.size < 2 || (available.length === 0 && !hasComposition)) return null;

  const composition = (key === 'composition' && hasComposition) || available.length === 0;
  const shown = available.find((d) => d.key === key) ?? available[0];

  return (
    <>
      <SectionTitle>Gelişim</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Wrap>
          {available.map((d) => (
            <Chip key={d.key} label={d.label} selected={!composition && d.key === shown?.key} onPress={() => setKey(d.key)} />
          ))}
          {hasComposition ? <Chip label="Yağ / yağsız kütle" selected={composition} onPress={() => setKey('composition')} /> : null}
        </Wrap>
        {composition ? <CompositionBody items={items} /> : <TrendBody key={shown.key} items={items} def={shown} adultOf={adultAt} />}
      </Card>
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

function TrendBody({ items, def, adultOf }: { items: Measurement[]; def: SeriesDef; adultOf: (m: Measurement) => boolean }) {
  const c = useColors();
  const [pick, setPick] = useState<number | null>(null);
  const points = items
    .filter((m) => def.value(m) != null)
    .slice(0, MAX_POINTS)
    .reverse();
  const values = points.map((m) => def.value(m) as number);
  const selected = Math.min(pick ?? values.length - 1, values.length - 1);
  // Yağ oranında yöntem değişince sahte bir sıçrama olmasın: sütun rengi kaynağı gösterir.
  const mixed = def.key === 'bodyFatPct' && new Set(points.map((m) => m.bodyFatSource ?? 'unknown')).size > 1;
  // BMI aralığı yetişkin için tanımlıdır; çocuk ölçümlerinde sütun nötr kalır.
  const bandOfPoint = (m: Measurement, v: number) => (def.scale && (def.key !== 'bmi' || adultOf(m)) ? bandOf(def.scale, v) : null);
  const colors = points.map((m, i) => {
    const band = bandOfPoint(m, values[i]);
    if (band) return toneColor(c, band.tone);
    return mixed ? (m.bodyFatSource === 'skinfold' ? c.accent.purple : c.accent.blue) : c.primary;
  });
  const band = bandOfPoint(points[selected], values[selected]);
  const first = values[0];
  const last = values[values.length - 1];

  return (
    <>
      <Row style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold size={24}>
            {withUnit(values[selected], def.unit, def.digits)}
          </Txt>
          <Txt muted size={12}>
            {formatBirthDate(points[selected].measuredOn)}
          </Txt>
          {band ? (
            <Txt size={12} bold color={toneColor(c, band.tone)}>
              {band.label}
            </Txt>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Txt bold>
            {signed(last - first, def.digits)} {def.unit === '%' ? 'puan' : def.unit}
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
      {def.scale ? (
        <Txt muted size={12}>
          Sütun renkleri değerin aralığını gösterir: mavi düşük, yeşil hedef, sarı ve turuncu hedefin üstü. Genel referanstır, tanı değildir.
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
