import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Participant, Session } from '@/lib/api';
import { formatTime } from '@/lib/dates';

import { Avatar, StatusBadge, Txt, useColors } from './ui';

/** Grup dersinde ayrılmamış katılımcılar. */
export function activeParticipants(s: Session): Participant[] {
  return (s.participants ?? []).filter((p) => p.status !== 'cancelled');
}

/** Karşı tarafın adı: hocaysam öğrenci(ler), öğrenciysem hoca. */
export function counterpartName(s: Session): string {
  if (s.myRole !== 'trainer') return s.trainer.displayName;
  return s.isGroup ? `Grup dersi (${activeParticipants(s).length} kişi)` : s.students.map((st) => st.displayName).join(', ');
}

/** Bir ders satırı: saat, kişinin profil simgesi, adı ve ayrıntılar. Listede ilk satır değilse üstünde ince çizgi olur. */
export function SessionRow({ session, first = true }: { session: Session; first?: boolean }) {
  const c = useColors();
  const cancelled = session.status === 'cancelled' || session.status === 'rejected';
  const name = counterpartName(session);
  const details = [
    session.isGroup
      ? session.myRole === 'trainer'
        ? activeParticipants(session).map((p) => p.displayName.split(' ')[0]).join(', ')
        : 'Grup dersi'
      : null,
    session.seriesId ? 'Her hafta' : null,
    session.location.text ?? (session.location.type === 'online' ? 'Online' : null),
    session.workoutName,
  ].filter(Boolean);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: session.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: c.border,
        opacity: pressed ? 0.6 : cancelled ? 0.5 : 1,
      })}>
      <View style={{ width: 46 }}>
        <Txt bold>{formatTime(session.startsAt)}</Txt>
        <Txt muted size={12}>
          {formatTime(session.endsAt)}
        </Txt>
      </View>
      <Avatar name={name} size={36} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold numberOfLines={1} style={cancelled ? { textDecorationLine: 'line-through' } : undefined}>
          {name}
        </Txt>
        {details.length > 0 ? (
          <Txt muted size={13} numberOfLines={1}>
            {details.join(' · ')}
          </Txt>
        ) : null}
        {/* "Planlandı" is the usual state; only unusual states get a badge. */}
        {session.proposedStartsAt ? (
          <Txt size={13} color={c.warning}>
            Saat değişikliği bekliyor
          </Txt>
        ) : null}
        {session.isGroup && session.canRespond ? (
          <Txt size={13} color={c.warning}>
            Yanıtın bekleniyor
          </Txt>
        ) : null}
        {session.status !== 'scheduled' ? (
          <View style={{ marginTop: 2 }}>
            <StatusBadge status={session.status} requestedByMe={session.requestedByMe} endsAt={session.endsAt} leftBy={session.leftBy} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
