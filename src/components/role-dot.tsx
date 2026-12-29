import { View } from 'react-native';

import { Row, Txt, useColors } from './ui';

/** Salon takviminde adın kime ait olduğu: öğrenci mavi, hoca turuncu. Anlamı listenin üstündeki `RoleLegend` yazar. */
export function RoleDot({ role }: { role: 'student' | 'trainer' }) {
  const c = useColors();
  return (
    <View
      accessible
      accessibilityLabel={role === 'student' ? 'Öğrenci' : 'Hoca'}
      style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: role === 'student' ? c.accent.blue : c.accent.orange }}
    />
  );
}

export function RoleLegend() {
  return (
    <Row style={{ gap: 14 }}>
      <Row style={{ gap: 6 }}>
        <RoleDot role="student" />
        <Txt muted size={13}>
          Öğrenci
        </Txt>
      </Row>
      <Row style={{ gap: 6 }}>
        <RoleDot role="trainer" />
        <Txt muted size={13}>
          Hoca
        </Txt>
      </Row>
    </Row>
  );
}
