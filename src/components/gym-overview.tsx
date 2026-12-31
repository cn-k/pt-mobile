import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';

import {
  type GymClass,
  useClasses,
  useGymDetail,
  useLeaveGym,
  useGymStats,
} from '@/lib/api';
import { addDays, currentMonth, formatMonth, formatTime, startOfDay } from '@/lib/dates';

import { Alert } from './alert';
import { InviteToggle, MemberInvite } from './gym-invites';
import { TabScreen } from './tab-screen';
import {
  Button,
  Card,
  ErrorText,
  ListGroup,
  ListRow,
  Loading,
  Txt,
} from './ui';

/** "Bugün 2 ders · 19:00 Pilates"; saat, bugün bitmemiş ilk derse aittir. */
function todaySummary(classes: GymClass[]): string {
  if (classes.length === 0) return 'Bugün grup dersi yok';
  const now = new Date();
  const next = [...classes].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).find((g) => new Date(g.endsAt) > now);
  return `Bugün ${classes.length} ders${next ? ` · ${formatTime(next.startsAt)} ${next.title}` : ''}`;
}

/**
 * Salonun yönetimi (yönetici ve hoca): kartta şubenin adı ve sayıları, altında kendi ekranlarına giden liste
 * (Raporlar ve İzinler sadece yöneticiye, Yöneticiler sadece kurum yöneticisine). Üyeler yöneticinin Öğrenciler sekmesindedir.
 * Yöneticide Salon sekmesi (`title`, şube seçimi `top` ve başlık düğmesi `right` ile), diğerlerinde yığın ekranı.
 */
export function GymOverview({ id, title, top, right }: { id: string; title?: string; top?: ReactNode; right?: ReactNode }) {
  const screen = { title: title ?? 'Salon', stacked: title === undefined };
  const query = useGymDetail(id);
  const leave = useLeaveGym();
  const manages = query.data?.gym.roles.includes('manager') === true;
  const month = currentMonth();
  const stats = useGymStats(id, month, manages);
  const total = stats.data?.total;
  const today = startOfDay(new Date());
  const classes = useClasses(today, addDays(today, 1));
  const [inviting, setInviting] = useState(false);

  if (!query.data) {
    return (
      <TabScreen {...screen} right={right} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
        {top}
        {query.isLoading ? <Loading /> : <ErrorText error={query.error} />}
      </TabScreen>
    );
  }
  const { gym, trainers, studentCount } = query.data;
  const isManager = gym.roles.includes('manager');
  const { packagesBy, packagesByTrainer = {} } = query.data;
  const exceptions = trainers.filter((t) => (packagesByTrainer[t.id] ?? packagesBy) !== packagesBy).length;

  function confirmLeave() {
    Alert.alert('Salondan ayrıl', 'Kendi öğrencilerin ve derslerin etkilenmez; salon artık onları görmez.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Ayrıl',
        style: 'destructive',
        onPress: () => leave.mutate({ id, role: 'trainer' }, { onSuccess: () => router.back() }),
      },
    ]);
  }

  // Yönetici profilinde üye daveti Öğrenciler sekmesindedir; hocanın o sekmesinde salonun üyeleri olmadığı için burada.
  const invitesHere = title === undefined && (isManager || query.data.studentCode !== null);

  return (
    <TabScreen
      {...screen}
      right={invitesHere ? <InviteToggle label="Üye davet et" open={inviting} onChange={setInviting} /> : right}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}>
      {top}
      {invitesHere && inviting ? <MemberInvite detail={query.data} /> : null}
      <Card>
        <Txt bold size={22}>
          {gym.name}
        </Txt>
        <Txt muted size={14}>
          {[gym.organizationName, `${trainers.length} hoca`, `${studentCount} üye`].filter(Boolean).join(' · ')}
        </Txt>
      </Card>

      <ListGroup>
        {isManager ? (
          <ListRow
            first
            icon="chart"
            accent="purple"
            title="Raporlar"
            subtitle={
              total
                ? `${formatMonth(month)}: ${total.lessons} özel ders · ${total.classes} grup dersi`
                : 'Tahsilat, yenileme, dersler ve hocalar'
            }
            onPress={() => router.push({ pathname: '/gym-reports', params: { gymId: id } })}
          />
        ) : null}
        <ListRow
          first={!isManager}
          icon="users"
          accent="teal"
          title="Grup dersleri"
          subtitle={classes.data ? todaySummary(classes.data.filter((g) => g.gym.id === id && g.status !== 'cancelled')) : ' '}
          onPress={() => router.push({ pathname: '/gym/[id]/classes', params: { id } })}
        />
        <ListRow
          icon="person"
          accent="blue"
          title="Hocalar"
          subtitle={trainers.length > 0 ? `${trainers.length} hoca` : 'Henüz hoca yok'}
          onPress={() => router.push({ pathname: '/gym/[id]/trainers', params: { id } })}
        />
        {gym.admin ? (
          <ListRow
            icon="shield"
            accent="purple"
            title="Yöneticiler"
            subtitle="Kurum ve şube yöneticileri"
            onPress={() => router.push({ pathname: '/gym/[id]/managers', params: { id } })}
          />
        ) : null}
        {isManager && packagesBy ? (
          <ListRow
            icon="key"
            accent="orange"
            title="İzinler"
            subtitle={`Paketleri ${packagesBy === 'gym' ? 'salon' : 'hocalar'} girer${exceptions > 0 ? ` · ${exceptions} istisna` : ''}`}
            onPress={() => router.push({ pathname: '/gym/[id]/permissions', params: { id } })}
          />
        ) : null}
        <ListRow
          icon="building"
          accent="green"
          title="Salon bilgileri"
          subtitle={gym.phone ?? (isManager ? 'Telefon eksik' : 'Telefon ve adres')}
          onPress={() => router.push({ pathname: '/gym/[id]/info', params: { id } })}
        />
      </ListGroup>

      <ErrorText error={leave.error} />
      {gym.roles.includes('trainer') && !isManager ? (
        <Button title="Hocalıktan ayrıl" variant="danger" loading={leave.isPending} onPress={confirmLeave} />
      ) : null}
    </TabScreen>
  );
}
