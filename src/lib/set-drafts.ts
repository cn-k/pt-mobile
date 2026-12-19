import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import type { LoggedSet } from './api';

/** Henüz kaydedilmemiş bir setin alanları; yazılmayan alan kayıtlı değeri gösterir. */
export type SetDraft = { weight?: string; reps?: string; seconds?: string };
export type SetDrafts = Record<string, SetDraft>;

export const draftKey = (workoutExerciseId: string, setIndex: number) => `${workoutExerciseId}:${setIndex}`;

export function loggedText(logged: LoggedSet | undefined): Required<SetDraft> {
  return {
    weight: logged?.weightKg != null ? String(Number(logged.weightKg)) : '',
    reps: logged?.reps ? String(logged.reps) : '',
    seconds: logged?.seconds ? String(logged.seconds) : '',
  };
}

export function isPending(draft: SetDraft | undefined, logged: LoggedSet | undefined): boolean {
  if (!draft) return false;
  const saved = loggedText(logged);
  return (['weight', 'reps', 'seconds'] as const).some((f) => draft[f] !== undefined && draft[f] !== saved[f]);
}

/** Taslaklar telefonda tutulur: uygulama kapansa da yazılanlar kaybolmaz. `key` hazır değilken boştur. */
export function useSetDrafts(key: string | null) {
  const [drafts, setDrafts] = useState<SetDrafts>({});
  useEffect(() => {
    if (!key) return;
    AsyncStorage.getItem(key)
      .then((saved) => {
        // Yükleme sürerken yazılanlar eski taslağın üstünde kalır.
        if (saved) setDrafts((current) => ({ ...JSON.parse(saved), ...current }));
      })
      .catch(() => {});
  }, [key]);

  /** `null` taslağı siler. */
  const setDraft = (setKey: string, draft: SetDraft | null) => {
    setDrafts((current) => {
      const next = { ...current };
      if (draft) next[setKey] = { ...next[setKey], ...draft };
      else delete next[setKey];
      if (key) AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };
  return [drafts, setDraft] as const;
}
