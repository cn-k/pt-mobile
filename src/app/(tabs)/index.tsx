import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { counterpartName, SessionRow } from '@/components/session-row';
import { Button, Card, ErrorText, Loading, Row, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
import { errorMessage, type Session, usePendingSessions, useRespondSession, useSessions } from '@/lib/api';
import { addDays, formatDayLong, formatTime, formatWeekRange, isSameDay, startOfWeek } from '@/lib/dates';

export default function CalendarScreen() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const weekEnd = addDays(weekStart, 7);
  const week = useSessions(weekStart, weekEnd);
  const pending = usePendingSessions();
  const c = useColors();

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const isThisWeek = isSameDay(weekStart, startOfWeek(new Date()));

  return (
    <Screen
      title="Takvim"
      right={<Button small title="+ Ders iste" onPress={() => router.push('/session/new')} />}
      refreshing={week.isRefetching || pending.isRefetching}
      onRefresh={() => {
        week.refetch();
        pending.refetch();
      }}>
      <PendingRequests sessions={pending.data ?? []} />

      <Row style={{ justifyContent: 'space-between' }}>
        <Button small variant="secondary" title="‹ Önceki" onPress={() => setWeekStart(addDays(weekStart, -7))} />
        <Txt bold>{formatWeekRange(weekStart)}</Txt>
        <Button small variant="secondary" title="Sonraki ›" onPress={() => setWeekStart(addDays(weekStart, 7))} />
      </Row>
      {!isThisWeek ? (
        <Button small variant="secondary" title="Bu haftaya dön" onPress={() => setWeekStart(startOfWeek(new Date()))} />
      ) : null}

      {week.isLoading ? <Loading /> : null}
      {week.error ? <ErrorText error={week.error} /> : null}

      {week.data
        ? days.map((day) => {
            const items = week.data.filter((s) => isSameDay(new Date(s.startsAt), day));
            const today = isSameDay(day, new Date());
            return (
              <Card key={day.toISOString()}>
                <Txt bold color={today ? c.primary : undefined}>
                  {formatDayLong(day)}
                  {today ? ' · Bugün' : ''}
                </Txt>
                {items.length === 0 ? (
                  <Txt muted size={13}>
                    Ders yok
                  </Txt>
                ) : (
                  items.map((s) => <SessionRow key={s.id} session={s} />)
                )}
              </Card>
            );
          })
        : null}
    </Screen>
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
        const isSeries = first.isSeriesRequest;
        return (
          <Card key={first.id}>
            <Txt bold>{counterpartName(first)}</Txt>
            <Txt>
              {formatDayLong(first.startsAt)}, {formatTime(first.startsAt)}-{formatTime(first.endsAt)}
            </Txt>
            {isSeries ? (
              <Txt muted size={13}>
                Her hafta tekrarlayan ders ({group.length} ders görünüyor). Yanıtınız tüm seriye uygulanır.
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
                  title="Kabul et"
                  loading={respond.isPending && respond.variables?.id === first.id && respond.variables.accept}
                  onPress={() => {
                    setError(null);
                    respond.mutate({ id: first.id, accept: true }, { onError: (e) => setError(errorMessage(e)) });
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  small
                  variant="secondary"
                  title="Reddet"
                  onPress={() => {
                    setError(null);
                    respond.mutate({ id: first.id, accept: false }, { onError: (e) => setError(errorMessage(e)) });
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
