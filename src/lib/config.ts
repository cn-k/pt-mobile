/**
 * Uygulama ayarları. Değerler .env dosyasından gelir (EXPO_PUBLIC_ ile başlayanlar uygulamaya gömülür,
 * bu yüzden buraya gizli bilgi konmaz). Firebase'in web ayarları gizli değildir.
 */
import Constants from 'expo-constants';

export type AuthMode = 'dev' | 'firebase';

/**
 * Backend address. If EXPO_PUBLIC_API_URL is not set, during development the backend is assumed to run on
 * the same computer as the Expo dev server (port 7070), so the address follows the computer's current IP.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return devHost ? `http://${devHost}:7070` : 'http://localhost:7070';
}

export const config = {
  apiUrl: resolveApiUrl(),
  authMode: (process.env.EXPO_PUBLIC_AUTH_MODE === 'firebase' ? 'firebase' : 'dev') as AuthMode,
  firebase: {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  },
};
