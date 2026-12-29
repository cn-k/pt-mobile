import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Alert } from '@/components/alert';
import { ContactActions, ContactLines } from '@/components/contact';
import { BusyTrainers, GymDay } from '@/components/gym-calendar';
import { TrainerPackagesCard } from '@/components/gym-packages';
import { CountTiles, MonthPicker } from '@/components/gym-stats';
import { StudentRow } from '@/components/gym-students';
import { Avatar, Button, Card, ErrorText, Loading, Row, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
import { WeekStrip } from '@/components/week-strip';
import { errorMessage, useClasses, useGymDetail, useGymSchedule, useGymStats, useGymStudents, useMe, useRemoveGymMember } from '@/lib/api';
import { addDays, currentMonth, formatDayLong, isSameDay, startOfDay, startOfWeek } from '@/lib/dates';

/** Öğrenci listesi ilk açılışta bu kadar satır gösterir. */
const FIRST_ROWS = 5;

/**
 * Yöneticinin hoca sayfası (salt okunur): aylık ders sayıları, haftalık programı ve salona görünen öğrencileri.
 * Sayılar yalnızca bu şubenindir; özel öğrencilerin dersleri sayılmaz, programda yalnızca dolu saat olarak görünür.
 */
export default function GymTrainerScreen() {
  const { id, gymId, month: initialMonth } = useLocalSearchParams<{ id: string; gymId: string; month?: string }>();
  const c = useColors();
  const [month, setMonth] = useState(initialMonth ?? currentMonth());
  const stats = useGymStats(gymId, month);
  const students = useGymStudents(gymId);
  const detail = useGymDetail(gymId).data;
  const packagesBy = detail?.packagesByTrainer?.[id];
  const contact = detail?.trainerContacts?.[id];
  const remove = useRemoveGymMember(gymId);
  const [allStudents, setAllStudents] = useState(false);

  const row = stats.data?.trainers.find((t) => t.trainer.id === id);
  // Ay değişirken hocanın adı ekranda kalsın.
  const [name, setName] = useState<string>();
  if (row && row.trainer.displayName !== name) setName(row.trainer.displayName);

  if (!name) {
    const missing = stats.data && !row;
    return (
      <Screen withTopInset={false}>
        {stats.error ? <ErrorText error={stats.error} /> : missing ? <Txt muted>Bu hoca artık salonda değil.</Txt> : <Loading />}
      </Screen>
    );
  }
  const own = (students.data ?? []).filter((s) => s.work.some((w) => w.trainer.id === id && w.linked !== false));
  const shown = allStudents ? own : own.slice(0, FIRST_ROWS);

  function confirmRemove() {
    Alert.alert('Salondan çıkar', `${name} salondan çıkarılacak. Kendi öğrencileri ve dersleri etkilenmez; salon artık onları görmez.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkar',
        style: 'destructive',
        onPress: () =>
          remove.mutate(
            { userId: id, role: 'trainer' },
            { onSuccess: () => router.back(), onError: (e) => Alert.alert('Çıkarılamadı', errorMessage(e)) },
          ),
      },
    ]);
  }

  return (
    <Screen
      withTopInset={false}
      refreshing={stats.isRefetching || students.isRefetching}
      onRefresh={() => {
        stats.refetch();
        students.refetch();
      }}>
      <Card>
        <Row style={{ gap: 12 }}>
          <Avatar name={name} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt bold size={20}>
              {name}
            </Txt>
            {students.data ? (
              <Txt muted size={14}>
                {own.length > 0 ? `${own.length} öğrencisi salona görünüyor` : 'Salona görünen öğrencisi yok'}
              </Txt>
            ) : null}
            {contact ? <ContactLines {...contact} /> : null}
          </View>
        </Row>
        {contact ? (
          <Row style={{ marginTop: 4 }}>
            <ContactActions {...contact} />
          </Row>
        ) : null}
      </Card>

      <MonthPicker month={month} onChange={setMonth} />
      <ErrorText error={stats.error} />
      {row ? <CountTiles counts={row.counts} /> : stats.isLoading ? <Loading /> : null}
      <Txt muted size={14}>
        Yapılmış dersler sayılır. Hocanın özel öğrencileri sayılara girmez.
      </Txt>

      <SectionTitle>Haftalık program</SectionTitle>
      <Schedule trainerId={id} />

      <SectionTitle>Öğrencileri</SectionTitle>
      <Card>
        <ErrorText error={students.error} />
        {students.isLoading ? <Loading /> : null}
        {students.data && own.length === 0 ? (
          <Txt muted size={14}>
            Hocanın öğrencisi de bu salonun üyesi olunca burada görünür.
          </Txt>
        ) : null}
        <View>
          {shown.map((s, i) => (
            <View key={s.student.id} style={{ borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.border }}>
              <StudentRow item={s} gymId={gymId} />
            </View>
          ))}
        </View>
        {own.length > FIRST_ROWS ? (
          <Button
            title={allStudents ? 'Daha az göster' : `Tümünü göster (${own.length})`}
            variant="secondary"
            onPress={() => setAllStudents(!allStudents)}
          />
        ) : null}
      </Card>

      {detail?.packagesBy && packagesBy ? (
        <TrainerPackagesCard gymId={gymId} trainerId={id} value={packagesBy} branch={detail.packagesBy} />
      ) : null}

      <Button title="Salondan çıkar" variant="danger" loading={remove.isPending} onPress={confirmRemove} />
    </Screen>
  );
}

/** Yönetilen bütün şubelerdeki programı; şube adı satırda yazar. */
function Schedule({ trainerId }: { trainerId: string }) {
  const c = useColors();
  const myId = useMe().data?.id;
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const weekStart = startOfWeek(day);
  const weekEnd = addDays(weekStart, 7);
  const classesQuery = useClasses(weekStart, weekEnd);
  const schedule = useGymSchedule(weekStart, weekEnd);

  const classes = (classesQuery.data ?? []).filter((g) => g.trainer.id === trainerId);
  const lessons = (schedule.data?.lessons ?? []).filter((l) => l.trainer.id === trainerId);
  const busy = (schedule.data?.busy ?? []).filter((b) => b.trainer.id === trainerId);
  const on = (d: Date) => (item: { startsAt: string }) => isSameDay(new Date(item.startsAt), d);
  const count = (d: Date) =>
    [...classes, ...lessons].filter((item) => item.status !== 'cancelled' && on(d)(item)).length + busy.filter(on(d)).length;

  return (
    <>
      <WeekStrip
        weekStart={weekStart}
        selected={day}
        onSelect={setDay}
        onPrevWeek={() => setDay(addDays(day, -7))}
        onNextWeek={() => setDay(addDays(day, 7))}
        marks={(d) => (
          <Txt bold size={12} color={c.primary}>
            {count(d) || ' '}
          </Txt>
        )}
        describe={(d) => `${formatDayLong(d)}, ${count(d) === 0 ? 'ders yok' : `${count(d)} ders`}`}
      />
      <ErrorText error={classesQuery.error ?? schedule.error} />
      {classesQuery.isLoading || schedule.isLoading ? (
        <Loading />
      ) : (
        <GymDay day={day} onToday={setDay} classes={classes.filter(on(day))} lessons={lessons.filter(on(day))} myId={myId} />
      )}
      <BusyTrainers title="Diğer dolu saatleri" busy={busy.filter(on(day))} myId={myId} />
    </>
  );
}
