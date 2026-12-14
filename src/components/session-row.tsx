import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { Session } from '@/lib/api';
import { formatTime } from '@/lib/dates';

import { StatusBadge, Txt, useColors } from './ui';

/** Karşı tarafın adı: hocaysam öğrenci(ler), öğrenciysem hoca. */
export function counterpartName(s: Session): string {
  return s.myRole === 'trainer' ? s.students.map((st) => st.displayName).join(', ') : s.trainer.displayName;
}

export function SessionRow({ session }: { session: Session }) {
  const c = useColors();
  const cancelled = session.status === 'cancelled';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: session.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 12,
        paddingVertical: 10,
        opacity: pressed ? 0.6 : cancelled ? 0.55 : 1,
      })}>
      <View style={{ width: 52 }}>
        <Txt bold>{formatTime(session.startsAt)}</Txt>
        <Txt muted size={13}>
          {formatTime(session.endsAt)}
        </Txt>
      </View>
      <View style={{ flex: 1, gap: 4, borderLeftWidth: 3, borderLeftColor: cancelled ? c.border : c.primary, paddingLeft: 10 }}>
        <Txt bold style={cancelled ? { textDecorationLine: 'line-through' } : undefined}>
          {counterpartName(session)}
        </Txt>
        <Txt muted size={13}>
          {session.myRole === 'trainer' ? 'Öğrenci' : 'Hoca'}
          {session.seriesId ? ' · Her hafta' : ''}
          {session.location.text ? ` · ${session.location.text}` : session.location.type === 'online' ? ' · Online' : ''}
        </Txt>
        {session.workoutName ? (
          <Txt size={13} color={c.primary}>
            {session.workoutName}
          </Txt>
        ) : null}
        <StatusBadge status={session.status} />
      </View>
    </Pressable>
  );
}
