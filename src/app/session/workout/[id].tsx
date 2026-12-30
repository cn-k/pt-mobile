import { router, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Alert } from '@/components/alert';
import { MeasureToggle, splitSeconds, useDuration } from '@/components/duration';
import { ExercisePicker } from '@/components/exercise-picker';
import { Icon, type IconName } from '@/components/icon';
import { SaveBar } from '@/components/save-bar';
import { activeParticipants } from '@/components/session-row';
import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt, useColors, Wrap } from '@/components/ui';
import {
  errorMessage,
  type LoggedSet,
  useAddWorkoutExercise,
  useDeleteSet,
  useLogSet,
  useMe,
  useMoveWorkoutExercise,
  useRemoveWorkoutExercise,
  useUpdateWorkoutExercise,
  useReviewWorkout,
  useSession,
  useWorkout,
  type WorkoutExercise,
} from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { draftKey, isPending, loggedText, type SetDraft, type SetDrafts, useSetDrafts } from '@/lib/set-drafts';
import { kg, parseNumber, setText, takesWeight, targetText } from '@/lib/workout-format';

/**
 * Dersin antrenmanı: her set tek tek girilir (kg × tekrar veya süre).
 * Hoca derse özel egzersiz ekleyip çıkarabilir, hedefleri ve sırayı değiştirebilir; programın kendisi değişmez.
 */
export default function WorkoutScreen() {
  const params = useLocalSearchParams<{ id: string; studentId?: string }>();
  const { id } = params;
  const session = useSession(id);
  const members = session.data?.isGroup && session.data.myRole === 'trainer' ? activeParticipants(session.data) : [];
  const studentId = params.studentId ?? members[0]?.userId;
  const workout = useWorkout(id, studentId);
  // Grup dersinde hareket ve hedef değişiklikleri varsayılan olarak herkese uygulanır; setler her zaman kişiye özeldir.
  const [onlyThis, setOnlyThis] = useState(false);
  const allStudents = members.length > 1 && !onlyThis;
  const selectedName = members.find((p) => p.userId === studentId)?.displayName.split(' ')[0];
  const add = useAddWorkoutExercise(id, studentId, allStudents);
  const [picking, setPicking] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const review = useReviewWorkout(id, studentId);
  const c = useColors();
  const me = useMe();
  const log = useLogSet(id, studentId);
  const navigation = useNavigation();
  const [drafts, setDraft] = useSetDrafts(me.data ? `set-draft:${me.data.id}:${id}` : null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const w = workout.data?.workout;
  const pending = w?.canLog
    ? w.exercises.flatMap((exercise) =>
        Object.entries(drafts).flatMap(([key, draft]) => {
          const [exerciseId, index] = key.split(':');
          const logged = exercise.loggedSets.find((x) => x.setIndex === Number(index));
          return exerciseId === exercise.id && isPending(draft, logged, exercise.exercise.measureType)
            ? [{ key, exercise, setIndex: Number(index), values: { ...loggedText(logged), ...draft } }]
            : [];
        }),
      )
    : [];

  usePreventRemove(pending.length > 0, ({ data }) => {
    Alert.alert('Kaydedilmemiş setler var', 'Çıkarsan yazdıkların bu telefonda taslak olarak kalır, kaydedilmez.', [
      { text: 'Kal', style: 'cancel' },
      { text: 'Çık', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  /** Bekleyen setleri sırayla kaydeder; boş alanlar hedef değerle doldurulur. */
  async function saveAll() {
    setSaveError(null);
    const requests = [];
    for (const { key, exercise, setIndex, values } of pending) {
      const type = exercise.exercise.measureType;
      const weight = parseNumber(values.weight) ?? exercise.targetWeightKg ?? undefined;
      const reps = parseNumber(values.reps) ?? exercise.targetReps ?? undefined;
      const seconds = parseNumber(values.seconds) ?? exercise.targetSeconds ?? undefined;
      const where = `${exercise.exercise.name}, ${setIndex}. set`;
      if ([weight, reps, seconds].some((v) => v !== undefined && Number.isNaN(v))) return setSaveError(`${where}: sayıları kontrol et`);
      if (type === 'time' ? seconds === undefined : reps === undefined)
        return setSaveError(`${where}: ${type === 'time' ? 'süreyi' : 'tekrar sayısını'} gir`);
      requests.push({
        key,
        body: {
          exerciseId: exercise.id,
          setIndex,
          weightKg: takesWeight(exercise.exercise) ? weight : undefined,
          reps: type === 'time' ? undefined : reps,
          seconds: type === 'time' ? seconds : undefined,
        },
      });
    }
    setSaving(true);
    try {
      for (const request of requests) {
        await log.mutateAsync(request.body);
        setDraft(request.key, null);
      }
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (workout.isLoading || session.isLoading) return <Loading />;
  const editable = !!w?.canEditExercises;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen withTopInset={false} refreshing={workout.isRefetching} onRefresh={() => workout.refetch()}>
        {members.length > 1 ? (
          <Wrap>
            {members.map((p) => (
              <Chip
                key={p.userId}
                label={p.displayName.split(' ')[0]}
                selected={p.userId === studentId}
                disabled={saving}
                onPress={() => {
                  setEditingId(null);
                  setSaveError(null);
                  router.setParams({ studentId: p.userId });
                }}
              />
            ))}
          </Wrap>
        ) : null}
        {members.length > 1 && w?.canEditExercises ? (
          <Card style={{ gap: 8 }}>
            <Txt bold>Hareket ve hedef değişiklikleri</Txt>
            <Wrap>
              <Chip label="Herkese" selected={!onlyThis} onPress={() => setOnlyThis(false)} />
              <Chip label={`Yalnızca ${selectedName}`} selected={onlyThis} onPress={() => setOnlyThis(true)} />
            </Wrap>
            <Txt muted size={13}>
              Setler her zaman yalnızca seçili öğrenciye yazılır.
            </Txt>
          </Card>
        ) : null}
        <ErrorText error={workout.error ?? add.error} />
        {!w && !workout.error ? <Txt muted>Bu derse henüz antrenman eklenmemiş.</Txt> : null}
        {w ? (
          <>
            <Txt bold size={24}>
              {w.name}
            </Txt>
            {w.autoAssigned && w.canEditExercises ? (
              <Txt muted size={13}>
                Programdan otomatik eklendi. İstersen değiştirebilir ya da kaldırabilirsin.
              </Txt>
            ) : null}
            {w.studentChanged ? (
              <Card style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
                <Txt bold color={c.warning}>
                  Öğrenci set girdi
                </Txt>
                <Txt muted size={13}>
                  Girdikleri “Öğrenci girdi” diye işaretli.
                </Txt>
                <ErrorText error={review.error} />
                <Button title="Gördüm" icon="check" loading={review.isPending} onPress={() => review.mutate()} />
              </Card>
            ) : null}
            {!w.canLog ? (
              <Txt muted>
                {w.logLock === 'denied'
                  ? 'Bu derste setleri hocan giriyor.'
                  : w.logLock === 'expired'
                    ? 'Süre doldu: setleri artık yalnızca hocan değiştirebilir.'
                    : w.logLock === 'not_started'
                      ? 'Setler ders başlayınca girilebilir.'
                      : 'Setler ders onaylandıktan sonra girilebilir.'}
              </Txt>
            ) : w.exercises.length > 0 ? (
              <Txt muted size={13}>
                Setleri yazıp alttaki Kaydet’e bas. Yazdığın setin boş alanları hedef değerle doldurulur.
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
                studentId={studentId}
                allStudents={allStudents}
                exercise={e}
                canLog={w.canLog}
                drafts={drafts}
                onDraft={setDraft}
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
                  Değişiklikler sadece bu dersi{allStudents ? ' (tüm katılımcıları)' : ''} etkiler, programınız değişmez.
                </Txt>
              </>
            ) : null}
          </>
        ) : null}
      </Screen>
      {w?.canLog && w.exercises.length > 0 ? (
        <SaveBar count={pending.length} saving={saving} error={saveError} onSave={saveAll} />
      ) : null}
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
    </View>
  );
}

function ExerciseCard({
  sessionId,
  studentId,
  allStudents,
  exercise,
  canLog,
  drafts,
  onDraft,
  editable,
  first,
  last,
  editing,
  onEdit,
}: {
  sessionId: string;
  studentId?: string;
  allStudents: boolean;
  exercise: WorkoutExercise;
  canLog: boolean;
  drafts: SetDrafts;
  onDraft: (key: string, draft: SetDraft | null) => void;
  editable: boolean;
  first: boolean;
  last: boolean;
  editing: boolean;
  onEdit: (on: boolean) => void;
}) {
  const c = useColors();
  const move = useMoveWorkoutExercise(sessionId, studentId, allStudents);
  const remove = useRemoveWorkoutExercise(sessionId, studentId, allStudents);
  const [extra, setExtra] = useState(0);
  const maxLogged = Math.max(0, ...exercise.loggedSets.map((s) => s.setIndex));
  const rowCount = Math.min(30, Math.max(exercise.sets, maxLogged) + extra);
  const byIndex = new Map(exercise.loggedSets.map((s) => [s.setIndex, s]));
  const m = exercise.exercise.measureType;
  const onError = (e: unknown) => Alert.alert('Hata', errorMessage(e));

  // Hedefi aynen yapan için kısayol: kayıtsız ve boş setlere hedef yazılır, Kaydet ile gider.
  const target: SetDraft = {
    ...(m === 'time'
      ? exercise.targetSeconds
        ? { seconds: String(exercise.targetSeconds) }
        : {}
      : exercise.targetReps
        ? { reps: String(exercise.targetReps) }
        : {}),
  };
  const emptyRows =
    canLog && Object.keys(target).length > 0
      ? Array.from({ length: exercise.sets }, (_, i) => i + 1).filter((i) => !byIndex.has(i) && !isPending(drafts[draftKey(exercise.id, i)], undefined, m))
      : [];

  function fillTargets() {
    const weight = exercise.targetWeightKg != null ? { weight: kg(exercise.targetWeightKg) } : {};
    emptyRows.forEach((i) => onDraft(draftKey(exercise.id, i), { ...target, ...weight }));
  }

  function confirmRemove() {
    if (exercise.loggedSets.length > 0) {
      Alert.alert('Çıkarılamaz', 'Bu egzersize set girilmiş. Çıkarmak için önce setleri silin.');
      return;
    }
    Alert.alert('Egzersizi çıkar', `${exercise.exercise.name} bu dersten${allStudents ? ' herkes için' : ''} çıkarılacak. Programınız değişmez.`, [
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
        <TargetsForm sessionId={sessionId} studentId={studentId} allStudents={allStudents} exercise={exercise} onDone={() => onEdit(false)} />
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
            {m === 'weight_reps' ? 'Kg' : m === 'time' ? 'Ek kg' : 'Ek kg (isteğe bağlı)'}
          </Txt>
        ) : null}
        {(m === 'time' ? ['Dakika', 'Saniye'] : ['Tekrar']).map((label) => (
          <Txt key={label} muted size={12} style={{ flex: 1 }}>
            {label}
          </Txt>
        ))}
        <View style={{ width: 56 }} />
      </Row>

      {Array.from({ length: rowCount }, (_, i) => i + 1).map((index) => {
        const logged = byIndex.get(index);
        return (
          <SetRow
            key={index}
            sessionId={sessionId}
            studentId={studentId}
            exercise={exercise}
            index={index}
            logged={logged}
            canLog={canLog}
            draft={drafts[draftKey(exercise.id, index)]}
            onDraft={(draft) => onDraft(draftKey(exercise.id, index), draft)}
          />
        );
      })}
      {emptyRows.length > 0 ? <Button small variant="secondary" title="Hedefle doldur" onPress={fillTargets} /> : null}
      {canLog && rowCount < 30 ? (
        <Button small variant="secondary" icon="plus" title="Set ekle" onPress={() => setExtra(extra + 1)} />
      ) : null}
    </Card>
  );
}

/** Derse özel hedefler: set sayısı, tekrar/kg veya süre, not. */
function TargetsForm({
  sessionId,
  studentId,
  allStudents,
  exercise,
  onDone,
}: {
  sessionId: string;
  studentId?: string;
  allStudents: boolean;
  exercise: WorkoutExercise;
  onDone: () => void;
}) {
  const update = useUpdateWorkoutExercise(sessionId, studentId, allStudents);
  const [measured, setMeasured] = useState(exercise.exercise);
  const m = measured.measureType;
  const [sets, setSets] = useState(String(exercise.sets));
  const [reps, setReps] = useState(exercise.targetReps ? String(exercise.targetReps) : '');
  const [weight, setWeight] = useState(kg(exercise.targetWeightKg));
  const [seconds, setSeconds] = useState(exercise.targetSeconds ? String(exercise.targetSeconds) : '');
  const duration = useDuration(seconds, setSeconds);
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
        measureType: measured.defaultMeasureType ? m : undefined,
        notes: notes.trim() || null,
      },
      { onSuccess: onDone, onError: (e) => setError(errorMessage(e)) },
    );
  }

  return (
    <View style={{ gap: 8 }}>
      {exercise.loggedSets.length === 0 ? (
        <MeasureToggle exercise={measured} onChange={setMeasured} />
      ) : (
        <Txt muted size={12}>
          Tekrar ya da süreye çevirmek için önce girilen setleri sil.
        </Txt>
      )}
      <Row>
        <View style={{ flex: 1 }}>
          <Field label="Set" value={sets} onChangeText={setSets} keyboardType="number-pad" maxLength={2} />
        </View>
        {m === 'time' ? (
          <>
            <View style={{ flex: 1 }}>
              <Field label="Dakika" value={duration.min} onChangeText={duration.setMin} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Saniye" value={duration.sec} onChangeText={duration.setSec} keyboardType="number-pad" />
            </View>
          </>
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
  studentId,
  exercise,
  index,
  logged,
  canLog,
  draft,
  onDraft,
}: {
  sessionId: string;
  studentId?: string;
  exercise: WorkoutExercise;
  index: number;
  logged?: LoggedSet;
  canLog: boolean;
  draft?: SetDraft;
  onDraft: (draft: SetDraft | null) => void;
}) {
  const c = useColors();
  const m = exercise.exercise.measureType;
  const remove = useDeleteSet(sessionId, studentId);
  const [error, setError] = useState<string | null>(null);
  const pending = canLog && isPending(draft, logged, m);
  const { weight, reps, seconds } = { ...loggedText(logged), ...(canLog ? draft : undefined) };
  const duration = useDuration(seconds, (value) => onDraft({ seconds: value }));
  const target = splitSeconds(exercise.targetSeconds ? String(exercise.targetSeconds) : '');

  function confirmDelete() {
    Alert.alert('Seti sil', `${index}. set silinecek.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () =>
          remove.mutate(
            { exerciseId: exercise.id, setIndex: index },
            { onSuccess: () => onDraft(null), onError: (e) => setError(errorMessage(e)) },
          ),
      },
    ]);
  }

  const inputStyle = {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderColor: pending ? c.primary : logged ? c.success : c.border,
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
            onChangeText={(value) => onDraft({ weight: value })}
            editable={canLog}
            keyboardType="decimal-pad"
            placeholder={kg(exercise.targetWeightKg) || (m === 'weight_reps' ? 'kg' : 'ek kg')}
            placeholderTextColor={c.muted}
          />
        ) : null}
        {m === 'time' ? (
          <>
            <TextInput
              style={inputStyle}
              value={duration.min}
              onChangeText={duration.setMin}
              editable={canLog}
              keyboardType="number-pad"
              accessibilityLabel="Dakika"
              placeholder={target.min || 'dk'}
              placeholderTextColor={c.muted}
            />
            <TextInput
              style={inputStyle}
              value={duration.sec}
              onChangeText={duration.setSec}
              editable={canLog}
              keyboardType="number-pad"
              accessibilityLabel="Saniye"
              placeholder={target.sec || 'sn'}
              placeholderTextColor={c.muted}
            />
          </>
        ) : (
          <TextInput
            style={inputStyle}
            value={reps}
            onChangeText={(value) => onDraft({ reps: value })}
            editable={canLog}
            keyboardType="number-pad"
            placeholder={exercise.targetReps ? String(exercise.targetReps) : 'tekrar'}
            placeholderTextColor={c.muted}
          />
        )}
        <View style={{ width: 56 }}>
          {canLog && logged ? <Button small variant="secondary" title="Sil" loading={remove.isPending} onPress={confirmDelete} /> : null}
        </View>
      </Row>
      {logged?.byStudent ? (
        <Txt color={c.warning} size={12} style={{ marginLeft: 44 }}>
          Öğrenci girdi
        </Txt>
      ) : null}
      {error ? (
        <Txt color={c.danger} size={13}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}
