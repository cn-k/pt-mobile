import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { ClassRow } from '@/components/class-row';
import { Card, ErrorText, IconButton, Loading, Screen, SectionTitle, Txt } from '@/components/ui';
import { type GymClass, useClasses } from '@/lib/api';
import { addDays, formatDayLong, isSameDay, startOfDay } from '@/lib/dates';

/** Bugün dahil kaç günün dersleri listelenir; daha ilerisi Takvim'de. */
const DAYS = 14;

/** Şubenin bugünkü ve yaklaşan grup dersleri, güne göre. */
export default function GymClassesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = startOfDay(new Date());
  const query = useClasses(today, addDays(today, DAYS));
  const classes = (query.data ?? [])
    .filter((g) => g.gym.id === id && g.status !== 'cancelled')
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const days: { title: string; classes: GymClass[] }[] = [];
  for (let i = 0; i < DAYS; i++) {
    const day = addDays(today, i);
    const list = classes.filter((g) => isSameDay(new Date(g.startsAt), day));
    if (list.length > 0) days.push({ title: i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : formatDayLong(day), classes: list });
  }
  return (
    <Screen
      title="Grup dersleri"
      right={
        <IconButton
          icon="plus"
          label="Ders ekle"
          accessibilityLabel="Grup dersi ekle"
          onPress={() => router.push({ pathname: '/class/new', params: { gymId: id } })}
        />
      }
      withTopInset={false}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}>
      <ErrorText error={query.error} />
      {query.isLoading ? <Loading /> : null}
      {query.data && days.length === 0 ? <Txt muted>Önümüzdeki {DAYS} günde grup dersi yok.</Txt> : null}
      {days.map((d) => (
        <View key={d.title} style={{ gap: 8 }}>
          <SectionTitle>{d.title}</SectionTitle>
          <Card>
            <View>
              {d.classes.map((g, i) => (
                <ClassRow key={g.id} gymClass={g} first={i === 0} showSelf hideGym />
              ))}
            </View>
          </Card>
        </View>
      ))}
    </Screen>
  );
}
