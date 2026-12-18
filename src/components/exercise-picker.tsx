import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Exercise, type MeasureType, useCreateExercise, useExercises } from '@/lib/api';
import { MEASURE_LABELS } from '@/lib/workout-format';

import { Button, Card, Chip, ErrorText, Field, Loading, Row, Txt, useColors, Wrap } from './ui';

/** Egzersiz kütüphanesinden seçim; arama ve yeni (özel) egzersiz ekleme içerir. */
export function ExercisePicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (exercise: Exercise) => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const exercises = useExercises();
  const create = useCreateExercise();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [measureType, setMeasureType] = useState<MeasureType>('weight_reps');
  const [muscleGroup, setMuscleGroup] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    const all = exercises.data ?? [];
    if (!q) return all;
    return all.filter(
      (e) => e.name.toLocaleLowerCase('tr').includes(q) || (e.muscleGroup ?? '').toLocaleLowerCase('tr').includes(q),
    );
  }, [exercises.data, query]);

  function close() {
    setQuery('');
    setCreating(false);
    create.reset();
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: 16, paddingHorizontal: 16, gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt bold size={20}>
            Egzersiz seç
          </Txt>
          <Button small variant="secondary" title="Kapat" onPress={close} />
        </Row>
        <Field value={query} onChangeText={setQuery} placeholder="Ara (ör. squat, sırt)" autoCorrect={false} />

        {creating ? (
          <Card>
            <Txt bold>Yeni egzersiz: {query.trim() || '…'}</Txt>
            <Wrap>
              {(Object.keys(MEASURE_LABELS) as MeasureType[]).map((m) => (
                <Chip key={m} label={MEASURE_LABELS[m]} selected={measureType === m} onPress={() => setMeasureType(m)} />
              ))}
            </Wrap>
            <Field value={muscleGroup} onChangeText={setMuscleGroup} placeholder="Kas grubu (isteğe bağlı)" />
            <ErrorText error={create.error} />
            <Button
              title="Ekle ve seç"
              disabled={!query.trim()}
              loading={create.isPending}
              onPress={() =>
                create.mutate(
                  { name: query.trim(), measureType, muscleGroup: muscleGroup.trim() || undefined },
                  {
                    onSuccess: (e) => {
                      onPick(e);
                      close();
                    },
                  },
                )
              }
            />
          </Card>
        ) : (
          <Button small variant="secondary" icon="plus" title="Listede yok, yeni egzersiz ekle" onPress={() => setCreating(true)} />
        )}

        {exercises.isLoading ? <Loading /> : null}
        <ErrorText error={exercises.error} />
        <FlatList
          data={filtered}
          keyExtractor={(e) => e.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onPick(item);
                close();
              }}
              style={({ pressed }) => ({
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: c.border,
                opacity: pressed ? 0.6 : 1,
              })}>
              {/* Hocanın kendi egzersizleri mor; yanındaki yazı renge bağlı kalmamak için. */}
              <Txt bold color={item.custom ? c.accent.purple : undefined}>
                {item.name}
              </Txt>
              <Txt muted size={13}>
                {[item.muscleGroup, MEASURE_LABELS[item.measureType], item.custom ? 'Senin eklediğin' : null].filter(Boolean).join(' · ')}
              </Txt>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}
