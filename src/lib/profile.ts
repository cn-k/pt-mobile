/** Kişisel bilgi yardımcıları (Profil ve öğrenci sayfası). */

export type Gender = 'female' | 'male' | 'other';

export const GENDER_LABELS: Record<Gender, string> = {
  female: 'Kadın',
  male: 'Erkek',
  other: 'Diğer',
};

/** "1995-04-12" → "12.04.1995" */
export function formatBirthDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/** "12.04.1995" → "1995-04-12"; geçersizse null. Boş metin "" döner (temizle). */
export function parseBirthDate(text: string): string | null {
  const t = text.trim();
  if (t === '') return '';
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  if (!m) return null;
  const [, d, mo, y] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(mo) - 1 || date.getDate() !== Number(d)) return null;
  return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

export function ageFrom(iso: string, today = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--;
  return age;
}

/** E-posta biçim kontrolü: ad@alan.uzantı, boşluksuz. */
export function isValidEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(text.trim());
}

/**
 * Telefonu doğrular ve tek biçime getirir. Boş metin "" döner (temizle), geçersizse null.
 * Türkiye cep/sabit: "0532 123 45 67", "532 123 45 67", "+90 532 123 45 67" → "+90 532 123 45 67".
 * Diğer ülkeler "+" ve ülke koduyla, 8–15 rakam: "+44 7700 900123" → "+447700900123".
 */
export function normalizePhone(text: string): string | null {
  const t = text.trim();
  if (t === '') return '';
  if (/[^0-9+\s()-]/.test(t) || t.indexOf('+') > 0 || (t.match(/\+/g)?.length ?? 0) > 1) return null;
  const digits = t.replace(/\D/g, '');
  let national: string | null = null;
  if (t.startsWith('+')) {
    if (digits.startsWith('90')) national = digits.slice(2);
    else return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  } else if (digits.startsWith('0')) {
    national = digits.slice(1);
  } else {
    national = digits;
  }
  if (!/^[2-5]\d{9}$/.test(national)) return null;
  return `+90 ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6, 8)} ${national.slice(8)}`;
}

/** Ad ve soyad girilmiş mi (en az iki kelime); davet göndermek için gerekir (sunucudaki kuralla aynı). */
export function hasFullName(name: string): boolean {
  return name.trim().split(/\s+/).filter(Boolean).length >= 2;
}
