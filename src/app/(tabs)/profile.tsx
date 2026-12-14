import { useState } from 'react';

import { Button, Card, ErrorText, Field, Loading, Screen, Txt } from '@/components/ui';
import { useMe, useUpdateMe } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';

export default function ProfileScreen() {
  const me = useMe();
  const update = useUpdateMe();
  const { signOut } = useAuth();
  // Kullanıcı düzenlemeye başlayana kadar sunucudaki isim gösterilir.
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? me.data?.displayName ?? '';

  return (
    <Screen title="Profil" refreshing={me.isRefetching} onRefresh={() => me.refetch()}>
      {me.isLoading ? <Loading /> : null}
      <ErrorText error={me.error} />
      {me.data ? (
        <Card>
          <Field label="Ad soyad" value={name} onChangeText={setDraft} autoCapitalize="words" />
          <Txt muted size={13}>
            {me.data.email}
          </Txt>
          <ErrorText error={update.error} />
          <Button
            title={update.isSuccess && draft === null ? 'Kaydedildi' : 'Kaydet'}
            disabled={!name.trim() || name.trim() === me.data.displayName}
            loading={update.isPending}
            onPress={() => update.mutate(name.trim(), { onSuccess: () => setDraft(null) })}
          />
        </Card>
      ) : null}

      <Card>
        <Txt muted size={13}>
          Sunucu: {config.apiUrl}
        </Txt>
        <Txt muted size={13}>
          Giriş modu: {config.authMode === 'dev' ? 'Geliştirme (Firebase kapalı)' : 'Firebase'}
        </Txt>
      </Card>

      <Button variant="danger" title="Çıkış yap" onPress={() => signOut()} />
    </Screen>
  );
}
