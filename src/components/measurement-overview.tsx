import { View } from 'react-native';

import { Card, Row, SectionTitle, Txt, useColors, type Colors } from '@/components/ui';
import { type Measurement, type Relationship, useCounterpartProfile, useMe } from '@/lib/api';
import { ageOn } from '@/lib/bodyfat';
import {
  BMI_SCALE,
  WHTR_SCALE,
  bandOf,
  bmi,
  bodyFatScale,
  bodyMasses,
  navyBodyFat,
  toSex,
  waistHeight,
  waistHip,
  whrScale,
  type Scale,
  type Tone,
} from '@/lib/body-metrics';
import { formatBirthDate } from '@/lib/profile';

type NumKey = 'weightKg' | 'bodyFatPct' | 'musclePct' | 'waistCm' | 'hipCm' | 'neckCm' | 'heightCm';

type Point = { on: string; v: number; source?: Measurement['bodyFatSource'] };

const SPARK_POINTS = 8;

function fmt(n: number, digits = 1): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: digits });
}

/** Bir değerin geçmişi, en yeniden eskiye. */
function series(items: Measurement[], key: NumKey): Point[] {
  return items.flatMap((m) => {
    const v = m[key];
    return v == null ? [] : [{ on: m.measuredOn, v, source: key === 'bodyFatPct' ? m.bodyFatSource : undefined }];
  });
}

/** Bir önceki ölçüme göre fark; yağ oranında sadece aynı yöntemle yapılan önceki ölçümle karşılaştırılır. */
function delta(s: Point[], unit: string): string | null {
  const [now, ...rest] = s;
  if (!now) return null;
  const before = rest.find((p) => p.source === now.source);
  if (!before) return null;
  const diff = Math.round((now.v - before.v) * 10) / 10;
  if (diff === 0) return 'Değişmedi';
  return `${diff > 0 ? '↑' : '↓'} ${fmt(Math.abs(diff))} ${unit} · önceki ölçüme göre`;
}

function toneColor(c: Colors, tone: Tone): string {
  return { low: c.accent.blue, target: c.success, above: c.warning, high: c.accent.orange }[tone];
}

/** Değerin aralık üzerindeki yeri; renkli bölgeler ve işaretçi. Renge ek olarak aralığın adı da yazılır. */
function RangeGauge({ scale, value }: { scale: Scale; value: number }) {
  const c = useColors();
  const band = bandOf(scale, value);
  const span = scale.max - scale.min;
  const pct = Math.min(1, Math.max(0, (value - scale.min) / span));
  return (
    <View style={{ gap: 4 }}>
      <View style={{ height: 12, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', gap: 2 }}>
          {scale.bands.map((b, i) => {
            const from = i === 0 ? scale.min : Math.min(scale.bands[i - 1].to, scale.max);
            const width = Math.max(Math.min(b.to, scale.max) - from, 0);
            return <View key={b.label} style={{ flex: width, backgroundColor: toneColor(c, b.tone), opacity: b === band ? 1 : 0.35 }} />;
          })}
        </View>
        <View
          style={{
            position: 'absolute',
            left: `${pct * 100}%`,
            marginLeft: -6,
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: c.card,
            borderWidth: 3,
            borderColor: toneColor(c, band.tone),
          }}
        />
      </View>
      <Txt size={12} bold color={toneColor(c, band.tone)}>
        {band.label}
      </Txt>
    </View>
  );
}

/** Son ölçümlerin küçük sütun grafiği. */
function Spark({ values }: { values: number[] }) {
  const c = useColors();
  const last = values.slice(0, SPARK_POINTS).reverse();
  if (last.length < 2) return null;
  const min = Math.min(...last);
  const span = Math.max(...last) - min || 1;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 28 }}>
      {last.map((v, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 6 + ((v - min) / span) * 22,
            borderRadius: 3,
            backgroundColor: i === last.length - 1 ? c.primary : c.border,
          }}
        />
      ))}
    </View>
  );
}

type Tile = {
  key: string;
  label: string;
  value: string;
  chip?: string;
  delta?: string | null;
  spark?: number[];
  note?: string;
  gauge?: { scale: Scale; value: number };
};

function TileCard({ t }: { t: Tile }) {
  const c = useColors();
  return (
    <Card style={{ flex: 1, gap: 6, padding: 12 }}>
      <Row style={{ gap: 6 }}>
        <Txt muted size={12} style={{ flex: 1 }} numberOfLines={1}>
          {t.label}
        </Txt>
        {t.chip ? (
          <View style={{ backgroundColor: c.primaryTint, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 }}>
            <Txt size={11} color={c.primary} bold>
              {t.chip}
            </Txt>
          </View>
        ) : null}
      </Row>
      <Txt bold size={22} numberOfLines={1}>
        {t.value}
      </Txt>
      {t.delta ? (
        <Txt muted size={12}>
          {t.delta}
        </Txt>
      ) : null}
      {t.spark ? <Spark values={t.spark} /> : null}
      {t.gauge ? <RangeGauge scale={t.gauge.scale} value={t.gauge.value} /> : null}
      {t.note ? (
        <Txt muted size={12}>
          {t.note}
        </Txt>
      ) : null}
    </Card>
  );
}

const SOURCE_LABEL = { device: 'Cihaz', skinfold: 'Deri kıvrımı' } as const;

/**
 * Ölçümlerin kart özeti. Kayıtlı değerler (kilo, yağ, bel, kas) herkese görünür. BMI, bel/boy ve bel/kalça oranı,
 * çevreyle yağ tahmini ve renkli aralıklar "değerlendirme" sayılır: hocaya hep, öğrenciye hoca izin verirse görünür.
 */
export function MeasurementOverview({ items, rel }: { items: Measurement[]; rel: Relationship }) {
  const isTrainer = rel.myRole === 'trainer';
  const counterpart = useCounterpartProfile(rel.id, isTrainer);
  const me = useMe();
  const profile = isTrainer ? counterpart.data : me.data;
  const showEval = isTrainer || rel.measurementEvalShared === true;
  const sex = toSex(profile?.gender);
  const today = new Date().toISOString().slice(0, 10);
  const adult = profile?.birthDate ? ageOn(profile.birthDate, today) >= 18 : false;

  const weight = series(items, 'weightKg');
  const fat = series(items, 'bodyFatPct');
  const muscle = series(items, 'musclePct');
  const waist = series(items, 'waistCm');
  const hip = series(items, 'hipCm')[0]?.v;
  const neck = series(items, 'neckCm')[0]?.v;
  const height = series(items, 'heightCm')[0]?.v;

  const tiles: Tile[] = [];

  if (weight[0]) {
    tiles.push({
      key: 'weight',
      label: 'Kilo',
      value: `${fmt(weight[0].v)} kg`,
      delta: delta(weight, 'kg'),
      spark: weight.map((p) => p.v),
    });
  }

  // Yağ oranı: kayıtlı değer (deri kıvrımı ya da cihaz) önceliklidir; çevre tahmini sadece yedek ya da ek bilgi.
  const estimate = sex && height && waist[0] && neck ? navyBodyFat(sex, height, waist[0].v, neck, hip) : null;
  const savedSource = fat[0]?.source;
  if (fat[0]) {
    tiles.push({
      key: 'fat',
      label: 'Yağ oranı',
      value: `%${fmt(fat[0].v)}`,
      chip: savedSource ? SOURCE_LABEL[savedSource] : undefined,
      delta: delta(fat, '%'),
      spark: fat.filter((p) => p.source === savedSource).map((p) => p.v),
      gauge: showEval && sex ? { scale: bodyFatScale(sex), value: fat[0].v } : undefined,
      note: showEval && estimate != null ? `Çevre tahmini: %${fmt(estimate)}` : undefined,
    });
  } else if (showEval && estimate != null && sex) {
    tiles.push({
      key: 'fat',
      label: 'Yağ oranı',
      value: `%${fmt(estimate)}`,
      chip: 'Çevre tahmini',
      gauge: { scale: bodyFatScale(sex), value: estimate },
      note: 'Mezura ölçülerinden hesaplanan tahmindir, ±3-4 puan sapabilir.',
    });
  }

  if (waist[0]) {
    tiles.push({
      key: 'waist',
      label: 'Bel',
      value: `${fmt(waist[0].v)} cm`,
      delta: delta(waist, 'cm'),
      spark: waist.map((p) => p.v),
    });
  }

  if (muscle[0]) {
    tiles.push({
      key: 'muscle',
      label: 'Kas oranı',
      value: `%${fmt(muscle[0].v)}`,
      delta: delta(muscle, '%'),
      spark: muscle.map((p) => p.v),
    });
  }

  if (weight[0] && fat[0]) {
    const mass = bodyMasses(weight[0].v, fat[0].v);
    tiles.push({
      key: 'mass',
      label: 'Yağsız kütle',
      value: `${fmt(mass.lean)} kg`,
      note: `Yağ kütlesi ${fmt(mass.fat)} kg`,
    });
  }

  if (showEval) {
    if (waist[0] && height) {
      const v = waistHeight(waist[0].v, height);
      tiles.push({ key: 'whtr', label: 'Bel / boy', value: fmt(v, 2), gauge: { scale: WHTR_SCALE, value: v } });
    }
    if (weight[0] && height) {
      const v = bmi(weight[0].v, height);
      tiles.push({
        key: 'bmi',
        label: 'BMI',
        value: fmt(v),
        gauge: adult ? { scale: BMI_SCALE, value: v } : undefined,
        note: adult ? undefined : 'Aralık, doğum tarihi girilince ve 18 yaşından sonra gösterilir.',
      });
    }
    if (waist[0] && hip) {
      const v = waistHip(waist[0].v, hip);
      tiles.push({ key: 'whr', label: 'Bel / kalça', value: fmt(v, 2), gauge: sex ? { scale: whrScale(sex), value: v } : undefined });
    }
  }

  if (tiles.length === 0) return null;
  const rows: Tile[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));

  return (
    <>
      <SectionTitle>Özet · {formatBirthDate(items[0].measuredOn)}</SectionTitle>
      {rows.map((row) => (
        <Row key={row[0].key} style={{ alignItems: 'stretch', gap: 12 }}>
          {row.map((t) => (
            <TileCard key={t.key} t={t} />
          ))}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </Row>
      ))}
      {showEval && !sex ? (
        <Txt muted size={12}>
          Cinsiyet profilde girilince yağ oranı ve bel/kalça aralıkları da gösterilir.
        </Txt>
      ) : null}
      {showEval ? (
        <Txt muted size={12}>
          Aralıklar genel referanstır (DSÖ, ACE); tanı yerine geçmez. Kaslı kişilerde BMI yanıltıcı olabilir.
        </Txt>
      ) : null}
    </>
  );
}
