import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, SectionTitle, Txt, useColors, Wrap } from '@/components/ui';
import {
  errorMessage,
  type Relationship,
  useAcceptInvite,
  useEndRelationship,
  useIsTrainer,
  useRelationships,
  useRespondRelationship,
  useTrainerSummary,
} from '@/lib/api';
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
    <Screen title={isTrainer ? 'Öğrenciler' : 'Bağlantılar'} refreshing={rels.isRefetching} onRefresh={() => rels.refetch()}>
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

      {isTrainer ? <SummaryCard /> : null}

      {showStudents ? (
        <>
          <StudentList active={students} past={pastStudents} />
          <Button title="Öğrenci davet et" onPress={() => router.push('/invite-student')} />
        </>
      ) : null}

      {showTrainers ? (
        <>
          <SectionTitle>Hocalarım</SectionTitle>
          {trainers.length === 0 ? <Txt muted>Henüz bir hocanız yok. Hocanızın davet kodunu girin.</Txt> : null}
          {trainers.map((r) => (
            <ActiveItem key={r.id} r={r} />
          ))}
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
function SummaryCard() {
  const c = useColors();
  const [period, setPeriod] = useState<Period>('month');
  // Dönem başlangıcı gün içinde sabit kalsın diye bir kez hesaplanır.
  const [from] = useState(() => Object.fromEntries(PERIODS.map((p) => [p.key, periodStart(p.key)])) as Record<Period, Date | null>);
  const summary = useTrainerSummary(from[period], true);
  const s = summary.data;
  return (
    <Card>
      <Wrap>
        {PERIODS.map((p) => (
          <Chip key={p.key} label={p.label} selected={period === p.key} onPress={() => setPeriod(p.key)} />
        ))}
      </Wrap>
      <ErrorText error={summary.error} />
      {s ? (
        <>
          <Row style={{ alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Txt bold size={22}>
                {s.packagesSold}
              </Txt>
              <Txt muted size={13}>
                Satılan paket
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt bold size={22}>
                {formatPrice(s.revenue)}
              </Txt>
              <Txt muted size={13}>
                Tutar{s.packagesWithoutPrice > 0 ? ` (${s.packagesWithoutPrice} paket fiyatsız)` : ''}
              </Txt>
            </View>
          </Row>
          <Row style={{ alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Txt bold size={22}>
                {s.lessonsCompleted}
              </Txt>
              <Txt muted size={13}>
                Yapılan ders
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt bold size={22}>
                {s.creditsUsed}
              </Txt>
              <Txt muted size={13}>
                Kullanılan hak
              </Txt>
            </View>
          </Row>
          <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 8, gap: 4 }}>
            <Txt muted size={13}>
              Bugün: {s.activeStudents} aktif öğrenci · elinde toplam {s.remainingCredits} ders hakkı
            </Txt>
            {s.lowCreditStudents.length > 0 ? (
              <>
                <Txt size={13} color={c.warning}>
                  Paketi bitmek üzere: {s.lowCreditStudents.length} öğrenci
                </Txt>
                {s.lowCreditStudents.map((st) => (
                  <Pressable
                    key={st.relationshipId}
                    onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: st.relationshipId } })}>
                    <Txt size={13} color={c.primary}>
                      {st.displayName} · {st.remaining === 0 ? 'hakkı kalmadı' : `${st.remaining} hak kaldı`}
                    </Txt>
                  </Pressable>
                ))}
              </>
            ) : null}
          </View>
        </>
      ) : summary.isLoading ? (
        <Loading />
      ) : null}
    </Card>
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
      <Row>
        <Chip label={`Aktif (${active.length})`} selected={tab === 'active'} onPress={() => setTab('active')} />
        <Chip label={`Pasif (${past.length})`} selected={tab === 'past'} onPress={() => setTab('past')} />
      </Row>
      {shown.length === 0 ? (
        <Txt muted>
          {tab === 'active'
            ? 'Henüz öğrenciniz yok. "Öğrenci davet et" ile davet kodu paylaşın.'
            : 'Bağlantısı biten öğrenci yok.'}
        </Txt>
      ) : null}
      {shown.length > 0 ? (
        <Card style={{ paddingVertical: 4 }}>
          {shown.map((r, i) => (
            <StudentRow key={r.id} r={r} first={i === 0} />
          ))}
        </Card>
      ) : null}
    </>
  );
}

function StudentRow({ r, first }: { r: Relationship; first: boolean }) {
  const c = useColors();
  const details =
    r.status === 'ended'
      ? [r.endedAt ? `Bağlantı bitti: ${formatDate(toLocalDateString(new Date(r.endedAt)))}` : 'Bağlantı bitti']
      : [
          r.creditsRemaining === null ? 'Paket yok' : `Kalan hak: ${r.creditsRemaining}`,
          r.assignedProgram ? r.assignedProgram.name : null,
        ].filter(Boolean);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: r.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold>{r.student.displayName}</Txt>
        {r.student.email ? (
          <Txt muted size={13}>
            {r.student.email}
          </Txt>
        ) : null}
        <Txt muted size={13}>
          {details.join(' · ')}
        </Txt>
      </View>
      <Txt muted size={20}>
        ›
      </Txt>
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
      <Txt bold>{person.displayName}</Txt>
      {r.canRespond ? (
        <>
          <Txt muted size={13}>
            {r.myRole === 'trainer' ? 'Size öğrenci olarak bağlanmak istiyor.' : `Sizi öğrencisi olarak eklemek istiyor.`}
          </Txt>
          <ErrorText error={respond.error} />
          <Row>
            <View style={{ flex: 1 }}>
              <Button small title="Kabul et" onPress={() => respond.mutate({ id: r.id, accept: true })} />
            </View>
            <View style={{ flex: 1 }}>
              <Button small variant="secondary" title="Reddet" onPress={() => respond.mutate({ id: r.id, accept: false })} />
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

function ActiveItem({ r }: { r: Relationship }) {
  const end = useEndRelationship();
  const person = other(r);
  return (
    <Card>
      <Row>
        <Txt bold style={{ flex: 1 }}>
          {person.displayName}
        </Txt>
        <Txt muted size={13}>
          {r.creditsRemaining === null ? 'Paket yok' : `Kalan hak: ${r.creditsRemaining}`}
        </Txt>
      </Row>
      <Button
        small
        variant="secondary"
        title="Paketler"
        onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: r.id } })}
      />
      <Row>
        <View style={{ flex: 1 }}>
          <Button
            small
            title="Ders iste"
            onPress={() => router.push({ pathname: '/session/new', params: { relationshipId: r.id } })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            small
            variant="secondary"
            title="Bağlantıyı bitir"
            loading={end.isPending}
            onPress={() =>
              Alert.alert(
                'Bağlantıyı bitir',
                `${person.displayName} ile bağlantınız bitecek. Gelecekteki dersler iptal olur ve hakları pakete iade edilir, geçmiş dersler takviminizde kalır.`,
                [
                  { text: 'Vazgeç', style: 'cancel' },
                  {
                    text: 'Bitir',
                    style: 'destructive',
                    onPress: () => end.mutate(r.id, { onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
                  },
                ],
              )
            }
          />
        </View>
      </Row>
    </Card>
  );
}
