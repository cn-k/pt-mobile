import { GymVisits } from '@/components/gym-visits';

/** Yönetici için üyenin katıldığı grup dersleri. */
export default function GymStudentClassesScreen() {
  return <GymVisits kind="classes" empty="Henüz grup dersi yok" />;
}
