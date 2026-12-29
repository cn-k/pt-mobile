import { GymVisits } from '@/components/gym-visits';

/** Yönetici için üyenin salona görünen birebir ve ortak dersleri. */
export default function GymStudentLessonsScreen() {
  return <GymVisits kind="lessons" empty="Henüz ders yok" />;
}
