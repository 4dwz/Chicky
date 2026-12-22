import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useNetworkState } from 'expo-network';
import { colors, fonts, MAX_WIDTH, radius, size as fontSize, space, TAP } from './theme';
import { useI18n } from '../i18n';
import { InstanceStatus, PhotoRef } from '../data/types';
import { sampleImages } from './sampleImages';
import { useRepo } from '../data/RepoProvider';
import { formatClock } from '../lib/time';
import { useDemoPanel } from './demoContext';
import { goBack } from './useAction';
import { useMarkBusy } from './busy';
import { AccessError } from '../data/repository';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 22, color = colors.text, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} style={style} />;
}

type Weight = 'regular' | 'medium' | 'semibold' | 'bold' | 'display';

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

type ButtonVariant = 'primary' | 'accent' | 'outline' | 'ghost' | 'light' | 'danger' | 'dark';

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
    danger: { bg: colors.danger, fg: '#fff', border: colors.danger },
    dark: { bg: colors.text, fg: '#fff', border: colors.text },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
    light: { bg: colors.primarySoft, fg: colors.primaryDark, border: colors.primarySoft },
  };
  const p = palette[variant];
  const h = size === 'lg' ? 60 : size === 'md' ? 52 : TAP;
  const fs = size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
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
  const fg = solid ? (tone === 'accent' ? colors.onAccent : '#fff') : tone === 'accent' ? colors.accentText : strong;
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
      return { tone: 'danger', solid: false, icon: 'clock-alert-outline' };
    case 'missed':
      return { tone: 'danger', solid: true, icon: 'close-circle' };
    case 'due':
      return { tone: 'accent', solid: true, icon: 'bell-ring' };
    case 'open':
      return { tone: 'neutral', solid: false, icon: 'circle-outline' };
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
  testPrefix = 'tab',
  indexTest,
}: {
  options: { value: T; label: string; badge?: number }[];
  value: T;
  onChange: (v: T) => void;
  testPrefix?: string;
  /** Number the test ids, for options whose value changes from day to day. */
  indexTest?: boolean;
}) {
  const { dir } = useI18n();
  return (
    <View style={[styles.segment, dir.row]}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={`${testPrefix}-${indexTest ? i : o.value}`}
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
      <Txt size="xl" weight="display" style={{ flex: 1 }}>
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
    <View style={[dir.row, { height, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.neutralSoft }]}>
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
  label = '',
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (v: number) => string;
  testID?: string;
  /** What is being changed, for screen readers. */
  label?: string;
}) {
  const round = (v: number) => Math.round(v * 100) / 100;
  const { width } = useWindowDimensions();
  return (
    <Row gap={width < 360 ? 2 : space.sm}>
      <Pressable testID={testID ? `${testID}-minus` : undefined} accessibilityRole="button" accessibilityLabel={`${label} -`} style={styles.stepBtn} onPress={() => onChange(Math.max(min, round(value - step)))}>
        <Icon name="minus" size={26} color={colors.primary} />
      </Pressable>
      <View style={{ minWidth: 88, alignItems: 'center' }}>
        <Txt size="lg" weight="bold" align="center" testID={testID ? `${testID}-value` : undefined}>
          {format ? format(value) : String(value)}
        </Txt>
      </View>
      <Pressable testID={testID ? `${testID}-plus` : undefined} accessibilityRole="button" accessibilityLabel={`${label} +`} style={styles.stepBtn} onPress={() => onChange(Math.min(max, round(value + step)))}>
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
      <Icon name={icon} size={40} color={colors.faint} />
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
    <Pressable testID="demo-badge" accessibilityRole="button" accessibilityLabel={t('demo')} onLongPress={demo.open} delayLongPress={600} hitSlop={8} style={styles.demoBadge}>
      <Txt size="xs" weight="semibold" color={colors.onPrimary} align="center" style={{ lineHeight: 18 }}>
        {t('demo')}
      </Txt>
      <Txt size="xs" weight="semibold" color={colors.onPrimaryMuted} align="center" style={{ lineHeight: 18 }}>
        {formatClock(now, lang)}
      </Txt>
    </Pressable>
  );
}

const TILE = 7;
/** Checkered strip, like the paper in a chicken basket. The one decoration in the app. */
export const Checker = React.memo(function Checker({ color = colors.primary }: { color?: string }) {
  const { width } = useWindowDimensions();
  const n = Math.ceil(Math.min(width, MAX_WIDTH) / TILE);
  return (
    <View style={{ height: TILE * 2, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {[0, 1].map((row) => (
        <View key={row} style={{ flexDirection: 'row' }}>
          {Array.from({ length: n }, (_, i) => (
            <View key={i} style={{ width: TILE, height: TILE, backgroundColor: (i + row) % 2 === 0 ? color : 'transparent' }} />
          ))}
        </View>
      ))}
    </View>
  );
});

/** Torn bottom edge of a kitchen ticket. */
export const TornEdge = React.memo(function TornEdge({ color }: { color: string }) {
  const { width } = useWindowDimensions();
  const tooth = 12;
  const n = Math.ceil(Math.min(width, MAX_WIDTH) / tooth);
  return (
    <View style={{ height: 7, overflow: 'hidden', flexDirection: 'row' }} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ width: tooth, height: tooth, marginTop: -7, backgroundColor: color, transform: [{ rotate: '45deg' }, { scale: 0.75 }] }} />
      ))}
    </View>
  );
});

export function Header({
  title,
  subtitle,
  back,
  onBack = goBack,
  account,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  /** Replaces plain "back", for screens that must ask before losing work. */
  onBack?: () => void;
  /** Shows the sign-out button (home screens). */
  account?: boolean;
}) {
  const { t, toggle, dir } = useI18n();
  const { repo } = useRepo();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [leaving, setLeaving] = useState(false);
  const small = width < 360 || title.length > 22;
  return (
    <View>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Row gap={space.sm}>
          {back ? (
            <Pressable testID="back" accessibilityRole="button" accessibilityLabel={t('back')} hitSlop={8} onPress={onBack} style={styles.iconBtn}>
              <Icon name={dir.backIcon} size={28} color={colors.onPrimary} />
            </Pressable>
          ) : null}
          <Txt size={width < 360 ? 'md' : small ? 'lg' : 'xl'} weight="display" color={colors.onPrimary} numberOfLines={2} testID="header-title" style={{ flex: 1, minWidth: 0, lineHeight: small ? 28 : 34 }}>
            {title}
          </Txt>
          <DemoBadge />
          <Pressable testID="lang-toggle" accessibilityRole="button" accessibilityLabel={t('langToggle')} onPress={toggle} style={[styles.iconBtn, styles.headerBtn]}>
            <Txt weight="bold" color={colors.onPrimary} align="center">
              {t('langToggle')}
            </Txt>
          </Pressable>
          {account ? (
            <Pressable testID="switch-user" accessibilityRole="button" accessibilityLabel={t('switchUser')} onPress={() => setLeaving(true)} style={[styles.iconBtn, styles.headerBtn]}>
              <Icon name="account-switch" size={24} color={colors.onPrimary} />
            </Pressable>
          ) : null}
        </Row>
        {subtitle ? (
          <Txt size="sm" color={colors.onPrimaryMuted} numberOfLines={2}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      <Checker />
      <ConfirmSheet
        visible={leaving}
        title={t('signOutTitle')}
        yes={t('switchUser')}
        no={t('cancel')}
        onNo={() => setLeaving(false)}
        onYes={async () => {
          setLeaving(false);
          await repo.logout();
          router.replace('/login');
        }}
      />
    </View>
  );
}

/** Things that affect the whole app: no internet, or work that could not be saved. */
function Notices() {
  const { t } = useI18n();
  const { saveFailed } = useRepo();
  const offline = useNetworkState().isConnected === false;
  if (!offline && !saveFailed) return null;
  return (
    <View>
      {saveFailed ? <NoticeLine testID="save-failed" icon="content-save-alert-outline" text={t('storageFull')} strong /> : null}
      {offline ? <NoticeLine testID="offline" icon="wifi-off" text={t('offline')} /> : null}
    </View>
  );
}

function NoticeLine({ icon, text, strong, testID }: { icon: IconName; text: string; strong?: boolean; testID: string }) {
  return (
    <View testID={testID} accessibilityRole="alert" style={{ backgroundColor: strong ? colors.accent : colors.accentSoft, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
      <Row gap={space.sm}>
        <Icon name={icon} size={22} color={colors.text} />
        <Txt size="sm" weight="semibold" style={{ flex: 1 }}>
          {text}
        </Txt>
      </Row>
    </View>
  );
}

export interface TabItem<T extends string> {
  value: T;
  label: string;
  icon: IconName;
  badge?: number;
}

/** Main navigation of a screen, at the bottom where the thumb is. */
export function BottomTabs<T extends string>({ items, value, onChange }: { items: TabItem<T>[]; value: T; onChange: (v: T) => void }) {
  const { dir } = useI18n();
  return (
    <View style={[dir.row, styles.tabs]} accessibilityRole="tablist">
      {items.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={`tab-${o.value}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[styles.tab, active && { backgroundColor: colors.primarySoft, borderTopColor: colors.primary }]}
          >
            <View>
              <Icon name={o.icon} size={26} color={active ? colors.primary : colors.muted} />
              {o.badge ? (
                <View style={styles.tabBadge}>
                  <Txt size="xs" weight="bold" align="center" color="#fff" style={{ lineHeight: 18, fontSize: 13 }}>
                    {o.badge}
                  </Txt>
                </View>
              ) : null}
            </View>
            <Txt size="xs" weight={active ? 'bold' : 'medium'} align="center" color={active ? colors.primary : colors.muted} numberOfLines={1} style={{ lineHeight: 19 }}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Screen({
  header,
  children,
  footer,
  tabs,
  testID,
}: {
  header?: React.ReactNode;
  children: React.ReactNode;
  /** Main action, always in reach at the bottom. */
  footer?: React.ReactNode;
  tabs?: React.ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: header ? 0 : insets.top }} testID={testID}>
      {header}
      <Notices />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: space.md + (tabs ? 0 : insets.bottom) }]}>{footer}</View> : null}
      {tabs ? <View style={{ backgroundColor: colors.surface, paddingBottom: insets.bottom }}>{tabs}</View> : null}
    </View>
  );
}

/** All pop-up windows go through here, so an alarm never lands on top of one. */
export function AppModal({ visible, ...props }: React.ComponentProps<typeof Modal>) {
  useMarkBusy(!!visible);
  return <Modal visible={visible} {...props} />;
}

/** Question before something that is easy to tap by accident. The safe answer is the big one. */
export function ConfirmSheet({
  visible,
  title,
  body,
  yes,
  no,
  onYes,
  onNo,
  busy,
}: {
  visible: boolean;
  title: string;
  body?: string;
  yes: string;
  no: string;
  onYes: () => void;
  onNo: () => void;
  busy?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <AppModal visible={visible} transparent animationType="fade" onRequestClose={onNo}>
      <Pressable style={styles.backdrop} onPress={onNo} accessible={false}>
        <Pressable testID="confirm-sheet" accessible={false} onPress={() => {}} style={[styles.sheet, { padding: space.lg, gap: space.md, paddingBottom: space.lg + insets.bottom }]}>
          <Txt size="xl" weight="display">
            {title}
          </Txt>
          {body ? <Txt>{body}</Txt> : null}
          <Button testID="confirm-yes" variant="outline" label={yes} onPress={onYes} loading={busy} />
          <Button testID="confirm-no" label={no} onPress={onNo} />
        </Pressable>
      </Pressable>
    </AppModal>
  );
}

/** A choice you tap: section, item, reason, branch. */
export function Chip({
  label,
  active,
  onPress,
  icon,
  sub,
  style,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: IconName;
  sub?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { dir } = useI18n();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.chip,
        dir.row,
        { borderColor: active ? colors.primary : colors.borderStrong, backgroundColor: active ? colors.primary : colors.surface },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={22} color={active ? '#fff' : colors.primary} /> : null}
      <View style={{ flexShrink: 1 }}>
        <Txt size="sm" weight="semibold" color={active ? '#fff' : colors.text}>
          {label}
        </Txt>
        {sub ? (
          <Txt size="xs" color={active ? colors.onPrimaryMuted : colors.muted}>
            {sub}
          </Txt>
        ) : null}
      </View>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <Row wrap gap={space.sm} align="stretch">
      {children}
    </Row>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  const { dir } = useI18n();
  return (
    <View style={{ gap: space.xs }}>
      {label ? (
        <Txt size="sm" weight="semibold">
          {label}
        </Txt>
      ) : null}
      <TextInput accessibilityLabel={label ?? props.placeholder} placeholderTextColor={colors.faint} {...props} style={[dir.textStart, styles.input, props.multiline && { minHeight: 124, textAlignVertical: 'top' }, style]} />
    </View>
  );
}

/** Shown instead of a screen that failed to load, with a way out. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  const denied = error instanceof AccessError;
  return (
    <View testID={denied ? 'not-allowed' : 'load-error'} style={{ paddingTop: space.xl * 2, gap: space.md, alignItems: 'stretch' }}>
      <Icon name={denied ? 'lock-outline' : 'alert-circle-outline'} size={44} color={colors.muted} style={{ alignSelf: 'center' }} />
      <Txt size="xl" weight="display" align="center">
        {t(denied ? 'notAllowed' : 'errLoad')}
      </Txt>
      {onRetry && !denied ? <Button label={t('retry')} onPress={onRetry} /> : null}
      <Button testID="go-home" variant={denied ? 'primary' : 'outline'} label={t('goHome')} onPress={() => router.replace('/')} />
    </View>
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
    <View testID="toast" accessibilityRole="alert" style={[styles.toast, dir.row, { backgroundColor: bg }]}>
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
    padding: space.md + 2,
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
    minHeight: TAP - 6,
    paddingVertical: 6,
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
    paddingBottom: space.sm,
    backgroundColor: colors.primary,
  },
  iconBtn: {
    width: TAP,
    height: TAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
  },
  headerBtn: {
    borderWidth: 1.5,
    borderColor: '#4F8D84',
  },
  demoBadge: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    minHeight: TAP - 4,
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabs: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tab: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderTopWidth: 3,
    borderTopColor: 'transparent',
  },
  tabBadge: {
    position: 'absolute',
    top: -6,
    left: 16,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    maxHeight: '92%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius * 2,
    borderTopRightRadius: radius * 2,
  },
  chip: {
    minHeight: TAP,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius,
    borderWidth: 1.5,
  },
  input: {
    minHeight: 54,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
    fontFamily: fonts.regular,
    fontSize: fontSize.md,
    color: colors.text,
  },
  toast: {
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius,
  },
});
