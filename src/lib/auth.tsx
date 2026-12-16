import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from '@firebase/auth';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import { api, setTokenProvider } from './api';
import { config } from './config';
import { firebaseAuth } from './firebase';
import { PRIVACY_VERSION } from './privacy';
import { unregisterPush } from './push';

type AuthUser = { email: string };

type AuthState = {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string, isTrainer: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  /** Doğrulama e-postasını yeniden gönderir. */
  resendVerification: () => Promise<void>;
  /** Firebase'den güncel doğrulama durumunu alır; doğrulandıysa yeni token sunucuya da yansır. */
  checkVerification: () => Promise<boolean>;
  /** Şifre sıfırlama e-postası gönderir (sadece Firebase modunda). */
  resetPassword: (email: string) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);
const DEV_EMAIL_KEY = 'dev-auth-email';
/** Geliştirme modunda giriş yapan e-posta; token sağlayıcısı bunu okur. */
let devEmail: string | null = null;

/**
 * İki mod: "firebase" gerçek Firebase girişi yapar; "dev" Firebase olmadan sadece e-postayla girer ve
 * backend'e "dev:eposta" token'ı gönderir (backend'in de AUTH_MODE=dev olması gerekir).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (config.authMode === 'dev') {
      setTokenProvider(async () => (devEmail ? `dev:${devEmail}` : null));
      AsyncStorage.getItem(DEV_EMAIL_KEY).then((email) => {
        devEmail = email;
        setUser(email ? { email } : null);
        setLoading(false);
      });
      return;
    }

    const auth = firebaseAuth();
    setTokenProvider(async () => (auth.currentUser ? auth.currentUser.getIdToken() : null));
    return onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser?.email ? { email: fbUser.email } : null);
      setLoading(false);
    });
  }, []);

  const state: AuthState = {
    user,
    loading,
    async signIn(email, password) {
      const normalized = email.trim().toLowerCase();
      if (config.authMode === 'dev') {
        await AsyncStorage.setItem(DEV_EMAIL_KEY, normalized);
        devEmail = normalized;
        setUser({ email: normalized });
        return;
      }
      try {
        await signInWithEmailAndPassword(firebaseAuth(), normalized, password);
      } catch (e) {
        throw new Error(firebaseMessage(e));
      }
    },
    async signUp(email, password, displayName, isTrainer) {
      const normalized = email.trim().toLowerCase();
      if (config.authMode === 'dev') {
        await AsyncStorage.setItem(DEV_EMAIL_KEY, normalized);
        devEmail = normalized;
      } else {
        try {
          const cred = await createUserWithEmailAndPassword(firebaseAuth(), normalized, password);
          await updateProfile(cred.user, { displayName });
          // Doğrulama e-postası; gönderilemezse kayıt yine tamamlanır, uygulamadaki uyarıdan tekrar gönderilebilir.
          firebaseAuth().languageCode = 'tr';
          sendEmailVerification(cred.user).catch(() => {});
        } catch (e) {
          throw new Error(firebaseMessage(e));
        }
      }
      // İsmi ve hoca tercihini backend'e kaydet (kullanıcı ilk istekte otomatik oluşur).
      await api('/api/me', { method: 'PATCH', body: { displayName, isTrainer } });
      // Kayıt formunda gizlilik metni onaylandı (onay kutusu işaretlenmeden kayıt olunamaz).
      await api('/api/me/privacy-consent', { method: 'POST', body: { version: PRIVACY_VERSION } });
      setUser({ email: normalized });
    },
    async resendVerification() {
      const current = firebaseAuth().currentUser;
      if (!current) return;
      try {
        firebaseAuth().languageCode = 'tr';
        await sendEmailVerification(current);
      } catch (e) {
        throw new Error(firebaseMessage(e));
      }
    },
    async checkVerification() {
      const current = firebaseAuth().currentUser;
      if (!current) return false;
      await current.reload();
      // Yeni token email_verified bilgisini taşır; sunucu bir sonraki istekte kaydeder.
      await current.getIdToken(true);
      return current.emailVerified;
    },
    async resetPassword(email) {
      try {
        firebaseAuth().languageCode = 'tr';
        await sendPasswordResetEmail(firebaseAuth(), email.trim().toLowerCase());
      } catch (e) {
        const code = (e as { code?: string })?.code;
        // Hesabın var olup olmadığı belli olmasın: kayıtlı olmayan adres için de aynı yanıt.
        if (code === 'auth/user-not-found') return;
        throw new Error(firebaseMessage(e));
      }
    },
    async signOut() {
      await unregisterPush();
      if (config.authMode === 'dev') {
        await AsyncStorage.removeItem(DEV_EMAIL_KEY);
        devEmail = null;
        setUser(null);
      } else {
        await firebaseSignOut(firebaseAuth());
      }
      queryClient.clear();
    },
  };

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı');
  return ctx;
}

function firebaseMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-posta veya şifre hatalı';
    case 'auth/email-already-in-use':
      return 'Bu e-posta ile zaten bir hesap var';
    case 'auth/weak-password':
      return 'Şifre en az 6 karakter olmalı';
    case 'auth/invalid-email':
      return 'Geçerli bir e-posta girin';
    case 'auth/too-many-requests':
      return 'Çok fazla deneme yapıldı, biraz sonra tekrar deneyin';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı yok';
    default:
      return 'Giriş yapılamadı, tekrar deneyin';
  }
}
