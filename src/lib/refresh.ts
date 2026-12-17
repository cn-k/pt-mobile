import { focusManager, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { onPushReceived } from './push';

/**
 * Başka telefonda yapılan değişiklikler aşağı çekmeden görünsün: uygulamaya geri dönülünce ve uygulama açıkken
 * bildirim gelince açık ekranların verisi yeniden alınır. QueryClientProvider altında bir kez çağrılır.
 */
export function useAppRefresh() {
  const queryClient = useQueryClient();
  useEffect(() => {
    // React Native'de "pencere odağı" yoktur; TanStack Query'ye uygulama durumunu biz bildiririz.
    // Arka plandayken periyodik sorgular da durur.
    const sub = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state === 'active') queryClient.invalidateQueries();
    });
    onPushReceived(() => queryClient.invalidateQueries());
    return () => {
      sub.remove();
      onPushReceived(null);
    };
  }, [queryClient]);
}

/** Sekme ekranları arka planda açık kalır; sekmeye her dönüşte verisi yenilenir. İlk açılışta zaten yüklenir. */
export function useRefreshOnFocus() {
  const queryClient = useQueryClient();
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      queryClient.invalidateQueries();
    }, [queryClient]),
  );
}
