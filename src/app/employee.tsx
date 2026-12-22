import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { TaskView } from '../data/types';
import { BottomTabs, Button, Card, ConfirmSheet, ErrorState, Header, Icon, ProgressBar, Row, Screen, SectionTitle, SkeletonList, Toast, Txt } from '../ui/components';
import { colors, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { RequirementIcons, TaskLine, TaskTicket } from '../ui/tasks';
import { ShortageList } from '../ui/shortages';
import { Guard } from '../ui/Guard';
import { useAction } from '../ui/useAction';

type Tab = 'tasks' | 'shortages';
const isDueNow = (v: TaskView) => v.status === 'due' || v.status === 'overdue';

export default function EmployeeHome() {
  const { t } = useI18n();
  return (
    <Guard roles={['employee']} title={t('myTasks')}>
      <Home />
    </Guard>
  );
}

function Home() {
  const { user } = useRepo();
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('tasks');
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const tasks = useQuery((r) => r.getMyTasks(user!.id), [user?.id], { live: true });
  const shift = useQuery((r) => r.getActiveShift(user!.id), [user?.id], { live: true });
  const due = (tasks.data ?? []).filter(isDueNow).length;

  return (
    <Screen
      testID="employee-home"
      header={
        <Header
          account
          title={catalog.data ? L.userName(user?.id) : ' '}
          subtitle={catalog.data ? `${L.sectionName(user?.sectionId)} · ${L.branchShort(L.branchById(user?.branchId))}` : ' '}
        />
      }
      tabs={
        <BottomTabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'tasks', label: t('myTasks'), icon: 'clipboard-check-outline', badge: due },
            { value: 'shortages', label: t('shortagesTab'), icon: 'package-variant-closed' },
          ]}
        />
      }
    >
      {tab === 'shortages' ? (
        <ShortageList allowNew />
      ) : tasks.error ? (
        <ErrorState error={tasks.error} onRetry={tasks.reload} />
      ) : tasks.loading || shift.loading || !catalog.data ? (
        <SkeletonList />
      ) : (
        <TasksTab tasks={tasks.data ?? []} shiftStart={shift.data?.startAt} />
      )}
    </Screen>
  );
}

/** Due now first, always. Everything else comes after it. */
function TasksTab({ tasks, shiftStart }: { tasks: TaskView[]; shiftStart?: number }) {
  const { now } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);

  const dueNow = tasks.filter(isDueNow);
  const canStart = tasks.filter((v) => v.status === 'open');
  const next = tasks.find((v) => v.status === 'upcoming');
  const opening = tasks.filter((v) => v.kind === 'opening' && !v.isRecheck);
  const closing = tasks.filter((v) => v.kind === 'closing' && !v.isRecheck);
  const recurring = [...new Map(tasks.filter((v) => v.kind === 'recurring').map((v) => [v.templateId, v.template])).values()];
  const allDone = tasks.length > 0 && tasks.every((v) => v.completion || v.status === 'missed');

  return (
    <View>
      {shiftStart === undefined ? <StartShift /> : null}

      {dueNow.length > 0 ? (
        <View style={{ gap: space.md }} testID="due-now">
          {dueNow.map((v) => (
            <TaskTicket key={v.key} view={v} catalog={catalog.data} now={now} />
          ))}
        </View>
      ) : (
        <View testID="nothing-due" style={{ backgroundColor: colors.primarySoft, borderRadius: radius, padding: space.lg, gap: space.xs }}>
          <Row gap={space.sm}>
            <Icon name="check-circle" size={30} color={colors.primary} />
            <Txt size="xl" weight="display" color={colors.primaryDark} style={{ flex: 1 }}>
              {allDone ? t('allDoneToday') : t('nothingNow')}
            </Txt>
          </Row>
          {canStart.length === 0 && next ? <Txt weight="medium">{t('nextUp', { name: L.taskName(next.template), time: L.clock(next.dueAt) })}</Txt> : null}
        </View>
      )}

      {canStart.length > 0 ? (
        <>
          <SectionTitle title={t('laterTitle')} />
          <List items={canStart} testPrefix="task" />
        </>
      ) : null}

      {opening.length > 0 ? <Checklist title={t('kind_opening')} items={opening} /> : null}

      {recurring.length > 0 ? (
        <>
          <SectionTitle title={t('kind_recurring')} />
          <View style={{ gap: space.sm }}>
            {recurring.map((tpl) => {
              const list = tasks.filter((v) => v.templateId === tpl.id && !v.isRecheck);
              const upNext = list.find((v) => !v.completion && v.status !== 'missed');
              const missed = list.filter((v) => v.status === 'missed').length;
              return (
                <Card
                  key={tpl.id}
                  testID={`recurring-${tpl.id.split('_').slice(1).join('_')}`}
                  onPress={upNext && upNext.status !== 'upcoming' ? () => router.push({ pathname: '/task/[key]', params: { key: upNext.key } }) : undefined}
                  style={{ gap: 2 }}
                >
                  <Row justify="space-between" align="flex-start">
                    <Txt weight="semibold" style={{ flex: 1 }}>
                      {L.taskName(tpl)}
                    </Txt>
                    <RequirementIcons template={tpl} />
                  </Row>
                  <Txt size="sm" color={colors.muted}>
                    {L.intervalLabel(tpl.intervalMin)}
                    {upNext ? ` · ${t('nextAt', { time: L.clock(upNext.dueAt) })}` : ''}
                  </Txt>
                  <Txt size="sm" weight={missed > 0 ? 'semibold' : 'regular'} color={missed > 0 ? colors.danger : colors.muted}>
                    {t('todayCounts', { done: list.filter((v) => v.completion).length, missed })}
                  </Txt>
                </Card>
              );
            })}
          </View>
        </>
      ) : null}

      {closing.length > 0 ? <Checklist title={t('kind_closing')} items={closing} /> : null}

      {shiftStart !== undefined ? <EndShift since={shiftStart} dueNow={dueNow.length} /> : null}
    </View>
  );
}

function List({ items, testPrefix }: { items: TaskView[]; testPrefix?: 'line' | 'task' }) {
  const catalog = useCatalog();
  return (
    <Card style={{ paddingVertical: 0 }}>
      {items.map((v, i) => (
        <TaskLine key={v.key} view={v} catalog={catalog.data} last={i === items.length - 1} testPrefix={testPrefix} />
      ))}
    </Card>
  );
}

function Checklist({ title, items }: { title: string; items: TaskView[] }) {
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const done = items.filter((v) => v.completion).length;
  const started = items.some((v) => v.status !== 'upcoming');
  return (
    <>
      <SectionTitle
        title={title}
        right={<Txt color={colors.muted}>{started ? t('doneOf', { done, total: items.length }) : t('startsAt', { time: L.clock(items[0].availableAt) })}</Txt>}
      />
      {started ? (
        <View style={{ marginBottom: space.sm }}>
          <ProgressBar
            parts={[
              { value: items.filter((v) => v.status === 'on_time').length, color: colors.primary },
              { value: items.filter((v) => v.status === 'late').length, color: colors.late },
              { value: items.filter((v) => v.status === 'missed').length, color: colors.danger },
              { value: items.filter((v) => !v.completion && v.status !== 'missed').length, color: colors.neutralSoft },
            ]}
          />
        </View>
      ) : null}
      <List items={items} />
    </>
  );
}

function StartShift() {
  const { repo, user } = useRepo();
  const { t } = useI18n();
  const action = useAction();
  return (
    <Card style={{ gap: space.sm, marginBottom: space.lg, borderColor: colors.text, borderWidth: 2 }}>
      <Txt size="lg" weight="bold" testID="shift-status">
        {t('notOnShift')}
      </Txt>
      <Txt size="sm" color={colors.muted}>
        {t('shiftNote')}
      </Txt>
      {action.error ? <Toast tone="accent" text={action.error} /> : null}
      <Button testID="start-shift" icon="play-circle-outline" label={t('startShift')} loading={action.busy} onPress={() => action.run(() => repo.startShift(user!.id))} />
    </Card>
  );
}

/** At the very bottom and behind a question: ending a shift by accident silences the alarms. */
function EndShift({ since, dueNow }: { since: number; dueNow: number }) {
  const { repo, user } = useRepo();
  const { t, count } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const action = useAction();
  const [asking, setAsking] = useState(false);
  return (
    <View style={{ marginTop: space.xl, gap: space.sm }}>
      <Row justify="space-between">
        <Row gap={space.sm} style={{ flex: 1 }}>
          <Icon name="account-check" color={colors.primary} />
          <Txt weight="medium" testID="shift-status" style={{ flex: 1 }}>
            {t('onShiftSince', { time: L.clock(since) })}
          </Txt>
        </Row>
        <Button testID="end-shift" size="sm" variant="outline" label={t('endShift')} onPress={() => setAsking(true)} />
      </Row>
      {action.error ? <Toast tone="accent" text={action.error} /> : null}
      <ConfirmSheet
        visible={asking}
        title={t('endShiftTitle')}
        body={`${dueNow > 0 ? `${t('endShiftOpen', { n: count(dueNow, 'task') })} ` : ''}${t('endShiftBody')}`}
        yes={t('endShift')}
        no={t('stay')}
        busy={action.busy}
        onNo={() => setAsking(false)}
        onYes={async () => {
          if (await action.run(() => repo.endShift(user!.id))) setAsking(false);
        }}
      />
    </View>
  );
}
