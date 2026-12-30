import { type ComponentProps, type Ref, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, View } from 'react-native';

import { Txt, useColors } from './ui';

const GAP = 4;

/** react-native `ScrollView` örnek tipini dışa açmıyor; ref özelliğinden çıkarılır. */
type ScrollInstance = ComponentProps<typeof ScrollView> extends { ref?: Ref<infer T> } ? T : never;

/**
 * Sıfırdan başlayan sütun grafiği. Her `series` bir renk; birden fazlaysa her dilimde yan yana durur.
 * Bir dilime dokununca `onSelect` çağrılır ve seçili dilim belirginleşir.
 * `visible`: aynı anda görünen dilim sayısı; dilim sayısı bundan fazlaysa grafik yana kaydırılır (en yeni dilimde açılır).
 * `format` verilirse değer sütunun üstüne, `captions` verilirse kısa metin (tarih gibi) altına yazılır.
 */
export function BarChart({
  series,
  labels,
  selected,
  onSelect,
  height = 140,
  visible,
  format,
  captions,
}: {
  series: { key: string; color: string; values: number[] }[];
  /** Dilim başına erişilebilirlik metni. */
  labels: string[];
  selected: number;
  onSelect: (index: number) => void;
  height?: number;
  visible?: number;
  format?: (value: number) => string;
  captions?: string[];
}) {
  const c = useColors();
  const scroller = useRef<ScrollInstance>(null);
  const [width, setWidth] = useState(0);
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const n = labels.length;
  const scrolls = visible !== undefined && n > visible;
  const slot = scrolls && width > 0 ? (width + GAP) / visible : 0;

  // Veri ya da genişlik değişince en yeni dilime kaydır.
  useEffect(() => {
    if (scrolls && slot > 0) scroller.current?.scrollToEnd({ animated: false });
  }, [n, slot, scrolls]);

  /** Değer yazısı sütunun hemen üstünde dursun diye alan en uzun sütun kadardır; yazı yoksa tamamı. */
  const barHeight = (i: number) => (format ? Math.max(4, (Math.max(...series.map((s) => s.values[i])) / max) * height) : height);

  const bars = labels.map((label, i) => (
    <Pressable
      key={i}
      onPress={() => onSelect(i)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: scrolls ? slot - GAP : undefined,
        flex: scrolls ? undefined : 1,
        justifyContent: 'flex-end',
        gap: 3,
      }}>
      {format
        ? series.map((s) =>
            s.values[i] > 0 ? (
              <Txt key={s.key} size={10} bold numberOfLines={1} color={series.length > 1 ? s.color : c.text} style={{ textAlign: 'center' }}>
                {format(s.values[i])}
              </Txt>
            ) : null,
          )
        : null}
      <View style={{ height: barHeight(i), flexDirection: 'row', alignItems: 'flex-end', gap: 1, opacity: selected === i ? 1 : 0.5 }}>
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
      </View>
      {captions ? (
        <Txt size={10} muted={selected !== i} bold={selected === i} numberOfLines={1} style={{ textAlign: 'center' }}>
          {captions[i]}
        </Txt>
      ) : null}
    </Pressable>
  ));

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {scrolls ? (
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexDirection: 'row', gap: GAP }}>
          {bars}
        </ScrollView>
      ) : (
        <View style={{ flexDirection: 'row', gap: GAP }}>{bars}</View>
      )}
    </View>
  );
}
