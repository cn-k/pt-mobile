import type { ExerciseProgress, ExerciseSeries, ExerciseSessionPoint, ProgressHistory } from './api';
import { addDays, formatDateShort, formatMonth, formatWeekRange, toLocalDateString } from './dates';
import { formatDuration } from './workout-format';

export function formatNumber(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}

const UNITS: Record<ExerciseProgress['measureType'], string> = { weight_reps: 'kg', reps: 'tekrar', time: 'sn' };

export function formatValue(type: ExerciseProgress['measureType'], n: number): string {
  return withUnit(n, UNITS[type]);
}

/** Süreler dakika ve saniye olarak yazılır, diğerleri birimiyle. */
export function withUnit(n: number, unit: string): string {
  return unit === 'sn' ? formatDuration(Math.round(n)) : `${formatNumber(n)} ${unit}`;
}

/** "60 → 70 kg", "45 sn → 1 dk 10 sn" */
export function rangeText(first: number, last: number, unit: string): string {
  return `${unit === 'sn' ? withUnit(first, unit) : formatNumber(first)} → ${withUnit(last, unit)}`;
}

export const seriesKey = (e: ExerciseSeries): string => e.key ?? e.exerciseId;

/** "60 → 70 kg (+10)" gibi; tek antrenmanda yapıldıysa sadece değer. */
export function describeChange(e: ExerciseProgress): string {
  if (e.workouts < 2) return formatValue(e.measureType, e.last);
  const diff = e.last - e.first;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  const amount = e.measureType === 'time' ? formatDuration(Math.abs(diff)) : formatNumber(Math.abs(diff));
  return `${rangeText(e.first, e.last, UNITS[e.measureType])} (${sign}${amount})`;
}

export type Metric = {
  key: string;
  label: string;
  /** Dört ölçü tek satıra sığsın diye seçicideki kısa adı. */
  short: string;
  unit: string;
  /** true: haftanın ya da ayın antrenmanları toplanır; false: en iyisi alınır. */
  additive: boolean;
  /** Bu ölçü bu harekette hesaplanabilir mi. */
  applies: (e: ExerciseSeries) => boolean;
  value: (p: ExerciseSessionPoint) => number;
  /** Seçilince altında gösterilen, ölçüyü sade anlatan cümle. */
  hint: string;
  /** Seçilen egzersizlerin hiçbirinde bu ölçü yoksa grafiğin yerinde yazar. */
  missing: string;
};

const weighted = (e: ExerciseSeries) => e.measureType === 'weight_reps';
const timed = (e: ExerciseSeries) => e.measureType === 'time';
/** Ek ağırlıklı barfiks, plank gibi: ağırlık girildiyse en ağır set gösterilir. */
const loaded = (e: ExerciseSeries) => weighted(e) || e.sessions.some((p) => p.maxWeightKg > 0);

/**
 * Grafikte seçilebilen ölçüler. Yeni ölçü buraya eklenir.
 * Hacim ve 1RM yalnız ağırlık × tekrar hareketlerinde: diğerlerinde asıl yük vücut ağırlığı, ek ağırlıkla hesap yanıltır.
 */
export const METRICS: Metric[] = [
  {
    key: 'volume',
    label: 'Hacim',
    short: 'Hacim',
    unit: 'kg',
    additive: true,
    applies: weighted,
    value: (p) => p.volumeKg,
    hint: 'Kaldırılan toplam ağırlık; her setin ağırlık × tekrarı toplanır. Yükseliyorsa çalışma artıyor demektir.',
    missing: 'Bu ölçü ağırlıkla yapılan egzersizlerde çıkar. Üstteki "Değiştir" ile birini seç.',
  },
  {
    key: 'maxWeight',
    label: 'En ağır set',
    short: 'En ağır set',
    unit: 'kg',
    additive: false,
    applies: loaded,
    value: (p) => p.maxWeightKg,
    hint: 'Bir sette kullanılan en yüksek ağırlık.',
    missing: 'Bu ölçü ağırlıkla yapılan egzersizlerde çıkar. Üstteki "Değiştir" ile birini seç.',
  },
  {
    key: 'est1rm',
    label: 'Tahmini 1RM',
    short: '1RM',
    unit: 'kg',
    additive: false,
    applies: weighted,
    value: (p) => p.est1RmKg,
    hint: 'Tek tekrarda kaldırabileceğin tahmini en yüksek ağırlık, setlerden hesaplanır.',
    missing: 'Bu ölçü ağırlıkla yapılan egzersizlerde çıkar. Üstteki "Değiştir" ile birini seç.',
  },
  {
    key: 'maxSeconds',
    label: 'En uzun süre',
    short: 'Süre',
    unit: 'sn',
    additive: false,
    applies: timed,
    value: (p) => p.maxSeconds,
    hint: 'Bir sette yapılan en uzun süre.',
    missing: 'Bu ölçü plank ya da koşu gibi süreyle yapılan egzersizlerde çıkar. Üstteki "Değiştir" ile birini seç.',
  },
];

/** Sütun önceki bütün sütunları aşıyorsa önceki en iyi değer; rekor değilse ya da öncesinde kayıt yoksa null. */
export function previousBest(values: number[], index: number): number | null {
  const best = Math.max(0, ...values.slice(0, index));
  return best > 0 && values[index] > best ? best : null;
}

export type Period = 'week' | 'month';

/** Grafikte bir sütun: hafta ya da takvim ayı; `end` hariç. */
export type Bucket = { start: Date; end: Date; title: string; caption: string };

/** İlk antrenmandan bugüne haftalar ya da aylar, eskiden yeniye. */
export function buckets(h: ProgressHistory, period: Period): Bucket[] {
  const [y, m, d] = h.from.split('-').map(Number);
  const monday = new Date(y, m - 1, d);
  if (period === 'week') {
    return Array.from({ length: h.weeks }, (_, i) => {
      const start = addDays(monday, i * 7);
      return { start, end: addDays(start, 7), title: formatWeekRange(start), caption: formatDateShort(start) };
    });
  }
  // İlk haftanın pazartesisi antrenman olmayan bir önceki aya düşebilir; ilk antrenmanın ayından başlanır.
  const first = h.workouts.length > 0 ? new Date(h.workouts[0].startsAt) : monday;
  const out: Bucket[] = [];
  const now = new Date();
  for (let start = new Date(first.getFullYear(), first.getMonth(), 1); start <= now; ) {
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    const title = formatMonth(toLocalDateString(start).slice(0, 7));
    out.push({ start, end, title, caption: `${title.slice(0, 3)} ${start.getFullYear()}` });
    start = end;
  }
  return out;
}

export function sessionsIn(bucket: Bucket, exercise: ExerciseSeries): ExerciseSessionPoint[] {
  return exercise.sessions.filter((p) => {
    const at = new Date(p.startsAt);
    return at >= bucket.start && at < bucket.end;
  });
}

/** Verilen antrenmanların değeri: toplanabilen ölçüde toplam, diğerinde en iyi; antrenman yoksa 0. */
export function metricValue(sessions: ExerciseSessionPoint[], metric: Metric): number {
  return sessions.map(metric.value).reduce((a, b) => (metric.additive ? a + b : Math.max(a, b)), 0);
}

export type ExerciseGroup = { title: string; exercises: ExerciseSeries[] };

/**
 * Grafikte seçilebilen hareketler: güncel program, geçmiş programlar, sonra derslerde yapılmış ama hiçbir programda olmayanlar.
 * Henüz yapılmamış program egzersizinin `sessions` listesi boştur.
 */
export function exerciseGroups(h: ProgressHistory): ExerciseGroup[] {
  const refs = h.programExercises ?? [];
  const done = new Map(h.exercises.map((e) => [seriesKey(e), e]));
  const inProgram = new Set(refs.map((r) => r.key));
  const pick = (current: boolean) =>
    refs.filter((r) => r.current === current).map((r): ExerciseSeries => done.get(r.key) ?? { ...r, sessions: [], tags: [] });
  return [
    { title: 'Güncel program', exercises: pick(true) },
    { title: 'Geçmiş programlar', exercises: pick(false) },
    { title: refs.length > 0 ? 'Program dışında yapılanlar' : 'Derslerde yapılanlar', exercises: h.exercises.filter((e) => !inProgram.has(seriesKey(e))) },
  ].filter((g) => g.exercises.length > 0);
}

/** "60 kg × 10, 9, 8"; ağırlık değiştikçe yeni grup açılır. Tekrar ve sürelide ağırlık yalnız girildiyse yazar. */
export function setsText(type: ExerciseSeries['measureType'], sets: ExerciseSessionPoint['sets']): string {
  const long = type === 'time' && sets.some((s) => (s.seconds ?? 0) >= 60);
  const unit = type === 'time' && !long ? ' sn' : type === 'reps' ? ' tekrar' : '';
  const groups: { weight: number; values: number[] }[] = [];
  for (const s of sets) {
    const weight = s.weightKg ?? 0;
    const value = (type === 'time' ? s.seconds : s.reps) ?? 0;
    const last = groups[groups.length - 1];
    if (last && last.weight === weight) last.values.push(value);
    else groups.push({ weight, values: [value] });
  }
  return groups
    .map((g) => {
      const values = `${(long ? g.values.map(formatDuration) : g.values).join(', ')}${unit}`;
      return type === 'weight_reps' || g.weight > 0 ? `${g.weight.toLocaleString('tr-TR')} kg × ${values}` : values;
    })
    .join(' · ');
}
