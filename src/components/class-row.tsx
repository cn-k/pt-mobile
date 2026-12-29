import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { errorMessage, type GymClass, useClassAction } from '@/lib/api';
import { formatTime } from '@/lib/dates';

import { Alert } from './alert';
import { Icon } from './icon';
import { RoleDot } from './role-dot';
import { Button, Row, Txt, useColors } from './ui';

/** Takvimde bir grup dersi satırı: saat, ders adı, hoca, doluluk; üye buradan tek dokunuşla katılabilir. */
export function ClassRow({
  gymClass: g,
  first = true,
  showSelf,
  hideGym,
  showRole,
}: {
  gymClass: GymClass;
  first?: boolean;
  /** Bütün hocaların dersleri arasında kendi verdiğim derste hoca adı yerine "Sen" yazar. */
  showSelf?: boolean;
  /** Listenin hepsi aynı şubedense şube adı yazılmaz. */
  hideGym?: boolean;
  /** Hoca adının yanında renkli nokta (salon takvimi). */
  showRole?: boolean;
}) {
  const c = useColors();
  const action = useClassAction();
  const cancelled = g.status === 'cancelled';
  const full = g.enrolled >= g.capacity;
  const state = cancelled ? 'İptal' : g.myStatus === 'no_show' ? 'Gelmedin' : g.myStatus ? 'Katılıyorsun' : full ? 'Kontenjan dolu' : null;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/class/[id]', params: { id: g.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: c.border,
        opacity: pressed ? 0.6 : cancelled ? 0.5 : 1,
      })}>
      <View style={{ width: 50 }}>
        <Txt bold>{formatTime(g.startsAt)}</Txt>
        <Txt muted size={12}>
          {formatTime(g.endsAt)}
        </Txt>
      </View>
      <View style={{ width: 36, alignItems: 'center' }}>
        <Icon name="users" size={22} color={c.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold numberOfLines={1} style={cancelled ? { textDecorationLine: 'line-through' } : undefined}>
          {g.title}
        </Txt>
        <Row style={{ gap: 6 }}>
          {showRole ? <RoleDot role="trainer" /> : null}
          <Txt muted size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
            {[g.isTrainer ? (showSelf ? 'Sen' : null) : g.trainer.displayName, hideGym ? null : g.gym.name].filter(Boolean).join(' · ')}
          </Txt>
        </Row>
        <Txt size={14} color={g.myStatus && g.myStatus !== 'no_show' && !cancelled ? c.success : c.muted}>
          {[`${g.enrolled}/${g.capacity} kişi`, state].filter(Boolean).join(' · ')}
        </Txt>
      </View>
      {g.canJoin ? (
        <Button
          small
          variant="secondary"
          title="Katıl"
          loading={action.isPending}
          onPress={() => action.mutate({ id: g.id, action: 'join' }, { onError: (e) => Alert.alert('Katılamadın', errorMessage(e)) })}
        />
      ) : null}
    </Pressable>
  );
}
