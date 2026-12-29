import { router, useLocalSearchParams } from 'expo-router';

import { usePageRelationship } from '@/components/relationship-parts';
import { ErrorText, ListGroup, ListRow, ListSkeleton, Screen, Txt } from '@/components/ui';
import { useProgramHistory } from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { toLocalDateString } from '@/lib/dates';

const day = (iso: string) => formatDate(toLocalDateString(new Date(iso)));

/** Eski programlar, atanma ve bitiş tarihleriyle. Güncel program öğrenci sayfasındaki karttadır. */
export default function PastProgramsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);
  const history = useProgramHistory(id);
  const past = history.data?.filter((a) => a.endedAt) ?? [];
  // Öğrenci içeriği sadece hoca paylaşıma açtıysa görür.
  const canOpen = rel?.myRole === 'trainer' || rel?.programShared === true;

  return (
    <Screen withTopInset={false} refreshing={history.isRefetching} onRefresh={() => history.refetch()}>
      {history.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={history.error} />
      {history.data && past.length === 0 ? <Txt muted>Eski program yok.</Txt> : null}
      {past.length > 0 ? (
        <ListGroup>
          {past.map((a, i) => (
            <ListRow
              key={a.id}
              first={i === 0}
              icon="list"
              accent="purple"
              title={a.name}
              subtitle={[`${day(a.assignedAt)} – ${day(a.endedAt!)}`, a.dayNames.join(' · ')].filter(Boolean).join('\n')}
              subtitleLines={3}
              onPress={
                canOpen
                  ? () => router.push({ pathname: '/relationship/[id]/program', params: { id, assignment: a.id } })
                  : undefined
              }
            />
          ))}
        </ListGroup>
      ) : null}
    </Screen>
  );
}
