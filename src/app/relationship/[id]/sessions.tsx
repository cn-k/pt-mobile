import { useLocalSearchParams } from 'expo-router';

import { AttendanceSection } from '@/components/relationship-parts';
import { ErrorText, Loading, Screen, SectionTitle } from '@/components/ui';
import { VisitList } from '@/components/visit-list';
import { useRelationshipVisits } from '@/lib/api';

/** Ders sayıları, derse gelme oranı ve bütün dersler durumlarıyla; derse dokununca ayrıntısı (girilen setler) açılır. */
export default function SessionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const visits = useRelationshipVisits(id);
  return (
    <Screen withTopInset={false} refreshing={visits.isRefetching} onRefresh={() => visits.refetch()}>
      <AttendanceSection relationshipId={id} />
      <SectionTitle>Bütün dersler</SectionTitle>
      <ErrorText error={visits.error} />
      {visits.data ? (
        <VisitList
          visits={visits.data.lessons}
          empty="Henüz ders yok"
          hideTrainer
          href={(v) => ({ pathname: '/session/[id]', params: { id: v.id } })}
        />
      ) : visits.isLoading ? (
        <Loading />
      ) : null}
    </Screen>
  );
}
