import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Alert } from '@/components/alert';
import { ShareLog } from '@/components/share-log';
import { parseTarget, TargetFields, type TargetText, targetText } from '@/components/target-fields';
import { Button, Card, ErrorText, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { WeightForm } from '@/components/weight-form';
import {
  errorMessage,
  type Nutrition,
  useNutrition,
  useNutritionSharing,
  useSetNutritionTarget,
  useStopNutrition,
} from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { FOOD_SOURCES, formatAmount, macroText } from '@/lib/nutrition';

export default function NutritionSettingsScreen() {
  const query = useNutrition();
  const sharing = useNutritionSharing();
  const stop = useStopNutrition();
  const n = query.data;

  function confirmStop() {
    Alert.alert('Takibi bırak', 'Hedefin kaldırılır ve hocan beslenmeni artık görmez. Geçmiş kayıtların silinmez, istediğinde yeniden başlayabilirsin.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Takibi bırak',
        style: 'destructive',
        onPress: () => stop.mutate(undefined, { onSuccess: () => router.back(), onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
      },
    ]);
  }

  return (
    <Screen withTopInset={false} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      {query.isLoading ? <Loading /> : null}
      <ErrorText error={query.error} />
      {n?.active ? (
        <>
          <TargetCard n={n} />
          <WeightCard n={n} />
          {n.trainers.length > 0 ? (
            <Card>
              <ShareLog
                trainers={n.trainers}
                relationshipId={n.relationshipId}
                shareLog={n.shareLog}
                disabled={sharing.isPending}
                onTrainer={(relationshipId) => {
                  if (relationshipId !== n.relationshipId) sharing.mutate({ relationshipId });
                }}
                onShare={(shareLog) => sharing.mutate({ shareLog })}
              />
              <ErrorText error={sharing.error} />
            </Card>
          ) : null}
          <Txt muted size={12}>
            {FOOD_SOURCES} Hedef önerisi Mifflin-St Jeor formülüyle (1990) hesaplanır; tahmindir, tıbbi tavsiye değildir.
          </Txt>
          <Button variant="danger" title="Takibi bırak" loading={stop.isPending} onPress={confirmStop} />
        </>
      ) : null}
    </Screen>
  );
}

function TargetCard({ n }: { n: Nutrition }) {
  const c = useColors();
  const save = useSetNutritionTarget();
  const [text, setText] = useState<TargetText | null>(null);
  const minKcal = n.suggestion?.minKcal ?? null;
  const value = text ? parseTarget(text, minKcal) : null;

  if (!text) {
    return (
      <Card>
        <Txt bold>Günlük hedefin</Txt>
        {n.target ? (
          <>
            <Txt bold size={17}>
              {formatAmount(n.target.kcal)} kcal
            </Txt>
            <Txt muted size={14}>
              {macroText(n.target)}
            </Txt>
          </>
        ) : (
          <Txt muted>Hedefin yok</Txt>
        )}
        <Row>
          {n.targetBlocked ? null : (
            <View style={{ flex: 1 }}>
              <Button
                small
                title="Elle değiştir"
                onPress={() => {
                  save.reset();
                  setText(targetText(n.target ?? n.suggestion));
                }}
              />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Button small title="Yeniden hesapla" onPress={() => router.push('/nutrition/setup')} />
          </View>
        </Row>
      </Card>
    );
  }

  const suggested = n.suggestion ? targetText(n.suggestion) : null;
  return (
    <Card>
      <Txt bold>Günlük hedefin</Txt>
      <TargetFields text={text} onChange={setText} minKcal={minKcal} />
      {suggested && JSON.stringify(suggested) !== JSON.stringify(text) ? (
        <Button small title={`Önerilene dön (${formatAmount(n.suggestion!.kcal)} kcal)`} onPress={() => setText(suggested)} />
      ) : null}
      {n.target?.setBy === 'trainer' ? (
        <Txt size={13} color={c.warning}>
          Kaydedersen hocanın belirlediği hedefin yerine geçer.
        </Txt>
      ) : null}
      <ErrorText error={save.error} />
      <Row>
        <View style={{ flex: 1 }}>
          <Button title="Vazgeç" disabled={save.isPending} onPress={() => setText(null)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Kaydet" disabled={!value} loading={save.isPending} onPress={() => save.mutate(value!, { onSuccess: () => setText(null) })} />
        </View>
      </Row>
    </Card>
  );
}

function WeightCard({ n }: { n: Nutrition }) {
  return (
    <Card>
      <Txt bold>Kilon</Txt>
      {n.weight ? (
        <Txt muted>
          {formatAmount(n.weight.weightKg, 2)} kg · {formatDayLong(`${n.weight.measuredOn}T12:00:00`)} ·{' '}
          {n.weight.enteredByStudent ? 'Sen girdin' : 'Hocan ölçtü'}
        </Txt>
      ) : null}
      <WeightForm />
    </Card>
  );
}
