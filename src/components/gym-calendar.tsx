import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type Gym, type GymBusy, type GymClass, type GymLesson, useClasses, useGymSchedule, useGymTrainers, useMe, type UserRef } from '@/lib/api';
import { addDays, formatDayLong, formatTime, isSameDay, startOfDay, startOfWeek } from '@/lib/dates';

import { BranchChips } from './branch-chips';
import { ClassRow } from './class-row';
import { NotificationBell } from './notification-bell';
import { RoleDot, RoleLegend } from './role-dot';
import { TrainerFilter } from './trainer-filter';
import { Avatar, Card, ErrorText, IconButton, Loading, Row, Screen, SectionTitle, StatusBadge, Txt, useColors } from './ui';
import { VerifyEmailBanner } from './verify-email-banner';
import { WeekStrip } from './week-strip';

/**
 * Yöneticinin takvimi: yönettiği şubelerin grup dersleri, hocaların salona görünen birebir dersleri (salt okunur) ve
 * hocaların bunların dışındaki dolu saatleri.
 */
export function GymCalendar({
  gyms,
  day,
  onDay,
  tag,
}: {
  /** Yönetilen şubeler. */
  gyms: Gym[];
  day: Date;
  onDay: (day: Date) => void;
  tag?: string;
}) {
  const c = useColors();
  const myId = useMe().data?.id;
  const [gymId, setGymId] = useState<string | null>(null);
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const trainers = useGymTrainers(gymId ? [gymId] : gyms.map((g) => g.id));
  // Seçilen hoca yeni seçilen şubede yoksa süzgeç uygulanmaz.
  const trainer = trainers.find((t) => t.id === trainerId) ?? null;
  const weekStart = startOfWeek(day);
  const weekEnd = addDays(weekStart, 7);
  const classesQuery = useClasses(weekStart, weekEnd);
  const schedule = useGymSchedule(weekStart, weekEnd);

  const visible = (id: string) => (gymId ? id === gymId : gyms.some((g) => g.id === id));
  const byTrainer = (item: { trainer: UserRef }) => !trainer || item.trainer.id === trainer.id;
  const classes = (classesQuery.data ?? []).filter((g) => visible(g.gym.id) && byTrainer(g));
  const lessons = (schedule.data?.lessons ?? []).filter((l) => visible(l.gym.id) && byTrainer(l));
  const onSelected = (item: { startsAt: string }) => isSameDay(new Date(item.startsAt), day);
  const busy = (schedule.data?.busy ?? []).filter((b) => b.gymIds.some(visible) && byTrainer(b) && onSelected(b));
  const count = (d: Date) =>
    [...lessons, ...classes].filter((x) => x.status !== 'cancelled' && isSameDay(new Date(x.startsAt), d)).length;

  const error = classesQuery.error ?? schedule.error;

  return (
    <Screen
      title="Takvim"
      tag={tag}
      right={
        <Row style={{ gap: 10 }}>
          <NotificationBell />
          <IconButton
            icon="plus"
            label="Grup dersi ekle"
            accessibilityLabel="Grup dersi ekle"
            onPress={() => router.push({ pathname: '/class/new', params: gymId ? { gymId } : {} })}
          />
        </Row>
      }
      refreshing={classesQuery.isRefetching || schedule.isRefetching}
      onRefresh={() => {
        classesQuery.refetch();
        schedule.refetch();
      }}>
      <VerifyEmailBanner />
      <BranchChips gyms={gyms} value={gymId} onChange={setGymId} allLabel="Tümü" />
      <TrainerFilter trainers={trainers} value={trainer} onChange={setTrainerId} myId={myId} />
      <WeekStrip
        weekStart={weekStart}
        selected={day}
        onSelect={onDay}
        onPrevWeek={() => onDay(addDays(day, -7))}
        onNextWeek={() => onDay(addDays(day, 7))}
        marks={(d) => (
          <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
            {Array.from({ length: Math.min(count(d), 3) }, (_, i) => (
              <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.primary }} />
            ))}
          </View>
        )}
        describe={(d) => `${formatDayLong(d)}, ${count(d) === 0 ? 'ders yok' : `${count(d)} ders`}`}
      />
      <ErrorText error={error} />
      {classesQuery.isLoading || schedule.isLoading ? (
        <Loading />
      ) : (
        <GymDay
          day={day}
          onToday={onDay}
          classes={classes.filter(onSelected)}
          lessons={lessons.filter(onSelected)}
          myId={myId}
          failed={!!error}
          hideGym={gymId !== null || gyms.length === 1}
          empty={trainer ? 'Bu hocanın salonda dersi yok' : undefined}
        />
      )}
      <BusyTrainers busy={busy} myId={myId} />
    </Screen>
  );
}

/** Seçili günün salondaki dersleri; `classes` ve `lessons` o güne ait olmalı. */
export function GymDay({
  day,
  onToday,
  classes,
  lessons,
  myId,
  failed,
  hideGym = false,
  empty = 'Salonda ders yok',
}: {
  day: Date;
  onToday: (today: Date) => void;
  classes: GymClass[];
  lessons: GymLesson[];
  myId?: string;
  /** Veri alınamadı: "ders yok" yazılmaz. */
  failed?: boolean;
  /** Tek şubenin dersleri: satırda şube adı yazılmaz. */
  hideGym?: boolean;
  empty?: string;
}) {
  const c = useColors();
  const items: { startsAt: string; lesson: GymLesson | null; gymClass: GymClass | null }[] = [
    ...lessons.map((lesson) => ({ startsAt: lesson.startsAt, lesson, gymClass: null })),
    ...classes.map((gymClass) => ({ startsAt: gymClass.startsAt, lesson: null, gymClass })),
  ].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const today = startOfDay(new Date());
  const isToday = isSameDay(day, today);

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt bold color={isToday ? c.primary : undefined}>
          {formatDayLong(day)}
          {isToday ? ' · Bugün' : ''}
        </Txt>
        {!isToday ? (
          <Pressable onPress={() => onToday(today)} hitSlop={8}>
            <Txt size={14} color={c.primary}>
              Bugün
            </Txt>
          </Pressable>
        ) : null}
      </Row>
      {items.length === 0 ? (
        failed ? null : (
          <Txt muted size={13}>
            {empty}
          </Txt>
        )
      ) : (
        <View>
          <RoleLegend />
          {items.map((item, i) =>
            item.lesson ? (
              <LessonRow
                key={`${item.lesson.id}-${item.lesson.gym.id}`}
                lesson={item.lesson}
                first={i === 0}
                mine={item.lesson.trainer.id === myId}
                hideGym={hideGym}
              />
            ) : (
              <ClassRow key={item.gymClass!.id} gymClass={item.gymClass!} first={i === 0} showSelf showRole hideGym={hideGym} />
            ),
          )}
        </View>
      )}
    </Card>
  );
}

/** Hocanın birebir ya da ortak dersi. Ayrıntısı açılmaz: değiştirmek ve iptal etmek hocadadır. */
function LessonRow({ lesson: l, first, mine, hideGym }: { lesson: GymLesson; first: boolean; mine: boolean; hideGym: boolean }) {
  const c = useColors();
  const cancelled = l.status === 'cancelled';
  const names = l.students.map((s) => s.displayName).join(', ');
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: c.border,
        opacity: cancelled ? 0.5 : 1,
      }}>
      <View style={{ width: 50 }}>
        <Txt bold>{formatTime(l.startsAt)}</Txt>
        <Txt muted size={12}>
          {formatTime(l.endsAt)}
        </Txt>
      </View>
      <Avatar name={names} size={36} />
      <View style={{ flex: 1, gap: 2 }}>
        <Row style={{ gap: 6 }}>
          <RoleDot role="student" />
          <Txt bold numberOfLines={1} style={{ flexShrink: 1, textDecorationLine: cancelled ? 'line-through' : 'none' }}>
            {names}
          </Txt>
        </Row>
        <Row style={{ gap: 6 }}>
          <RoleDot role="trainer" />
          <Txt muted size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
            {[mine ? 'Sen' : l.trainer.displayName, hideGym ? null : l.gym.name].filter(Boolean).join(' · ')}
          </Txt>
        </Row>
        {l.status !== 'scheduled' ? (
          <View style={{ marginTop: 2 }}>
            <StatusBadge status={l.status} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Hocaların salona görünmeyen dersleri: yalnızca saatleri. */
export function BusyTrainers({
  busy,
  myId,
  title = 'Hocaların diğer dolu saatleri',
}: {
  busy: GymBusy[];
  myId?: string;
  title?: string;
}) {
  if (busy.length === 0) return null;
  const byTrainer = new Map<string, GymBusy[]>();
  for (const b of busy) byTrainer.set(b.trainer.id, [...(byTrainer.get(b.trainer.id) ?? []), b]);
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <Card>
        {[...byTrainer.values()].map((list) => (
          <Row key={list[0].trainer.id} style={{ gap: 12 }}>
            <Avatar name={list[0].trainer.displayName} size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt bold>{list[0].trainer.id === myId ? 'Sen' : list[0].trainer.displayName}</Txt>
              <Txt muted size={14}>
                {list.map((b) => `${formatTime(b.startsAt)}-${formatTime(b.endsAt)}`).join(', ')}
              </Txt>
            </View>
          </Row>
        ))}
      </Card>
    </>
  );
}
