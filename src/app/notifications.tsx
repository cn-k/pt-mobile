import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Card, ErrorText, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { type AppNotification, useMarkNotificationsRead, useNotifications } from '@/lib/api';
import { formatDayLong, formatTime, isSameDay } from '@/lib/dates';
import { openNotification } from '@/lib/push';
import { useProfileMode } from '@/lib/profile-mode';

/**
 * Son 30 günün bildirimleri. Ekran açılınca hepsi okunmuş sayılır; yeni olanlar bu açılışta belirgin kalır.
 * Yönetici hesabında yalnızca seçili profilin bildirimleri görünür.
 */
export default function NotificationsScreen() {
  const { mode } = useProfileMode();
  const query = useNotifications(mode);
  const { mutate: markRead } = useMarkNotificationsRead();
  const list = query.data ?? [];
  const newestUnread = list.find((n) => !n.read)?.createdAt;

  useEffect(() => {
    if (newestUnread) markRead({ until: newestUnread, profile: mode });
  }, [newestUnread, mode, markRead]);

  return (
    <Screen withTopInset={false} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      {query.isLoading ? <Loading /> : null}
      <ErrorText error={query.error} />
      {query.data && list.length === 0 ? (
        <Txt muted style={{ textAlign: 'center', paddingVertical: 24 }}>
          Son 30 günde bildirim yok.
        </Txt>
      ) : null}
      {list.length > 0 ? (
        <Card style={{ paddingVertical: 4 }}>
          <View>
            {list.map((n, i) => (
              <NotificationRow key={n.id} item={n} first={i === 0} />
            ))}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

function NotificationRow({ item, first }: { item: AppNotification; first: boolean }) {
  const c = useColors();
  const opens = !!(item.sessionId || item.classId || item.parqRelationshipId || item.nutritionRelationshipId);
  const time = isSameDay(new Date(item.createdAt), new Date()) ? 'Bugün' : formatDayLong(item.createdAt);
  return (
    <Pressable
      disabled={!opens}
      accessibilityRole={opens ? 'button' : undefined}
      onPress={() => openNotification(item)}
      style={({ pressed }) => ({
        paddingVertical: 12,
        opacity: pressed ? 0.6 : 1,
        borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: c.border,
      })}>
      <Row style={{ gap: 10 }}>
        <View
          accessibilityLabel={item.read ? undefined : 'Yeni'}
          style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.read ? 'transparent' : c.primary }}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold={!item.read}>{item.title}</Txt>
          <Txt muted size={14}>
            {item.body}
          </Txt>
          <Txt muted size={12}>
            {time}, {formatTime(item.createdAt)}
          </Txt>
        </View>
        {opens ? <Icon name="chevron" size={14} color={c.muted} /> : null}
      </Row>
    </Pressable>
  );
}
