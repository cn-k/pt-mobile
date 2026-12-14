import AsyncStorage from '@react-native-async-storage/async-storage';
// React Native'e özel kalıcılık fonksiyonunun tipleri "firebase/auth" yerine "@firebase/auth" üzerinden gelir.
import { type Auth, getAuth, getReactNativePersistence, initializeAuth } from '@firebase/auth';
import { getApp, getApps, initializeApp } from 'firebase/app';

import { config } from './config';

let auth: Auth | null = null;

/** Firebase Auth örneği; oturum AsyncStorage'da saklanır, uygulama kapanınca kaybolmaz. */
export function firebaseAuth(): Auth {
  if (auth) return auth;
  const { apiKey, authDomain, projectId, appId } = config.firebase;
  if (!apiKey || !projectId || !appId) {
    throw new Error(
      'Firebase ayarları eksik: .env içinde EXPO_PUBLIC_FIREBASE_API_KEY, EXPO_PUBLIC_FIREBASE_PROJECT_ID ve EXPO_PUBLIC_FIREBASE_APP_ID gerekli.',
    );
  }
  const app = getApps().length ? getApp() : initializeApp({ apiKey, authDomain, projectId, appId });
  try {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Hızlı yenilemede ikinci kez başlatılırsa mevcut örneği kullan.
    auth = getAuth(app);
  }
  return auth;
}
