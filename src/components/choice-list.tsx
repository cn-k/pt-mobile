import { Pressable, View } from 'react-native';

import { Icon } from './icon';
import { Txt, useColors } from './ui';

/** Açıklamalı seçenekler alt alta; biri seçilir. */
export function ChoiceList<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string; hint?: string }[];
  value: T | null;
  onChange: (key: T) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              padding: 14,
              borderRadius: 14,
              backgroundColor: selected ? c.primaryTint : c.card,
              borderWidth: 1.5,
              borderColor: selected ? c.primary : c.border,
              opacity: pressed ? 0.7 : 1,
            })}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt bold color={selected ? c.primary : undefined}>
                {o.label}
              </Txt>
              {o.hint ? (
                <Txt muted size={13}>
                  {o.hint}
                </Txt>
              ) : null}
            </View>
            {selected ? <Icon name="check" size={16} color={c.primary} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
