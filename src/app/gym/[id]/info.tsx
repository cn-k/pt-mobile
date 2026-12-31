import { router, useLocalSearchParams } from 'expo-router';

import { Alert } from '@/components/alert';
import { callPhone } from '@/components/contact';
import { GymForm } from '@/components/gym-form';
import { Button, ErrorText, ListGroup, ListRow, Loading, Screen, Txt } from '@/components/ui';
import { useCloseGym, useGyms, useLeaveGym, useUpdateGym } from '@/lib/api';

/** Şubenin adı, telefonu ve adresi: yönetici düzenler, hoca ve üye görür. Kurum yöneticisi şubeyi buradan kapatır, üye buradan ayrılır. */
export default function GymInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const gyms = useGyms();
  const update = useUpdateGym(id);
  const leave = useLeaveGym();
  const close = useCloseGym();
  const gym = gyms.data?.find((g) => g.id === id);

  if (!gym) {
    return (
      <Screen title="Salon bilgileri" withTopInset={false} refreshing={gyms.isRefetching} onRefresh={() => gyms.refetch()}>
        {gyms.isLoading ? <Loading /> : gyms.error ? <ErrorText error={gyms.error} /> : <Txt muted>Bu salona bağlı değilsin.</Txt>}
      </Screen>
    );
  }
  const { name, phone, address, organizationName, roles } = gym;

  function confirmLeave() {
    Alert.alert(name, 'Üyelikten ayrılırsan katılacağın grup derslerindeki yerin boşalır.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Salondan ayrıl',
        style: 'destructive',
        onPress: () => leave.mutate({ id, role: 'student' }, { onSuccess: () => router.back() }),
      },
    ]);
  }

  function confirmClose() {
    Alert.alert(
      `${name} kapatılsın mı?`,
      'Şube listelerden ve takvimden kalkar, üyeleri ve hocaları artık göremez. Geçmiş dersler ve tahsilat raporlarda kalır. Sonra "Şube ekle" ekranından geri açabilirsin.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Şubeyi kapat', style: 'destructive', onPress: () => close.mutate(id, { onSuccess: () => router.back() }) },
      ],
    );
  }

  return (
    <Screen title="Salon bilgileri" withTopInset={false} refreshing={gyms.isRefetching} onRefresh={() => gyms.refetch()}>
      {roles.includes('manager') ? (
        <GymForm
          key={id}
          initial={gym}
          submitTitle="Kaydet"
          pending={update.isPending}
          error={update.error}
          onSubmit={(info) => update.mutate(info, { onSuccess: () => router.back() })}
        />
      ) : (
        <ListGroup>
          <ListRow first icon="building" title={name} subtitle={organizationName ?? undefined} />
          <ListRow
            icon="phone"
            accent="green"
            title="Telefon"
            subtitle={phone ?? 'Girilmemiş'}
            onPress={phone ? () => callPhone(phone) : undefined}
          />
          <ListRow icon="location" accent="orange" title="Adres" subtitle={address ?? 'Girilmemiş'} subtitleLines={5} />
        </ListGroup>
      )}
      <ErrorText error={leave.error ?? close.error} />
      {gym.admin ? <Button title="Şubeyi kapat" variant="danger" loading={close.isPending} onPress={confirmClose} /> : null}
      {roles.includes('student') ? (
        <Button title="Salondan ayrıl" variant="danger" loading={leave.isPending} onPress={confirmLeave} />
      ) : null}
    </Screen>
  );
}
