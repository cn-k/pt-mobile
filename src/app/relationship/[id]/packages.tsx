import { router, useLocalSearchParams } from 'expo-router';

import { NewPackageCard, PackageCard, SummaryCard, usePageRelationship } from '@/components/relationship-parts';
import { ErrorText, Loading, Screen, SectionTitle, Txt } from '@/components/ui';
import { useCredits } from '@/lib/api';

/** Kalan haklar ve paket listesi; bir paketin geçmişi kendi sayfasında. */
export default function PackagesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);
  const credits = useCredits(id);

  if (credits.isLoading) return <Loading />;
  const c = credits.data;

  return (
    <Screen withTopInset={false} refreshing={credits.isRefetching} onRefresh={() => credits.refetch()}>
      <ErrorText error={credits.error} />
      {c ? (
        <>
          <SummaryCard c={c} />
          {c.myRole === 'trainer' && rel?.status === 'active' ? (
            c.packagesBy ? (
              <Txt muted>
                Paketleri {c.packagesBy.name} yönetimi ekler. Yaptığın dersler paketten kendiliğinden düşer.
              </Txt>
            ) : (
              <NewPackageCard relationshipId={id} />
            )
          ) : null}

          <SectionTitle>Paketler</SectionTitle>
          {c.packages.length === 0 ? (
            <Txt muted>
              {c.packagesBy ? 'Henüz paket yok.' : c.myRole === 'trainer' ? 'Henüz paket eklemediniz.' : 'Hocanız henüz paket eklemedi.'}
            </Txt>
          ) : null}
          {c.packages.map((p) => (
            <PackageCard
              key={p.id}
              relationshipId={id}
              p={p}
              canEdit={c.myRole === 'trainer' && !p.gym}
              onPress={() => router.push({ pathname: '/relationship/[id]/package/[packageId]', params: { id, packageId: p.id } })}
            />
          ))}

        </>
      ) : null}
    </Screen>
  );
}
