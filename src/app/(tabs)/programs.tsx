import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TabScreen } from '@/components/tab-screen';
import { Button, Card, ErrorText, IconButton, ListGroup, ListRow, ListSkeleton, Row, SectionTitle, Txt, useColors } from '@/components/ui';
import { type ProgramSummary, useIsTrainer, usePrograms, useRelationships } from '@/lib/api';
import { useRefreshOnFocus } from '@/lib/refresh';

const openProgram = (id: string) => router.push({ pathname: '/program/[id]', params: { id } });

export default function ProgramsScreen() {
  useRefreshOnFocus();
  const programs = usePrograms();
  const c = useColors();
  const list = programs.data ?? [];
  const isTrainer = useIsTrainer();
  // Hocada atanan program Özetim'dedir; burada şablonlarıyla karışmasın.
  const rels = useRelationships().data ?? [];
  const assigned = isTrainer ? [] : rels.filter((r) => r.myRole === 'student' && r.status === 'active' && r.assignedProgram);

  return (
    <TabScreen
      title="Programlar"
      right={<IconButton icon="plus" label="Yeni" accessibilityLabel="Yeni program" onPress={() => openProgram('new')} />}
      refreshing={programs.isRefetching}
      onRefresh={() => programs.refetch()}>
      {programs.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={programs.error} />

      {assigned.length > 0 ? (
        <>
          <SectionTitle>Hocanın programı</SectionTitle>
          <ListGroup>
            {assigned.map((r, i) => (
              <ListRow
                key={r.id}
                first={i === 0}
                icon="list"
                accent="teal"
                title={r.assignedProgram!.name}
                subtitle={[r.trainer.displayName, ...r.assignedProgram!.dayNames].join(' · ')}
                onPress={r.programShared ? () => router.push({ pathname: '/relationship/[id]/program', params: { id: r.id } }) : undefined}
              />
            ))}
          </ListGroup>
          <SectionTitle>Kendi programların</SectionTitle>
        </>
      ) : null}

      {programs.data && list.length === 0 ? (
        <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
          <View
            style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="dumbbell" size={26} color={c.primary} />
          </View>
          <Txt bold size={17}>
            {isTrainer ? 'Henüz programınız yok' : 'Henüz kendi programın yok'}
          </Txt>
          <Txt muted size={13} style={{ textAlign: 'center' }}>
            {isTrainer
              ? 'Program şablonlarınızı burada yazın. Bir derse programın bir gününü (ör. Pull Day) antrenman olarak ekleyebilirsiniz.'
              : 'Hocandan bağımsız yaptığın antrenmanları burada yaz, bir gününü Takvim’den kendine ekle. Tek bir koşu için program gerekmez.'}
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
