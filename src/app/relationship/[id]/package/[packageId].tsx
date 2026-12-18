import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { PackageCard, usePageRelationship } from '@/components/relationship-parts';
import { Card, ErrorText, Loading, Row, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
import { type LedgerEntry, useCredits, usePackageHistory } from '@/lib/api';
import { LEDGER_LABELS } from '@/lib/credits';
import { formatDayLong, formatTime } from '@/lib/dates';

/** Bir paketin özeti, hocanın işlemleri ve açılışından kapanışına kadar geçmişi. */
export default function PackageScreen() {
  const { id, packageId } = useLocalSearchParams<{ id: string; packageId: string }>();
  const { rel } = usePageRelationship(id);
  const credits = useCredits(id);
  const history = usePackageHistory(id, packageId);
  const c = useColors();

  if (credits.isLoading || !rel) return <Loading />;
  const p = credits.data?.packages.find((x) => x.id === packageId);

  return (
    <Screen
      withTopInset={false}
      refreshing={credits.isRefetching || history.isRefetching}
      onRefresh={() => {
        credits.refetch();
        history.refetch();
      }}>
      <ErrorText error={credits.error ?? history.error} />
      {p ? (
        <>
          <PackageCard relationshipId={id} p={p} canEdit={credits.data?.myRole === 'trainer'} />
          <SectionTitle>Geçmiş</SectionTitle>
          <Card>
            {/* Paketi yalnızca hoca oluşturup kapatabilir. */}
            <Event title="Paket oluşturuldu" amount={p.totalCredits} detail={`${formatDayLong(p.createdAt)} · ${rel.trainer.displayName}`} />
            {history.isLoading ? <Loading /> : null}
            {history.data?.map((e) => <Entry key={e.id} e={e} borderColor={c.border} />)}
            {p.status === 'closed' && p.closedAt ? (
              <Event title="Paket kapatıldı" detail={`${formatDayLong(p.closedAt)} · ${rel.trainer.displayName}`} />
            ) : null}
          </Card>
        </>
      ) : (
        <Txt muted>Paket bulunamadı.</Txt>
      )}
    </Screen>
  );
}

function Event({ title, detail, amount }: { title: string; detail: string; amount?: number }) {
  return (
    <View style={{ gap: 2, paddingVertical: 4 }}>
      <Row>
        <Txt style={{ flex: 1 }}>{title}</Txt>
        {amount ? <Txt bold>{amount > 0 ? `+${amount}` : amount}</Txt> : null}
      </Row>
      <Txt muted size={12}>
        {detail}
      </Txt>
    </View>
  );
}

/** Bir hak hareketi; derse bağlıysa dokununca ders açılır. */
function Entry({ e, borderColor }: { e: LedgerEntry; borderColor: string }) {
  const when = e.sessionStartsAt
    ? `${formatDayLong(e.sessionStartsAt)} ${formatTime(e.sessionStartsAt)} dersi`
    : formatDayLong(e.createdAt);
  return (
    <Pressable
      disabled={!e.sessionId}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: e.sessionId! } })}
      style={({ pressed }) => ({ borderTopWidth: 1, borderTopColor: borderColor, opacity: pressed ? 0.6 : 1 })}>
      <Event title={LEDGER_LABELS[e.kind]} amount={e.amount} detail={e.note ? `${when} · ${e.note}` : when} />
    </Pressable>
  );
}
