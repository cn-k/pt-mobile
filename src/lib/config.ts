/**
 * Uygulama ayarları. Değerler .env dosyasından gelir (EXPO_PUBLIC_ ile başlayanlar uygulamaya gömülür,
 * bu yüzden buraya gizli bilgi konmaz). Firebase'in web ayarları gizli değildir.
 */
export type AuthMode = 'dev' | 'firebase';

export const config = {
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:7070').replace(/\/$/, ''),
  authMode: (process.env.EXPO_PUBLIC_AUTH_MODE === 'firebase' ? 'firebase' : 'dev') as AuthMode,
  firebase: {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  },
};
