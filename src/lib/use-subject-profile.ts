import { type Relationship, useCounterpartProfile, useMe } from '@/lib/api';

/** Ölçümü yapılan kişinin (öğrencinin) profili: hocada karşı tarafın, öğrencide kendi profili. */
export function useSubjectProfile(rel: Relationship) {
  const isTrainer = rel.myRole === 'trainer';
  const counterpart = useCounterpartProfile(rel.id, isTrainer);
  const me = useMe();
  return isTrainer ? counterpart.data : me.data;
}
