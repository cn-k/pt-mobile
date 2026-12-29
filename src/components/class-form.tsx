import { useState } from 'react';
import { Switch } from 'react-native';

import type { UserRef } from '@/lib/api';
import { addDays, dayShortName, daysBetween, startOfDay, startOfWeek, toLocalDateString } from '@/lib/dates';

import { isSlotOpen, SlotPicker, slotStart } from './slot-picker';
import { Button, Card, Chip, ErrorText, Field, Row, Txt, Wrap } from './ui';

const DURATIONS = [30, 60, 90, 120];
const MAX_CAPACITY = 100;
const PICKER_DAYS = 28;
const REPEAT_WEEKS: { label: string; weeks: number | null }[] = [
  { label: '4 hafta', weeks: 4 },
  { label: '8 hafta', weeks: 8 },
  { label: '12 hafta', weeks: 12 },
  { label: 'Süresiz', weeks: null },
];
const weekdayOf = (d: Date) => d.getDay() || 7;

export type ClassValues = {
  title: string;
  description: string;
  capacity: number;
  trainerId: string | null;
  startsAt: Date;
  durationMinutes: number;
};

/** Grup dersi ekleme ve düzenleme formu. `initial` düzenlemede doludur; `isNew` haftalık tekrar ve duyuru kartlarını gösterir. */
export function ClassForm({
  initial,
  trainers,
  defaultTrainerId,
  canPickTrainer,
  isNew,
  heading,
  submitTitle,
  submitting,
  error,
  onSubmit,
}: {
  initial?: ClassValues;
  trainers: UserRef[];
  defaultTrainerId: string | null;
  canPickTrainer: boolean;
  isNew?: boolean;
  heading?: string;
  submitTitle: string;
  submitting: boolean;
  error: unknown;
  onSubmit: (values: ClassValues & { trainerId: string; repeat?: { weekdays: number[]; until?: string }; announce: boolean }) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 10));
  const [picked, setPicked] = useState<string | null>(initial?.trainerId ?? null);
  const [day, setDay] = useState(() => startOfDay(initial?.startsAt ?? new Date()));
  const [slot, setSlot] = useState<number | null>(
    initial ? initial.startsAt.getHours() * 60 + initial.startsAt.getMinutes() : null,
  );
  const [duration, setDuration] = useState(initial?.durationMinutes ?? 60);
  const [announce, setAnnounce] = useState(true);
  const [repeat, setRepeat] = useState(false);
  const [extraDays, setExtraDays] = useState<number[]>([]);
  const [weeks, setWeeks] = useState<number | null>(null);
  // Uzaktaki bir ders düzenlenirken günü seçicide görünsün.
  const [dayCount] = useState(() => PICKER_DAYS + (initial ? Math.max(0, daysBetween(new Date(), initial.startsAt)) : 0));

  const trainerId = picked ?? defaultTrainerId;
  const seats = /^\d+$/.test(capacity) ? Number(capacity) : 0;
  const capacityOk = seats >= 1 && seats <= MAX_CAPACITY;
  const slotOk = slot !== null && isSlotOpen(day, slot, duration, undefined);
  const monday = startOfWeek(day);

  function submit() {
    if (!trainerId || slot === null) return;
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      capacity: seats,
      trainerId,
      startsAt: slotStart(day, slot),
      durationMinutes: duration,
      repeat:
        isNew && repeat
          ? {
              weekdays: [...new Set([weekdayOf(day), ...extraDays])],
              until: weeks === null ? undefined : toLocalDateString(addDays(day, weeks * 7 - 1)),
            }
          : undefined,
      announce,
    });
  }

  return (
    <>
      <Card>
        {heading ? <Txt bold>{heading}</Txt> : null}
        <Field label="Ders adı" value={title} onChangeText={setTitle} placeholder="Ör. Pilates" maxLength={80} />
        <Field
          label="Açıklama (isteğe bağlı)"
          value={description}
          onChangeText={setDescription}
          placeholder="Ör. Başlangıç seviyesi. Mat ve havlu getirin."
          multiline
          maxLength={1000}
          style={{ minHeight: 90, textAlignVertical: 'top' }}
        />
        <Field
          label="Kontenjan"
          value={capacity}
          onChangeText={setCapacity}
          keyboardType="number-pad"
          maxLength={3}
          error={capacity !== '' && !capacityOk ? `1 ile ${MAX_CAPACITY} arasında bir sayı gir` : null}
        />
        <Txt muted size={14}>
          Salonun üyeleri dersi ve açıklamasını görür, kendileri katılır. Üyeliğe dahildir, paketten hak düşmez.
        </Txt>
      </Card>

      {canPickTrainer ? (
        <Card>
          <Txt bold>Dersi kim verecek?</Txt>
          <Wrap>
            {trainers.map((t) => (
              <Chip key={t.id} label={t.displayName} selected={trainerId === t.id} onPress={() => setPicked(t.id)} />
            ))}
          </Wrap>
        </Card>
      ) : null}

      <SlotPicker
        day={day}
        slot={slot}
        duration={duration}
        dayCount={dayCount}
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

      {isNew ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt bold>Her hafta tekrarla</Txt>
            <Switch accessibilityLabel="Her hafta tekrarla" value={repeat} onValueChange={setRepeat} />
          </Row>
          {repeat ? (
            <>
              <Txt muted size={14}>
                Haftanın hangi günleri?
              </Txt>
              <Wrap>
                {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => {
                  const w = weekdayOf(d);
                  const first = w === weekdayOf(day);
                  const selected = first || extraDays.includes(w);
                  return (
                    <Chip
                      key={w}
                      label={dayShortName(d)}
                      selected={selected}
                      // İlk dersin günü her zaman seçilidir.
                      locked={first}
                      onPress={() => setExtraDays(selected ? extraDays.filter((x) => x !== w) : [...extraDays, w])}
                    />
                  );
                })}
              </Wrap>
              <Txt muted size={14}>
                Ne kadar sürsün?
              </Txt>
              <Wrap>
                {REPEAT_WEEKS.map((o) => (
                  <Chip key={o.label} label={o.label} selected={weeks === o.weeks} onPress={() => setWeeks(o.weeks)} />
                ))}
              </Wrap>
              <Txt muted size={14}>
                Seçilen günlerde aynı saatte eklenir. Üyeler her haftaya ayrı katılır.
              </Txt>
            </>
          ) : null}
        </Card>
      ) : null}

      {isNew ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt bold>Üyelere duyur</Txt>
            <Switch accessibilityLabel="Üyelere duyur" value={announce} onValueChange={setAnnounce} />
          </Row>
          <Txt muted size={14}>
            Şubenin bütün üyelerine {repeat ? 'tek bir ' : ''}bildirim gider.
          </Txt>
        </Card>
      ) : null}

      <ErrorText error={error} />
      <Button
        title={submitTitle}
        disabled={!title.trim() || !capacityOk || !trainerId || !slotOk}
        loading={submitting}
        onPress={submit}
      />
    </>
  );
}
