import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  errorMessage,
  type Gym,
  type GymSharedStudent,
  type UserRef,
  useGymDetail,
  useGymSharedStudents,
  useRemoveGymMember,
} from '@/lib/api';

import { Alert } from './alert';
import { BranchChips } from './branch-chips';
import { Icon } from './icon';
import { PackageCard } from './relationship-parts';
import { Avatar, Card, ErrorText, Field, IconButton, Loading, Row, Screen, Txt, useColors } from './ui';

/** Bu sayıdan kalabalık listede arama kutusu çıkar. */
const SEARCH_FROM = 8;

/**
 * Yöneticinin Öğrenciler sekmesi: seçilen şubenin bütün üyeleri. Hocası da salonda olanlarda hoca, kalan hak ve ödeme
 * yazar, dokununca paketleri açılır (salt okunur). Hocanın özel öğrencisi yalnızca adıyla görünür.
 */
export function GymStudents({ gyms }: { gyms: Gym[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const gym = gyms.find((g) => g.id === selectedId) ?? gyms[0];
  const detail = useGymDetail(gym.id);
  const shared = useGymSharedStudents(gym.id);
  const remove = useRemoveGymMember(gym.id);
  const [search, setSearch] = useState('');
  const c = useColors();

  const members = detail.data?.students ?? [];
  const query = search.trim().toLocaleLowerCase('tr');
  const list = query ? members.filter((m) => m.displayName.toLocaleLowerCase('tr').includes(query)) : members;

  function confirmRemove(user: UserRef) {
    Alert.alert('Salondan çıkar', `${user.displayName} salondan çıkarılacak. Katılacağı grup derslerindeki yeri boşalır.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkar',
        style: 'destructive',
        onPress: () =>
          remove.mutate({ userId: user.id, role: 'student' }, { onError: (e) => Alert.alert('Çıkarılamadı', errorMessage(e)) }),
      },
    ]);
  }

  return (
    <Screen
      title="Öğrenciler"
      refreshing={detail.isRefetching || shared.isRefetching}
      onRefresh={() => {
        detail.refetch();
        shared.refetch();
      }}>
      <BranchChips
        gyms={gyms}
        value={gym.id}
        onChange={(id) => {
          setSelectedId(id);
          setSearch('');
        }}
      />
      <ErrorText error={detail.error ?? shared.error} />
      {detail.isLoading ? <Loading /> : null}
      {members.length > SEARCH_FROM ? (
        <Field value={search} onChangeText={setSearch} placeholder="Öğrenci ara" autoCorrect={false} />
      ) : null}
      {detail.data ? (
        <Card>
          <Txt muted size={14}>
            {query ? `${list.length} / ${members.length} öğrenci` : `${members.length} öğrenci`}
          </Txt>
          {members.length === 0 ? <Txt muted size={14}>Üyeler, Salon sekmesindeki üye koduyla katılır.</Txt> : null}
          <View>
            {list.map((m, i) => (
              <View key={m.id} style={{ borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.border }}>
                <StudentRow
                  student={m}
                  work={(shared.data ?? []).filter((s) => s.student.id === m.id)}
                  onRemove={() => confirmRemove(m)}
                />
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

function StudentRow({ student, work, onRemove }: { student: UserRef; work: GymSharedStudent[]; onRemove: () => void }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const packages = work.flatMap((w) => w.packages.map((p) => ({ w, p })));
  const unpaid = packages.some(({ p }) => p.status === 'active' && !p.expired && p.paid === false);
  return (
    <View style={{ paddingVertical: 10, gap: 8 }}>
      <Row style={{ gap: 12 }}>
        <Pressable
          style={{ flex: 1 }}
          accessibilityRole={packages.length > 0 ? 'button' : undefined}
          accessibilityState={packages.length > 0 ? { expanded: open } : undefined}
          disabled={packages.length === 0}
          onPress={() => setOpen(!open)}>
          <Row style={{ gap: 12 }}>
            <Avatar name={student.displayName} size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt bold>{student.displayName}</Txt>
              {work.map((w) => (
                <Txt key={w.relationshipId} muted size={14}>
                  {w.trainer.displayName} · {w.remaining === null ? 'Paket yok' : `${w.remaining} hak kaldı`}
                </Txt>
              ))}
              {unpaid ? (
                <Txt size={14} color={c.warning}>
                  Ödeme alınmadı
                </Txt>
              ) : null}
            </View>
            {packages.length > 0 ? <Icon name={open ? 'chevronUp' : 'chevronDown'} size={14} color={c.muted} /> : null}
          </Row>
        </Pressable>
        <IconButton icon="xmark" accessibilityLabel={`${student.displayName} salondan çıkar`} onPress={onRemove} />
      </Row>
      {open
        ? packages.map(({ w, p }) => (
            <View key={p.id} style={{ gap: 4 }}>
              {work.length > 1 ? (
                <Txt muted size={13}>
                  {w.trainer.displayName}
                </Txt>
              ) : null}
              <PackageCard relationshipId={w.relationshipId} p={p} canEdit={false} />
            </View>
          ))
        : null}
    </View>
  );
}
