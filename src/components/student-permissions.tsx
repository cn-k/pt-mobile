import { router } from 'expo-router';
import { Switch, View } from 'react-native';

import { errorMessage, type Relationship, useNutrition, useNutritionSharing, useSetPersonalSharing } from '@/lib/api';

import { Alert } from './alert';
import { Button, Card, Row, Screen, Txt } from './ui';

const onError = (e: unknown) => Alert.alert('Hata', errorMessage(e));

/** Öğrencinin bu hocaya verdiği izinler. Öğrencinin yeni bir izni buraya kart olarak eklenir. */
export function StudentPermissions({ rel }: { rel: Relationship }) {
  const personal = useSetPersonalSharing(rel.id);
  return (
    <Screen withTopInset={false}>
      <Txt muted size={13}>
        {rel.trainer.displayName} neleri görebilsin?
      </Txt>
      {rel.personalShared !== undefined ? (
        <PermissionCard
          title="Kendi antrenmanlarımı hocam görsün"
          note={
            rel.personalShared
              ? 'Hocan, takvimine kendin eklediğin antrenmanları ve girdiğin setleri görür; değiştiremez.'
              : 'Takvimine kendin eklediğin antrenmanları yalnızca sen görürsün.'
          }
          value={rel.personalShared}
          disabled={personal.isPending}
          onChange={(v) => personal.mutate(v, { onError })}
        />
      ) : null}
      <NutritionPermission rel={rel} />
    </Screen>
  );
}

/** Beslenme ayarlarındaki anahtarın aynısı; beslenmeyi tek hoca takip eder, hoca seçimi orada yapılır. */
function NutritionPermission({ rel }: { rel: Relationship }) {
  const n = useNutrition().data;
  const sharing = useNutritionSharing();
  if (!n?.active) return null;
  if (n.relationshipId !== rel.id) {
    const follower = n.trainers.find((t) => t.relationshipId === n.relationshipId);
    return (
      <Card>
        <Txt>Beslenme kayıtların</Txt>
        <Txt muted size={13}>
          {follower ? `Beslenmeni ${follower.name} takip ediyor, bu hocan görmez.` : 'Beslenmeni takip eden bir hocan yok.'}
        </Txt>
        <Button small variant="secondary" title="Takip eden hocayı seç" onPress={() => router.push('/nutrition/settings')} />
      </Card>
    );
  }
  return (
    <PermissionCard
      title="Günlük beslenme kayıtlarımı hocam görsün"
      note={n.shareLog ? 'Hocan hedefini ve yediklerini görür.' : 'Hocan yalnızca hedefini görür, yediklerini görmez.'}
      value={n.shareLog}
      disabled={sharing.isPending}
      onChange={(shareLog) => sharing.mutate({ shareLog }, { onError })}
    />
  );
}

function PermissionCard({
  title,
  note,
  value,
  disabled,
  onChange,
}: {
  title: string;
  note: string;
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt>{title}</Txt>
          <Txt muted size={13}>
            {note}
          </Txt>
        </View>
        <Switch accessibilityLabel={title} value={value} disabled={disabled} onValueChange={onChange} />
      </Row>
    </Card>
  );
}
