import type { ExerciseProgress, ExerciseSeries, ExerciseSessionPoint, ProgressHistory } from './api';
import { daysBetween } from './dates';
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

/** Yüzde değişim; karşılaştırılacak değer yoksa null. */
export function percentChange(previous: number | null, current: number): number | null {
  if (previous === null || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export type Metric = {
  key: string;
  label: string;
  unit: string;
  /** true: hareketler ve antrenmanlar toplanır; false: hareket başına en iyi değer. */
  additive: boolean;
  /** Bu ölçü bu harekette hesaplanabilir mi. */
  applies: (e: ExerciseSeries) => boolean;
  value: (p: ExerciseSessionPoint) => number;
  /** Seçilince altında gösterilen, ölçüyü sade anlatan cümle. */
  hint: string;
  /** Gelişmiş ölçüler "Daha fazla ölçü" altında durur. */
  advanced?: boolean;
};

const weighted = (e: ExerciseSeries) => e.measureType === 'weight_reps';
const counted = (e: ExerciseSeries) => e.measureType !== 'time';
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
    label: 'Toplam yük',
    unit: 'kg',
    additive: true,
    applies: weighted,
    value: (p) => p.volumeKg,
    hint: 'Haftada kaldırılan toplam ağırlık: her setin ağırlık × tekrarı toplanır. Yükseliyorsa çalışma artıyor demektir.',
  },
  {
    key: 'maxWeight',
    label: 'En ağır set',
    unit: 'kg',
    additive: false,
    applies: loaded,
    value: (p) => p.maxWeightKg,
    hint: 'O haftada her hareketin en ağır seti.',
  },
  {
    key: 'sets',
    label: 'Set sayısı',
    unit: 'set',
    additive: true,
    applies: () => true,
    value: (p) => p.sets.length,
    hint: 'Haftada yapılan toplam set.',
    advanced: true,
  },
  {
    key: 'reps',
    label: 'Toplam tekrar',
    unit: 'tekrar',
    additive: true,
    applies: counted,
    value: (p) => p.totalReps,
    hint: 'Haftada yapılan toplam tekrar.',
    advanced: true,
  },
  {
    key: 'est1rm',
    label: 'Tahmini 1RM',
    unit: 'kg',
    additive: false,
    applies: weighted,
    value: (p) => p.est1RmKg,
    hint: 'Tek tekrarda kaldırabileceğin tahmini en yüksek ağırlık, setlerden hesaplanır.',
    advanced: true,
  },
  {
    key: 'maxReps',
    label: 'En çok tekrar',
    unit: 'tekrar',
    additive: false,
    applies: counted,
    value: (p) => p.maxReps,
    hint: 'O haftada bir sette yapılan en çok tekrar.',
    advanced: true,
  },
  {
    key: 'maxSeconds',
    label: 'En uzun süre',
    unit: 'sn',
    additive: false,
    applies: timed,
    value: (p) => p.maxSeconds,
    hint: 'O haftada bir sette tutulan en uzun süre.',
    advanced: true,
  },
];

export type RecordEntry = {
  /** `seriesKey` */
  series: string;
  name: string;
  sessionId: string;
  startsAt: string;
  value: number;
  previous: number;
  unit: string;
};

/**
 * Her hareketin kendi başına rekorları: süreli harekette en uzun süre, ağırlık girilen harekette en ağır set, diğerinde en çok
 * tekrar. Yalnızca önceki en iyiyi aşan antrenmanlar sayılır; ilk antrenman başlangıç noktasıdır. Eskiden yeniye.
 */
export function records(h: ProgressHistory): RecordEntry[] {
  const out: RecordEntry[] = [];
  for (const e of h.exercises) {
    const pick =
      e.measureType === 'time'
        ? { value: (p: ExerciseSessionPoint) => p.maxSeconds, unit: 'sn' }
        : loaded(e)
          ? { value: (p: ExerciseSessionPoint) => p.maxWeightKg, unit: 'kg' }
          : { value: (p: ExerciseSessionPoint) => p.maxReps, unit: 'tekrar' };
    let best = 0;
    for (const p of e.sessions) {
      const v = pick.value(p);
      if (best > 0 && v > best) {
        out.push({ series: seriesKey(e), name: e.name, sessionId: p.sessionId, startsAt: p.startsAt, value: v, previous: best, unit: pick.unit });
      }
      best = Math.max(best, v);
    }
  }
  return out.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Dönemin ilk haftasının pazartesisi. */
function periodStart(h: ProgressHistory): Date {
  const [y, m, d] = h.from.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function weekStart(h: ProgressHistory, week: number): Date {
  const date = periodStart(h);
  date.setDate(date.getDate() + week * 7);
  return date;
}

export function weekOf(h: ProgressHistory, startsAt: string): number {
  return Math.floor(daysBetween(periodStart(h), new Date(startsAt)) / 7);
}

/** Verilen hareketlerin haftalık değerleri, eskiden yeniye: toplanabilen ölçüde toplam, diğerinde en iyi. */
export function weekly(h: ProgressHistory, exercises: ExerciseSeries[], metric: Metric): number[] {
  const values = Array.from({ length: h.weeks }, () => 0);
  for (const e of exercises) {
    for (const p of e.sessions) {
      const week = weekOf(h, p.startsAt);
      if (week < 0 || week >= h.weeks) continue;
      values[week] = metric.additive ? values[week] + metric.value(p) : Math.max(values[week], metric.value(p));
    }
  }
  return values;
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
