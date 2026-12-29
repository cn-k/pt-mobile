import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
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

  if (credits.isLoading || !rel) return <Loading />;
  const p = credits.data?.packages.find((x) => x.id === packageId);
  // Paketi yalnızca sahibi oluşturur, düzeltir ve kapatır.
  const owner = p?.gym?.name ?? rel.trainer.displayName;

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
          <PackageCard relationshipId={id} p={p} canEdit={credits.data?.myRole === 'trainer' && !p.gym} />
          <SectionTitle>Geçmiş</SectionTitle>
          <Card>
            {/* En yeniden en eskiye: kapanış üstte, oluşturma altta. */}
            {p.status === 'closed' && p.closedAt ? (
              <Event title={p.moved ? 'Paket başka hocaya aktarıldı' : 'Paket kapatıldı'} detail={`${formatDayLong(p.closedAt)} · ${owner}`} />
            ) : null}
            {history.isLoading ? <Loading /> : null}
            {history.data
              ?.slice()
              .reverse()
              .map((e) => <Entry key={e.id} e={e} ownerName={owner} />)}
            <Event title="Paket oluşturuldu" amount={p.totalCredits} detail={`${formatDayLong(p.createdAt)} · ${owner}`} />
          </Card>
        </>
      ) : (
        <Txt muted>Paket bulunamadı.</Txt>
      )}
    </Screen>
  );
}

/** `manual`: hocanın elle yaptığı değişiklik; kalem simgesi ve renkle ayrılır. */
function Event({ title, detail, amount, manual }: { title: string; detail: string; amount?: number; manual?: boolean }) {
  const c = useColors();
  return (
    <View style={{ gap: 2, paddingVertical: 4 }}>
      <Row>
        {manual ? <Icon name="pencil" size={14} color={c.accent.purple} /> : null}
        <Txt style={{ flex: 1 }} color={manual ? c.accent.purple : undefined}>
          {title}
        </Txt>
        {amount ? <Txt bold>{amount > 0 ? `+${amount}` : amount}</Txt> : null}
      </Row>
      <Txt muted size={12}>
        {detail}
      </Txt>
    </View>
  );
}

/** Bir hak hareketi; derse bağlıysa dokununca ders açılır. */
function Entry({ e, ownerName }: { e: LedgerEntry; ownerName: string }) {
  const c = useColors();
  // Düzeltmeyi yalnızca paketin sahibi yapabilir.
  const manual = e.kind === 'adjust';
  const when = e.sessionStartsAt
    ? `${formatDayLong(e.sessionStartsAt)} ${formatTime(e.sessionStartsAt)} dersi`
    : formatDayLong(e.createdAt);
  return (
    <Pressable
      disabled={!e.sessionId}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: e.sessionId! } })}
      style={({ pressed }) => ({ borderTopWidth: 1, borderTopColor: c.border, opacity: pressed ? 0.6 : 1 })}>
      <Event
        title={LEDGER_LABELS[e.kind]}
        amount={e.amount}
        manual={manual}
        detail={[when, e.note, manual ? ownerName : null].filter(Boolean).join(' · ')}
      />
    </Pressable>
  );
}
