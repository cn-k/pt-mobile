import { Stack, useLocalSearchParams } from 'expo-router';

import { RelationshipOverview } from '@/components/relationship-overview';
import { useRelationships } from '@/lib/api';

/** Hoca için öğrencinin sayfası; öğrenci için kendi özeti (Gelişimim ile aynı görünüm). */
export default function RelationshipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rel = useRelationships().data?.find((r) => r.id === id);
  return (
    <>
      <Stack.Screen options={{ title: rel?.myRole === 'student' ? 'Gelişimim' : '' }} />
      <RelationshipOverview id={id} />
    </>
  );
}
