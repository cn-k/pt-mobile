import { Modal } from 'react-native';

import { Icon } from '@/components/icon';
import { IconButton, ListGroup, ListRow, Screen, SectionTitle, useColors } from '@/components/ui';
import type { Relationship } from '@/lib/api';

/**
 * Öğrencinin hocalar arasında geçiş sayfası: aktif ve eski hocaların listesi. Hoca kartının köşesindeki
 * oka dokununca açılır; hoca sayısı arttıkça sığmayan bir yan yana seçici yerine kullanılır.
 */
export function TrainerSheet({
  visible,
  onClose,
  relationships,
  currentId,
  onChange,
}: {
  visible: boolean;
  onClose: () => void;
  /** Aktif hocalar önce, sonra bağlantısı bitenler (yeniden eskiye). */
  relationships: Relationship[];
  currentId: string;
  onChange: (id: string) => void;
}) {
  const c = useColors();
  const active = relationships.filter((r) => r.status === 'active');
  const ended = relationships.filter((r) => r.status !== 'active');

  function pick(id: string) {
    onClose();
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
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <Screen title="Hoca seç" right={<IconButton icon="xmark" accessibilityLabel="Kapat" onPress={onClose} />}>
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
  );
}
