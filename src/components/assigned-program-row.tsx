import { router } from 'expo-router';

import { type Relationship, useProgramHistory } from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { toLocalDateString } from '@/lib/dates';

import { ListRow } from './ui';

/** Öğrenciye: hocasının atadığı program. Hoca paylaştıysa dokununca içeriği açılır. */
export function AssignedProgramRow({ rel, first, showTrainer }: { rel: Relationship; first?: boolean; showTrainer?: boolean }) {
  const current = useProgramHistory(rel.id).data?.find((a) => !a.endedAt);
  if (!rel.assignedProgram) return null;
  const days = rel.assignedProgram.dayNames.join(' · ');
  return (
    <ListRow
      first={first}
      icon="list"
      accent="teal"
      title={rel.assignedProgram.name}
      subtitleLines={4}
      subtitle={[
        showTrainer ? rel.trainer.displayName : null,
        days || null,
        current ? `${formatDate(toLocalDateString(new Date(current.assignedAt)))} tarihinden beri` : null,
        rel.programShared ? null : 'Egzersizlerini hocan izin verirse görürsün',
      ]
        .filter(Boolean)
        .join('\n')}
      onPress={rel.programShared ? () => router.push({ pathname: '/relationship/[id]/program', params: { id: rel.id } }) : undefined}
    />
  );
}
