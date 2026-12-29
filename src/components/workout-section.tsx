import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import {
  errorMessage,
  type Session,
  useAttachWorkout,
  useDetachWorkout,
  useProgram,
  usePrograms,
  useRelationships,
  useStartEmptyWorkout,
  useWorkout,
} from '@/lib/api';

import { Alert } from './alert';
import { Icon } from './icon';
import { activeParticipants } from './session-row';
import { Button, Card, Chip, ErrorText, IconButton, ListGroup, ListRow, Row, Screen, SectionTitle, Txt, useColors, Wrap } from './ui';

const ATTACHABLE: Session['status'][] = ['requested', 'scheduled', 'completed'];

/** Ders detayındaki antrenman kartı: hoca program gününü ekler, iki taraf setleri girer. */
export function WorkoutSection({ session }: { session: Session }) {
  const c = useColors();
  const isTrainer = session.myRole === 'trainer';
  // Grup dersinde her öğrencinin antrenmanı ayrıdır; hoca kiminkine baktığını seçer.
  const members = session.isGroup && isTrainer ? activeParticipants(session) : [];
  const [chosenStudent, setChosenStudent] = useState<string | null>(null);
  const member = members.find((p) => p.userId === chosenStudent) ?? members[0];
  const studentId = member?.userId;
  const workout = useWorkout(session.id, studentId);
  const attach = useAttachWorkout(session.id, studentId);
  const startEmpty = useStartEmptyWorkout(session.id, studentId);
  const detach = useDetachWorkout(session.id, studentId);
  const [picking, setPicking] = useState(false);
  const rels = useRelationships();
  const relationshipId = member?.relationshipId ?? session.relationshipId;
  const assignedProgramId = rels.data?.find((r) => r.id === relationshipId)?.assignedProgram?.id ?? null;

  const w = workout.data?.workout ?? null;
  const suggestion = workout.data?.suggestion ?? null;
  const canPlan = isTrainer && ATTACHABLE.includes(session.status) && (w === null || w.canEditPlan);

  if (!w && !canPlan && members.length === 0) return null;

  const openWorkout = () =>
    router.push({ pathname: '/session/workout/[id]', params: { id: session.id, ...(studentId ? { studentId } : {}) } });

  /** Grup dersinde antrenman herkese birden ya da sadece seçili öğrenciye verilir. */
  function forWhom(run: (allStudents: boolean) => void) {
    if (members.length < 2) return run(false);
    Alert.alert('Kime verilsin?', 'Seti girilmiş öğrencilerin antrenmanı değişmez.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: `Sadece ${member.displayName.split(' ')[0]}`, onPress: () => run(false) },
      { text: 'Herkese', onPress: () => run(true) },
    ]);
  }

  const loggedCount = w ? w.exercises.reduce((n, e) => n + e.loggedSets.length, 0) : 0;
  const plannedCount = w ? w.exercises.reduce((n, e) => n + e.sets, 0) : 0;

  function confirmDetach() {
    Alert.alert('Antrenmanı kaldır', 'Bu dersin antrenman planı kaldırılacak.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Kaldır',
        style: 'destructive',
        onPress: () => detach.mutate(undefined, { onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
      },
    ]);
  }

  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: c.accent.teal, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="dumbbell" size={17} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold>{w ? w.name : 'Antrenman'}</Txt>
          <Txt muted size={13}>
            {w ? `${w.exercises.length} egzersiz · ${loggedCount}/${plannedCount} set girildi` : 'Bu derse henüz antrenman eklenmedi'}
          </Txt>
        </View>
      </Row>
      {members.length > 0 ? (
        <Wrap>
          {members.map((p) => (
            <Chip key={p.userId} label={p.displayName.split(' ')[0]} selected={p.userId === studentId} onPress={() => setChosenStudent(p.userId)} />
          ))}
        </Wrap>
      ) : null}
      <ErrorText error={workout.error ?? attach.error ?? startEmpty.error} />
      {w ? (
        <>
          {plannedCount > 0 ? (
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.chip, overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, (loggedCount / plannedCount) * 100)}%`, height: 6, backgroundColor: c.success }} />
            </View>
          ) : null}
          <Button
            variant="secondary"
            icon={w.exercises.length === 0 && w.canEditExercises ? 'plus' : 'list'}
            title={w.exercises.length === 0 && w.canEditExercises ? 'Egzersiz ekle' : 'Antrenmanı görüntüle'}
            onPress={openWorkout}
          />
          {canPlan && w.canEditPlan ? (
            <Row>
              <View style={{ flex: 1 }}>
                <Button small variant="secondary" title="Değiştir" onPress={() => setPicking(true)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button small variant="secondary" title="Kaldır" loading={detach.isPending} onPress={confirmDetach} />
              </View>
            </Row>
          ) : null}
        </>
      ) : suggestion && canPlan ? (
        <View style={{ gap: 8 }}>
          <Txt muted size={13}>
            Sıradaki antrenman · {suggestion.programName}
          </Txt>
          <Button
            icon="plus"
            title={`${suggestion.name} ekle`}
            loading={attach.isPending}
            onPress={() =>
              forWhom((allStudents) =>
                attach.mutate({ programDayId: suggestion.programDayId, allStudents }, { onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
              )
            }
          />
          <Button small variant="secondary" title="Başka antrenman seç" onPress={() => setPicking(true)} />
        </View>
      ) : (
        <Button
          variant="secondary"
          icon="plus"
          title="Antrenman ekle"
          loading={attach.isPending || startEmpty.isPending}
          onPress={() => setPicking(true)}
        />
      )}
      <ProgramDayPicker
        assignedProgramId={assignedProgramId}
        studentName={(member ?? session.students[0])?.displayName.split(' ')[0] ?? 'Öğrenci'}
        visible={picking}
        onClose={() => setPicking(false)}
        key={studentId}
        onPick={(dayId) => {
          setPicking(false);
          forWhom((allStudents) =>
            attach.mutate({ programDayId: dayId, allStudents }, { onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
          );
        }}
        onEmpty={() => {
          setPicking(false);
          forWhom((allStudents) =>
            startEmpty.mutate(
              { allStudents },
              { onSuccess: openWorkout, onError: (e) => Alert.alert('Hata', errorMessage(e)) },
            ),
          );
        }}
      />
    </Card>
  );
}

/**
 * Antrenman seçici. Üstte program (öğrenciye atanmış program önce gelir, "Değiştir" ile başka program seçilir),
 * altında programın günleri büyük kartlar olarak; her kartta egzersizlerin ilk birkaçı görünür. Güne dokununca eklenir.
 */
function ProgramDayPicker({
  assignedProgramId,
  studentName,
  visible,
  onClose,
  onPick,
  onEmpty,
}: {
  assignedProgramId: string | null;
  studentName: string;
  visible: boolean;
  onClose: () => void;
  onPick: (programDayId: string) => void;
  /** Programsız, boş antrenman başlatır. */
  onEmpty: () => void;
}) {
  const c = useColors();
  const programs = usePrograms();
  const all = programs.data ?? [];
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const selectedId = chosenId ?? (all.some((p) => p.id === assignedProgramId) ? assignedProgramId : (all[0]?.id ?? null));
  const selected = all.find((p) => p.id === selectedId) ?? null;
  const detail = useProgram(selectedId);
  // Atanmış programı olmayan öğrencide ilk program yine açılır; atanmış sanılmasın.
  const noAssigned = !all.some((p) => p.id === assignedProgramId);

  function close() {
    setChosenId(null);
    setSwitching(false);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <Screen title="Antrenman seç" right={<IconButton icon="xmark" accessibilityLabel="Kapat" onPress={close} />}>
        <ErrorText error={programs.error} />
        <ListGroup>
          <ListRow
            first
            icon="plus"
            accent="green"
            title="Programsız başla"
            subtitle="Boş antrenman; egzersizleri derste tek tek eklersiniz"
            onPress={onEmpty}
          />
        </ListGroup>
        {programs.data && all.length === 0 ? (
          <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
            <Txt bold>Henüz programınız yok</Txt>
            <Txt muted size={13} style={{ textAlign: 'center' }}>
              Program yazarsanız günlerinden birini derse ekleyebilirsiniz. Ya da yukarıdan programsız başlayın.
            </Txt>
            <Button
              small
              variant="secondary"
              icon="plus"
              title="Program oluştur"
              onPress={() => {
                close();
                router.push({ pathname: '/program/[id]', params: { id: 'new' } });
              }}
            />
          </Card>
        ) : null}

        {selected ? (
          <>
            <SectionTitle>{noAssigned ? 'Programların' : 'Program'}</SectionTitle>
            {noAssigned ? (
              <Txt muted size={13}>
                {studentName} için atanmış program yok. Bir gün seçersen yalnızca bu derse eklenir.
              </Txt>
            ) : null}
            <ListGroup>
              <ListRow
                first
                icon="list"
                accent="teal"
                title={selected.name}
                subtitle={selected.id === assignedProgramId ? 'Öğrenciye atanmış program' : `${selected.days.length} gün`}
                onPress={all.length > 1 ? () => setSwitching(!switching) : undefined}
                right={
                  all.length > 1 ? (
                    <Txt size={14} color={c.primary}>
                      {switching ? 'Kapat' : 'Değiştir'}
                    </Txt>
                  ) : undefined
                }
              />
              {switching
                ? all
                    .filter((p) => p.id !== selected.id)
                    .map((p) => (
                      <ListRow
                        key={p.id}
                        icon="list"
                        accent={p.id === assignedProgramId ? 'teal' : 'blue'}
                        title={p.name}
                        subtitle={p.id === assignedProgramId ? 'Atanmış · ' + p.days.length + ' gün' : `${p.days.length} gün`}
                        onPress={() => {
                          setChosenId(p.id);
                          setSwitching(false);
                        }}
                      />
                    ))
                : null}
            </ListGroup>

            <SectionTitle>Gün seçin</SectionTitle>
            {selected.days.length === 0 ? <Txt muted>Bu programda gün yok.</Txt> : null}
            {selected.days.map((d, i) => {
              const exercises = detail.data?.days.find((x) => x.id === d.id)?.exercises ?? [];
              const preview = exercises.slice(0, 3).map((e) => e.exercise.name);
              const more = exercises.length - preview.length;
              return (
                <Pressable key={d.id} onPress={() => onPick(d.id)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
                  <Card style={{ gap: 8 }}>
                    <Row style={{ gap: 12 }}>
                      <View
                        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                        <Txt bold color={c.primary}>
                          {i + 1}
                        </Txt>
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Txt bold size={17}>
                          {d.name}
                        </Txt>
                        <Txt muted size={13}>
                          {d.exerciseCount} egzersiz
                        </Txt>
                      </View>
                      <Icon name="plus" size={18} color={c.primary} />
                    </Row>
                    {preview.length > 0 ? (
                      <Txt muted size={13} numberOfLines={2}>
                        {preview.join(' · ')}
                        {more > 0 ? ` · +${more}` : ''}
                      </Txt>
                    ) : null}
                  </Card>
                </Pressable>
              );
            })}
          </>
        ) : null}
      </Screen>
    </Modal>
  );
}
