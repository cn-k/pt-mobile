import { type Href, router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Linking, View } from 'react-native';

import { canSeeBodyData, EndRelationshipLink, usePageRelationship } from '@/components/relationship-parts';
import { ActionButton, Avatar, Card, ErrorText, ListGroup, ListRow, Loading, Row, Screen, Segmented, StatTile, Txt, useColors } from '@/components/ui';
import { useCounterpartProfile, useCredits, useMeasurements, useParq, useRelationshipMetrics, useTrainingProgress } from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { ageFrom, GENDER_LABELS } from '@/lib/profile';
import { describeChange } from '@/lib/progress';

import { ProgramTab } from './program-tab';

type Tab = 'summary' | 'programs';

/**
 * Bir bağlantının özeti; sayfanın konusu her zaman öğrenci.
 * Hoca görünümü: üstte öğrencinin büyük kartı ve hızlı eylemler.
 * Öğrenci görünümü (Gelişimim): üstte kendi özeti, hoca sadece altta küçük bir kartta (ulaşılacak kişi).
 * Ayrıntılar (Gelişim, Ölçümler, Dersler, Paketler) kendi ekranlarında; burada sadece özetleri.
 */
export function RelationshipOverview({
  id,
  title,
  withTopInset = false,
  top,
  bottom,
}: {
  id: string;
  /** Sekme ekranında büyük başlık; yığın ekranında boş bırakılır. */
  title?: string;
  withTopInset?: boolean;
  /** Özetin üstüne konacak içerik (bekleyen istekler, hoca seçici). */
  top?: ReactNode;
  /** En alta konacak içerik (başka hocaya bağlan). */
  bottom?: ReactNode;
}) {
  const { rels, rel, person } = usePageRelationship(id);
  const credits = useCredits(id);
  const metrics = useRelationshipMetrics(id);
  const bodyVisible = rel ? canSeeBodyData(rel) : false;
  const measurements = useMeasurements(id, bodyVisible);
  const progress = useTrainingProgress(id, 4, bodyVisible);
  const parq = useParq(id, bodyVisible);
  const profile = useCounterpartProfile(id, rel?.status === 'active');
  const colors = useColors();
  const [tab, setTab] = useState<Tab>('summary');

  function refresh() {
    rels.refetch();
    credits.refetch();
    metrics.refetch();
    if (rel?.status === 'active') profile.refetch();
    if (bodyVisible) {
      measurements.refetch();
      progress.refetch();
      parq.refetch();
    }
  }

  const shell = (children: ReactNode) => (
    <Screen
      title={title}
      withTopInset={withTopInset}
      refreshing={rels.isRefetching || credits.isRefetching}
      onRefresh={refresh}>
      {top}
      {children}
      {bottom}
    </Screen>
  );

  if (rels.isLoading || credits.isLoading) return shell(<Loading />);
  if (!rel || !person) return shell(<ErrorText error={rels.error ?? new Error('Bulunamadı')} />);

  const isTrainer = rel.myRole === 'trainer';
  const c = credits.data;
  const m = metrics.data;
  const weights = (measurements.data ?? []).filter((x) => x.weightKg !== null);
  const lastWeight = weights[0]?.weightKg ?? null;
  const weightDiff = weights.length > 1 ? (weights[0].weightKg as number) - (weights[weights.length - 1].weightKg as number) : null;
  const activePackages = c?.packages.filter((p) => p.status === 'active').length ?? 0;
  const topExercise = progress.data?.exercises.find((e) => e.workouts > 1 && e.last !== e.first) ?? progress.data?.exercises[0];
  const active = rel.status === 'active';

  const go = (path: 'parq' | 'progress' | 'measurements' | 'sessions' | 'packages', params: Record<string, string> = {}) =>
    router.push({ pathname: `/relationship/[id]/${path}`, params: { id, ...params } } as Href);
  const requestLesson = () => router.push({ pathname: '/session/new', params: { relationshipId: id } });

  const pr = profile.data;
  const email = pr?.email ?? person.email ?? null;
  const phone = pr?.phone ?? null;
  const call = () => Linking.openURL(`tel:${phone!.replace(/[^+0-9]/g, '')}`);
  const mail = () => Linking.openURL(`mailto:${email}`);

  const endedNotice =
    rel.status === 'ended' ? (
      <Card>
        <Txt bold color={colors.warning}>
          {isTrainer ? 'Pasif öğrenci' : `${person.displayName} ile çalışma bitti`}
        </Txt>
        <Txt muted size={13}>
          {isTrainer
            ? 'Geçmiş dersler ve paketler burada kalır. Yeni bir davet kodu paylaşırsanız öğrenci kaldığı yerden devam eder: kalan hakları, dersleri ve gelişimi geri gelir.'
            : 'Geçmiş derslerin, gelişimin ve paketlerin burada kalır.'}
        </Txt>
      </Card>
    ) : null;

  const stats = (
    <Row style={{ alignItems: 'stretch' }}>
      <StatTile icon="ticket" accent="orange" value={!c || c.packages.length === 0 ? '-' : String(c.remaining)} label="Kalan hak" />
      <StatTile icon="calendar" accent="green" value={m ? String(m.completedThisMonth) : '-'} label="Bu ay ders" />
      <StatTile icon="scale" accent="purple" value={lastWeight !== null ? `${fmt(lastWeight)} kg` : '-'} label="Kilo" />
    </Row>
  );

  const details = (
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
          icon="heart"
          accent="pink"
          title="Sağlık formu (PAR-Q+)"
          subtitle={
            !parq.data
              ? ' '
              : !parq.data.latest
                ? isTrainer
                  ? 'Öğrenci henüz doldurmadı'
                  : 'Doldurman bekleniyor'
                : parq.data.latest.expired
                  ? 'Süresi doldu'
                  : parq.data.latest.cleared
                    ? 'Aktiviteye engel yok'
                    : 'Uzmana danışılmalı'
          }
          onPress={() => go('parq')}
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
  );

  const tabs = (
    <Segmented<Tab>
      options={[
        { key: 'summary', label: 'Özet' },
        { key: 'programs', label: 'Programlar' },
      ]}
      value={tab}
      onChange={setTab}
    />
  );

  /** Özet'te güncel programın adı; dokununca Programlar sekmesi açılır. */
  const currentProgram = rel.assignedProgram ? (
    <ListGroup>
      <ListRow
        first
        icon="list"
        accent="teal"
        title={rel.assignedProgram.name}
        subtitle={isTrainer ? 'Güncel program' : 'Programın'}
        onPress={() => setTab('programs')}
      />
    </ListGroup>
  ) : null;

  if (!isTrainer) {
    // Çalışma bitince öğrenci programları görmez.
    if (active && tab === 'programs') {
      return shell(
        <>
          {tabs}
          <ProgramTab rel={rel} />
        </>,
      );
    }
    return shell(
      <>
        {active ? tabs : null}
        {endedNotice}
        {currentProgram}
        {stats}
        {details}
        <Card>
          <Row style={{ gap: 12 }}>
            <Avatar name={person.displayName} size={44} />
            <View style={{ flex: 1, gap: 1 }}>
              <Txt muted size={12}>
                {active ? 'Hocan' : 'Eski hocan'}
              </Txt>
              <Txt bold size={17}>
                {person.displayName}
              </Txt>
              {email ? (
                <Txt muted size={13} numberOfLines={1}>
                  {email}
                </Txt>
              ) : null}
            </View>
          </Row>
          {active ? (
            <Row style={{ marginTop: 4 }}>
              <ActionButton icon="calendarAdd" label="Ders iste" onPress={requestLesson} />
              <ActionButton icon="phone" label="Ara" disabled={!phone} onPress={call} />
              <ActionButton icon="mail" label="E-posta" disabled={!email} onPress={mail} />
            </Row>
          ) : null}
        </Card>
        {active ? <EndRelationshipLink rel={rel} /> : null}
      </>,
    );
  }

  const facts = [
    'Öğrenciniz',
    pr?.birthDate ? `${ageFrom(pr.birthDate)} yaş` : null,
    pr?.gender ? GENDER_LABELS[pr.gender] : null,
  ].filter(Boolean);

  return shell(
    <>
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
            <ActionButton icon="calendarAdd" label="Ders iste" onPress={requestLesson} />
            <ActionButton icon="ruler" label="Ölçüm ekle" onPress={() => go('measurements', { add: '1' })} />
            <ActionButton icon="phone" label="Ara" disabled={!phone} onPress={call} />
            <ActionButton icon="mail" label="E-posta" disabled={!email} onPress={mail} />
          </Row>
        ) : null}
      </Card>
      {tabs}
      {tab === 'programs' ? (
        <ProgramTab rel={rel} />
      ) : (
        <>
          {endedNotice}
          {currentProgram}
          {stats}
          {details}
          {active ? <EndRelationshipLink rel={rel} /> : null}
        </>
      )}
    </>,
  );
}

function fmt(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}
