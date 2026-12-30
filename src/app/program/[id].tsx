import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { Alert } from '@/components/alert';
import { MeasureToggle, useDuration } from '@/components/duration';
import { ExercisePicker } from '@/components/exercise-picker';
import { Icon, type IconName } from '@/components/icon';
import { Button, Card, ErrorText, IconButton, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import {
  type Exercise,
  errorMessage,
  fetchUpcomingFromProgram,
  type Program,
  type ProgramInput,
  useArchiveProgram,
  useProgram,
  useRefreshUpcomingWorkouts,
  useSaveProgram,
} from '@/lib/api';
import { headerRight } from '@/lib/header';
import { kg, parseNumber, takesWeight } from '@/lib/workout-format';

type DraftExercise = {
  key: string;
  exercise: Exercise;
  sets: string;
  reps: string;
  weight: string;
  seconds: string;
  notes: string;
};

/** `id`: sunucudaki mevcut günün kimliği (yeni günde yok); gönderilince gün yerinde güncellenir, antrenman geçmişi bağlı kalır. */
type DraftDay = { key: string; id?: string; name: string; exercises: DraftExercise[] };

let keyCounter = 0;
const newKey = () => `k${++keyCounter}`;

function toDraft(program: Program | null): { name: string; notes: string; days: DraftDay[] } {
  if (!program) return { name: '', notes: '', days: [{ key: newKey(), name: 'Gün 1', exercises: [] }] };
  return {
    name: program.name,
    notes: program.notes ?? '',
    days: program.days.map((d) => ({
      key: newKey(),
      id: d.id,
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
  const refresh = useRefreshUpcomingWorkouts();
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
          targetWeightKg: takesWeight(e.exercise) ? weight : undefined,
          targetSeconds: e.exercise.measureType === 'time' ? seconds : undefined,
          measureType: e.exercise.defaultMeasureType ? e.exercise.measureType : undefined,
          notes: e.notes.trim() || undefined,
        });
      }
      days.push({ id: d.id, name: d.name.trim(), exercises });
    }
    return { name: draft.name.trim(), notes: draft.notes.trim() || undefined, days };
  }

  /** Kayıttan sonra: bu programdan eklenmiş gelecek dersler varsa güncellensin mi diye sorar. Otomatik değildir. */
  async function offerRefresh() {
    if (!programId) return router.back();
    const upcoming = await fetchUpcomingFromProgram(programId).catch(() => null);
    if (!upcoming || upcoming.workouts === 0) return router.back();
    Alert.alert(
      'Gelecek derslerin antrenmanı',
      `Bu programdan eklenmiş ${upcoming.workouts} gelecek dersin antrenmanı var (${upcoming.students} öğrenci). Programın güncel haline getirilsin mi? Derse özel değişiklikler de yenilenir. Başlamış dersler değişmez.`,
      [
        { text: 'Şimdilik değil', style: 'cancel', onPress: () => router.back() },
        {
          text: 'Güncelle',
          onPress: () =>
            refresh.mutate(programId, {
              onSuccess: () => router.back(),
              onError: (e) => Alert.alert('Hata', errorMessage(e), [{ text: 'Tamam', onPress: () => router.back() }]),
            }),
        },
      ],
    );
  }

  function submit() {
    const input = buildInput();
    if (typeof input === 'string') return setValidation(input);
    setValidation(null);
    save.mutate({ id: programId, body: input }, { onSuccess: () => offerRefresh() });
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: programId ? 'Programı düzenle' : 'Yeni program',
          ...headerRight(
            save.isPending ? (
              <ActivityIndicator color={c.primary} />
            ) : (
              <IconButton icon="check" label="Kaydet" accessibilityLabel="Kaydet" onPress={submit} />
            ),
          ),
        }}
      />
      <Screen withTopInset={false}>
        <Card>
          <TextInput
            value={draft.name}
            onChangeText={(name) => setDraft((p) => ({ ...p, name }))}
            placeholder="Program adı"
            placeholderTextColor={c.muted}
            style={{ fontSize: 22, fontWeight: '700', color: c.text, paddingVertical: 4 }}
          />
          <TextInput
            value={draft.notes}
            onChangeText={(notes) => setDraft((p) => ({ ...p, notes }))}
            placeholder="Not ekle (isteğe bağlı)"
            placeholderTextColor={c.muted}
            multiline
            style={{ fontSize: 15, color: c.text, paddingVertical: 4 }}
          />
          <Txt muted size={13}>
            {draft.days.length} gün · {draft.days.reduce((n, d) => n + d.exercises.length, 0)} egzersiz
          </Txt>
        </Card>

        {validation ? <Txt color={c.danger}>{validation}</Txt> : null}
        <ErrorText error={save.error} />

        {draft.days.map((day, dayIndex) => (
          <View key={day.key} style={{ gap: 8 }}>
            <Row style={{ gap: 10, marginTop: 6 }}>
              <NumberBadge n={dayIndex + 1} color={c.accent.teal} />
              <TextInput
                value={day.name}
                onChangeText={(name) => updateDay(day.key, (d) => ({ ...d, name }))}
                placeholder="Gün adı, ör. Pull Day"
                placeholderTextColor={c.muted}
                style={{ flex: 1, fontSize: 18, fontWeight: '700', color: c.text, paddingVertical: 4 }}
              />
              <SmallIcon
                icon="trash"
                color={c.danger}
                label="Günü sil"
                onPress={() =>
                  day.exercises.length === 0
                    ? setDraft((p) => ({ ...p, days: p.days.filter((d) => d.key !== day.key) }))
                    : Alert.alert('Günü sil', `${day.name || 'Bu gün'} ve içindeki ${day.exercises.length} egzersiz silinecek.`, [
                        { text: 'Vazgeç', style: 'cancel' },
                        {
                          text: 'Sil',
                          style: 'destructive',
                          onPress: () => setDraft((p) => ({ ...p, days: p.days.filter((d) => d.key !== day.key) })),
                        },
                      ])
                }
              />
            </Row>

            {day.exercises.map((e, i) => (
              <Card key={e.key} style={{ gap: 10 }}>
                <Row style={{ gap: 10 }}>
                  <NumberBadge n={i + 1} color={c.primaryTint} textColor={c.primary} small />
                  <Txt bold style={{ flex: 1 }} numberOfLines={2}>
                    {e.exercise.name}
                  </Txt>
                  <SmallIcon icon="arrowUp" color={c.muted} label="Yukarı taşı" disabled={i === 0} onPress={() => moveExercise(day.key, i, -1)} />
                  <SmallIcon
                    icon="arrowDown"
                    color={c.muted}
                    label="Aşağı taşı"
                    disabled={i === day.exercises.length - 1}
                    onPress={() => moveExercise(day.key, i, 1)}
                  />
                  <SmallIcon
                    icon="xmark"
                    color={c.danger}
                    label="Egzersizi çıkar"
                    onPress={() => updateDay(day.key, (d) => ({ ...d, exercises: d.exercises.filter((x) => x.key !== e.key) }))}
                  />
                </Row>
                <MeasureToggle
                  exercise={e.exercise}
                  onChange={(exercise) =>
                    updateExercise(day.key, e.key, {
                      exercise,
                      ...(exercise.measureType === 'time' ? { seconds: e.seconds || '30' } : { reps: e.reps || '10' }),
                    })
                  }
                />
                <Row style={{ alignItems: 'stretch' }}>
                  <NumberBox label="Set" value={e.sets} onChange={(sets) => updateExercise(day.key, e.key, { sets })} />
                  {e.exercise.measureType !== 'time' ? (
                    <NumberBox label="Tekrar" value={e.reps} onChange={(reps) => updateExercise(day.key, e.key, { reps })} />
                  ) : (
                    <DurationBoxes value={e.seconds} onChange={(seconds) => updateExercise(day.key, e.key, { seconds })} />
                  )}
                  {takesWeight(e.exercise) ? (
                    <NumberBox label={e.exercise.measureType === 'weight_reps' ? 'Kg' : 'Ek kg'} value={e.weight} decimal onChange={(weight) => updateExercise(day.key, e.key, { weight })} />
                  ) : null}
                </Row>
                <TextInput
                  value={e.notes}
                  onChangeText={(notes) => updateExercise(day.key, e.key, { notes })}
                  placeholder="Not ekle (ör. tempo 3-1-1)"
                  placeholderTextColor={c.muted}
                  style={{ fontSize: 14, color: c.text, paddingVertical: 2 }}
                />
              </Card>
            ))}

            <Button small variant="secondary" icon="plus" title="Egzersiz ekle" onPress={() => setPickerDay(day.key)} />
          </View>
        ))}

        <Button
          variant="secondary"
          icon="calendar"
          title="Gün ekle"
          onPress={() =>
            setDraft((p) => ({ ...p, days: [...p.days, { key: newKey(), name: `Gün ${p.days.length + 1}`, exercises: [] }] }))
          }
        />

        {programId ? (
          <Pressable
            hitSlop={8}
            style={{ alignSelf: 'center', paddingVertical: 12 }}
            onPress={() =>
              Alert.alert('Programı sil', 'Program listeden kaldırılacak. Derslere eklenmiş antrenmanlar etkilenmez.', [
                { text: 'Vazgeç', style: 'cancel' },
                { text: 'Sil', style: 'destructive', onPress: () => archive.mutate(programId, { onSuccess: () => router.back() }) },
              ])
            }>
            <Txt color={c.danger}>Programı sil</Txt>
          </Pressable>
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
    </>
  );
}

function DurationBoxes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const d = useDuration(value, onChange);
  return (
    <>
      <NumberBox label="Dakika" value={d.min} onChange={d.setMin} />
      <NumberBox label="Saniye" value={d.sec} onChange={d.setSec} />
    </>
  );
}

/** Etiketli küçük sayı kutusu: üstte etiket, altta büyük sayı. */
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
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, borderRadius: 12, paddingVertical: 8, alignItems: 'center' }}>
      <Txt muted size={12}>
        {label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        selectTextOnFocus
        placeholder="-"
        placeholderTextColor={c.muted}
        style={{ fontSize: 20, fontWeight: '700', color: c.text, textAlign: 'center', minWidth: 48, paddingVertical: 2 }}
      />
    </View>
  );
}

function NumberBadge({ n, color, textColor = '#FFFFFF', small }: { n: number; color: string; textColor?: string; small?: boolean }) {
  const size = small ? 24 : 28;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Txt bold size={small ? 12 : 14} color={textColor}>
        {n}
      </Txt>
    </View>
  );
}

function SmallIcon({
  icon,
  color,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  color: string;
  label: string;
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
      style={({ pressed }) => ({ padding: 4, opacity: disabled ? 0.25 : pressed ? 0.5 : 1 })}>
      <Icon name={icon} size={16} color={color} />
    </Pressable>
  );
}
