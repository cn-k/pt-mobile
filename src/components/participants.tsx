import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { lacksCredit, type Session, useAddParticipant, useAttendance, useRelationships, useRemoveParticipant } from '@/lib/api';

import { Alert } from './alert';
import { Avatar, Button, Card, Chip, ErrorText, Row, Txt, useColors, Wrap } from './ui';

/** Grup dersinin katılımcıları (hocaya): kim geliyor, yoklama, hakkı olmayanlar. Ada dokununca öğrenci sayfası açılır. */
export function Participants({ session: s }: { session: Session }) {
  const c = useColors();
  const attendance = useAttendance();
  // Davet aşamasında hak ayrılmadığı için pakette kalan hakka bakılır.
  const rels = useRelationships();
  const emptyRelationships = new Set<string | null>((rels.data ?? []).filter(lacksCredit).map((r) => r.id));
  const markable = s.canMarkAttendance;
  const add = useAddParticipant(s.id);
  const remove = useRemoveParticipant(s.id);
  const [adding, setAdding] = useState(false);
  // Ekleme ders bitene kadar, çıkarma ders başlayana kadar.
  const canAdd = s.status === 'scheduled' && new Date(s.endsAt) > new Date();
  const canRemove = s.status === 'scheduled' && new Date(s.startsAt) > new Date();
  const inLesson = new Set((s.participants ?? []).filter((p) => p.status !== 'cancelled').map((p) => p.relationshipId));
  const others = (rels.data ?? []).filter(
    (r) => r.myRole === 'trainer' && r.status === 'active' && !(s.participants ?? []).some((p) => p.relationshipId === r.id),
  );

  function confirmRemove(userId: string, name: string) {
    const last = inLesson.size === 1;
    Alert.alert('Dersten çıkar', `${name} bu dersten çıkarılacak, ayrılan hakkı geri döner.${last ? ' Kimse kalmayacağı için ders iptal olur.' : ''}`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkar', style: 'destructive', onPress: () => remove.mutate(userId) },
    ]);
  }

  return (
    <Card style={{ gap: 12 }}>
      <Txt bold>Katılımcılar</Txt>
      {(s.participants ?? []).map((p) => {
        const left = p.status === 'cancelled';
        const invited = p.status === 'invited';
        const ended = new Date(s.endsAt) <= new Date();
        const note = left
          ? `${p.leftBy === 'trainer' ? 'Çıkarıldı' : 'Katılmıyor'}${p.creditState === 'burned' ? ' · hakkı yandı' : ''}`
          : invited
            ? ended
              ? 'Yanıtlamadı'
              : 'Yanıt bekliyor'
            : p.status === 'no_show'
              ? 'Gelmedi'
              : p.status === 'attended'
                ? 'Geldi'
                : s.status === 'scheduled'
                  ? 'Katılacak'
                  : null;
        const noCredit = (p.status === 'confirmed' && s.status === 'scheduled' && p.creditState === 'none') || (invited && emptyRelationships.has(p.relationshipId));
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
            {canRemove && !left ? (
              <Button
                small
                variant="secondary"
                title="Dersten çıkar"
                disabled={remove.isPending}
                onPress={() => confirmRemove(p.userId, p.displayName)}
              />
            ) : null}
            {canAdd && left && p.relationshipId ? (
              <Button
                small
                variant="secondary"
                title="Yeniden davet et"
                disabled={add.isPending}
                onPress={() => add.mutate(p.relationshipId!)}
              />
            ) : null}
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
                    disabled={attendance.isPending || invited || p.status === 'no_show'}
                    onPress={() => attendance.mutate({ id: s.id, studentId: p.userId, attended: false })}
                  />
                </View>
              </Row>
            ) : null}
          </View>
        );
      })}
      {canAdd && others.length > 0 ? (
        <>
          <Button small variant="secondary" icon="plus" title={adding ? 'Kapat' : 'Öğrenci ekle'} onPress={() => setAdding(!adding)} />
          {adding ? (
            <Wrap>
              {others.map((r) => (
                <Chip
                  key={r.id}
                  label={lacksCredit(r) ? `${r.student.displayName} · hak yok` : r.student.displayName}
                  selected={false}
                  disabled={add.isPending}
                  onPress={() => add.mutate(r.id, { onSuccess: () => setAdding(false) })}
                />
              ))}
            </Wrap>
          ) : null}
        </>
      ) : null}
      <ErrorText error={attendance.error ?? add.error ?? remove.error} />
    </Card>
  );
}
