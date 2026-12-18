import type { ExerciseProgress, ExerciseSeries, ExerciseSessionPoint, ProgressHistory } from './api';
import { daysBetween } from './dates';

export function formatNumber(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}

const UNITS: Record<ExerciseProgress['measureType'], string> = { weight_reps: 'kg', reps: 'tekrar', time: 'sn' };

export function formatValue(type: ExerciseProgress['measureType'], n: number): string {
  return `${formatNumber(n)} ${UNITS[type]}`;
}

/** "60 → 70 kg (+10)" gibi; tek antrenmanda yapıldıysa sadece değer. */
export function describeChange(e: ExerciseProgress): string {
  if (e.workouts < 2) return formatValue(e.measureType, e.last);
  const diff = e.last - e.first;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  return `${formatNumber(e.first)} → ${formatValue(e.measureType, e.last)} (${sign}${formatNumber(Math.abs(diff))})`;
}

/** Yüzde değişim; karşılaştırılacak değer yoksa null. */
export function percentChange(previous: number | null, current: number): number | null {
  if (previous === null || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export const PERIODS = [
  { key: '4', label: '4 hafta' },
  { key: '8', label: '8 hafta' },
  { key: '12', label: '12 hafta' },
];

export type Metric = {
  key: string;
  label: string;
  unit: string;
  /** true: hareketler ve antrenmanlar toplanır; false: hareket başına en iyi değer. */
  additive: boolean;
  /** Bu ölçü bu harekette hesaplanabilir mi. */
  applies: (e: ExerciseSeries) => boolean;
  value: (p: ExerciseSessionPoint) => number;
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
  { key: 'volume', label: 'Hacim', unit: 'kg', additive: true, applies: weighted, value: (p) => p.volumeKg },
  { key: 'sets', label: 'Set sayısı', unit: 'set', additive: true, applies: () => true, value: (p) => p.sets.length },
  { key: 'reps', label: 'Toplam tekrar', unit: 'tekrar', additive: true, applies: counted, value: (p) => p.totalReps },
  { key: 'maxWeight', label: 'En ağır set', unit: 'kg', additive: false, applies: loaded, value: (p) => p.maxWeightKg },
  { key: 'est1rm', label: 'Tahmini 1RM', unit: 'kg', additive: false, applies: weighted, value: (p) => p.est1RmKg },
  { key: 'maxReps', label: 'En çok tekrar', unit: 'tekrar', additive: false, applies: counted, value: (p) => p.maxReps },
  { key: 'maxSeconds', label: 'En uzun süre', unit: 'sn', additive: false, applies: timed, value: (p) => p.maxSeconds },
];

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
  const unit = type === 'time' ? ' sn' : type === 'reps' ? ' tekrar' : '';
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
      const values = `${g.values.join(', ')}${unit}`;
      return type === 'weight_reps' || g.weight > 0 ? `${g.weight.toLocaleString('tr-TR')} kg × ${values}` : values;
    })
    .join(' · ');
}
