import { useLocalSearchParams } from 'expo-router';

import { MeasurementsSection } from '@/components/measurements-section';
import { usePageRelationship } from '@/components/relationship-parts';
import { Loading, Screen } from '@/components/ui';

/** Vücut ölçümleri. `add=1` ile ekleme formu açık gelir. */
export default function MeasurementsScreen() {
  const { id, add } = useLocalSearchParams<{ id: string; add?: string }>();
  const { rel } = usePageRelationship(id);
  if (!rel) return <Loading />;
  return (
    <Screen withTopInset={false}>
      <MeasurementsSection rel={rel} initiallyAdding={add === '1'} />
    </Screen>
  );
}
