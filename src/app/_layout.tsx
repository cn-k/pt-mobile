import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { AuthProvider, useAuth } from '@/lib/auth';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }));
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

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerBackTitle: 'Geri' }}>
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="session/new" options={{ title: 'Ders iste', presentation: 'modal' }} />
          <Stack.Screen name="session/[id]" options={{ title: 'Ders' }} />
          <Stack.Screen name="invite/[code]" options={{ title: 'Davet' }} />
          <Stack.Screen name="program/[id]" options={{ title: 'Program' }} />
          <Stack.Screen name="relationship/[id]/index" options={{ title: 'Öğrenci' }} />
          <Stack.Screen name="relationship/[id]/progress" options={{ title: 'Gelişim' }} />
          <Stack.Screen name="relationship/[id]/measurements" options={{ title: 'Ölçümler' }} />
          <Stack.Screen name="relationship/[id]/sessions" options={{ title: 'Dersler' }} />
          <Stack.Screen name="relationship/[id]/packages" options={{ title: 'Paketler' }} />
          <Stack.Screen name="invite-student" options={{ title: 'Öğrenci davet et', presentation: 'modal' }} />
          <Stack.Screen name="session/workout/[id]" options={{ title: 'Antrenman' }} />
        </Stack.Protected>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
