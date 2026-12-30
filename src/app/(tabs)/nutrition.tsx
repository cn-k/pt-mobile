import { NutritionHome } from '@/components/nutrition-home';
import { useRefreshOnFocus } from '@/lib/refresh';

export default function NutritionTab() {
  useRefreshOnFocus();
  return <NutritionHome />;
}
