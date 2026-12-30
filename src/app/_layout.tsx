import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { AlertHost } from '@/components/alert';
import { ToastHost } from '@/components/toast';
import { UpgradeRequired } from '@/components/upgrade-required';
import { IconButton } from '@/components/ui';

import { AuthProvider, useAuth } from '@/lib/auth';
import { takePendingInvite } from '@/lib/pending-invite';
import { loadProfileMode } from '@/lib/profile-mode';
import { registerForPush } from '@/lib/push';
import { useAppRefresh } from '@/lib/refresh';
import { initSentry, Sentry } from '@/lib/sentry';
import { loadThemePreference } from '@/lib/theme';
import { useUpgradeRequired } from '@/lib/upgrade';

initSentry();
SplashScreen.preventAutoHideAsync();

/**
 * Modal ekranlar: iOS'ta sayfa aşağıdan açılır ve geri oku olmaz, bu yüzden sol üste kapatma düğmesi konur.
 * Android'de modal normal ekran gibi açılır; başlıktaki geri oku ve sistemin geri hareketi zaten vardır.
 */
const modalOptions = (title: string) => ({
  title,
  presentation: 'modal' as const,
  headerLeft:
    Platform.OS === 'ios' ? () => <IconButton icon="xmark" accessibilityLabel="Kapat" onPress={() => router.back()} /> : undefined,
});

function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }));
  // Saklı görünüm tercihini (Açık/Koyu) uygula. Modül düzeyinde çağırmayın: paketlemede bu dosya Node'da da
  // çalıştırılır ve AsyncStorage orada `window` bulamayıp derlemeyi düşürür.
  useEffect(() => {
    loadThemePreference();
    loadProfileMode();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();
  const scheme = useColorScheme();
  const upgradeRequired = useUpgradeRequired();
  useAppRefresh();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  // Oturum açılınca cihazı bildirimler için kaydet (Expo Go'da atlanır).
  useEffect(() => {
    if (user) registerForPush();
  }, [user]);

  // Davet linkiyle gelip giriş yapan kişiyi davet ekranına geri götür.
  useEffect(() => {
    if (!user) return;
    takePendingInvite().then((code) => {
      if (code) router.push({ pathname: '/invite/[code]', params: { code } });
    });
  }, [user]);

  if (loading) return null;
  if (upgradeRequired) return <UpgradeRequired />;

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerBackTitle: 'Geri' }}>
        {/* Korunan ekranda guard düşerse açıkça yönlendir; yoksa Router yığındaki ilk açık ekrana (ör. gizlilik metni) düşebilir. */}
        <Stack.Protected guard={!!user} redirectTo={{ name: 'sign-in' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="session/new" options={modalOptions('Ders iste')} />
          <Stack.Screen name="session/[id]" options={{ title: 'Ders' }} />
          <Stack.Screen name="personal/new" options={modalOptions('Antrenman ekle')} />
          <Stack.Screen name="personal/[id]" options={{ title: 'Antrenmanım' }} />
          <Stack.Screen name="notifications" options={{ title: 'Bildirimler' }} />
          <Stack.Screen name="class/new" options={modalOptions('Grup dersi ekle')} />
          <Stack.Screen name="class/edit/[id]" options={modalOptions('Dersi düzenle')} />
          <Stack.Screen name="class/[id]" options={{ title: 'Grup dersi' }} />
          {/* Salon ekranları başlığı ve düğmesini geri butonunun altında, sekmelerdeki gibi `Screen` ile çizer. */}
          <Stack.Screen name="gym/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="gym/[id]/classes" options={{ title: '' }} />
          <Stack.Screen name="gym/[id]/trainers" options={{ title: '' }} />
          <Stack.Screen name="gym/[id]/managers" options={{ title: '' }} />
          <Stack.Screen name="gym/[id]/permissions" options={{ title: '' }} />
          <Stack.Screen name="gym/[id]/info" options={{ title: '' }} />
          <Stack.Screen name="gym/new" options={modalOptions('Yeni şube')} />
          <Stack.Screen name="gym-reports" options={{ title: '' }} />
          <Stack.Screen name="gym-trainer/[id]" options={{ title: 'Hoca' }} />
          <Stack.Screen name="gym-student/[id]/index" options={{ title: 'Öğrenci' }} />
          <Stack.Screen name="gym-student/[id]/packages" options={{ title: 'Paketler' }} />
          <Stack.Screen name="gym-student/[id]/package/[packageId]" options={{ title: 'Paket' }} />
          <Stack.Screen name="gym-student/[id]/lessons" options={{ title: 'Dersler' }} />
          <Stack.Screen name="gym-student/[id]/classes" options={{ title: 'Grup dersleri' }} />
          <Stack.Screen name="program/[id]" options={{ title: 'Program' }} />
          <Stack.Screen name="relationship/[id]/index" options={{ title: 'Öğrenci' }} />
          <Stack.Screen name="relationship/[id]/progress" options={{ title: 'Antrenman gelişimi' }} />
          <Stack.Screen name="relationship/[id]/measurements" options={{ title: 'Ölçümler' }} />
          <Stack.Screen name="relationship/[id]/measurement-new" options={modalOptions('Yeni ölçüm')} />
          <Stack.Screen name="relationship/[id]/parq" options={{ title: 'Sağlık formu' }} />
          <Stack.Screen name="relationship/[id]/nutrition" options={{ title: '' }} />
          <Stack.Screen name="relationship/[id]/personal" options={{ title: 'Kendi antrenmanları' }} />
          <Stack.Screen name="relationship/[id]/sessions" options={{ title: 'Dersler' }} />
          <Stack.Screen name="relationship/[id]/classes" options={{ title: 'Grup dersleri' }} />
          <Stack.Screen name="relationship/[id]/packages" options={{ title: 'Paketler' }} />
          <Stack.Screen name="relationship/[id]/note" options={{ title: 'Notlarım' }} />
          <Stack.Screen name="relationship/[id]/permissions" options={{ title: 'İzinler' }} />
          <Stack.Screen name="relationship/[id]/programs" options={{ title: 'Eski programlar' }} />
          <Stack.Screen name="relationship/[id]/package/[packageId]" options={{ title: 'Paket' }} />
          <Stack.Screen name="relationship/[id]/program" options={{ title: 'Program' }} />
          <Stack.Screen name="invite-student" options={modalOptions('Öğrenci davet et')} />
          <Stack.Screen name="session/workout/[id]" options={{ title: 'Antrenman' }} />
          <Stack.Screen name="availability" options={{ title: 'Çalışma saatleri' }} />
          <Stack.Screen name="my-nutrition" options={{ title: '' }} />
          <Stack.Screen name="nutrition/setup" options={modalOptions('Günlük hedefin')} />
          <Stack.Screen name="nutrition/add" options={modalOptions('Yemek ekle')} />
          <Stack.Screen name="nutrition/entry" options={modalOptions('Kaydı düzenle')} />
          <Stack.Screen name="nutrition/settings" options={{ title: 'Beslenme ayarları' }} />
          <Stack.Screen name="feedback" options={modalOptions('Geri bildirim')} />
        </Stack.Protected>
        <Stack.Protected guard={!user} redirectTo={{ name: '(tabs)' }}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
        {/* Davet linki oturum açık olmasa da açılır; ekran giriş yoksa kodu saklayıp girişe yönlendirir. */}
        <Stack.Screen name="invite/[code]" options={{ title: 'Davet' }} />
        <Stack.Screen name="privacy" options={{ title: 'Gizlilik politikası' }} />
      </Stack>
      <ToastHost />
      <AlertHost />
    </ThemeProvider>
  );
}

export default Sentry.wrap(RootLayout);
