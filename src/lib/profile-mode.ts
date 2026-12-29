import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { type Gym, useGyms, useMe, useRelationships } from './api';

/** Yönetici hesabının iki görünümü; hesap, giriş ve bildirimler ortaktır. Seçim sadece bu cihazda saklanır. */
export type ProfileMode = 'manager' | 'trainer';

const KEY = 'profileMode';
const listeners = new Set<() => void>();
let current: ProfileMode = 'manager';

function apply(mode: ProfileMode) {
  if (mode === current) return;
  current = mode;
  listeners.forEach((l) => l());
}

export async function loadProfileMode() {
  if ((await AsyncStorage.getItem(KEY)) === 'trainer') apply('trainer');
}

export function setProfileMode(mode: ProfileMode) {
  apply(mode);
  AsyncStorage.setItem(KEY, mode).catch(() => {});
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Salon yöneticisi mi, hangi profilde? Yönetici olmayanda `mode` null'dır ve ekranlar bugünkü gibi çalışır.
 * Ders vermeyen yönetici (`teaches` false) hep yönetici profilindedir.
 */
export function useProfileMode(): { mode: ProfileMode | null; teaches: boolean; managed: Gym[] } {
  const stored = useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
  const gyms = useGyms().data ?? [];
  const me = useMe().data;
  const relationships = useRelationships().data ?? [];
  const managed = gyms.filter((g) => g.roles.includes('manager'));
  const teaches =
    me?.isTrainer === true ||
    gyms.some((g) => g.roles.includes('trainer')) ||
    relationships.some((r) => r.myRole === 'trainer' && r.status === 'active');
  return { mode: managed.length === 0 ? null : teaches ? stored : 'manager', teaches, managed };
}
