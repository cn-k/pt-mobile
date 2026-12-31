import { View } from 'react-native';

import { type TargetInput } from '@/lib/api';
import { formatAmount, numberOrNull } from '@/lib/nutrition';

import { Button, Field, Row, Txt, useColors } from './ui';

export type TargetText = { kcal: string; protein: string; fat: string; carb: string };

/** Sunucudaki sınırla aynı (`NutritionMath.MAX_KCAL`). */
const MAX_KCAL = 6000;

export const targetText = (t: { kcal: number; proteinG: number; fatG: number } | null | undefined): TargetText =>
  withCarb({ kcal: t ? String(t.kcal) : '', protein: t ? String(t.proteinG) : '', fat: t ? String(t.fatG) : '', carb: '' });

/** Protein ve yağdan sonra kalan kalori; biri eksikse null. */
function leftKcal(text: TargetText): number | null {
  const [kcal, protein, fat] = [text.kcal, text.protein, text.fat].map(numberOrNull);
  return kcal === null || protein === null || fat === null ? null : kcal - 4 * protein - 9 * fat;
}

/** Karbonhidratı kalan kaloriden yazar; sığmıyorsa boş bırakır. */
function withCarb(text: TargetText): TargetText {
  const left = leftKcal(text);
  return { ...text, carb: left === null || left < 0 ? '' : String(Math.round(left / 4)) };
}

/** Kaloriyi protein, yağ ve karbonhidratın toplamından yazar; biri eksikse dokunmaz. */
function withKcal(text: TargetText): TargetText {
  const [protein, fat, carb] = [text.protein, text.fat, text.carb].map(numberOrNull);
  return protein === null || fat === null || carb === null ? text : { ...text, kcal: String(4 * protein + 9 * fat + 4 * carb) };
}

/** Bir alan değişince denklem tutsun: karbonhidrat değişirse kalori, diğerleri değişirse karbonhidrat uyar. */
function change(text: TargetText, key: keyof TargetText, value: string): TargetText {
  const next = { ...text, [key]: value };
  // Kalori boşken yazılan karbonhidrat silinmesin; eksik olan kaloridir.
  return key === 'carb' || (key !== 'kcal' && text.kcal === '') ? withKcal(next) : withCarb(next);
}

/** Yazılanlar kaydedilebilir bir hedefse değeri, değilse null. Sınırlar sunucuyla aynıdır; karbonhidrat gönderilmez, kalan kaloridir. */
export function parseTarget(text: TargetText, minKcal: number | null): TargetInput | null {
  const [kcal, proteinG, fatG, carbG] = [text.kcal, text.protein, text.fat, text.carb].map(numberOrNull);
  if (kcal === null || proteinG === null || fatG === null || carbG === null) return null;
  if (![kcal, proteinG, fatG, carbG].every(Number.isInteger)) return null;
  if ((minKcal !== null && kcal < minKcal) || kcal > MAX_KCAL || proteinG < 20 || fatG < 20 || 4 * proteinG + 9 * fatG > kcal) return null;
  return { kcal, proteinG, fatG };
}

/** Günlük hedefin alanları. `suggestedKcal` verilirse kalori ondan farklıyken altında öneriye dönme düğmesi çıkar. */
export function TargetFields({
  text,
  onChange,
  minKcal,
  suggestedKcal = null,
}: {
  text: TargetText;
  onChange: (text: TargetText) => void;
  minKcal: number | null;
  suggestedKcal?: number | null;
}) {
  const c = useColors();
  const kcal = numberOrNull(text.kcal);
  const protein = numberOrNull(text.protein);
  const fat = numberOrNull(text.fat);
  const left = leftKcal(text);
  // Kalori yazılırken yarım sayı hata vermesin; karbonhidrattan hesaplanan kalori üç haneli de olabilir.
  const typing = text.kcal.length < 4;
  const tooLow = kcal !== null && minKcal !== null && kcal < minKcal && (!typing || text.carb.length > 1);
  const tooHigh = kcal !== null && kcal > MAX_KCAL;
  const set = (key: keyof TargetText) => (value: string) => onChange(change(text, key, value));
  return (
    <>
      <Field
        label="Kalori (kcal)"
        value={text.kcal}
        onChangeText={set('kcal')}
        keyboardType="number-pad"
        maxLength={4}
        error={tooLow ? `En az ${formatAmount(minKcal)} kcal` : tooHigh ? `En fazla ${formatAmount(MAX_KCAL)} kcal` : null}
      />
      {suggestedKcal !== null && kcal !== suggestedKcal ? (
        <Button
          small
          variant="secondary"
          title={`Önerilen kaloriye dön (${formatAmount(suggestedKcal)} kcal)`}
          onPress={() => set('kcal')(String(suggestedKcal))}
        />
      ) : null}
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field label="Protein (g)" value={text.protein} onChangeText={set('protein')} keyboardType="number-pad" maxLength={3} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Yağ (g)" value={text.fat} onChangeText={set('fat')} keyboardType="number-pad" maxLength={3} />
        </View>
      </Row>
      <Field label="Karbonhidrat (g)" value={text.carb} onChangeText={set('carb')} keyboardType="number-pad" maxLength={3} />
      {left !== null && left < 0 && !typing ? (
        <Txt size={13} color={c.danger}>
          Protein ve yağ bu kaloriye sığmıyor. Birini azalt ya da kaloriyi artır.
        </Txt>
      ) : (
        <Txt muted size={13}>
          Karbonhidratı değiştirince kalori, diğerlerini değiştirince karbonhidrat kendiliğinden değişir.
        </Txt>
      )}
      {(protein !== null && text.protein.length > 1 && protein < 20) || (fat !== null && text.fat.length > 1 && fat < 20) ? (
        <Txt size={13} color={c.danger}>
          Protein ve yağ en az 20 g olmalı.
        </Txt>
      ) : null}
    </>
  );
}
