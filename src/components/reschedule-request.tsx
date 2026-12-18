import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { errorMessage, type Session, useRespondReschedule, useWithdrawReschedule } from '@/lib/api';
import { formatDayLong, formatTime } from '@/lib/dates';

import { counterpartName } from './session-row';
import { Avatar, Button, Card, Row, Txt, useColors } from './ui';

/** Bekleyen saat değişikliği: karşı taraf onaylar ya da reddeder, gönderen geri çekebilir. */
export function RescheduleRequestCard({ session: s, showPerson = false }: { session: Session; showPerson?: boolean }) {
  const respond = useRespondReschedule();
  const withdraw = useWithdrawReschedule();
  const c = useColors();

  if (!s.proposedStartsAt || !s.proposedEndsAt) return null;
  const startsAt = s.proposedStartsAt;
  const error = respond.error ?? withdraw.error;
  const when = (from: string, to: string) => `${formatDayLong(from)}, ${formatTime(from)}-${formatTime(to)}`;

  return (
    <Card style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
      {showPerson ? (
        <Pressable onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id } })}>
          <Row style={{ gap: 12 }}>
            <Avatar name={counterpartName(s)} size={40} />
            <Txt bold>{counterpartName(s)}</Txt>
          </Row>
        </Pressable>
      ) : null}
      <View style={{ gap: 2 }}>
        <Txt bold>{s.proposedByMe ? 'Saat değişikliği isteğin onay bekliyor' : 'Saat değişikliği isteği'}</Txt>
        <Txt muted size={13}>
          Şu an: {when(s.startsAt, s.endsAt)}
        </Txt>
        <Txt size={13}>Yeni: {when(startsAt, s.proposedEndsAt)}</Txt>
      </View>
      {error ? <Txt color={c.danger}>{errorMessage(error)}</Txt> : null}
      {s.canRespondReschedule ? (
        <Row>
          <View style={{ flex: 1 }}>
            <Button
              small
              variant="success"
              icon="check"
              title="Kabul et"
              disabled={respond.isPending}
              onPress={() => respond.mutate({ id: s.id, accept: true, startsAt })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              small
              variant="secondary"
              icon="xmark"
              title="Reddet"
              disabled={respond.isPending}
              onPress={() => respond.mutate({ id: s.id, accept: false, startsAt })}
            />
          </View>
        </Row>
      ) : (
        <Button small variant="secondary" title="Geri çek" loading={withdraw.isPending} onPress={() => withdraw.mutate({ id: s.id })} />
      )}
    </Card>
  );
}
