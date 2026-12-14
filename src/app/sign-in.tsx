import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { Button, Card, ErrorText, Field, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';

export default function SignInScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const isDev = config.authMode === 'dev';

  async function submit() {
    setError(null);
    if (!email.includes('@')) return setError(new Error('Geçerli bir e-posta girin'));
    if (!isDev && password.length < 6) return setError(new Error('Şifre en az 6 karakter olmalı'));
    if (mode === 'signUp' && !name.trim()) return setError(new Error('Adınızı girin'));
    setBusy(true);
    try {
      if (mode === 'signIn') await signIn(email, password);
      else await signUp(email, password, name.trim());
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen title={mode === 'signIn' ? 'Giriş yap' : 'Hesap oluştur'}>
        <Txt muted>Hocalar ve öğrenciler için ders takvimi.</Txt>
        {isDev ? (
          <Card>
            <Txt bold>Geliştirme modu</Txt>
            <Txt muted size={13}>
              Firebase kapalı, şifre gerekmez. Farklı e-postalarla girip hoca ve öğrenci olarak deneyebilirsiniz.
            </Txt>
          </Card>
        ) : null}
        <Card>
          {mode === 'signUp' ? (
            <Field label="Ad soyad" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" />
          ) : null}
          <Field
            label="E-posta"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          {!isDev ? (
            <Field
              label="Şifre"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType={mode === 'signUp' ? 'newPassword' : 'password'}
            />
          ) : null}
          <ErrorText error={error} />
          <Button title={mode === 'signIn' ? 'Giriş yap' : 'Hesap oluştur'} onPress={submit} loading={busy} />
        </Card>
        <Button
          variant="secondary"
          title={mode === 'signIn' ? 'Hesabın yok mu? Kayıt ol' : 'Zaten hesabın var mı? Giriş yap'}
          onPress={() => {
            setError(null);
            setMode(mode === 'signIn' ? 'signUp' : 'signIn');
          }}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
