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
  const [picked, setPicked] = useState<string[]>(params.relationshipId ? [params.relationshipId] : []);
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [slot, setSlot] = useState<number | null>(null); // gün başından itibaren dakika
  const [duration, setDuration] = useState(60);
  const [locationType, setLocationType] = useState<LocationType>('gym');
  const [locationText, setLocationText] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [repeatWeeks, setRepeatWeeks] = useState<number | null>(8);

  const chosen = active.filter((r) => picked.includes(r.id));
  const selected = chosen.length > 0 ? chosen : active.length === 1 ? active : [];
  const selectedRel = selected[0];
  const isGroup = selected.length > 1;
  // Öğrenci sadece hocanın çalışma saatleri içinde ders isteyebilir; hoca her saate koyabilir.
  const isStudent = selectedRel?.myRole === 'student';
  const availability = useRelationshipAvailability(isStudent ? selectedRel?.id : undefined);
  const hours = isStudent ? availability.data : undefined;
  const slotOk = slot !== null && isSlotOpen(day, slot, duration, hours);

  /** Hoca birden fazla öğrenci seçebilir (grup dersi); hoca seçimi her zaman tektir. */
  function toggle(id: string) {
    const rel = active.find((r) => r.id === id)!;
    const current = selected.map((r) => r.id);
    if (current.includes(id)) return setPicked(current.filter((x) => x !== id));
    const canJoin = rel.myRole === 'trainer' && selected.every((r) => r.myRole === 'trainer');
    setPicked(canJoin ? [...current, id] : [id]);
  }

  function submit() {
    if (!selectedRel || slot === null) return;
    const start = slotStart(day, slot);
    const repeating = repeat && !isGroup;
    const repeatUntil = repeating && repeatWeeks !== null ? toLocalDateString(addDays(start, (repeatWeeks - 1) * 7)) : undefined;
    create.mutate(
      {
        ...(isGroup ? { relationshipIds: selected.map((r) => r.id) } : { relationshipId: selectedRel.id }),
        startsAt: start.toISOString(),
        durationMinutes: duration,
        location: { type: locationType, text: locationText.trim() || undefined },
        repeatWeekly: repeating,
        repeatUntil,
      },
      {
        onSuccess: (sessions) => {
          const who = selectedRel.myRole === 'trainer' ? selectedRel.student.displayName : selectedRel.trainer.displayName;
          if (isGroup) {
            Alert.alert('Grup dersi eklendi', `${selected.length} öğrenciye haber verildi.`);
            router.back();
            return;
          }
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
            Özetim sekmesinde girin.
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
                    selected={selected.some((x) => x.id === r.id)}
                    onPress={() => toggle(r.id)}
                  />
                );
              })}
            </Wrap>
            {active.filter((r) => r.myRole === 'trainer').length > 1 ? (
              <Txt muted size={13}>
                {isGroup
                  ? `Grup dersi: ${selected.length} öğrenci. Onay beklemeden takvime eklenir, her birinin paketinden 1 hak düşer.`
                  : 'Grup dersi için birden fazla öğrenci seçin.'}
              </Txt>
            ) : null}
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

          {isGroup ? null : (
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
          )}

          <ErrorText error={create.error} />
          {!selectedRel ? <Txt color={c.warning}>Kiminle ders yapacağınızı seçin.</Txt> : null}
          <Button title={isGroup ? 'Grup dersini ekle' : 'İstek gönder'} disabled={!selectedRel || !slotOk} loading={create.isPending} onPress={submit} />
        </>
      )}
    </Screen>
  );
}
