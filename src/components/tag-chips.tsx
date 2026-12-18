import { View } from 'react-native';

import type { Tag, TagCategory } from '@/lib/api';

import { Chip, Txt, Wrap } from './ui';

const GROUPS: { category: TagCategory | null; title: string }[] = [
  { category: 'movement', title: 'Hareket' },
  { category: 'region', title: 'Bölge' },
  { category: 'chain', title: 'Zincir' },
  { category: null, title: 'Senin etiketlerin' },
];

/** Etiketler gruplarıyla; `locked` olanlar (hazır gelenler) seçili ve değiştirilemez. */
export function TagChips({
  tags,
  selected,
  locked = [],
  onToggle,
  onLongPress,
}: {
  tags: Tag[];
  selected: string[];
  locked?: string[];
  onToggle: (id: string) => void;
  onLongPress?: (tag: Tag) => void;
}) {
  return (
    <View style={{ gap: 10 }}>
      {GROUPS.map((g) => {
        const items = tags.filter((t) => t.category === g.category);
        if (items.length === 0) return null;
        return (
          <View key={g.title} style={{ gap: 6 }}>
            <Txt muted size={12}>
              {g.title}
            </Txt>
            <Wrap>
              {items.map((t) => (
                <Chip
                  key={t.id}
                  label={t.name}
                  custom={t.custom}
                  selected={selected.includes(t.id)}
                  locked={locked.includes(t.id)}
                  onPress={() => onToggle(t.id)}
                  onLongPress={onLongPress && t.custom ? () => onLongPress(t) : undefined}
                />
              ))}
            </Wrap>
          </View>
        );
      })}
    </View>
  );
}
