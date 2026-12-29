import { type Href, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Alert } from '@/components/alert';
import { ContactActions, ContactLines } from '@/components/contact';
import { unpaid } from '@/components/gym-students';
import { ActionButton, Avatar, Button, Card, ErrorText, ListGroup, ListRow, Loading, Row, Screen, StatTile, Txt } from '@/components/ui';
import { visitSummary } from '@/components/visit-list';
import { errorMessage, useGymStudent, useRemoveGymMember } from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { toLocalDateString } from '@/lib/dates';

const day = (iso: string) => formatDate(toLocalDateString(new Date(iso)));

/**
 * Yöneticinin öğrenci sayfası; hocanınkiyle aynı düzen: kart, özet kutuları ve kendi ekranlarına giden liste.
 * Ölçüm, sağlık formu ve antrenman yöneticiye gösterilmez.
 */
export default function GymStudentScreen() {
  const { id, gymId } = useLocalSearchParams<{ id: string; gymId: string }>();
  const query = useGymStudent(gymId, id);
  const remove = useRemoveGymMember(gymId);

  if (!query.data) {
    return <Screen withTopInset={false}>{query.error ? <ErrorText error={query.error} /> : <Loading />}</Screen>;
  }
  const { student: s, phone, email, attended, attendedThisMonth, noShow, lessons, classes } = query.data;
  const name = s.student.displayName;
  const credits = s.work.flatMap((w) => (w.remaining === null ? [] : [w.remaining]));
  const remaining = credits.length > 0 ? credits.reduce((a, b) => a + b, 0) : null;
  const total = attended + noShow;
  const linked = s.work.filter((w) => w.linked !== false);
  const canSell = linked.some((w) => w.packagesBy === 'gym');

  const go = (path: 'packages' | 'lessons' | 'classes', params: Record<string, string> = {}) =>
    router.push({ pathname: `/gym-student/[id]/${path}`, params: { id, gymId, ...params } } as Href);

  function confirmRemove() {
    Alert.alert('Salondan çıkar', `${name} salondan çıkarılacak. Katılacağı grup derslerindeki yeri boşalır.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkar',
        style: 'destructive',
        onPress: () =>
          remove.mutate(
            { userId: id, role: 'student' },
            { onSuccess: () => router.back(), onError: (e) => Alert.alert('Çıkarılamadı', errorMessage(e)) },
          ),
      },
    ]);
  }

  return (
    <Screen withTopInset={false} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      <Card>
        <Row style={{ gap: 12 }}>
          <Avatar name={name} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt bold size={20}>
              {name}
            </Txt>
            <Txt muted size={14}>
              {s.former ? 'Salondan ayrıldı, paketi sürüyor' : `${day(s.joinedAt)} tarihinden beri üye`}
            </Txt>
            {linked.length > 0 ? (
              <Txt muted size={14}>
                Hocası: {linked.map((w) => w.trainer.displayName).join(', ')}
              </Txt>
            ) : null}
            {s.former ? null : <ContactLines phone={phone} email={email} />}
          </View>
        </Row>
        {!s.former || canSell ? (
          <Row style={{ marginTop: 4 }}>
            {canSell ? <ActionButton icon="package" label="Paket ekle" onPress={() => go('packages', { add: '1' })} /> : null}
            {s.former ? null : <ContactActions phone={phone} email={email} />}
          </Row>
        ) : null}
      </Card>

      <Row style={{ alignItems: 'stretch' }}>
        <StatTile icon="ticket" accent="orange" value={remaining === null ? '-' : String(remaining)} label="Kalan hak" />
        <StatTile icon="calendar" accent="green" value={String(attendedThisMonth)} label="Bu ay geldi" />
        <StatTile
          icon="check"
          accent="purple"
          value={total > 0 ? `%${Math.round((attended / total) * 100)}` : '-'}
          label="Gelme oranı"
        />
      </Row>

      <ListGroup>
        {s.work.length > 0 ? (
          <ListRow
            first
            icon="package"
            accent="orange"
            title="Paketler"
            subtitle={remaining === null ? 'Paket yok' : `${remaining} hak kaldı${unpaid(s) ? ' · Ödeme bekliyor' : ''}`}
            onPress={() => go('packages')}
          />
        ) : null}
        {s.work.length > 0 || lessons.length > 0 ? (
          <ListRow
            first={s.work.length === 0}
            icon="checklist"
            accent="green"
            title="Dersler"
            subtitle={visitSummary(lessons, 'Henüz ders yok')}
            onPress={() => go('lessons')}
          />
        ) : null}
        <ListRow
          first={s.work.length === 0 && lessons.length === 0}
          icon="users"
          accent="teal"
          title="Grup dersleri"
          subtitle={visitSummary(classes, 'Henüz grup dersi yok')}
          onPress={() => go('classes')}
        />
      </ListGroup>

      {s.former ? null : (
        <Button title="Salondan çıkar" variant="danger" loading={remove.isPending} onPress={confirmRemove} />
      )}
    </Screen>
  );
}
