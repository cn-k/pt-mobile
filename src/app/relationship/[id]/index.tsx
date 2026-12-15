import { type Href, router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking } from 'react-native';

import {
  AssignedProgramCard,
  canSeeBodyData,
  EndRelationshipLink,
  usePageRelationship,
} from '@/components/relationship-parts';
import { ActionButton, Avatar, Card, ErrorText, ListGroup, ListRow, Loading, Row, Screen, StatTile, Txt, useColors } from '@/components/ui';
import { useCounterpartProfile, useCredits, useMeasurements, useRelationshipMetrics, useTrainingProgress } from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { ageFrom, GENDER_LABELS } from '@/lib/profile';
import { describeChange } from '@/lib/progress';

/**
 * Bir bağlantının sayfası. Hoca için öğrenci sayfası, öğrenci için hocasının sayfası.
 * Üstte kişi ve hızlı eylemler, ortada özet kutuları, altta ayrıntı ekranlarına giden liste.
 * Her bilginin tek bir yeri var: ayrıntılar kendi ekranında, burada sadece özeti.
 */
export default function RelationshipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rels, rel, person } = usePageRelationship(id);
  const credits = useCredits(id);
  const metrics = useRelationshipMetrics(id);
  const bodyVisible = rel ? canSeeBodyData(rel) : false;
  const measurements = useMeasurements(id, bodyVisible);
  const progress = useTrainingProgress(id, 4, bodyVisible);
  const profile = useCounterpartProfile(id, rel?.status === 'active');
  const colors = useColors();

  if (rels.isLoading || credits.isLoading) return <Loading />;
  if (!rel || !person) return <ErrorText error={rels.error ?? new Error('Bağlantı bulunamadı')} />;

  const c = credits.data;
  const m = metrics.data;
  const weights = (measurements.data ?? []).filter((x) => x.weightKg !== null);
  const lastWeight = weights[0]?.weightKg ?? null;
  const weightDiff = weights.length > 1 ? (weights[0].weightKg as number) - (weights[weights.length - 1].weightKg as number) : null;
  const activePackages = c?.packages.filter((p) => p.status === 'active').length ?? 0;
  const topExercise = progress.data?.exercises.find((e) => e.workouts > 1 && e.last !== e.first) ?? progress.data?.exercises[0];
  const active = rel.status === 'active';

  function refresh() {
    rels.refetch();
    credits.refetch();
    metrics.refetch();
    if (rel?.status === 'active') profile.refetch();
    if (bodyVisible) {
      measurements.refetch();
      progress.refetch();
    }
  }

  const go = (path: 'progress' | 'measurements' | 'sessions' | 'packages', params: Record<string, string> = {}) =>
    router.push({ pathname: `/relationship/[id]/${path}`, params: { id, ...params } } as Href);

  const pr = profile.data;
  const email = pr?.email ?? person.email ?? null;
  const phone = pr?.phone ?? null;
  const facts = [
    rel.myRole === 'trainer' ? 'Öğrenciniz' : 'Hocanız',
    pr?.birthDate ? `${ageFrom(pr.birthDate)} yaş` : null,
    pr?.gender ? GENDER_LABELS[pr.gender] : null,
  ].filter(Boolean);

  return (
    <Screen withTopInset={false} refreshing={rels.isRefetching || credits.isRefetching} onRefresh={refresh}>
      <Stack.Screen options={{ title: '' }} />

      <Card style={{ alignItems: 'center', gap: 6, paddingTop: 20 }}>
        <Avatar name={person.displayName} size={72} />
        <Txt bold size={22}>
          {person.displayName}
        </Txt>
        <Txt muted size={13}>
          {facts.join(' · ')}
        </Txt>
        {email ? (
          <Txt muted size={13}>
            {email}
          </Txt>
        ) : null}
        {active ? (
          <Row style={{ marginTop: 10, alignSelf: 'stretch' }}>
            <ActionButton
              icon="calendarAdd"
              label="Ders iste"
              onPress={() => router.push({ pathname: '/session/new', params: { relationshipId: id } })}
            />
            <ActionButton icon="ruler" label="Ölçüm ekle" onPress={() => go('measurements', { add: '1' })} />
            <ActionButton icon="phone" label="Ara" disabled={!phone} onPress={() => Linking.openURL(`tel:${phone!.replace(/[^+0-9]/g, '')}`)} />
            <ActionButton icon="mail" label="E-posta" disabled={!email} onPress={() => Linking.openURL(`mailto:${email}`)} />
          </Row>
        ) : null}
      </Card>

      {rel.status === 'ended' ? (
        <Card>
          <Txt bold color={colors.warning}>
            Bağlantı bitti
          </Txt>
          <Txt muted size={13}>
            {rel.myRole === 'trainer'
              ? 'Geçmiş dersler ve paketler burada kalır. Yeniden çalışmaya başlamak için yeni bir davet kodu paylaşın.'
              : 'Geçmiş dersler ve paketler burada kalır.'}
          </Txt>
        </Card>
      ) : null}

      <Row style={{ alignItems: 'stretch' }}>
        <StatTile icon="ticket" accent="orange" value={!c || c.packages.length === 0 ? '-' : String(c.remaining)} label="Kalan hak" />
        <StatTile icon="calendar" accent="green" value={m ? String(m.completedThisMonth) : '-'} label="Bu ay ders" />
        <StatTile icon="scale" accent="purple" value={lastWeight !== null ? `${fmt(lastWeight)} kg` : '-'} label="Kilo" />
      </Row>

      {rel.myRole === 'trainer' && active ? <AssignedProgramCard rel={rel} /> : null}
      {rel.myRole === 'student' && rel.assignedProgram ? (
        <ListGroup>
          <ListRow first icon="list" accent="teal" title={rel.assignedProgram.name} subtitle="Programınız" />
        </ListGroup>
      ) : null}

      <ListGroup>
        {bodyVisible ? (
          <ListRow
            first
            icon="chart"
            accent="blue"
            title="Gelişim"
            subtitle={
              topExercise
                ? `${topExercise.name}: ${describeChange(topExercise)}`
                : progress.isLoading
                  ? ' '
                  : 'Derslerde set girildikçe burada görünür'
            }
            onPress={() => go('progress')}
          />
        ) : null}
        {bodyVisible ? (
          <ListRow
            icon="ruler"
            accent="purple"
            title="Ölçümler"
            subtitle={
              weightDiff !== null
                ? `İlk ölçümden bu yana ${weightDiff > 0 ? '+' : weightDiff < 0 ? '−' : ''}${fmt(Math.abs(weightDiff))} kg`
                : (measurements.data?.length ?? 0) > 0
                  ? `${measurements.data!.length} ölçüm`
                  : 'Henüz ölçüm yok'
            }
            onPress={() => go('measurements')}
          />
        ) : null}
        <ListRow
          first={!bodyVisible}
          icon="checklist"
          accent="green"
          title="Dersler"
          subtitle={
            m?.lastSessionAt
              ? `${m.attendanceRate !== null ? `Gelme oranı %${Math.round(m.attendanceRate * 100)} · ` : ''}son ders ${formatDayLong(m.lastSessionAt)}`
              : 'Henüz yapılan ders yok'
          }
          onPress={() => go('sessions')}
        />
        <ListRow
          icon="package"
          accent="orange"
          title="Paketler"
          subtitle={!c || c.packages.length === 0 ? 'Paket yok' : `${activePackages} aktif paket · ${c.packages.length} toplam`}
          onPress={() => go('packages')}
        />
      </ListGroup>

      {active ? <EndRelationshipLink rel={rel} /> : null}
    </Screen>
  );
}

function fmt(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}
