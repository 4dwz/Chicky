import React from 'react';
import { View } from 'react-native';
import { ltr, temp, useI18n } from '../i18n';
import { Alarm, Counts } from '../data/types';
import { percentages } from '../data/rules/engine';
import { Card, Icon, IconName, Pill, ProgressBar, Row, Txt } from './components';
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
      <Txt size="xxl" weight="display" color={color} align="center" style={{ lineHeight: 44 }}>
        {value}
      </Txt>
      <Txt size="xs" color={colors.muted} align="center">
        {label} · {ltr(`${p}%`)}
      </Txt>
    </View>
  );
  return (
    <Card style={{ gap: space.md }} testID={testID}>
      {title ? (
        <Txt size="xl" weight="display">
          {title}
        </Txt>
      ) : null}
      <Row>
        {cell(t('onTime'), counts.onTime, pct.onTime, colors.primary)}
        {cell(t('late'), counts.late, pct.late, counts.late ? colors.danger : colors.muted)}
        {cell(t('missed'), counts.missed, pct.missed, counts.missed ? colors.danger : colors.muted)}
      </Row>
      <ProgressBar
        parts={[
          { value: counts.onTime, color: colors.primary },
          { value: counts.late, color: colors.late },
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
  const isHere = catalog?.branches.length === 1;
  const icon: IconName = alarm.kind === 'out_of_range' ? 'thermometer-alert' : alarm.kind === 'no_one_on_shift' ? 'account-off-outline' : 'alarm-light';
  const day = dateKey(alarm.createdAt) === dateKey(now) ? '' : `${formatDate(dateKey(alarm.createdAt), lang)} `;
  return (
    <Card style={{ gap: 4, borderColor: colors.border }} testID={`alarm-${alarm.kind}`}>
      <Row gap={space.sm}>
        <Icon name={icon} color={red ? colors.danger : colors.accentText} />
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
        {L.userName(alarm.employeeId)}
        {isHere ? '' : ' · '}
        {isHere ? '' : L.branchShort(L.branchById(alarm.branchId))}
      </Txt>
      <Txt size="sm" color={colors.muted}>
        {t('dueAt', { time: L.clock(alarm.dueAt) })}
        {alarm.temperature !== undefined ? ` · ${temp(alarm.temperature)}` : ''}
      </Txt>
    </Card>
  );
}

/** One full-width entry in a menu. */
export function MenuRow({ icon, label, hint, onPress, testID }: { icon: IconName; label: string; hint?: string; onPress: () => void; testID?: string }) {
  const { dir } = useI18n();
  return (
    <Card testID={testID} onPress={onPress} style={{ minHeight: 68, justifyContent: 'center' }}>
      <Row gap={space.md}>
        <Icon name={icon} size={28} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Txt weight="bold">{label}</Txt>
          {hint ? (
            <Txt size="sm" color={colors.muted}>
              {hint}
            </Txt>
          ) : null}
        </View>
        <Icon name={dir.forwardIcon} color={colors.muted} />
      </Row>
    </Card>
  );
}

/** One section of a branch: who is on shift and how the day is going. */
export function SectionCard({ icon, title, staff, counts, openNow, onPress, testID }: { icon: IconName; title: string; staff: string; counts: Counts; openNow: number; onPress?: () => void; testID?: string }) {
  const { t } = useI18n();
  const bad = counts.missed + counts.late > 0;
  return (
    <Card testID={testID} onPress={onPress} style={{ gap: 2 }}>
      <Row gap={space.sm}>
        <Icon name={icon} color={colors.primary} />
        <Txt size="lg" weight="bold" style={{ flex: 1 }}>
          {title}
        </Txt>
        {openNow > 0 ? <Pill tone="accent" solid label={`${t('st_due')}: ${openNow}`} /> : null}
      </Row>
      <Txt size="sm" color={colors.muted}>
        {t('onShiftNow')}: {staff || t('nobody')}
      </Txt>
      <Txt size="sm" weight="semibold" color={bad ? colors.danger : colors.muted}>
        {t('onTimeN', { n: counts.onTime })} · {t('lateN', { n: counts.late })} · {t('missedN', { n: counts.missed })}
      </Txt>
    </Card>
  );
}
