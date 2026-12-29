import { useLocalSearchParams } from 'expo-router';

import { BranchPackagesCard } from '@/components/gym-packages';
import { ErrorText, Loading, Screen } from '@/components/ui';
import { useGymDetail } from '@/lib/api';

/** Salonun izinleri (sadece yönetici); yeni şube ayarları buraya eklenir. */
export default function GymPermissionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGymDetail(id);
  const { trainers = [], packagesBy, packagesByTrainer = {} } = query.data ?? {};
  return (
    <Screen title="İzinler" withTopInset={false} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      <ErrorText error={query.error} />
      {packagesBy ? (
        <BranchPackagesCard
          gymId={id}
          value={packagesBy}
          exceptions={trainers.filter((t) => (packagesByTrainer[t.id] ?? packagesBy) !== packagesBy).map((t) => t.displayName)}
        />
      ) : query.isLoading ? (
        <Loading />
      ) : null}
    </Screen>
  );
}
