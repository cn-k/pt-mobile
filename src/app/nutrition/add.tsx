import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FoodAmountForm } from '@/components/food-amount';
import { FoodForm } from '@/components/food-form';
import { Button, Card, ErrorText, Field, ListSkeleton, Row, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
import { type Food, type FoodLogEntry, type Meal, useFoods, useLogFood, useRecentFoods } from '@/lib/api';
import { amountText, currentFood, formatAmount, searchFoods } from '@/lib/nutrition';

/** Listenin bir seferde eklenen satır sayısı; aşağı kaydırdıkça devamı gelir. */
const PAGE = 40;

/** Yemek seçilir, miktarı yazılır. Eklenince liste açık kalır: bir öğünde genelde birden fazla yemek olur. */
export default function AddFoodScreen() {
  const { date, meal } = useLocalSearchParams<{ date: string; meal: Meal }>();
  const foods = useFoods();
  const recent = useRecentFoods();
  const log = useLogFood();
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(PAGE);
  const [picked, setPicked] = useState<{ food: Food; entry: FoodLogEntry | null } | null>(null);
  const [form, setForm] = useState<{ food?: Food } | null>(null);
  const [added, setAdded] = useState<FoodLogEntry | null>(null);
  const [lastMeal, setLastMeal] = useState(meal);

  const results = useMemo(() => searchFoods(foods.data ?? [], query), [foods.data, query]);
  const recents = useMemo(
    () =>
      (recent.data ?? []).flatMap((entry) => {
        const food = currentFood(foods.data ?? [], entry.foodId);
        return food ? [{ food, entry }] : [];
      }),
    [recent.data, foods.data],
  );
  const searching = query.trim() !== '';

  function pick(food: Food, entry: FoodLogEntry | null) {
    log.reset();
    setAdded(null);
    setVisible(PAGE);
    setPicked({ food, entry });
  }

  if (form) {
    return (
      <Screen withTopInset={false}>
        <FoodForm
          food={form.food}
          initialName={query.trim()}
          onSaved={(food) => {
            setForm(null);
            pick(food, null);
          }}
          onDeleted={() => {
            setForm(null);
            setPicked(null);
          }}
          onCancel={() => setForm(null)}
        />
      </Screen>
    );
  }

  if (picked) {
    const { food, entry } = picked;
    return (
      <Screen withTopInset={false}>
        <FoodAmountForm
          key={food.id}
          name={food.name}
          portions={food.portions}
          per100={food}
          entry={entry}
          initialMeal={lastMeal}
          submitLabel="Ekle"
          saving={log.isPending}
          error={log.error}
          onSubmit={(chosenMeal, amount) =>
            log.mutate(
              { date, meal: chosenMeal, foodId: food.id, amount },
              {
                onSuccess: (e) => {
                  setLastMeal(chosenMeal);
                  setAdded(e);
                  setPicked(null);
                  setQuery('');
                },
              },
            )
          }
        />
        <Txt muted size={13}>
          {food.source === 'user' ? '' : 'Yaklaşık değer: '}100 gramda {formatAmount(food.kcal)} kcal
          {food.proteinG !== null ? `, ${formatAmount(food.proteinG)} g protein` : ''}
        </Txt>
        <Button small title={food.mine ? 'Yemeği düzenle' : 'Değer yanlış mı? Düzelt'} onPress={() => setForm({ food })} />
        <Button small title="Listeye dön" onPress={() => setPicked(null)} />
      </Screen>
    );
  }

  return (
    <Screen withTopInset={false} onEndReached={visible < results.length ? () => setVisible(visible + PAGE) : undefined}>
      <Field
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setVisible(PAGE);
        }}
        placeholder="Yemek ara (ör. mercimek)"
        autoCorrect={false}
        returnKeyType="search"
      />
      {added && !searching ? <Added entry={added} /> : null}
      {foods.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={foods.error ?? recent.error} />
      {!searching && recents.length > 0 ? (
        <>
          <SectionTitle>Son yediklerin</SectionTitle>
          <Card style={{ gap: 0, paddingVertical: 4 }}>
            {recents.slice(0, 8).map(({ food, entry }, i) => (
              <FoodRow key={food.id} food={food} first={i === 0} detail={`${amountText(entry)} · ${formatAmount(entry.kcal, 0)} kcal`} onPress={() => pick(food, entry)} />
            ))}
          </Card>
        </>
      ) : null}
      {/* Liste kaydırdıkça uzadığı için düğme sonda değil başta durur. */}
      {foods.data ? <Button small icon="plus" title="Listede yok, kendim ekleyeyim" onPress={() => setForm({})} /> : null}
      {foods.data ? (
        <>
          <SectionTitle>{searching ? 'Sonuçlar' : 'Bütün yemekler'}</SectionTitle>
          {results.length > 0 ? (
            <Card style={{ gap: 0, paddingVertical: 4 }}>
              {results.slice(0, visible).map((food, i) => (
                <FoodRow key={food.id} food={food} first={i === 0} detail={foodDetail(food)} onPress={() => pick(food, null)} />
              ))}
            </Card>
          ) : (
            <Txt muted>Bu adla yemek yok. Kendin ekleyebilirsin.</Txt>
          )}
        </>
      ) : null}
    </Screen>
  );
}

function foodDetail(food: Food): string {
  const portion = food.portions[0];
  const amount = portion ? `${portion.label}: ${formatAmount((food.kcal * portion.grams) / 100, 0)} kcal` : `100 g: ${formatAmount(food.kcal, 0)} kcal`;
  return food.mine ? `${amount} · ${food.correctionOf ? 'Senin düzeltmen' : 'Senin eklediğin'}` : amount;
}

function Added({ entry }: { entry: FoodLogEntry }) {
  const c = useColors();
  return (
    <Card>
      <Row>
        <View accessibilityLiveRegion="polite" style={{ flex: 1, gap: 2 }}>
          <Txt bold size={14} color={c.success}>
            Eklendi: {entry.name}, {formatAmount(entry.kcal, 0)} kcal
          </Txt>
          <Txt muted size={13}>
            Başka yemek seçebilir ya da bitirebilirsin.
          </Txt>
        </View>
        <Button small icon="check" title="Bitti" onPress={() => router.back()} />
      </Row>
    </Card>
  );
}

function FoodRow({ food, detail, first, onPress }: { food: Food; detail: string; first: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        paddingVertical: 11,
        gap: 2,
        borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Txt bold>{food.name}</Txt>
      <Txt muted size={13}>
        {detail}
      </Txt>
    </Pressable>
  );
}
