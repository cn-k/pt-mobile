import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { type Relationship, type SetPermission, useSetSetPermission } from '@/lib/api';
import { Card, ErrorText, Segmented, Txt, useColors } from './ui';

const OPTIONS: { key: SetPermission; label: string; help: string }[] = [
  { key: 'allow', label: 'Evet', help: 'Öğrenci kendi setlerini girip değiştirebilir.' },
  { key: 'notify', label: 'Haber ver', help: 'Girer; sana bildirim gelir ve “Gördüm” diyene kadar uyarı kalır.' },
  { key: 'deny', label: 'Hayır', help: 'Öğrenci setleri yalnızca görür, sen girersin.' },
];

/** Hocanın öğrenci bazında set girme yetkisi. */
export function SetPermissionCard({ rel }: { rel: Relationship }) {
  const update = useSetSetPermission(rel.id);
  if (!rel.setPermission) return null;
  const value = update.isPending ? (update.variables ?? rel.setPermission) : rel.setPermission;
  return (
    <Card>
      <Txt>Öğrenci set girebilsin mi?</Txt>
      <Segmented<SetPermission> options={OPTIONS} value={value} onChange={(next) => update.mutate(next)} />
      <Txt muted size={13}>
        {OPTIONS.find((o) => o.key === value)?.help}
        {value === 'deny' ? '' : ' Ders gününden sonraki günün sonuna kadar değiştirebilir.'}
      </Txt>
      <ErrorText error={update.error} />
    </Card>
  );
}

/** Hocaya, öğrencinin girdiği ve henüz bakmadığı setleri hatırlatır; `sessionId` verilirse sadece o ders için. */
export function SetsAlert({ rel, sessionId }: { rel: Relationship | undefined; sessionId?: string }) {
  const c = useColors();
  const unseen = rel?.unseenWorkoutSessionIds ?? [];
  const target = sessionId ? unseen.find((id) => id === sessionId) : unseen[0];
  if (!rel || !target) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/session/workout/[id]', params: { id: target, studentId: rel.student.id } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Card style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
        <Txt bold color={c.warning}>
          Öğrenci set girdi, henüz bakmadın ›
        </Txt>
        <Txt muted size={13}>
          {rel.student.displayName}
          {!sessionId && unseen.length > 1 ? ` · ${unseen.length} derste` : ''}
        </Txt>
      </Card>
    </Pressable>
  );
}
