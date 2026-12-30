import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MeasureToggle, useDuration } from '@/components/duration';
import { ExercisePicker } from '@/components/exercise-picker';
import { SlotPicker, slotStart } from '@/components/slot-picker';
import { showToast } from '@/components/toast';
import { Button, Card, Chip, ErrorText, Field, ListGroup, ListRow, Loading, Row, Screen, SectionTitle, Txt, Wrap } from '@/components/ui';
import { DurationCard, OverlapNote, roundUpDuration } from '@/components/workout-time';
import { type Exercise, type PersonalWorkoutBody, type ProgramSummary, useCreatePersonalWorkout, usePersonalWorkouts, usePrograms } from '@/lib/api';
import { addDays, startOfDay } from '@/lib/dates';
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
  const [slot, setSlot] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + (now.getMinutes() < 30 ? 0 : 30);
  });
  const usable = useProgramsByLastUse();
  const [chosenMode, setMode] = useState<'program' | 'single' | null>(null);
  const mode = chosenMode ?? (usable.length > 0 ? 'program' : 'single');
  // Tek program ya da tek gün varsa sorulmaz.
  const [programId, setProgramId] = useState<string | null>(null);
  const program = usable.length === 1 ? usable[0] : usable.find((p) => p.id === programId);
  const [chosenDayId, setDayId] = useState<string | null>(null);
  const dayId = program?.days.length === 1 ? program.days[0].id : chosenDayId;

  const [picking, setPicking] = useState(false);
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [sets, setSets] = useState('1');
  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [seconds, setSeconds] = useState('');
  const duration = useDuration(seconds, setSeconds);
  const timed = exercise?.measureType === 'time';
  const [error, setError] = useState<string | null>(null);

  // Süre dokunulana kadar kendiliğinden gelir: aynı program gününün geçen seferki süresi, süreli egzersizin toplamı ya da 1 saat.
  const [chosenMinutes, setMinutes] = useState<number | null>(null);
  const recent = useRecentWorkouts();
  const lastSame = recent.findLast((w) => dayId !== null && w.programDayId === dayId);
  const exerciseMinutes = timed ? ((parseNumber(seconds) || 0) * (parseNumber(sets) || 1)) / 60 : 0;
  const suggested = mode === 'program' ? roundUpDuration(lastSame?.durationMinutes ?? 60) : exerciseMinutes > 0 ? roundUpDuration(exerciseMinutes) : 60;
  const minutes = chosenMinutes ?? suggested;

  function content(): Omit<PersonalWorkoutBody, 'startsAt' | 'durationMinutes'> | string {
    if (mode === 'program') return !program ? 'Program seç' : dayId ? { programDayId: dayId } : 'Programından bir gün seç';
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
    setError(null);
    create.mutate(
      { ...what, startsAt: slotStart(day, slot).toISOString(), durationMinutes: minutes },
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
        {usable.length > 0 ? (
          <Wrap>
            <Chip label="Programımdan" selected={mode === 'program'} onPress={() => setMode('program')} />
            <Chip label="Tek egzersiz" selected={mode === 'single'} onPress={() => setMode('single')} />
          </Wrap>
        ) : null}

        {mode === 'program' && !program ? (
          <ProgramList programs={usable} onSelect={setProgramId} />
        ) : mode === 'program' && program ? (
          <Card>
            <Row>
              <Txt bold style={{ flex: 1 }}>
                {program.name}
              </Txt>
              {usable.length > 1 ? (
                <Button
                  small
                  variant="secondary"
                  title="Değiştir"
                  onPress={() => {
                    setProgramId(null);
                    setDayId(null);
                  }}
                />
              ) : null}
            </Row>
            <Wrap>
              {program.days.map((d) => (
                <Chip key={d.id} label={`${d.name} · ${d.exerciseCount} egzersiz`} selected={dayId === d.id} onPress={() => setDayId(d.id)} />
              ))}
            </Wrap>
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

        <DurationCard value={minutes} onChange={setMinutes} />
        <SlotPicker day={day} slot={slot} duration={30} past firstDay={firstDay < today ? firstDay : today} onDayChange={setDay} onSlotChange={setSlot} />

        <OverlapNote start={slotStart(day, slot)} minutes={minutes} />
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

const SHOWN = 5;

function ProgramList({ programs, onSelect }: { programs: ProgramSummary[]; onSelect: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const list = all ? programs : programs.slice(0, SHOWN);
  return (
    <>
      <SectionTitle>Hangi program?</SectionTitle>
      <ListGroup>
        {list.map((p, i) => (
          <ListRow key={p.id} first={i === 0} icon="dumbbell" accent="teal" title={p.name} subtitle={`${p.days.length} gün`} onPress={() => onSelect(p.id)} />
        ))}
      </ListGroup>
      {programs.length > list.length ? (
        <Button small variant="secondary" title={`Tümünü göster (${programs.length})`} onPress={() => setAll(true)} />
      ) : null}
    </>
  );
}

/** Son ve gelecek 30 günün kişisel antrenmanları, eskiden yeniye. */
function useRecentWorkouts() {
  const today = startOfDay(new Date());
  return usePersonalWorkouts(addDays(today, -30), addDays(today, 30), true).data ?? [];
}

/** Egzersizi olan günleriyle kendi programları; son bir ayda takvime eklenenler en yenisi önce, kalanı sunucunun sırasıyla. */
function useProgramsByLastUse(): ProgramSummary[] {
  const programs = usePrograms().data ?? [];
  const recent = useRecentWorkouts();
  const lastUse = (p: ProgramSummary) =>
    Math.max(0, ...recent.filter((w) => p.days.some((d) => d.id === w.programDayId)).map((w) => new Date(w.startsAt).getTime()));
  return programs
    .map((p) => ({ ...p, days: p.days.filter((d) => d.exerciseCount > 0) }))
    .filter((p) => p.days.length > 0)
    .sort((a, b) => lastUse(b) - lastUse(a));
}
