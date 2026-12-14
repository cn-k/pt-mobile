import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';

import { ExercisePicker } from '@/components/exercise-picker';
import { Button, Card, ErrorText, Field, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { type Exercise, type Program, type ProgramInput, useArchiveProgram, useProgram, useSaveProgram } from '@/lib/api';
import { kg, parseNumber } from '@/lib/workout-format';

type DraftExercise = {
  key: string;
  exercise: Exercise;
  sets: string;
  reps: string;
  weight: string;
  seconds: string;
  notes: string;
};

type DraftDay = { key: string; name: string; exercises: DraftExercise[] };

let keyCounter = 0;
const newKey = () => `k${++keyCounter}`;

function toDraft(program: Program | null): { name: string; notes: string; days: DraftDay[] } {
  if (!program) return { name: '', notes: '', days: [{ key: newKey(), name: 'Gün 1', exercises: [] }] };
  return {
    name: program.name,
    notes: program.notes ?? '',
    days: program.days.map((d) => ({
      key: newKey(),
      name: d.name,
      exercises: d.exercises.map((e) => ({
        key: newKey(),
        exercise: e.exercise,
        sets: String(e.sets),
        reps: e.targetReps ? String(e.targetReps) : '',
        weight: kg(e.targetWeightKg),
        seconds: e.targetSeconds ? String(e.targetSeconds) : '',
        notes: e.notes ?? '',
      })),
    })),
  };
}

export default function ProgramScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const program = useProgram(isNew ? null : id);

  if (!isNew && program.isLoading) return <Loading />;
  if (!isNew && (program.error || !program.data)) {
    return (
      <Screen withTopInset={false}>
        <ErrorText error={program.error ?? new Error('Program bulunamadı')} />
      </Screen>
    );
  }
  return <ProgramEditor key={program.data?.id ?? 'new'} programId={isNew ? null : id} initial={program.data ?? null} />;
}

function ProgramEditor({ programId, initial }: { programId: string | null; initial: Program | null }) {
  const c = useColors();
  const save = useSaveProgram();
  const archive = useArchiveProgram();
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [pickerDay, setPickerDay] = useState<string | null>(null);
  const [validation, setValidation] = useState<string | null>(null);

  const updateDay = (key: string, fn: (d: DraftDay) => DraftDay) =>
    setDraft((prev) => ({ ...prev, days: prev.days.map((d) => (d.key === key ? fn(d) : d)) }));

  const updateExercise = (dayKey: string, exKey: string, patch: Partial<DraftExercise>) =>
    updateDay(dayKey, (d) => ({ ...d, exercises: d.exercises.map((e) => (e.key === exKey ? { ...e, ...patch } : e)) }));

  const moveExercise = (dayKey: string, index: number, delta: number) =>
    updateDay(dayKey, (d) => {
      const target = index + delta;
      if (target < 0 || target >= d.exercises.length) return d;
      const list = [...d.exercises];
      [list[index], list[target]] = [list[target], list[index]];
      return { ...d, exercises: list };
    });

  function buildInput(): ProgramInput | string {
    if (!draft.name.trim()) return 'Program adını girin';
    if (draft.days.length === 0) return 'En az bir gün ekleyin';
    const days: ProgramInput['days'] = [];
    for (const d of draft.days) {
      if (!d.name.trim()) return 'Gün adları boş olamaz';
      const exercises: ProgramInput['days'][number]['exercises'] = [];
      for (const e of d.exercises) {
        const sets = parseNumber(e.sets);
        const reps = parseNumber(e.reps);
        const weight = parseNumber(e.weight);
        const seconds = parseNumber(e.seconds);
        if (sets === undefined || !Number.isInteger(sets)) return `${e.exercise.name}: set sayısını girin`;
        if ([reps, weight, seconds].some((v) => v !== undefined && Number.isNaN(v))) return `${e.exercise.name}: sayıları kontrol edin`;
        exercises.push({
          exerciseId: e.exercise.id,
          sets,
          targetReps: e.exercise.measureType === 'time' ? undefined : reps,
          targetWeightKg: e.exercise.measureType === 'weight_reps' ? weight : undefined,
          targetSeconds: e.exercise.measureType === 'time' ? seconds : undefined,
          notes: e.notes.trim() || undefined,
        });
      }
      days.push({ name: d.name.trim(), exercises });
    }
    return { name: draft.name.trim(), notes: draft.notes.trim() || undefined, days };
  }

  function submit() {
    const input = buildInput();
    if (typeof input === 'string') return setValidation(input);
    setValidation(null);
    save.mutate({ id: programId, body: input }, { onSuccess: () => router.back() });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: programId ? 'Programı düzenle' : 'Yeni program' }} />
      <Screen withTopInset={false}>
        <Card>
          <Field
            label="Program adı"
            value={draft.name}
            onChangeText={(name) => setDraft((p) => ({ ...p, name }))}
            placeholder="Örn. Hipertrofi 3 gün"
          />
          <Field
            label="Not (isteğe bağlı)"
            value={draft.notes}
            onChangeText={(notes) => setDraft((p) => ({ ...p, notes }))}
            multiline
          />
        </Card>

        {draft.days.map((day, dayIndex) => (
          <Card key={day.key}>
            <Row>
              <View style={{ flex: 1 }}>
                <Field value={day.name} onChangeText={(name) => updateDay(day.key, (d) => ({ ...d, name }))} placeholder="Örn. Pull Day" />
              </View>
              <Button
                small
                variant="secondary"
                title="Sil"
                onPress={() => setDraft((p) => ({ ...p, days: p.days.filter((d) => d.key !== day.key) }))}
              />
            </Row>
            <Txt muted size={13}>
              {dayIndex + 1}. gün · {day.exercises.length} egzersiz
            </Txt>

            {day.exercises.map((e, i) => (
              <View key={e.key} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt bold style={{ flex: 1 }}>
                    {i + 1}. {e.exercise.name}
                  </Txt>
                  <Button small variant="secondary" title="↑" onPress={() => moveExercise(day.key, i, -1)} />
                  <Button small variant="secondary" title="↓" onPress={() => moveExercise(day.key, i, 1)} />
                  <Button
                    small
                    variant="secondary"
                    title="×"
                    onPress={() => updateDay(day.key, (d) => ({ ...d, exercises: d.exercises.filter((x) => x.key !== e.key) }))}
                  />
                </Row>
                <Row>
                  <NumberBox label="Set" value={e.sets} onChange={(sets) => updateExercise(day.key, e.key, { sets })} />
                  {e.exercise.measureType !== 'time' ? (
                    <NumberBox label="Tekrar" value={e.reps} onChange={(reps) => updateExercise(day.key, e.key, { reps })} />
                  ) : (
                    <NumberBox label="Süre (sn)" value={e.seconds} onChange={(seconds) => updateExercise(day.key, e.key, { seconds })} />
                  )}
                  {e.exercise.measureType === 'weight_reps' ? (
                    <NumberBox label="Kg" value={e.weight} decimal onChange={(weight) => updateExercise(day.key, e.key, { weight })} />
                  ) : null}
                </Row>
                <Field
                  value={e.notes}
                  onChangeText={(notes) => updateExercise(day.key, e.key, { notes })}
                  placeholder="Not (ör. tempo 3-1-1)"
                />
              </View>
            ))}

            <Button small variant="secondary" title="+ Egzersiz ekle" onPress={() => setPickerDay(day.key)} />
          </Card>
        ))}

        <Button
          variant="secondary"
          title="+ Gün ekle"
          onPress={() =>
            setDraft((p) => ({ ...p, days: [...p.days, { key: newKey(), name: `Gün ${p.days.length + 1}`, exercises: [] }] }))
          }
        />

        {validation ? <Txt color={c.danger}>{validation}</Txt> : null}
        <ErrorText error={save.error} />
        <Button title="Kaydet" loading={save.isPending} onPress={submit} />
        {programId ? (
          <Button
            variant="danger"
            title="Programı sil"
            onPress={() =>
              Alert.alert('Programı sil', 'Program listeden kaldırılacak. Derslere eklenmiş antrenmanlar etkilenmez.', [
                { text: 'Vazgeç', style: 'cancel' },
                { text: 'Sil', style: 'destructive', onPress: () => archive.mutate(programId, { onSuccess: () => router.back() }) },
              ])
            }
          />
        ) : null}
      </Screen>

      <ExercisePicker
        visible={pickerDay !== null}
        onClose={() => setPickerDay(null)}
        onPick={(exercise) => {
          if (!pickerDay) return;
          updateDay(pickerDay, (d) => ({
            ...d,
            exercises: [
              ...d.exercises,
              { key: newKey(), exercise, sets: '3', reps: exercise.measureType === 'time' ? '' : '10', weight: '', seconds: exercise.measureType === 'time' ? '30' : '', notes: '' },
            ],
          }));
        }}
      />
    </KeyboardAvoidingView>
  );
}

function NumberBox({
  label,
  value,
  onChange,
  decimal,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  decimal?: boolean;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Field label={label} value={value} onChangeText={onChange} keyboardType={decimal ? 'decimal-pad' : 'number-pad'} />
    </View>
  );
}
