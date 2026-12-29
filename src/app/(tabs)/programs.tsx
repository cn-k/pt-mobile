import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TabScreen } from '@/components/tab-screen';
import { Button, Card, ErrorText, IconButton, ListSkeleton, Row, Txt, useColors } from '@/components/ui';
import { type ProgramSummary, usePrograms } from '@/lib/api';
import { useRefreshOnFocus } from '@/lib/refresh';

const openProgram = (id: string) => router.push({ pathname: '/program/[id]', params: { id } });

export default function ProgramsScreen() {
  useRefreshOnFocus();
  const programs = usePrograms();
  const c = useColors();
  const list = programs.data ?? [];

  return (
    <TabScreen
      title="Programlar"
      right={<IconButton icon="plus" label="Yeni" accessibilityLabel="Yeni program" onPress={() => openProgram('new')} />}
      refreshing={programs.isRefetching}
      onRefresh={() => programs.refetch()}>
      {programs.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={programs.error} />

      {programs.data && list.length === 0 ? (
        <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
          <View
            style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="dumbbell" size={26} color={c.primary} />
          </View>
          <Txt bold size={17}>
            Henüz programınız yok
          </Txt>
          <Txt muted size={13} style={{ textAlign: 'center' }}>
            Program şablonlarınızı burada yazın. Bir derse programın bir gününü (ör. Pull Day) antrenman olarak ekleyebilirsiniz.
          </Txt>
          <Button small variant="secondary" icon="plus" title="Program oluştur" onPress={() => openProgram('new')} />
        </Card>
      ) : null}

      {list.map((p) => (
        <ProgramCard key={p.id} p={p} />
      ))}
    </TabScreen>
  );
}

/** Program kartı: ad, gün ve egzersiz sayısı, günlerin adları. */
function ProgramCard({ p }: { p: ProgramSummary }) {
  const c = useColors();
  const exerciseCount = p.days.reduce((sum, d) => sum + d.exerciseCount, 0);
  return (
    <Pressable onPress={() => openProgram(p.id)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card>
        <Row style={{ gap: 12 }}>
          <View
            style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: c.accent.teal, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="dumbbell" size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt bold size={17} numberOfLines={1}>
              {p.name}
            </Txt>
            <Txt muted size={13}>
              {p.days.length} gün · {exerciseCount} egzersiz
            </Txt>
          </View>
          <Icon name="chevron" size={14} color={c.muted} />
        </Row>
        {p.days.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {p.days.map((d) => (
              <View key={d.id} style={{ backgroundColor: c.chip, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Txt size={13}>
                  {d.name}
                  <Txt size={13} muted>{` · ${d.exerciseCount}`}</Txt>
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}
