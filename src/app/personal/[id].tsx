import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Alert } from '@/components/alert';
import { Icon } from '@/components/icon';
import { SaveBar } from '@/components/save-bar';
import { SetList, useSetEntry } from '@/components/set-entry';
import { SlotPicker, slotStart } from '@/components/slot-picker';
import { Button, Card, ErrorText, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { DurationCard, OverlapNote } from '@/components/workout-time';
import {
  errorMessage,
  type PersonalWorkout,
  useDeletePersonalSet,
  useDeletePersonalWorkout,
  useLogPersonalSet,
  useMe,
  useMovePersonalWorkout,
  usePersonalWorkout,
  usePersonalWorkoutDone,
} from '@/lib/api';
import { formatDayLong, formatTime, startOfDay } from '@/lib/dates';
import { targetText } from '@/lib/workout-format';

/** Kişinin kendi antrenmanı: "Yaptım" ya da set set giriş, saat değiştirme, silme. */
export default function PersonalWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = usePersonalWorkout(id);
  const me = useMe();
  const log = useLogPersonalSet(id);
  const removeSet = useDeletePersonalSet(id);
  const done = usePersonalWorkoutDone(id);
  const remove = useDeletePersonalWorkout(id);
  const c = useColors();
  const [moving, setMoving] = useState(false);
  const w = workout.data;
  const { drafts, setDraft, pending, saving, saveError, saveAll } = useSetEntry({
    storageKey: me.data ? `set-draft:${me.data.id}:${id}` : null,
    exercises: w?.exercises ?? [],
    canLog: w?.canLog ?? false,
    save: log.mutateAsync,
  });
  const onError = (e: unknown) => Alert.alert('Hata', errorMessage(e));

  if (workout.isLoading) return <Loading />;
  if (!w) {
    return (
      <Screen withTopInset={false}>
        <ErrorText error={workout.error ?? new Error('Antrenman bulunamadı')} />
      </Screen>
    );
  }

  const hasSets = w.exercises.some((e) => e.loggedSets.length > 0);
  async function markDone() {
    // Yazılıp kaydedilmemiş setler varsa önce onlar gider; yoksa sunucu hedefleri yazardı.
    if (pending.length > 0 && !(await saveAll())) return;
    done.mutate(true, { onError });
  }

  function confirmDelete() {
    Alert.alert('Antrenmanı sil', `${w!.name} takviminden${hasSets ? ' girdiğin setlerle birlikte' : ''} silinecek.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => remove.mutate(undefined, { onSuccess: () => router.back(), onError }) },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: 'Antrenmanım' }} />
      <Screen withTopInset={false} refreshing={workout.isRefetching} onRefresh={() => workout.refetch()}>
        <Card>
          <Txt bold size={22}>
            {w.name}
          </Txt>
          <Txt muted>
            {formatDayLong(w.startsAt)}, {formatTime(w.startsAt)}-{formatTime(w.endsAt)}
          </Txt>
          {w.doneAt ? (
            <Row>
              <Icon name="check" size={18} color={c.success} />
              <Txt bold color={c.success} style={{ flex: 1 }}>
                Yapıldı
              </Txt>
              <Button small variant="secondary" title="Geri al" loading={done.isPending} onPress={() => done.mutate(false, { onError })} />
            </Row>
          ) : w.canLog ? (
            <>
              <Button variant="success" icon="check" title="Yaptım" loading={done.isPending} disabled={saving} onPress={markDone} />
              {!hasSets && pending.length === 0 ? (
                <Txt muted size={13}>
                  Set yazmazsan hedefi aynen yaptığın kaydedilir. Farklı yaptıysan önce aşağıya yaz.
                </Txt>
              ) : null}
            </>
          ) : (
            <Txt muted size={13}>
              Günü gelince “Yaptım” diyebilir, set girebilirsin.
            </Txt>
          )}
        </Card>

        {w.exercises.map((e) => (
          <Card key={e.id}>
            <Txt bold size={17}>
              {e.exercise.name}
            </Txt>
            <Txt muted size={13}>
              Hedef: {targetText(e)}
            </Txt>
            {e.notes ? <Txt size={13}>{e.notes}</Txt> : null}
            {w.canLog ? (
              <SetList
                exercise={e}
                canLog
                drafts={drafts}
                onDraft={setDraft}
                onDelete={(setIndex) => removeSet.mutateAsync({ exerciseId: e.id, setIndex })}
              />
            ) : null}
          </Card>
        ))}

        {moving ? (
          <MoveForm workout={w} onDone={() => setMoving(false)} />
        ) : (
          <Button variant="secondary" icon="clock" title="Gün, saat ya da süreyi değiştir" onPress={() => setMoving(true)} />
        )}
        <Button variant="secondary" icon="trash" title="Antrenmanı sil" loading={remove.isPending} onPress={confirmDelete} />
      </Screen>
      {w.canLog ? <SaveBar count={pending.length} saving={saving} error={saveError} onSave={saveAll} /> : null}
    </View>
  );
}

function MoveForm({ workout, onDone }: { workout: PersonalWorkout; onDone: () => void }) {
  const move = useMovePersonalWorkout(workout.id);
  const start = new Date(workout.startsAt);
  const today = startOfDay(new Date());
  const first = startOfDay(start);
  const [day, setDay] = useState(first);
  const [slot, setSlot] = useState(start.getHours() * 60 + start.getMinutes());
  const [minutes, setMinutes] = useState(workout.durationMinutes);
  return (
    <>
      <DurationCard value={minutes} onChange={setMinutes} />
      <SlotPicker
        day={day}
        slot={slot}
        duration={30}
        past
        firstDay={first < today ? first : today}
        onDayChange={setDay}
        onSlotChange={setSlot}
      />
      <OverlapNote start={slotStart(day, slot)} minutes={minutes} />
      <ErrorText error={move.error} />
      <Row>
        <View style={{ flex: 1 }}>
          <Button variant="secondary" title="Vazgeç" onPress={onDone} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Kaydet"
            loading={move.isPending}
            onPress={() => move.mutate({ startsAt: slotStart(day, slot).toISOString(), durationMinutes: minutes }, { onSuccess: onDone })}
          />
        </View>
      </Row>
    </>
  );
}
