import { useLocalSearchParams } from 'expo-router';

import { ParqSection } from '@/components/parq-section';
import { usePageRelationship } from '@/components/relationship-parts';
import { Loading, Screen } from '@/components/ui';

/** PAR-Q+ sağlık formu: öğrenci doldurur, hoca sonucu görür. */
export default function ParqScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);
  if (!rel) return <Loading />;
  return (
    <Screen withTopInset={false}>
      <ParqSection rel={rel} />
    </Screen>
  );
}
