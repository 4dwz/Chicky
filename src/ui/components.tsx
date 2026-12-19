import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, fonts, radius, size as fontSize, space } from './theme';
import { useI18n } from '../i18n';
import { InstanceStatus, PhotoRef } from '../data/types';
import { sampleImages } from './sampleImages';
import { useRepo } from '../data/RepoProvider';
import { formatClock } from '../lib/time';
import { useDemoPanel } from './demoContext';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 22, color = colors.text, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} style={style} />;
}

type Weight = 'regular' | 'medium' | 'semibold' | 'bold';

export function Txt({
  children,
  size = 'md',
  weight = 'regular',
  color = colors.text,
  align = 'start',
  style,
  numberOfLines,
  testID,
}: {
  children: React.ReactNode;
  size?: keyof typeof fontSize;
  weight?: Weight;
  color?: string;
  align?: 'start' | 'center' | 'end';
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
}) {
  const { dir } = useI18n();
  const alignStyle = align === 'center' ? { textAlign: 'center' as const } : align === 'end' ? dir.textEnd : dir.textStart;
  return (
    <Text
      testID={testID}
      numberOfLines={numberOfLines}
      style={[
        { fontFamily: fonts[weight], fontSize: fontSize[size], color, lineHeight: Math.round(fontSize[size] * 1.45) },
        alignStyle,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Row({
  children,
  gap = space.sm,
  style,
  align = 'center',
  justify,
  wrap,
}: {
  children: React.ReactNode;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  wrap?: boolean;
}) {
  const { dir } = useI18n();
  return (
    <View style={[dir.row, { gap, alignItems: align, justifyContent: justify, flexWrap: wrap ? 'wrap' : undefined }, style]}>
      {children}
    </View>
  );
}

export function Card({ children, style, onPress, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string }) {
  if (!onPress) {
    return (
      <View testID={testID} style={[styles.card, style]}>
        {children}
      </View>
    );
  }
  // The pressable is the card itself, so layout styles such as flex apply to it.
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.card, style, { opacity: pressed ? 0.75 : 1 }]}>
      {children}
    </Pressable>
  );
}

type ButtonVariant = 'primary' | 'accent' | 'outline' | 'ghost' | 'light';

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  disabled,
  loading,
  style,
  testID,
  onLongPress,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  onLongPress?: () => void;
}) {
  const { dir } = useI18n();
  const palette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    outline: { bg: colors.surface, fg: colors.primary, border: colors.primary },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
    light: { bg: colors.primarySoft, fg: colors.primaryDark, border: colors.primarySoft },
  };
  const p = palette[variant];
  const h = size === 'lg' ? 58 : size === 'md' ? 48 : 38;
  const fs = size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.button,
        dir.row,
        { minHeight: h, backgroundColor: p.bg, borderColor: p.border, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={p.fg} size={size === 'sm' ? 18 : 24} /> : null}
          <Txt size={fs} weight="semibold" color={p.fg} align="center" style={{ flexShrink: 1 }}>
            {label}
          </Txt>
        </>
      )}
    </Pressable>
  );
}

export type Tone = 'primary' | 'accent' | 'danger' | 'neutral';

export function Pill({ label, tone = 'neutral', solid, icon, testID }: { label: string; tone?: Tone; solid?: boolean; icon?: IconName; testID?: string }) {
  const { dir } = useI18n();
  const map = {
    primary: [colors.primary, colors.primarySoft],
    accent: [colors.accent, colors.accentSoft],
    danger: [colors.danger, colors.dangerSoft],
    neutral: [colors.muted, colors.neutralSoft],
  } as const;
  const [strong, soft] = map[tone];
  const fg = solid ? (tone === 'accent' ? colors.onAccent : '#fff') : tone === 'accent' ? '#7A5208' : strong;
  return (
    <View testID={testID} style={[styles.pill, dir.row, { backgroundColor: solid ? strong : soft }]}>
      {icon ? <Icon name={icon} size={15} color={fg} /> : null}
      <Txt size="xs" weight="semibold" color={fg}>
        {label}
      </Txt>
    </View>
  );
}

export function statusTone(status: InstanceStatus): { tone: Tone; solid: boolean; icon: IconName } {
  switch (status) {
    case 'on_time':
      return { tone: 'primary', solid: false, icon: 'check-circle' };
    case 'late':
      return { tone: 'danger', solid: false, icon: 'clock-alert-outline' };
    case 'overdue':
      return { tone: 'danger', solid: true, icon: 'clock-alert-outline' };
    case 'missed':
      return { tone: 'danger', solid: true, icon: 'close-circle' };
    case 'due':
      return { tone: 'accent', solid: true, icon: 'bell-ring' };
    case 'open':
      return { tone: 'accent', solid: false, icon: 'circle-outline' };
    default:
      return { tone: 'neutral', solid: false, icon: 'timer-sand' };
  }
}

export function StatusPill({ status }: { status: InstanceStatus }) {
  const { t } = useI18n();
  const s = statusTone(status);
  return <Pill label={t(`st_${status}`)} tone={s.tone} solid={s.solid} icon={s.icon} testID={`status-${status}`} />;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; badge?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { dir } = useI18n();
  return (
    <View style={[styles.segment, dir.row]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={`tab-${o.value}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, active && { backgroundColor: colors.primary }]}
          >
            <Txt size="sm" weight="semibold" align="center" color={active ? '#fff' : colors.text} numberOfLines={2}>
              {o.label}
            </Txt>
            {o.badge ? (
              <Txt size="xs" weight="bold" align="center" color={active ? '#fff' : colors.muted}>
                {o.badge}
              </Txt>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <Row justify="space-between" style={{ marginTop: space.lg, marginBottom: space.sm }}>
      <Txt size="lg" weight="bold" style={{ flex: 1 }}>
        {title}
      </Txt>
      {right}
    </Row>
  );
}

export function ProgressBar({ parts, height = 10 }: { parts: { value: number; color: string }[]; height?: number }) {
  const { dir } = useI18n();
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <View style={[dir.row, { height, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.neutralSoft }]}>
      {parts.map((p, i) => (p.value > 0 ? <View key={i} style={{ flex: p.value / total, backgroundColor: p.color }} /> : null))}
      {parts.reduce((a, p) => a + p.value, 0) === 0 ? <View style={{ flex: 1 }} /> : null}
    </View>
  );
}

export function Stepper({
  value,
  onChange,
  step = 1,
  min = -Infinity,
  max = Infinity,
  format,
  testID,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (v: number) => string;
  testID?: string;
}) {
  const round = (v: number) => Math.round(v * 100) / 100;
  return (
    <Row gap={space.sm}>
      <Pressable testID={testID ? `${testID}-minus` : undefined} accessibilityLabel="-" style={styles.stepBtn} onPress={() => onChange(Math.max(min, round(value - step)))}>
        <Icon name="minus" size={26} color={colors.primary} />
      </Pressable>
      <View style={{ minWidth: 76, alignItems: 'center' }}>
        <Txt size="lg" weight="bold" align="center" testID={testID ? `${testID}-value` : undefined}>
          {format ? format(value) : String(value)}
        </Txt>
      </View>
      <Pressable testID={testID ? `${testID}-plus` : undefined} accessibilityLabel="+" style={styles.stepBtn} onPress={() => onChange(Math.min(max, round(value + step)))}>
        <Icon name="plus" size={26} color={colors.primary} />
      </Pressable>
    </Row>
  );
}

export function Skeleton({ height = 18, width = '100%', style }: { height?: number; width?: ViewStyle['width']; style?: StyleProp<ViewStyle> }) {
  const [opacity] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[{ height, width, borderRadius: radius, backgroundColor: colors.neutralSoft, opacity }, style]} />;
}

/** Placeholder shown while a screen loads, so it is never blank. */
export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <View testID="skeleton" style={{ gap: space.md, paddingTop: space.md }}>
      <Skeleton height={90} />
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[styles.card, { gap: space.sm }]}>
          <Skeleton height={18} width="70%" />
          <Skeleton height={14} width="40%" />
        </View>
      ))}
    </View>
  );
}

export function EmptyState({ text, icon = 'check-circle-outline' }: { text: string; icon?: IconName }) {
  return (
    <View style={{ alignItems: 'center', padding: space.xl, gap: space.sm }}>
      <Icon name={icon} size={36} color={colors.faint} />
      <Txt color={colors.muted} align="center">
        {text}
      </Txt>
    </View>
  );
}

export function PhotoView({ photo, style, testID }: { photo?: PhotoRef; style?: StyleProp<ViewStyle>; testID?: string }) {
  const [loaded, setLoaded] = useState(false);
  const source = !photo ? undefined : photo.kind === 'sample' ? sampleImages[photo.key] ?? sampleImages.clean : { uri: photo.uri };
  return (
    <View testID={testID} style={[{ backgroundColor: colors.neutralSoft, borderRadius: radius, overflow: 'hidden' }, style]}>
      {source ? (
        // Bundled images carry their own pixel size; width/height 100% makes them fill the box instead.
        <Image source={source} onLoad={() => setLoaded(true)} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" />
      ) : null}
      {!loaded ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Icon name={source ? 'image-outline' : 'image-off-outline'} size={26} color={colors.faint} />
        </View>
      ) : null}
    </View>
  );
}

/** The single small "Demo" mark. Press and hold it to open the hidden demo controls. */
export function DemoBadge() {
  const { t, lang } = useI18n();
  const { now } = useRepo();
  const demo = useDemoPanel();
  return (
    <Pressable
      testID="demo-badge"
      accessibilityLabel={t('demo')}
      onLongPress={demo.open}
      delayLongPress={600}
      hitSlop={8}
      style={styles.demoBadge}
    >
      <Txt size="xs" weight="semibold" color={colors.muted}>
        {t('demo')} · {formatClock(now, lang)}
      </Txt>
    </Pressable>
  );
}

export function Header({
  title,
  subtitle,
  back,
  right,
  onSwitchUser,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  onSwitchUser?: () => void;
}) {
  const { t, toggle, dir } = useI18n();
  return (
    <View style={styles.header}>
      <Row gap={space.sm} align="center">
        {back ? (
          <Pressable
            testID="back"
            accessibilityLabel={t('back')}
            hitSlop={10}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            style={styles.iconBtn}
          >
            <Icon name={dir.backIcon} size={26} />
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          <Txt size="lg" weight="bold" numberOfLines={1} testID="header-title">
            {title}
          </Txt>
          {subtitle ? (
            <Txt size="sm" color={colors.muted} numberOfLines={2}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
        {right}
        <Pressable testID="lang-toggle" accessibilityLabel="language" onPress={toggle} hitSlop={6} style={[styles.iconBtn, styles.langBtn]}>
          <Txt size="sm" weight="bold" color={colors.primary} align="center">
            {t('langToggle')}
          </Txt>
        </Pressable>
        {onSwitchUser ? (
          <Pressable testID="switch-user" accessibilityLabel={t('switchUser')} onPress={onSwitchUser} hitSlop={6} style={styles.iconBtn}>
            <Icon name="account-switch" size={24} color={colors.primary} />
          </Pressable>
        ) : null}
      </Row>
      <Row justify="space-between" style={{ marginTop: 2 }}>
        <View />
        <DemoBadge />
      </Row>
    </View>
  );
}

export function Screen({
  header,
  children,
  scroll = true,
  footer,
  testID,
}: {
  header?: React.ReactNode;
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode;
  testID?: string;
}) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']} testID={testID}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, padding: space.lg }}>{children}</View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.sm }} />;
}

/** tone: primary = success, accent = warning (wrong input), danger = late / missed / out of range only. */
export function Toast({ text, tone = 'primary' }: { text: string; tone?: 'primary' | 'accent' | 'danger' }) {
  const { dir } = useI18n();
  const bg = tone === 'danger' ? colors.danger : tone === 'accent' ? colors.accent : colors.primaryDark;
  const fg = tone === 'accent' ? colors.onAccent : '#fff';
  return (
    <View testID="toast" style={[styles.toast, dir.row, { backgroundColor: bg }]}>
      <Icon name={tone === 'primary' ? 'check-circle' : 'alert-circle'} color={fg} />
      <Txt color={fg} weight="medium" style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  button: {
    borderRadius: radius,
    borderWidth: 1.5,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  pill: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  segment: {
    backgroundColor: colors.surface,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
    gap: 3,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: radius - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtn: {
    width: 52,
    height: 52,
    borderRadius: radius,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  header: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xs,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
  },
  langBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  demoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  footer: {
    padding: space.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  toast: {
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius,
  },
});
