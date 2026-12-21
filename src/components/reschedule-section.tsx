import { useState } from 'react';
import { Alert } from 'react-native';

import { errorMessage, type Session, useRelationshipAvailability, useReschedule, useRelationships, useTrainerBusy } from '@/lib/api';
import { daysBetween, formatDayLong, formatTime, startOfDay } from '@/lib/dates';

import { isSlotOpen, SlotPicker, slotStart } from './slot-picker';
import { Button, ErrorText, Txt } from './ui';

/** Ders saatini değiştirme formu: bekleyen istek doğrudan taşınır, onaylı derste karşı tarafa istek gider. */
export function RescheduleSection({ session: s, onClose }: { session: Session; onClose: () => void }) {
  const reschedule = useReschedule();
  const current = new Date(s.startsAt);
  const duration = Math.round((new Date(s.endsAt).getTime() - current.getTime()) / 60000);
  const [day, setDay] = useState(() => startOfDay(current));
  const [slot, setSlot] = useState<number | null>(null);
  const availability = useRelationshipAvailability(s.myRole === 'student' ? (s.relationshipId ?? undefined) : undefined);
  const hours = s.myRole === 'student' ? availability.data : undefined;
  const rel = useRelationships().data?.find((r) => r.id === s.relationshipId);
  // Bu dersin kendisi dolu sayılmaz; hocanın diğer dersleri seçilemez.
  const busy = useTrainerBusy(rel, 60, s.id).data;
  const start = slot === null ? null : slotStart(day, slot);
  const ok = slot !== null && isSlotOpen(day, slot, duration, hours, busy) && start!.getTime() !== current.getTime();
  const pending = s.status === 'requested';
  // Grup dersinde saat hemen değişir; öğrenciler yeni saat için yeniden onay verir.
  const direct = pending || !!s.isGroup;

  function save() {
    if (!start) return;
    reschedule.mutate(
      { id: s.id, startsAt: start.toISOString() },
      {
        onSuccess: () => {
          Alert.alert(
            direct ? 'Saat değiştirildi' : 'İstek gönderildi',
            s.isGroup
              ? 'Öğrencilerden yeni saat için yeniden onay istendi.'
              : pending
                ? 'Ders isteği yeni saatle onay bekliyor.'
                : 'Karşı taraf onaylayana kadar ders eski saatinde kalır.',
          );
          onClose();
        },
        onError: (e) => Alert.alert('Hata', errorMessage(e)),
      },
    );
  }

  return (
    <>
      <SlotPicker
        day={day}
        slot={slot}
        duration={duration}
        hours={hours}
        busy={busy}
        current={current}
        dayCount={Math.max(28, daysBetween(startOfDay(new Date()), startOfDay(current)) + 14)}
        onDayChange={(d) => {
          setDay(d);
          setSlot(null);
        }}
        onSlotChange={setSlot}
      />
      {pending && s.isSeriesRequest ? (
        <Txt muted size={13}>
          Bu bir seri isteği: serideki tüm dersler aynı şekilde taşınır.
        </Txt>
      ) : null}
      {!pending && s.seriesId ? (
        <Txt muted size={13}>
          Sadece bu dersin saati değişir.
        </Txt>
      ) : null}
      <ErrorText error={reschedule.error} />
      <Button
        title={start && ok ? `${formatDayLong(start)} ${formatTime(start)} olarak değiştir` : 'Yeni saati seçin'}
        disabled={!ok}
        loading={reschedule.isPending}
        onPress={save}
      />
      <Button variant="secondary" title="Vazgeç" onPress={onClose} />
    </>
  );
}
