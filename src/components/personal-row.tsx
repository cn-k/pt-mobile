import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PersonalWorkout } from '@/lib/api';
import { formatTime } from '@/lib/dates';
import { targetText } from '@/lib/workout-format';

import { Icon } from './icon';
import { Txt, useColors } from './ui';

/** Tek egzersizse hedefi ("1 set × 30 dk"), değilse egzersiz sayısı. */
export const personalSummary = (w: PersonalWorkout) =>
  w.exercises.length === 1 ? targetText(w.exercises[0]) : `${w.exercises.length} egzersiz`;

/** Takvimde kişinin kendi antrenmanı. */
export function PersonalRow({ workout: w, first = true }: { workout: PersonalWorkout; first?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/personal/[id]', params: { id: w.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}>
      <View style={{ width: 46 }}>
        <Txt bold>{formatTime(w.startsAt)}</Txt>
        <Txt muted size={12}>
          {formatTime(w.endsAt)}
        </Txt>
      </View>
      <View style={{ width: 36, alignItems: 'center' }}>
        <Icon name="dumbbell" size={22} color={c.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold numberOfLines={1}>
          {w.name}
        </Txt>
        <Txt muted size={13} numberOfLines={1}>
          Kendi antrenmanın · {personalSummary(w)}
        </Txt>
      </View>
      {w.doneAt ? <Icon name="check" size={18} color={c.success} /> : null}
    </Pressable>
  );
}
