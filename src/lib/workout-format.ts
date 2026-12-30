import type { Exercise, LoggedSet, MeasureType } from './api';

/** 12.50 → "12.5", 10.00 → "10" */
export function kg(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(Number(value));
}

/** Ağırlık girilebilir mi; tekrar ve sürelide isteğe bağlı ek ağırlık. */
export function takesWeight(e: { measureType: MeasureType; takesWeight?: boolean }): boolean {
  return e.measureType === 'weight_reps' || e.takesWeight === true;
}

/** 45 → "45 sn", 1800 → "30 dk", 90 → "1 dk 30 sn" */
export function formatDuration(seconds: number): string {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return [min ? `${min} dk` : '', sec || !min ? `${sec} sn` : ''].filter(Boolean).join(' ');
}

/** Egzersizi bu satırda süreye ya da tekrara çevirir. */
export function withMeasure(exercise: Exercise, timed: boolean): Exercise {
  const own = exercise.defaultMeasureType ?? exercise.measureType;
  return { ...exercise, measureType: timed ? 'time' : own === 'time' ? 'reps' : own };
}

/** "3 set × 10 tekrar · 20 kg" veya "2 set × 30 sn" */
export function targetText(e: {
  sets: number;
  targetReps: number | null;
  targetWeightKg: number | null;
  targetSeconds: number | null;
  exercise: { measureType: MeasureType };
}): string {
  const time = e.targetSeconds ? formatDuration(e.targetSeconds) : null;
  const value = e.exercise.measureType === 'time' ? time : e.targetReps ? `${e.targetReps} tekrar` : null;
  const base = value ? `${e.sets} set × ${value}` : `${e.sets} set`;
  return e.targetWeightKg !== null ? `${base} · ${kg(e.targetWeightKg)} kg` : base;
}

/** "10 kg × 10", "× 12" veya "30 sn" */
export function setText(s: LoggedSet, measureType: MeasureType): string {
  const extra = s.weightKg !== null ? `${kg(s.weightKg)} kg ` : '';
  if (measureType === 'time') return `${extra}${s.seconds === null ? '-' : formatDuration(s.seconds)}`;
  if (measureType === 'reps') return `${extra}× ${s.reps ?? '-'}`;
  return `${s.weightKg !== null ? `${kg(s.weightKg)} kg` : '-'} × ${s.reps ?? '-'}`;
}

export const MEASURE_LABELS: Record<MeasureType, string> = {
  weight_reps: 'Ağırlık × tekrar',
  reps: 'Sadece tekrar',
  time: 'Süre',
};

/** Boş metin → undefined; "12,5" gibi virgüllü girişleri de kabul eder. Geçersizse NaN döner. */
export function parseNumber(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!t) return undefined;
  return Number(t);
}
