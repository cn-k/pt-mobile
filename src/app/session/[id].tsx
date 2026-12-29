import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Alert } from '@/components/alert';
import { Icon } from '@/components/icon';
import { Participants } from '@/components/participants';
import { RescheduleSection } from '@/components/reschedule-section';
import { RescheduleRequestCard } from '@/components/reschedule-request';
import { activeParticipants, counterpartName } from '@/components/session-row';
import { ActionButton, Avatar, Button, Card, ErrorText, Field, Loading, Row, Screen, StatusBadge, Txt, useColors } from '@/components/ui';
import { ParqAlert } from '@/components/parq-section';
import { SetsAlert } from '@/components/set-permission';
import { TrainerNotePreview } from '@/components/trainer-note';
import { WorkoutSection } from '@/components/workout-section';
import { errorMessage, useAttendance, useCancelSession, useRespondSession, useSession, useRelationships, lacksCredit } from '@/lib/api';
import { formatDayLong, formatTime } from '@/lib/dates';

const LOCATION_LABELS = {
  gym: 'Salon',
  online: 'Online',
  other: 'Diğer',
} as const;

export default function SessionDetailScreen() {
  const rels = useRelationships();
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession(id);
  const respond = useRespondSession();
  const cancel = useCancelSession();
  const attendance = useAttendance();
  const [reason, setReason] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const colors = useColors();

  if (session.isLoading) return <Loading />;
  if (session.error || !session.data) {
    return (
      <Screen withTopInset={false}>
        <ErrorText error={session.error ?? new Error('Ders bulunamadı')} />
      </Screen>
    );
  }

  const s = session.data;
  // Hocanın grup dersinde tek bir karşı taraf yoktur; kişiler katılımcı listesinde.
  const groupTrainer = !!s.isGroup && s.myRole === 'trainer';
  // Öğrenci grup dersini iptal etmez, sadece kendisi ayrılır.
  const leaving = !!s.isGroup && s.myRole === 'student';
  const cancellable = (s.status === 'requested' || s.status === 'scheduled') && new Date(s.startsAt) > new Date();

  function confirmCancel(scope: 'this' | 'following') {
    Alert.alert(
      scope === 'this' ? (leaving ? 'Dersten ayrıl' : 'Dersi iptal et') : 'Bu ve sonraki dersleri iptal et',
      (scope === 'this'
        ? leaving
          ? 'Bu dersten ayrılacaksın; ders diğerleriyle devam eder.'
          : groupTrainer
            ? 'Ortak ders herkes için iptal edilecek.'
            : 'Sadece bu ders iptal edilecek.'
        : 'Bu ders ve serideki sonraki tüm dersler iptal edilecek, tekrar burada sona erecek.') +
        (s.lateCancelBurnsCredit ? '\n\nGeç iptal: hocanızın kuralı gereği bu dersin hakkı yanacak.' : ''),
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: leaving ? 'Ayrıl' : 'İptal et',
          style: 'destructive',
          onPress: () =>
            cancel.mutate(
              { id: s.id, scope, reason: reason.trim() || undefined },
              {
                onSuccess: () => router.back(),
                onError: (e) => Alert.alert('Hata', errorMessage(e)),
              },
            ),
        },
      ],
    );
  }

  // Paket bilgisinin yeri öğrenci sayfası; burada sadece hocayı ilgilendiren istisna gösterilir.
  // İstek aşamasında hak henüz ayrılmaz (kabul edilince ayrılır); uyarı sadece onaylanmış ve hak ayrılamamış derste.
  const noCreditWarning = !groupTrainer && s.myRole === 'trainer' && s.status === 'scheduled' && s.creditState === 'none';
  const details = [
    LOCATION_LABELS[s.location.type] + (s.location.text ? ` · ${s.location.text}` : ''),
    s.seriesId ? 'Her hafta' : null,
    s.isGroup && s.myRole === 'student' ? 'Ortak ders' : null,
  ].filter(Boolean);

  return (
    <Screen withTopInset={false} refreshing={session.isRefetching} onRefresh={() => session.refetch()}>
      {/* Who, when, where — and the one thing to do now, as round action buttons. */}
      <Card style={{ alignItems: 'center', gap: 6, paddingTop: 20 }}>
        <Avatar name={counterpartName(s)} size={64} />
        <Txt bold size={22}>
          {counterpartName(s)}
        </Txt>
        <Txt muted size={13}>
          {groupTrainer ? 'Katılımcılar aşağıda' : s.myRole === 'trainer' ? 'Öğrenciniz' : 'Hocanız'}
        </Txt>
        <Txt bold size={16} style={{ marginTop: 6 }}>
          {formatDayLong(s.startsAt)} · {formatTime(s.startsAt)}-{formatTime(s.endsAt)}
        </Txt>
        <Txt muted size={13}>
          {details.join(' · ')}
        </Txt>
        {s.status !== 'scheduled' ? <StatusBadge status={s.status} requestedByMe={s.requestedByMe} endsAt={s.endsAt} leftBy={s.leftBy} /> : null}

        <Row style={{ marginTop: 10, alignSelf: 'stretch' }}>
          {s.canRespond ? (
            <>
              <ActionButton
                icon="check"
                tone="success"
                label="Kabul et"
                disabled={respond.isPending}
                onPress={() => respond.mutate({ id: s.id, accept: true, startsAt: s.startsAt })}
              />
              <ActionButton
                icon="xmark"
                tone="danger"
                label="Reddet"
                disabled={respond.isPending}
                onPress={() => respond.mutate({ id: s.id, accept: false, startsAt: s.startsAt }, { onSuccess: () => router.back() })}
              />
            </>
          ) : null}
          {s.canMarkAttendance && s.status === 'requested' ? (
            <ActionButton
              icon="check"
              tone="success"
              label="Ders yapıldı"
              disabled={attendance.isPending}
              onPress={() =>
                Alert.alert('Ders yapıldı mı?', 'Ders geçmişe işlenir, paketten 1 hak düşer ve öğrenciye haber verilir.', [
                  { text: 'Vazgeç', style: 'cancel' },
                  { text: 'Yapıldı', onPress: () => attendance.mutate({ id: s.id, attended: true }) },
                ])
              }
            />
          ) : null}
          {s.canMarkAttendance && !groupTrainer && s.status !== 'requested' ? (
            <>
              <ActionButton
                icon="check"
                tone="success"
                label="Geldi"
                selected={s.status === 'completed'}
                disabled={attendance.isPending || s.status === 'completed'}
                onPress={() => attendance.mutate({ id: s.id, attended: true })}
              />
              <ActionButton
                icon="xmark"
                tone="danger"
                label="Gelmedi"
                selected={s.status === 'no_show'}
                disabled={attendance.isPending || s.status === 'no_show'}
                onPress={() => attendance.mutate({ id: s.id, attended: false })}
              />
            </>
          ) : null}
          {s.relationshipId ? (
            <ActionButton
              icon="person"
              label={s.myRole === 'trainer' ? 'Öğrenci' : 'Hoca'}
              onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: s.relationshipId! } })}
            />
          ) : null}
          {s.canReschedule ? (
            <ActionButton
              icon="clock"
              label="Saati değiştir"
              selected={rescheduleOpen}
              onPress={() => {
                setRescheduleOpen(!rescheduleOpen);
                setCancelOpen(false);
              }}
            />
          ) : null}
          {cancellable && !s.canRespond ? (
            <ActionButton
              icon="xmark"
              tone="danger"
              label={leaving ? 'Ayrıl' : 'İptal et'}
              selected={cancelOpen}
              onPress={() => {
                setCancelOpen(!cancelOpen);
                setRescheduleOpen(false);
              }}
            />
          ) : null}
        </Row>
        {s.canRespond && s.isGroup ? (
          <Txt muted size={13} style={{ textAlign: 'center' }}>
            {rels.data?.some((r) => r.id === s.relationshipId && lacksCredit(r))
              ? 'Ortak ders daveti. Paketinde hak kalmadı; ücreti hocanla konuş.'
              : 'Ortak ders daveti. Kabul edersen paketinden 1 hak ayrılır.'}
          </Txt>
        ) : null}
        {s.canRespond && s.isSeriesRequest ? (
          <Txt muted size={13} style={{ textAlign: 'center' }}>
            Her hafta tekrarlayan bir seri. Yanıtınız tüm seriye uygulanır.
          </Txt>
        ) : null}
        {s.canMarkAttendance && s.status === 'requested' ? (
          <Txt muted size={13} style={{ textAlign: 'center' }}>
            İstek yanıtlanmadan süresi doldu. Ders yine de yapıldıysa işaretle; yapılmadıysa bir şey yapman gerekmez.
          </Txt>
        ) : null}
        {s.canMarkAttendance && !groupTrainer && s.status !== 'requested' ? (
          <Txt muted size={13} style={{ textAlign: 'center' }}>
            {s.status === 'no_show'
              ? 'Gelmedi olarak işaretlendi. Yanlışsa "Geldi"ye dokunun.'
              : s.status === 'completed'
                ? 'Geldi olarak işaretlendi.'
                : 'Öğrenci geldi mi?'}
          </Txt>
        ) : null}
        <ErrorText error={respond.error ?? attendance.error} />
      </Card>

      <RescheduleRequestCard session={s} />
      {s.canReschedule && rescheduleOpen ? <RescheduleSection session={s} onClose={() => setRescheduleOpen(false)} /> : null}

      {groupTrainer ? <Participants session={s} /> : null}
      {(groupTrainer ? activeParticipants(s).map((p) => p.relationshipId) : [s.relationshipId]).map((relationshipId) => {
        const rel = rels.data?.find((r) => r.id === relationshipId);
        return rel ? (
          <Fragment key={rel.id}>
            <ParqAlert rel={rel} />
            <SetsAlert rel={rel} sessionId={s.id} />
            <TrainerNotePreview rel={rel} showName={groupTrainer} />
          </Fragment>
        ) : null;
      })}
      <WorkoutSection session={s} />

      {noCreditWarning && s.relationshipId ? (
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/relationship/[id]/packages',
              params: { id: s.relationshipId! },
            })
          }
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="warning" size={20} color={colors.warning} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt bold color={colors.warning}>
                Pakette hak yok
              </Txt>
              <Txt muted size={13}>
                Bu ders öğrencinin paketinden düşmeyecek. Paketleri görmek için dokunun.
              </Txt>
            </View>
            <Icon name="chevron" size={14} color={colors.muted} />
          </Card>
        </Pressable>
      ) : null}

      {cancellable && cancelOpen ? (
          <Card>
            <Txt bold>{leaving ? 'Dersten ayrıl' : 'Dersi iptal et'}</Txt>
            {s.lateCancelBurnsCredit ? (
              <Txt size={13} color={colors.warning}>
                Hocanızın iptal süresi geçti. Şimdi iptal ederseniz bu dersin hakkı yanar.
              </Txt>
            ) : null}
            <Field label="Neden (isteğe bağlı)" value={reason} onChangeText={setReason} placeholder="Örn. hastayım" />
            <Button
              variant="danger"
              title={s.seriesId ? 'Sadece bu dersi iptal et' : leaving ? 'Ayrıl' : 'İptal et'}
              loading={cancel.isPending}
              onPress={() => confirmCancel('this')}
            />
            {s.seriesId ? (
              <Button variant="danger" title="Bu ve sonraki dersleri iptal et" onPress={() => confirmCancel('following')} />
            ) : null}
            <Button variant="secondary" title="Vazgeç" onPress={() => setCancelOpen(false)} />
          </Card>
      ) : null}
    </Screen>
  );
}
