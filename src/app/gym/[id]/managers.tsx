import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Alert } from '@/components/alert';
import { ContactActions, ContactLines } from '@/components/contact';
import { InviteToggle, ManagerInvite } from '@/components/gym-invites';
import { Icon } from '@/components/icon';
import { type ManagerAccess, ManagerAccessPicker } from '@/components/manager-access';
import { Avatar, Button, Card, ErrorText, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { type GymManager, type GymManagers, useGymManagers, useMe, useRemoveManager, useSetManager } from '@/lib/api';

/** Kurumun yöneticileri; davet, yetki değiştirme ve çıkarma. Sadece kurum yöneticisine açılır. */
export default function GymManagersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGymManagers(id);
  const myId = useMe().data?.id;
  const [inviting, setInviting] = useState(false);
  const data = query.data;
  return (
    <Screen
      title="Yöneticiler"
      right={data ? <InviteToggle label="Yönetici davet et" open={inviting} onChange={setInviting} /> : null}
      withTopInset={false}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}>
      {data && inviting ? <ManagerInvite gymId={id} branches={data.branches} /> : null}
      <ErrorText error={query.error} />
      {query.isLoading ? <Loading /> : null}
      {data?.managers.map((m) => (
        <ManagerCard key={m.user.id} gymId={id} manager={m} data={data} isMe={m.user.id === myId} />
      ))}
      {data ? (
        <Txt muted size={14}>
          Kurum yöneticisi bütün şubeleri yönetir, şube açar ve yönetici ekler. Şube yöneticisi yalnızca seçilen şubeleri yönetir.
        </Txt>
      ) : null}
    </Screen>
  );
}

/** Kapalıyken ad ve yetki; dokununca iletişim, yetki seçimi ve çıkarma. Tek kurum yöneticisinin yetkisi değiştirilemez. */
function ManagerCard({ gymId, manager, data, isMe }: { gymId: string; manager: GymManager; data: GymManagers; isMe: boolean }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ManagerAccess | null>(null);
  const save = useSetManager(gymId);
  const remove = useRemoveManager(gymId);
  const { user, admin, gyms } = manager;
  const current: ManagerAccess = { admin, gymIds: gyms.map((g) => g.id) };
  const access = draft ?? current;
  const lastAdmin = admin && data.managers.filter((m) => m.admin).length === 1;
  const changed =
    access.admin !== current.admin ||
    (!access.admin && [...access.gymIds].sort().join() !== [...current.gymIds].sort().join());
  const name = user.displayName;

  function confirmSave() {
    const apply = () => save.mutate({ userId: user.id, ...access }, { onSuccess: () => setDraft(null) });
    if (access.admin) {
      return Alert.alert('Kurum yöneticisi yap', `${name} bütün şubeleri yönetir, şube açıp kapatır ve yönetici ekleyip çıkarır.`, [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Onayla', onPress: apply },
      ]);
    }
    if (isMe) {
      return Alert.alert('Kendi yetkini azaltıyorsun', 'Artık şube açamaz ve yönetici ekleyemezsin. Geri almak için başka bir kurum yöneticisi gerekir.', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Onayla', style: 'destructive', onPress: apply },
      ]);
    }
    apply();
  }

  function confirmRemove() {
    Alert.alert('Yöneticilikten çıkar', `${isMe ? 'Artık bu kurumu yönetemezsin' : `${name} artık bu kurumu yönetemez`}. Hoca olarak ders veriyorsa hocalığı sürer.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkar', style: 'destructive', onPress: () => remove.mutate(user.id) },
    ]);
  }

  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>
        <Row style={{ gap: 12 }}>
          <Avatar name={name} size={40} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt bold>{isMe ? `${name} (sen)` : name}</Txt>
            <Txt muted size={14}>
              {admin ? 'Kurum yöneticisi · bütün şubeler' : `Şube yöneticisi · ${gyms.map((g) => g.name).join(', ') || 'şubesi kapalı'}`}
            </Txt>
          </View>
          <Icon name={open ? 'chevronUp' : 'chevronDown'} size={14} color={c.muted} />
        </Row>
      </Pressable>
      {open ? (
        <>
          <ContactLines phone={manager.phone} email={manager.email} />
          {isMe ? null : (
            <Row>
              <ContactActions phone={manager.phone} email={manager.email} />
            </Row>
          )}
          {lastAdmin ? (
            <Txt muted size={14}>
              Kurumun tek kurum yöneticisi. Yetkisini değiştirmek için önce başka birini kurum yöneticisi yap.
            </Txt>
          ) : (
            <>
              <ManagerAccessPicker branches={data.branches} value={access} onChange={setDraft} disabled={save.isPending} />
              {changed ? (
                <Button
                  title="Kaydet"
                  loading={save.isPending}
                  disabled={!access.admin && access.gymIds.length === 0}
                  onPress={confirmSave}
                />
              ) : null}
              <ErrorText error={save.error ?? remove.error} />
              <Button small variant="danger" title="Yöneticilikten çıkar" loading={remove.isPending} onPress={confirmRemove} />
            </>
          )}
        </>
      ) : null}
    </Card>
  );
}
