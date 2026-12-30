import { NativeTabs } from 'expo-router/native-tabs';

import { PrivacyGate } from '@/components/privacy-gate';
import { Loading, useColors } from '@/components/ui';
import { useGyms, useIsTrainer, useMe, useRelationships } from '@/lib/api';
import { PRIVACY_VERSION } from '@/lib/privacy';
import { useProfileMode } from '@/lib/profile-mode';

export default function TabsLayout() {
  const c = useColors();
  const me = useMe();
  const hasTrainerTabs = useIsTrainer();
  const gyms = useGyms();
  const { mode } = useProfileMode();
  // Yönetici hesabında sekmeler profile göre: yönetici Takvim/Salon/Öğrenciler/Profil, hoca Takvim/Programlar/Öğrenciler/Profil.
  const isTrainer = mode === null ? hasTrainerTabs : mode === 'trainer';
  // Özetim: öğrencinin kendi sekmesi. Hocalar ancak kendileri de bir hocanın öğrencisiyse görür, yönetici hiç görmez.
  const hasTrainer = useRelationships().data?.some((r) => r.myRole === 'student') ?? false;
  // Gizlilik metninin güncel sürümü onaylanmadan sekmeler açılmaz.
  if (me.data && me.data.privacyAcceptedVersion !== PRIVACY_VERSION) {
    return <PrivacyGate healthDataConsent={me.data.healthDataConsent} />;
  }
  // Sekmeler değişince gezinme sıfırlanır; açılışta yanlış sekmeler görünüp değişmesin.
  if (me.isLoading || gyms.isLoading) return <Loading />;
  return (
    <NativeTabs tintColor={c.primary} indicatorColor={c.primaryTint}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Takvim</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      </NativeTabs.Trigger>
      {/* Hoca program şablonlarını, öğrenci kendi programlarını yazar. */}
      <NativeTabs.Trigger name="programs" hidden={mode === 'manager'}>
        <NativeTabs.Trigger.Label>Programlar</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="dumbbell" md="fitness_center" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="gym" hidden={mode !== 'manager'}>
        <NativeTabs.Trigger.Label>Salon</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="building.2" md="apartment" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="people" hidden={!isTrainer && mode !== 'manager'}>
        <NativeTabs.Trigger.Label>Öğrenciler</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2" md="group" />
      </NativeTabs.Trigger>
      {/* Beslenme yalnızca öğrencide; kendisi de öğrenci olan hoca kendi beslenmesine Özetim'den girer. */}
      <NativeTabs.Trigger name="nutrition" hidden={mode !== null || isTrainer}>
        <NativeTabs.Trigger.Label>Beslenme</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me" hidden={mode !== null || (isTrainer && !hasTrainer)}>
        <NativeTabs.Trigger.Label>Özetim</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="trending_up" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profil</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
