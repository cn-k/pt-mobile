import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Avatar, Card, IconButton, ListGroup, ListRow, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
import type { Relationship } from '@/lib/api';

/**
 * Öğrencinin hocalar arasında geçiş kartı: seçili hocanın adı görünür, dokununca aktif ve eski hocaların
 * listesi açılır. Hoca sayısı arttıkça sığmayan bir yan yana seçici yerine kullanılır.
 */
export function TrainerPicker({
  relationships,
  currentId,
  onChange,
}: {
  /** Aktif hocalar önce, sonra bağlantısı bitenler (yeniden eskiye). */
  relationships: Relationship[];
  currentId: string;
  onChange: (id: string) => void;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const current = relationships.find((r) => r.id === currentId) ?? relationships[0];
  const active = relationships.filter((r) => r.status === 'active');
  const ended = relationships.filter((r) => r.status !== 'active');

  function pick(id: string) {
    setOpen(false);
    onChange(id);
  }

  function rows(list: Relationship[]) {
    return (
      <ListGroup>
        {list.map((r, i) => (
          <ListRow
            key={r.id}
            first={i === 0}
            icon="person"
            accent={r.status === 'active' ? 'blue' : 'green'}
            title={r.trainer.displayName}
            subtitle={r.status === 'active' ? undefined : 'Çalışma sona erdi'}
            onPress={() => pick(r.id)}
            right={r.id === currentId ? <Icon name="check" size={16} color={c.primary} /> : undefined}
          />
        ))}
      </ListGroup>
    );
  }

  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Hoca seç">
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
          <Avatar name={current.trainer.displayName} size={36} />
          <View style={{ flex: 1 }}>
            <Txt muted size={12}>
              Hocan
            </Txt>
            <Txt bold numberOfLines={1}>
              {current.trainer.displayName}
              {current.status === 'active' ? '' : ' · çalışma sona erdi'}
            </Txt>
          </View>
          <Icon name="chevronDown" size={14} color={c.muted} />
        </Card>
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <Screen title="Hoca seç" right={<IconButton icon="xmark" accessibilityLabel="Kapat" onPress={() => setOpen(false)} />}>
          {active.length > 0 ? (
            <>
              <SectionTitle>Aktif hocalar</SectionTitle>
              {rows(active)}
            </>
          ) : null}
          {ended.length > 0 ? (
            <>
              <SectionTitle>Eski hocalar</SectionTitle>
              {rows(ended)}
            </>
          ) : null}
        </Screen>
      </Modal>
    </>
  );
}
