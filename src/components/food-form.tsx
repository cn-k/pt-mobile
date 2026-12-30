import { useState } from 'react';
import { View } from 'react-native';

import { errorMessage, type Food, useDeleteFood, useSaveFood } from '@/lib/api';
import { numberOrNull, toInput } from '@/lib/nutrition';

import { Alert } from './alert';
import { Button, Card, ErrorText, Field, Row, Txt } from './ui';

/** Yeni yemek ya da var olanın değerlerini düzeltme. Hazır yemekte düzeltme yalnızca kişinin kendi kopyasını etkiler. */
export function FoodForm({
  food,
  initialName = '',
  onSaved,
  onDeleted,
  onCancel,
}: {
  food?: Food;
  initialName?: string;
  onSaved: (food: Food) => void;
  onDeleted: () => void;
  onCancel: () => void;
}) {
  const save = useSaveFood();
  const remove = useDeleteFood();
  const [name, setName] = useState(food?.name ?? initialName);
  const [kcal, setKcal] = useState(toInput(food?.kcal));
  const [protein, setProtein] = useState(toInput(food?.proteinG));
  const [carb, setCarb] = useState(toInput(food?.carbG));
  const [fat, setFat] = useState(toInput(food?.fatG));
  const [portionLabel, setPortionLabel] = useState('');
  const [portionGrams, setPortionGrams] = useState('');

  const optional = (text: string) => text.trim() === '' || numberOrNull(text) !== null;
  const grams = numberOrNull(portionGrams);
  const portionEmpty = !portionLabel.trim() && !portionGrams.trim();
  const portionValid = portionEmpty || (portionLabel.trim() !== '' && grams !== null && grams > 0);
  const valid = name.trim() !== '' && numberOrNull(kcal) !== null && [protein, carb, fat].every(optional) && portionValid;

  function submit() {
    save.mutate(
      {
        id: food?.id,
        name: name.trim(),
        kcal: numberOrNull(kcal)!,
        proteinG: numberOrNull(protein) ?? undefined,
        carbG: numberOrNull(carb) ?? undefined,
        fatG: numberOrNull(fat) ?? undefined,
        portions: food || portionEmpty ? undefined : [{ label: portionLabel.trim(), grams: grams! }],
      },
      { onSuccess: onSaved },
    );
  }

  function confirmDelete() {
    if (!food) return;
    const correction = food.correctionOf !== null;
    Alert.alert(
      correction ? 'Hazır değerlere dön' : 'Yemeği sil',
      correction ? 'Yaptığın düzeltme silinsin mi?' : `"${food.name}" listenden silinsin mi? Geçmiş kayıtların değişmez.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: correction ? 'Hazır değerlere dön' : 'Sil',
          style: 'destructive',
          onPress: () => remove.mutate(food.id, { onSuccess: onDeleted, onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
        },
      ],
    );
  }

  return (
    <Card>
      <Txt bold size={17}>
        {food ? 'Değerleri düzelt' : 'Yeni yemek'}
      </Txt>
      <Txt muted size={13}>
        {food ? 'Değişiklik yalnızca sende geçerli olur, geçmiş kayıtların değişmez.' : 'Paketli üründe etiketteki 100 gram değerlerini yaz.'}
      </Txt>
      <Field label="Ad" value={name} onChangeText={setName} maxLength={120} />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field label="100 g'da kalori" value={kcal} onChangeText={setKcal} keyboardType="decimal-pad" maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" maxLength={5} />
        </View>
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field label="Karbonhidrat (g)" value={carb} onChangeText={setCarb} keyboardType="decimal-pad" maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Yağ (g)" value={fat} onChangeText={setFat} keyboardType="decimal-pad" maxLength={5} />
        </View>
      </Row>
      {food ? null : (
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="Porsiyon (isteğe bağlı)" value={portionLabel} onChangeText={setPortionLabel} placeholder="1 paket" maxLength={40} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Porsiyon gramı" value={portionGrams} onChangeText={setPortionGrams} keyboardType="decimal-pad" maxLength={5} />
          </View>
        </Row>
      )}
      <ErrorText error={save.error} />
      <Button title="Kaydet" disabled={!valid} loading={save.isPending} onPress={submit} />
      <Button title="Vazgeç" onPress={onCancel} />
      {food?.mine ? (
        <Button
          variant="danger"
          title={food.correctionOf ? 'Hazır değerlere dön' : 'Yemeği sil'}
          loading={remove.isPending}
          onPress={confirmDelete}
        />
      ) : null}
    </Card>
  );
}
