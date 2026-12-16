import { NativeTabs } from 'expo-router/native-tabs';

import { PrivacyGate } from '@/components/privacy-gate';
import { useIsTrainer, useMe, useRelationships } from '@/lib/api';
import { PRIVACY_VERSION } from '@/lib/privacy';

export default function TabsLayout() {
  const me = useMe();
  const isTrainer = useIsTrainer();
  // Gelişimim: öğrencinin kendi sekmesi. Hocalar ancak kendileri de bir hocanın öğrencisiyse görür.
  const hasTrainer = useRelationships().data?.some((r) => r.myRole === 'student') ?? false;
  // Gizlilik metninin güncel sürümü onaylanmadan sekmeler açılmaz.
  if (me.data && me.data.privacyAcceptedVersion !== PRIVACY_VERSION) {
    return <PrivacyGate healthDataConsent={me.data.healthDataConsent} />;
  }
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Takvim</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="programs" hidden={!isTrainer}>
        <NativeTabs.Trigger.Label>Programlar</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="dumbbell" md="fitness_center" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="people" hidden={!isTrainer}>
        <NativeTabs.Trigger.Label>Öğrenciler</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2" md="group" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me" hidden={isTrainer && !hasTrainer}>
        <NativeTabs.Trigger.Label>Gelişimim</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="trending_up" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profil</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
