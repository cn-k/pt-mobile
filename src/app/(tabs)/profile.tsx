import { useState } from 'react';
import { Pressable, Switch } from 'react-native';

import {
  Avatar,
  Button,
  Card,
  Chip,
  ErrorText,
  Field,
  ListGroup,
  ListRow,
  Loading,
  Screen,
  SectionTitle,
  Segmented,
  Txt,
  useColors,
  Wrap,
} from '@/components/ui';
import { type CreditPolicy, type Me, useHasTrainerRelationship, useIsTrainer, useMe, usePolicy, useUpdateMe, useUpdatePolicy } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';
import { ageFrom, formatBirthDate, type Gender, GENDER_LABELS, normalizePhone, parseBirthDate } from '@/lib/profile';

export default function ProfileScreen() {
  const me = useMe();
  const { signOut } = useAuth();
  const isTrainer = useIsTrainer();
  const c = useColors();
  const [editing, setEditing] = useState(false);
  const m = me.data;

  return (
    <Screen title="Profil" refreshing={me.isRefetching} onRefresh={() => me.refetch()}>
      {me.isLoading ? <Loading /> : null}
      <ErrorText error={me.error} />
      {m ? (
        <Card style={{ alignItems: 'center', gap: 6, paddingTop: 20 }}>
          <Avatar name={m.displayName} size={72} />
          <Txt bold size={22}>
            {m.displayName}
          </Txt>
          <Txt muted size={13}>
            {[
              isTrainer ? 'Hoca' : null,
              m.birthDate ? `${ageFrom(m.birthDate)} yaş` : null,
              m.gender ? GENDER_LABELS[m.gender] : null,
              m.phone,
            ]
              .filter(Boolean)
              .join(' · ') || 'Kişisel bilgiler girilmemiş'}
          </Txt>
          <Txt muted size={13}>
            {m.email}
          </Txt>
          <Button small variant="secondary" icon="person" title={editing ? 'Kapat' : 'Bilgileri düzenle'} onPress={() => setEditing(!editing)} />
        </Card>
      ) : null}
      {m && editing ? <PersonalInfoCard me={m} onSaved={() => setEditing(false)} /> : null}

      {m ? (
        <>
          <SectionTitle>Ayarlar</SectionTitle>
          <ListGroup>
            <TrainerRow isTrainer={m.isTrainer} />
            <EmailRequestsRow enabled={m.acceptsEmailRequests} />
          </ListGroup>
        </>
      ) : null}
      {isTrainer ? <PolicySection /> : null}

      <Card style={{ padding: 0 }}>
        <Pressable onPress={() => signOut()} style={({ pressed }) => ({ padding: 14, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Txt bold color={c.danger}>
            Çıkış yap
          </Txt>
        </Pressable>
      </Card>

      <Txt muted size={12} style={{ textAlign: 'center' }}>
        Sunucu: {config.apiUrl} · {config.authMode === 'dev' ? 'Geliştirme girişi' : 'Firebase'}
      </Txt>
    </Screen>
  );
}

/**
 * Ad, doğum tarihi, cinsiyet ve telefon. Hepsi isteğe bağlı (ad hariç); bağlantılı olduğunuz hoca veya öğrenci
 * bağlantı aktifken görür.
 */
function PersonalInfoCard({ me, onSaved }: { me: Me; onSaved: () => void }) {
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
  const phone = normalizePhone(v.phone);
  // Hata yazmaya devam ederken değil, alan değiştikten ve biçim belli olduktan sonra gösterilir.
  const phoneError = phone === null && v.phone.replace(/\D/g, '').length >= 7 ? 'Geçerli bir telefon girin, ör. 0532 123 45 67' : null;

  function save() {
    const birthDate = parseBirthDate(v.birthDate);
    if (birthDate === null) {
      setError('Doğum tarihini GG.AA.YYYY olarak girin, ör. 12.04.1995');
      return;
    }
    if (phone === null) {
      setError('Geçerli bir telefon girin, ör. 0532 123 45 67');
      return;
    }
    setError(null);
    update.mutate(
      { displayName: v.name.trim(), birthDate, gender: v.gender, phone },
      {
        onSuccess: () => {
          setDraft(null);
          onSaved();
        },
      },
    );
  }

  return (
    <Card>
      <Field label="Ad soyad" value={v.name} onChangeText={(name) => set({ name })} autoCapitalize="words" />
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
        placeholder="0532 123 45 67"
        error={phoneError}
        onBlur={() => phone && phone !== v.phone && set({ phone })}
        keyboardType="phone-pad"
        maxLength={20}
      />
      <Txt muted size={13}>
        Bu bilgileri sadece hocanız veya öğrencileriniz, birlikte çalıştığınız sürece görür.
      </Txt>
      {error ? <Txt color={c.danger}>{error}</Txt> : null}
      <ErrorText error={update.error} />
      <Button
        icon={update.isSuccess && !changed ? 'check' : undefined}
        title={update.isSuccess && !changed ? 'Kaydedildi' : 'Kaydet'}
        disabled={!changed || !v.name.trim() || phone === null}
        loading={update.isPending}
        onPress={save}
      />
    </Card>
  );
}

/** Hoca özelliği: hoca ekranlarını açar. Öğrencisi olan için ekranlar her durumda açık kalır. */
function TrainerRow({ isTrainer }: { isTrainer: boolean }) {
  const update = useUpdateMe();
  const hasTrainerRelationship = useHasTrainerRelationship();
  return (
    <ListRow
      first
      icon="dumbbell"
      accent="blue"
      title="Hoca olarak kullanıyorum"
      subtitleLines={3}
      subtitle={
        update.error
          ? String((update.error as Error).message)
          : hasTrainerRelationship
            ? 'Öğrencileriniz olduğu için Programlar ve iptal kuralları her durumda açık kalır.'
            : 'Açıkken Programlar sekmesi ve iptal kuralları görünür.'
      }
      right={<Switch value={isTrainer} disabled={update.isPending} onValueChange={(v) => update.mutate({ isTrainer: v })} />}
    />
  );
}

/** E-postayla bağlantı isteği almak isteğe bağlıdır; varsayılan kapalıdır. */
function EmailRequestsRow({ enabled }: { enabled: boolean }) {
  const update = useUpdateMe();
  return (
    <ListRow
      icon="mail"
      accent="teal"
      title="E-postayla davet al"
      subtitleLines={3}
      subtitle={
        update.error
          ? String((update.error as Error).message)
          : 'Açıkken hocalar e-posta adresinizle size davet gönderebilir. Kapalıyken sadece davet kodu veya linkiyle eklenebilirsiniz.'
      }
      right={<Switch value={enabled} disabled={update.isPending} onValueChange={(v) => update.mutate({ acceptsEmailRequests: v })} />}
    />
  );
}

const WINDOW_OPTIONS = [0, 6, 12, 24, 48];

/** Hoca ayarı: öğrenci iptali ve gelmemede hak ne olur? */
function PolicySection() {
  const policy = usePolicy();
  const update = useUpdatePolicy();
  const p = policy.data;
  if (!p) return <ErrorText error={policy.error} />;

  function set(change: Partial<CreditPolicy>) {
    update.mutate(change);
  }

  return (
    <>
      <SectionTitle>İptal ve gelmeme kuralları</SectionTitle>
      <Card>
        <Txt bold>Ücretsiz iptal süresi</Txt>
        <Txt muted size={13}>
          Öğrenci derse bu süreden daha az kala iptal ederse geç iptal sayılır.
        </Txt>
        <Segmented
          options={WINDOW_OPTIONS.map((h) => ({ key: String(h), label: h === 0 ? 'Yok' : `${h} sa` }))}
          value={String(p.cancelWindowHours)}
          onChange={(k) => set({ cancelWindowHours: Number(k) })}
        />
      </Card>
      <ListGroup>
        <ListRow
          first
          icon="rules"
          accent="orange"
          title="Geç iptalde hak yansın"
          right={<Switch value={p.lateCancelBurns} onValueChange={(v) => set({ lateCancelBurns: v })} />}
        />
        <ListRow
          icon="warning"
          accent="pink"
          title="Gelmeyen öğrencinin hakkı yansın"
          right={<Switch value={p.noShowBurns} onValueChange={(v) => set({ noShowBurns: v })} />}
        />
      </ListGroup>
      <ErrorText error={update.error} />
    </>
  );
}
