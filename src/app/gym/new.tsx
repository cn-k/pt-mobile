import { router, useLocalSearchParams } from 'expo-router';

import { Alert } from '@/components/alert';
import { GymForm } from '@/components/gym-form';
import { Screen, Txt } from '@/components/ui';
import { useCreateGym, useGyms } from '@/lib/api';

/** Yöneticinin aynı kuruma yeni şube açması; `from` yönettiği bir şubedir. */
export default function NewGymScreen() {
  const { from } = useLocalSearchParams<{ from: string }>();
  const organization = useGyms().data?.find((g) => g.id === from)?.organizationName;
  const create = useCreateGym();
  return (
    <Screen withTopInset={false}>
      <Txt muted size={14}>
        {organization ? `Yeni şube ${organization} kurumuna eklenir ve yöneticisi sen olursun.` : 'Yeni şubenin yöneticisi sen olursun.'}
      </Txt>
      <GymForm
        submitTitle="Şubeyi aç"
        pending={create.isPending}
        error={create.error}
        onSubmit={(info) =>
          create.mutate(
            { ...info, fromGymId: from },
            {
              onSuccess: (gym) => {
                router.back();
                Alert.alert('Şube açıldı', `${gym.name} artık Salon sekmesindeki şube seçiminde. Hocalarını Hocalar ekranından ekleyebilirsin.`);
              },
            },
          )
        }
      />
    </Screen>
  );
}
