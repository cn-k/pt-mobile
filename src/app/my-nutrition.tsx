import { NutritionHome } from '@/components/nutrition-home';

/** Kendisi de öğrenci olan hocanın kendi beslenmesi; Beslenme sekmesi hocada olmadığı için Özetim'den açılır. */
export default function MyNutritionScreen() {
  return <NutritionHome stacked />;
}
