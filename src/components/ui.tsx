import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextStyle,
  useColorScheme,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Session } from '@/lib/api';

const light = {
  bg: '#F5F6F8',
  card: '#FFFFFF',
  text: '#11181C',
  muted: '#687076',
  border: '#E3E5E8',
  primary: '#208AEF',
  onPrimary: '#FFFFFF',
  danger: '#D93F3F',
  success: '#2E9E5B',
  warning: '#B7791F',
  chip: '#ECEEF1',
};

const dark: typeof light = {
  bg: '#0B0D0F',
  card: '#1A1D21',
  text: '#ECEDEE',
  muted: '#9BA1A6',
  border: '#2A2E33',
  primary: '#3B9CF5',
  onPrimary: '#FFFFFF',
  danger: '#F06262',
  success: '#45C27A',
  warning: '#E0A43A',
  chip: '#262A2F',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export function Screen({
  title,
  children,
  right,
  refreshing,
  onRefresh,
  withTopInset = true,
}: {
  title?: string;
  children: ReactNode;
  right?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Sekme ekranlarında başlık çubuğu olmadığı için üst boşluk eklenir; yığın ekranlarında gerekmez. */
  withTopInset?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        paddingTop: (withTopInset ? insets.top : 0) + 16,
        paddingBottom: insets.bottom + 100,
        paddingHorizontal: 16,
        gap: 12,
      }}
      keyboardShouldPersistTaps="handled"
      // Yığın ekranlarında iOS başlık çubuğu yarı saydamdır; içeriğin başlık altında kalmaması için
      // sistem, başlık yüksekliği kadar boşluğu kendisi ekler. Sekme ekranlarında boşluğu biz veriyoruz.
      contentInsetAdjustmentBehavior={withTopInset ? 'never' : 'automatic'}
      automaticallyAdjustKeyboardInsets={!withTopInset}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}>
      {title ? (
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: c.text }]}>{title}</Text>
          {right}
        </View>
      ) : null}
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
}

export function Txt({
  children,
  muted,
  bold,
  size = 15,
  color,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  muted?: boolean;
  bold?: boolean;
  size?: number;
  color?: string;
  style?: TextStyle;
  numberOfLines?: number;
}) {
  const c = useColors();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[{ color: color ?? (muted ? c.muted : c.text), fontSize: size, fontWeight: bold ? '600' : '400' }, style]}>
      {children}
    </Text>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Txt bold size={13} muted style={{ marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {children}
    </Txt>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  small,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
}) {
  const c = useColors();
  const bg = variant === 'primary' ? c.primary : variant === 'danger' ? c.danger : c.chip;
  const fg = variant === 'secondary' ? c.text : c.onPrimary;
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: bg, opacity: inactive ? 0.5 : pressed ? 0.8 : 1 },
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '600', fontSize: small ? 14 : 16 }}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.chip,
        { backgroundColor: selected ? c.primary : c.chip, opacity: disabled ? 0.35 : 1 },
      ]}>
      <Text style={{ color: selected ? c.onPrimary : c.text, fontWeight: selected ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Txt muted size={13}>{label}</Txt> : null}
      <TextInput
        placeholderTextColor={c.muted}
        {...props}
        style={[styles.input, { color: c.text, backgroundColor: c.card, borderColor: c.border }, props.style]}
      />
    </View>
  );
}

export function ErrorText({ error }: { error: unknown }) {
  const c = useColors();
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  return <Txt color={c.danger}>{message}</Txt>;
}

export function Loading() {
  return (
    <View style={{ padding: 24 }}>
      <ActivityIndicator />
    </View>
  );
}

const STATUS_LABELS: Record<Session['status'], string> = {
  requested: 'Onay bekliyor',
  scheduled: 'Planlandı',
  completed: 'Tamamlandı',
  cancelled: 'İptal',
  rejected: 'Reddedildi',
  no_show: 'Gelmedi',
};

/** For a pending request, `requestedByMe` tells an outgoing request (nothing to do) from an incoming one (needs my answer). */
export function StatusBadge({
  status,
  requestedByMe,
}: {
  status: Session['status'];
  requestedByMe?: boolean;
}) {
  const c = useColors();
  const outgoing = status === 'requested' && requestedByMe === true;
  const incoming = status === 'requested' && requestedByMe === false;
  const color = outgoing
    ? c.muted
    : status === 'scheduled'
      ? c.success
      : status === 'requested'
        ? c.warning
        : status === 'completed'
          ? c.primary
          : c.muted;
  const label = outgoing
    ? 'Karşı tarafın onayı bekleniyor'
    : incoming
      ? 'Yanıtın bekleniyor'
      : STATUS_LABELS[status];
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={{ color, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

export function Wrap({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 28, fontWeight: '700' },
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10 },
  button: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  buttonSmall: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  chip: { borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
});
