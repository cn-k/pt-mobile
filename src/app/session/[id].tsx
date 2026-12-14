import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { counterpartName } from '@/components/session-row';
import { Button, Card, ErrorText, Field, Loading, Row, Screen, StatusBadge, Txt, useColors } from '@/components/ui';
import { WorkoutSection } from '@/components/workout-section';
import { errorMessage, useAttendance, useCancelSession, useRespondSession, useSession } from '@/lib/api';
import { CREDIT_LABELS } from '@/lib/credits';
import { formatDayLong, formatTime } from '@/lib/dates';

const LOCATION_LABELS = { gym: 'Salon', online: 'Online', other: 'Diğer' } as const;

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession(id);
  const respond = useRespondSession();
  const cancel = useCancelSession();
  const attendance = useAttendance();
  const [reason, setReason] = useState('');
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
  const cancellable = (s.status === 'requested' || s.status === 'scheduled') && new Date(s.startsAt) > new Date();

  function confirmCancel(scope: 'this' | 'following') {
    Alert.alert(
      scope === 'this' ? 'Dersi iptal et' : 'Bu ve sonraki dersleri iptal et',
      (scope === 'this'
        ? 'Sadece bu ders iptal edilecek.'
        : 'Bu ders ve serideki sonraki tüm dersler iptal edilecek, tekrar burada sona erecek.') +
        (s.lateCancelBurnsCredit ? '\n\nGeç iptal: hocanızın kuralı gereği bu dersin hakkı yanacak.' : ''),
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'İptal et',
          style: 'destructive',
          onPress: () =>
            cancel.mutate(
              { id: s.id, scope, reason: reason.trim() || undefined },
              { onSuccess: () => router.back(), onError: (e) => Alert.alert('Hata', errorMessage(e)) },
            ),
        },
      ],
    );
  }

  return (
    <Screen withTopInset={false} refreshing={session.isRefetching} onRefresh={() => session.refetch()}>
      <Card>
        <Txt bold size={20}>
          {counterpartName(s)}
        </Txt>
        <Txt muted>{s.myRole === 'trainer' ? 'Öğrenciniz' : 'Hocanız'}</Txt>
        <StatusBadge status={s.status} />
        <Txt>{formatDayLong(s.startsAt)}</Txt>
        <Txt bold>
          {formatTime(s.startsAt)} - {formatTime(s.endsAt)}
        </Txt>
        <Txt muted>
          {LOCATION_LABELS[s.location.type]}
          {s.location.text ? ` · ${s.location.text}` : ''}
        </Txt>
        {s.seriesId ? <Txt muted>Her hafta tekrarlayan dersin parçası</Txt> : null}
        {s.status === 'scheduled' || s.status === 'completed' || s.status === 'no_show' || s.creditState !== 'none' ? (
          <Txt muted>{CREDIT_LABELS[s.creditState]}</Txt>
        ) : null}
        {s.relationshipId ? (
          <Button
            small
            variant="secondary"
            title="Paket ve kalan haklar"
            onPress={() => router.push({ pathname: '/relationship/[id]', params: { id: s.relationshipId! } })}
          />
        ) : null}
        {s.status === 'requested' && s.requestedByMe ? <Txt muted>Karşı tarafın onayı bekleniyor.</Txt> : null}
      </Card>

      <WorkoutSection session={s} />

      {s.canRespond ? (
        <Card>
          <Txt bold>Bu ders isteğini yanıtlayın</Txt>
          {s.isSeriesRequest ? (
            <Txt muted size={13}>
              Bu istek her hafta tekrarlayan bir seri. Yanıtınız tüm seriye uygulanır.
            </Txt>
          ) : null}
          <ErrorText error={respond.error} />
          <Row>
            <View style={{ flex: 1 }}>
              <Button
                title="Kabul et"
                loading={respond.isPending && respond.variables?.accept}
                onPress={() => respond.mutate({ id: s.id, accept: true })}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                variant="secondary"
                title="Reddet"
                onPress={() => respond.mutate({ id: s.id, accept: false }, { onSuccess: () => router.back() })}
              />
            </View>
          </Row>
        </Card>
      ) : null}

      {s.canMarkAttendance ? (
        <Card>
          <Txt bold>Yoklama</Txt>
          <Txt muted size={13}>
            {s.status === 'no_show'
              ? 'Öğrenci gelmedi olarak işaretlendi. Yanlışsa düzeltebilirsiniz.'
              : 'Ders bitince otomatik "tamamlandı" olur. Öğrenci gelmediyse işaretleyin.'}
          </Txt>
          <ErrorText error={attendance.error} />
          <Row>
            {s.status !== 'completed' ? (
              <View style={{ flex: 1 }}>
                <Button
                  small
                  title="Geldi"
                  loading={attendance.isPending && attendance.variables?.attended}
                  onPress={() => attendance.mutate({ id: s.id, attended: true })}
                />
              </View>
            ) : null}
            {s.status !== 'no_show' ? (
              <View style={{ flex: 1 }}>
                <Button
                  small
                  variant="secondary"
                  title="Gelmedi"
                  loading={attendance.isPending && attendance.variables?.attended === false}
                  onPress={() => attendance.mutate({ id: s.id, attended: false })}
                />
              </View>
            ) : null}
          </Row>
        </Card>
      ) : null}

      {cancellable ? (
        <Card>
          <Txt bold>İptal</Txt>
          {s.lateCancelBurnsCredit ? (
            <Txt size={13} color={colors.warning}>
              Hocanızın iptal süresi geçti. Şimdi iptal ederseniz bu dersin hakkı yanar.
            </Txt>
          ) : null}
          <Field label="Neden (isteğe bağlı)" value={reason} onChangeText={setReason} placeholder="Örn. hastayım" />
          <Button variant="secondary" title="Bu dersi iptal et" loading={cancel.isPending} onPress={() => confirmCancel('this')} />
          {s.seriesId ? (
            <Button variant="danger" title="Bu ve sonraki dersleri iptal et" onPress={() => confirmCancel('following')} />
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
