import { type ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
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

import { Icon, type IconName } from '@/components/icon';

import type { Session } from '@/lib/api';

const light = {
  bg: '#F2F3F7',
  card: '#FFFFFF',
  text: '#11181C',
  muted: '#6B7280',
  border: '#E5E7EB',
  primary: '#0E7C86',
  // Dolu düğme zemini; koyu temada geniş alanda göz almasın diye ana renkten kısıktır.
  primaryFill: '#0E7C86',
  primaryTint: 'rgba(14, 124, 134, 0.11)',
  onPrimary: '#FFFFFF',
  danger: '#D93F3F',
  success: '#2E9E5B',
  warning: '#B7791F',
  chip: '#E9EBEF',
  segment: '#FFFFFF',
  // Konu simgeleri (`TOPIC_ACCENT`), grafik serileri ve özel etiketler.
  accent: { blue: '#2F7FE6', green: '#2E9E5B', orange: '#E8833A', purple: '#8A5CF6', pink: '#E0497A', teal: '#1C9AA8' },
};

const dark: typeof light = {
  bg: '#0B0D0F',
  card: '#1A1D21',
  text: '#ECEDEE',
  muted: '#9BA1A6',
  border: '#2A2E33',
  primary: '#2EC4D6',
  primaryFill: '#1FA3B3',
  onPrimary: '#06282C',
  danger: '#F06262',
  success: '#45C27A',
  warning: '#E0A43A',
  chip: '#262A2F',
  segment: '#434A52',
  primaryTint: 'rgba(46, 196, 214, 0.18)',
  accent: { blue: '#3B9CF5', green: '#45C27A', orange: '#F09A55', purple: '#A07CF8', pink: '#F06C98', teal: '#3BB7C4' },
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
  const topInset = withTopInset ? insets.top : 0;
  // Android'de durum çubuğu boşluğu kaydırılan içeriğin dışında kalmalı, yoksa içerik saat ve pilin altından geçer.
  // iOS'ta boşluk içerikte durur ve ScrollView sarmalanmaz.
  const fixedTop = Platform.OS === 'android' && withTopInset;
  const scroll = (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        paddingTop: (fixedTop ? 0 : topInset) + 16,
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
  return fixedTop ? <View style={{ flex: 1, paddingTop: topInset, backgroundColor: c.bg }}>{scroll}</View> : scroll;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = useColors();
  const dark = useColorScheme() === 'dark';
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border, borderWidth: dark ? StyleSheet.hairlineWidth : 0 }, !dark && styles.shadow, style]}>
      {children}
    </View>
  );
}

/**
 * Yazı ölçeği: 12 not, 14 ikincil metin, 16 gövde, 18 kart başlığı, 22 büyük değer ve ad, 28 ekran başlığı.
 * 10 yalnızca dar grafik ve gün şeridi etiketleri, 34 davet kodu, 40 kalan hak sayısı için.
 */
export type TextSize = 10 | 12 | 14 | 16 | 18 | 22 | 28 | 34 | 40;

export function Txt({
  children,
  muted,
  bold,
  size = 16,
  color,
  style,
  numberOfLines,
  onPress,
}: {
  children: ReactNode;
  muted?: boolean;
  bold?: boolean;
  size?: TextSize;
  color?: string;
  style?: TextStyle;
  numberOfLines?: number;
  /** Metni bağlantı gibi dokunulabilir yapar. */
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <Text
      onPress={onPress}
      accessibilityRole={onPress ? 'link' : undefined}
      numberOfLines={numberOfLines}
      style={[{ color: color ?? (muted ? c.muted : c.text), fontSize: size, fontWeight: bold ? '600' : '400' }, style]}>
      {children}
    </Text>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Txt bold size={14} muted style={{ marginTop: 8, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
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
  icon,
}: {
  title: string;
  onPress: () => void;
  /**
   * primary: dolu ana renk, ekranın asıl eylemi. secondary: açık tonlu zemin. success: açık yeşil zemin (kabul et).
   * danger: açık kırmızı zemin. dangerText: zeminsiz kırmızı yazı (yan yana duran kaldırma eylemleri).
   */
  variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'dangerText';
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  icon?: IconName;
}) {
  const c = useColors();
  const { bg, fg } = {
    primary: { bg: c.primaryFill, fg: c.onPrimary },
    secondary: { bg: c.primaryTint, fg: c.primary },
    success: { bg: c.success + '24', fg: c.success },
    danger: { bg: c.danger + '1F', fg: c.danger },
    dangerText: { bg: 'transparent', fg: c.danger },
  }[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: bg, opacity: disabled && !loading ? 0.45 : loading ? 0.8 : pressed ? 0.7 : 1 },
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {icon ? <Icon name={icon} size={small ? 15 : 17} color={fg} /> : null}
          {title ? <Text style={{ color: fg, fontWeight: '600', fontSize: small ? 14 : 16 }}>{title}</Text> : null}
        </View>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  disabled,
  locked,
  custom,
  onLongPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** Dokunulamaz ama soluk görünmez (değiştirilemeyen seçim). */
  locked?: boolean;
  /** Hocanın kendi eklediği: mor yazı. */
  custom?: boolean;
  onLongPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || locked}
      style={[
        styles.chip,
        { backgroundColor: selected ? c.primaryTint : c.chip, borderWidth: 1.5, borderColor: selected ? c.primary : 'transparent', opacity: disabled ? 0.35 : 1 },
      ]}>
      <Text style={{ color: custom ? c.accent.purple : selected ? c.primary : c.text, fontWeight: selected ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
}

/** Metin alanı. `error` verilirse kenar kırmızı olur ve altında hata yazar. */
export function Field({ label, error, ...props }: TextInputProps & { label?: string; error?: string | null }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Txt muted size={14}>{label}</Txt> : null}
      <TextInput
        placeholderTextColor={c.muted}
        {...props}
        style={[styles.input, { color: c.text, backgroundColor: c.card, borderColor: error ? c.danger : c.border }, props.style]}
      />
      {error ? (
        <Txt size={14} color={c.danger}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

/** Onay kutusu ve yanındaki metin; metnin içinde bağlantı olabilir. */
export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-start', gap: 10, opacity: pressed ? 0.7 : 1 })}>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          marginTop: 1,
          borderWidth: 1.5,
          borderColor: checked ? c.primary : c.muted,
          backgroundColor: checked ? c.primaryTint : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {checked ? <Icon name="check" size={14} color={c.primary} /> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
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

/** Liste yüklenirken gösterilen taslak: simge ve iki satırlık gri kutular, hafifçe yanıp söner. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  const c = useColors();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Yükleniyor">
      <Card>
        <Animated.View style={{ opacity, gap: 18, paddingVertical: 4 }}>
          {Array.from({ length: rows }, (_, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.chip }} />
              <View style={{ flex: 1, gap: 8 }}>
                <View style={{ width: '55%', height: 14, borderRadius: 7, backgroundColor: c.chip }} />
                <View style={{ width: '35%', height: 12, borderRadius: 6, backgroundColor: c.chip }} />
              </View>
            </View>
          ))}
        </Animated.View>
      </Card>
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
  endsAt,
  leftBy,
}: {
  status: Session['status'];
  requestedByMe?: boolean;
  endsAt?: string;
  leftBy?: 'trainer' | 'self' | null;
}) {
  const c = useColors();
  // Yanıtlanmadan biten istek artık yanıtlanamaz.
  const expired = status === 'requested' && !!endsAt && new Date(endsAt) <= new Date();
  const outgoing = !expired && status === 'requested' && requestedByMe === true;
  const incoming = !expired && status === 'requested' && requestedByMe === false;
  const color = outgoing || expired
    ? c.muted
    : status === 'scheduled'
      ? c.success
      : status === 'requested'
        ? c.warning
        : status === 'completed'
          ? c.primary
          : c.muted;
  const label = leftBy
    ? leftBy === 'trainer'
      ? 'Hocan seni dersten çıkardı'
      : 'Bu derse katılmıyorsun'
    : expired
    ? 'Süresi doldu'
    : outgoing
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

/** iOS tarzı bölümlü seçici: aynı ekrandaki içeriği süzen birkaç seçenek. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.chip, borderRadius: 10, padding: 2 }}>
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[
              { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8 },
              selected && { backgroundColor: c.segment },
              selected && styles.shadow,
            ]}>
            <Text numberOfLines={1} style={{ color: c.text, fontSize: 14, fontWeight: selected ? '600' : '400' }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Yuvarlak simge düğmesi (hafta okları, kapatma gibi). `label` verilirse simge ve yazılı bir hap olur;
 * ekranın başlığındaki ana eylem (Ders iste, Davet et) böyle gösterilir ki gözden kaçmasın.
 */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  filled,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  filled?: boolean;
  label?: string;
}) {
  const c = useColors();
  const fg = filled ? c.onPrimary : c.primary;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => ({
        height: label ? 38 : 36,
        minWidth: 36,
        paddingHorizontal: label ? 14 : 0,
        borderRadius: 19,
        flexDirection: 'row',
        gap: 6,
        backgroundColor: filled ? c.primaryFill : c.primaryTint,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}>
      <Icon name={icon} size={label ? 15 : 16} color={fg} />
      {label ? <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{label}</Text> : null}
    </Pressable>
  );
}

/** Baş harflerden oluşan yuvarlak profil simgesi. */
export function Avatar({ name, size = 56 }: { name: string; size?: number }) {
  const c = useColors();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toLocaleUpperCase('tr-TR') ?? '')
    .join('');
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.primary, fontSize: size * 0.38, fontWeight: '700' }}>{initials || '?'}</Text>
    </View>
  );
}

/** Kişi kartındaki yuvarlak eylem düğmesi: simge ve altında kısa etiket (iOS Kişiler gibi). */
export function ActionButton({
  icon,
  label,
  onPress,
  disabled,
  tone = 'primary',
  selected,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'primary' | 'success' | 'danger';
  /** Seçili durumda daire dolu çizilir (ör. "Geldi" işaretliyken). */
  selected?: boolean;
}) {
  const c = useColors();
  const color = tone === 'success' ? c.success : tone === 'danger' ? c.danger : c.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, opacity: disabled && !selected ? 0.35 : pressed ? 0.6 : 1 })}>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: selected ? color : tone === 'primary' ? c.primaryTint : `${color}22`,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name={icon} size={21} color={selected ? c.onPrimary : color} />
      </View>
      <Text style={{ color, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Her konunun sabit rengi: aynı simge her ekranda aynı renktedir ki satır okunmadan bulunabilsin.
 * Listede olmayan simgeler (program, antrenman, kişi) ana rengi kullanır.
 */
const TOPIC_ACCENT: Partial<Record<IconName, keyof Colors['accent']>> = {
  // Dersler ve takvim
  checklist: 'green',
  calendar: 'green',
  clock: 'green',
  // Paketler ve haklar
  package: 'orange',
  ticket: 'orange',
  rules: 'orange',
  personOff: 'orange',
  // Ölçümler
  ruler: 'purple',
  scale: 'purple',
  // Sağlık
  heart: 'pink',
  // Gelişim, tutar, iletişim, izinler ve gizlilik
  chart: 'blue',
  money: 'blue',
  chat: 'blue',
  mail: 'blue',
  key: 'blue',
  sliders: 'blue',
  shield: 'blue',
};

function topicColor(c: Colors, icon: IconName): string {
  const accent = TOPIC_ACCENT[icon];
  return accent ? c.accent[accent] : c.primary;
}

/** Açık tonlu kare içinde, konusunun renginde simge. `tone="warning"` durum uyarısıdır. */
export function IconTile({ icon, size = 32, tone = 'primary' }: { icon: IconName; size?: number; tone?: 'primary' | 'warning' }) {
  const c = useColors();
  const color = tone === 'warning' ? c.warning : topicColor(c, icon);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 4,
        backgroundColor: color + '2B',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon name={icon} size={Math.round(size * 0.53)} color={color} />
    </View>
  );
}

/** Özet kutusu: simge, büyük değer, kısa etiket. */
export function StatTile({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  const c = useColors();
  return (
    <Card style={{ flex: 1, gap: 6, padding: 12 }}>
      <Icon name={icon} size={18} color={topicColor(c, icon)} />
      {/* Üç kutu yan yana gelince uzun değerler (ör. "104,5 kg") kesilmesin diye küçülür. */}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: c.text, fontSize: 22, fontWeight: '600' }}>
        {value}
      </Text>
      <Txt muted size={12} numberOfLines={1}>
        {label}
      </Txt>
    </Card>
  );
}

/** Ayarlar ekranındaki gibi gruplu liste; içine `ListRow` konur. */
export function ListGroup({ children }: { children: ReactNode }) {
  return <Card style={{ paddingVertical: 0, paddingHorizontal: 0, gap: 0, overflow: 'hidden' }}>{children}</Card>;
}

/** Kare simge, başlık, isteğe bağlı alt satır ve ok. */
export function ListRow({
  icon,
  tone,
  title,
  subtitle,
  onPress,
  first,
  right,
  subtitleLines = 1,
}: {
  icon: IconName;
  tone?: 'primary' | 'warning';
  title: string;
  subtitle?: ReactNode;
  onPress?: () => void;
  first?: boolean;
  /** Sağdaki öğe, ör. bir anahtar (Switch). Verilirse ok gösterilmez. */
  right?: ReactNode;
  subtitleLines?: number;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, backgroundColor: pressed ? c.chip : undefined })}>
      <IconTile icon={icon} tone={tone} />
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: 12,
          paddingRight: 12,
          gap: 8,
          borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
          borderTopColor: c.border,
        }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold>{title}</Txt>
          {subtitle ? (
            <Txt muted size={14} numberOfLines={subtitleLines}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
        {right ?? (onPress ? <Icon name="chevron" size={14} color={c.muted} /> : null)}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 28, fontWeight: '700' },
  card: { borderRadius: 16, padding: 14, gap: 10 },
  shadow: { shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  button: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  buttonSmall: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  chip: { borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
});
