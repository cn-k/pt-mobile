import type { Persistence } from '@firebase/auth';

/**
 * @firebase/auth paketinin varsayılan tip girişi web içindir; React Native'e özel bu fonksiyon
 * çalışma zamanında vardır (Metro "react-native" girişini kullanır) ama tiplerde görünmez.
 */
declare module '@firebase/auth' {
  interface ReactNativeAsyncStorage {
    setItem(key: string, value: string): Promise<void>;
    getItem(key: string): Promise<string | null>;
    removeItem(key: string): Promise<void>;
  }
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
