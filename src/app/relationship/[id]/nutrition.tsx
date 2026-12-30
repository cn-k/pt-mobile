import { useLocalSearchParams } from 'expo-router';

import { NutritionHome } from '@/components/nutrition-home';
import { usePageRelationship } from '@/components/relationship-parts';
import { StudentNutritionView } from '@/components/student-nutrition';
import { ErrorText, Loading, Screen } from '@/components/ui';

/** Hocaya öğrencinin beslenmesi. Öğrenci buraya bildirimden gelir ve kendi beslenmesini görür. */
export default function RelationshipNutritionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rels, rel } = usePageRelationship(id);
  if (!rel) {
    return (
      <Screen withTopInset={false}>{rels.isLoading ? <Loading /> : <ErrorText error={rels.error ?? new Error('Bulunamadı')} />}</Screen>
    );
  }
  return rel.myRole === 'student' ? <NutritionHome stacked /> : <StudentNutritionView rel={rel} />;
}
