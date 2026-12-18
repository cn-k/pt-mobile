import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch } from 'react-native';

import { isSlotOpen, SlotPicker, slotStart } from '@/components/slot-picker';
import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt, useColors, Wrap } from '@/components/ui';
import { type LocationType, useCreateSession, useRelationshipAvailability, useRelationships } from '@/lib/api';
import { addDays, formatDayLong, startOfDay, toLocalDateString } from '@/lib/dates';

const DURATIONS = [30, 60, 90, 120];
const REPEAT_OPTIONS: { label: string; weeks: number | null }[] = [
  { label: '4 hafta', weeks: 4 },
  { label: '8 hafta', weeks: 8 },
  { label: '12 hafta', weeks: 12 },
  { label: 'Süresiz', weeks: null },
];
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

  const selectedRel = active.find((r) => r.id === relationshipId) ?? (active.length === 1 ? active[0] : undefined);
  // Öğrenci sadece hocanın çalışma saatleri içinde ders isteyebilir; hoca her saate koyabilir.
  const isStudent = selectedRel?.myRole === 'student';
  const availability = useRelationshipAvailability(isStudent ? selectedRel?.id : undefined);
  const hours = isStudent ? (availability.data?.slots ?? []) : [];
  const slotOk = slot !== null && isSlotOpen(day, slot, duration, hours);

  function submit() {
    if (!selectedRel || slot === null) return;
    const start = slotStart(day, slot);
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

          <SlotPicker
            day={day}
            slot={slot}
            duration={duration}
            hours={hours}
            onDayChange={(d) => {
              setDay(d);
              setSlot(null);
            }}
            onSlotChange={setSlot}
          />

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
