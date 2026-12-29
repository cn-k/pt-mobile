import { ScrollView } from 'react-native';

import type { Gym } from '@/lib/api';

import { Chip } from './ui';

/** Yatay kayan şube seçimi; tek şubede çıkmaz. `allLabel` verilirse başta "hepsi" seçeneği (null) olur. */
export function BranchChips({
  gyms,
  value,
  onChange,
  allLabel,
}: {
  gyms: Gym[];
  value: string | null;
  onChange: (id: string | null) => void;
  allLabel?: string;
}) {
  if (gyms.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
      {allLabel ? <Chip label={allLabel} selected={value === null} onPress={() => onChange(null)} /> : null}
      {gyms.map((g) => (
        <Chip key={g.id} label={g.name} selected={g.id === value} onPress={() => onChange(g.id)} />
      ))}
    </ScrollView>
  );
}
