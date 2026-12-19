import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { TaskTemplate, TaskView } from '../data/types';
import { useI18n } from '../i18n';
import { Card, Icon, IconName, Pill, Row, StatusPill, Txt } from './components';
import { colors, space } from './theme';
import { useLabels } from './labels';
import { Catalog } from '../data/repository';

export function RequirementIcons({ template, size = 18 }: { template: TaskTemplate; size?: number }) {
  const icons: IconName[] = [];
  if (template.qrCode) icons.push('qrcode-scan');
  if (template.requirePhoto) icons.push('camera-outline');
  if (template.deviceId) icons.push('thermometer');
  if (icons.length === 0) return null;
  return (
    <Row gap={6}>
      {icons.map((i) => (
        <Icon key={i} name={i} size={size} color={colors.muted} />
      ))}
    </Row>
  );
}

/** One task occurrence. Big touch target. */
export function TaskCard({ view, catalog, showEmployee }: { view: TaskView; catalog?: Catalog | null; showEmployee?: boolean }) {
  const { t } = useI18n();
  const L = useLabels(catalog);
  const highlight = view.status === 'due' ? colors.accent : view.status === 'overdue' ? colors.danger : colors.border;
  const timeText = view.completion
    ? t('doneAtTime', { time: L.clock(view.completion.doneAt) })
    : view.status === 'upcoming'
      ? t('opensAt', { time: L.clock(view.availableAt) })
      : t('dueAt', { time: L.clock(view.dueAt) });
  return (
    <Card
      testID={`task-${view.templateId.split('_').slice(1).join('_')}`}
      onPress={() => router.push({ pathname: '/task/[key]', params: { key: view.key } })}
      style={{ borderColor: highlight, borderWidth: view.status === 'due' || view.status === 'overdue' ? 2 : 1, gap: space.xs }}
    >
      <Row justify="space-between" align="flex-start">
        <Txt weight="semibold" style={{ flex: 1 }}>
          {L.taskName(view.template)}
        </Txt>
        <RequirementIcons template={view.template} />
      </Row>
      <Row gap={space.sm} wrap>
        <StatusPill status={view.status} />
        {view.isRecheck ? <Pill tone="danger" label={t('recheck')} icon="refresh" /> : null}
        <Txt size="sm" color={colors.muted}>
          {timeText}
        </Txt>
      </Row>
      {showEmployee && view.employeeId ? (
        <Txt size="sm" color={colors.muted}>
          {L.userName(view.employeeId)} · {L.sectionName(view.sectionId)}
        </Txt>
      ) : null}
    </Card>
  );
}

/** Compact row for checklists (opening / closing). Opens the task. */
export function TaskLine({ view, catalog }: { view: TaskView; catalog?: Catalog | null }) {
  const { t } = useI18n();
  const L = useLabels(catalog);
  return (
    <Pressable
      testID={`line-${view.templateId.split('_').slice(1).join('_')}`}
      onPress={() => router.push({ pathname: '/task/[key]', params: { key: view.key } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Row gap={space.sm} style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View style={{ flex: 1 }}>
          <Txt size="sm" weight="medium" numberOfLines={2}>
            {L.taskName(view.template)}
          </Txt>
          <Txt size="xs" color={colors.muted}>
            {view.completion ? t('doneAtTime', { time: L.clock(view.completion.doneAt) }) : t('dueAt', { time: L.clock(view.dueAt) })}
          </Txt>
        </View>
        <StatusPill status={view.status} />
      </Row>
    </Pressable>
  );
}
