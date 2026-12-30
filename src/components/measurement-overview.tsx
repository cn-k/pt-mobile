import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Card, Row, SectionTitle, Txt, useColors, type Colors } from '@/components/ui';
import { type Measurement, type Relationship } from '@/lib/api';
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
import { useSubjectProfile } from '@/lib/use-subject-profile';

type NumKey = 'weightKg' | 'bodyFatPct' | 'musclePct' | 'waistCm' | 'hipCm' | 'neckCm' | 'heightCm';

type Point = { on: string; v: number; source?: Measurement['bodyFatSource'] };

const SPARK_POINTS = 8;
/** Zamanla değişen iki değeri birleştiren hesaplar için en fazla fark; boy bu kurala tabi değildir. */
const WINDOW_DAYS = 14;
/** Bu kadar günden eski değerler soluk gösterilir. */
const STALE_DAYS = 42;

function daysBetween(a: string, b: string): number {
  return Math.abs(Date.parse(b) - Date.parse(a)) / 86_400_000;
}

function close(a: Point | undefined, b: Point | undefined): boolean {
  return !!a && !!b && daysBetween(a.on, b.on) <= WINDOW_DAYS;
}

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

export function toneColor(c: Colors, tone: Tone): string {
  return { low: c.accent.blue, target: c.success, above: c.warning, high: c.accent.orange }[tone];
}

/** Değerin aralık üzerindeki yeri; renkli bölgeler ve işaretçi. Renge ek olarak aralığın adı da yazılır. */
function RangeGauge({ scale, value, digits = 1 }: { scale: Scale; value: number; digits?: number }) {
  const c = useColors();
  const edges = scale.bands.map((b) => b.to).filter((t) => t > scale.min && t < scale.max);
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
      <View style={{ height: 12 }}>
        {edges.map((t) => (
          <Txt
            key={t}
            muted
            size={10}
            style={{ position: 'absolute', left: `${((t - scale.min) / (scale.max - scale.min)) * 100}%`, marginLeft: -14, width: 28, textAlign: 'center' }}>
            {fmt(t, digits)}
          </Txt>
        ))}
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
  /** Değerin ölçüldüğü tarih (YYYY-MM-DD). */
  on: string;
  value: string;
  chip?: string;
  delta?: string | null;
  spark?: number[];
  note?: string;
  gauge?: { scale: Scale; value: number; digits?: number };
  /** ⓘ ile açılan kısa açıklama: ne olduğu, nasıl hesaplandığı, aralıkların kaynağı. */
  info?: string;
};

function TileCard({ t, newestOn, today }: { t: Tile; newestOn: string; today: string }) {
  const c = useColors();
  const stale = daysBetween(t.on, today) > STALE_DAYS;
  const [infoOpen, setInfoOpen] = useState(false);
  return (
    <Card style={{ flex: 1, gap: 6, padding: 12, opacity: stale ? 0.65 : 1 }}>
      <Row style={{ gap: 6 }}>
        <Txt muted size={12} style={{ flex: 1 }} numberOfLines={1}>
          {t.label}
        </Txt>
        {t.info ? (
          <Pressable onPress={() => setInfoOpen(!infoOpen)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${t.label} hakkında bilgi`}>
            <Txt muted size={14}>
              ⓘ
            </Txt>
          </Pressable>
        ) : null}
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
      {t.on !== newestOn ? (
        <Txt muted size={12}>
          {formatBirthDate(t.on)} tarihli
        </Txt>
      ) : null}
      {t.delta ? (
        <Txt muted size={12}>
          {t.delta}
        </Txt>
      ) : null}
      {t.spark ? <Spark values={t.spark} /> : null}
      {t.gauge ? <RangeGauge scale={t.gauge.scale} value={t.gauge.value} digits={t.gauge.digits} /> : null}
      {infoOpen && t.info ? (
        <Txt muted size={12}>
          {t.info}
        </Txt>
      ) : null}
      {t.note ? (
        <Txt muted size={12}>
          {t.note}
        </Txt>
      ) : null}
    </Card>
  );
}

const INFO = {
  bmi: 'BMI = kilo (kg) ÷ boy² (m). Yetişkinlerde genel bir kilo göstergesidir; kas kütlesini ayırt edemez, kaslı kişilerde yüksek çıkabilir. Aralıklar: 18,5 altı düşük, 18,5-24,9 hedef, 25-29,9 üstünde, 30 ve üstü belirgin üstünde. Tanı değildir.',
  whtr: 'Bel çevresi ÷ boy. Karın bölgesindeki yağlanmanın basit bir göstergesidir; cinsiyetten bağımsız olarak 0,5 altı hedeflenir. Tanı değildir.',
  whr: 'Bel ÷ kalça. DSÖ referansına göre kadında 0,85, erkekte 0,90 altı hedef aralığıdır. Tanı değildir.',
  fat: 'Yağ oranı, kayıttaki kaynağa göre deri kıvrımından (kumpas), cihazdan ya da çevre ölçülerinden (tahmin) gelir; yöntemler birebir karşılaştırılamaz. Aralıklar ACE referansıdır, yaşa göre değişebilir. Tanı değildir.',
};

const SOURCE_LABEL = { device: 'Cihaz', skinfold: 'Deri kıvrımı' } as const;

/**
 * Ölçümlerin kart özeti. Kayıtlı değerler (kilo, yağ, bel, kas) herkese görünür. BMI, bel/boy ve bel/kalça oranı,
 * çevreyle yağ tahmini ve renkli aralıklar "değerlendirme" sayılır: hocaya hep, öğrenciye hoca izin verirse görünür.
 */
export function MeasurementOverview({ items, rel }: { items: Measurement[]; rel: Relationship }) {
  const isTrainer = rel.myRole === 'trainer';
  const profile = useSubjectProfile(rel);
  const showEval = isTrainer || rel.measurementEvalShared === true;
  const sex = toSex(profile?.gender);
  const today = new Date().toISOString().slice(0, 10);
  const adult = profile?.birthDate ? ageOn(profile.birthDate, today) >= 18 : false;

  const weight = series(items, 'weightKg');
  const fat = series(items, 'bodyFatPct');
  const muscle = series(items, 'musclePct');
  const waist = series(items, 'waistCm');
  const hipP = series(items, 'hipCm')[0];
  const neckP = series(items, 'neckCm')[0];
  // Boyun yeri profildir; eski sunucuda ölçümlerden okunur.
  const height = profile?.heightCm ?? series(items, 'heightCm')[0]?.v;
  const newestOn = items[0].measuredOn;

  const tiles: Tile[] = [];

  if (weight[0]) {
    tiles.push({
      key: 'weight',
      on: weight[0].on,
      label: 'Kilo',
      value: `${fmt(weight[0].v)} kg`,
      delta: delta(weight, 'kg'),
      spark: weight.map((p) => p.v),
    });
  }

  // Yağ oranı: kayıtlı değer (deri kıvrımı ya da cihaz) önceliklidir; çevre tahmini sadece yedek ya da ek bilgi.
  // Çevre tahmini için bel, boyun ve kalça aynı dönemde ölçülmüş olmalı.
  const sameSession = close(waist[0], neckP) && (sex !== 'female' || close(waist[0], hipP));
  const estimate = sex && height && waist[0] && neckP && sameSession ? navyBodyFat(sex, height, waist[0].v, neckP.v, hipP?.v) : null;
  const savedSource = fat[0]?.source;
  if (fat[0]) {
    tiles.push({
      key: 'fat',
      on: fat[0].on,
      label: 'Yağ oranı',
      value: `%${fmt(fat[0].v)}`,
      chip: savedSource ? SOURCE_LABEL[savedSource] : undefined,
      delta: delta(fat, '%'),
      spark: fat.filter((p) => p.source === savedSource).map((p) => p.v),
      gauge: showEval && sex ? { scale: bodyFatScale(sex), value: fat[0].v, digits: 0 } : undefined,
      info: showEval && sex ? INFO.fat : undefined,
      note: showEval && estimate != null ? `Çevre tahmini: %${fmt(estimate)}` : undefined,
    });
  } else if (showEval && estimate != null && sex) {
    tiles.push({
      key: 'fat',
      on: waist[0].on,
      label: 'Yağ oranı',
      value: `%${fmt(estimate)}`,
      chip: 'Çevre tahmini',
      gauge: { scale: bodyFatScale(sex), value: estimate, digits: 0 },
      info: INFO.fat,
      note: 'Mezura ölçülerinden hesaplanan tahmindir, ±3-4 puan sapabilir.',
    });
  }

  if (waist[0]) {
    tiles.push({
      key: 'waist',
      on: waist[0].on,
      label: 'Bel',
      value: `${fmt(waist[0].v)} cm`,
      delta: delta(waist, 'cm'),
      spark: waist.map((p) => p.v),
    });
  }

  if (muscle[0]) {
    tiles.push({
      key: 'muscle',
      on: muscle[0].on,
      label: 'Kas oranı',
      value: `%${fmt(muscle[0].v)}`,
      delta: delta(muscle, '%'),
      spark: muscle.map((p) => p.v),
    });
  }

  // Kilo ve yağ oranı farklı dönemlerden olursa kütleler yanlış çıkar; yalnızca aynı dönemdeyse hesaplanır.
  if (weight[0] && fat[0] && close(weight[0], fat[0])) {
    const mass = bodyMasses(weight[0].v, fat[0].v);
    tiles.push({
      key: 'mass',
      on: weight[0].on,
      label: 'Yağsız kütle',
      value: `${fmt(mass.lean)} kg`,
      note: `Yağ kütlesi ${fmt(mass.fat)} kg`,
    });
  }

  if (showEval) {
    if (waist[0] && height) {
      const v = waistHeight(waist[0].v, height);
      tiles.push({ key: 'whtr', on: waist[0].on, label: 'Bel / boy', value: fmt(v, 2), gauge: { scale: WHTR_SCALE, value: v, digits: 2 }, info: INFO.whtr });
    }
    if (weight[0] && height) {
      const v = bmi(weight[0].v, height);
      tiles.push({
        key: 'bmi',
        on: weight[0].on,
        label: 'BMI',
        value: fmt(v),
        gauge: adult ? { scale: BMI_SCALE, value: v } : undefined,
        info: INFO.bmi,
        note: adult ? undefined : 'Aralık, doğum tarihi girilince ve 18 yaşından sonra gösterilir.',
      });
    }
    if (waist[0] && hipP && close(waist[0], hipP)) {
      const v = waistHip(waist[0].v, hipP.v);
      tiles.push({ key: 'whr', on: waist[0].on, label: 'Bel / kalça', value: fmt(v, 2), gauge: sex ? { scale: whrScale(sex), value: v, digits: 2 } : undefined, info: INFO.whr });
    }
  }

  if (tiles.length === 0) return null;
  const rows: Tile[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));

  return (
    <>
      <SectionTitle>Son değerler</SectionTitle>
      {rows.map((row) => (
        <Row key={row[0].key} style={{ alignItems: 'stretch', gap: 12 }}>
          {row.map((t) => (
            <TileCard key={t.key} t={t} newestOn={newestOn} today={today} />
          ))}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </Row>
      ))}
      {showEval && !sex ? (
        <Txt muted size={12}>
          Cinsiyet profilde girilince yağ oranı ve bel/kalça aralıkları da gösterilir.
        </Txt>
      ) : null}
      <Txt muted size={12}>
        Her kart, o ölçünün en son girilen değeridir; en yeni kayıttan değilse tarihi yazılır. Kilo ve yağ gibi birleştirilen değerler yalnızca
        14 gün içinde ölçülmüşse hesaplanır.
      </Txt>
      {showEval ? (
        <Txt muted size={12}>
          Aralıklar genel referanstır (DSÖ, ACE); tanı yerine geçmez. Kaslı kişilerde BMI yanıltıcı olabilir.
        </Txt>
      ) : null}
    </>
  );
}
