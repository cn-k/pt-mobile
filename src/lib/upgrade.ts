import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';

/**
 * Sunucu bu uygulama sürümünü artık desteklemiyorsa (426 `upgrade_required`) uygulama "Güncelleme gerekli"
 * ekranına geçer. Sunucudaki en düşük sürüm `MIN_APP_VERSION` ortam değişkeniyle belirlenir.
 */
export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';

let required = false;
const listeners = new Set<() => void>();

export function markUpgradeRequired() {
  if (required) return;
  required = true;
  listeners.forEach((l) => l());
}

export function useUpgradeRequired(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => required,
    () => false,
  );
}
