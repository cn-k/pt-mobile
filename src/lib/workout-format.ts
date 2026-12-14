import type { LoggedSet, MeasureType } from './api';

/** 12.50 → "12.5", 10.00 → "10" */
export function kg(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(Number(value));
}

/** "3 set × 10 tekrar · 20 kg" veya "2 set × 30 sn" */
export function targetText(e: {
  sets: number;
  targetReps: number | null;
  targetWeightKg: number | null;
  targetSeconds: number | null;
  exercise: { measureType: MeasureType };
}): string {
  if (e.exercise.measureType === 'time') {
    return e.targetSeconds ? `${e.sets} set × ${e.targetSeconds} sn` : `${e.sets} set`;
  }
  const reps = e.targetReps ? `${e.sets} set × ${e.targetReps} tekrar` : `${e.sets} set`;
  return e.targetWeightKg !== null && e.exercise.measureType === 'weight_reps' ? `${reps} · ${kg(e.targetWeightKg)} kg` : reps;
}

/** "10 kg × 10", "× 12" veya "30 sn" */
export function setText(s: LoggedSet, measureType: MeasureType): string {
  if (measureType === 'time') return `${s.seconds ?? '-'} sn`;
  if (measureType === 'reps') return `× ${s.reps ?? '-'}`;
  return `${s.weightKg !== null ? `${kg(s.weightKg)} kg` : '-'} × ${s.reps ?? '-'}`;
}

export const MEASURE_LABELS: Record<MeasureType, string> = {
  weight_reps: 'Ağırlık × tekrar',
  reps: 'Sadece tekrar',
  time: 'Süre (sn)',
};

/** Boş metin → undefined; "12,5" gibi virgüllü girişleri de kabul eder. Geçersizse NaN döner. */
export function parseNumber(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!t) return undefined;
  return Number(t);
}
