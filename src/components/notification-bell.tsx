import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { useUnreadNotifications } from '@/lib/api';
import { useProfileMode } from '@/lib/profile-mode';

import { IconButton, useColors } from './ui';

/** Takvim başlığındaki zil; okunmamış bildirim sayısını gösterir, dokununca liste açılır. */
export function NotificationBell() {
  const c = useColors();
  const { mode } = useProfileMode();
  const count = useUnreadNotifications(mode).data?.count ?? 0;
  return (
    <View>
      <IconButton
        icon="bell"
        accessibilityLabel={count > 0 ? `Bildirimler, ${count} okunmamış` : 'Bildirimler'}
        onPress={() => router.push('/notifications')}
      />
      {count > 0 ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -4,
            right: -4,
            minWidth: 18,
            height: 18,
            paddingHorizontal: 4,
            borderRadius: 9,
            backgroundColor: c.danger,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text allowFontScaling={false} style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
            {count > 9 ? '9+' : count}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
