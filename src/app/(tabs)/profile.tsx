import { useState } from 'react';
import { Switch, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt, useColors, Wrap } from '@/components/ui';
import { type CreditPolicy, type Me, useHasTrainerRelationship, useIsTrainer, useMe, usePolicy, useUpdateMe, useUpdatePolicy } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';
import { formatBirthDate, type Gender, GENDER_LABELS, parseBirthDate } from '@/lib/profile';

export default function ProfileScreen() {
  const me = useMe();
  const { signOut } = useAuth();
  const isTrainer = useIsTrainer();

  return (
    <Screen title="Profil" refreshing={me.isRefetching} onRefresh={() => me.refetch()}>
      {me.isLoading ? <Loading /> : null}
      <ErrorText error={me.error} />
      {me.data ? <PersonalInfoCard me={me.data} /> : null}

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

/**
 * Ad, doğum tarihi, cinsiyet ve telefon. Hepsi isteğe bağlı (ad hariç); bağlantılı olduğunuz hoca veya öğrenci
 * bağlantı aktifken görür.
 */
function PersonalInfoCard({ me }: { me: Me }) {
  const update = useUpdateMe();
  const c = useColors();
  const initial = {
    name: me.displayName,
    birthDate: me.birthDate ? formatBirthDate(me.birthDate) : '',
    gender: (me.gender ?? '') as Gender | '',
    phone: me.phone ?? '',
  };
  // Kullanıcı düzenlemeye başlayana kadar sunucudaki değerler gösterilir.
  const [draft, setDraft] = useState<typeof initial | null>(null);
  const [error, setError] = useState<string | null>(null);
  const v = draft ?? initial;
  const set = (change: Partial<typeof initial>) => setDraft({ ...v, ...change });
  const changed = draft !== null && JSON.stringify(draft) !== JSON.stringify(initial);

  function save() {
    const birthDate = parseBirthDate(v.birthDate);
    if (birthDate === null) {
      setError('Doğum tarihini GG.AA.YYYY olarak girin, ör. 12.04.1995');
      return;
    }
    setError(null);
    update.mutate(
      { displayName: v.name.trim(), birthDate, gender: v.gender, phone: v.phone.trim() },
      { onSuccess: () => setDraft(null) },
    );
  }

  return (
    <Card>
      <Field label="Ad soyad" value={v.name} onChangeText={(name) => set({ name })} autoCapitalize="words" />
      <Txt muted size={13}>
        {me.email}
      </Txt>
      <Field
        label="Doğum tarihi (isteğe bağlı)"
        value={v.birthDate}
        onChangeText={(birthDate) => set({ birthDate })}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      <Txt size={13} muted>
        Cinsiyet (isteğe bağlı)
      </Txt>
      <Wrap>
        {(Object.keys(GENDER_LABELS) as Gender[]).map((g) => (
          <Chip key={g} label={GENDER_LABELS[g]} selected={v.gender === g} onPress={() => set({ gender: v.gender === g ? '' : g })} />
        ))}
      </Wrap>
      <Field
        label="Telefon (isteğe bağlı)"
        value={v.phone}
        onChangeText={(phone) => set({ phone })}
        placeholder="+90 5xx xxx xx xx"
        keyboardType="phone-pad"
        maxLength={20}
      />
      <Txt muted size={13}>
        Bu bilgileri sadece bağlantılı olduğunuz hoca veya öğrenciler, bağlantı sürerken görür.
      </Txt>
      {error ? <Txt color={c.danger}>{error}</Txt> : null}
      <ErrorText error={update.error} />
      <Button
        title={update.isSuccess && !changed ? 'Kaydedildi' : 'Kaydet'}
        disabled={!changed || !v.name.trim()}
        loading={update.isPending}
        onPress={save}
      />
    </Card>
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
