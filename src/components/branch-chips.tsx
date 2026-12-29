import { ScrollView } from 'react-native';

import { Chip } from './ui';

/** Yatay kayan şube seçimi; tek şubede çıkmaz (`onAdd` varsa çıkar, sonuna "+ Şube" gelir). `allLabel` verilirse başta "hepsi" seçeneği (null) olur. */
export function BranchChips({
  gyms,
  value,
  onChange,
  allLabel,
  onAdd,
}: {
  gyms: { id: string; name: string }[];
  value: string | null;
  onChange: (id: string | null) => void;
  allLabel?: string;
  onAdd?: () => void;
}) {
  if (gyms.length < 2 && !onAdd) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
      {allLabel ? <Chip label={allLabel} selected={value === null} onPress={() => onChange(null)} /> : null}
      {gyms.map((g) => (
        <Chip key={g.id} label={g.name} selected={g.id === value} onPress={() => onChange(g.id)} />
      ))}
      {onAdd ? <Chip label="+ Şube" onPress={onAdd} /> : null}
    </ScrollView>
  );
}
