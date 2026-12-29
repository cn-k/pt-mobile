import { useLocalSearchParams } from 'expo-router';

import { GymOverview } from '@/components/gym-overview';

/** Profil'den açılan salon ekranı (yönetici ve hoca). Yönetici aynı içeriği Salon sekmesinde de görür. */
export default function GymScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GymOverview id={id} />;
}
