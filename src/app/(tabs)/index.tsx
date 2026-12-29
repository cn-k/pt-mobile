import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { RescheduleRequestCard } from '@/components/reschedule-request';
import { counterpartName, SessionRow } from '@/components/session-row';
import { Avatar, Button, Card, ErrorText, IconButton, ListSkeleton, Row, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
import { VerifyEmailBanner } from '@/components/verify-email-banner';
import { WeekStrip } from '@/components/week-strip';
import {
  errorMessage,
  type Session,
  useAttendance,
  useDismissUnanswered,
  useIsTrainer,
  usePendingSessions,
  useRespondSession,
  useSessions,
  useUnansweredSessions,
} from '@/lib/api';
import { addDays, formatDayLong, formatTime, isSameDay, startOfDay, startOfWeek } from '@/lib/dates';
import { useRefreshOnFocus } from '@/lib/refresh';

export default function CalendarScreen() {
  useRefreshOnFocus();
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const weekStart = startOfWeek(selectedDay);
  const weekEnd = addDays(weekStart, 7);
  const week = useSessions(weekStart, weekEnd);
  const pending = usePendingSessions();
  const isTrainer = useIsTrainer();
  const unanswered = useUnansweredSessions(isTrainer);
  const c = useColors();

  const today = startOfDay(new Date());
  const isToday = isSameDay(selectedDay, today);
  const dayItems = (week.data ?? []).filter((s) => isSameDay(new Date(s.startsAt), selectedDay));

  return (
    <Screen
      title="Takvim"
      right={<IconButton icon="plus" label="Ders iste" accessibilityLabel="Ders iste" onPress={() => router.push('/session/new')} />}
      refreshing={week.isRefetching || pending.isRefetching}
      onRefresh={() => {
        week.refetch();
        pending.refetch();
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
        marks={(day) => <SessionDots day={day} sessions={week.data ?? []} />}
        describe={(day) => {
          const count = daySessions(week.data ?? [], day).length;
          return `${formatDayLong(day)}, ${count === 0 ? 'ders yok' : `${count} ders`}`;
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
              Ders yok
            </Txt>
          ) : (
            <View>
              {dayItems.map((s, i) => (
                <SessionRow key={s.id} session={s} first={i === 0} />
              ))}
            </View>
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

const daySessions = (sessions: Session[], day: Date) =>
  sessions.filter((s) => isSameDay(new Date(s.startsAt), day) && s.status !== 'cancelled' && s.status !== 'rejected');

/** Günün altında o günün ders sayısı kadar nokta (en çok 3); yanıt bekleyen varsa ilk nokta uyarı renginde. */
function SessionDots({ day, sessions }: { day: Date; sessions: Session[] }) {
  const c = useColors();
  const items = daySessions(sessions, day);
  const needsAnswer = items.some((s) => s.canRespond || s.canRespondReschedule);
  return (
    <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
      {items.slice(0, 3).map((s, i) => (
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
                Grup dersi daveti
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
