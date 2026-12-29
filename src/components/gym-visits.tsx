import { useLocalSearchParams } from 'expo-router';

import { useGymStudent } from '@/lib/api';

import { ErrorText, Loading, Screen } from './ui';
import { VisitList } from './visit-list';

/** Yöneticinin öğrenci sayfasından açılan ders listesi (salt okunur). */
export function GymVisits({ kind, empty }: { kind: 'lessons' | 'classes'; empty: string }) {
  const { id, gymId } = useLocalSearchParams<{ id: string; gymId: string }>();
  const query = useGymStudent(gymId, id);
  return (
    <Screen withTopInset={false} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      <ErrorText error={query.error} />
      {query.data ? <VisitList visits={query.data[kind]} empty={empty} /> : query.isLoading ? <Loading /> : null}
    </Screen>
  );
}
