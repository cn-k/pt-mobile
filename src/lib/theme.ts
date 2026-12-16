import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Appearance } from 'react-native';

/** Görünüm tercihi: system telefonu takip eder. Sadece bu cihazda saklanır, hesaba bağlı değildir. */
export type ThemePreference = 'system' | 'light' | 'dark';

const KEY = 'themePreference';
const listeners = new Set<(p: ThemePreference) => void>();
let current: ThemePreference = 'system';

function apply(p: ThemePreference) {
  // 'unspecified' sistem ayarına döner; useColorScheme ve sistem parçaları (sekme çubuğu, klavye) buna uyar.
  Appearance.setColorScheme(p === 'system' ? 'unspecified' : p);
}

/** Uygulama açılırken saklı tercihi uygular. */
export async function loadThemePreference() {
  const saved = await AsyncStorage.getItem(KEY);
  if (saved === 'light' || saved === 'dark') {
    current = saved;
    apply(saved);
  }
}

export async function setThemePreference(p: ThemePreference) {
  current = p;
  apply(p);
  listeners.forEach((l) => l(p));
  await AsyncStorage.setItem(KEY, p);
}

export function useThemePreference(): ThemePreference {
  const [pref, setPref] = useState(current);
  useEffect(() => {
    listeners.add(setPref);
    return () => {
      listeners.delete(setPref);
    };
  }, []);
  return pref;
}
