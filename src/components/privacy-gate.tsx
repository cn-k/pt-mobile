import { type Href, router } from 'expo-router';
import { useState } from 'react';

import { Alert } from '@/components/alert';
import { Button, Card, CheckRow, ErrorText, Screen, Txt, useColors } from '@/components/ui';
import { useAcceptPrivacy, useUpdateMe } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { PRIVACY_VERSION } from '@/lib/privacy';

/**
 * Gizlilik metninin güncel sürümünü onaylamamış kullanıcıya (eski hesaplar, metin değişince herkes)
 * sekmelerden önce gösterilir. Sağlık verileri için açık rıza isteğe bağlıdır; metin değişince kapsamı da
 * değişmiş olabileceği için kutu boş gelir ve yeniden işaretlenmesi istenir.
 */
export function PrivacyGate({ healthDataConsent }: { healthDataConsent: boolean }) {
  const c = useColors();
  const { signOut } = useAuth();
  const accept = useAcceptPrivacy();
  const updateMe = useUpdateMe();
  const [agreed, setAgreed] = useState(false);
  const [health, setHealth] = useState(false);

  function submit() {
    if (!healthDataConsent || health) return save();
    Alert.alert(
      'Sağlık verilerin silinsin mi?',
      'Sağlık verisi kutusunu işaretlemedin. Devam edersen boyun, vücut ölçümlerin, sağlık formun ve beslenme kayıtların silinir. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil ve devam et', style: 'destructive', onPress: save },
      ],
    );
  }

  // Hata düğmenin üstünde gösterilir.
  async function save() {
    if (health !== healthDataConsent) await updateMe.mutateAsync({ healthDataConsent: health });
    await accept.mutateAsync(PRIVACY_VERSION);
  }

  return (
    <Screen title="Gizlilik">
      <Card>
        <Txt bold>Verilerin nasıl işleniyor?</Txt>
        <Txt size={14}>
          Ders, paket ve antrenman bilgilerini birlikte çalıştığın hoca veya öğrencilerle paylaşırız. Bir salona bağlanırsan salon
          yönetimi üyeliğini, derslerini ve paketini görebilir; ölçümlerini, sağlık formunu, beslenmeni ve antrenmanlarını göremez. Verilerin
          reklam için kullanılmaz, satılmaz. Hesabını istediğin zaman Profil&apos;den silebilirsin.
        </Txt>
        <Txt size={13} color={c.primary} onPress={() => router.push('/privacy' as Href)}>
          Gizlilik politikası ve aydınlatma metnini oku
        </Txt>
      </Card>
      <Card>
        <CheckRow checked={agreed} onChange={setAgreed}>
          <Txt size={14}>Gizlilik politikasını ve aydınlatma metnini okudum, kabul ediyorum.</Txt>
        </CheckRow>
        <CheckRow checked={health} onChange={setHealth}>
          <Txt size={14}>
            Sağlık verilerimin (vücut ölçümleri, sağlık formu ve beslenme bilgileri) işlenmesine açık rıza veriyorum.{' '}
            <Txt muted size={13}>
              İsteğe bağlı. Vermezsen ölçüm, sağlık formu ve beslenme kaydedilemez; sonra Profil&apos;den değiştirebilirsin.
            </Txt>
          </Txt>
        </CheckRow>
        {healthDataConsent && !health ? (
          <Txt size={13} color={c.warning}>
            Daha önce rıza vermiştin. Metin değiştiği için yeniden işaretlemen gerekiyor; işaretlemezsen kayıtlı sağlık verilerin silinir.
          </Txt>
        ) : null}
      </Card>
      <ErrorText error={accept.error ?? updateMe.error} />
      <Button icon="check" title="Devam et" disabled={!agreed} loading={accept.isPending || updateMe.isPending} onPress={submit} />
      <Button variant="secondary" title="Çıkış yap" onPress={() => signOut()} />
    </Screen>
  );
}
