import { useLocalSearchParams } from 'expo-router';

import { Card, ErrorText, ListSkeleton, Row, Screen, Txt, useColors } from '@/components/ui';
import { useStudentPersonalWorkouts } from '@/lib/api';
import { formatDayLong, formatTime } from '@/lib/dates';
import { setText, targetText } from '@/lib/workout-format';

/** Hocaya: öğrencinin kendi eklediği antrenmanlar, salt okunur; yalnızca öğrenci gösteriyorsa. */
export default function StudentPersonalWorkoutsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useStudentPersonalWorkouts(id);
  const c = useColors();
  const data = query.data;
  return (
    <Screen withTopInset={false} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      {query.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={query.error} />
      {data ? (
        <Txt muted size={13}>
          {!data.shared
            ? 'Öğrencin kendi antrenmanlarını paylaşmıyor.'
            : data.workouts.length === 0
              ? 'Son 30 günde kendi başına antrenmanı yok.'
              : 'Öğrencinin senden bağımsız eklediği antrenmanlar: son 30 gün ve gelecek 14 gün. Derslere ve pakete sayılmaz.'}
        </Txt>
      ) : null}
      {data?.workouts.map((w) => (
        <Card key={w.id}>
          <Row>
            <Txt bold style={{ flex: 1 }}>
              {w.name}
            </Txt>
            <Txt size={13} color={w.doneAt ? c.success : c.muted}>
              {w.doneAt ? 'Yapıldı' : new Date(w.startsAt) > new Date() ? 'Planlandı' : 'İşaretlenmedi'}
            </Txt>
          </Row>
          <Txt muted size={13}>
            {formatDayLong(w.startsAt)}, {formatTime(w.startsAt)}-{formatTime(w.endsAt)}
          </Txt>
          {w.exercises.map((e) => (
            <Txt key={e.id} size={14}>
              {e.exercise.name}:{' '}
              {e.loggedSets.length > 0 ? e.loggedSets.map((s) => setText(s, e.exercise.measureType)).join(' · ') : `hedef ${targetText(e)}`}
            </Txt>
          ))}
        </Card>
      ))}
    </Screen>
  );
}
