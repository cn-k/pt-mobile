import { Switch, View } from 'react-native';

import type { Nutrition } from '@/lib/api';

import { Chip, Row, Txt, Wrap } from './ui';

/** Beslenmeyi hangi hoca takip edecek ve günlük kayıtları görebilecek mi. Hocası olmayanda çizilmez. */
export function ShareLog({
  trainers,
  relationshipId,
  shareLog,
  onTrainer,
  onShare,
  disabled,
}: {
  trainers: Nutrition['trainers'];
  relationshipId: string | null;
  shareLog: boolean;
  onTrainer: (relationshipId: string) => void;
  onShare: (share: boolean) => void;
  disabled?: boolean;
}) {
  if (trainers.length === 0) return null;
  const chosen = trainers.find((t) => t.relationshipId === relationshipId);
  return (
    <View style={{ gap: 10 }}>
      {trainers.length > 1 || !chosen ? (
        <>
          <Txt bold>Beslenmeni hangi hocan takip etsin?</Txt>
          <Wrap>
            {trainers.map((t) => (
              <Chip
                key={t.relationshipId}
                label={t.name}
                selected={t.relationshipId === relationshipId}
                disabled={disabled}
                onPress={() => onTrainer(t.relationshipId)}
              />
            ))}
          </Wrap>
        </>
      ) : null}
      <Row>
        <View style={{ flex: 1 }}>
          <Txt bold>Günlük kayıtlarını hocan görsün</Txt>
          <Txt muted size={13}>
            {chosen ? `${chosen.name} hedefini her zaman görür. ` : 'Hocan hedefini her zaman görür. '}
            Yediklerini ancak bunu açarsan görür.
          </Txt>
        </View>
        <Switch
          value={shareLog}
          onValueChange={onShare}
          disabled={disabled || !chosen}
          accessibilityLabel="Günlük kayıtlarını hocan görsün"
        />
      </Row>
    </View>
  );
}
