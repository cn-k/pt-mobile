import { useLocalSearchParams } from 'expo-router';

import { TransferPackage } from '@/components/gym-packages';
import { PackageHistory } from '@/components/package-history';
import { PackageCard } from '@/components/relationship-parts';
import { ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { useGymStudent, usePackageHistory } from '@/lib/api';

/** Yönetici için salonun sattığı paket: işlemleri ve ödemeyi kimin aldığı dahil geçmişi. */
export default function GymPackageScreen() {
  const { id, gymId, packageId } = useLocalSearchParams<{ id: string; gymId: string; packageId: string }>();
  const query = useGymStudent(gymId, id);
  const work = query.data?.student.work ?? [];
  const mine = work.find((w) => w.packages.some((p) => p.id === packageId));
  const p = mine?.packages.find((x) => x.id === packageId);
  const history = usePackageHistory(mine?.relationshipId ?? '', packageId, !!p?.gym);

  if (query.isLoading) return <Loading />;
  return (
    <Screen
      withTopInset={false}
      refreshing={query.isRefetching || history.isRefetching}
      onRefresh={() => {
        query.refetch();
        history.refetch();
      }}>
      <ErrorText error={query.error ?? history.error} />
      {mine && p?.gym ? (
        <>
          <PackageCard
            relationshipId={mine.relationshipId}
            p={p}
            canEdit={p.gym.id === gymId}
            footer={<TransferPackage p={p} from={mine.relationshipId} work={work} />}
          />
          <PackageHistory p={p} owner={p.gym.name} entries={history.data} openSessions={false} />
        </>
      ) : query.data ? (
        <Txt muted>Paket bulunamadı.</Txt>
      ) : null}
    </Screen>
  );
}
