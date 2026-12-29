import type { CreditPolicy, CreditState, LedgerEntry } from './api';

export const CREDIT_LABELS: Record<CreditState, string> = {
  none: 'Paketsiz',
  reserved: 'Paketten 1 hak ayrıldı',
  consumed: 'Paketten 1 hak kullanıldı',
  burned: 'Hak yandı',
};

export const LEDGER_LABELS: Record<LedgerEntry['kind'], string> = {
  reserve: 'Ders için hak ayrıldı',
  consume: 'Ders yapıldı',
  release: 'Hak iade edildi',
  burn: 'Hak yandı',
  adjust: 'Düzeltme',
  paid: 'Ödeme alındı',
  unpaid: 'Ödeme işareti kaldırıldı',
};

export function policyText(p: CreditPolicy): string[] {
  const cancel =
    p.cancelWindowHours === 0
      ? 'Ders başlayana kadar ücretsiz iptal edilebilir.'
      : p.lateCancelBurns
        ? `Dersten ${p.cancelWindowHours} saat öncesine kadar ücretsiz iptal. Sonraki iptallerde öğrencinin hakkı yanar.`
        : `Dersten ${p.cancelWindowHours} saat önce sonrası geç iptal sayılır, ama hak yanmaz.`;
  const noShow = p.noShowBurns ? 'Derse gelinmezse hak yanar.' : 'Derse gelinmezse hak iade edilir.';
  return [cancel, noShow];
}

export function formatPrice(price: number): string {
  return `${price.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ₺`;
}

/** YYYY-MM-DD → 14.12.2026 */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}
