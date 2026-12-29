import { useState } from 'react';
import { Modal, Pressable } from 'react-native';

import type { UserRef } from '@/lib/api';

import { Icon } from './icon';
import { Card, Field, IconButton, ListGroup, ListRow, Row, Screen, Txt, useColors } from './ui';

/** Hoca süzgeci: düğmeye dokununca aramalı hoca listesi açılır; `value` null ise bütün hocalar. */
export function TrainerFilter({
  trainers,
  value,
  onChange,
  myId,
}: {
  /** Ada göre sıralı. */
  trainers: UserRef[];
  value: UserRef | null;
  onChange: (id: string | null) => void;
  myId?: string;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  if (trainers.length < 2 && !value) return null;

  const nameOf = (t: UserRef) => (t.id === myId ? `${t.displayName} (sen)` : t.displayName);
  const text = search.trim().toLocaleLowerCase('tr');
  const found = trainers.filter((t) => t.displayName.toLocaleLowerCase('tr').includes(text));
  const check = <Icon name="check" size={16} color={c.primary} />;

  function close() {
    setOpen(false);
    setSearch('');
  }
  function pick(id: string | null) {
    close();
    onChange(id);
  }

  return (
    <Row style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Hoca süzgeci: ${value ? nameOf(value) : 'tüm hocalar'}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          flexShrink: 1,
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 999,
          borderWidth: 1.5,
          borderColor: value ? c.primary : 'transparent',
          backgroundColor: value ? c.primaryTint : c.chip,
          opacity: pressed ? 0.6 : 1,
        })}>
        <Icon name="person" size={14} color={value ? c.primary : c.muted} />
        <Txt size={14} bold={!!value} color={value ? c.primary : undefined} numberOfLines={1} style={{ flexShrink: 1 }}>
          {value ? nameOf(value) : 'Tüm hocalar'}
        </Txt>
        <Icon name="chevronDown" size={12} color={value ? c.primary : c.muted} />
      </Pressable>
      {value ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onChange(null)}>
          <Txt size={14} color={c.primary}>
            Temizle
          </Txt>
        </Pressable>
      ) : null}

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <Screen title="Hoca seç" right={<IconButton icon="xmark" accessibilityLabel="Kapat" onPress={close} />}>
          <Field value={search} onChangeText={setSearch} placeholder="Hoca ara" autoCorrect={false} />
          {!text ? (
            <ListGroup>
              <ListRow first icon="users" title="Tüm hocalar" onPress={() => pick(null)} right={value ? undefined : check} />
            </ListGroup>
          ) : null}
          {found.length > 0 ? (
            <ListGroup>
              {found.map((t, i) => (
                <ListRow
                  key={t.id}
                  first={i === 0}
                  icon="person"
                  title={nameOf(t)}
                  onPress={() => pick(t.id)}
                  right={t.id === value?.id ? check : undefined}
                />
              ))}
            </ListGroup>
          ) : (
            <Card>
              <Txt muted size={14}>
                Bu adla hoca yok
              </Txt>
            </Card>
          )}
        </Screen>
      </Modal>
    </Row>
  );
}
