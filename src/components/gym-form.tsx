import { useState } from 'react';

import type { GymInfo } from '@/lib/api';
import { normalizePhone } from '@/lib/profile';

import { Button, Card, ErrorText, Field, Txt } from './ui';

/** Şube bilgileri formu; yeni şubede ve düzenlemede aynı. Ad ve telefon zorunlu. */
export function GymForm({
  initial,
  submitTitle,
  pending,
  error,
  onSubmit,
}: {
  initial?: { name: string; address?: string | null; phone?: string | null };
  submitTitle: string;
  pending: boolean;
  error: unknown;
  onSubmit: (info: GymInfo) => void;
}) {
  const start = { name: initial?.name ?? '', address: initial?.address ?? '', phone: initial?.phone ?? '' };
  // Düzenlemeye başlanana kadar sunucudaki değerler gösterilir.
  const [draft, setDraft] = useState<typeof start | null>(null);
  const v = draft ?? start;
  const set = (change: Partial<typeof start>) => setDraft({ ...v, ...change });
  const phone = normalizePhone(v.phone);
  const changed = JSON.stringify(v) !== JSON.stringify(start);

  return (
    <Card>
      <Field label="Şube adı" value={v.name} onChangeText={(name) => set({ name })} placeholder="Ör. Kadıköy" maxLength={100} />
      <Field
        label="Telefon"
        value={v.phone}
        onChangeText={(p) => set({ phone: p })}
        placeholder="0216 123 45 67"
        keyboardType="phone-pad"
        maxLength={20}
        error={phone === null && v.phone.replace(/\D/g, '').length >= 7 ? 'Geçerli bir telefon girin, ör. 0216 123 45 67' : null}
      />
      <Field
        label="Adres (isteğe bağlı)"
        value={v.address}
        onChangeText={(address) => set({ address })}
        multiline
        maxLength={500}
        style={{ minHeight: 70, textAlignVertical: 'top' }}
      />
      <Txt muted size={14}>
        Şubenin üyeleri ve hocaları bu bilgileri görür.
      </Txt>
      <ErrorText error={error} />
      <Button
        title={submitTitle}
        disabled={!changed || !v.name.trim() || !phone}
        loading={pending}
        onPress={() => phone && onSubmit({ name: v.name.trim(), phone, address: v.address.trim() })}
      />
    </Card>
  );
}
