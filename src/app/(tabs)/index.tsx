import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { RescheduleRequestCard } from '@/components/reschedule-request';
import { counterpartName, SessionRow } from '@/components/session-row';
import { Avatar, Button, Card, ErrorText, IconButton, Loading, Row, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
import { VerifyEmailBanner } from '@/components/verify-email-banner';
import { errorMessage, type Session, usePendingSessions, useRespondSession, useSessions } from '@/lib/api';
import { addDays, dayShortName, formatDayLong, formatTime, formatWeekRange, isSameDay, startOfDay, startOfWeek } from '@/lib/dates';
import { useRefreshOnFocus } from '@/lib/refresh';

export default function CalendarScreen() {
  useRefreshOnFocus();
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const weekStart = startOfWeek(selectedDay);
  const weekEnd = addDays(weekStart, 7);
  const week = useSessions(weekStart, weekEnd);
  const pending = usePendingSessions();
  const c = useColors();

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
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

      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="chevronLeft" accessibilityLabel="Önceki hafta" onPress={() => setSelectedDay(addDays(selectedDay, -7))} />
        <Txt bold>{formatWeekRange(weekStart)}</Txt>
        <IconButton icon="chevron" accessibilityLabel="Sonraki hafta" onPress={() => setSelectedDay(addDays(selectedDay, 7))} />
      </Row>

      <DayStrip days={days} selected={selectedDay} sessions={week.data ?? []} onSelect={setSelectedDay} />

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

/** Haftanın günleri yan yana; her günün altında o günün ders sayısı kadar nokta (en çok 3). */
function DayStrip({
  days,
  selected,
  sessions,
  onSelect,
}: {
  days: Date[];
  selected: Date;
  sessions: Session[];
  onSelect: (day: Date) => void;
}) {
  const c = useColors();
  const today = new Date();
  return (
    <Row style={{ gap: 4 }}>
      {days.map((day) => {
        const items = sessions.filter((s) => isSameDay(new Date(s.startsAt), day) && s.status !== 'cancelled' && s.status !== 'rejected');
        const needsAnswer = items.some((s) => s.canRespond || s.canRespondReschedule);
        const isSelected = isSameDay(day, selected);
        const isToday = isSameDay(day, today);
        const fg = isSelected || isToday ? c.primary : c.text;
        return (
          <Pressable
            key={day.toISOString()}
            onPress={() => onSelect(day)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${formatDayLong(day)}, ${items.length === 0 ? 'ders yok' : `${items.length} ders`}`}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingVertical: 8,
              borderRadius: 14,
              gap: 2,
              backgroundColor: isSelected ? c.primaryTint : c.card,
              borderWidth: 1.5,
              borderColor: isSelected ? c.primary : 'transparent',
            }}>
            <Txt size={12} color={isSelected ? c.primary : c.muted}>
              {dayShortName(day)}
            </Txt>
            <Txt bold size={17} color={fg}>
              {day.getDate()}
            </Txt>
            <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
              {items.slice(0, 3).map((s, i) => (
                <View
                  key={s.id}
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: needsAnswer && i === 0 ? c.warning : c.primary,
                  }}
                />
              ))}
            </View>
          </Pressable>
        );
      })}
    </Row>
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
