import { useState } from 'react';
import { View } from 'react-native';

import type { Food, FoodAmount, FoodLogEntry, Meal } from '@/lib/api';
import { formatAmount, MEALS, numberOrNull, toInput } from '@/lib/nutrition';

import { Button, Card, Chip, ErrorText, Field, Row, Txt, Wrap } from './ui';

const GRAMS = 'grams';

/**
 * Yenen miktar: porsiyon × adet ya da gram; kalori yazarken hesaplanır.
 * `entry`: önceki kayıt, miktarı dolu gelsin diye. `per100`: 100 gramın değerleri.
 */
export function FoodAmountForm({
  name,
  portions,
  per100,
  entry,
  initialMeal,
  submitLabel,
  saving,
  error,
  onSubmit,
}: {
  name: string;
  portions: Food['portions'];
  per100: { kcal: number; proteinG: number | null };
  entry?: FoodLogEntry | null;
  initialMeal: Meal;
  submitLabel: string;
  saving: boolean;
  error: unknown;
  onSubmit: (meal: Meal, amount: FoodAmount) => void;
}) {
  const entryPortion = entry?.portionLabel ? portions.find((p) => p.label === entry.portionLabel) : undefined;
  const [meal, setMeal] = useState(initialMeal);
  const [unit, setUnit] = useState<string>(entry ? (entryPortion?.id ?? GRAMS) : (portions[0]?.id ?? GRAMS));
  const [text, setText] = useState(
    entry ? toInput(entryPortion ? (entry.portionCount ?? 1) : entry.grams) : portions.length > 0 ? '1' : '100',
  );
  const portion = portions.find((p) => p.id === unit);
  const value = numberOrNull(text);
  const grams = value === null ? null : portion ? value * portion.grams : value;
  const valid = grams !== null && grams >= 0.1 && grams <= 5000 && (!portion || (value! >= 0.1 && value! <= 100));

  function chooseUnit(next: string) {
    if (next === unit) return;
    // Birim değişince yazılan sayı anlamını yitirir: porsiyonda 1'den, gramda o anki miktardan başla.
    setText(next === GRAMS ? toInput(grams ? Math.round(grams) : 100) : '1');
    setUnit(next);
  }

  return (
    <Card>
      <Txt bold size={17}>
        {name}
      </Txt>
      <Wrap>
        {portions.map((p) => (
          <Chip key={p.id} label={`${p.label} (${formatAmount(p.grams)} g)`} selected={unit === p.id} onPress={() => chooseUnit(p.id)} />
        ))}
        <Chip label="Gram" selected={unit === GRAMS} onPress={() => chooseUnit(GRAMS)} />
      </Wrap>
      <Field
        label={portion ? `Kaç tane? (${portion.label})` : 'Kaç gram?'}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        maxLength={6}
        selectTextOnFocus
      />
      <Row style={{ alignItems: 'baseline', gap: 6 }}>
        <Txt bold size={24}>
          {valid ? formatAmount((per100.kcal * grams) / 100, 0) : '-'}
        </Txt>
        <Txt muted>
          kcal{valid && per100.proteinG !== null ? ` · ${formatAmount((per100.proteinG * grams) / 100)} g protein` : ''}
        </Txt>
      </Row>
      <Wrap>
        {MEALS.map((m) => (
          <Chip key={m.key} label={m.label} selected={meal === m.key} onPress={() => setMeal(m.key)} />
        ))}
      </Wrap>
      <ErrorText error={error} />
      <View>
        <Button
          title={submitLabel}
          disabled={!valid}
          loading={saving}
          onPress={() => onSubmit(meal, portion ? { portionId: portion.id, count: value! } : { grams: grams! })}
        />
      </View>
    </Card>
  );
}
