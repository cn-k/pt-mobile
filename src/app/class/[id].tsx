import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Alert } from '@/components/alert';
import { ClassAddMember } from '@/components/class-add-member';
import { Icon } from '@/components/icon';
import { Avatar, Button, Card, ErrorText, Field, IconButton, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { type ClassScope, type GymClass, useClass, useClassAction } from '@/lib/api';
import { formatDayLong, formatTime } from '@/lib/dates';

/**
 * Grup dersi: üye katılır ya da ayrılır; dersin hocası ve salon yöneticisi katılanları görür, üye ekleyip çıkarır,
 * yoklama alır, dersi düzenler ve iptal eder.
 */
export default function ClassScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useClass(id);
  const action = useClassAction();
  const c = useColors();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const g = query.data;

  if (query.isLoading) return <Loading />;
  if (!g) {
    return (
      <Screen withTopInset={false}>
        <ErrorText error={query.error} />
      </Screen>
    );
  }

  const left = g.capacity - g.enrolled;
  const running = (name: string) => action.isPending && action.variables?.action === name;

  function cancel(scope: ClassScope) {
    action.mutate({ id, action: 'cancel', scope, reason: reason.trim() || undefined }, { onSuccess: () => setCancelOpen(false) });
  }

  function confirmLeave() {
    Alert.alert('Dersten ayrıl', 'Yerin boşalacak. Ders dolarsa yeniden katılamayabilirsin.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Ayrıl', style: 'destructive', onPress: () => action.mutate({ id, action: 'leave' }) },
    ]);
  }

  function confirmRemove(studentId: string, name: string) {
    Alert.alert('Dersten çıkar', `${name} bu dersten çıkarılacak, yeri boşalacak.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkar', style: 'destructive', onPress: () => action.mutate({ id, action: 'remove', studentId }) },
    ]);
  }

  return (
    <Screen withTopInset={false} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      <Card style={{ gap: 12 }}>
        <Txt bold size={22}>
          {g.title}
        </Txt>
        {g.description ? <Txt>{g.description}</Txt> : null}
        <Info icon="calendar" text={`${formatDayLong(g.startsAt)}, ${formatTime(g.startsAt)}-${formatTime(g.endsAt)}`} />
        {g.repeats ? <Info icon="repeat" text="Her hafta tekrarlar" /> : null}
        <Info icon="building" text={g.gym.name} />
        <Info icon="person" text={g.isTrainer ? 'Dersi sen veriyorsun' : g.trainer.displayName} />
        <Info
          icon="users"
          text={`${g.enrolled}/${g.capacity} kişi${g.status === 'scheduled' ? (left > 0 ? ` · ${left} yer var` : ' · dolu') : ''}`}
        />
        <Status g={g} />
        {g.canJoin ? <Button title="Katıl" icon="check" loading={running('join')} onPress={() => action.mutate({ id, action: 'join' })} /> : null}
        {g.canLeave ? (
          <Button title="Dersten ayrıl" variant="secondary" loading={running('leave')} onPress={confirmLeave} />
        ) : null}
        <ErrorText error={action.error} />
      </Card>

      {g.canManage && g.status !== 'cancelled' ? (
        <Card style={{ gap: 12 }}>
          <Txt bold>Katılanlar</Txt>
          {g.participants.length === 0 ? (
            <Txt muted size={14}>
              Henüz katılan yok
            </Txt>
          ) : null}
          {g.participants.map((p) => (
            <View key={p.userId} style={{ gap: 6 }}>
              <Row style={{ gap: 12 }}>
                <Avatar name={p.displayName} size={36} />
                <Txt bold style={{ flex: 1 }}>
                  {p.displayName}
                </Txt>
                {p.status !== 'confirmed' ? (
                  <Txt size={14} color={p.status === 'attended' ? c.success : c.warning}>
                    {p.status === 'attended' ? 'Geldi' : 'Gelmedi'}
                  </Txt>
                ) : null}
                {g.canEditParticipants ? (
                  <IconButton icon="xmark" accessibilityLabel={`${p.displayName} dersten çıkar`} onPress={() => confirmRemove(p.userId, p.displayName)} />
                ) : null}
              </Row>
              {g.canMarkAttendance ? (
                <Row>
                  {[true, false].map((attended) => (
                    <View key={String(attended)} style={{ flex: 1 }}>
                      <Button
                        small
                        variant="secondary"
                        title={attended ? 'Geldi' : 'Gelmedi'}
                        disabled={action.isPending || p.status === (attended ? 'attended' : 'no_show')}
                        onPress={() => action.mutate({ id, action: 'attendance', studentId: p.userId, attended })}
                      />
                    </View>
                  ))}
                </Row>
              ) : null}
            </View>
          ))}
          {g.canEditParticipants ? <ClassAddMember classId={id} full={left <= 0} /> : null}
          {g.canMarkAttendance && g.status === 'scheduled' ? (
            <Txt muted size={14}>
              İşaretlemediklerin ders bitince gelmiş sayılır.
            </Txt>
          ) : null}
        </Card>
      ) : null}

      {g.canEdit ? (
        <Button
          title="Dersi düzenle"
          icon="pencil"
          variant="secondary"
          onPress={() => router.push({ pathname: '/class/edit/[id]', params: { id } })}
        />
      ) : null}
      {g.canCancel && !cancelOpen ? <Button title="Dersi iptal et" variant="danger" onPress={() => setCancelOpen(true)} /> : null}
      {g.canCancel && cancelOpen ? (
        <Card>
          <Txt bold>Dersi iptal et</Txt>
          <Txt muted size={14}>
            {g.repeats
              ? 'Bu ders her hafta tekrarlıyor. İptal edilen derslere katılanlara bildirim gider.'
              : g.enrolled > 0
                ? `Katılan ${g.enrolled} kişiye bildirim gider.`
                : 'Bu derse henüz katılan yok.'}
          </Txt>
          <Field label="Neden (isteğe bağlı, katılanlar görür)" value={reason} onChangeText={setReason} placeholder="Örn. hoca hasta" maxLength={200} />
          <Button
            variant="danger"
            title={g.repeats ? 'Yalnızca bu dersi iptal et' : 'İptal et'}
            loading={running('cancel')}
            onPress={() => cancel('one')}
          />
          {g.repeats ? (
            <Button variant="danger" title="Bu ve sonraki dersleri iptal et" disabled={action.isPending} onPress={() => cancel('following')} />
          ) : null}
          <Button variant="secondary" title="Vazgeç" onPress={() => setCancelOpen(false)} />
          <ErrorText error={action.error} />
        </Card>
      ) : null}
    </Screen>
  );
}

function Info({ icon, text }: { icon: 'calendar' | 'repeat' | 'building' | 'person' | 'users'; text: string }) {
  const c = useColors();
  return (
    <Row style={{ gap: 12 }}>
      <Icon name={icon} size={20} color={c.primary} />
      <Txt style={{ flex: 1 }}>{text}</Txt>
    </Row>
  );
}

function Status({ g }: { g: GymClass }) {
  const c = useColors();
  if (g.status === 'cancelled') {
    return <Txt color={c.danger}>{['Bu ders iptal edildi', g.cancelReason].filter(Boolean).join(' · ')}</Txt>;
  }
  if (g.myStatus === 'confirmed') return <Txt color={c.success}>Bu derse katılıyorsun</Txt>;
  if (g.myStatus === 'attended') return <Txt color={c.success}>Bu derse katıldın</Txt>;
  if (g.myStatus === 'no_show') return <Txt color={c.warning}>Bu derse gelmedin</Txt>;
  if (g.status === 'completed') return <Txt muted>Ders tamamlandı</Txt>;
  return null;
}
