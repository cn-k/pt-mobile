import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, SectionTitle, Txt, useColors, Wrap } from '@/components/ui';
import {
  errorMessage,
  type Relationship,
  useAcceptInvite,
  useCreateInvite,
  useEndRelationship,
  useRelationships,
  useRequestRelationship,
  useRespondRelationship,
} from '@/lib/api';

function other(r: Relationship) {
  return r.myRole === 'trainer' ? r.student : r.trainer;
}

export default function PeopleScreen() {
  const rels = useRelationships();
  const list = rels.data ?? [];
  const pending = list.filter((r) => r.status === 'pending');
  const students = list.filter((r) => r.status === 'active' && r.myRole === 'trainer');
  const trainers = list.filter((r) => r.status === 'active' && r.myRole === 'student');

  return (
    <Screen title="Bağlantılar" refreshing={rels.isRefetching} onRefresh={() => rels.refetch()}>
      <InviteCard />
      <JoinWithCode />
      <AddByEmail />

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

      <SectionTitle>Öğrencilerim</SectionTitle>
      {students.length === 0 ? <Txt muted>Henüz öğrenciniz yok. Davet kodu oluşturup paylaşın.</Txt> : null}
      {students.map((r) => (
        <ActiveItem key={r.id} r={r} />
      ))}

      <SectionTitle>Hocalarım</SectionTitle>
      {trainers.length === 0 ? <Txt muted>Henüz bir hocanız yok. Hocanızın davet kodunu girin.</Txt> : null}
      {trainers.map((r) => (
        <ActiveItem key={r.id} r={r} />
      ))}
    </Screen>
  );
}

function InviteCard() {
  const create = useCreateInvite();
  const c = useColors();
  return (
    <Card>
      <Txt bold>Öğrenci davet et</Txt>
      <Txt muted size={13}>
        Kodu öğrencinize gönderin. Öğrenci kodu girdiğinde öğrencileriniz arasına eklenir. Kod 7 gün geçerli ve tek kullanımlık.
      </Txt>
      {create.data ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Txt bold size={32} color={c.primary} style={{ letterSpacing: 6 }}>
            {create.data.code}
          </Txt>
          <Button
            small
            title="Paylaş"
            onPress={() =>
              Share.share({
                message: `Antrenman uygulamasında öğrencim olmak için davet kodun: ${create.data.code}\n${create.data.link}`,
              })
            }
          />
        </View>
      ) : null}
      <ErrorText error={create.error} />
      <Button
        variant={create.data ? 'secondary' : 'primary'}
        title={create.data ? 'Yeni kod oluştur' : 'Davet kodu oluştur'}
        loading={create.isPending}
        onPress={() => create.mutate()}
      />
    </Card>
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

function AddByEmail() {
  const request = useRequestRelationship();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'student' | 'trainer'>('student');
  return (
    <Card>
      <Txt bold>E-posta ile ekle</Txt>
      <Txt muted size={13}>
        Sadece e-postayla istek almayı açmış kişilere ulaşır. Karşı taraf onaylayınca bağlantı kurulur. En kolay yol
        davet linki veya kodudur.
      </Txt>
      <Wrap>
        <Chip label="Öğrencim olsun" selected={role === 'student'} onPress={() => setRole('student')} />
        <Chip label="Hocam olsun" selected={role === 'trainer'} onPress={() => setRole('trainer')} />
      </Wrap>
      <Field
        value={email}
        onChangeText={setEmail}
        placeholder="eposta@ornek.com"
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <ErrorText error={request.error} />
      <Button
        title="İstek gönder"
        disabled={!email.includes('@')}
        loading={request.isPending}
        onPress={() =>
          request.mutate(
            { email: email.trim(), counterpartRole: role },
            {
              onSuccess: (res) => {
                setEmail('');
                Alert.alert('İstek', res.message);
              },
            },
          )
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
