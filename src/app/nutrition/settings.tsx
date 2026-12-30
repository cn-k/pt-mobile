import { router } from 'expo-router';

import { Alert } from '@/components/alert';
import { ShareLog } from '@/components/share-log';
import { Button, Card, ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { WeightForm } from '@/components/weight-form';
import {
  errorMessage,
  type Nutrition,
  useNutrition,
  useNutritionSharing,
  useStopNutrition,
} from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { FOOD_SOURCES, formatAmount } from '@/lib/nutrition';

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
          <Card>
            <Txt bold>Günlük hedefin</Txt>
            <Txt muted>
              {n.target ? `${formatAmount(n.target.kcal)} kcal · ${formatAmount(n.target.proteinG)} g protein` : 'Hedefin yok'}
            </Txt>
            <Button small title="Yeniden hesapla ya da değiştir" onPress={() => router.push('/nutrition/setup')} />
          </Card>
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
