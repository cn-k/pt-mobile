import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch } from 'react-native';

import { Alert } from '@/components/alert';
import { TabScreen } from '@/components/tab-screen';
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
  SectionTitle,
  Segmented,
  Txt,
  useColors,
  Wrap,
} from '@/components/ui';
import { JoinWithCode } from '@/components/connect-parts';
import { GymSection } from '@/components/gym-section';
import { ManagerSection } from '@/components/manager-section';
import { ProfileSwitch } from '@/components/profile-switch';
import { VerifyEmailBanner } from '@/components/verify-email-banner';
import {
  type CreditPolicy,
  type Me,
  errorMessage,
  useDeleteAccount,
  useGyms,
  useHasTrainerRelationship,
  useIsTrainer,
  useMe,
  useMyAvailability,
  usePolicy,
  useUpdateMe,
  useUpdatePolicy,
  type NotificationSettings,
  useNotificationSettings,
  useUpdateNotificationSettings,
} from '@/lib/api';
import { setThemePreference, useThemePreference } from '@/lib/theme';
import { useAuth } from '@/lib/auth';
import { summarize } from '@/lib/availability';
import { config } from '@/lib/config';
import { useProfileMode } from '@/lib/profile-mode';
import { formatAmount, numberOrNull, toInput } from '@/lib/nutrition';
import { ageFrom, formatBirthDate, type Gender, GENDER_LABELS, normalizePhone, parseBirthDate } from '@/lib/profile';

export default function ProfileScreen() {
  const me = useMe();
  const { signOut } = useAuth();
  const hasTrainerScreens = useIsTrainer();
  // Yönetici hesabında ayarlar profile göre ayrılır; öğrenci bölümleri (hocam, sağlık verisi, e-postayla istek) hiç çıkmaz.
  const { mode } = useProfileMode();
  const isTrainer = mode === null ? hasTrainerScreens : mode === 'trainer';
  const c = useColors();
  const [editing, setEditing] = useState(false);
  const m = me.data;

  return (
    <TabScreen title="Profil" refreshing={me.isRefetching} onRefresh={() => me.refetch()}>
      {me.isLoading ? <Loading /> : null}
      <ErrorText error={me.error} />
      <VerifyEmailBanner />
      {m ? (
        <Card style={{ alignItems: 'center', gap: 6, paddingTop: 20 }}>
          <Avatar name={m.displayName} size={72} />
          <Txt bold size={22}>
            {m.displayName}
          </Txt>
          <Txt muted size={13}>
            {[
              mode === 'manager' ? 'Yönetici' : isTrainer ? 'Hoca' : null,
              m.birthDate ? `${ageFrom(m.birthDate)} yaş` : null,
              m.gender ? GENDER_LABELS[m.gender] : null,
              m.heightCm ? `${formatAmount(m.heightCm)} cm` : null,
              m.phone,
            ]
              .filter(Boolean)
              .join(' · ') || 'Kişisel bilgiler girilmemiş'}
          </Txt>
          <Txt muted size={13}>
            {m.email}
          </Txt>
          <Button
            small
            variant="secondary"
            icon="person"
            title={editing ? 'Kapat' : 'Bilgileri düzenle'}
            onPress={() => setEditing(!editing)}
          />
        </Card>
      ) : null}
      {m && editing ? <PersonalInfoCard me={m} onSaved={() => setEditing(false)} /> : null}
      <ProfileSwitch />

      {mode === 'manager' ? <ManagerSection /> : null}

      {m && mode === 'trainer' ? (
        <>
          <SectionTitle>Ayarlar</SectionTitle>
          <ListGroup>
            <AutoWorkoutRow first enabled={m.autoWorkout === true} />
          </ListGroup>
        </>
      ) : null}
      {m && mode === null ? (
        <>
          <SectionTitle>Ayarlar</SectionTitle>
          <ListGroup>
            <TrainerRow isTrainer={m.isTrainer} />
            {isTrainer ? <AutoWorkoutRow enabled={m.autoWorkout === true} /> : null}
            <EmailRequestsRow enabled={m.acceptsEmailRequests} />
            <GymAnnouncementsRow enabled={m.gymAnnouncements !== false} />
            <HealthConsentRow enabled={m.healthDataConsent} />
          </ListGroup>
        </>
      ) : null}
      {isTrainer ? <PolicySection /> : null}

      {mode === null ? (
        <>
          <SectionTitle>Hocam</SectionTitle>
          <Txt muted size={13}>
            Bir hocanın öğrencisiysen, hocanın verdiği davet kodunu buradan girebilirsin. Birden fazla hocaya bağlanabilirsin; Özetim sekmesinde hocalar arasında geçiş yaparsın.
          </Txt>
          <JoinWithCode collapsed label="Davet kodu gir" />

          <GymSection />
        </>
      ) : null}

      <SectionTitle>Görünüm</SectionTitle>
      <AppearanceCard />

      <SectionTitle>Destek</SectionTitle>
      <ListGroup>
        <ListRow
          first
          icon="chat"
          accent="green"
          title="Geri bildirim gönder"
          subtitle="Hata, eksik ya da öneri"
          onPress={() => router.push('/feedback' as Href)}
        />
        <ListRow icon="shield" accent="purple" title="Gizlilik politikası" onPress={() => router.push('/privacy' as Href)} />
      </ListGroup>

      <Card style={{ padding: 0 }}>
        <Pressable onPress={() => signOut()} style={({ pressed }) => ({ padding: 14, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Txt bold color={c.danger}>
            Çıkış yap
          </Txt>
        </Pressable>
      </Card>
      <DeleteAccountLink onDeleted={() => signOut()} />

      <Txt muted size={12} style={{ textAlign: 'center' }}>
        Sunucu: {config.apiUrl} · {config.authMode === 'dev' ? 'Geliştirme girişi' : 'Firebase'}
      </Txt>
    </TabScreen>
  );
}

/**
 * Ad, doğum tarihi, cinsiyet, boy ve telefon. Hepsi isteğe bağlı (ad hariç); bağlantılı olduğunuz hoca veya öğrenci
 * bağlantı aktifken görür.
 */
function PersonalInfoCard({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const update = useUpdateMe();
  const c = useColors();
  // Salonun üyesi ya da hocası telefonunu silemez (sunucudaki kuralla aynı).
  const inGym = (useGyms().data ?? []).some((g) => g.roles.some((r) => r !== 'manager'));
  const initial = {
    name: me.displayName,
    birthDate: me.birthDate ? formatBirthDate(me.birthDate) : '',
    gender: (me.gender ?? '') as Gender | '',
    phone: me.phone ?? '',
    height: toInput(me.heightCm),
  };
  // Boy sağlık verisidir, rızasız kaydedilmez. Eski sunucuda alan hiç gelmez.
  const heightSupported = me.heightCm !== undefined;
  // Kullanıcı düzenlemeye başlayana kadar sunucudaki değerler gösterilir.
  const [draft, setDraft] = useState<typeof initial | null>(null);
  const [error, setError] = useState<string | null>(null);
  const v = draft ?? initial;
  const set = (change: Partial<typeof initial>) => setDraft({ ...v, ...change });
  const changed = draft !== null && JSON.stringify(draft) !== JSON.stringify(initial);
  const phone = normalizePhone(v.phone);
  // Hata yazmaya devam ederken değil, alan değiştikten ve biçim belli olduktan sonra gösterilir.
  const phoneError = phone === null && v.phone.replace(/\D/g, '').length >= 7 ? 'Geçerli bir telefon girin, ör. 0532 123 45 67' : null;

  const height = numberOrNull(v.height);
  const heightValid = v.height.trim() === '' || (height !== null && height >= 50 && height <= 250);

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
      {
        displayName: v.name.trim(),
        birthDate,
        gender: v.gender,
        phone,
        // Yalnızca değişince gönderilir; bu arada başka yerden kaydedilen boyu ezmesin.
        ...(v.height !== initial.height ? { heightCm: v.height.trim() } : {}),
      },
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
      {!heightSupported ? null : me.healthDataConsent ? (
        <Field
          label="Boy (cm, isteğe bağlı)"
          value={v.height}
          onChangeText={(height) => set({ height })}
          keyboardType="decimal-pad"
          maxLength={5}
          error={v.height.length >= 3 && !heightValid ? 'Boy 50 ile 250 cm arasında olmalı' : null}
        />
      ) : (
        <Txt muted size={13}>
          Boyunu eklemek için önce Ayarlar bölümünden sağlık verisi rızası vermelisin.
        </Txt>
      )}
      <Field
        label={inGym ? 'Telefon' : 'Telefon (isteğe bağlı)'}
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
        {inGym ? ' Telefonunuzu ve e-postanızı salonunuzun yöneticisi de görür.' : ''}
      </Txt>
      {error ? <Txt color={c.danger}>{error}</Txt> : null}
      <ErrorText error={update.error} />
      <Button
        icon={update.isSuccess && !changed ? 'check' : undefined}
        title={update.isSuccess && !changed ? 'Kaydedildi' : 'Kaydet'}
        disabled={!changed || !v.name.trim() || phone === null || !heightValid}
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
      right={<Switch accessibilityLabel="Hoca olarak kullanıyorum" value={isTrainer} disabled={update.isPending} onValueChange={(v) => update.mutate({ isTrainer: v })} />}
    />
  );
}

/** Sistem / Açık / Koyu; sadece bu cihazda saklanır. */
function AppearanceCard() {
  const pref = useThemePreference();
  return (
    <Card>
      <Segmented
        options={[
          { key: 'system', label: 'Sistem' },
          { key: 'light', label: 'Açık' },
          { key: 'dark', label: 'Koyu' },
        ]}
        value={pref}
        onChange={(k) => setThemePreference(k)}
      />
      <Txt muted size={12}>
        {pref === 'system' ? 'Telefonun ayarını takip eder.' : 'Sadece bu telefonda geçerlidir.'}
      </Txt>
    </Card>
  );
}

const EVENING_HOURS = [19, 20, 21, 22, 23];
const HOURS_BEFORE = [1, 2, 3, 6, 12];
const THRESHOLDS = [0, 1, 2, 3];

/** Hocanın bildirim ayarları: kendi derslerindeki hatırlatmalar ve öğrencilerinin paket uyarısı. */
function NotificationSettingsSection() {
  const settings = useNotificationSettings();
  const update = useUpdateNotificationSettings();
  const teachesAtGym = (useGyms().data ?? []).some((g) => g.roles.includes('trainer'));
  const s = settings.data;
  if (!s) return <ErrorText error={settings.error} />;
  const set = (change: Partial<NotificationSettings>) => update.mutate(change);
  const withCurrent = (list: number[], v: number) => (list.includes(v) ? list : [...list, v].sort((a, b) => a - b));

  return (
    <>
      <SectionTitle>Bildirimler</SectionTitle>
      <Card>
        <Txt bold>Ders hatırlatması</Txt>
        <Txt muted size={13}>
          Sana ve öğrencine derslerden önce hatırlatma gider.
        </Txt>
        <Segmented
          options={[
            { key: 'evening', label: 'Önceki akşam' },
            { key: 'hours', label: 'Saatler önce' },
            { key: 'off', label: 'Kapalı' },
          ]}
          value={s.reminderMode}
          onChange={(k) => set({ reminderMode: k })}
        />
        {s.reminderMode === 'evening' ? (
          <Wrap>
            {withCurrent(EVENING_HOURS, s.eveningHour).map((h) => (
              <Chip
                key={h}
                label={`${String(h).padStart(2, '0')}:00`}
                selected={s.eveningHour === h}
                onPress={() => set({ eveningHour: h })}
              />
            ))}
          </Wrap>
        ) : s.reminderMode === 'hours' ? (
          <Wrap>
            {withCurrent(HOURS_BEFORE, s.hoursBefore).map((h) => (
              <Chip key={h} label={`${h} saat önce`} selected={s.hoursBefore === h} onPress={() => set({ hoursBefore: h })} />
            ))}
          </Wrap>
        ) : null}
        <Txt muted size={12}>
          {s.reminderMode === 'evening'
            ? `Dersten önceki akşam ${String(s.eveningHour).padStart(2, '0')}:00'de "Yarın dersin var".`
            : s.reminderMode === 'hours'
              ? `Dersten ${s.hoursBefore} saat önce.`
              : teachesAtGym
                ? 'Hatırlatma gönderilmez. Yalnızca grup dersine katılan üyelere önceki akşam gider.'
                : 'Hatırlatma gönderilmez.'}
        </Txt>
      </Card>
      <Card>
        <Txt bold>Paket uyarısı</Txt>
        <Txt muted size={13}>
          Öğrencinin kalan hakkı bu sayıya düşünce sana ve öğrencine haber verilir.
        </Txt>
        <Segmented
          options={withCurrent(THRESHOLDS, s.lowCreditThreshold).map((n) => ({ key: String(n), label: n === 0 ? 'Bitince' : `${n} kala` }))}
          value={String(s.lowCreditThreshold)}
          onChange={(k) => set({ lowCreditThreshold: Number(k) })}
        />
      </Card>
      <ErrorText error={update.error} />
    </>
  );
}

/** Vücut ölçümleri (sağlık verisi) için açık rıza. Geri alınırsa ölçümler silinir. */
function HealthConsentRow({ enabled }: { enabled: boolean }) {
  const update = useUpdateMe();

  function change(v: boolean) {
    if (v) return update.mutate({ healthDataConsent: true });
    Alert.alert(
      'Açık rızayı geri al',
      'Boyun, vücut ölçümlerin, sağlık formun ve beslenme kayıtların silinir, yenisi kaydedilemez. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Geri al ve sil', style: 'destructive', onPress: () => update.mutate({ healthDataConsent: false }) },
      ],
    );
  }

  return (
    <ListRow
      icon="heart"
      accent="pink"
      title="Sağlık verilerim için açık rıza"
      subtitleLines={3}
      subtitle={
        update.error
          ? String((update.error as Error).message)
          : enabled
            ? 'Ölçümlerin, sağlık formun ve beslenmen kaydedilebilir. Kapatırsan silinir.'
            : 'Kapalıyken ölçüm, sağlık formu ve beslenme kaydedilemez.'
      }
      right={<Switch accessibilityLabel="Sağlık verilerim için açık rıza" value={enabled} disabled={update.isPending} onValueChange={change} />}
    />
  );
}

/** Hoca: programı atanmış öğrencilerin derslerine sıradaki antrenman dersten ~24 saat önce kendiliğinden eklenir; varsayılan kapalıdır. */
function AutoWorkoutRow({ enabled, first }: { enabled: boolean; first?: boolean }) {
  const update = useUpdateMe();
  return (
    <ListRow
      first={first}
      icon="repeat"
      accent="purple"
      title="Sıradaki antrenmanı otomatik ekle"
      subtitleLines={4}
      subtitle={
        update.error
          ? String((update.error as Error).message)
          : enabled
            ? 'Programı atanmış öğrencilerin derslerine sıradaki gün dersten yaklaşık 24 saat önce eklenir. Ders yapılmazsa sıra ilerlemez. Değiştirebilir ya da kaldırabilirsin; kaldırdığın derse tekrar eklenmez.'
            : 'Antrenmanı derse kendin eklersin. Açarsan programı atanmış öğrencilerin derslerine sıradaki gün dersten bir gün önce kendiliğinden eklenir.'
      }
      right={<Switch accessibilityLabel="Sıradaki antrenmanı otomatik ekle" value={enabled} disabled={update.isPending} onValueChange={(v) => update.mutate({ autoWorkout: v })} />}
    />
  );
}

/** E-postayla bağlantı isteği almak isteğe bağlıdır; varsayılan kapalıdır. */
/** Yalnızca bir salonun üyesine görünür. */
function GymAnnouncementsRow({ enabled }: { enabled: boolean }) {
  const update = useUpdateMe();
  const member = (useGyms().data ?? []).some((g) => g.roles.includes('student'));
  if (!member) return null;
  return (
    <ListRow
      icon="bell"
      accent="orange"
      title="Salon duyuruları"
      subtitleLines={3}
      subtitle={
        update.error
          ? String((update.error as Error).message)
          : 'Salonun yeni grup dersleri bildirim olarak gelsin. Kapalıyken de Bildirimler listesinde görünür.'
      }
      right={<Switch accessibilityLabel="Salon duyuruları" value={enabled} disabled={update.isPending} onValueChange={(v) => update.mutate({ gymAnnouncements: v })} />}
    />
  );
}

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
      right={<Switch accessibilityLabel="E-postayla davet al" value={enabled} disabled={update.isPending} onValueChange={(v) => update.mutate({ acceptsEmailRequests: v })} />}
    />
  );
}

/** Hesabı silme: iki adımlı onay; geri alınamaz. */
function DeleteAccountLink({ onDeleted }: { onDeleted: () => void }) {
  const c = useColors();
  const remove = useDeleteAccount();

  function confirm() {
    Alert.alert(
      'Hesabını sil',
      'E-posta, telefon, doğum tarihi, cinsiyet ve ölçümlerin silinir; öğrencilerinle ve hocalarınla çalışman biter, gelecek derslerin iptal edilir. ' +
        'Adın, karşı tarafın geçmiş derslerinde ve paketlerinde "(hesap silindi)" ekiyle kalır. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Hesabımı sil',
          style: 'destructive',
          onPress: () =>
            remove.mutate(undefined, {
              onSuccess: () =>
                Alert.alert('Hesabın silindi', 'Bizi kullandığın için teşekkürler.', [{ text: 'Tamam', onPress: onDeleted }]),
              onError: (e) => Alert.alert('Hesap silinemedi', errorMessage(e)),
            }),
        },
      ],
    );
  }

  return (
    <Pressable
      onPress={confirm}
      disabled={remove.isPending}
      accessibilityRole="button"
      style={({ pressed }) => ({ alignItems: 'center', padding: 6, opacity: remove.isPending ? 0.4 : pressed ? 0.6 : 1 })}>
      <Txt size={13} color={c.danger}>
        {remove.isPending ? 'Hesap siliniyor…' : 'Hesabımı sil'}
      </Txt>
    </Pressable>
  );
}

const WINDOW_OPTIONS = [0, 6, 12, 24, 48];

/** Hoca ayarı: öğrenci iptali ve gelmemede hak ne olur? */
function PolicySection() {
  const policy = usePolicy();
  const update = useUpdatePolicy();
  const availability = useMyAvailability();
  const p = policy.data;
  if (!p) return <ErrorText error={policy.error} />;

  function set(change: Partial<CreditPolicy>) {
    update.mutate(change);
  }

  return (
    <>
      <SectionTitle>Çalışma saatleri</SectionTitle>
      <ListGroup>
        <ListRow
          first
          icon="clock"
          accent="teal"
          title="Çalışma saatleri"
          subtitle={
            availability.data
              ? availability.data.slots.length > 0
                ? summarize(availability.data.slots)
                : availability.data.restricted
                  ? 'Tüm saatler kapalı'
                  : 'Girilmedi: öğrenciler her saate ders isteyebilir'
              : undefined
          }
          subtitleLines={2}
          onPress={() => router.push('/availability' as Href)}
        />
      </ListGroup>
      <NotificationSettingsSection />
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
          icon="personOff"
          accent="pink"
          title="Gelmeyen öğrencinin hakkı yansın"
          right={<Switch value={p.noShowBurns} onValueChange={(v) => set({ noShowBurns: v })} />}
        />
      </ListGroup>
      <ErrorText error={update.error} />
    </>
  );
}
