import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Card, ErrorText, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { useAssignedProgram } from '@/lib/api';
import { targetText } from '@/lib/workout-format';

/** Güncel ya da eski bir atanmış programın salt okunur görünümü (öğrenci, hoca paylaştıysa). */
export default function AssignedProgramScreen() {
  const { id, assignment } = useLocalSearchParams<{ id: string; assignment?: string }>();
  const program = useAssignedProgram(id, assignment);
  const c = useColors();
  const p = program.data;

  return (
    <Screen withTopInset={false} refreshing={program.isRefetching} onRefresh={() => program.refetch()}>
      <Stack.Screen options={{ title: p?.name ?? 'Program' }} />
      {program.isLoading ? <Loading /> : null}
      <ErrorText error={program.error} />
      {p ? (
        <>
          <View style={{ gap: 4, paddingHorizontal: 4 }}>
            <Txt bold size={22}>
              {p.name}
            </Txt>
            <Txt muted size={13}>
              {p.days.length} gün · {p.days.reduce((n, d) => n + d.exercises.length, 0)} egzersiz
            </Txt>
            {p.notes ? <Txt size={14}>{p.notes}</Txt> : null}
          </View>
          {p.days.map((d, i) => (
            <Card key={d.id}>
              <Row style={{ gap: 12 }}>
                <View
                  style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt bold size={14} color={c.primary}>
                    {i + 1}
                  </Txt>
                </View>
                <Txt bold size={18} style={{ flex: 1 }}>
                  {d.name}
                </Txt>
              </Row>
              {d.exercises.length === 0 ? (
                <Txt muted size={13}>
                  Bu günde egzersiz yok.
                </Txt>
              ) : null}
              {d.exercises.map((e, j) => (
                <View key={e.id} style={{ gap: 2, paddingTop: 10, borderTopWidth: j === 0 ? 0 : 1, borderTopColor: c.border }}>
                  <Txt bold>{e.exercise.name}</Txt>
                  <Txt muted size={13}>
                    {targetText(e)}
                  </Txt>
                  {e.notes ? <Txt size={13}>{e.notes}</Txt> : null}
                </View>
              ))}
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
