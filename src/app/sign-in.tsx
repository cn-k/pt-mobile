import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { Alert } from '@/components/alert';
import { Button, Card, CheckRow, Chip, ErrorText, Field, Screen, Txt, useColors, Wrap } from '@/components/ui';
import { useInvitePreview } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';
import { clearPendingInvite, readPendingInvite } from '@/lib/pending-invite';
import { isValidEmail } from '@/lib/profile';

export default function SignInScreen() {
  const { signIn, signUp, resetPassword } = useAuth();
  const c = useColors();
  // Davet linkinden gelen kişi çoğunlukla yeni öğrencidir: kayıt açık gelir, "Hoca mısın?" sorulmaz.
  const params = useLocalSearchParams<{ invite?: string }>();
  const [mode, setMode] = useState<'signIn' | 'signUp'>(params.invite ? 'signUp' : 'signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isTrainer, setIsTrainer] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // Uygulama kapanıp açılınca adres parametresi kaybolur; saklanan davet yine görünsün ki başkası girecekse vazgeçebilsin.
  const [storedInvite, setStoredInvite] = useState<string | null>(null);
  const [inviteDismissed, setInviteDismissed] = useState(false);
  useEffect(() => {
    readPendingInvite().then(setStoredInvite);
  }, []);
  const invite = inviteDismissed ? null : (params.invite ?? storedInvite);
  const { trainerName } = useInvitePreview(invite);

  async function dismissInvite() {
    await clearPendingInvite();
    setInviteDismissed(true);
  }

  async function forgotPassword() {
    setError(null);
    if (!isValidEmail(email)) return setError(new Error('Şifre sıfırlama bağlantısı için önce e-posta adresini yaz'));
    try {
      await resetPassword(email);
      Alert.alert('E-postanı kontrol et', `${email.trim()} adresine bir hesap kayıtlıysa şifre sıfırlama bağlantısı gönderdik.`);
    } catch (e) {
      setError(e);
    }
  }

  const isDev = config.authMode === 'dev';

  async function submit() {
    setError(null);
    if (!isValidEmail(email)) return setError(new Error('Geçerli bir e-posta girin, ör. ad@ornek.com'));
    if (!isDev && password.length < 6) return setError(new Error('Şifre en az 6 karakter olmalı'));
    if (mode === 'signUp' && !name.trim()) return setError(new Error('Adınızı girin'));
    if (mode === 'signUp' && !agreed) return setError(new Error('Devam etmek için gizlilik politikasını onaylayın'));
    setBusy(true);
    try {
      if (mode === 'signIn') await signIn(email, password);
      else await signUp(email, password, name.trim(), isTrainer);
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
        {invite ? (
          <Card>
            <Txt bold>{trainerName ? `${trainerName} seni davet etti` : 'Hocanın davetiyle geldin'}</Txt>
            <Txt muted size={13}>
              Davet kodu {invite}. Hesabını oluştur ya da giriş yap; ardından daveti kabul edeceğin ekran açılacak.
            </Txt>
            <Txt size={14} color={c.primary} onPress={dismissInvite}>
              Bu davet benim değil
            </Txt>
          </Card>
        ) : null}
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
          {mode === 'signUp' && !invite ? (
            <>
              <Txt>Hoca mısın?</Txt>
              <Wrap>
                <Chip label="Hayır, ders alıyorum" selected={!isTrainer} onPress={() => setIsTrainer(false)} />
                <Chip label="Evet, hocayım" selected={isTrainer} onPress={() => setIsTrainer(true)} />
              </Wrap>
              <Txt muted size={13}>
                Hocalar program yazar, öğrenci davet eder ve paket ekler. Bunu Profil ekranından sonradan değiştirebilirsin.
              </Txt>
            </>
          ) : null}
          {mode === 'signUp' ? (
            <CheckRow checked={agreed} onChange={setAgreed}>
              <Txt size={14}>
                <Txt size={14} color={c.primary} onPress={() => router.push('/privacy' as Href)}>
                  Gizlilik politikasını ve aydınlatma metnini
                </Txt>{' '}
                okudum, kabul ediyorum.
              </Txt>
            </CheckRow>
          ) : null}
          {mode === 'signIn' && !isDev ? (
            <Txt size={14} color={c.primary} onPress={forgotPassword}>
              Şifremi unuttum
            </Txt>
          ) : null}
          <ErrorText error={error} />
          <Button
            title={mode === 'signIn' ? 'Giriş yap' : 'Hesap oluştur'}
            disabled={mode === 'signUp' && !agreed}
            onPress={submit}
            loading={busy}
          />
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
