import { useLocalSearchParams } from 'expo-router';
import { Alert, Switch, View } from 'react-native';

import { usePageRelationship } from '@/components/relationship-parts';
import { SetPermissionCard } from '@/components/set-permission';
import { Card, Loading, Row, Screen, Txt } from '@/components/ui';
import {
  errorMessage,
  type Relationship,
  useSetAutoWorkout,
  useSetCalendarSharing,
  useSetMeasurementEvaluation,
  useSetProgramSharing,
} from '@/lib/api';

/** Hocanın bu öğrenciye özel izinleri. Yeni bir izin buraya kart olarak eklenir. */
export default function PermissionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);

  if (!rel) return <Loading />;
  if (rel.myRole !== 'trainer' || rel.status !== 'active') {
    return (
      <Screen withTopInset={false}>
        <Txt muted>İzinleri yalnızca aktif öğrencin için değiştirebilirsin.</Txt>
      </Screen>
    );
  }
  return (
    <Screen withTopInset={false}>
      <SetPermissionCard rel={rel} />
      <AutoWorkoutCard rel={rel} />
      <ProgramSharingCard rel={rel} />
      <CalendarSharingCard rel={rel} />
      <MeasurementEvaluationCard rel={rel} />
    </Screen>
  );
}

function AutoWorkoutCard({ rel }: { rel: Relationship }) {
  const auto = useSetAutoWorkout(rel.id);
  const on = rel.autoWorkout === true;
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt>Sıradaki antrenmanı otomatik ekle</Txt>
          <Txt muted size={13}>
            {on
              ? 'Dersten yaklaşık 24 saat önce, atanmış programın sıradaki günü derse eklenir. Ders yapılmazsa sıra ilerlemez; istediğin zaman değiştirebilir ya da kaldırabilirsin.'
              : 'Antrenmanı derse kendin eklersin. Açarsan program atanmış öğrencinin derslerine sıradaki gün dersten bir gün önce kendiliğinden eklenir.'}
          </Txt>
        </View>
        <Switch
          value={on}
          disabled={auto.isPending}
          onValueChange={(v) => auto.mutate(v, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })}
        />
      </Row>
    </Card>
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
          value={on}
          disabled={sharing.isPending}
          onValueChange={(v) => sharing.mutate(v, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })}
        />
      </Row>
    </Card>
  );
}
