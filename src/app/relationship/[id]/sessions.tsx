import { useLocalSearchParams } from 'expo-router';

import { AttendanceSection, HistorySection } from '@/components/relationship-parts';
import { Screen } from '@/components/ui';

/** Ders sayıları, derse gelme oranı ve geçmiş dersler. */
export default function SessionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen withTopInset={false}>
      <AttendanceSection relationshipId={id} />
      <HistorySection relationshipId={id} limit={10} title="Geçmiş dersler" emptyText="Henüz yapılan ders yok." />
    </Screen>
  );
}
