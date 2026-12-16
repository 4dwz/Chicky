import React from 'react';
import { View } from 'react-native';
import { useI18n } from '../i18n';
import { Alarm, Counts } from '../data/types';
import { percentages } from '../data/rules/engine';
import { Card, Icon, IconName, ProgressBar, Row, Txt } from './components';
import { colors, space } from './theme';
import { useLabels } from './labels';
import { Catalog } from '../data/repository';
import { StringKey } from '../i18n/strings';
import { dateKey, formatDate } from '../lib/time';

export function CountsCard({ counts, title, testID }: { counts: Counts; title?: string; testID?: string }) {
  const { t } = useI18n();
  const pct = percentages(counts);
  const cell = (label: string, value: number, p: number, color: string) => (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Txt size="xl" weight="bold" color={color} align="center">
        {value}
      </Txt>
      <Txt size="xs" color={colors.muted} align="center">
        {label} · {p}%
      </Txt>
    </View>
  );
  return (
    <Card style={{ gap: space.md }} testID={testID}>
      {title ? <Txt weight="bold">{title}</Txt> : null}
      <Row>
        {cell(t('onTime'), counts.onTime, pct.onTime, colors.primary)}
        {cell(t('late'), counts.late, pct.late, counts.late ? colors.danger : colors.muted)}
        {cell(t('missed'), counts.missed, pct.missed, counts.missed ? colors.danger : colors.muted)}
      </Row>
      <ProgressBar
        parts={[
          { value: counts.onTime, color: colors.primary },
          { value: counts.late, color: '#E58A80' },
          { value: counts.missed, color: colors.danger },
        ]}
      />
    </Card>
  );
}

const ALARM_TITLE: Record<Alarm['kind'], StringKey> = {
  due: 'alarmDue',
  late: 'alarmLate',
  manager_late: 'alarmLate',
  out_of_range: 'alarmOutOfRange',
  no_one_on_shift: 'alarmNoOne',
};

export function AlarmRow({ alarm, catalog, now }: { alarm: Alarm; catalog?: Catalog | null; now: number }) {
  const { t, tl, lang } = useI18n();
  const L = useLabels(catalog);
  const red = alarm.kind !== 'due';
  const icon: IconName = alarm.kind === 'out_of_range' ? 'thermometer-alert' : alarm.kind === 'no_one_on_shift' ? 'account-off-outline' : 'alarm-light';
  const day = dateKey(alarm.createdAt) === dateKey(now) ? '' : `${formatDate(dateKey(alarm.createdAt), lang)} `;
  return (
    <Card style={{ gap: 4, borderColor: red ? colors.danger : colors.accent }} testID={`alarm-${alarm.kind}`}>
      <Row gap={space.sm}>
        <Icon name={icon} color={red ? colors.danger : colors.accent} />
        <Txt weight="bold" color={red ? colors.danger : colors.text} style={{ flex: 1 }}>
          {t(ALARM_TITLE[alarm.kind])}
        </Txt>
        <Txt size="xs" color={colors.muted}>
          {day}
          {L.clock(alarm.createdAt)}
        </Txt>
      </Row>
      <Txt weight="semibold">{tl(alarm.taskName)}</Txt>
      <Txt size="sm" color={colors.muted}>
        {L.userName(alarm.employeeId)} · {L.branchFull(L.branchById(alarm.branchId))}
      </Txt>
      <Txt size="sm" color={colors.muted}>
        {t('dueAt', { time: L.clock(alarm.dueAt) })}
        {alarm.temperature !== undefined ? ` · ${alarm.temperature} °C` : ''}
      </Txt>
    </Card>
  );
}
