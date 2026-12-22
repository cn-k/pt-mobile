import { type ComponentProps, type Ref, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, View } from 'react-native';

import { useColors } from './ui';

const GAP = 4;

/** react-native `ScrollView` örnek tipini dışa açmıyor; ref özelliğinden çıkarılır. */
type ScrollInstance = ComponentProps<typeof ScrollView> extends { ref?: Ref<infer T> } ? T : never;

/**
 * Sıfırdan başlayan sütun grafiği. Her `series` bir renk; birden fazlaysa her dilimde yan yana durur.
 * Bir dilime dokununca `onSelect` çağrılır ve seçili dilim belirginleşir.
 * `visible`: aynı anda görünen dilim sayısı; dilim sayısı bundan fazlaysa grafik yana kaydırılır (en yeni dilimde açılır)
 * ve görünen aralık `onRange(ilk, son + 1)` ile bildirilir.
 */
export function BarChart({
  series,
  labels,
  selected,
  onSelect,
  height = 140,
  visible,
  onRange,
}: {
  series: { key: string; color: string; values: number[] }[];
  /** Dilim başına erişilebilirlik metni. */
  labels: string[];
  selected: number;
  onSelect: (index: number) => void;
  height?: number;
  visible?: number;
  onRange?: (start: number, end: number) => void;
}) {
  const c = useColors();
  const scroller = useRef<ScrollInstance>(null);
  const [width, setWidth] = useState(0);
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const n = labels.length;
  const scrolls = visible !== undefined && n > visible;
  const slot = scrolls && width > 0 ? (width + GAP) / visible : 0;
  const lastRange = useRef('');

  const report = (offset: number) => {
    if (!onRange) return;
    if (!scrolls || slot === 0) {
      const key = `0:${n}`;
      if (lastRange.current !== key) {
        lastRange.current = key;
        onRange(0, n);
      }
      return;
    }
    const start = Math.max(0, Math.min(n - visible, Math.round(offset / slot)));
    const key = `${start}:${start + visible}`;
    if (lastRange.current !== key) {
      lastRange.current = key;
      onRange(start, start + visible);
    }
  };

  // Veri ya da genişlik değişince en yeni dilime kaydır ve aralığı bildir.
  useEffect(() => {
    if (scrolls && slot > 0) {
      scroller.current?.scrollToEnd({ animated: false });
      report((n - visible) * slot);
    } else {
      report(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, slot, scrolls]);

  const bars = labels.map((label, i) => (
    <Pressable
      key={i}
      onPress={() => onSelect(i)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: scrolls ? slot - GAP : undefined,
        flex: scrolls ? undefined : 1,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 1,
        opacity: selected === i ? 1 : 0.5,
      }}>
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
  ));

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {scrolls ? (
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => report(e.nativeEvent.contentOffset.x)}
          contentContainerStyle={{ flexDirection: 'row', gap: GAP, height }}>
          {bars}
        </ScrollView>
      ) : (
        <View style={{ flexDirection: 'row', gap: GAP, height }}>{bars}</View>
      )}
    </View>
  );
}
