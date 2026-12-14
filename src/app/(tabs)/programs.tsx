import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Button, Card, ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { usePrograms } from '@/lib/api';

export default function ProgramsScreen() {
  const programs = usePrograms();

  return (
    <Screen
      title="Programlar"
      right={
        <Button small title="+ Yeni" onPress={() => router.push({ pathname: '/program/[id]', params: { id: 'new' } })} />
      }
      refreshing={programs.isRefetching}
      onRefresh={() => programs.refetch()}>
      <Txt muted>
        Program şablonlarınızı burada yazın. Bir dersin detayından programın bir gününü (ör. Pull Day) derse ekleyebilirsiniz.
      </Txt>
      {programs.isLoading ? <Loading /> : null}
      <ErrorText error={programs.error} />
      {programs.data?.length === 0 ? <Txt muted>Henüz programınız yok.</Txt> : null}
      {programs.data?.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => router.push({ pathname: '/program/[id]', params: { id: p.id } })}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
          <Card>
            <Txt bold size={17}>
              {p.name}
            </Txt>
            {p.days.map((d) => (
              <Txt key={d.id} muted size={14}>
                {d.name} · {d.exerciseCount} egzersiz
              </Txt>
            ))}
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
