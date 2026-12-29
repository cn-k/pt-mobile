import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { LedgerEntry, Package } from '@/lib/api';
import { LEDGER_LABELS } from '@/lib/credits';
import { formatDayLong, formatTime } from '@/lib/dates';

import { Icon, type IconName } from './icon';
import { Card, Loading, Row, SectionTitle, Txt, useColors } from './ui';

/**
 * Paketin açılışından kapanışına geçmişi; en yeni üstte. `owner`: paketi yöneten hoca ya da salon.
 * `openSessions`: derse bağlı satıra dokununca ders açılır (yönetici dersi açamaz).
 */
export function PackageHistory({
  p,
  owner,
  entries,
  openSessions,
}: {
  p: Package;
  owner: string;
  entries: LedgerEntry[] | undefined;
  openSessions: boolean;
}) {
  return (
    <>
      <SectionTitle>Geçmiş</SectionTitle>
      <Card>
        {p.status === 'closed' && p.closedAt ? (
          <Event title={p.moved ? 'Paket başka hocaya aktarıldı' : 'Paket kapatıldı'} detail={`${formatDayLong(p.closedAt)} · ${owner}`} />
        ) : null}
        {entries ? null : <Loading />}
        {entries
          ?.slice()
          .reverse()
          .map((e) => <Entry key={e.id} e={e} owner={owner} openSessions={openSessions} />)}
        <Event title="Paket oluşturuldu" amount={p.totalCredits} detail={`${formatDayLong(p.createdAt)} · ${owner}`} />
      </Card>
    </>
  );
}

/** Elle yapılan işlemler simge ve renkle ayrılır. */
function Event({ title, detail, amount, icon, color }: { title: string; detail: string; amount?: number; icon?: IconName; color?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 2, paddingVertical: 4 }}>
      <Row>
        {icon ? <Icon name={icon} size={14} color={color ?? c.muted} /> : null}
        <Txt style={{ flex: 1 }} color={color}>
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

function Entry({ e, owner, openSessions }: { e: LedgerEntry; owner: string; openSessions: boolean }) {
  const c = useColors();
  const payment = e.kind === 'paid' || e.kind === 'unpaid';
  // Düzeltmeyi ve ödeme işaretini yalnızca paketin sahibi yapabilir; kişinin adı yalnızca sahibine gelir.
  const manual = payment || e.kind === 'adjust';
  const look = payment
    ? ({ icon: 'money', color: e.kind === 'paid' ? c.success : c.warning } as const)
    : manual
      ? ({ icon: 'pencil', color: c.accent.purple } as const)
      : null;
  const when = e.sessionStartsAt
    ? `${formatDayLong(e.sessionStartsAt)} ${formatTime(e.sessionStartsAt)} dersi`
    : payment
      ? `${formatDayLong(e.createdAt)} ${formatTime(e.createdAt)}`
      : formatDayLong(e.createdAt);
  return (
    <Pressable
      disabled={!openSessions || !e.sessionId}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: e.sessionId! } })}
      style={({ pressed }) => ({ borderTopWidth: 1, borderTopColor: c.border, opacity: pressed ? 0.6 : 1 })}>
      <Event
        title={LEDGER_LABELS[e.kind]}
        amount={e.amount}
        icon={look?.icon}
        color={look?.color}
        detail={[when, e.note, manual ? (e.actor ?? owner) : null].filter(Boolean).join(' · ')}
      />
    </Pressable>
  );
}
