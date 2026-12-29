import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { NewPackageCard, PackageCard } from '@/components/relationship-parts';
import { Card, ErrorText, Loading, Screen, SectionTitle, Txt } from '@/components/ui';
import { useGymStudent } from '@/lib/api';

/**
 * Yönetici için üyenin paketleri, hocaya göre. Salonun sattığı paketi yönetici buradan ekler; dokununca işlemleri ve
 * geçmişi açılır. Hocanın eklediği salt okunurdur. `add=1`: tek seçenek varsa paket formu açık gelir.
 */
export default function GymStudentPackagesScreen() {
  const { id, gymId, add } = useLocalSearchParams<{ id: string; gymId: string; add?: string }>();
  const query = useGymStudent(gymId, id);

  if (!query.data) {
    return <Screen withTopInset={false}>{query.error ? <ErrorText error={query.error} /> : <Loading />}</Screen>;
  }
  const { work } = query.data.student;
  const openForm = add === '1' && work.filter((w) => w.packagesBy === 'gym').length === 1;

  return (
    <Screen withTopInset={false} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      {work.map((w) => (
        <View key={w.relationshipId} style={{ gap: 8 }}>
          <SectionTitle>{w.trainer.displayName}</SectionTitle>
          {w.linked === false ? (
            <Txt muted size={14}>
              Bu hocayla çalışması salonda sürmüyor. Yalnızca salonun sattığı paketler görünür.
            </Txt>
          ) : null}
          {w.packagesBy === 'gym' ? <NewPackageCard relationshipId={w.relationshipId} gymId={gymId} initiallyOpen={openForm} /> : null}
          {w.packages.length > 0 ? (
            w.packages.map((p) => {
              const ours = p.gym?.id === gymId;
              return (
                <PackageCard
                  key={p.id}
                  relationshipId={w.relationshipId}
                  p={p}
                  canEdit={false}
                  onPress={
                    ours
                      ? () =>
                          router.push({
                            pathname: '/gym-student/[id]/package/[packageId]',
                            params: { id, gymId, packageId: p.id },
                          })
                      : undefined
                  }
                />
              );
            })
          ) : (
            <Card>
              <Txt muted size={14}>
                Paket yok
              </Txt>
            </Card>
          )}
        </View>
      ))}
    </Screen>
  );
}
