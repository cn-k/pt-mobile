import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useClassAction, useClassCandidates } from '@/lib/api';

import { Avatar, Button, ErrorText, Field, Loading, Row, Txt, useColors } from './ui';

/** Bu sayıdan kalabalık listede arama kutusu çıkar ve ilk satırlar gösterilir. */
const FIRST_ROWS = 8;

/** Hocanın ya da yöneticinin üyeyi derse elle eklemesi (telefonla arayan, kapıda gelen). */
export function ClassAddMember({ classId, full }: { classId: string; full: boolean }) {
  const [open, setOpen] = useState(false);
  if (full) {
    return (
      <Txt muted size={14}>
        Ders dolu. Üye eklemek için kontenjanı artır ya da birini çıkar.
      </Txt>
    );
  }
  return (
    <>
      <Button title={open ? 'Kapat' : 'Üye ekle'} icon={open ? undefined : 'personAdd'} variant="secondary" onPress={() => setOpen(!open)} />
      {open ? <Candidates classId={classId} /> : null}
    </>
  );
}

function Candidates({ classId }: { classId: string }) {
  const c = useColors();
  const query = useClassCandidates(classId);
  const add = useClassAction();
  const [search, setSearch] = useState('');
  const all = query.data ?? [];
  const text = search.trim().toLocaleLowerCase('tr');
  const found = all.filter((m) => m.displayName.toLocaleLowerCase('tr').includes(text));
  const shown = found.slice(0, FIRST_ROWS);
  return (
    <View style={{ gap: 8 }}>
      {all.length > FIRST_ROWS ? <Field value={search} onChangeText={setSearch} placeholder="Üye ara" autoCorrect={false} /> : null}
      {query.isLoading ? <Loading /> : null}
      <ErrorText error={query.error ?? add.error} />
      {query.data && all.length === 0 ? (
        <Txt muted size={14}>
          Eklenebilecek üye yok. Hoca burada kendi öğrencilerini ve daha önce dersine katılanları görür; diğer üyeleri yönetici ekler.
        </Txt>
      ) : null}
      <View>
        {shown.map((m, i) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            accessibilityLabel={`${m.displayName} derse ekle`}
            disabled={add.isPending}
            onPress={() => add.mutate({ id: classId, action: 'participants', studentId: m.id })}
            style={({ pressed }) => ({
              paddingVertical: 8,
              opacity: pressed || add.isPending ? 0.6 : 1,
              borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
              borderTopColor: c.border,
            })}>
            <Row style={{ gap: 12 }}>
              <Avatar name={m.displayName} size={32} />
              <Txt style={{ flex: 1 }}>{m.displayName}</Txt>
              <Txt bold size={14} color={c.primary}>
                Ekle
              </Txt>
            </Row>
          </Pressable>
        ))}
      </View>
      {found.length > shown.length ? (
        <Txt muted size={14}>
          {found.length - shown.length} üye daha var, aramayla bul.
        </Txt>
      ) : null}
    </View>
  );
}
