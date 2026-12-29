import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Alert } from '@/components/alert';
import { ClassRow } from '@/components/class-row';
import { GymCalendar } from '@/components/gym-calendar';
import { ProfileSwitch } from '@/components/profile-switch';
import { RescheduleRequestCard } from '@/components/reschedule-request';
import { counterpartName, SessionRow } from '@/components/session-row';
import { Avatar, Button, Card, ErrorText, IconButton, Loading, Row, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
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
  useRespondSession,
  useSessions,
  useStaffGyms,
  useUnansweredSessions,
} from '@/lib/api';
import { addDays, formatDayLong, formatTime, isSameDay, startOfDay, startOfWeek } from '@/lib/dates';
import { setProfileMode, useProfileMode } from '@/lib/profile-mode';
import { useRefreshOnFocus } from '@/lib/refresh';

/** Yönetici profilinde salonun takvimi, diğer herkeste kişinin kendi takvimi. */
export default function CalendarScreen() {
  useRefreshOnFocus();
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const { mode, managed } = useProfileMode();
  return mode === 'manager' ? (
    <GymCalendar
      gyms={managed}
      day={selectedDay}
      onDay={setSelectedDay}
      top={
        <>
          <ProfileSwitch />
          <TrainerRequestsNotice />
        </>
      }
    />
  ) : (
    <MyCalendar selectedDay={selectedDay} setSelectedDay={setSelectedDay} />
  );
}

/** Yönetici profilindeyken hoca profilinde yanıt bekleyen istekler gözden kaçmasın. */
function TrainerRequestsNotice() {
  const c = useColors();
  const { teaches } = useProfileMode();
  const pending = usePendingSessions().data ?? [];
  const count = new Set(pending.map((s) => (s.isSeriesRequest && s.seriesId ? s.seriesId : s.id))).size;
  if (!teaches || count === 0) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => setProfileMode('trainer')}>
      <Card style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt style={{ flex: 1 }}>Hoca profilinde yanıtını bekleyen {count} istek var</Txt>
          <Txt bold color={c.primary}>
            Gör
          </Txt>
        </Row>
      </Card>
    </Pressable>
  );
}

function MyCalendar({
  selectedDay,
  setSelectedDay,
}: {
  selectedDay: Date;
  setSelectedDay: (day: Date) => void;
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

  const today = startOfDay(new Date());
  const isToday = isSameDay(selectedDay, today);
  // Verdiğim ve katıldığım grup dersleri kendi derslerimin arasında, salonun diğer dersleri ayrı kartta durur.
  const myClasses = classes.filter(isMine);
  const onDay = (item: { startsAt: string }) => isSameDay(new Date(item.startsAt), selectedDay);
  const dayItems = [
    ...(week.data ?? []).filter(onDay).map((session) => ({ startsAt: session.startsAt, session, gymClass: null })),
    ...myClasses.filter(onDay).map((gymClass) => ({ startsAt: gymClass.startsAt, session: null, gymClass })),
  ].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const gymClasses = classes.filter((g) => !isMine(g) && onDay(g));

  return (
    <Screen
      title="Takvim"
      right={
        canAddClass ? (
          <IconButton icon="plus" label="Ders ekle" accessibilityLabel="Ders ekle" onPress={chooseLessonType} />
        ) : (
          <IconButton icon="plus" label="Ders iste" accessibilityLabel="Ders iste" onPress={() => router.push('/session/new')} />
        )
      }
      refreshing={week.isRefetching || pending.isRefetching}
      onRefresh={() => {
        week.refetch();
        pending.refetch();
        if (classesQuery.isEnabled) classesQuery.refetch();
      }}>
      <VerifyEmailBanner />
      <ProfileSwitch />
      <PendingRequests sessions={pending.data ?? []} />
      <UnansweredRequests sessions={unanswered.data ?? []} />

      <WeekStrip
        weekStart={weekStart}
        selected={selectedDay}
        onSelect={setSelectedDay}
        onPrevWeek={() => setSelectedDay(addDays(selectedDay, -7))}
        onNextWeek={() => setSelectedDay(addDays(selectedDay, 7))}
        marks={(day) => <SessionDots day={day} sessions={week.data ?? []} classes={classes} />}
        describe={(day) => {
          const count = daySessions(week.data ?? [], day).length + dayClasses(myClasses, day).length;
          const others = dayClasses(classes, day).filter((g) => !isMine(g)).length;
          return `${formatDayLong(day)}, ${count === 0 ? 'ders yok' : `${count} ders`}${others > 0 ? `, salonda ${others} grup dersi` : ''}`;
        }}
      />

      {week.isLoading ? <Loading /> : null}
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
              Ders yok
            </Txt>
          ) : (
            <View>
              {dayItems.map((item, i) =>
                item.session ? (
                  <SessionRow key={item.session.id} session={item.session} first={i === 0} />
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
    </Screen>
  );
}

/** Salonun hocası ve yöneticisi iki tür ders ekleyebilir. */
function chooseLessonType() {
  Alert.alert('Ne eklemek istersin?', 'Öğrencilerini sen seçersin, onlar onaylar. Grup dersine salonun üyeleri kontenjan dolana kadar kendileri katılır.', [
    { text: 'Öğrencilerimle ders', onPress: () => router.push('/session/new') },
    { text: 'Grup dersi', onPress: () => router.push('/class/new') },
    { text: 'Vazgeç', style: 'cancel' },
  ]);
}

const isMine = (g: GymClass) => g.isTrainer || g.myStatus !== null;

const dayClasses = (classes: GymClass[], day: Date) =>
  classes.filter((g) => isSameDay(new Date(g.startsAt), day) && g.status !== 'cancelled');

const daySessions = (sessions: Session[], day: Date) =>
  sessions.filter((s) => isSameDay(new Date(s.startsAt), day) && s.status !== 'cancelled' && s.status !== 'rejected');

/**
 * Günün altında o günün ders sayısı kadar nokta (en çok 3); yanıt bekleyen varsa ilk nokta uyarı renginde.
 * Kendi dersi olmayan günde salonun grup dersi varsa tek soluk nokta.
 */
function SessionDots({ day, sessions, classes }: { day: Date; sessions: Session[]; classes: GymClass[] }) {
  const c = useColors();
  const items = daySessions(sessions, day);
  const gymClasses = dayClasses(classes, day);
  const mine = [...items, ...gymClasses.filter(isMine)];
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
                  attendance.mutate({ id: s.id, attended: true }, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })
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
