import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { TaskTemplate, TaskView } from '../data/types';
import { useI18n } from '../i18n';
import { Icon, IconName, Pill, Row, StatusPill, TornEdge, Txt } from './components';
import { colors, radius, space, TAP } from './theme';
import { useLabels } from './labels';
import { Catalog } from '../data/repository';
import { MIN } from '../lib/time';

const codeOf = (templateId: string) => templateId.split('_').slice(1).join('_');
const openTask = (key: string) => router.push({ pathname: '/task/[key]', params: { key } });

function requirements(template: TaskTemplate): { icon: IconName; key: 'reqQr' | 'reqPhoto' | 'reqTemp' }[] {
  const out: { icon: IconName; key: 'reqQr' | 'reqPhoto' | 'reqTemp' }[] = [];
  if (template.qrCode) out.push({ icon: 'qrcode-scan', key: 'reqQr' });
  if (template.requirePhoto) out.push({ icon: 'camera-outline', key: 'reqPhoto' });
  if (template.deviceId) out.push({ icon: 'thermometer', key: 'reqTemp' });
  return out;
}

export function RequirementIcons({ template, size = 20 }: { template: TaskTemplate; size?: number }) {
  const list = requirements(template);
  if (list.length === 0) return null;
  return (
    <Row gap={6}>
      {list.map((i) => (
        <Icon key={i.key} name={i.icon} size={size} color={colors.muted} />
      ))}
    </Row>
  );
}

/**
 * A task that is due now, as a kitchen ticket: yellow when due, red when late.
 * Meant to be read from arm's length, and the whole ticket is the button.
 */
export function TaskTicket({ view, catalog, now }: { view: TaskView; catalog?: Catalog | null; now: number }) {
  const { t, dir, duration } = useI18n();
  const L = useLabels(catalog);
  const late = view.status === 'overdue';
  const bg = late ? colors.danger : colors.accent;
  const fg = late ? '#fff' : colors.onAccent;
  const lateMin = Math.floor((now - view.dueAt) / MIN);
  return (
    <Pressable
      testID={`task-${codeOf(view.templateId)}`}
      accessibilityRole="button"
      onPress={() => openTask(view.key)}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <View style={{ backgroundColor: bg, borderTopLeftRadius: radius, borderTopRightRadius: radius, padding: space.lg, gap: space.sm }}>
        <Row justify="space-between">
          <Row gap={space.sm}>
            <Icon name={late ? 'clock-alert-outline' : 'bell-ring'} size={24} color={fg} />
            <Txt weight="bold" color={fg}>
              {late ? t('minutesLate', { n: duration(lateMin) }) : t('st_due')}
            </Txt>
          </Row>
          <Txt weight="semibold" color={fg}>
            {L.clock(view.dueAt)}
          </Txt>
        </Row>
        <Txt size="xxl" weight="display" color={fg} style={{ lineHeight: 44 }}>
          {L.taskName(view.template)}
        </Txt>
        <Row gap={space.lg} wrap>
          {view.isRecheck ? <Need icon="refresh" label={t('recheck')} color={fg} /> : null}
          {requirements(view.template).map((r) => (
            <Need key={r.key} icon={r.icon} label={t(r.key)} color={fg} />
          ))}
        </Row>
        <View style={[dir.row, { marginTop: space.xs, minHeight: 56, borderRadius: radius, backgroundColor: late ? '#fff' : colors.text, alignItems: 'center', justifyContent: 'center', gap: space.sm }]}>
          <Txt size="lg" weight="bold" align="center" color={late ? colors.danger : '#fff'}>
            {t('startTask')}
          </Txt>
          <Icon name={dir.forwardIcon} size={26} color={late ? colors.danger : '#fff'} />
        </View>
      </View>
      <TornEdge color={bg} />
    </Pressable>
  );
}

function Need({ icon, label, color }: { icon: IconName; label: string; color: string }) {
  return (
    <Row gap={6}>
      <Icon name={icon} size={22} color={color} />
      <Txt weight="semibold" color={color}>
        {label}
      </Txt>
    </Row>
  );
}

/** One line in a checklist. Opens the task. */
export function TaskLine({ view, catalog, last, testPrefix = 'line' }: { view: TaskView; catalog?: Catalog | null; last?: boolean; testPrefix?: 'line' | 'task' }) {
  const { t } = useI18n();
  const L = useLabels(catalog);
  const time = view.completion ? t('doneAtTime', { time: L.clock(view.completion.doneAt) }) : t('dueAt', { time: L.clock(view.dueAt) });
  return (
    <Pressable
      testID={`${testPrefix}-${codeOf(view.templateId)}`}
      accessibilityRole="button"
      onPress={() => openTask(view.key)}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, minHeight: TAP + 8, justifyContent: 'center', borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, paddingVertical: space.sm })}
    >
      <Row gap={space.sm}>
        <View style={{ flex: 1 }}>
          <Txt size="sm" weight="semibold" numberOfLines={2}>
            {L.taskName(view.template)}
          </Txt>
          <Txt size="xs" color={colors.muted}>
            {time}
          </Txt>
        </View>
        {view.isRecheck ? <Pill tone="danger" label={t('recheck')} /> : null}
        <StatusPill status={view.status} />
      </Row>
    </Pressable>
  );
}
