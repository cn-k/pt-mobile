import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MeasureToggle, useDuration } from '@/components/duration';
import { ExercisePicker } from '@/components/exercise-picker';
import { SlotPicker, slotStart } from '@/components/slot-picker';
import { showToast } from '@/components/toast';
import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt, Wrap } from '@/components/ui';
import { type Exercise, type PersonalWorkoutBody, useCreatePersonalWorkout, usePrograms } from '@/lib/api';
import { startOfDay } from '@/lib/dates';
import { parseNumber, takesWeight } from '@/lib/workout-format';

/** Kişinin kendi antrenmanı: programından bir gün ya da tek egzersiz, sonra gün ve saat. */
export default function NewPersonalWorkoutScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const programs = usePrograms();
  const create = useCreatePersonalWorkout();
  const today = startOfDay(new Date());
  // Takvim'de seçili gün; geçmiş bir günse liste o günden başlar (yapılmış antrenman sonradan eklenebilir).
  const [firstDay] = useState(() => (date ? startOfDay(new Date(`${date}T00:00:00`)) : today));
  const [day, setDay] = useState(firstDay);
  const [slot, setSlot] = useState<number | null>(() => {
    const now = new Date();
    return now.getHours() * 60 + (now.getMinutes() < 30 ? 0 : 30);
  });
  const programDays = (programs.data ?? []).flatMap((p) =>
    p.days.filter((d) => d.exerciseCount > 0).map((d) => ({ ...d, program: p.name })),
  );
  const [chosenMode, setMode] = useState<'program' | 'single' | null>(null);
  const mode = chosenMode ?? (programDays.length > 0 ? 'program' : 'single');
  const [dayId, setDayId] = useState<string | null>(null);

  const [picking, setPicking] = useState(false);
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [sets, setSets] = useState('1');
  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [seconds, setSeconds] = useState('');
  const duration = useDuration(seconds, setSeconds);
  const timed = exercise?.measureType === 'time';
  const [error, setError] = useState<string | null>(null);

  function content(): Omit<PersonalWorkoutBody, 'startsAt'> | string {
    if (mode === 'program') return dayId ? { programDayId: dayId } : 'Programından bir gün seç';
    if (!exercise) return 'Egzersiz seç';
    const n = parseNumber(sets);
    const amount = parseNumber(timed ? seconds : reps);
    const w = takesWeight(exercise) ? parseNumber(weight) : undefined;
    if (n === undefined || !Number.isInteger(n) || n < 1 || n > 20) return 'Set sayısı 1 ile 20 arasında olmalı';
    if (amount === undefined) return timed ? 'Süreyi gir' : 'Tekrar sayısını gir';
    if (!Number.isInteger(amount) || (w !== undefined && Number.isNaN(w))) return 'Sayıları kontrol et';
    return {
      exercises: [
        {
          exerciseId: exercise.id,
          sets: n,
          targetReps: timed ? undefined : amount,
          targetSeconds: timed ? amount : undefined,
          targetWeightKg: w,
          measureType: exercise.defaultMeasureType ? exercise.measureType : undefined,
        },
      ],
    };
  }

  function submit() {
    const what = content();
    if (typeof what === 'string') return setError(what);
    if (slot === null) return setError('Saat seç');
    setError(null);
    create.mutate(
      { ...what, startsAt: slotStart(day, slot).toISOString() },
      {
        onSuccess: () => {
          router.back();
          showToast('Antrenman takvimine eklendi');
        },
      },
    );
  }

  if (programs.isLoading) return <Loading />;
  return (
    <>
      <Screen withTopInset={false}>
        <Txt muted size={13}>
          Hocandan bağımsız, kendi antrenmanın. Onay istemez, paketinden hak düşmez.
        </Txt>
        {programDays.length > 0 ? (
          <Wrap>
            <Chip label="Programımdan" selected={mode === 'program'} onPress={() => setMode('program')} />
            <Chip label="Tek egzersiz" selected={mode === 'single'} onPress={() => setMode('single')} />
          </Wrap>
        ) : null}

        {mode === 'program' ? (
          <Card>
            <Txt bold>Hangi gün?</Txt>
            {(programs.data ?? [])
              .filter((p) => p.days.some((d) => d.exerciseCount > 0))
              .map((p) => (
                <View key={p.id} style={{ gap: 6 }}>
                  <Txt muted size={13}>
                    {p.name}
                  </Txt>
                  <Wrap>
                    {programDays
                      .filter((d) => p.days.some((x) => x.id === d.id))
                      .map((d) => (
                        <Chip key={d.id} label={`${d.name} · ${d.exerciseCount}`} selected={dayId === d.id} onPress={() => setDayId(d.id)} />
                      ))}
                  </Wrap>
                </View>
              ))}
          </Card>
        ) : (
          <Card>
            <Row>
              <Txt bold style={{ flex: 1 }}>
                {exercise?.name ?? 'Ne yapacaksın?'}
              </Txt>
              {exercise ? <Button small variant="secondary" title="Değiştir" onPress={() => setPicking(true)} /> : null}
            </Row>
            {exercise ? (
              <>
                <MeasureToggle exercise={exercise} onChange={setExercise} />
                <Row>
                  <View style={{ flex: 1 }}>
                    <Field label="Set" value={sets} onChangeText={setSets} keyboardType="number-pad" maxLength={2} />
                  </View>
                  {timed ? (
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
                  {takesWeight(exercise) ? (
                    <View style={{ flex: 1 }}>
                      <Field
                        label={exercise.measureType === 'weight_reps' ? 'Kg' : 'Ek kg'}
                        value={weight}
                        onChangeText={setWeight}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  ) : null}
                </Row>
              </>
            ) : (
              <>
                <Txt muted size={13}>
                  Koşu, plank, barfiks gibi tek bir egzersiz seç.
                </Txt>
                <Button variant="secondary" icon="plus" title="Egzersiz seç" onPress={() => setPicking(true)} />
              </>
            )}
          </Card>
        )}

        <SlotPicker day={day} slot={slot} duration={30} past firstDay={firstDay < today ? firstDay : today} onDayChange={setDay} onSlotChange={setSlot} />

        {error ? <ErrorText error={error} /> : <ErrorText error={create.error} />}
        <Button title="Takvime ekle" icon="check" loading={create.isPending} onPress={submit} />
      </Screen>
      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(picked) => {
          setExercise(picked);
          setSets(picked.measureType === 'time' ? '1' : '3');
          setPicking(false);
        }}
      />
    </>
  );
}
