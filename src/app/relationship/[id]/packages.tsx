import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { NewPackageCard, PackageCard, SummaryCard, usePageRelationship } from '@/components/relationship-parts';
import { Card, ErrorText, Loading, Row, Screen, SectionTitle, Txt } from '@/components/ui';
import { useCredits } from '@/lib/api';
import { LEDGER_LABELS } from '@/lib/credits';
import { formatDayLong, formatTime } from '@/lib/dates';

/** Paketler, kalan haklar ve hak hareketleri. */
export default function PackagesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);
  const credits = useCredits(id);

  if (credits.isLoading) return <Loading />;
  const c = credits.data;

  return (
    <Screen withTopInset={false} refreshing={credits.isRefetching} onRefresh={() => credits.refetch()}>
      <ErrorText error={credits.error} />
      {c ? (
        <>
          <SummaryCard c={c} />
          {c.myRole === 'trainer' && rel?.status === 'active' ? <NewPackageCard relationshipId={id} /> : null}

          <SectionTitle>Paketler</SectionTitle>
          {c.packages.length === 0 ? (
            <Txt muted>{c.myRole === 'trainer' ? 'Henüz paket eklemediniz.' : 'Hocanız henüz paket eklemedi.'}</Txt>
          ) : null}
          {c.packages.map((p) => (
            <PackageCard key={p.id} relationshipId={id} p={p} canEdit={c.myRole === 'trainer'} />
          ))}

          {c.history.length > 0 ? (
            <>
              <SectionTitle>Hak geçmişi</SectionTitle>
              <Card>
                {c.history.map((e) => (
                  <View key={e.id} style={{ gap: 2, paddingVertical: 4 }}>
                    <Row>
                      <Txt style={{ flex: 1 }}>{LEDGER_LABELS[e.kind]}</Txt>
                      {e.amount !== 0 ? <Txt bold>{e.amount > 0 ? `+${e.amount}` : e.amount}</Txt> : null}
                    </Row>
                    <Txt muted size={12}>
                      {e.sessionStartsAt
                        ? `${formatDayLong(e.sessionStartsAt)} ${formatTime(e.sessionStartsAt)} dersi`
                        : formatDayLong(e.createdAt)}
                      {e.note ? ` · ${e.note}` : ''}
                    </Txt>
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
