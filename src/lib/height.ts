import { type Measurement } from '@/lib/api';
import { ageOn } from '@/lib/bodyfat';

/** Boyun yeri profildir; `heightCm` eski sunucuda ve rıza yokken gelmez. */
type HeightProfile = { birthDate: string | null; heightCm?: number | null } | undefined;

/**
 * Ölçümün boyu (cm): profildeki boy. Büyüme çağında o günkü boy geçerlidir: ölçümün kendi boyu ya da önceki en yakın boy.
 * Profilde boy yoksa (eski sunucu) ölçümlerdeki en yakın boy kullanılır.
 * items: en yeniden en eskiye.
 */
export function heightFor(items: Measurement[], m: Measurement, profile: HeightProfile): number | null {
  const i = items.indexOf(m);
  const earlier = items.slice(i).find((x) => x.heightCm != null)?.heightCm ?? null;
  const age = profile?.birthDate ? ageOn(profile.birthDate, m.measuredOn) : null;
  if (age !== null && age < 18) return earlier;
  if (profile?.heightCm != null) return profile.heightCm;
  if (age === null) return earlier;
  return earlier ?? items.slice(0, i).reverse().find((x) => x.heightCm != null)?.heightCm ?? null;
}
