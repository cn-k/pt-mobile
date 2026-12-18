import type { Parq } from './api';
import { PARQ_FOLLOW_UPS, PARQ_GENERAL } from './parq';

const QUESTIONS = [...PARQ_GENERAL, ...PARQ_FOLLOW_UPS.flatMap((g) => [g, ...g.questions])];
const DETAIL_LABELS: Record<string, string> = { medical: 'Tıbbi durum ve ilaçlar', guardian: 'Veli / yasal temsilci' };

const yesNo = (v: boolean) => (v ? 'Evet' : 'Hayır');

/** İki form arasındaki farklar, okunacak satırlar halinde. Sorulmamış alt soru "Hayır" sayılır. */
export function parqChanges(before: Parq, after: Parq): string[] {
  const answers = QUESTIONS.filter((q) => !!before.answers[q.key] !== !!after.answers[q.key]).map(
    (q) => `${q.text}: ${yesNo(!!before.answers[q.key])} → ${yesNo(!!after.answers[q.key])}`,
  );
  const keys = [...new Set([...Object.keys(before.details), ...Object.keys(after.details)])];
  const details = keys
    .filter((k) => before.details[k] !== after.details[k])
    .map((k) => {
      const label = DETAIL_LABELS[k] ?? PARQ_GENERAL.find((q) => q.key === k)?.detail ?? 'Açıklama';
      return `${label}: ${before.details[k] ?? '—'} → ${after.details[k] ?? '—'}`;
    });
  return [...answers, ...details];
}
