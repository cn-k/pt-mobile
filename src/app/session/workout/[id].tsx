import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';

import { Button, Card, ErrorText, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { errorMessage, type LoggedSet, useDeleteSet, useLogSet, useWorkout, type WorkoutExercise } from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { kg, parseNumber, setText, targetText } from '@/lib/workout-format';

/** Dersin antrenmanı: her set tek tek girilir (kg × tekrar veya süre). */
export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkout(id);

  if (workout.isLoading) return <Loading />;
  const w = workout.data?.workout;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen withTopInset={false} refreshing={workout.isRefetching} onRefresh={() => workout.refetch()}>
        <ErrorText error={workout.error} />
        {!w && !workout.error ? <Txt muted>Bu derse henüz antrenman eklenmemiş.</Txt> : null}
        {w ? (
          <>
            <Txt bold size={24}>
              {w.name}
            </Txt>
            {!w.canLog ? (
              <Txt muted>Setler ders onaylandıktan sonra girilebilir.</Txt>
            ) : (
              <Txt muted size={13}>
                Her seti girip ✓ ile kaydedin. Boş bırakılan alanlar hedef değerle doldurulur.
              </Txt>
            )}
            {w.exercises.map((e) => (
              <ExerciseCard key={e.id} sessionId={id} exercise={e} canLog={w.canLog} />
            ))}
          </>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function ExerciseCard({ sessionId, exercise, canLog }: { sessionId: string; exercise: WorkoutExercise; canLog: boolean }) {
  const [extra, setExtra] = useState(0);
  const maxLogged = Math.max(0, ...exercise.loggedSets.map((s) => s.setIndex));
  const rowCount = Math.min(30, Math.max(exercise.sets, maxLogged) + extra);
  const byIndex = new Map(exercise.loggedSets.map((s) => [s.setIndex, s]));
  const m = exercise.exercise.measureType;

  return (
    <Card>
      <Txt bold size={17}>
        {exercise.exercise.name}
      </Txt>
      <Txt muted size={13}>
        Hedef: {targetText(exercise)}
      </Txt>
      {exercise.notes ? <Txt size={13}>{exercise.notes}</Txt> : null}
      {exercise.previous ? (
        <Txt muted size={13}>
          Geçen sefer ({formatDayLong(exercise.previous.sessionStartsAt)}):{' '}
          {exercise.previous.sets.map((s) => setText(s, m)).join(' · ')}
        </Txt>
      ) : null}

      <Row>
        <Txt muted size={12} style={{ width: 36 }}>
          Set
        </Txt>
        {m === 'weight_reps' ? (
          <Txt muted size={12} style={{ flex: 1 }}>
            Kg
          </Txt>
        ) : null}
        <Txt muted size={12} style={{ flex: 1 }}>
          {m === 'time' ? 'Süre (sn)' : 'Tekrar'}
        </Txt>
        <View style={{ width: 92 }} />
      </Row>

      {Array.from({ length: rowCount }, (_, i) => i + 1).map((index) => {
        const logged = byIndex.get(index);
        return (
          <SetRow
            key={`${index}-${logged?.loggedAt ?? 'new'}`}
            sessionId={sessionId}
            exercise={exercise}
            index={index}
            logged={logged}
            canLog={canLog}
          />
        );
      })}
      {canLog && rowCount < 30 ? <Button small variant="secondary" title="+ Set ekle" onPress={() => setExtra(extra + 1)} /> : null}
    </Card>
  );
}

function SetRow({
  sessionId,
  exercise,
  index,
  logged,
  canLog,
}: {
  sessionId: string;
  exercise: WorkoutExercise;
  index: number;
  logged?: LoggedSet;
  canLog: boolean;
}) {
  const c = useColors();
  const m = exercise.exercise.measureType;
  const log = useLogSet(sessionId);
  const remove = useDeleteSet(sessionId);
  const [weight, setWeight] = useState(kg(logged?.weightKg));
  const [reps, setReps] = useState(logged?.reps ? String(logged.reps) : '');
  const [seconds, setSeconds] = useState(logged?.seconds ? String(logged.seconds) : '');
  const [error, setError] = useState<string | null>(null);

  const dirty =
    !logged ||
    weight !== kg(logged.weightKg) ||
    reps !== (logged.reps ? String(logged.reps) : '') ||
    seconds !== (logged.seconds ? String(logged.seconds) : '');

  function save() {
    // Boş alanlar hedef değerle doldurulur; böylece hedefi yapan öğrenci sadece ✓'e basar.
    const w = parseNumber(weight) ?? exercise.targetWeightKg ?? undefined;
    const r = parseNumber(reps) ?? exercise.targetReps ?? undefined;
    const s = parseNumber(seconds) ?? exercise.targetSeconds ?? undefined;
    if ([w, r, s].some((v) => v !== undefined && Number.isNaN(v))) return setError('Sayıları kontrol edin');
    setError(null);
    log.mutate(
      {
        exerciseId: exercise.id,
        setIndex: index,
        weightKg: m === 'weight_reps' ? w : undefined,
        reps: m === 'time' ? undefined : r,
        seconds: m === 'time' ? s : undefined,
      },
      { onError: (e) => setError(errorMessage(e)) },
    );
  }

  const inputStyle = {
    flex: 1,
    borderWidth: 1,
    borderColor: logged && !dirty ? c.success : c.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 16,
    color: c.text,
    backgroundColor: c.card,
  } as const;

  return (
    <View style={{ gap: 4 }}>
      <Row>
        <Txt bold style={{ width: 36 }}>
          {index}
        </Txt>
        {m === 'weight_reps' ? (
          <TextInput
            style={inputStyle}
            value={weight}
            onChangeText={setWeight}
            editable={canLog}
            keyboardType="decimal-pad"
            placeholder={kg(exercise.targetWeightKg) || 'kg'}
            placeholderTextColor={c.muted}
          />
        ) : null}
        {m === 'time' ? (
          <TextInput
            style={inputStyle}
            value={seconds}
            onChangeText={setSeconds}
            editable={canLog}
            keyboardType="number-pad"
            placeholder={exercise.targetSeconds ? String(exercise.targetSeconds) : 'sn'}
            placeholderTextColor={c.muted}
          />
        ) : (
          <TextInput
            style={inputStyle}
            value={reps}
            onChangeText={setReps}
            editable={canLog}
            keyboardType="number-pad"
            placeholder={exercise.targetReps ? String(exercise.targetReps) : 'tekrar'}
            placeholderTextColor={c.muted}
          />
        )}
        <View style={{ width: 92, flexDirection: 'row', gap: 4 }}>
          {canLog ? (
            <>
              <Button small variant={logged && !dirty ? 'secondary' : 'primary'} title="✓" loading={log.isPending} disabled={!dirty} onPress={save} />
              {logged ? (
                <Button
                  small
                  variant="secondary"
                  title="Sil"
                  loading={remove.isPending}
                  onPress={() =>
                    remove.mutate({ exerciseId: exercise.id, setIndex: index }, { onError: (e) => setError(errorMessage(e)) })
                  }
                />
              ) : null}
            </>
          ) : null}
        </View>
      </Row>
      {error ? <Txt color={c.danger} size={13}>{error}</Txt> : null}
    </View>
  );
}
