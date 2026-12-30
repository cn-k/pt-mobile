import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { type Kind } from '@/components/measurement-form';
import { MeasurementsSection } from '@/components/measurements-section';
import { usePageRelationship } from '@/components/relationship-parts';
import { Button, Loading, Screen } from '@/components/ui';
import { headerRight } from '@/lib/header';

/** Vücut ölçümleri; hoca sağ üstten yeni ölçüm sayfasını açar. */
export default function MeasurementsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);
  const [kind, setKind] = useState<Kind>('general');
  if (!rel) return <Loading />;
  const canAdd = rel.status === 'active' && (rel.canAddMeasurement ?? rel.myRole === 'trainer');
  return (
    <>
      {canAdd ? (
        <Stack.Screen
          options={headerRight(
            <Button
              small
              icon="plus"
              title="Ölçüm ekle"
              onPress={() => router.push({ pathname: '/relationship/[id]/measurement-new', params: { id, kind } })}
            />,
          )}
        />
      ) : null}
      <Screen withTopInset={false}>
        <MeasurementsSection rel={rel} kind={kind} onKindChange={setKind} />
      </Screen>
    </>
  );
}
