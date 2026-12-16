import { router, Stack } from 'expo-router';

import { Card, IconButton, Screen, Txt, useColors } from '@/components/ui';
import { PRIVACY_DRAFT_NOTE, PRIVACY_SECTIONS, PRIVACY_VERSION } from '@/lib/privacy';

/** Gizlilik politikası ve KVKK aydınlatma metni; oturum açık olmasa da okunabilir. */
export default function PrivacyScreen() {
  const c = useColors();
  return (
    <Screen withTopInset={false}>
      {/* Geri gidilecek ekran yoksa (ör. doğrudan açıldıysa) başlığa kapatma düğmesi koy. */}
      {!router.canGoBack() ? (
        <Stack.Screen
          options={{ headerLeft: () => <IconButton icon="xmark" accessibilityLabel="Kapat" onPress={() => router.replace('/')} /> }}
        />
      ) : null}
      <Txt size={13} color={c.warning}>
        {PRIVACY_DRAFT_NOTE}
      </Txt>
      {PRIVACY_SECTIONS.map((s) => (
        <Card key={s.title}>
          <Txt bold>{s.title}</Txt>
          <Txt size={14}>{s.body}</Txt>
        </Card>
      ))}
      <Txt muted size={12} style={{ textAlign: 'center' }}>
        Metin sürümü: {PRIVACY_VERSION}
      </Txt>
    </Screen>
  );
}
