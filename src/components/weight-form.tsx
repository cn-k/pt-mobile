import { useState } from 'react';
import { View } from 'react-native';

import { ApiError, useAddNutritionWeight, useRelationships } from '@/lib/api';
import { numberOrNull } from '@/lib/nutrition';

import { Alert } from './alert';
import { Button, ErrorText, Field, Row, Txt } from './ui';

/** Öğrencinin bugünkü kilosu; Beslenme ayarlarında ve Ölçümler'de aynıdır, tek geçmişe (ölçümler) yazılır. */
export function WeightForm({ onSaved }: { onSaved?: () => void }) {
  const add = useAddNutritionWeight();
  const hasTrainer = (useRelationships().data ?? []).some((r) => r.myRole === 'student' && r.status === 'active');
  const [text, setText] = useState('');
  const weight = numberOrNull(text);

  function save(confirm = false) {
    add.mutate(
      { weightKg: weight!, confirm },
      {
        onSuccess: () => {
          setText('');
          onSaved?.();
        },
        onError: (e) => {
          if (!(e instanceof ApiError) || e.code !== 'confirm_weight') return;
          Alert.alert('Kilonu doğrula', e.message, [
            { text: 'Düzelt', style: 'cancel' },
            { text: 'Doğru', onPress: () => save(true) },
          ]);
        },
      },
    );
  }

  return (
    <>
      <Row>
        <View style={{ flex: 1 }}>
          <Field value={text} onChangeText={setText} placeholder="Bugünkü kilon (kg)" keyboardType="decimal-pad" maxLength={6} />
        </View>
        <Button small title="Kaydet" disabled={weight === null} loading={add.isPending} onPress={() => save()} />
      </Row>
      <Txt muted size={13}>
        Ölçümler geçmişine kaydedilir.{hasTrainer ? ' Hocan da görür.' : ''}
      </Txt>
      <ErrorText error={add.error instanceof ApiError && add.error.code === 'confirm_weight' ? null : add.error} />
    </>
  );
}
