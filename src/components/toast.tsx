import { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt, useColors } from './ui';

const VISIBLE_MS = 2500;

type Toast = { message: string };

const listeners = new Set<() => void>();
let current: Toast | null = null;

function set(next: Toast | null) {
  current = next;
  listeners.forEach((l) => l());
}

/** Ekranın altında kısa süre görünen, yanıt beklemeyen bilgi. Karar gerektiren şeyler için `Alert` kullanın. */
export function showToast(message: string) {
  set({ message });
  // Android'de aşağıdaki canlı bölge okur.
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Kök düzende bir kez durur. */
export function ToastHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const toast = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => set(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  if (!toast) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      // Alttaki sekme çubuğunun üstünde kalır.
      style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 96, alignItems: 'center' }}>
      <View style={{ backgroundColor: c.text, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 }}>
        <Txt bold size={14} color={c.bg}>
          {toast.message}
        </Txt>
      </View>
    </View>
  );
}
