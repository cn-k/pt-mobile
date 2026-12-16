import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, Switch } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt, useColors, Wrap } from '@/components/ui';
import { type LocationType, useCreateSession, useRelationshipAvailability, useRelationships } from '@/lib/api';
import { dayRanges, fitsAvailability, weekdayOf, WEEKDAYS } from '@/lib/availability';
import { addDays, formatDayLong, formatDayShort, isSameDay, startOfDay, toLocalDateString } from '@/lib/dates';

const DURATIONS = [30, 60, 90, 120];
const REPEAT_OPTIONS: { label: string; weeks: number | null }[] = [
  { label: '4 hafta', weeks: 4 },
  { label: '8 hafta', weeks: 8 },
  { label: '12 hafta', weeks: 12 },
  { label: 'Süresiz', weeks: null },
];
const FIRST_HOUR = 6;
const LAST_SLOT_HOUR = 22.5;
const LOCATIONS: { type: LocationType; label: string }[] = [
  { type: 'gym', label: 'Salon' },
  { type: 'online', label: 'Online' },
  { type: 'other', label: 'Diğer' },
];

/** Ders isteği formu. Saatler 30 dakikalık adımlarla seçilir, böylece backend kuralıyla uyumlu kalır. */
export default function NewSessionScreen() {
  const params = useLocalSearchParams<{ relationshipId?: string }>();
  const rels = useRelationships();
  const create = useCreateSession();
  const c = useColors();

  const active = (rels.data ?? []).filter((r) => r.status === 'active');
  const [relationshipId, setRelationshipId] = useState<string | undefined>(params.relationshipId);
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [slot, setSlot] = useState<number | null>(null); // gün başından itibaren dakika
  const [duration, setDuration] = useState(60);
  const [locationType, setLocationType] = useState<LocationType>('gym');
  const [locationText, setLocationText] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [repeatWeeks, setRepeatWeeks] = useState<number | null>(8);

  const days = useMemo(() => Array.from({ length: 28 }, (_, i) => addDays(startOfDay(new Date()), i)), []);
  const slots = useMemo(() => {
    const result: number[] = [];
    for (let m = FIRST_HOUR * 60; m <= LAST_SLOT_HOUR * 60; m += 30) result.push(m);
    return result;
  }, []);

  const now = new Date();
  const isPastSlot = (minutes: number) => {
    const start = new Date(day);
    start.setMinutes(minutes);
    return start <= now;
  };

  const selectedRel = active.find((r) => r.id === relationshipId) ?? (active.length === 1 ? active[0] : undefined);
  // Öğrenci sadece hocanın çalışma saatleri içinde ders isteyebilir; hoca her saate koyabilir.
  const isStudent = selectedRel?.myRole === 'student';
  const availability = useRelationshipAvailability(isStudent ? selectedRel?.id : undefined);
  const hours = isStudent ? (availability.data?.slots ?? []) : [];
  const outsideHours = (minutes: number) => !fitsAvailability(hours, day, minutes, duration);
  const dayClosed = (d: Date) => hours.length > 0 && !hours.some((h) => h.weekday === weekdayOf(d));
  const slotOk = slot !== null && !isPastSlot(slot) && !outsideHours(slot);

  function submit() {
    if (!selectedRel || slot === null) return;
    const start = new Date(day);
    start.setMinutes(slot);
    const repeatUntil = repeat && repeatWeeks !== null ? toLocalDateString(addDays(start, (repeatWeeks - 1) * 7)) : undefined;
    create.mutate(
      {
        relationshipId: selectedRel.id,
        startsAt: start.toISOString(),
        durationMinutes: duration,
        location: { type: locationType, text: locationText.trim() || undefined },
        repeatWeekly: repeat,
        repeatUntil,
      },
      {
        onSuccess: (sessions) => {
          const who = selectedRel.myRole === 'trainer' ? selectedRel.student.displayName : selectedRel.trainer.displayName;
          Alert.alert(
            'İstek gönderildi',
            sessions.length > 1
              ? `${who} onayladığında ${sessions.length} ders takviminize eklenecek.`
              : `${who} onayladığında ders takviminize eklenecek.`,
          );
          router.back();
        },
      },
    );
  }

  const label = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`;

  if (rels.isLoading) return <Loading />;

  return (
    <Screen withTopInset={false}>
      {active.length === 0 ? (
        <Card>
          <Txt>
            Ders isteyebilmek için önce bir öğrenciniz veya hocanız olmalı. Öğrenciyi Öğrenciler sekmesinden davet edin; hocanızın kodunu
            Gelişimim sekmesinde girin.
          </Txt>
        </Card>
      ) : (
        <>
          <Card>
            <Txt bold>Kiminle?</Txt>
            <Wrap>
              {active.map((r) => {
                const person = r.myRole === 'trainer' ? r.student : r.trainer;
                return (
                  <Chip
                    key={r.id}
                    label={`${person.displayName} (${r.myRole === 'trainer' ? 'öğrenci' : 'hoca'})`}
                    selected={selectedRel?.id === r.id}
                    onPress={() => setRelationshipId(r.id)}
                  />
                );
              })}
            </Wrap>
          </Card>

          <Card>
            <Txt bold>Gün</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {days.map((d) => (
                <Chip
                  key={d.toISOString()}
                  label={isSameDay(d, now) ? 'Bugün' : formatDayShort(d)}
                  selected={isSameDay(d, day)}
                  disabled={dayClosed(d)}
                  onPress={() => {
                    setDay(d);
                    setSlot(null);
                  }}
                />
              ))}
            </ScrollView>
            <Txt muted size={13}>
              {formatDayLong(day)}
            </Txt>
          </Card>

          <Card>
            <Txt bold>Saat</Txt>
            {hours.length > 0 ? (
              <Txt muted size={13}>
                {dayRanges(hours, weekdayOf(day))
                  ? `Hocanın ${WEEKDAYS[weekdayOf(day) - 1]} çalışma saatleri: ${dayRanges(hours, weekdayOf(day))}`
                  : `Hocan ${WEEKDAYS[weekdayOf(day) - 1]} günleri çalışmıyor. Başka bir gün seçin.`}
              </Txt>
            ) : null}
            <Wrap>
              {slots.map((m) => (
                <Chip
                  key={m}
                  label={label(m)}
                  selected={slot === m}
                  disabled={isPastSlot(m) || outsideHours(m)}
                  onPress={() => setSlot(m)}
                />
              ))}
            </Wrap>
          </Card>

          <Card>
            <Txt bold>Süre</Txt>
            <Wrap>
              {DURATIONS.map((d) => (
                <Chip key={d} label={`${d} dk`} selected={duration === d} onPress={() => setDuration(d)} />
              ))}
            </Wrap>
          </Card>

          <Card>
            <Txt bold>Yer</Txt>
            <Wrap>
              {LOCATIONS.map((l) => (
                <Chip key={l.type} label={l.label} selected={locationType === l.type} onPress={() => setLocationType(l.type)} />
              ))}
            </Wrap>
            <Field
              value={locationText}
              onChangeText={setLocationText}
              placeholder={locationType === 'online' ? 'Görüşme linki' : locationType === 'gym' ? 'Salon / şube adı' : 'Adres veya not'}
            />
          </Card>

          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt bold>Her hafta tekrarla</Txt>
              <Switch value={repeat} onValueChange={setRepeat} />
            </Row>
            {repeat ? (
              <>
                <Wrap>
                  {REPEAT_OPTIONS.map((o) => (
                    <Chip key={o.label} label={o.label} selected={repeatWeeks === o.weeks} onPress={() => setRepeatWeeks(o.weeks)} />
                  ))}
                </Wrap>
                <Txt muted size={13}>
                  Her {formatDayLong(day).split(',')[0]} aynı saatte. Karşı taraf tek seferde tüm seriyi onaylar.
                </Txt>
              </>
            ) : null}
          </Card>

          <ErrorText error={create.error} />
          {!selectedRel ? <Txt color={c.warning}>Kiminle ders yapacağınızı seçin.</Txt> : null}
          <Button title="İstek gönder" disabled={!selectedRel || !slotOk} loading={create.isPending} onPress={submit} />
        </>
      )}
    </Screen>
  );
}
