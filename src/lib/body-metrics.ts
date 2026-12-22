/**
 * Ölçümlerden türetilen değerler ve referans aralıkları. Hiçbiri saklanmaz, ekranda hesaplanır.
 * Yağ oranı için kaydedilen değer (deri kıvrımı ya da cihaz) her zaman önceliklidir; ABD Donanması formülü
 * (çevre ölçülerinden) yalnızca yedek bir tahmindir. Aralıklar genel referanstır, tıbbi tanı değildir.
 */
export type Sex = 'male' | 'female';

export function toSex(gender: string | null | undefined): Sex | null {
  return gender === 'male' || gender === 'female' ? gender : null;
}

export function bmi(weightKg: number, heightCm: number): number {
  return weightKg / (heightCm / 100) ** 2;
}

/** Bel / kalça oranı. */
export function waistHip(waistCm: number, hipCm: number): number {
  return waistCm / hipCm;
}

/** Bel / boy oranı. */
export function waistHeight(waistCm: number, heightCm: number): number {
  return waistCm / heightCm;
}

/**
 * ABD Donanması çevre yöntemi (Hodgdon-Beckett, cm). Erkekte boyun ve bel, kadında ayrıca kalça gerekir.
 * Hesaplanamıyorsa (eksik değer, negatif logaritma, sonuç sınır dışı) null. Sapma yaklaşık ±3-4 puandır.
 */
export function navyBodyFat(sex: Sex, heightCm: number, waistCm: number, neckCm: number, hipCm?: number | null): number | null {
  const girth = sex === 'male' ? waistCm - neckCm : hipCm != null ? waistCm + hipCm - neckCm : NaN;
  if (!(girth > 0) || !(heightCm > 0)) return null;
  const density =
    sex === 'male'
      ? 1.0324 - 0.19077 * Math.log10(girth) + 0.15456 * Math.log10(heightCm)
      : 1.29579 - 0.35004 * Math.log10(girth) + 0.221 * Math.log10(heightCm);
  const percent = 495 / density - 450;
  return percent > 2 && percent < 60 ? Math.round(percent * 10) / 10 : null;
}

/** Yağ kütlesi ve yağsız kütle (kg). */
export function bodyMasses(weightKg: number, fatPct: number): { fat: number; lean: number } {
  const fat = (weightKg * fatPct) / 100;
  return { fat, lean: weightKg - fat };
}

/** Aralık göstergesindeki renk tonu; kırmızı bilerek kullanılmaz. */
export type Tone = 'low' | 'target' | 'above' | 'high';

export type Band = { to: number; label: string; tone: Tone };

export type Scale = { min: number; max: number; bands: Band[] };

/** Değerin düştüğü aralık; son aralık sonsuza kadar sürer. */
export function bandOf(scale: Scale, value: number): Band {
  return scale.bands.find((b) => value < b.to) ?? scale.bands[scale.bands.length - 1];
}

export const BMI_SCALE: Scale = {
  min: 15,
  max: 35,
  bands: [
    { to: 18.5, label: 'Hedefin altında', tone: 'low' },
    { to: 25, label: 'Hedef aralığında', tone: 'target' },
    { to: 30, label: 'Hedefin üstünde', tone: 'above' },
    { to: Infinity, label: 'Hedefin belirgin üstünde', tone: 'high' },
  ],
};

export const WHTR_SCALE: Scale = {
  min: 0.35,
  max: 0.7,
  bands: [
    { to: 0.4, label: 'Hedefin altında', tone: 'low' },
    { to: 0.5, label: 'Hedef aralığında', tone: 'target' },
    { to: 0.6, label: 'Hedefin üstünde', tone: 'above' },
    { to: Infinity, label: 'Hedefin belirgin üstünde', tone: 'high' },
  ],
};

/** DSÖ eşikleri: kadında 0,85, erkekte 0,90. */
export function whrScale(sex: Sex): Scale {
  const t = sex === 'female' ? 0.85 : 0.9;
  return {
    min: t - 0.2,
    max: t + 0.2,
    bands: [
      { to: t, label: 'Hedef aralığında', tone: 'target' },
      { to: t + 0.05, label: 'Sınırda', tone: 'above' },
      { to: Infinity, label: 'Hedefin üstünde', tone: 'high' },
    ],
  };
}

/** ACE referansı: kadın 14-24, erkek 6-17 arası atletik ve fit; üstü kabul edilebilir ve üstü. */
export function bodyFatScale(sex: Sex): Scale {
  return sex === 'female'
    ? {
        min: 8,
        max: 42,
        bands: [
          { to: 14, label: 'Düşük', tone: 'low' },
          { to: 25, label: 'Atletik ve fit', tone: 'target' },
          { to: 32, label: 'Kabul edilebilir', tone: 'above' },
          { to: Infinity, label: 'Hedefin üstünde', tone: 'high' },
        ],
      }
    : {
        min: 3,
        max: 35,
        bands: [
          { to: 6, label: 'Düşük', tone: 'low' },
          { to: 18, label: 'Atletik ve fit', tone: 'target' },
          { to: 25, label: 'Kabul edilebilir', tone: 'above' },
          { to: Infinity, label: 'Hedefin üstünde', tone: 'high' },
        ],
      };
}
