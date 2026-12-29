import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TabScreen } from '@/components/tab-screen';
import {
  Avatar,
  Card,
  ErrorText,
  IconButton,
  ListGroup,
  ListRow,
  ListSkeleton,
  Loading,
  Row,
  SectionTitle,
  Segmented,
  StatTile,
  Txt,
  useColors,
} from '@/components/ui';
import { PendingItem } from '@/components/connect-parts';
import { GymStudents } from '@/components/gym-students';
import { type Relationship, type Session, useRelationships, useSessions, useTrainerSummary } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/credits';
import { addDays, dayName, daysBetween, formatDayLong, formatTime, startOfDay, toLocalDateString } from '@/lib/dates';
import { useProfileMode } from '@/lib/profile-mode';
import { useRefreshOnFocus } from '@/lib/refresh';

function other(r: Relationship) {
  return r.myRole === 'trainer' ? r.student : r.trainer;
}

/** Yönetici profilinde salonun bütün öğrencileri, hocada kendi öğrencileri. */
export default function PeopleScreen() {
  useRefreshOnFocus();
  const { mode, managed } = useProfileMode();
  return mode === 'manager' ? <GymStudents gyms={managed} /> : <MyStudents />;
}

/** Hocanın öğrencileri: özet, aktif ve pasif öğrenciler, öğrencilerden gelen istekler. */
function MyStudents() {
  const rels = useRelationships();
  const list = rels.data ?? [];
  const pending = list.filter((r) => r.status === 'pending' && r.myRole === 'trainer');
  const students = list.filter((r) => r.status === 'active' && r.myRole === 'trainer');
  const pastStudents = endedStudents(list);

  return (
    <TabScreen
      title="Öğrenciler"
      right={<IconButton icon="personAdd" label="Davet et" accessibilityLabel="Öğrenci davet et" onPress={() => router.push('/invite-student')} />}
      refreshing={rels.isRefetching}
      onRefresh={() => rels.refetch()}>
      {rels.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={rels.error} />

      {pending.length > 0 ? (
        <>
          <SectionTitle>Bekleyen istekler</SectionTitle>
          {pending.map((r) => (
            <PendingItem key={r.id} r={r} />
          ))}
        </>
      ) : null}

      <SummarySection />
      <StudentList active={students} past={pastStudents} />
    </TabScreen>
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

/** Öğrencinin onaylı sıradaki dersi. Grup dersinde öğrencinin kendisi de onaylamış olmalı. */
function nextLesson(sessions: Session[], studentId: string): Session | undefined {
  const now = Date.now();
  return sessions
    .filter(
      (s) =>
        s.myRole === 'trainer' &&
        s.status === 'scheduled' &&
        new Date(s.startsAt).getTime() > now &&
        (s.isGroup
          ? (s.participants ?? []).some((p) => p.userId === studentId && p.status === 'confirmed')
          : s.students.some((st) => st.id === studentId)),
    )
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0];
}

/** "Bugün 15:00", "Yarın 15:00", "Cuma 15:00"; bir haftadan sonrası tarihle. */
function lessonWhen(startsAt: string): string {
  const days = daysBetween(new Date(), new Date(startsAt));
  const day = days === 0 ? 'Bugün' : days === 1 ? 'Yarın' : days < 7 ? dayName(startsAt) : formatDayLong(startsAt);
  return `${day} ${formatTime(startsAt)}`;
}

function StudentList({ active, past }: { active: Relationship[]; past: Relationship[] }) {
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const shown = tab === 'active' ? active : past;
  // Aralık gün başından hesaplanır ki sorgu anahtarı her çizimde değişmesin.
  const [from] = useState(() => startOfDay(new Date()));
  const upcoming = useSessions(from, addDays(from, 60));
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
          {tab === 'active' ? 'Henüz öğrenciniz yok. Sağ üstteki "Davet et" ile davet kodu paylaşın.' : 'Pasif öğrenci yok.'}
        </Txt>
      ) : null}
      {shown.length > 0 ? (
        <Card style={{ paddingVertical: 2 }}>
          {shown.map((r, i) => (
            <PersonRow key={r.id} r={r} first={i === 0} sessions={upcoming.data} />
          ))}
        </Card>
      ) : null}
    </>
  );
}

/** Bir öğrenci satırı: profil simgesi, ad, sıradaki ders, kalan hak; dokununca kişinin sayfası açılır. `sessions` yüklenmediyse ders satırı boş kalır. */
function PersonRow({ r, first, sessions }: { r: Relationship; first: boolean; sessions?: Session[] }) {
  const c = useColors();
  const person = other(r);
  const details =
    r.status === 'ended'
      ? [r.endedAt ? `Çalışma bitti: ${formatDate(toLocalDateString(new Date(r.endedAt)))}` : 'Çalışma bitti']
      : [r.creditsRemaining === null ? 'Paket yok' : `${r.creditsRemaining} hak`, r.assignedProgram ? r.assignedProgram.name : null].filter(
          Boolean,
        );
  const next = sessions && r.status === 'active' ? nextLesson(sessions, person.id) : undefined;
  const low = r.status === 'active' && r.creditsRemaining !== null && r.creditsRemaining <= 1;
  return (
    <ListLikeRow first={first} onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: r.id } })}>
      <Avatar name={person.displayName} size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold numberOfLines={1}>
          {person.displayName}
        </Txt>
        {r.status === 'active' ? (
          <Txt muted={!next} size={13} numberOfLines={1}>
            {!sessions ? ' ' : next ? `Sonraki ders: ${lessonWhen(next.startsAt)}` : 'Planlı birebir ders yok'}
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
