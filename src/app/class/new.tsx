import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { isSlotOpen, SlotPicker, slotStart } from '@/components/slot-picker';
import { Button, Card, Chip, ErrorText, Field, Loading, Screen, Txt, Wrap } from '@/components/ui';
import { useCreateClass, useGymDetail, useGyms, useMe, useStaffGyms } from '@/lib/api';
import { startOfDay } from '@/lib/dates';
import { useProfileMode } from '@/lib/profile-mode';

const DURATIONS = [30, 60, 90, 120];
const MAX_CAPACITY = 100;

/**
 * Salona kontenjanlı grup dersi ekleme. Hoca kendi adına, yönetici salondaki bir hoca adına açar.
 * Salon ekranından `gymId` ile, Takvim'den onsuz açılır; birden fazla şubesi olan burada seçer.
 */
export default function NewClassScreen() {
  const params = useLocalSearchParams<{ gymId?: string }>();
  const gyms = useGyms();
  const { mode } = useProfileMode();
  // Yönetici hesabında profile göre: yönetici yönettiği şubelere, hoca ders verdiği şubelere ekler.
  const staffGyms = useStaffGyms().filter((g) => mode === null || g.roles.includes(mode));
  const [pickedGym, setPickedGym] = useState<string | null>(null);
  const gymId = pickedGym ?? params.gymId ?? (staffGyms.length === 1 ? staffGyms[0].id : undefined);
  const detail = useGymDetail(gymId);
  const me = useMe();
  const create = useCreateClass();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [capacity, setCapacity] = useState('10');
  const [picked, setPicked] = useState<string | null>(null);
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [slot, setSlot] = useState<number | null>(null);
  const [duration, setDuration] = useState(60);

  const branchPicker =
    staffGyms.length > 1 ? (
      <Card>
        <Txt bold>Şube</Txt>
        <Wrap>
          {staffGyms.map((g) => (
            <Chip
              key={g.id}
              label={g.name}
              selected={gymId === g.id}
              onPress={() => {
                setPickedGym(g.id);
                setPicked(null);
              }}
            />
          ))}
        </Wrap>
      </Card>
    ) : null;

  if (gyms.isLoading || me.isLoading) return <Loading />;
  if (!gymId || !detail.data) {
    return (
      <Screen withTopInset={false}>
        {branchPicker}
        {detail.isLoading ? <Loading /> : <ErrorText error={gyms.error ?? detail.error} />}
      </Screen>
    );
  }

  const { gym, trainers } = detail.data;
  const isManager = gym.roles.includes('manager') && mode !== 'trainer';
  const mine = trainers.find((t) => t.id === me.data?.id)?.id ?? null;
  const trainerId = picked ?? mine ?? (trainers.length === 1 ? trainers[0].id : null);
  const seats = /^\d+$/.test(capacity) ? Number(capacity) : 0;
  const capacityOk = seats >= 1 && seats <= MAX_CAPACITY;
  const slotOk = slot !== null && isSlotOpen(day, slot, duration, undefined);

  function submit() {
    if (!gymId || !trainerId || slot === null) return;
    create.mutate(
      {
        gymId,
        title: title.trim(),
        description: description.trim() || undefined,
        capacity: seats,
        trainerId,
        startsAt: slotStart(day, slot).toISOString(),
        durationMinutes: duration,
      },
      { onSuccess: () => router.back() },
    );
  }

  if (trainers.length === 0) {
    return (
      <Screen withTopInset={false}>
        {branchPicker}
        <Card>
          <Txt>Grup dersi eklemek için önce salona bir hoca davet et.</Txt>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen withTopInset={false}>
      {branchPicker}
      <Card>
        {branchPicker ? null : <Txt bold>{gym.name}</Txt>}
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

      {isManager ? (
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

      <ErrorText error={create.error} />
      <Button
        title="Grup dersini ekle"
        disabled={!title.trim() || !capacityOk || !trainerId || !slotOk}
        loading={create.isPending}
        onPress={submit}
      />
    </Screen>
  );
}
