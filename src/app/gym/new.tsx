import { router, useLocalSearchParams } from 'expo-router';

import { Alert } from '@/components/alert';
import { GymForm } from '@/components/gym-form';
import { Button, Card, ErrorText, Row, Screen, SectionTitle, Txt } from '@/components/ui';
import { type ClosedGym, useClosedGyms, useCreateGym, useGyms, useReopenGym } from '@/lib/api';
import { formatDayLong } from '@/lib/dates';

/** Kurum yöneticisinin yeni şube açması ve kapalı şubeyi geri açması; `from` yönettiği bir şubedir. */
export default function NewGymScreen() {
  const { from } = useLocalSearchParams<{ from: string }>();
  const organization = useGyms().data?.find((g) => g.id === from)?.organizationName;
  const create = useCreateGym();
  return (
    <Screen withTopInset={false}>
      <Txt muted size={14}>
        {organization ? `Yeni şube ${organization} kurumuna eklenir, kurum yöneticileri yönetir.` : 'Yeni şubeyi kurum yöneticileri yönetir.'}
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
      <ClosedGyms />
    </Screen>
  );
}

function ClosedGyms() {
  const closed = useClosedGyms().data ?? [];
  const reopen = useReopenGym();
  if (closed.length === 0) return null;

  function confirm(gym: ClosedGym) {
    Alert.alert(`${gym.name} geri açılsın mı?`, 'Üyeleri ve hocaları yeniden bağlanır, grup dersi eklenebilir.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Geri aç', onPress: () => reopen.mutate(gym.id, { onSuccess: () => router.back() }) },
    ]);
  }

  return (
    <>
      <SectionTitle>Kapalı şubeler</SectionTitle>
      <Card>
        {closed.map((g) => (
          <Row key={g.id} style={{ gap: 12 }}>
            <Txt style={{ flex: 1 }}>
              {g.name}
              <Txt muted size={14}>{`\n${formatDayLong(new Date(g.closedAt))} günü kapatıldı`}</Txt>
            </Txt>
            <Button
              small
              variant="secondary"
              title="Geri aç"
              loading={reopen.isPending && reopen.variables === g.id}
              disabled={reopen.isPending}
              onPress={() => confirm(g)}
            />
          </Row>
        ))}
        <ErrorText error={reopen.error} />
      </Card>
    </>
  );
}
