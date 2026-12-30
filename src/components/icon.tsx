import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Text } from 'react-native';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/** Uygulamada kullanılan simgeler: iOS'ta SF Symbols, Android'de Material Symbols. */
const ICONS = {
  calendarAdd: { ios: 'calendar.badge.plus', android: 'calendar_add_on' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  clock: { ios: 'clock', android: 'schedule' },
  ruler: { ios: 'ruler', android: 'straighten' },
  scale: { ios: 'scalemass', android: 'monitor_weight' },
  phone: { ios: 'phone.fill', android: 'call' },
  mail: { ios: 'envelope.fill', android: 'mail' },
  paperplane: { ios: 'paperplane.fill', android: 'send' },
  shield: { ios: 'hand.raised.fill', android: 'privacy_tip' },
  chat: { ios: 'bubble.left.fill', android: 'chat_bubble' },
  heart: { ios: 'heart.text.square.fill', android: 'health_and_safety' },
  chart: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  dumbbell: { ios: 'dumbbell.fill', android: 'fitness_center' },
  ticket: { ios: 'ticket.fill', android: 'confirmation_number' },
  package: { ios: 'shippingbox.fill', android: 'inventory_2' },
  checklist: { ios: 'checklist', android: 'checklist' },
  list: { ios: 'list.bullet.rectangle', android: 'list_alt' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  chevronDown: { ios: 'chevron.down', android: 'keyboard_arrow_down' },
  chevronUp: { ios: 'chevron.up', android: 'keyboard_arrow_up' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  check: { ios: 'checkmark', android: 'check' },
  xmark: { ios: 'xmark', android: 'close' },
  person: { ios: 'person.fill', android: 'person' },
  personAdd: { ios: 'person.badge.plus', android: 'person_add' },
  bell: { ios: 'bell.fill', android: 'notifications' },
  rules: { ios: 'clock.arrow.circlepath', android: 'history' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on' },
  repeat: { ios: 'repeat', android: 'repeat' },
  money: { ios: 'turkishlirasign.circle.fill', android: 'payments' },
  personOff: { ios: 'person.slash.fill', android: 'person_off' },
  sliders: { ios: 'slider.horizontal.3', android: 'tune' },
  users: { ios: 'person.2.fill', android: 'group' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  arrowUp: { ios: 'arrow.up', android: 'arrow_upward' },
  arrowDown: { ios: 'arrow.down', android: 'arrow_downward' },
  trash: { ios: 'trash', android: 'delete' },
  pencil: { ios: 'pencil', android: 'edit' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  key: { ios: 'key.fill', android: 'key' },
  building: { ios: 'building.2.fill', android: 'apartment' },
  plus: { ios: 'plus', android: 'add' },
  food: { ios: 'fork.knife', android: 'restaurant' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18, color }: { name: IconName; size?: number; color: string }) {
  return (
    <SymbolView
      name={ICONS[name] as SymbolName}
      size={size}
      tintColor={color}
      resizeMode="scaleAspectFit"
      style={{ width: size, height: size }}
      fallback={<Text style={{ color, fontSize: size * 0.8 }}>•</Text>}
    />
  );
}
