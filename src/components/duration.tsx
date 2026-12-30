import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Exercise } from '@/lib/api';
import { withMeasure } from '@/lib/workout-format';

import { Txt, useColors } from './ui';

/** Saniye metnini dakika ve saniye alanlarına böler: "1530" → 25 ve 30, "30" → boş ve 30. */
export function splitSeconds(value: string): { min: string; sec: string } {
  const total = Number(value);
  if (!value || !Number.isInteger(total)) return { min: '', sec: value };
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return { min: min ? String(min) : '', sec: sec || !min ? String(sec) : '' };
}

const joinSeconds = (min: string, sec: string): string => (min.trim() || sec.trim() ? String(Number(min) * 60 + Number(sec)) : '');

/** Süre her yerde saniye metni olarak tutulur, dakika ve saniye olarak iki alana yazılır. */
export function useDuration(value: string, onChange: (seconds: string) => void) {
  const [parts, setParts] = useState({ value, ...splitSeconds(value) });
  // Değer dışarıdan değişince (ör. "Hedefle doldur") alanlar yenilenir; yazarken "90" kendiliğinden 1 dk 30 sn olmaz.
  if (parts.value !== value) setParts({ value, ...splitSeconds(value) });
  const set = (min: string, sec: string) => {
    const next = joinSeconds(min, sec);
    setParts({ value: next, min, sec });
    onChange(next);
  };
  return { min: parts.min, sec: parts.sec, setMin: (v: string) => set(v, parts.sec), setSec: (v: string) => set(parts.min, v) };
}

/** Egzersizin bu satırda tekrarla mı süreyle mi yapılacağı. Bunu bilmeyen eski sunucuda çıkmaz. */
export function MeasureToggle({ exercise, onChange }: { exercise: Exercise; onChange: (exercise: Exercise) => void }) {
  const c = useColors();
  if (!exercise.defaultMeasureType) return null;
  const timed = exercise.measureType === 'time';
  return (
    <View style={{ flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: c.bg, borderRadius: 10, padding: 3 }}>
      {[false, true].map((time) => {
        const selected = time === timed;
        return (
          <Pressable
            key={String(time)}
            onPress={() => (selected ? undefined : onChange(withMeasure(exercise, time)))}
            hitSlop={{ top: 8, bottom: 8 }}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: selected ? c.primaryTint : undefined }}>
            <Txt size={13} bold={selected} color={selected ? c.primary : c.muted}>
              {time ? 'Süre' : 'Tekrar'}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
