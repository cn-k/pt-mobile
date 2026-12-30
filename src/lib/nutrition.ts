import type { Activity, Food, FoodLogEntry, Goal, Meal } from './api';
import { foldForSearch } from './search';
import { parseNumber } from './workout-format';

export const MEALS: { key: Meal; label: string }[] = [
  { key: 'breakfast', label: 'Kahvaltı' },
  { key: 'lunch', label: 'Öğle' },
  { key: 'dinner', label: 'Akşam' },
  { key: 'snack', label: 'Ara öğün' },
];

export const GOALS: { key: Goal; label: string; hint: string }[] = [
  { key: 'lose', label: 'Kilo vermek', hint: 'İhtiyacının biraz altında' },
  { key: 'keep', label: 'Kilomu korumak', hint: 'İhtiyacın kadar' },
  { key: 'gain', label: 'Kilo almak', hint: 'İhtiyacının biraz üstünde' },
];

export const ACTIVITIES: { key: Activity; label: string; hint: string }[] = [
  { key: 'low', label: 'Az', hint: 'Günün çoğu oturarak geçiyor, düzenli spor yok' },
  { key: 'light', label: 'Hafif', hint: 'Haftada 1-3 gün hafif spor' },
  { key: 'medium', label: 'Orta', hint: 'Haftada 3-5 gün spor' },
  { key: 'high', label: 'Çok', hint: 'Haftada 6-7 gün yoğun spor ya da bedensel iş' },
];

export const FOOD_SOURCES = 'Değerler yaklaşıktır. Kaynak: USDA FoodData Central ve TürKomp; ev yemekleri malzemelerinden hesaplanır.';

/** 1450 → "1.450"; en fazla bir ondalık. */
export function formatAmount(n: number, digits = 1): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: digits });
}

/** "110 g protein · 212 g karbonhidrat · 61 g yağ" */
export const macroText = (t: { proteinG: number; carbG: number; fatG: number }): string =>
  `${formatAmount(t.proteinG)} g protein · ${formatAmount(t.carbG)} g karbonhidrat · ${formatAmount(t.fatG)} g yağ`;

/** Boş ya da sayı olmayan metin null. */
export function numberOrNull(text: string): number | null {
  const n = parseNumber(text);
  return n === undefined || !Number.isFinite(n) ? null : n;
}

/** Sayıyı düzenlenebilir metne çevirir (binlik ayırıcı yok): 72.5 → "72,5". */
export const toInput = (n: number | null | undefined): string => (n == null ? '' : String(n).replace('.', ','));

/** "2 × 1 kase (500 g)" ya da "150 g" */
export function amountText(e: FoodLogEntry): string {
  const grams = `${formatAmount(e.grams)} g`;
  if (!e.portionLabel) return grams;
  return e.portionCount === 1 || e.portionCount == null
    ? `${e.portionLabel} (${grams})`
    : `${formatAmount(e.portionCount, 2)} × ${e.portionLabel} (${grams})`;
}

/** Adında bütün sözcükler geçen yemekler; adı aramayla başlayanlar önce. */
export function searchFoods(foods: Food[], query: string): Food[] {
  const q = foldForSearch(query.trim());
  if (!q) return foods;
  const words = q.split(/\s+/);
  const found = foods.map((food) => ({ food, name: foldForSearch(food.name) })).filter((f) => words.every((w) => f.name.includes(w)));
  return [...found.filter((f) => f.name.startsWith(q)), ...found.filter((f) => !f.name.startsWith(q))].map((f) => f.food);
}

/** Kayıttaki yemeğin güncel hali; hazır yemek sonradan düzeltildiyse kişinin düzeltmesi. Silindiyse null. */
export function currentFood(foods: Food[], foodId: string | null): Food | null {
  if (!foodId) return null;
  return foods.find((f) => f.id === foodId) ?? foods.find((f) => f.correctionOf === foodId) ?? null;
}
