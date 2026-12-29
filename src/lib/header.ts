import type { NativeStackNavigationOptions } from 'expo-router';
import type { ReactElement } from 'react';

/**
 * Yığın ekranının sağ üstüne kendi düğmemizi koyar. iOS 26 başlıktaki düğmelerin arkasına yuvarlak cam zemin ekler;
 * bizim düğmelerin zemini olduğu için o kapatılır. `headerRight`'ı ekranlarda doğrudan kullanmayın.
 */
export function headerRight(element: ReactElement): NativeStackNavigationOptions {
  return {
    headerRight: () => element,
    // Yalnızca iOS okur ve orada headerRight'ın yerine geçer.
    unstable_headerRightItems: () => [{ type: 'custom', element, hidesSharedBackground: true }],
  };
}
