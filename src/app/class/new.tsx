import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Alert } from '@/components/alert';
import { ClassForm } from '@/components/class-form';
import { Card, Chip, ErrorText, Loading, Screen, Txt, Wrap } from '@/components/ui';
import { useCreateClass, useGymDetail, useGyms, useMe, useStaffGyms } from '@/lib/api';
import { formatDayLong, formatTime } from '@/lib/dates';
import { useProfileMode } from '@/lib/profile-mode';

/**
 * Salona kontenjanlı grup dersi ekleme. Hoca kendi adına, yönetici salondaki bir hoca adına açar.
 * Salon ekranından `gymId` ile, Takvim'den onsuz açılır; birden fazla şubesi olan burada seçer.
 */
export default function NewClassScreen() {
  const params = useLocalSearchParams<{ gymId?: string }>();
  const gyms = useGyms();
  const { mode } = useProfileMode();
  // Yönetici hesabında profile göre: yönetici yönettiği şubelere, hoca ders verdiği şubelere ekler.
  const staffGyms = useStaffGyms().filter((g) => mode === null || g.roles.includes(mode));
  const [pickedGym, setPickedGym] = useState<string | null>(null);
  const gymId = pickedGym ?? params.gymId ?? (staffGyms.length === 1 ? staffGyms[0].id : undefined);
  const detail = useGymDetail(gymId);
  const me = useMe();
  const create = useCreateClass();

  const branchPicker =
    staffGyms.length > 1 ? (
      <Card>
        <Txt bold>Şube</Txt>
        <Wrap>
          {staffGyms.map((g) => (
            <Chip
              key={g.id}
              label={g.name}
              selected={gymId === g.id}
              onPress={() => setPickedGym(g.id)}
            />
          ))}
        </Wrap>
      </Card>
    ) : null;

  if (gyms.isLoading || me.isLoading) return <Loading />;
  if (!gymId || !detail.data) {
    return (
      <Screen withTopInset={false}>
        {branchPicker}
        {detail.isLoading ? <Loading /> : <ErrorText error={gyms.error ?? detail.error} />}
      </Screen>
    );
  }

  const { gym, trainers } = detail.data;
  const isManager = gym.roles.includes('manager') && mode !== 'trainer';
  const mine = trainers.find((t) => t.id === me.data?.id)?.id ?? null;
  const defaultTrainerId = mine ?? (trainers.length === 1 ? trainers[0].id : null);

  if (trainers.length === 0) {
    return (
      <Screen withTopInset={false}>
        {branchPicker}
        <Card>
          <Txt>Grup dersi eklemek için önce salona bir hoca davet et.</Txt>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen withTopInset={false}>
      {branchPicker}
      <ClassForm
        trainers={trainers}
        defaultTrainerId={defaultTrainerId}
        canPickTrainer={isManager}
        canRepeat
        heading={branchPicker ? undefined : gym.name}
        submitTitle="Grup dersini ekle"
        submitting={create.isPending}
        error={create.error}
        // Şube değişince önceki şubenin hocası seçili kalmasın.
        key={gym.id}
        onSubmit={({ startsAt, description, ...values }) =>
          create.mutate(
            { gymId: gym.id, ...values, description: description || undefined, startsAt: startsAt.toISOString() },
            {
              onSuccess: (created) => {
                router.back();
                if (created.skipped?.length) {
                  Alert.alert(
                    'Bazı haftalar eklenemedi',
                    `Hocanın başka dersi var: ${created.skipped.map((d) => `${formatDayLong(d)} ${formatTime(d)}`).join('; ')}`,
                  );
                }
              },
            },
          )
        }
      />
    </Screen>
  );
}
