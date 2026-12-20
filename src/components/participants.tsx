import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { type Session, useAttendance } from '@/lib/api';

import { Avatar, Button, Card, ErrorText, Row, Txt, useColors } from './ui';

/** Grup dersinin katılımcıları (hocaya): kim geliyor, yoklama, hakkı olmayanlar. Ada dokununca öğrenci sayfası açılır. */
export function Participants({ session: s }: { session: Session }) {
  const c = useColors();
  const attendance = useAttendance();
  const markable = s.canMarkAttendance;

  return (
    <Card style={{ gap: 12 }}>
      <Txt bold>Katılımcılar</Txt>
      {(s.participants ?? []).map((p) => {
        const left = p.status === 'cancelled';
        const note = left
          ? `Ayrıldı${p.creditState === 'burned' ? ' · hakkı yandı' : ''}`
          : p.status === 'no_show'
            ? 'Gelmedi'
            : p.status === 'attended'
              ? 'Geldi'
              : null;
        const noCredit = !left && s.status === 'scheduled' && p.creditState === 'none';
        return (
          <View key={p.userId} style={{ gap: 6 }}>
            <Pressable
              accessibilityRole="button"
              disabled={!p.relationshipId}
              onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: p.relationshipId! } })}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : left ? 0.5 : 1 })}>
              <Row style={{ gap: 12 }}>
                <Avatar name={p.displayName} size={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt bold>{p.displayName}</Txt>
                  {note ? (
                    <Txt muted size={13}>
                      {note}
                    </Txt>
                  ) : null}
                  {noCredit ? (
                    <Txt size={13} color={c.warning}>
                      Pakette hak yok
                    </Txt>
                  ) : null}
                </View>
              </Row>
            </Pressable>
            {markable && !left ? (
              <Row>
                <View style={{ flex: 1 }}>
                  <Button
                    small
                    variant="secondary"
                    title="Geldi"
                    disabled={attendance.isPending || p.status === 'attended'}
                    onPress={() => attendance.mutate({ id: s.id, studentId: p.userId, attended: true })}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    small
                    variant="secondary"
                    title="Gelmedi"
                    disabled={attendance.isPending || p.status === 'no_show'}
                    onPress={() => attendance.mutate({ id: s.id, studentId: p.userId, attended: false })}
                  />
                </View>
              </Row>
            ) : null}
          </View>
        );
      })}
      <ErrorText error={attendance.error} />
    </Card>
  );
}
