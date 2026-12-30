import { router, useLocalSearchParams } from 'expo-router';

import { FoodAmountForm } from '@/components/food-amount';
import { Button, ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { useDeleteFoodLog, useFoods, useNutritionDay, useUpdateFoodLog } from '@/lib/api';

/** Kaydın miktarını ve öğününü değiştirir ya da siler. Yemeğin değerleri kaydedildiği günkü haliyle kalır. */
export default function FoodEntryScreen() {
  const { id, date } = useLocalSearchParams<{ id: string; date: string }>();
  const day = useNutritionDay(date);
  const foods = useFoods();
  const update = useUpdateFoodLog();
  const remove = useDeleteFoodLog();
  const entry = day.data?.entries.find((e) => e.id === id);
  const leaving = update.isSuccess || remove.isSuccess;

  if (!entry || foods.isLoading) {
    return (
      <Screen withTopInset={false}>
        {day.isLoading || foods.isLoading ? <Loading /> : null}
        <ErrorText error={day.error} />
        {day.data && !foods.isLoading && !leaving ? <Txt muted>Bu kayıt artık yok.</Txt> : null}
      </Screen>
    );
  }
  // Sunucu porsiyonu kayıttaki yemekte arar; o yemek düzeltildiyse ya da silindiyse yalnızca gram girilir.
  const portions = foods.data?.find((f) => f.id === entry.foodId)?.portions ?? [];
  const per100 = (value: number) => (value / entry.grams) * 100;
  return (
    <Screen withTopInset={false}>
      <FoodAmountForm
        name={entry.name}
        portions={portions}
        per100={{ kcal: per100(entry.kcal), proteinG: entry.proteinG === null ? null : per100(entry.proteinG) }}
        entry={entry}
        initialMeal={entry.meal}
        submitLabel="Kaydet"
        saving={update.isPending}
        error={update.error ?? remove.error}
        onSubmit={(meal, amount) => update.mutate({ id, meal, amount }, { onSuccess: () => router.back() })}
      />
      <Button
        variant="danger"
        icon="trash"
        title="Kaydı sil"
        loading={remove.isPending}
        onPress={() => remove.mutate(id, { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
