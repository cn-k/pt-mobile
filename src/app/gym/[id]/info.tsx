import { router, useLocalSearchParams } from 'expo-router';

import { Alert } from '@/components/alert';
import { callPhone } from '@/components/contact';
import { GymForm } from '@/components/gym-form';
import { Button, ErrorText, ListGroup, ListRow, Loading, Screen, Txt } from '@/components/ui';
import { useGyms, useLeaveGym, useUpdateGym } from '@/lib/api';

/** Şubenin adı, telefonu ve adresi: yönetici düzenler ve yeni şube açar, hoca ve üye görür; üye buradan ayrılır. */
export default function GymInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const gyms = useGyms();
  const update = useUpdateGym(id);
  const leave = useLeaveGym();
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

  return (
    <Screen title="Salon bilgileri" withTopInset={false} refreshing={gyms.isRefetching} onRefresh={() => gyms.refetch()}>
      {roles.includes('manager') ? (
        <>
          <GymForm
            key={id}
            initial={gym}
            submitTitle="Kaydet"
            pending={update.isPending}
            error={update.error}
            onSubmit={(info) => update.mutate(info, { onSuccess: () => router.back() })}
          />
          <Button
            title="Yeni şube aç"
            icon="plus"
            variant="secondary"
            onPress={() => router.push({ pathname: '/gym/new', params: { from: id } })}
          />
        </>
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
      <ErrorText error={leave.error} />
      {roles.includes('student') ? (
        <Button title="Salondan ayrıl" variant="danger" loading={leave.isPending} onPress={confirmLeave} />
      ) : null}
    </Screen>
  );
}
