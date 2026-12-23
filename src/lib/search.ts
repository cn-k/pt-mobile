/**
 * Arama karşılaştırması için küçük harfe çevirir; I, İ, ı ve i aynı sayılır.
 * Sadece Türkçe kurala göre çevirmek İngilizce adları bozar ("Incline" → "ıncline").
 */
export function foldForSearch(text: string): string {
  return text.replace(/İ/g, 'i').toLowerCase().replace(/ı/g, 'i');
}
