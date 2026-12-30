import { type ComponentProps, type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, View } from 'react-native';

import { Txt, useColors } from './ui';

const GAP = 4;
/** Sütunların dilimdeki payı; az dilimde onlar da genişler, aralar açılmaz. İki üç dilimde devasa olmasın diye üst sınır var. */
const BAR_SHARE = '82%';
const MAX_BAR = 96;
/** `floor` verildiğinde en küçük değerin yüksekliği. */
const FLOOR_HEIGHT = 16;

/** react-native `ScrollView` örnek tipini dışa açmıyor; ref özelliğinden çıkarılır. */
type ScrollInstance = ComponentProps<typeof ScrollView> extends { ref?: Ref<infer T> } ? T : never;

/**
 * Sütun grafiği; `floor` verilmezse sıfırdan başlar. Her `series` bir renk; birden fazlaysa her dilimde yan yana durur.
 * Bir dilime dokununca `onSelect` çağrılır ve seçili dilim belirginleşir.
 * `visible`: aynı anda görünen dilim sayısı; dilim sayısı bundan fazlaysa grafik yana kaydırılır (en yeni dilimde açılır).
 * `format` verilirse değer sütunun üstüne, `captions` verilirse kısa metin (tarih gibi) altına yazılır.
 * `floor`: kilo gibi az değişen değerlerde farkın görünmesi için sütunların başladığı değer.
 * `fill`: sütunun içini dilime göre çizer (aralık rengi, yağ / yağsız kütle gibi); verilmezse serinin rengi.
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
  floor,
  fill,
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
  floor?: number;
  fill?: (index: number) => ReactNode;
}) {
  const c = useColors();
  const scroller = useRef<ScrollInstance>(null);
  const [width, setWidth] = useState(0);
  const max = Math.max(...series.flatMap((s) => s.values)) || 1;
  const n = labels.length;
  const scrolls = visible !== undefined && n > visible;
  const slot = scrolls && width > 0 ? (width + GAP) / visible : 0;

  // Veri ya da genişlik değişince en yeni dilime kaydır.
  useEffect(() => {
    if (scrolls && slot > 0) scroller.current?.scrollToEnd({ animated: false });
  }, [n, slot, scrolls]);

  const heightOf = (v: number) => {
    if (v <= 0) return 2;
    if (floor === undefined) return Math.max(4, (v / max) * height);
    return FLOOR_HEIGHT + ((v - floor) / (max - floor || 1)) * (height - FLOOR_HEIGHT);
  };
  /** Değer yazısı sütunun hemen üstünde dursun diye alan en uzun sütun kadardır; yazı yoksa tamamı. */
  const barHeight = (i: number) => (format ? Math.max(...series.map((s) => heightOf(s.values[i]))) : height);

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
      <View
        style={{
          height: barHeight(i),
          width: BAR_SHARE,
          maxWidth: MAX_BAR,
          alignSelf: 'center',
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
              height: heightOf(s.values[i]),
              borderRadius: 3,
              overflow: 'hidden',
              backgroundColor: s.values[i] > 0 ? s.color : c.border,
            }}>
            {fill?.(i)}
          </View>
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
