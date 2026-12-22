import { type Measurement } from '@/lib/api';

export type HeightUse = { cm: number; /** Boy bu ölçümden sonra girilmiş; yalnızca yetişkinde kullanılır. */ later: boolean };

/**
 * Ölçümün boyu: kendi boyu ya da önceki en yakın boy; yoksa yetişkinde sonraki en yakın boy (işaretlenir).
 * items: en yeniden en eskiye.
 */
export function heightFor(items: Measurement[], m: Measurement, adult: boolean): HeightUse | null {
  const i = items.indexOf(m);
  const earlier = items.slice(i).find((x) => x.heightCm != null);
  if (earlier?.heightCm != null) return { cm: earlier.heightCm, later: false };
  if (!adult) return null;
  const later = items.slice(0, i).reverse().find((x) => x.heightCm != null);
  return later?.heightCm != null ? { cm: later.heightCm, later: true } : null;
}
