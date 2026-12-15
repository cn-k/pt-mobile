import { useState } from 'react';
import { Switch, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt, Wrap } from '@/components/ui';
import { type CreditPolicy, useHasTrainerRelationship, useIsTrainer, useMe, usePolicy, useUpdateMe, useUpdatePolicy } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';

export default function ProfileScreen() {
  const me = useMe();
  const update = useUpdateMe();
  const { signOut } = useAuth();
  const isTrainer = useIsTrainer();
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
            onPress={() => update.mutate({ displayName: name.trim() }, { onSuccess: () => setDraft(null) })}
          />
        </Card>
      ) : null}

      {me.data ? <TrainerCard isTrainer={me.data.isTrainer} /> : null}
      {me.data ? <EmailRequestsCard enabled={me.data.acceptsEmailRequests} /> : null}
      {isTrainer ? <PolicyCard /> : null}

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

/** Hoca özelliği: hoca ekranlarını açar. Öğrencisi olan için ekranlar her durumda açık kalır. */
function TrainerCard({ isTrainer }: { isTrainer: boolean }) {
  const update = useUpdateMe();
  const hasTrainerRelationship = useHasTrainerRelationship();
  return (
    <Card>
      <Row>
        <View style={{ flex: 1 }}>
          <Txt>Hoca olarak kullanıyorum</Txt>
        </View>
        <Switch
          value={isTrainer}
          disabled={update.isPending}
          onValueChange={(v) => update.mutate({ isTrainer: v })}
        />
      </Row>
      <Txt muted size={13}>
        {hasTrainerRelationship
          ? 'Öğrencileriniz olduğu için Programlar ve iptal kuralları her durumda açık kalır.'
          : 'Açıkken Programlar sekmesi ve iptal kuralları görünür.'}
      </Txt>
      <ErrorText error={update.error} />
    </Card>
  );
}

/** E-postayla bağlantı isteği almak isteğe bağlıdır; varsayılan kapalıdır. */
function EmailRequestsCard({ enabled }: { enabled: boolean }) {
  const update = useUpdateMe();
  return (
    <Card>
      <Row>
        <View style={{ flex: 1 }}>
          <Txt>E-posta adresimle bana bağlantı isteği gönderilebilsin</Txt>
        </View>
        <Switch
          value={enabled}
          disabled={update.isPending}
          onValueChange={(v) => update.mutate({ acceptsEmailRequests: v })}
        />
      </Row>
      <Txt muted size={13}>
        Kapalıyken size sadece davet linki veya koduyla bağlanılabilir. İstekleri yine siz onaylarsınız.
      </Txt>
      <ErrorText error={update.error} />
    </Card>
  );
}

const WINDOW_OPTIONS = [0, 6, 12, 24, 48];

/** Hoca ayarı: öğrenci iptali ve gelmemede hak ne olur? */
function PolicyCard() {
  const policy = usePolicy();
  const update = useUpdatePolicy();
  const p = policy.data;
  if (!p) return <ErrorText error={policy.error} />;

  function set(change: Partial<CreditPolicy>) {
    update.mutate(change);
  }

  return (
    <Card>
      <Txt bold>İptal ve gelmeme kuralları</Txt>
      <Txt muted size={13}>
        Hoca olarak öğrencilerinize uygulanır. Öğrenci derse bu süreden daha az kala iptal ederse geç iptal sayılır.
      </Txt>
      <Txt size={13}>Ücretsiz iptal süresi (dersten önce)</Txt>
      <Wrap>
        {WINDOW_OPTIONS.map((h) => (
          <Chip
            key={h}
            label={h === 0 ? 'Süre yok' : `${h} saat`}
            selected={p.cancelWindowHours === h}
            onPress={() => set({ cancelWindowHours: h })}
          />
        ))}
      </Wrap>
      <Row>
        <View style={{ flex: 1 }}>
          <Txt>Geç iptalde hak yansın</Txt>
        </View>
        <Switch value={p.lateCancelBurns} onValueChange={(v) => set({ lateCancelBurns: v })} />
      </Row>
      <Row>
        <View style={{ flex: 1 }}>
          <Txt>Gelmeyen öğrencinin hakkı yansın</Txt>
        </View>
        <Switch value={p.noShowBurns} onValueChange={(v) => set({ noShowBurns: v })} />
      </Row>
      <ErrorText error={update.error} />
    </Card>
  );
}
