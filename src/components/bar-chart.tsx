import { Pressable, View } from 'react-native';

import { useColors } from './ui';

/**
 * Sıfırdan başlayan sütun grafiği. Her `series` bir renk; birden fazlaysa her dilimde yan yana durur.
 * Bir dilime dokununca `onSelect` çağrılır ve seçili dilim belirginleşir.
 */
export function BarChart({
  series,
  labels,
  selected,
  onSelect,
  height = 140,
}: {
  series: { key: string; color: string; values: number[] }[];
  /** Dilim başına erişilebilirlik metni. */
  labels: string[];
  selected: number;
  onSelect: (index: number) => void;
  height?: number;
}) {
  const c = useColors();
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  return (
    <View style={{ flexDirection: 'row', gap: 4, height }}>
      {labels.map((label, i) => (
        <Pressable
          key={i}
          onPress={() => onSelect(i)}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 1, opacity: selected === i ? 1 : 0.5 }}>
          {series.map((s) => (
            <View
              key={s.key}
              style={{
                flex: 1,
                height: s.values[i] > 0 ? Math.max(4, (s.values[i] / max) * height) : 2,
                borderRadius: 3,
                backgroundColor: s.values[i] > 0 ? s.color : c.border,
              }}
            />
          ))}
        </Pressable>
      ))}
    </View>
  );
}
