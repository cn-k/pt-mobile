import { router } from 'expo-router';

import { type ProgramAssignment, type Relationship, useProgramHistory } from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { toLocalDateString } from '@/lib/dates';

import { AssignedProgramCard } from './relationship-parts';
import { ErrorText, ListGroup, ListRow, SectionTitle, Txt } from './ui';

const day = (iso: string) => formatDate(toLocalDateString(new Date(iso)));

function openProgram(relationshipId: string, assignmentId?: string) {
  router.push({
    pathname: '/relationship/[id]/program',
    params: assignmentId ? { id: relationshipId, assignment: assignmentId } : { id: relationshipId },
  });
}

/** Programlar sekmesi: güncel program en üstte, altında tarihleriyle eskiler. */
export function ProgramTab({ rel }: { rel: Relationship }) {
  const history = useProgramHistory(rel.id);
  const isTrainer = rel.myRole === 'trainer';
  const active = rel.status === 'active';
  // Öğrenci ayrıntıları sadece hoca paylaşıma açtıysa görür.
  const canOpen = isTrainer || rel.programShared;
  const current = history.data?.find((a) => !a.endedAt);
  const past = history.data?.filter((a) => a.endedAt) ?? [];
  const since = current ? `${day(current.assignedAt)} tarihinden beri` : undefined;

  return (
    <>
      <SectionTitle>Güncel program</SectionTitle>
      {isTrainer && active ? (
        <AssignedProgramCard rel={rel} since={since} onOpen={rel.assignedProgram ? () => openProgram(rel.id) : undefined} />
      ) : rel.assignedProgram ? (
        <ListGroup>
          <ListRow
            first
            icon="list"
            accent="teal"
            title={rel.assignedProgram.name}
            subtitle={[rel.assignedProgram.dayNames.join(' · '), since].filter(Boolean).join('\n')}
            subtitleLines={3}
            onPress={canOpen ? () => openProgram(rel.id) : undefined}
          />
        </ListGroup>
      ) : (
        <Txt muted>{isTrainer ? 'Güncel program yok.' : 'Hocan henüz program atamadı.'}</Txt>
      )}

      <ErrorText error={history.error} />
      {past.length > 0 ? (
        <>
          <SectionTitle>Eski programlar</SectionTitle>
          <ListGroup>
            {past.map((a, i) => (
              <PastRow key={a.id} a={a} first={i === 0} onPress={canOpen ? () => openProgram(rel.id, a.id) : undefined} />
            ))}
          </ListGroup>
        </>
      ) : null}
    </>
  );
}

function PastRow({ a, first, onPress }: { a: ProgramAssignment; first: boolean; onPress?: () => void }) {
  return (
    <ListRow
      first={first}
      icon="list"
      accent="purple"
      title={a.name}
      subtitle={[`${day(a.assignedAt)} – ${day(a.endedAt!)}`, a.dayNames.join(' · ')].filter(Boolean).join('\n')}
      subtitleLines={3}
      onPress={onPress}
    />
  );
}
