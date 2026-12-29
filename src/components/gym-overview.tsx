import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import {
  type GymDetail,
  type GymStats,
  type UserRef,
  useAddGymTrainer,
  useClasses,
  useGymDetail,
  useInviteGymTrainer,
  useLeaveGym,
  useGymStats,
  useRenewStudentCode,
} from '@/lib/api';
import { addDays, currentMonth, formatMonth, startOfDay } from '@/lib/dates';

import { Alert } from './alert';
import { ClassRow } from './class-row';
import { BranchPackagesCard } from './gym-packages';
import { Icon } from './icon';
import {
  Avatar,
  Button,
  Card,
  Chip,
  ErrorText,
  Field,
  ListGroup,
  ListRow,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Txt,
  useColors,
  Wrap,
} from './ui';

/** Hoca listesi ilk açılışta bu kadar satır gösterir; arama hepsine bakar. */
const FIRST_TRAINERS = 8;

/**
 * Salonun yönetimi (yönetici ve hoca): Raporlar'a geçiş (sadece yöneticiye), bugünkü grup dersleri, ders ekleme, davet kodları ve hocalar.
 * Üyeler yöneticinin Öğrenciler sekmesindedir. Yöneticide Salon sekmesi (`title` ve şube seçimi `top` ile), diğerlerinde yığın ekranı.
 */
export function GymOverview({ id, title, top }: { id: string; title?: string; top?: ReactNode }) {
  const screen = { title, withTopInset: title !== undefined };
  const query = useGymDetail(id);
  const leave = useLeaveGym();
  const manages = query.data?.gym.roles.includes('manager') === true;
  const month = currentMonth();
  const stats = useGymStats(id, month, manages);
  const total = stats.data?.total;

  if (!query.data) {
    return (
      <Screen {...screen} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
        {top}
        {query.isLoading ? <Loading /> : <ErrorText error={query.error} />}
      </Screen>
    );
  }
  const { gym, trainers, studentCount } = query.data;
  const isManager = gym.roles.includes('manager');
  const { packagesBy, packagesByTrainer = {} } = query.data;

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

  return (
    <Screen {...screen} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      {top}
      <Card>
        <Txt bold size={22}>
          {gym.name}
        </Txt>
        <Txt muted size={14}>
          {[gym.organizationName, `${trainers.length} hoca`, `${studentCount} üye`].filter(Boolean).join(' · ')}
        </Txt>
        <Button title="Grup dersi ekle" icon="plus" onPress={() => router.push({ pathname: '/class/new', params: { gymId: id } })} />
      </Card>

      {isManager ? (
        <ListGroup>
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
        </ListGroup>
      ) : null}

      <TodayClasses gymId={id} />

      <StudentCode detail={query.data} />

      <SectionTitle>{isManager ? `Hocalar · ${formatMonth(month)}` : 'Hocalar'}</SectionTitle>
      <Card>
        <Trainers gymId={id} trainers={trainers} stats={stats.data} month={month} canOpen={isManager} />
        {isManager ? <OtherBranchTrainers gymId={id} trainers={query.data.otherTrainers} /> : null}
        {isManager ? <TrainerInvite detail={query.data} /> : null}
      </Card>

      {isManager && packagesBy ? (
        <BranchPackagesCard
          gymId={id}
          value={packagesBy}
          exceptions={trainers.filter((t) => (packagesByTrainer[t.id] ?? packagesBy) !== packagesBy).map((t) => t.displayName)}
        />
      ) : null}

      <ErrorText error={leave.error} />
      {gym.roles.includes('trainer') && !isManager ? (
        <Button title="Hocalıktan ayrıl" variant="danger" loading={leave.isPending} onPress={confirmLeave} />
      ) : null}
    </Screen>
  );
}

/** Salonun bugünkü grup dersleri, doluluklarıyla. */
function TodayClasses({ gymId }: { gymId: string }) {
  const today = startOfDay(new Date());
  const classes = useClasses(today, addDays(today, 1));
  const list = (classes.data ?? []).filter((g) => g.gym.id === gymId && g.status !== 'cancelled');
  return (
    <>
      <SectionTitle>Bugünkü grup dersleri</SectionTitle>
      <Card>
        {list.length > 0 ? (
          <View>
            {list.map((g, i) => (
              <ClassRow key={g.id} gymClass={g} first={i === 0} showSelf hideGym />
            ))}
          </View>
        ) : classes.isLoading ? (
          <Loading />
        ) : classes.error ? (
          <ErrorText error={classes.error} />
        ) : (
          <Txt muted size={14}>
            Bugün grup dersi yok
          </Txt>
        )}
      </Card>
    </>
  );
}

/** Hocalar ada göre; yönetici arar ve hocanın sayfasını açar, alt satırda seçili ayın ders sayıları yazar. */
function Trainers({ gymId, trainers, stats, month, canOpen }: { gymId: string; trainers: UserRef[]; stats?: GymStats; month: string; canOpen: boolean }) {
  const c = useColors();
  const [search, setSearch] = useState('');
  const [all, setAll] = useState(false);
  if (trainers.length === 0) {
    return (
      <Txt muted size={14}>
        Henüz hoca yok
      </Txt>
    );
  }
  const text = search.trim().toLocaleLowerCase('tr');
  const found = trainers.filter((t) => t.displayName.toLocaleLowerCase('tr').includes(text));
  const shown = all || text ? found : found.slice(0, FIRST_TRAINERS);
  return (
    <>
      {trainers.length > 1 ? <Field value={search} onChangeText={setSearch} placeholder="Hoca ara" autoCorrect={false} /> : null}
      {found.length === 0 ? (
        <Txt muted size={14}>
          Bu adla hoca yok
        </Txt>
      ) : null}
      <View>
        {shown.map((t, i) => {
          const counts = stats?.trainers.find((s) => s.trainer.id === t.id)?.counts;
          return (
            <Pressable
              key={t.id}
              disabled={!canOpen}
              accessibilityRole={canOpen ? 'button' : undefined}
              onPress={() => router.push({ pathname: '/gym-trainer/[id]', params: { id: t.id, gymId, month } })}
              style={({ pressed }) => ({
                paddingVertical: 8,
                opacity: pressed ? 0.6 : 1,
                borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: c.border,
              })}>
              <Row style={{ gap: 12 }}>
                <Avatar name={t.displayName} size={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt bold={canOpen}>{t.displayName}</Txt>
                  {counts ? (
                    <Txt muted size={14}>
                      {counts.lessons} özel ders · {counts.classes} grup dersi
                    </Txt>
                  ) : null}
                </View>
                {canOpen ? <Icon name="chevron" size={14} color={c.muted} /> : null}
              </Row>
            </Pressable>
          );
        })}
      </View>
      {!text && found.length > FIRST_TRAINERS ? (
        <Button title={all ? 'Daha az göster' : `Tümünü göster (${found.length})`} variant="secondary" onPress={() => setAll(!all)} />
      ) : null}
    </>
  );
}

/** Üyelerin ortak kodu: hoca paylaşabilir, sadece yönetici oluşturur ve yeniler. */
function StudentCode({ detail }: { detail: GymDetail }) {
  const { gym, studentCode } = detail;
  const renew = useRenewStudentCode(gym.id);
  const isManager = gym.roles.includes('manager');
  if (!studentCode && !isManager) return null;

  function confirmRenew() {
    Alert.alert('Kodu yenile', 'Eski kod artık çalışmaz. Mevcut üyeler etkilenmez.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Yenile', onPress: () => renew.mutate() },
    ]);
  }

  return (
    <Card>
      <Txt bold>Üye kodu</Txt>
      <Txt muted size={14}>
        Üyeler bu kodu Profil &gt; Salonum bölümüne girer. Aynı kodu herkes kullanabilir.
      </Txt>
      {studentCode ? (
        <>
          <Txt bold size={28} style={{ textAlign: 'center', letterSpacing: 4 }}>
            {studentCode}
          </Txt>
          <Row>
            <View style={{ flex: 1 }}>
              <Button
                small
                variant="secondary"
                icon="share"
                title="Paylaş"
                onPress={() =>
                  Share.share({ message: `${gym.name} derslerine Fitle'dan katıl. Profil > Salonum bölümüne bu kodu gir: ${studentCode}` })
                }
              />
            </View>
            {isManager ? (
              <View style={{ flex: 1 }}>
                <Button small variant="secondary" icon="repeat" title="Yenile" loading={renew.isPending} onPress={confirmRenew} />
              </View>
            ) : null}
          </Row>
        </>
      ) : (
        <Button title="Üye kodu oluştur" loading={renew.isPending} onPress={() => renew.mutate()} />
      )}
      <ErrorText error={renew.error} />
    </Card>
  );
}

/** Yönetilen diğer şubelerin hocaları: kod istemeden bu şubeye eklenir. */
function OtherBranchTrainers({ gymId, trainers }: { gymId: string; trainers: UserRef[] }) {
  const add = useAddGymTrainer(gymId);
  const c = useColors();
  const [open, setOpen] = useState(false);
  if (trainers.length === 0) return null;
  return (
    <>
      <Pressable hitSlop={8} accessibilityRole="button" onPress={() => setOpen(!open)} style={{ paddingVertical: 4 }}>
        <Txt size={14} color={c.primary}>
          {open ? 'Vazgeç' : `Diğer şubelerden ekle (${trainers.length})`}
        </Txt>
      </Pressable>
      {open
        ? trainers.map((t) => (
            <Row key={t.id} style={{ gap: 12 }}>
              <Avatar name={t.displayName} size={36} />
              <Txt style={{ flex: 1 }}>{t.displayName}</Txt>
              <Button
                small
                variant="secondary"
                title="Ekle"
                loading={add.isPending && add.variables === t.id}
                disabled={add.isPending}
                onPress={() => add.mutate(t.id)}
              />
            </Row>
          ))
        : null}
      <ErrorText error={add.error} />
    </>
  );
}

/** Hoca daveti. Birden fazla şube yönetiliyorsa hocanın çalışacağı şubeler seçilir; tek kod hepsine bağlar. */
function TrainerInvite({ detail: { gym, branches } }: { detail: GymDetail }) {
  const invite = useInviteGymTrainer(gym.id);
  const code = invite.data?.code;
  const others = branches.filter((b) => b.id !== gym.id);
  const [choosing, setChoosing] = useState(false);
  const [excluded, setExcluded] = useState<string[]>([]);
  const chosen = others.filter((b) => !excluded.includes(b.id));
  const names = [gym.name, ...chosen.map((b) => b.name)].join(', ');

  function toggle(id: string) {
    // Gösterilen kod önceki seçime ait.
    invite.reset();
    setExcluded(excluded.includes(id) ? excluded.filter((x) => x !== id) : [...excluded, id]);
  }

  return (
    <>
      {choosing ? (
        <>
          <Txt bold>Hoca hangi şubelerde çalışacak?</Txt>
          <Wrap>
            <Chip label={gym.name} selected locked onPress={() => {}} />
            {others.map((b) => (
              <Chip key={b.id} label={b.name} selected={!excluded.includes(b.id)} onPress={() => toggle(b.id)} />
            ))}
          </Wrap>
        </>
      ) : null}
      {code ? (
        <>
          <Txt bold size={28} style={{ textAlign: 'center', letterSpacing: 4 }}>
            {code}
          </Txt>
          <Txt muted size={14}>
            Hoca bu kodu Profil &gt; Salonum bölümüne girer: {names}. Tek kullanımlık, 7 gün geçerli.
          </Txt>
          <Button
            small
            variant="secondary"
            icon="share"
            title="Paylaş"
            onPress={() =>
              Share.share({ message: `${names} seni Fitle'a hoca olarak davet ediyor. Profil > Salonum bölümüne bu kodu gir: ${code}` })
            }
          />
        </>
      ) : null}
      <Button
        small
        variant="secondary"
        icon="personAdd"
        title={code ? 'Yeni kod oluştur' : choosing ? 'Kod oluştur' : 'Hoca davet et'}
        loading={invite.isPending}
        onPress={() => (others.length > 0 && !choosing ? setChoosing(true) : invite.mutate(chosen.map((b) => b.id)))}
      />
      <ErrorText error={invite.error} />
    </>
  );
}
