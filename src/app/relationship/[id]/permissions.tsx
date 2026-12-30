import { useLocalSearchParams } from 'expo-router';
import { Switch, View } from 'react-native';

import { Alert } from '@/components/alert';
import { usePageRelationship } from '@/components/relationship-parts';
import { SetPermissionCard } from '@/components/set-permission';
import { StudentPermissions } from '@/components/student-permissions';
import { Card, Chip, Loading, Row, Screen, Txt, Wrap } from '@/components/ui';
import {
  errorMessage,
  type Relationship,
  useGyms,
  useSetCalendarSharing,
  useSetMeasurementEvaluation,
  useSetProgramSharing,
  useSetRelationshipGym,
} from '@/lib/api';

/** Hocada bu öğrenciye özel izinler, öğrencide bu hocaya verdikleri. Hocanın yeni izni buraya kart olarak eklenir. */
export default function PermissionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);

  if (!rel) return <Loading />;
  if (rel.myRole === 'student' && rel.status === 'active') return <StudentPermissions rel={rel} />;
  if (rel.myRole !== 'trainer' || rel.status !== 'active') {
    return (
      <Screen withTopInset={false}>
        <Txt muted>İzinler yalnızca çalışma sürerken değiştirilebilir.</Txt>
      </Screen>
    );
  }
  return (
    <Screen withTopInset={false}>
      <SetPermissionCard rel={rel} />
      <ProgramSharingCard rel={rel} />
      <CalendarSharingCard rel={rel} />
      <MeasurementEvaluationCard rel={rel} />
      <GymVisibilityCard rel={rel} />
    </Screen>
  );
}

function ProgramSharingCard({ rel }: { rel: Relationship }) {
  const sharing = useSetProgramSharing(rel.id);
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt>Programı öğrenci görebilsin</Txt>
          <Txt muted size={13}>
            {rel.programShared
              ? 'Öğrenci günleri, egzersizleri ve hedefleri görebilir.'
              : 'Öğrenci sadece programın ve günlerin adını görür. Derslerine eklenen antrenmanları her zaman görür.'}
          </Txt>
        </View>
        <Switch
          accessibilityLabel="Programı öğrenci görebilsin"
          value={rel.programShared}
          disabled={sharing.isPending}
          onValueChange={(v) => sharing.mutate(v, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })}
        />
      </Row>
    </Card>
  );
}

function CalendarSharingCard({ rel }: { rel: Relationship }) {
  const sharing = useSetCalendarSharing(rel.id);
  const on = rel.calendarShared === true;
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt>Dolu saatlerimi öğrenci görebilsin</Txt>
          <Txt muted size={13}>
            {on
              ? 'Öğrenci ders isterken senin dolu saatlerini görür, o saatleri seçemez. Başka öğrencilerin kim olduğu görünmez.'
              : 'Öğrenci dolu saatlerini önceden görmez; dolu bir saati seçerse gönderirken "hocanın o saatte başka dersi var" uyarısı alır.'}
          </Txt>
        </View>
        <Switch
          accessibilityLabel="Dolu saatlerimi öğrenci görebilsin"
          value={on}
          disabled={sharing.isPending}
          onValueChange={(v) => sharing.mutate(v, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })}
        />
      </Row>
    </Card>
  );
}

function MeasurementEvaluationCard({ rel }: { rel: Relationship }) {
  const sharing = useSetMeasurementEvaluation(rel.id);
  const on = rel.measurementEvalShared === true;
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt>Ölçüm değerlendirmesini öğrenci görebilsin</Txt>
          <Txt muted size={13}>
            {on
              ? 'Öğrenci BMI, bel/boy ve bel/kalça oranlarını, çevreyle yağ tahminini ve renkli aralıkları görür.'
              : 'Öğrenci kilo, yağ oranı, bel gibi kayıtlı ölçülerini ve değişimlerini görür; hesaplanan oranları ve renkli aralıkları görmez.'}
          </Txt>
        </View>
        <Switch
          accessibilityLabel="Ölçüm değerlendirmesini öğrenci görebilsin"
          value={on}
          disabled={sharing.isPending}
          onValueChange={(v) => sharing.mutate(v, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })}
        />
      </Row>
    </Card>
  );
}

/** Salona bağlı hocaya: öğrenciyle çalışması salonun yönetimine görünsün mü, birden fazla ortak şubede hangisine. */
function GymVisibilityCard({ rel }: { rel: Relationship }) {
  const setGym = useSetRelationshipGym(rel.id);
  const teaches = useGyms().data?.some((g) => g.roles.includes('trainer')) ?? false;
  const shared = rel.sharedGyms ?? [];
  const isPrivate = rel.gymPrivate === true;
  if (!teaches && !isPrivate) return null;
  const change = (body: { private: boolean; gymId?: string }) =>
    setGym.mutate(body, { onError: (e) => Alert.alert('Hata', errorMessage(e)) });
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt>Özel öğrencim</Txt>
          <Txt muted size={13}>
            {isPrivate
              ? 'Salon yönetimi bu öğrenciyi, derslerini ve paketini görmez; ders saatlerinde seni sadece dolu görür.'
              : rel.gym
                ? `${rel.gym.name} yönetimi bu öğrencinin derslerini, paketini ve ücretini görür. Ölçümler, sağlık formu ve antrenmanlar görünmez.`
                : 'Öğrenci salonuna üye olursa dersleri, paketi ve ücreti salon yönetimine görünür. Görünmesin istiyorsan aç.'}
          </Txt>
        </View>
        <Switch value={isPrivate} disabled={setGym.isPending} onValueChange={(v) => change({ private: v })} />
      </Row>
      {!isPrivate && shared.length > 1 ? (
        <>
          <Txt muted size={13}>
            Hangi şubede çalışıyorsunuz?
          </Txt>
          <Wrap>
            {shared.map((g) => (
              <Chip
                key={g.id}
                label={g.name}
                selected={g.id === rel.gym?.id}
                disabled={setGym.isPending}
                onPress={() => change({ private: false, gymId: g.id })}
              />
            ))}
          </Wrap>
        </>
      ) : null}
    </Card>
  );
}
