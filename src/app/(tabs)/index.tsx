import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Alert } from '@/components/alert';
import { ClassRow } from '@/components/class-row';
import { GymCalendar } from '@/components/gym-calendar';
import { PersonalRow } from '@/components/personal-row';
import { RescheduleRequestCard } from '@/components/reschedule-request';
import { counterpartName, SessionRow } from '@/components/session-row';
import { TabScreen } from '@/components/tab-screen';
import { Avatar, Button, Card, ErrorText, IconButton, ListSkeleton, Row, SectionTitle, Txt, useColors } from '@/components/ui';
import { VerifyEmailBanner } from '@/components/verify-email-banner';
import { WeekStrip } from '@/components/week-strip';
import {
  errorMessage,
  type GymClass,
  type Session,
  useAttendance,
  useClasses,
  useDismissUnanswered,
  useGyms,
  useIsTrainer,
  usePendingSessions,
  type PersonalWorkout,
  usePersonalWorkouts,
  useRelationships,
  useRespondSession,
  useSessions,
  useStaffGyms,
  useUnansweredSessions,
} from '@/lib/api';
import { addDays, formatDayLong, formatTime, isSameDay, startOfDay, startOfWeek, toLocalDateString } from '@/lib/dates';
import { useProfileMode } from '@/lib/profile-mode';
import { useRefreshOnFocus } from '@/lib/refresh';

/** Yönetici profilinde salonun takvimi, diğer herkeste kişinin kendi takvimi. */
export default function CalendarScreen() {
  useRefreshOnFocus();
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const { mode, teaches, managed } = useProfileMode();
  // İki profili olan yönetici hangisinde olduğunu görür; geçiş yalnızca Profil'dedir.
  const tag = mode === null || !teaches ? undefined : mode === 'manager' ? 'Yönetici' : 'Hoca';
  return mode === 'manager' ? (
    <GymCalendar gyms={managed} day={selectedDay} onDay={setSelectedDay} tag={tag} />
  ) : (
    <MyCalendar selectedDay={selectedDay} setSelectedDay={setSelectedDay} tag={tag} />
  );
}

function MyCalendar({
  selectedDay,
  setSelectedDay,
  tag,
}: {
  selectedDay: Date;
  setSelectedDay: (day: Date) => void;
  tag?: string;
}) {
  const weekStart = startOfWeek(selectedDay);
  const weekEnd = addDays(weekStart, 7);
  const week = useSessions(weekStart, weekEnd);
  const classesQuery = useClasses(weekStart, weekEnd);
  // Yalnızca yönettiği salonların dersleri yönetici profilindedir.
  const ownGyms = (useGyms().data ?? []).filter((g) => g.roles.some((r) => r !== 'manager')).map((g) => g.id);
  const classes = (classesQuery.data ?? []).filter((g) => isMine(g) || ownGyms.includes(g.gym.id));
  const pending = usePendingSessions();
  const isTrainer = useIsTrainer();
  const unanswered = useUnansweredSessions(isTrainer);
  const canAddClass = useStaffGyms().some((g) => g.roles.includes('trainer'));
  const c = useColors();
  // Kendi antrenmanını öğrenci (hocası olmasa da) ve kendisi de öğrenci olan hoca ekler.
  const hasTrainer = useRelationships().data?.some((r) => r.myRole === 'student' && r.status === 'active') ?? false;
  const canAddPersonal = !isTrainer || hasTrainer;
  const personalQuery = usePersonalWorkouts(weekStart, weekEnd, canAddPersonal);
  const personal = personalQuery.data ?? [];

  const today = startOfDay(new Date());
  const isToday = isSameDay(selectedDay, today);
  // Verdiğim ve katıldığım grup dersleri kendi derslerimin arasında, salonun diğer dersleri ayrı kartta durur.
  const myClasses = classes.filter(isMine);
  const onDay = (item: { startsAt: string }) => isSameDay(new Date(item.startsAt), selectedDay);
  const dayItems = [
    ...(week.data ?? []).filter(onDay).map((session) => ({ startsAt: session.startsAt, session, gymClass: null, workout: null })),
    ...myClasses.filter(onDay).map((gymClass) => ({ startsAt: gymClass.startsAt, session: null, gymClass, workout: null })),
    ...personal.filter(onDay).map((workout) => ({ startsAt: workout.startsAt, session: null, gymClass: null, workout })),
  ].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const gymClasses = classes.filter((g) => !isMine(g) && onDay(g));

  return (
    <TabScreen
      title="Takvim"
      tag={tag}
      right={
        canAddClass || (canAddPersonal && (isTrainer || hasTrainer)) ? (
          <IconButton
            icon="plus"
            label={canAddPersonal ? 'Ekle' : 'Ders ekle'}
            accessibilityLabel={canAddPersonal ? 'Ders ya da antrenman ekle' : 'Ders ekle'}
            onPress={() => chooseWhatToAdd({ day: selectedDay, isTrainer, canAddClass, canAddPersonal })}
          />
        ) : canAddPersonal ? (
          <IconButton icon="plus" label="Antrenman ekle" accessibilityLabel="Antrenman ekle" onPress={() => addPersonal(selectedDay)} />
        ) : (
          <IconButton icon="plus" label="Ders iste" accessibilityLabel="Ders iste" onPress={() => router.push('/session/new')} />
        )
      }
      refreshing={week.isRefetching || pending.isRefetching}
      onRefresh={() => {
        week.refetch();
        pending.refetch();
        if (classesQuery.isEnabled) classesQuery.refetch();
        if (canAddPersonal) personalQuery.refetch();
      }}>
      <VerifyEmailBanner />
      <PendingRequests sessions={pending.data ?? []} />
      <UnansweredRequests sessions={unanswered.data ?? []} />

      <WeekStrip
        weekStart={weekStart}
        selected={selectedDay}
        onSelect={setSelectedDay}
        onPrevWeek={() => setSelectedDay(addDays(selectedDay, -7))}
        onNextWeek={() => setSelectedDay(addDays(selectedDay, 7))}
        marks={(day) => <SessionDots day={day} sessions={week.data ?? []} classes={classes} personal={personal} />}
        describe={(day) => {
          const count = daySessions(week.data ?? [], day).length + dayClasses(myClasses, day).length;
          const others = dayClasses(classes, day).filter((g) => !isMine(g)).length;
          const own = personal.filter((w) => isSameDay(new Date(w.startsAt), day)).length;
          return `${formatDayLong(day)}, ${count === 0 ? 'ders yok' : `${count} ders`}${own > 0 ? `, ${own} antrenman` : ''}${others > 0 ? `, salonda ${others} grup dersi` : ''}`;
        }}
      />

      {week.isLoading ? <ListSkeleton /> : null}
      {week.error ? <ErrorText error={week.error} /> : null}

      {week.data ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt bold color={isToday ? c.primary : undefined}>
              {formatDayLong(selectedDay)}
              {isToday ? ' · Bugün' : ''}
            </Txt>
            {!isToday ? (
              <Pressable onPress={() => setSelectedDay(today)} hitSlop={8}>
                <Txt size={14} color={c.primary}>
                  Bugün
                </Txt>
              </Pressable>
            ) : null}
          </Row>
          {dayItems.length === 0 ? (
            <Txt muted size={13}>
              {canAddPersonal ? 'Ders ya da antrenman yok' : 'Ders yok'}
            </Txt>
          ) : (
            <View>
              {dayItems.map((item, i) =>
                item.session ? (
                  <SessionRow key={item.session.id} session={item.session} first={i === 0} />
                ) : item.workout ? (
                  <PersonalRow key={item.workout.id} workout={item.workout} first={i === 0} />
                ) : (
                  <ClassRow key={item.gymClass!.id} gymClass={item.gymClass!} first={i === 0} />
                ),
              )}
            </View>
          )}
        </Card>
      ) : null}

      {gymClasses.length > 0 ? (
        <>
          <SectionTitle>Salondaki grup dersleri</SectionTitle>
          <Card>
            <View>
              {gymClasses.map((g, i) => (
                <ClassRow key={g.id} gymClass={g} first={i === 0} />
              ))}
            </View>
          </Card>
        </>
      ) : null}
    </TabScreen>
  );
}

const addPersonal = (day: Date) => router.push({ pathname: '/personal/new', params: { date: toLocalDateString(day) } });

/** Salonun hocası iki tür ders ekleyebilir; öğrenci hocasından ders ister ya da kendi antrenmanını ekler. */
function chooseWhatToAdd({
  day,
  isTrainer,
  canAddClass,
  canAddPersonal,
}: {
  day: Date;
  isTrainer: boolean;
  canAddClass: boolean;
  canAddPersonal: boolean;
}) {
  const message = [
    canAddClass ? 'Öğrencilerini sen seçersin, onlar onaylar. Grup dersine salonun üyeleri kontenjan dolana kadar kendileri katılır.' : null,
    canAddPersonal ? 'Kendi antrenmanın hocandan bağımsızdır; onay istemez, paketinden hak düşmez.' : null,
  ];
  Alert.alert('Ne eklemek istersin?', message.filter(Boolean).join('\n\n'), [
    { text: canAddClass ? 'Öğrencilerimle ders' : isTrainer ? 'Ders' : 'Hocamla ders', onPress: () => router.push('/session/new') },
    ...(canAddClass ? [{ text: 'Grup dersi', onPress: () => router.push('/class/new') }] : []),
    ...(canAddPersonal ? [{ text: 'Kendi antrenmanım', onPress: () => addPersonal(day) }] : []),
    { text: 'Vazgeç', style: 'cancel' as const },
  ]);
}

const isMine = (g: GymClass) => g.isTrainer || g.myStatus !== null;

const dayClasses = (classes: GymClass[], day: Date) =>
  classes.filter((g) => isSameDay(new Date(g.startsAt), day) && g.status !== 'cancelled');

const daySessions = (sessions: Session[], day: Date) =>
  sessions.filter((s) => isSameDay(new Date(s.startsAt), day) && s.status !== 'cancelled' && s.status !== 'rejected');

/**
 * Günün altında o günün ders ve kendi antrenmanı sayısı kadar nokta (en çok 3); yanıt bekleyen varsa ilk nokta uyarı renginde.
 * Kendi dersi olmayan günde salonun grup dersi varsa tek soluk nokta.
 */
function SessionDots({ day, sessions, classes, personal }: { day: Date; sessions: Session[]; classes: GymClass[]; personal: PersonalWorkout[] }) {
  const c = useColors();
  const items = daySessions(sessions, day);
  const gymClasses = dayClasses(classes, day);
  const mine = [...items, ...gymClasses.filter(isMine), ...personal.filter((w) => isSameDay(new Date(w.startsAt), day))];
  const needsAnswer = items.some((s) => s.canRespond || s.canRespondReschedule);
  return (
    <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
      {mine.length === 0 && gymClasses.length > 0 ? (
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.muted }} />
      ) : null}
      {mine.slice(0, 3).map((s, i) => (
        <View
          key={s.id}
          style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: needsAnswer && i === 0 ? c.warning : c.primary }}
        />
      ))}
    </View>
  );
}

/**
 * Hocanın yanıtlamadığı ve saati geçen istekler (son 30 gün). Ders yapıldıysa işaretlenir; yapılmadıysa listeden kaldırılır
 * (ders takvimde "Süresi doldu" olarak durur).
 */
function UnansweredRequests({ sessions }: { sessions: Session[] }) {
  const attendance = useAttendance();
  const dismiss = useDismissUnanswered();
  const c = useColors();
  if (sessions.length === 0) return null;
  const busy = attendance.isPending || dismiss.isPending;
  return (
    <View style={{ gap: 10 }}>
      <SectionTitle>Yanıtsız kalanlar</SectionTitle>
      <Txt muted size={13}>
        Bu isteklere zamanında yanıt vermedin. Ders yapıldıysa işaretle; yapılmadıysa kaldır.
      </Txt>
      {sessions.map((s) => (
        <Card key={s.id} style={{ borderLeftWidth: 4, borderLeftColor: c.muted }}>
          <Row style={{ gap: 12 }}>
            <Avatar name={counterpartName(s)} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt bold>{counterpartName(s)}</Txt>
              <Txt muted size={13}>
                {formatDayLong(s.startsAt)}, {formatTime(s.startsAt)}-{formatTime(s.endsAt)}
              </Txt>
            </View>
          </Row>
          <Row>
            <View style={{ flex: 1 }}>
              <Button
                small
                variant="success"
                icon="check"
                title="Ders yapıldı"
                disabled={busy}
                onPress={() =>
                  Alert.alert('Ders yapıldı mı?', 'Ders geçmişe işlenir, paketten 1 hak düşer ve öğrenciye haber verilir.', [
                    { text: 'Vazgeç', style: 'cancel' },
                    {
                      text: 'Yapıldı',
                      onPress: () =>
                        attendance.mutate({ id: s.id, attended: true }, { onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
                    },
                  ])
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                small
                variant="secondary"
                icon="xmark"
                title="Kaldır"
                disabled={busy}
                onPress={() => dismiss.mutate(s.id, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })}
              />
            </View>
          </Row>
        </Card>
      ))}
    </View>
  );
}

/** Yanıt bekleyen istekler. Bir serinin istekleri tek kart olarak gösterilir. */
function PendingRequests({ sessions }: { sessions: Session[] }) {
  const respond = useRespondSession();
  const c = useColors();
  const [error, setError] = useState<string | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, Session[]>();
    for (const s of sessions) {
      const key = s.isSeriesRequest && s.seriesId ? s.seriesId : s.id;
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.values()];
  }, [sessions]);

  if (groups.length === 0) return null;

  return (
    <View style={{ gap: 10 }}>
      <SectionTitle>Onayınızı bekleyen istekler</SectionTitle>
      {error ? <Txt color={c.danger}>{error}</Txt> : null}
      {groups.map((group) => {
        const first = group[0];
        if (first.canRespondReschedule) return <RescheduleRequestCard key={first.id} session={first} showPerson />;
        const isSeries = first.isSeriesRequest;
        return (
          <Card key={first.id} style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
            <Row style={{ gap: 12 }}>
              <Avatar name={counterpartName(first)} size={40} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt bold>{counterpartName(first)}</Txt>
                <Txt muted size={13}>
                  {formatDayLong(first.startsAt)}, {formatTime(first.startsAt)}-{formatTime(first.endsAt)}
                </Txt>
              </View>
            </Row>
            {isSeries ? (
              <Txt muted size={13}>
                Her hafta tekrarlayan ders ({group.length} ders görünüyor). Yanıtınız tüm seriye uygulanır.
              </Txt>
            ) : null}
            {first.isGroup ? (
              <Txt muted size={13}>
                Ortak ders daveti
              </Txt>
            ) : null}
            {first.location.text ? (
              <Txt muted size={13}>
                {first.location.text}
              </Txt>
            ) : null}
            <Row>
              <View style={{ flex: 1 }}>
                <Button
                  small
                  variant="success"
                  icon="check"
                  title="Kabul et"
                  loading={respond.isPending && respond.variables?.id === first.id && respond.variables.accept}
                  onPress={() => {
                    setError(null);
                    respond.mutate({ id: first.id, accept: true, startsAt: first.startsAt }, { onError: (e) => setError(errorMessage(e)) });
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  small
                  variant="secondary"
                  icon="xmark"
                  title="Reddet"
                  onPress={() => {
                    setError(null);
                    respond.mutate({ id: first.id, accept: false, startsAt: first.startsAt }, { onError: (e) => setError(errorMessage(e)) });
                  }}
                />
              </View>
            </Row>
          </Card>
        );
      })}
    </View>
  );
}
