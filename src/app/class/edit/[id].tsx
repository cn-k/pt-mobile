import { router, useLocalSearchParams } from 'expo-router';

import { Alert } from '@/components/alert';
import { ClassForm } from '@/components/class-form';
import { ErrorText, Loading, Screen } from '@/components/ui';
import { type ClassScope, useClass, useGymDetail, useUpdateClass } from '@/lib/api';
import { useProfileMode } from '@/lib/profile-mode';

/** Başlamamış grup dersini düzenleme; katılanlar yerinde kalır. Tekrarlayan derste kapsam kaydederken sorulur. */
export default function EditClassScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useClass(id);
  const g = query.data;
  const detail = useGymDetail(g?.gym.id);
  const { mode } = useProfileMode();
  const update = useUpdateClass(id);

  if (!g || !detail.data) {
    return <Screen withTopInset={false}>{query.error || detail.error ? <ErrorText error={query.error ?? detail.error} /> : <Loading />}</Screen>;
  }
  const { gym, trainers } = detail.data;
  const start = new Date(g.startsAt);

  return (
    <Screen withTopInset={false}>
      <ClassForm
        initial={{
          title: g.title,
          description: g.description ?? '',
          capacity: g.capacity,
          trainerId: g.trainer.id,
          startsAt: start,
          durationMinutes: Math.round((new Date(g.endsAt).getTime() - start.getTime()) / 60_000),
        }}
        trainers={trainers}
        defaultTrainerId={g.trainer.id}
        canPickTrainer={gym.roles.includes('manager') && mode !== 'trainer'}
        heading={gym.name}
        submitTitle="Kaydet"
        submitting={update.isPending}
        error={update.error}
        onSubmit={({ startsAt, repeat: _repeat, announce: _announce, ...values }) => {
          const save = (scope: ClassScope) =>
            update.mutate({ ...values, startsAt: startsAt.toISOString(), scope }, { onSuccess: () => router.back() });
          if (!g.repeats) return save('one');
          Alert.alert('Hangi dersler değişsin?', 'Bu ders her hafta tekrarlıyor. Sonraki derslere yalnızca değiştirdiğin bilgiler geçer.', [
            { text: 'Yalnızca bu ders', onPress: () => save('one') },
            { text: 'Bu ve sonrakiler', onPress: () => save('following') },
            { text: 'Vazgeç', style: 'cancel' },
          ]);
        }}
      />
    </Screen>
  );
}
