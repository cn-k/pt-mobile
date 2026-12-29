import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { Alert } from '@/components/alert';
import { Button, Card, Row, Txt, useColors } from '@/components/ui';
import { useMe } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';

const POLL_MS = 5_000;
/** Takvim ve Profil'deki uyarılar aynı anda sormasın diye son kontrol zamanı paylaşılır. */
let lastCheck = 0;

/**
 * Uyarı görünürken doğrulamayı kendiliğinden fark eder: ekran açılınca, uygulamaya geri dönülünce ve 5 saniyede bir
 * (sadece uygulama ön plandayken) Firebase'e sessizce sorar. Doğrulanınca profil yeniden alınır, uyarı kaybolur.
 */
function useAutoVerificationCheck(active: boolean, check: () => Promise<boolean>, onVerified: () => void) {
  // Fonksiyonlar her çizimde yeniden oluşabilir; zamanlayıcı yeniden kurulmasın diye ref'te tutulur.
  const latest = useRef({ check, onVerified });
  useEffect(() => {
    latest.current = { check, onVerified };
  });
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const run = async () => {
      if (AppState.currentState !== 'active' || Date.now() - lastCheck < POLL_MS / 2) return;
      lastCheck = Date.now();
      try {
        if ((await latest.current.check()) && !cancelled) latest.current.onVerified();
      } catch {
        // Ağ hatası vb.: bir sonraki denemede tekrar sorulur.
      }
    };
    run();
    const timer = setInterval(run, POLL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        lastCheck = 0;
        run();
      }
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      sub.remove();
    };
  }, [active]);
}

/** E-postası doğrulanmamış kullanıcıya uyarı. Beta'da engellemez, sadece hatırlatır. */
export function VerifyEmailBanner() {
  const c = useColors();
  const me = useMe();
  const { resendVerification, checkVerification } = useAuth();
  const [busy, setBusy] = useState<'send' | 'check' | null>(null);
  const visible = config.authMode === 'firebase' && !!me.data && !me.data.emailVerified;
  const { refetch } = me;
  useAutoVerificationCheck(visible, checkVerification, refetch);
  if (!visible || !me.data) return null;

  async function resend() {
    setBusy('send');
    try {
      await resendVerification();
      Alert.alert('Gönderildi', `${me.data?.email ?? 'E-posta adresine'} doğrulama bağlantısı gönderdik. Spam klasörüne de bak.`);
    } catch (e) {
      Alert.alert('Gönderilemedi', (e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function check() {
    setBusy('check');
    try {
      const ok = await checkVerification();
      if (ok) await me.refetch();
      else Alert.alert('Henüz doğrulanmadı', 'E-postadaki bağlantıya dokunduktan sonra tekrar dene.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
      <Txt bold>E-posta adresini doğrula</Txt>
      <Txt muted size={13}>
        {me.data.email} adresine bir doğrulama bağlantısı gönderdik. Hocaların sana e-postayla davet gönderebilmesi için gerekli. Doğrulayınca bu kutu kendiliğinden kapanır.
      </Txt>
      <Row style={{ gap: 8 }}>
        <Button small variant="secondary" title="Doğruladım" loading={busy === 'check'} onPress={check} />
        <Button small variant="secondary" title="Tekrar gönder" loading={busy === 'send'} onPress={resend} />
      </Row>
    </Card>
  );
}
