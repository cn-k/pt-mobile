import { useLocalSearchParams } from 'expo-router';

import { PackageHistory } from '@/components/package-history';
import { PackageCard, usePageRelationship } from '@/components/relationship-parts';
import { ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { useCredits, usePackageHistory } from '@/lib/api';

/** Bir paketin özeti, hocanın işlemleri ve açılışından kapanışına kadar geçmişi. */
export default function PackageScreen() {
  const { id, packageId } = useLocalSearchParams<{ id: string; packageId: string }>();
  const { rel } = usePageRelationship(id);
  const credits = useCredits(id);
  const history = usePackageHistory(id, packageId);

  if (credits.isLoading || !rel) return <Loading />;
  const p = credits.data?.packages.find((x) => x.id === packageId);
  // Paketi yalnızca sahibi oluşturur, düzeltir ve kapatır.
  const owner = p?.gym?.name ?? rel.trainer.displayName;

  return (
    <Screen
      withTopInset={false}
      refreshing={credits.isRefetching || history.isRefetching}
      onRefresh={() => {
        credits.refetch();
        history.refetch();
      }}>
      <ErrorText error={credits.error ?? history.error} />
      {p ? (
        <>
          <PackageCard relationshipId={id} p={p} canEdit={credits.data?.myRole === 'trainer' && !p.gym} />
          <PackageHistory p={p} owner={owner} entries={history.data} openSessions />
        </>
      ) : (
        <Txt muted>Paket bulunamadı.</Txt>
      )}
    </Screen>
  );
}
