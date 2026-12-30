import { useNavigation, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { errorMessage, type LoggedSet, type WorkoutExercise } from '@/lib/api';
import { draftKey, isPending, loggedText, type SetDraft, type SetDrafts, useSetDrafts } from '@/lib/set-drafts';
import { kg, parseNumber, takesWeight } from '@/lib/workout-format';

import { Alert } from './alert';
import { splitSeconds, useDuration } from './duration';
import { Button, Row, Txt, useColors } from './ui';

export type SetValues = { exerciseId: string; setIndex: number; weightKg?: number; reps?: number; seconds?: number };

/** Set girişi: yazılanlar telefonda taslak kalır, tek Kaydet ile gider, çıkışta uyarılır. Ders ve kişisel antrenman ortak kullanır. */
export function useSetEntry({
  storageKey,
  exercises,
  canLog,
  save,
}: {
  storageKey: string | null;
  exercises: WorkoutExercise[];
  canLog: boolean;
  save: (values: SetValues) => Promise<unknown>;
}) {
  const navigation = useNavigation();
  const [drafts, setDraft] = useSetDrafts(storageKey);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const pending = canLog
    ? exercises.flatMap((exercise) =>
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

  /** Bekleyen setleri sırayla kaydeder; boş alanlar hedef değerle doldurulur. Hepsi kaydedildiyse true döner. */
  async function saveAll(): Promise<boolean> {
    setSaveError(null);
    const requests: { key: string; body: SetValues }[] = [];
    for (const { key, exercise, setIndex, values } of pending) {
      const type = exercise.exercise.measureType;
      const weight = parseNumber(values.weight) ?? exercise.targetWeightKg ?? undefined;
      const reps = parseNumber(values.reps) ?? exercise.targetReps ?? undefined;
      const seconds = parseNumber(values.seconds) ?? exercise.targetSeconds ?? undefined;
      const where = `${exercise.exercise.name}, ${setIndex}. set`;
      if ([weight, reps, seconds].some((v) => v !== undefined && Number.isNaN(v))) {
        setSaveError(`${where}: sayıları kontrol et`);
        return false;
      }
      if (type === 'time' ? seconds === undefined : reps === undefined) {
        setSaveError(`${where}: ${type === 'time' ? 'süreyi' : 'tekrar sayısını'} gir`);
        return false;
      }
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
        await save(request.body);
        setDraft(request.key, null);
      }
      return true;
    } catch (e) {
      setSaveError(errorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { drafts, setDraft, pending, saving, saveError, setSaveError, saveAll };
}

/** Bir egzersizin set satırları, "Hedefle doldur" ve "Set ekle". */
export function SetList({
  exercise,
  canLog,
  drafts,
  onDraft,
  onDelete,
}: {
  exercise: WorkoutExercise;
  canLog: boolean;
  drafts: SetDrafts;
  onDraft: (key: string, draft: SetDraft | null) => void;
  onDelete: (setIndex: number) => Promise<unknown>;
}) {
  const [extra, setExtra] = useState(0);
  const maxLogged = Math.max(0, ...exercise.loggedSets.map((s) => s.setIndex));
  const rowCount = Math.min(30, Math.max(exercise.sets, maxLogged) + extra);
  const byIndex = new Map(exercise.loggedSets.map((s) => [s.setIndex, s]));
  const m = exercise.exercise.measureType;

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

  return (
    <>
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
            exercise={exercise}
            index={index}
            logged={logged}
            canLog={canLog}
            draft={drafts[draftKey(exercise.id, index)]}
            onDraft={(draft) => onDraft(draftKey(exercise.id, index), draft)}
            onDelete={() => onDelete(index)}
          />
        );
      })}
      {emptyRows.length > 0 ? <Button small variant="secondary" title="Hedefle doldur" onPress={fillTargets} /> : null}
      {canLog && rowCount < 30 ? (
        <Button small variant="secondary" icon="plus" title="Set ekle" onPress={() => setExtra(extra + 1)} />
      ) : null}
    </>
  );
}

function SetRow({
  exercise,
  index,
  logged,
  canLog,
  draft,
  onDraft,
  onDelete,
}: {
  exercise: WorkoutExercise;
  index: number;
  logged?: LoggedSet;
  canLog: boolean;
  draft?: SetDraft;
  onDraft: (draft: SetDraft | null) => void;
  onDelete: () => Promise<unknown>;
}) {
  const c = useColors();
  const m = exercise.exercise.measureType;
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = canLog && isPending(draft, logged, m);
  const { weight, reps, seconds } = { ...loggedText(logged), ...(canLog ? draft : undefined) };
  const duration = useDuration(seconds, (value) => onDraft({ seconds: value }));
  const target = splitSeconds(exercise.targetSeconds ? String(exercise.targetSeconds) : '');

  async function remove() {
    setDeleting(true);
    try {
      await onDelete();
      onDraft(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  }

  function confirmDelete() {
    Alert.alert('Seti sil', `${index}. set silinecek.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: remove },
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
          {canLog && logged ? <Button small variant="secondary" title="Sil" loading={deleting} onPress={confirmDelete} /> : null}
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
