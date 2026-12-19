import React, { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { TaskView } from '../data/types';
import { Button, Card, EmptyState, Header, Icon, ProgressBar, Row, Screen, SectionTitle, Segmented, SkeletonList, Txt } from '../ui/components';
import { colors, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { RequirementIcons, TaskCard, TaskLine } from '../ui/tasks';
import { ShortageList } from '../ui/shortages';

export default function EmployeeHome() {
  const { repo, user, ready } = useRepo();
  const { t } = useI18n();
  const [tab, setTab] = useState<'tasks' | 'shortages'>('tasks');
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const tasks = useQuery((r) => (user ? r.getMyTasks(user.id) : Promise.resolve([])), [user?.id], { live: true });
  const shift = useQuery((r) => (user ? r.getActiveShift(user.id) : Promise.resolve(null)), [user?.id]);

  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && user.role !== 'employee') return <Redirect href="/" />;

  const switchUser = async () => {
    await repo.logout();
    router.replace('/login');
  };
  const branch = L.branchById(user?.branchId);

  return (
    <Screen
      testID="employee-home"
      header={
        <Header
          title={L.userName(user?.id)}
          subtitle={catalog.data ? `${L.sectionName(user?.sectionId)} · ${L.branchFull(branch)}` : ' '}
          onSwitchUser={switchUser}
        />
      }
    >
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'tasks', label: t('myTasks') },
          { value: 'shortages', label: t('shortagesTab') },
        ]}
      />
      {tab === 'shortages' ? (
        <View style={{ marginTop: space.lg }}>
          <ShortageList allowNew />
        </View>
      ) : tasks.loading || !catalog.data ? (
        <SkeletonList />
      ) : (
        <TasksTab tasks={tasks.data ?? []} onShift={!!shift.data} shiftStart={shift.data?.startAt} />
      )}
    </Screen>
  );
}

function TasksTab({ tasks, onShift, shiftStart }: { tasks: TaskView[]; onShift: boolean; shiftStart?: number }) {
  const { repo, user } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);

  const now = tasks.filter((v) => v.status === 'due' || v.status === 'overdue' || (v.status === 'open' && (v.kind === 'recurring' || v.isRecheck)));
  const openEarly = tasks.filter((v) => v.status === 'open' && v.kind !== 'recurring' && !v.isRecheck);
  const opening = tasks.filter((v) => v.kind === 'opening' && !v.isRecheck);
  const closing = tasks.filter((v) => v.kind === 'closing' && !v.isRecheck);
  const recurringTemplates = [...new Map(tasks.filter((v) => v.kind === 'recurring').map((v) => [v.templateId, v.template])).values()];
  const doneCount = (list: TaskView[]) => list.filter((v) => v.completion).length;
  const toDo = [...now, ...openEarly];

  return (
    <View>
      <Card style={{ marginTop: space.lg, gap: space.sm, borderColor: onShift ? colors.primary : colors.accent, borderWidth: 1.5 }}>
        <Row gap={space.sm}>
          <Icon name={onShift ? 'account-check' : 'account-clock-outline'} color={onShift ? colors.primary : colors.accent} size={26} />
          <Txt weight="semibold" style={{ flex: 1 }} testID="shift-status">
            {onShift && shiftStart ? t('onShiftSince', { time: L.clock(shiftStart) }) : t('notOnShift')}
          </Txt>
        </Row>
        {onShift ? (
          <Button testID="end-shift" size="md" variant="outline" icon="stop-circle-outline" label={t('endShift')} onPress={() => user && repo.endShift(user.id)} />
        ) : (
          <>
            <Button testID="start-shift" icon="play-circle-outline" label={t('startShift')} onPress={() => user && repo.startShift(user.id)} />
            <Txt size="sm" color={colors.muted}>
              {t('shiftNote')}
            </Txt>
          </>
        )}
      </Card>

      <SectionTitle title={t('nowTitle')} />
      {toDo.length === 0 ? (
        <Card>
          <EmptyState text={t('nothingNow')} />
        </Card>
      ) : (
        <View style={{ gap: space.sm }}>
          {toDo.map((v) => (
            <TaskCard key={v.key} view={v} catalog={catalog.data} />
          ))}
        </View>
      )}

      {opening.length > 0 ? (
        <>
          <SectionTitle title={t('kind_opening')} right={<Txt color={colors.muted}>{t('doneOf', { done: doneCount(opening), total: opening.length })}</Txt>} />
          <Card style={{ gap: space.xs, paddingVertical: space.sm }}>
            <ProgressBar
              parts={[
                { value: opening.filter((v) => v.status === 'on_time').length, color: colors.primary },
                { value: opening.filter((v) => v.status === 'late' || v.status === 'missed').length, color: colors.danger },
                { value: opening.filter((v) => !v.completion && v.status !== 'missed').length, color: colors.neutralSoft },
              ]}
            />
            {opening.map((v) => (
              <TaskLine key={v.key} view={v} catalog={catalog.data} />
            ))}
          </Card>
        </>
      ) : null}

      {recurringTemplates.length > 0 ? (
        <>
          <SectionTitle title={t('kind_recurring')} />
          <View style={{ gap: space.sm }}>
            {recurringTemplates.map((tpl) => {
              const list = tasks.filter((v) => v.templateId === tpl.id && !v.isRecheck);
              const next = list.find((v) => !v.completion && v.status !== 'missed');
              const missed = list.filter((v) => v.status === 'missed').length;
              return (
                <Card
                  key={tpl.id}
                  testID={`recurring-${tpl.id.split('_').slice(1).join('_')}`}
                  onPress={next && next.status !== 'upcoming' ? () => router.push({ pathname: '/task/[key]', params: { key: next.key } }) : undefined}
                  style={{ gap: 4 }}
                >
                  <Row justify="space-between" align="flex-start">
                    <Txt weight="semibold" style={{ flex: 1 }}>
                      {L.taskName(tpl)}
                    </Txt>
                    <RequirementIcons template={tpl} />
                  </Row>
                  <Txt size="sm" color={colors.muted}>
                    {L.intervalLabel(tpl.intervalMin)}
                    {next ? ` · ${t('nextAt', { time: L.clock(next.dueAt) })}` : ''}
                  </Txt>
                  <Txt size="sm" color={missed > 0 ? colors.danger : colors.muted}>
                    {t('todayCounts', { done: doneCount(list), missed })}
                  </Txt>
                </Card>
              );
            })}
          </View>
        </>
      ) : null}

      {closing.length > 0 ? (
        <>
          <SectionTitle title={t('kind_closing')} right={<Txt color={colors.muted}>{t('startsAt', { time: L.clock(closing[0].availableAt) })}</Txt>} />
          <Card style={{ paddingVertical: space.sm }}>
            {closing.map((v) => (
              <TaskLine key={v.key} view={v} catalog={catalog.data} />
            ))}
          </Card>
        </>
      ) : null}
    </View>
  );
}
