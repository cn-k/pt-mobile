import { router, Stack } from 'expo-router';
import { Platform, View } from 'react-native';

import { Card, IconButton, Screen, Txt } from '@/components/ui';
import { PRIVACY_SECTIONS, PRIVACY_VERSION } from '@/lib/privacy';

/** Gizlilik politikası ve KVKK aydınlatma metni; oturum açık olmasa da okunabilir. */
export default function PrivacyScreen() {
  return (
    <Screen withTopInset={false}>
      {/* Geri gidilecek ekran yoksa (ör. doğrudan açıldıysa) başlığa kapatma düğmesi koy. */}
      {!router.canGoBack() ? (
        <Stack.Screen
          options={{
            headerLeft: () => (
              // Android'de başlık düğmeye yapışmasın; iOS boşluğu kendisi bırakır.
              <View style={{ marginRight: Platform.OS === 'android' ? 16 : 0 }}>
                <IconButton icon="xmark" accessibilityLabel="Kapat" onPress={() => router.replace('/')} />
              </View>
            ),
          }}
        />
      ) : null}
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
