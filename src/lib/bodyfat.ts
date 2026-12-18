/**
 * Formda kaydetmeden önce gösterilen yağ oranı. Kaydedilen değeri sunucu hesaplar
 * (pt-server MeasurementService.skinfoldBodyFat); tablo değişirse ikisi birlikte güncellenmeli.
 * NASM 4 bölge: Durnin-Womersley vücut yoğunluğu (cinsiyet ve yaşa göre) + Siri denklemi.
 */

// Yaş grupları: 19 ve altı, 20-29, 30-39, 40-49, 50 ve üstü. [c, m]: yoğunluk = c - m * log10(toplam mm).
const TABLES = {
  male: {
    minAge: 17,
    rows: [[1.162, 0.063], [1.1631, 0.0632], [1.1422, 0.0544], [1.162, 0.07], [1.1715, 0.0779]],
  },
  female: {
    minAge: 16,
    rows: [[1.1549, 0.0678], [1.1599, 0.0717], [1.1423, 0.0632], [1.1333, 0.0612], [1.1339, 0.0645]],
  },
};

/** Tarihler YYYY-MM-DD. */
export function ageOn(birthDate: string, on: string): number {
  const years = Number(on.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return on.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

/** Hesaplanamıyorsa (cinsiyet desteklenmiyor, yaş tablonun altında, sonuç sınır dışı) null. */
export function skinfoldBodyFat(gender: string, age: number, totalMm: number): number | null {
  const table = gender === 'male' || gender === 'female' ? TABLES[gender] : null;
  if (!table || age < table.minAge || totalMm <= 0) return null;
  const [c, m] = table.rows[Math.min(table.rows.length - 1, Math.max(0, Math.floor(age / 10) - 1))];
  const percent = Math.round((495 / (c - m * Math.log10(totalMm)) - 450) * 10) / 10;
  return percent > 0 && percent < 80 ? percent : null;
}
