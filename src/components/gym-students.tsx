import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { type Gym, type GymStudent, useGymDetail, useGymStudents } from '@/lib/api';
import { daysBetween } from '@/lib/dates';

import { BranchChips } from './branch-chips';
import { InviteToggle, MemberInvite } from './gym-invites';
import { Icon } from './icon';
import { TabScreen } from './tab-screen';
import { Avatar, Card, Chip, ErrorText, Field, Loading, Row, Txt, useColors } from './ui';

/** Bu sayıdan kalabalık listede arama kutusu çıkar. */
const SEARCH_FROM = 8;
/** Kalan hak bu sayıya inince "Hakkı bitiyor". */
export const LOW_CREDITS = 2;
const AWAY_DAYS = 14;

export const lowCredits = (s: GymStudent) => s.work.some((w) => w.linked !== false && w.remaining !== null && w.remaining <= LOW_CREDITS);
export const unpaid = (s: GymStudent) =>
  s.work.some((w) => w.packages.some((p) => p.status === 'active' && !p.expired && p.paid === false));
/** Hiç gelmemiş üyede süre katıldığı günden sayılır. */
const daysAway = (s: GymStudent) => daysBetween(new Date(s.lastVisitAt ?? s.joinedAt), new Date());

const FILTERS = [
  { key: 'credits', label: 'Hakkı bitiyor', test: lowCredits },
  { key: 'unpaid', label: 'Ödemesi bekliyor', test: unpaid },
  { key: 'away', label: `${AWAY_DAYS} gündür gelmedi`, test: (s: GymStudent) => !s.former && daysAway(s) >= AWAY_DAYS },
] as const;

/**
 * Yöneticinin Öğrenciler sekmesi: seçilen şubenin bütün üyeleri, ilgilenmesi gerekenler için süzgeçlerle. Hocası da
 * salonda olanlarda hoca ve kalan hak yazar; hocanın özel öğrencisinde yalnızca üyelik ve grup dersleri bilinir.
 */
export function GymStudents({ gyms }: { gyms: Gym[] }) {
  const c = useColors();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const gym = gyms.find((g) => g.id === selectedId) ?? gyms[0];
  const students = useGymStudents(gym.id);
  const detail = useGymDetail(gym.id);
  const [inviting, setInviting] = useState(false);
  const [search, setSearch] = useState('');
  const [filterKey, setFilterKey] = useState<(typeof FILTERS)[number]['key'] | null>(null);

  const members = students.data ?? [];
  const filter = FILTERS.find((f) => f.key === filterKey);
  const query = search.trim().toLocaleLowerCase('tr');
  const list = members.filter(
    (m) => (!filter || filter.test(m)) && m.student.displayName.toLocaleLowerCase('tr').includes(query),
  );

  return (
    <TabScreen
      title="Öğrenciler"
      right={<InviteToggle label="Üye davet et" open={inviting} onChange={setInviting} />}
      refreshing={students.isRefetching}
      onRefresh={() => {
        students.refetch();
        detail.refetch();
      }}>
      <BranchChips
        gyms={gyms}
        value={gym.id}
        onChange={(id) => {
          setSelectedId(id);
          setSearch('');
          setFilterKey(null);
        }}
      />
      {inviting ? detail.data ? <MemberInvite detail={detail.data} /> : detail.error ? <ErrorText error={detail.error} /> : <Loading /> : null}
      <ErrorText error={students.error} />
      {students.isLoading ? <Loading /> : null}
      {members.length > SEARCH_FROM ? (
        <Field value={search} onChangeText={setSearch} placeholder="Öğrenci ara" autoCorrect={false} />
      ) : null}
      {members.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
          {FILTERS.map((f) => (
            <Chip
              key={f.key}
              label={`${f.label} · ${members.filter(f.test).length}`}
              selected={f.key === filterKey}
              onPress={() => setFilterKey(f.key === filterKey ? null : f.key)}
            />
          ))}
        </ScrollView>
      ) : null}
      {students.data ? (
        <Card>
          <Txt muted size={14}>
            {filter || query ? `${list.length} / ${members.length} öğrenci` : `${members.length} öğrenci`}
          </Txt>
          {members.length === 0 ? (
            <Txt muted size={14}>
              Üyeler, &quot;Üye davet et&quot; ile paylaşacağın kodla katılır.
            </Txt>
          ) : null}
          <View>
            {list.map((m, i) => (
              <View key={m.student.id} style={{ borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.border }}>
                <StudentRow item={m} gymId={gym.id} />
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </TabScreen>
  );
}

export function StudentRow({ item, gymId }: { item: GymStudent; gymId: string }) {
  const c = useColors();
  const away = daysAway(item);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/gym-student/[id]', params: { id: item.student.id, gymId } })}
      style={({ pressed }) => ({ paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
      <Row style={{ gap: 12 }}>
        <Avatar name={item.student.displayName} size={36} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold>{item.student.displayName}</Txt>
          {item.former ? (
            <Txt size={14} color={c.warning}>
              Salondan ayrıldı, paketi sürüyor
            </Txt>
          ) : null}
          {item.work.filter((w) => w.linked !== false || (w.remaining ?? 0) > 0).map((w) => (
            <Txt key={w.relationshipId} muted size={14}>
              {w.trainer.displayName} · {w.remaining === null ? 'Paket yok' : `${w.remaining} hak kaldı`}
            </Txt>
          ))}
          {unpaid(item) ? (
            <Txt size={14} color={c.warning}>
              Ödeme alınmadı
            </Txt>
          ) : null}
          {!item.former && away >= AWAY_DAYS ? (
            <Txt size={14} color={c.warning}>
              {item.lastVisitAt ? `${away} gündür gelmedi` : 'Üye olduğundan beri gelmedi'}
            </Txt>
          ) : null}
        </View>
        <Icon name="chevron" size={14} color={c.muted} />
      </Row>
    </Pressable>
  );
}
