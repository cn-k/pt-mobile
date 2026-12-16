import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import {
  Avatar,
  Button,
  Card,
  ErrorText,
  Field,
  IconButton,
  ListGroup,
  ListRow,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Segmented,
  StatTile,
  Txt,
  useColors,
} from '@/components/ui';
import { type Relationship, useAcceptInvite, useIsTrainer, useRelationships, useRespondRelationship, useTrainerSummary } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/credits';
import { toLocalDateString } from '@/lib/dates';

function other(r: Relationship) {
  return r.myRole === 'trainer' ? r.student : r.trainer;
}

export default function PeopleScreen() {
  const rels = useRelationships();
  const isTrainer = useIsTrainer();
  const list = rels.data ?? [];
  const pending = list.filter((r) => r.status === 'pending');
  const students = list.filter((r) => r.status === 'active' && r.myRole === 'trainer');
  const trainers = list.filter((r) => r.status === 'active' && r.myRole === 'student');
  const pastStudents = endedStudents(list);
  const showStudents = isTrainer || students.length > 0 || pastStudents.length > 0;
  const showTrainers = !isTrainer || trainers.length > 0;

  return (
    <Screen
      title={isTrainer ? 'Öğrenciler' : 'Bağlantılar'}
      right={
        showStudents ? (
          <IconButton icon="personAdd" label="Davet et" accessibilityLabel="Öğrenci davet et" onPress={() => router.push('/invite-student')} />
        ) : undefined
      }
      refreshing={rels.isRefetching}
      onRefresh={() => rels.refetch()}>
      {rels.isLoading ? <Loading /> : null}
      <ErrorText error={rels.error} />

      {pending.length > 0 ? (
        <>
          <SectionTitle>Bekleyen istekler</SectionTitle>
          {pending.map((r) => (
            <PendingItem key={r.id} r={r} />
          ))}
        </>
      ) : null}

      {isTrainer ? <SummarySection /> : null}

      {showStudents ? <StudentList active={students} past={pastStudents} /> : null}

      {showTrainers ? (
        <>
          <SectionTitle>Hocalarım</SectionTitle>
          {trainers.length === 0 ? <Txt muted>Henüz bir hocanız yok. Hocanızın davet kodunu girin.</Txt> : null}
          {trainers.length > 0 ? (
            <Card style={{ paddingVertical: 2 }}>
              {trainers.map((r, i) => (
                <PersonRow key={r.id} r={r} first={i === 0} />
              ))}
            </Card>
          ) : null}
          <JoinWithCode />
        </>
      ) : null}
    </Screen>
  );
}

type Period = 'month' | 'quarter' | 'year' | 'all';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'month', label: 'Bu ay' },
  { key: 'quarter', label: 'Son 3 ay' },
  { key: 'year', label: 'Bu yıl' },
  { key: 'all', label: 'Tümü' },
];

function periodStart(p: Period): Date | null {
  const now = new Date();
  if (p === 'month') return new Date(now.getFullYear(), now.getMonth(), 1);
  if (p === 'quarter') return new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
  if (p === 'year') return new Date(now.getFullYear(), 0, 1);
  return null;
}

/** Hocanın özeti: satılan paketler ve yapılan dersler seçili döneme göre, kalan haklar bugünün durumu. */
function SummarySection() {
  const [period, setPeriod] = useState<Period>('month');
  // Dönem başlangıcı gün içinde sabit kalsın diye bir kez hesaplanır.
  const [from] = useState(() => Object.fromEntries(PERIODS.map((p) => [p.key, periodStart(p.key)])) as Record<Period, Date | null>);
  const summary = useTrainerSummary(from[period], true);
  const s = summary.data;
  return (
    <>
      <SectionTitle>Özet</SectionTitle>
      <Segmented options={PERIODS} value={period} onChange={setPeriod} />
      <ErrorText error={summary.error} />
      {s ? (
        <>
          <Row style={{ alignItems: 'stretch' }}>
            <StatTile icon="package" accent="orange" value={String(s.packagesSold)} label="Satılan paket" />
            <StatTile icon="money" accent="green" value={formatPrice(s.revenue)} label="Tutar" />
          </Row>
          <Row style={{ alignItems: 'stretch' }}>
            <StatTile icon="checklist" accent="blue" value={String(s.lessonsCompleted)} label="Yapılan ders" />
            <StatTile icon="ticket" accent="purple" value={String(s.creditsUsed)} label="Kullanılan hak" />
          </Row>
          {s.packagesWithoutPrice > 0 ? (
            <Txt muted size={12} style={{ marginLeft: 4 }}>
              {s.packagesWithoutPrice} paketin fiyatı girilmediği için tutara katılmadı.
            </Txt>
          ) : null}
          <ListGroup>
            <ListRow
              first
              icon="users"
              accent="teal"
              title={`${s.activeStudents} aktif öğrenci`}
              subtitle={`Ellerinde toplam ${s.remainingCredits} ders hakkı`}
            />
            {s.lowCreditStudents.map((st) => (
              <ListRow
                key={st.relationshipId}
                icon="warning"
                accent="orange"
                title={st.displayName}
                subtitle={st.remaining === 0 ? 'Paketinde hak kalmadı' : `Paketinde ${st.remaining} hak kaldı`}
                onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: st.relationshipId } })}
              />
            ))}
          </ListGroup>
        </>
      ) : summary.isLoading ? (
        <Loading />
      ) : null}
    </>
  );
}

/**
 * Bağlantısı biten öğrenciler (pasif). Aynı öğrenciyle yeniden aktif ya da bekleyen bir bağlantı varsa gösterilmez;
 * aynı öğrencinin birden fazla eski bağlantısı varsa en yenisi gösterilir (liste en yeniden eskiye sıralı gelir).
 */
function endedStudents(list: Relationship[]): Relationship[] {
  const current = new Set(
    list.filter((r) => r.myRole === 'trainer' && (r.status === 'active' || r.status === 'pending')).map((r) => r.student.id),
  );
  const seen = new Set<string>();
  return list.filter((r) => {
    if (r.myRole !== 'trainer' || r.status !== 'ended' || current.has(r.student.id) || seen.has(r.student.id)) return false;
    seen.add(r.student.id);
    return true;
  });
}

function StudentList({ active, past }: { active: Relationship[]; past: Relationship[] }) {
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const shown = tab === 'active' ? active : past;
  return (
    <>
      <SectionTitle>Öğrencilerim</SectionTitle>
      <Segmented
        options={[
          { key: 'active', label: `Aktif (${active.length})` },
          { key: 'past', label: `Pasif (${past.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />
      {shown.length === 0 ? (
        <Txt muted>
          {tab === 'active' ? 'Henüz öğrenciniz yok. Sağ üstteki "Davet et" ile davet kodu paylaşın.' : 'Bağlantısı biten öğrenci yok.'}
        </Txt>
      ) : null}
      {shown.length > 0 ? (
        <Card style={{ paddingVertical: 2 }}>
          {shown.map((r, i) => (
            <PersonRow key={r.id} r={r} first={i === 0} />
          ))}
        </Card>
      ) : null}
    </>
  );
}

/** Bir öğrenci ya da hoca satırı: profil simgesi, ad, e-posta, kalan hak; dokununca kişinin sayfası açılır. */
function PersonRow({ r, first }: { r: Relationship; first: boolean }) {
  const c = useColors();
  const person = other(r);
  const details =
    r.status === 'ended'
      ? [r.endedAt ? `Bağlantı bitti: ${formatDate(toLocalDateString(new Date(r.endedAt)))}` : 'Bağlantı bitti']
      : [r.creditsRemaining === null ? 'Paket yok' : `${r.creditsRemaining} hak`, r.assignedProgram ? r.assignedProgram.name : null].filter(
          Boolean,
        );
  const low = r.status === 'active' && r.creditsRemaining !== null && r.creditsRemaining <= 1;
  return (
    <ListLikeRow first={first} onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: r.id } })}>
      <Avatar name={person.displayName} size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold numberOfLines={1}>
          {person.displayName}
        </Txt>
        {person.email ? (
          <Txt muted size={13} numberOfLines={1}>
            {person.email}
          </Txt>
        ) : null}
        <Txt size={13} color={low ? c.warning : c.muted} numberOfLines={1}>
          {details.join(' · ')}
        </Txt>
      </View>
    </ListLikeRow>
  );
}

function ListLikeRow({ children, first, onPress }: { children: ReactNode; first: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}>
      {children}
      <Icon name="chevron" size={14} color={c.muted} />
    </Pressable>
  );
}

function JoinWithCode() {
  const accept = useAcceptInvite();
  const [code, setCode] = useState('');
  return (
    <Card>
      <Txt bold>Hocanın davet kodunu gir</Txt>
      <Field
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        placeholder="ABC123"
        autoCapitalize="characters"
        maxLength={6}
      />
      <ErrorText error={accept.error} />
      <Button
        title="Kodu kullan"
        disabled={code.trim().length !== 6}
        loading={accept.isPending}
        onPress={() =>
          accept.mutate(code.trim(), {
            onSuccess: (r) => {
              setCode('');
              Alert.alert('Bağlandınız', `${r.trainer.displayName} artık hocanız.`);
            },
          })
        }
      />
    </Card>
  );
}

function PendingItem({ r }: { r: Relationship }) {
  const respond = useRespondRelationship();
  const person = other(r);
  const roleText = r.myRole === 'trainer' ? 'öğrenciniz olmak' : 'hocanız olmak';
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <Avatar name={person.displayName} size={40} />
        <Txt bold style={{ flex: 1 }}>
          {person.displayName}
        </Txt>
      </Row>
      {r.canRespond ? (
        <>
          <Txt muted size={13}>
            {r.myRole === 'trainer' ? 'Size öğrenci olarak bağlanmak istiyor.' : `Sizi öğrencisi olarak eklemek istiyor.`}
          </Txt>
          <ErrorText error={respond.error} />
          <Row>
            <View style={{ flex: 1 }}>
              <Button small icon="check" title="Kabul et" onPress={() => respond.mutate({ id: r.id, accept: true })} />
            </View>
            <View style={{ flex: 1 }}>
              <Button small variant="secondary" icon="xmark" title="Reddet" onPress={() => respond.mutate({ id: r.id, accept: false })} />
            </View>
          </Row>
        </>
      ) : (
        <Txt muted size={13}>
          {`İsteğiniz gönderildi (${roleText} için). Yanıt bekleniyor.`}
        </Txt>
      )}
    </Card>
  );
}
