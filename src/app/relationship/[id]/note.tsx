import { useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Keyboard } from 'react-native';

import { Alert } from '@/components/alert';
import { usePageRelationship } from '@/components/relationship-parts';
import { Button, ErrorText, Field, Loading, Row, Screen, Txt } from '@/components/ui';
import { useSaveTrainerNote, useTrainerNote } from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { toLocalDateString } from '@/lib/dates';

/** Sunucudaki sınırla aynı (`TrainerNoteService.MAX_LENGTH`). */
const MAX_LENGTH = 2000;

/** Hocanın öğrencisi için tuttuğu tek not; yalnızca hoca görür. */
export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { person } = usePageRelationship(id);
  const note = useTrainerNote(id);
  const save = useSaveTrainerNote(id);
  // null: kayıtlı metin değişmedi.
  const [draft, setDraft] = useState<string | null>(null);
  const saved = note.data?.body ?? '';
  const text = draft ?? saved;
  const changed = draft !== null && draft.trim() !== saved;

  usePreventRemove(changed, ({ data }) => {
    Alert.alert('Not kaydedilmedi', 'Çıkarsan yazdıkların silinir.', [
      { text: 'Kal', style: 'cancel' },
      { text: 'Çık', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  return (
    <Screen withTopInset={false}>
      {note.data ? (
        <>
          <Field
            label={person ? `${person.displayName} için notun` : 'Notun'}
            value={text}
            onChangeText={setDraft}
            editable={!save.isPending}
            multiline
            maxLength={MAX_LENGTH}
            placeholder="Örn. sabah derslerini seviyor, hedefi yazın 10 km koşmak"
            style={{ minHeight: 220, textAlignVertical: 'top' }}
          />
          <Row style={{ gap: 12 }}>
            <Txt muted size={13} style={{ flex: 1 }}>
              {note.data.updatedAt ? `Son değişiklik: ${formatDate(toLocalDateString(new Date(note.data.updatedAt)))}` : ''}
            </Txt>
            <Txt muted size={13}>
              {text.length} / {MAX_LENGTH}
            </Txt>
          </Row>
          <Txt muted size={13}>
            Bu notu yalnızca sen görürsün; öğrenci ve salon yönetimi görmez. Sağlık bilgisi için sağlık formunu kullan.
          </Txt>
          <ErrorText error={save.error} />
          <Button
            title="Kaydet"
            icon="check"
            loading={save.isPending}
            disabled={!changed}
            onPress={() => {
              Keyboard.dismiss();
              save.mutate(text, { onSuccess: () => setDraft(null) });
            }}
          />
        </>
      ) : note.isLoading ? (
        <Loading />
      ) : (
        <ErrorText error={note.error} />
      )}
    </Screen>
  );
}
