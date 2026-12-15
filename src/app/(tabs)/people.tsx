import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, SectionTitle, Txt, useColors } from '@/components/ui';
import {
  errorMessage,
  type Relationship,
  useAcceptInvite,
  useEndRelationship,
  useIsTrainer,
  useRelationships,
  useRespondRelationship,
} from '@/lib/api';
import { formatDate } from '@/lib/credits';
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
