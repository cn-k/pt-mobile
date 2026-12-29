import { useLocalSearchParams } from 'expo-router';

import { usePageRelationship } from '@/components/relationship-parts';
import { ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { VisitList } from '@/components/visit-list';
import { useRelationshipVisits } from '@/lib/api';

/** Öğrencinin katıldığı grup dersleri: öğrenciye hepsi, hocaya yalnızca birlikte çalıştıkları salonunkiler. */
export default function ClassesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);
  const visits = useRelationshipVisits(id);
  return (
    <Screen withTopInset={false} refreshing={visits.isRefetching} onRefresh={() => visits.refetch()}>
      {rel?.myRole === 'trainer' && rel.gym ? (
        <Txt muted size={14}>
          Öğrencinin {rel.gym.name} salonunda katıldığı grup dersleri.
        </Txt>
      ) : null}
      <ErrorText error={visits.error} />
      {visits.data ? (
        <VisitList
          visits={visits.data.classes ?? []}
          empty="Henüz grup dersi yok"
          // Geçmiş ders, salondan ayrılmış öğrenciye açılmaz.
          href={(v) => (v.status === 'scheduled' ? { pathname: '/class/[id]', params: { id: v.id } } : null)}
        />
      ) : visits.isLoading ? (
        <Loading />
      ) : null}
    </Screen>
  );
}
