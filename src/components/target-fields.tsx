import { View } from 'react-native';

import { type TargetInput } from '@/lib/api';
import { formatAmount, numberOrNull } from '@/lib/nutrition';

import { Field, Row, Txt, useColors } from './ui';

export type TargetText = { kcal: string; protein: string; fat: string };

export const targetText = (t: { kcal: number; proteinG: number; fatG: number } | null | undefined): TargetText => ({
  kcal: t ? String(t.kcal) : '',
  protein: t ? String(t.proteinG) : '',
  fat: t ? String(t.fatG) : '',
});

/** Yazılanlar kaydedilebilir bir hedefse değeri, değilse null. Sınırlar sunucuyla aynıdır. */
export function parseTarget(text: TargetText, minKcal: number | null): TargetInput | null {
  const [kcal, proteinG, fatG] = [text.kcal, text.protein, text.fat].map(numberOrNull);
  if (kcal === null || proteinG === null || fatG === null || ![kcal, proteinG, fatG].every(Number.isInteger)) return null;
  if ((minKcal !== null && kcal < minKcal) || proteinG < 20 || fatG < 20 || 4 * proteinG + 9 * fatG > kcal) return null;
  return { kcal, proteinG, fatG };
}

/** Günlük hedefin alanları: kalori, protein ve yağ yazılır, karbonhidrat kalan kaloridir. */
export function TargetFields({
  text,
  onChange,
  minKcal,
}: {
  text: TargetText;
  onChange: (text: TargetText) => void;
  minKcal: number | null;
}) {
  const c = useColors();
  const kcal = numberOrNull(text.kcal);
  const protein = numberOrNull(text.protein);
  const fat = numberOrNull(text.fat);
  const tooLow = text.kcal.length === 4 && kcal !== null && minKcal !== null && kcal < minKcal;
  const left = kcal !== null && protein !== null && fat !== null ? kcal - 4 * protein - 9 * fat : null;
  // Kalori yazılırken yarım sayı "sığmıyor" demesin.
  const typing = text.kcal.length < 4;
  return (
    <>
      <Field
        label="Kalori (kcal)"
        value={text.kcal}
        onChangeText={(v) => onChange({ ...text, kcal: v })}
        keyboardType="number-pad"
        maxLength={4}
        error={tooLow ? `En az ${formatAmount(minKcal)} kcal` : null}
      />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field label="Protein (g)" value={text.protein} onChangeText={(v) => onChange({ ...text, protein: v })} keyboardType="number-pad" maxLength={3} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Yağ (g)" value={text.fat} onChangeText={(v) => onChange({ ...text, fat: v })} keyboardType="number-pad" maxLength={3} />
        </View>
      </Row>
      {left === null || (left < 0 && typing) ? null : left < 0 ? (
        <Txt size={13} color={c.danger}>
          Protein ve yağ bu kaloriye sığmıyor. Birini azalt ya da kaloriyi artır.
        </Txt>
      ) : (
        <Txt size={14}>
          Karbonhidrat: {formatAmount(left / 4, 0)} g <Txt muted size={13}>(kalan kaloriden)</Txt>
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
