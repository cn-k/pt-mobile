import { type Href, router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Linking, Pressable, Switch, View } from 'react-native';

import { Alert } from '@/components/alert';
import { AssignedProgramCard, canSeeBodyData, EndRelationshipLink, usePageRelationship } from '@/components/relationship-parts';
import { TabScreen } from '@/components/tab-screen';
import { ActionButton, Avatar, Card, ErrorText, ListGroup, ListRow, ListSkeleton, Row, StatTile, Txt, useColors } from '@/components/ui';
import { Icon } from '@/components/icon';
import { ParqAlert } from '@/components/parq-section';
import { visitSummary } from '@/components/visit-list';
import { SetsAlert } from '@/components/set-permission';
import { TrainerSheet } from '@/components/trainer-picker';
import {
  type Relationship,
  type StudentNutrition,
  useCounterpartProfile,
  useCredits,
  useMeasurements,
  useParq,
  useProgramHistory,
  useRelationshipMetrics,
  useRelationshipVisits,
  useStudentNutrition,
  useTrainerNote,
  useTrainingProgress,
  errorMessage,
  useSetPersonalSharing,
} from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { formatDayLong, toLocalDateString } from '@/lib/dates';
import { formatAmount } from '@/lib/nutrition';
import { ageFrom, GENDER_LABELS } from '@/lib/profile';
import { describeChange } from '@/lib/progress';

/** İzinler satırının altındaki özet: "Set: Haber ver · Program: gizli". */
function permissionSummary(rel: Relationship): string {
  const set = rel.setPermission ? `Set: ${{ allow: 'Evet', notify: 'Haber ver', deny: 'Hayır' }[rel.setPermission]} · ` : '';
  return `${set}Program: ${rel.programShared ? 'görünür' : 'gizli'}`;
}

function nutritionSummary(n: StudentNutrition): string {
  if (!n.following) return 'Öğrencin takip başlatmadı';
  if (!n.target) return 'Hedef yok';
  const kcal = `Hedef ${formatAmount(n.target.kcal)} kcal`;
  return n.canSetTarget && n.target.approval === 'pending' ? `${kcal} · onayını bekliyor` : kcal;
}

/**
 * Bir bağlantının özeti; sayfanın konusu her zaman öğrenci.
 * Hoca görünümü: üstte öğrencinin büyük kartı ve hızlı eylemler.
 * Öğrenci görünümü (Özetim): üstte kendi özeti, hoca sadece altta küçük bir kartta (ulaşılacak kişi).
 * Ayrıntılar (Antrenman gelişimi, Ölçümler, Dersler, Paketler) kendi ekranlarında; burada sadece özetleri.
 */
export function RelationshipOverview({
  id,
  title,
  withTopInset = false,
  top,
  bottom,
  trainers,
}: {
  id: string;
  /** Sekme ekranında büyük başlık; yığın ekranında boş bırakılır. */
  title?: string;
  withTopInset?: boolean;
  /** Özetin üstüne konacak içerik (bekleyen istekler, hoca seçici). */
  top?: ReactNode;
  /** En alta konacak içerik (başka hocaya bağlan). */
  bottom?: ReactNode;
  /** Öğrencinin birden fazla hocası varsa: hoca kartının köşesindeki okla geçilecek hocalar. */
  trainers?: { relationships: Relationship[]; onChange: (id: string) => void };
}) {
  const { rels, rel, person } = usePageRelationship(id);
  const [switching, setSwitching] = useState(false);
  const credits = useCredits(id);
  const metrics = useRelationshipMetrics(id);
  const visits = useRelationshipVisits(id);
  const note = useTrainerNote(id, rel?.myRole === 'trainer');
  const bodyVisible = rel ? canSeeBodyData(rel) : false;
  const measurements = useMeasurements(id, bodyVisible);
  const progress = useTrainingProgress(id, 4, bodyVisible);
  const parq = useParq(id, bodyVisible);
  const nutrition = useStudentNutrition(id, rel?.myRole === 'trainer' && rel.status === 'active');
  const profile = useCounterpartProfile(id, rel?.status === 'active');
  const history = useProgramHistory(id);
  const colors = useColors();

  function refresh() {
    rels.refetch();
    credits.refetch();
    metrics.refetch();
    visits.refetch();
    if (rel?.myRole === 'trainer') note.refetch();
    if (rel?.myRole === 'trainer' && rel.status === 'active') nutrition.refetch();
    history.refetch();
    if (rel?.status === 'active') profile.refetch();
    if (bodyVisible) {
      measurements.refetch();
      progress.refetch();
      parq.refetch();
    }
  }

  const shell = (children: ReactNode) => (
    <TabScreen
      title={title}
      stacked={!withTopInset}
      refreshing={rels.isRefetching || credits.isRefetching}
      onRefresh={refresh}>
      {top}
      {children}
      {bottom}
    </TabScreen>
  );

  if (rels.isLoading || credits.isLoading) return shell(<ListSkeleton />);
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

  const go = (path: 'parq' | 'progress' | 'measurements' | 'nutrition' | 'sessions' | 'classes' | 'packages' | 'note' | 'program' | 'programs' | 'permissions' | 'personal', params: Record<string, string> = {}) =>
    router.push({ pathname: `/relationship/[id]/${path}`, params: { id, ...params } } as Href);
  const currentAssignment = history.data?.find((a) => !a.endedAt);
  const since = currentAssignment
    ? `${formatDate(toLocalDateString(new Date(currentAssignment.assignedAt)))} tarihinden beri`
    : undefined;
  const pastCount = history.data?.filter((a) => a.endedAt).length ?? 0;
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
      <StatTile icon="scale" accent="purple" value={lastWeight !== null ? fmt(lastWeight) : '-'} label="Kilo (kg)" />
    </Row>
  );

  const details = (
    <ListGroup>
      {bodyVisible ? (
        <ListRow
          first
          icon="chart"
          accent="blue"
          title="Antrenman gelişimi"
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
      {/* Eski sunucuda ve hata olunca satır çıkmaz. */}
      {isTrainer && active && nutrition.data ? (
        <ListRow icon="food" accent="green" title="Beslenme" subtitle={nutritionSummary(nutrition.data)} onPress={() => go('nutrition')} />
      ) : null}
      <ListRow
        first={!bodyVisible}
        icon="calendar"
        accent="green"
        title="Dersler"
        subtitle={
          m?.lastSessionAt
            ? `${m.attendanceRate !== null ? `Gelme oranı %${Math.round(m.attendanceRate * 100)} · ` : ''}son ders ${formatDayLong(m.lastSessionAt)}`
            : 'Henüz yapılan ders yok'
        }
        onPress={() => go('sessions')}
      />
      {isTrainer && active && rel.personalShared ? (
        <ListRow
          icon="dumbbell"
          accent="blue"
          title="Kendi antrenmanları"
          subtitle="Öğrencinin tek başına yaptıkları"
          onPress={() => go('personal')}
        />
      ) : null}
      {visits.data?.classes ? (
        <ListRow
          icon="users"
          accent="teal"
          title="Grup dersleri"
          subtitle={visitSummary(visits.data.classes, 'Henüz grup dersi yok')}
          onPress={() => go('classes')}
        />
      ) : null}
      <ListRow
        icon="package"
        accent="orange"
        title="Paketler"
        subtitle={!c || c.packages.length === 0 ? 'Paket yok' : `${activePackages} aktif paket · ${c.packages.length} toplam`}
        onPress={() => go('packages')}
      />
      {pastCount > 0 ? (
        <ListRow icon="list" accent="teal" title="Eski programlar" subtitle={`${pastCount} program`} onPress={() => go('programs')} />
      ) : null}
      {isTrainer ? (
        <ListRow
          icon="pencil"
          accent="purple"
          title="Notlarım"
          subtitle={note.data ? note.data.body.split('\n')[0] || 'Yalnızca senin gördüğün not' : ' '}
          onPress={() => go('note')}
        />
      ) : null}
      {isTrainer && active ? (
        <ListRow icon="sliders" accent="blue" title="İzinler" subtitle={permissionSummary(rel)} onPress={() => go('permissions')} />
      ) : null}
    </ListGroup>
  );

  if (!isTrainer) {
    return shell(
      <>
        <Card>
          <Pressable
            disabled={!trainers}
            onPress={() => setSwitching(true)}
            accessibilityRole={trainers ? 'button' : undefined}
            accessibilityLabel={trainers ? 'Hoca değiştir' : undefined}>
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
            {trainers ? <Icon name="chevronDown" size={14} color={colors.muted} /> : null}
          </Row>
          </Pressable>
          {active ? (
            <Row style={{ marginTop: 4 }}>
              <ActionButton icon="calendarAdd" label="Ders iste" onPress={requestLesson} />
              <ActionButton icon="phone" label="Ara" disabled={!phone} onPress={call} />
              <ActionButton icon="mail" label="E-posta" disabled={!email} onPress={mail} />
            </Row>
          ) : null}
          {active && rel.gym ? (
            <Txt muted size={13}>
              Derslerini, paketini ve ücretini {rel.gym.name} salonunun yönetimi de görür.
            </Txt>
          ) : null}
        </Card>
        {trainers ? (
          <TrainerSheet
            visible={switching}
            onClose={() => setSwitching(false)}
            relationships={trainers.relationships}
            currentId={rel.id}
            onChange={trainers.onChange}
          />
        ) : null}
        {endedNotice}
        {rel.assignedProgram ? (
          <ListGroup>
            <ListRow
              first
              icon="list"
              accent="teal"
              title={rel.assignedProgram.name}
              subtitleLines={3}
              subtitle={[
                rel.assignedProgram.dayNames.length > 0 ? `Programın · ${rel.assignedProgram.dayNames.join(' · ')}` : 'Programın',
                since,
              ]
                .filter(Boolean)
                .join('\n')}
              onPress={rel.programShared ? () => go('program') : undefined}
            />
          </ListGroup>
        ) : null}
        {stats}
        {details}
        {active && rel.personalShared !== undefined ? <PersonalSharing rel={rel} /> : null}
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
      <ParqAlert rel={rel} />
      <SetsAlert rel={rel} />
      {endedNotice}
      {stats}
      {active ? (
        <AssignedProgramCard rel={rel} since={since} onOpen={rel.assignedProgram ? () => go('program') : undefined} />
      ) : null}
      {details}
      {active ? <EndRelationshipLink rel={rel} /> : null}
    </>,
  );
}

/** Öğrenci: Takvim'e kendisinin eklediği antrenmanları bu hoca görsün mü. */
function PersonalSharing({ rel }: { rel: Relationship }) {
  const sharing = useSetPersonalSharing(rel.id);
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt>Kendi antrenmanlarımı hocam görsün</Txt>
          <Txt muted size={13}>
            Takvimine kendin eklediğin antrenmanlar. Bunu açmazsan yalnızca sen görürsün.
          </Txt>
        </View>
        <Switch
          accessibilityLabel="Kendi antrenmanlarımı hocam görsün"
          value={rel.personalShared === true}
          disabled={sharing.isPending}
          onValueChange={(v) => sharing.mutate(v, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })}
        />
      </Row>
    </Card>
  );
}

function fmt(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}
