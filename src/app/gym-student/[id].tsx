import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Alert } from '@/components/alert';
import { PackageCard } from '@/components/relationship-parts';
import {
  ActionButton,
  Avatar,
  Button,
  Card,
  ErrorText,
  Loading,
  Row,
  Screen,
  SectionTitle,
  StatTile,
  Txt,
  useColors,
} from '@/components/ui';
import { errorMessage, type GymVisit, useGymStudent, useRemoveGymMember } from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { formatDayLong, formatTime, toLocalDateString } from '@/lib/dates';

/** Dersler ilk açılışta bu kadar satır gösterir. */
const FIRST_ROWS = 5;

/** Yöneticinin öğrenci sayfası (salt okunur): gelme durumu, dersler ve paketler. Ölçüm, sağlık formu ve antrenman burada yoktur. */
export default function GymStudentScreen() {
  const { id, gymId } = useLocalSearchParams<{ id: string; gymId: string }>();
  const query = useGymStudent(gymId, id);
  const remove = useRemoveGymMember(gymId);

  if (!query.data) {
    return <Screen withTopInset={false}>{query.error ? <ErrorText error={query.error} /> : <Loading />}</Screen>;
  }
  const { student: s, phone, attended, attendedThisMonth, noShow, lessons, classes } = query.data;
  const name = s.student.displayName;
  const credits = s.work.flatMap((w) => (w.remaining === null ? [] : [w.remaining]));
  const total = attended + noShow;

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
              {formatDate(toLocalDateString(new Date(s.joinedAt)))} tarihinden beri üye
            </Txt>
            {s.work.length > 0 ? (
              <Txt muted size={14}>
                Hocası: {s.work.map((w) => w.trainer.displayName).join(', ')}
              </Txt>
            ) : null}
          </View>
        </Row>
        {phone ? (
          <Row>
            <ActionButton icon="phone" label="Ara" onPress={() => Linking.openURL(`tel:${phone.replace(/[^+0-9]/g, '')}`)} />
          </Row>
        ) : null}
      </Card>

      <Row style={{ gap: 10 }}>
        <StatTile
          icon="ticket"
          accent="blue"
          value={credits.length > 0 ? String(credits.reduce((a, b) => a + b, 0)) : '-'}
          label="Kalan hak"
        />
        <StatTile icon="calendar" accent="teal" value={String(attendedThisMonth)} label="Bu ay geldi" />
        <StatTile
          icon="check"
          accent="purple"
          value={total > 0 ? `%${Math.round((attended / total) * 100)}` : '-'}
          label="Gelme oranı"
        />
      </Row>
      <Txt muted size={14}>
        {s.lastVisitAt ? `Son geldiği gün: ${formatDate(toLocalDateString(new Date(s.lastVisitAt)))}` : 'Henüz bir derse gelmedi.'}
      </Txt>

      {s.work.map((w) => (
        <View key={w.relationshipId} style={{ gap: 8 }}>
          <SectionTitle>{s.work.length > 1 ? `Paketler · ${w.trainer.displayName}` : 'Paketler'}</SectionTitle>
          {w.packages.length > 0 ? (
            w.packages.map((p) => <PackageCard key={p.id} relationshipId={w.relationshipId} p={p} canEdit={false} />)
          ) : (
            <Card>
              <Txt muted size={14}>
                Paket yok
              </Txt>
            </Card>
          )}
        </View>
      ))}

      {s.work.length > 0 || lessons.length > 0 ? <Visits title="Dersler" visits={lessons} empty="Henüz ders yok" /> : null}
      <Visits title="Grup dersleri" visits={classes} empty="Henüz grup dersine katılmadı" />

      <Button title="Salondan çıkar" variant="danger" loading={remove.isPending} onPress={confirmRemove} />
    </Screen>
  );
}

function Visits({ title, visits, empty }: { title: string; visits: GymVisit[]; empty: string }) {
  const c = useColors();
  const [all, setAll] = useState(false);
  const shown = all ? visits : visits.slice(0, FIRST_ROWS);
  const status = {
    scheduled: { label: 'Planlandı', color: c.primary },
    attended: { label: 'Geldi', color: c.success },
    no_show: { label: 'Gelmedi', color: c.danger },
    cancelled: { label: 'İptal', color: c.muted },
  };
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <Card>
        {visits.length === 0 ? (
          <Txt muted size={14}>
            {empty}
          </Txt>
        ) : null}
        <View>
          {shown.map((v, i) => (
            <Row
              key={v.id}
              style={{
                gap: 12,
                paddingVertical: 8,
                borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: c.border,
              }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt bold>{v.title ?? formatDayLong(v.startsAt)}</Txt>
                <Txt muted size={14}>
                  {v.title ? `${formatDayLong(v.startsAt)}, ` : ''}
                  {formatTime(v.startsAt)} · {v.trainer.displayName}
                </Txt>
              </View>
              <Txt bold size={14} color={status[v.status].color}>
                {status[v.status].label}
              </Txt>
            </Row>
          ))}
        </View>
        {visits.length > FIRST_ROWS ? (
          <Button title={all ? 'Daha az göster' : `Tümünü göster (${visits.length})`} variant="secondary" onPress={() => setAll(!all)} />
        ) : null}
      </Card>
    </>
  );
}
