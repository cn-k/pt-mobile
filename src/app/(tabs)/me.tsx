import { useState } from 'react';

import { JoinWithCode, PendingItem } from '@/components/connect-parts';
import { RelationshipOverview } from '@/components/relationship-overview';
import { TrainerPicker } from '@/components/trainer-picker';
import { Card, ErrorText, Loading, Screen, SectionTitle, Txt } from '@/components/ui';
import { useRelationships } from '@/lib/api';
import { useRefreshOnFocus } from '@/lib/refresh';

const TITLE = 'Özetim';

/**
 * Öğrencinin kendi sekmesi: konusu öğrencinin kendisi, hoca sadece ulaşılacak kişi.
 * Tek hoca: doğrudan özet. Birden fazla hoca: üstte hoca seçici (paketler, dersler ve gelişim hocaya göre ayrı).
 * Hiç hoca yok: davet kodunu girme ekranı.
 */
export default function MeScreen() {
  useRefreshOnFocus();
  const rels = useRelationships();
  const mine = (rels.data ?? []).filter((r) => r.myRole === 'student');
  const pending = mine.filter((r) => r.status === 'pending');
  const active = mine.filter((r) => r.status === 'active');
  const ended = mine
    .filter((r) => r.status === 'ended')
    .sort((a, b) => (b.endedAt ?? '').localeCompare(a.endedAt ?? ''));
  // Aktif hocalar önce; bağlantısı biten hocaların verileri de seçiciden açılabilir.
  const choices = [...active, ...ended];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const current = choices.find((r) => r.id === selectedId) ?? choices[0] ?? null;

  const pendingList =
    pending.length > 0 ? (
      <>
        <SectionTitle>Bekleyen istekler</SectionTitle>
        {pending.map((r) => (
          <PendingItem key={r.id} r={r} />
        ))}
      </>
    ) : null;

  if (!current) {
    return (
      <Screen title={TITLE} refreshing={rels.isRefetching} onRefresh={() => rels.refetch()}>
        {rels.isLoading ? <Loading /> : null}
        <ErrorText error={rels.error} />
        {pendingList}
        {rels.data ? (
          <>
            <Card>
              <Txt bold>Henüz bir hocan yok</Txt>
              <Txt muted size={13}>
                Hocan seni davet kodu veya linkiyle ekler. Kodu girince derslerin, gelişimin, ölçümlerin ve paketlerin burada görünür.
              </Txt>
            </Card>
            <JoinWithCode />
          </>
        ) : null}
      </Screen>
    );
  }

  return (
    <RelationshipOverview
      key={current.id}
      id={current.id}
      title={TITLE}
      withTopInset
      top={
        <>
          {pendingList}
          {choices.length > 1 ? (
            <TrainerPicker relationships={choices} currentId={current.id} onChange={setSelectedId} />
          ) : null}
        </>
      }
      bottom={<JoinWithCode collapsed />}
    />
  );
}
