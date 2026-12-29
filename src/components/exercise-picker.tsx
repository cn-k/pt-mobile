import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  errorMessage,
  type Exercise,
  type MeasureType,
  type Tag,
  useCreateExercise,
  useCreateTag,
  useDeleteTag,
  useExercises,
  useSetExerciseTags,
  useTags,
} from '@/lib/api';
import { foldForSearch } from '@/lib/search';
import { MEASURE_LABELS } from '@/lib/workout-format';

import { Alert } from './alert';
import { TagChips } from './tag-chips';
import { Button, Card, Chip, ErrorText, Field, ListSkeleton, Row, Txt, useColors, Wrap } from './ui';

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** Egzersiz kütüphanesinden seçim; arama, etikete göre süzme, etiketleme ve yeni egzersiz ekleme içerir. */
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
  const tags = useTags();
  const create = useCreateExercise();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [measureType, setMeasureType] = useState<MeasureType>('weight_reps');
  const [newTagIds, setNewTagIds] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState<string[]>([]);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const allTags = useMemo(() => tags.data ?? [], [tags.data]);

  const filtered = useMemo(() => {
    const q = foldForSearch(query.trim());
    const names = new Map(allTags.map((t) => [t.id, foldForSearch(t.name)]));
    // Silinmiş bir etiket süzgeçte kalırsa listeyi boşaltmasın.
    const wanted = filter.filter((id) => names.has(id));
    return (exercises.data ?? []).filter(
      (e) =>
        wanted.every((id) => e.tagIds?.includes(id)) &&
        (!q || foldForSearch(e.name).includes(q) || (e.tagIds ?? []).some((id) => names.get(id)?.includes(q))),
    );
  }, [exercises.data, allTags, query, filter]);

  function close() {
    setQuery('');
    setCreating(false);
    setNewTagIds([]);
    setFilter([]);
    setFilterOpen(false);
    setEditing(null);
    create.reset();
    onClose();
  }

  const header = (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      {creating ? (
        <Card>
          <Txt bold>Yeni egzersiz: {query.trim() || '…'}</Txt>
          <Wrap>
            {(Object.keys(MEASURE_LABELS) as MeasureType[]).map((m) => (
              <Chip key={m} label={MEASURE_LABELS[m]} selected={measureType === m} onPress={() => setMeasureType(m)} />
            ))}
          </Wrap>
          <Txt muted size={13}>
            Etiketler (isteğe bağlı)
          </Txt>
          <TagChips tags={allTags} selected={newTagIds} onToggle={(id) => setNewTagIds((l) => toggle(l, id))} />
          <NewTagRow onCreated={(t) => setNewTagIds((l) => [...l, t.id])} />
          <ErrorText error={create.error} />
          <Button
            title="Ekle ve seç"
            disabled={!query.trim()}
            loading={create.isPending}
            onPress={() =>
              create.mutate(
                { name: query.trim(), measureType, tagIds: newTagIds },
                {
                  onSuccess: (e) => {
                    onPick(e);
                    close();
                  },
                },
              )
            }
          />
          <Button variant="secondary" title="Vazgeç" onPress={() => setCreating(false)} />
        </Card>
      ) : (
        <>
          <Row>
            <View style={{ flex: 1 }}>
              <Button
                small
                variant="secondary"
                title={filter.length > 0 ? `Etiket süzgeci (${filter.length})` : 'Etikete göre süz'}
                onPress={() => setFilterOpen(!filterOpen)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button small variant="secondary" icon="plus" title="Yeni egzersiz" onPress={() => setCreating(true)} />
            </View>
          </Row>
          {filterOpen ? (
            <Card>
              <TagChips tags={allTags} selected={filter} onToggle={(id) => setFilter((l) => toggle(l, id))} />
              {filter.length > 0 ? <Button small variant="secondary" title="Süzgeci temizle" onPress={() => setFilter([])} /> : null}
            </Card>
          ) : null}
        </>
      )}
      {exercises.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={exercises.error ?? tags.error} />
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: 16, paddingHorizontal: 16, gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt bold size={20}>
            {editing ? editing.name : 'Egzersiz seç'}
          </Txt>
          <Button small variant="secondary" title={editing ? 'Geri' : 'Kapat'} onPress={editing ? () => setEditing(null) : close} />
        </Row>
        {editing ? (
          <TagEditor key={editing.id} exercise={editing} tags={allTags} onDone={() => setEditing(null)} />
        ) : (
          <>
            <Field value={query} onChangeText={setQuery} placeholder="Ara (ör. squat, sırt)" autoCorrect={false} />
            <FlatList
              data={creating ? [] : filtered}
              keyExtractor={(e) => e.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
              ListHeaderComponent={header}
              renderItem={({ item }) => {
                const own = allTags.filter((t) => item.tagIds?.includes(t.id));
                return (
                  <Row style={{ borderBottomWidth: 1, borderBottomColor: c.border }}>
                    <Pressable
                      onPress={() => {
                        onPick(item);
                        close();
                      }}
                      style={({ pressed }) => ({ flex: 1, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
                      {/* Hocanın kendi egzersizleri mor; yanındaki yazı renge bağlı kalmamak için. */}
                      <Txt bold color={item.custom ? c.accent.purple : undefined}>
                        {item.name}
                      </Txt>
                      <Txt muted size={13}>
                        {[MEASURE_LABELS[item.measureType], item.custom ? 'Senin eklediğin' : null].filter(Boolean).join(' · ')}
                      </Txt>
                      {own.length > 0 ? (
                        <Txt muted size={13}>
                          {own.map((t, i) => (
                            <Txt key={t.id} size={13} color={t.custom ? c.accent.purple : c.muted}>
                              {i > 0 ? ' · ' : ''}
                              {t.name}
                            </Txt>
                          ))}
                        </Txt>
                      ) : null}
                    </Pressable>
                    {item.tagIds ? (
                      <Pressable onPress={() => setEditing(item)} hitSlop={8} accessibilityLabel={`${item.name} etiketleri`}>
                        <Txt size={13} color={c.primary}>
                          Etiketle
                        </Txt>
                      </Pressable>
                    ) : null}
                  </Row>
                );
              }}
            />
          </>
        )}
      </View>
    </Modal>
  );
}

/** Bir egzersizin etiketleri: hazır gelenler sabit, gerisi sadece bu hocaya ait. */
function TagEditor({ exercise, tags, onDone }: { exercise: Exercise; tags: Tag[]; onDone: () => void }) {
  const save = useSetExerciseTags();
  const remove = useDeleteTag();
  const [selected, setSelected] = useState<string[]>(exercise.tagIds ?? []);

  function confirmDelete(tag: Tag) {
    Alert.alert('Etiketi sil', `"${tag.name}" etiketi tüm egzersizlerden kaldırılsın mı?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () =>
          remove.mutate(tag.id, {
            onSuccess: () => setSelected((l) => l.filter((x) => x !== tag.id)),
            onError: (e) => Alert.alert('Hata', errorMessage(e)),
          }),
      },
    ]);
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 32 }}>
      <Card>
        <TagChips
          tags={tags}
          selected={selected}
          locked={exercise.fixedTagIds}
          onToggle={(id) => setSelected((l) => toggle(l, id))}
          onLongPress={confirmDelete}
        />
        <NewTagRow onCreated={(t) => setSelected((l) => [...l, t.id])} />
        <Txt muted size={12}>
          Taktığın etiketleri sadece sen görürsün. Kendi etiketini silmek için üzerine basılı tut.
        </Txt>
      </Card>
      <ErrorText error={save.error} />
      <Button
        title="Kaydet"
        loading={save.isPending}
        onPress={() =>
          // Bu arada silinmiş etiket gönderilmesin.
          save.mutate(
            { exerciseId: exercise.id, tagIds: selected.filter((id) => tags.some((t) => t.id === id)) },
            { onSuccess: onDone },
          )
        }
      />
    </ScrollView>
  );
}

function NewTagRow({ onCreated }: { onCreated: (tag: Tag) => void }) {
  const create = useCreateTag();
  const [name, setName] = useState('');
  return (
    <>
      <Row>
        <View style={{ flex: 1 }}>
          <Field value={name} onChangeText={setName} placeholder="Yeni etiket" maxLength={30} />
        </View>
        <Button
          small
          variant="secondary"
          title="Ekle"
          disabled={!name.trim()}
          loading={create.isPending}
          onPress={() =>
            create.mutate(name.trim(), {
              onSuccess: (t) => {
                setName('');
                onCreated(t);
              },
            })
          }
        />
      </Row>
      <ErrorText error={create.error} />
    </>
  );
}
