import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { ExercisePicker } from '@/components/exercise-picker';
import { Icon, type IconName } from '@/components/icon';
import { Button, Card, ErrorText, Field, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import {
  errorMessage,
  type LoggedSet,
  useAddWorkoutExercise,
  useDeleteSet,
  useLogSet,
  useMoveWorkoutExercise,
  useRemoveWorkoutExercise,
  useUpdateWorkoutExercise,
  useWorkout,
  type WorkoutExercise,
} from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { kg, parseNumber, setText, takesWeight, targetText } from '@/lib/workout-format';

/**
 * Dersin antrenmanı: her set tek tek girilir (kg × tekrar veya süre).
 * Hoca derse özel egzersiz ekleyip çıkarabilir, hedefleri ve sırayı değiştirebilir; programın kendisi değişmez.
 */
export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkout(id);
  const add = useAddWorkoutExercise(id);
  const [picking, setPicking] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  if (workout.isLoading) return <Loading />;
  const w = workout.data?.workout;
  const editable = !!w?.canEditExercises;

  return (
    <>
      <Screen withTopInset={false} refreshing={workout.isRefetching} onRefresh={() => workout.refetch()}>
        <ErrorText error={workout.error ?? add.error} />
        {!w && !workout.error ? <Txt muted>Bu derse henüz antrenman eklenmemiş.</Txt> : null}
        {w ? (
          <>
            <Txt bold size={24}>
              {w.name}
            </Txt>
            {!w.canLog ? (
              <Txt muted>Setler ders onaylandıktan sonra girilebilir.</Txt>
            ) : w.exercises.length > 0 ? (
              <Txt muted size={13}>
                Her seti girip ✓ ile kaydedin. Boş bırakılan alanlar hedef değerle doldurulur.
              </Txt>
            ) : null}
            {w.exercises.length === 0 ? (
              <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 20 }}>
                <Txt bold>Henüz egzersiz yok</Txt>
                <Txt muted size={13} style={{ textAlign: 'center' }}>
                  {editable ? 'Egzersizleri derste tek tek ekleyin.' : 'Hocanız egzersiz ekleyince burada görünür.'}
                </Txt>
              </Card>
            ) : null}
            {w.exercises.map((e, i) => (
              <ExerciseCard
                key={e.id}
                sessionId={id}
                exercise={e}
                canLog={w.canLog}
                editable={editable}
                first={i === 0}
                last={i === w.exercises.length - 1}
                editing={editingId === e.id}
                onEdit={(on) => setEditingId(on ? e.id : null)}
              />
            ))}
            {editable ? (
              <>
                <Button variant="secondary" icon="plus" title="Egzersiz ekle" loading={add.isPending} onPress={() => setPicking(true)} />
                <Txt muted size={12} style={{ textAlign: 'center' }}>
                  Değişiklikler sadece bu dersi etkiler, programınız değişmez.
                </Txt>
              </>
            ) : null}
          </>
        ) : null}
      </Screen>
      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(exercise) =>
          add.mutate(
            { exerciseId: exercise.id, sets: 3 },
            {
              // Yeni egzersiz 3 setle eklenir; hedefleri girmek için düzenleme formu açılır.
              onSuccess: (res) => setEditingId(res.workout?.exercises[res.workout.exercises.length - 1]?.id ?? null),
              onError: (e) => Alert.alert('Hata', errorMessage(e)),
            },
          )
        }
      />
    </>
  );
}

function ExerciseCard({
  sessionId,
  exercise,
  canLog,
  editable,
  first,
  last,
  editing,
  onEdit,
}: {
  sessionId: string;
  exercise: WorkoutExercise;
  canLog: boolean;
  editable: boolean;
  first: boolean;
  last: boolean;
  editing: boolean;
  onEdit: (on: boolean) => void;
}) {
  const c = useColors();
  const move = useMoveWorkoutExercise(sessionId);
  const remove = useRemoveWorkoutExercise(sessionId);
  const [extra, setExtra] = useState(0);
  const maxLogged = Math.max(0, ...exercise.loggedSets.map((s) => s.setIndex));
  const rowCount = Math.min(30, Math.max(exercise.sets, maxLogged) + extra);
  const byIndex = new Map(exercise.loggedSets.map((s) => [s.setIndex, s]));
  const m = exercise.exercise.measureType;
  const onError = (e: unknown) => Alert.alert('Hata', errorMessage(e));

  function confirmRemove() {
    if (exercise.loggedSets.length > 0) {
      Alert.alert('Çıkarılamaz', 'Bu egzersize set girilmiş. Çıkarmak için önce setleri silin.');
      return;
    }
    Alert.alert('Egzersizi çıkar', `${exercise.exercise.name} bu dersten çıkarılacak. Programınız değişmez.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkar', style: 'destructive', onPress: () => remove.mutate(exercise.id, { onError }) },
    ]);
  }

  return (
    <Card>
      <Row style={{ gap: 4 }}>
        <Txt bold size={17} style={{ flex: 1 }}>
          {exercise.exercise.name}
        </Txt>
        {editable ? (
          <>
            <IconTap
              icon="arrowUp"
              label="Yukarı taşı"
              color={c.muted}
              disabled={first || move.isPending}
              onPress={() => move.mutate({ id: exercise.id, direction: 'up' }, { onError })}
            />
            <IconTap
              icon="arrowDown"
              label="Aşağı taşı"
              color={c.muted}
              disabled={last || move.isPending}
              onPress={() => move.mutate({ id: exercise.id, direction: 'down' }, { onError })}
            />
            <IconTap icon="pencil" label="Hedefleri düzenle" color={c.primary} onPress={() => onEdit(!editing)} />
            <IconTap icon="xmark" label="Egzersizi çıkar" color={c.danger} disabled={remove.isPending} onPress={confirmRemove} />
          </>
        ) : null}
      </Row>
      {editing ? (
        <TargetsForm sessionId={sessionId} exercise={exercise} onDone={() => onEdit(false)} />
      ) : (
        <>
          <Txt muted size={13}>
            Hedef: {targetText(exercise)}
          </Txt>
          {exercise.notes ? <Txt size={13}>{exercise.notes}</Txt> : null}
        </>
      )}
      {exercise.previous ? (
        <Txt muted size={13}>
          Geçen sefer ({formatDayLong(exercise.previous.sessionStartsAt)}): {exercise.previous.sets.map((s) => setText(s, m)).join(' · ')}
        </Txt>
      ) : null}

      <Row>
        <Txt muted size={12} style={{ width: 36 }}>
          Set
        </Txt>
        {takesWeight(exercise.exercise) ? (
          <Txt muted size={12} style={{ flex: 1 }}>
            {m === 'weight_reps' ? 'Kg' : 'Ek kg (isteğe bağlı)'}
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
      {canLog && rowCount < 30 ? (
        <Button small variant="secondary" icon="plus" title="Set ekle" onPress={() => setExtra(extra + 1)} />
      ) : null}
    </Card>
  );
}

/** Derse özel hedefler: set sayısı, tekrar/kg veya süre, not. */
function TargetsForm({ sessionId, exercise, onDone }: { sessionId: string; exercise: WorkoutExercise; onDone: () => void }) {
  const update = useUpdateWorkoutExercise(sessionId);
  const m = exercise.exercise.measureType;
  const [sets, setSets] = useState(String(exercise.sets));
  const [reps, setReps] = useState(exercise.targetReps ? String(exercise.targetReps) : '');
  const [weight, setWeight] = useState(kg(exercise.targetWeightKg));
  const [seconds, setSeconds] = useState(exercise.targetSeconds ? String(exercise.targetSeconds) : '');
  const [notes, setNotes] = useState(exercise.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  function save() {
    const n = parseNumber(sets);
    const r = parseNumber(reps);
    const w = parseNumber(weight);
    const s = parseNumber(seconds);
    if (n === undefined || !Number.isInteger(n) || n < 1 || n > 20) return setError('Set sayısı 1 ile 20 arasında olmalı');
    if ([r, w, s].some((v) => v !== undefined && (Number.isNaN(v) || v < 0))) return setError('Sayıları kontrol edin');
    setError(null);
    update.mutate(
      {
        id: exercise.id,
        sets: n,
        targetReps: m === 'time' ? null : (r ?? null),
        targetWeightKg: takesWeight(exercise.exercise) ? (w ?? null) : null,
        targetSeconds: m === 'time' ? (s ?? null) : null,
        notes: notes.trim() || null,
      },
      { onSuccess: onDone, onError: (e) => setError(errorMessage(e)) },
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <Row>
        <View style={{ flex: 1 }}>
          <Field label="Set" value={sets} onChangeText={setSets} keyboardType="number-pad" maxLength={2} />
        </View>
        {m === 'time' ? (
          <View style={{ flex: 1 }}>
            <Field label="Süre (sn)" value={seconds} onChangeText={setSeconds} keyboardType="number-pad" />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <Field label="Tekrar" value={reps} onChangeText={setReps} keyboardType="number-pad" />
          </View>
        )}
        {takesWeight(exercise.exercise) ? (
          <View style={{ flex: 1 }}>
            <Field label={m === 'weight_reps' ? 'Kg' : 'Ek kg'} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
          </View>
        ) : null}
      </Row>
      <Field value={notes} onChangeText={setNotes} placeholder="Not (isteğe bağlı)" maxLength={500} />
      {error ? <ErrorText error={error} /> : null}
      <Row>
        <View style={{ flex: 1 }}>
          <Button small variant="secondary" title="Vazgeç" onPress={onDone} />
        </View>
        <View style={{ flex: 1 }}>
          <Button small icon="check" title="Kaydet" loading={update.isPending} onPress={save} />
        </View>
      </Row>
    </View>
  );
}

function IconTap({
  icon,
  label,
  color,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ padding: 5, opacity: disabled ? 0.25 : pressed ? 0.5 : 1 })}>
      <Icon name={icon} size={17} color={color} />
    </Pressable>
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
        weightKg: takesWeight(exercise.exercise) ? w : undefined,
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
        {takesWeight(exercise.exercise) ? (
          <TextInput
            style={inputStyle}
            value={weight}
            onChangeText={setWeight}
            editable={canLog}
            keyboardType="decimal-pad"
            placeholder={kg(exercise.targetWeightKg) || (m === 'weight_reps' ? 'kg' : 'ek kg')}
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
              <Button
                small
                variant={logged && !dirty ? 'secondary' : 'primary'}
                icon="check"
                title=""
                loading={log.isPending}
                disabled={!dirty}
                onPress={save}
              />
              {logged ? (
                <Button
                  small
                  variant="secondary"
                  title="Sil"
                  loading={remove.isPending}
                  onPress={() => remove.mutate({ exerciseId: exercise.id, setIndex: index }, { onError: (e) => setError(errorMessage(e)) })}
                />
              ) : null}
            </>
          ) : null}
        </View>
      </Row>
      {error ? (
        <Txt color={c.danger} size={13}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}
