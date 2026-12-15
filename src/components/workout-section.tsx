import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Pressable, View } from 'react-native';

import {
  errorMessage,
  type Session,
  useAttachWorkout,
  useDetachWorkout,
  usePrograms,
  useRelationships,
  useWorkout,
} from '@/lib/api';

import { Button, Card, ErrorText, Row, Screen, Txt, useColors } from './ui';

const ATTACHABLE: Session['status'][] = ['requested', 'scheduled', 'completed'];

/** Ders detayındaki antrenman kartı: hoca program gününü ekler, iki taraf setleri girer. */
export function WorkoutSection({ session }: { session: Session }) {
  const workout = useWorkout(session.id);
  const attach = useAttachWorkout(session.id);
  const detach = useDetachWorkout(session.id);
  const [picking, setPicking] = useState(false);
  const rels = useRelationships();
  const assignedProgramId = rels.data?.find((r) => r.id === session.relationshipId)?.assignedProgram?.id ?? null;

  const w = workout.data?.workout ?? null;
  const isTrainer = session.myRole === 'trainer';
  const canPlan = isTrainer && ATTACHABLE.includes(session.status) && (w === null || w.canEditPlan);

  if (!w && !canPlan) return null;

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
      <Txt bold>Antrenman</Txt>
      <ErrorText error={workout.error ?? attach.error} />
      {w ? (
        <>
          <Txt size={18} bold>
            {w.name}
          </Txt>
          <Txt muted size={13}>
            {w.exercises.length} egzersiz · {loggedCount}/{plannedCount} set girildi
          </Txt>
          <Button
            title={w.canLog ? 'Antrenmanı aç' : 'Antrenmanı görüntüle'}
            onPress={() => router.push({ pathname: '/session/workout/[id]', params: { id: session.id } })}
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
      ) : (
        <>
          <Txt muted size={13}>
            Programlarınızdan bir gün seçerek bu derse antrenman ekleyin.
          </Txt>
          <Button title="Programdan antrenman ekle" loading={attach.isPending} onPress={() => setPicking(true)} />
        </>
      )}
      <ProgramDayPicker
        assignedProgramId={assignedProgramId}
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(dayId) => {
          setPicking(false);
          attach.mutate(dayId, { onError: (e) => Alert.alert('Hata', errorMessage(e)) });
        }}
      />
    </Card>
  );
}

/**
 * Program günü seçici. Öğrenciye atanmış program varsa sadece o gösterilir;
 * "Başka program seç" ile tüm programlar listelenir.
 */
function ProgramDayPicker({
  assignedProgramId,
  visible,
  onClose,
  onPick,
}: {
  assignedProgramId: string | null;
  visible: boolean;
  onClose: () => void;
  onPick: (programDayId: string) => void;
}) {
  const c = useColors();
  const programs = usePrograms();
  const [showAll, setShowAll] = useState(false);

  const all = programs.data ?? [];
  const assigned = all.find((p) => p.id === assignedProgramId) ?? null;
  const shown = assigned && !showAll ? [assigned] : all;

  function close() {
    setShowAll(false);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <Screen title="Program günü seç" right={<Button small variant="secondary" title="Kapat" onPress={close} />}>
        <ErrorText error={programs.error} />
        {programs.data?.length === 0 ? (
          <>
            <Txt muted>Henüz programınız yok.</Txt>
            <Button
              title="Program oluştur"
              onPress={() => {
                close();
                router.push({ pathname: '/program/[id]', params: { id: 'new' } });
              }}
            />
          </>
        ) : null}
        {assigned && !showAll ? (
          <Txt muted size={13}>
            Öğrenciye atanmış program
          </Txt>
        ) : null}
        {shown.map((p) => (
          <Card key={p.id}>
            <Row>
              <Txt bold style={{ flex: 1 }}>
                {p.name}
              </Txt>
              {p.id === assignedProgramId && showAll ? (
                <Txt muted size={12}>
                  Atanmış
                </Txt>
              ) : null}
            </Row>
            {p.days.map((d) => (
              <Pressable
                key={d.id}
                onPress={() => {
                  setShowAll(false);
                  onPick(d.id);
                }}
                style={({ pressed }) => ({
                  paddingVertical: 10,
                  borderTopWidth: 1,
                  borderTopColor: c.border,
                  opacity: pressed ? 0.6 : 1,
                })}>
                <Txt>{d.name}</Txt>
                <Txt muted size={13}>
                  {d.exerciseCount} egzersiz
                </Txt>
              </Pressable>
            ))}
          </Card>
        ))}
        {assigned && !showAll && all.length > 1 ? (
          <Button variant="secondary" title="Başka program seç" onPress={() => setShowAll(true)} />
        ) : null}
      </Screen>
    </Modal>
  );
}
