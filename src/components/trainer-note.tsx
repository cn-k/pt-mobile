import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { type Relationship, useTrainerNote } from '@/lib/api';

import { Icon } from './icon';
import { Card, Txt, useColors } from './ui';

/** Ders detayında hocanın öğrenci için tuttuğu notun ilk iki satırı; not yoksa ya da bakan hoca değilse çıkmaz. */
export function TrainerNotePreview({ rel, showName }: { rel: Relationship; showName: boolean }) {
  const c = useColors();
  const note = useTrainerNote(rel.id, rel.myRole === 'trainer');
  if (rel.myRole !== 'trainer' || !note.data?.body) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/relationship/[id]/note', params: { id: rel.id } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="pencil" size={18} color={c.primary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold>{showName ? `Notun · ${rel.student.displayName}` : 'Notun'}</Txt>
          <Txt muted size={14} numberOfLines={2}>
            {note.data.body}
          </Txt>
        </View>
        <Icon name="chevron" size={14} color={c.muted} />
      </Card>
    </Pressable>
  );
}
