import type { ExerciseProgress } from './api';

function fmt(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}

const UNITS: Record<ExerciseProgress['measureType'], string> = { weight_reps: 'kg', reps: 'tekrar', time: 'sn' };

export function formatValue(type: ExerciseProgress['measureType'], n: number): string {
  return `${fmt(n)} ${UNITS[type]}`;
}

/** "60 → 70 kg (+10)" gibi; tek antrenmanda yapıldıysa sadece değer. */
export function describeChange(e: ExerciseProgress): string {
  if (e.workouts < 2) return formatValue(e.measureType, e.last);
  const diff = e.last - e.first;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  return `${fmt(e.first)} → ${formatValue(e.measureType, e.last)} (${sign}${fmt(Math.abs(diff))})`;
}

/** Yüzde değişim; karşılaştırılacak değer yoksa null. */
export function percentChange(previous: number | null, current: number): number | null {
  if (previous === null || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}
