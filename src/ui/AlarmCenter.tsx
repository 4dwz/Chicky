import React, { useEffect, useMemo, useRef } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { temp, useI18n } from '../i18n';
import { useIsBusy } from './busy';
import { Alarm, AlarmKind, TaskView } from '../data/types';
import { managerDelayMin } from '../data/rules/engine';
import { Button, Card, Icon, IconName, Row, Txt } from './components';
import { colors, MAX_WIDTH, radius, space } from './theme';
import { useCatalog, useLabels } from './labels';
import { playAlarm, stopAlarm } from './alarmSound';
import { MIN } from '../lib/time';
import { StringKey } from '../i18n/strings';

const SEVERITY: Record<AlarmKind, number> = { due: 1, late: 2, no_one_on_shift: 3, manager_late: 3, out_of_range: 4 };

/**
 * Runs the alarm rules on the phone every few seconds (in the full app the
 * server does this and sends push alarms), sounds the phone and shows the
 * alarm screen to the person it is for.
 */
export function AlarmCenter() {
  const { repo, ready, user, now, version } = useRepo();
  const { t, tl, duration } = useI18n();
  const covered = useIsBusy();
  const path = usePathname();
  const { key: openKey } = useGlobalSearchParams<{ key?: string }>();
  /** The task on screen right now: no need to alarm someone who is already doing it. */
  const working = user?.role === 'employee' && path.startsWith('/task') ? openKey : undefined;
  const catalog = useCatalog();
  const L = useLabels(catalog.data);

  useEffect(() => {
    if (ready) repo.checkAlarms().catch(() => {});
  }, [ready, now, version, repo]);

  const enabled = !!user && (user.role === 'employee' || user.role === 'manager');
  const alarms = useQuery((r) => (user ? r.getAlarms(user.id) : Promise.resolve([] as Alarm[])), [user?.id], { enabled });
  const tasks = useQuery<TaskView[]>(
    (r) => {
      if (!user) return Promise.resolve([]);
      if (user.role === 'employee') return r.getMyTasks(user.id);
      if (user.role === 'manager' && user.branchId) return r.getBranchDay(user.id, user.branchId);
      return Promise.resolve([]);
    },
    [user?.id],
    { enabled },
  );

  const startedAt = repo.demoInfo().startedAt;
  const pending = useMemo(() => {
    if (!user || !alarms.data) return [];
    return alarms.data.filter((a) => a.targetUserIds.includes(user.id) && !a.seenBy.includes(user.id) && a.createdAt > startedAt && a.instanceKey !== working);
  }, [alarms.data, user, startedAt, working]);

  // One card per task, showing the most serious alarm for it.
  const cards = useMemo(() => {
    const byTask = new Map<string, Alarm>();
    for (const a of pending) {
      const cur = byTask.get(a.instanceKey);
      if (!cur || SEVERITY[a.kind] > SEVERITY[cur.kind]) byTask.set(a.instanceKey, a);
    }
    return [...byTask.values()].sort((a, b) => SEVERITY[b.kind] - SEVERITY[a.kind] || a.dueAt - b.dueAt);
  }, [pending]);

  const heard = useRef(new Set<string>());
  const pendingIds = pending.map((a) => a.id).join(',');
  useEffect(() => {
    const fresh = pending.filter((a) => !heard.current.has(a.id));
    if (fresh.length === 0) return;
    fresh.forEach((a) => heard.current.add(a.id));
    void playAlarm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingIds]);

  // The sound plays at once; the window waits until the camera or a question is closed.
  if (!user || cards.length === 0 || covered) return null;

  const taskOf = (key: string) => tasks.data?.find((v) => v.key === key);
  const markAll = async () => {
    stopAlarm();
    await repo.markAlarmsSeen(user.id, pending.map((a) => a.id));
  };
  const isManager = user.role === 'manager';
  const top = cards[0];
  const topTask = taskOf(top.instanceKey);
  const managerName = L.userName(catalog.data?.users.find((u) => u.role === 'manager' && u.branchId === user.branchId)?.id);
  const managerWasAlerted =
    !isManager &&
    !!catalog.data &&
    cards.some((c) => {
      const tv = taskOf(c.instanceKey);
      return !!tv && c.kind === 'late' && now - c.dueAt >= managerDelayMin(tv.template, catalog.data!.settings) * MIN;
    });

  const titleKey = (k: AlarmKind): StringKey =>
    k === 'due' ? 'alarmDue' : k === 'late' ? 'alarmLate' : k === 'out_of_range' ? 'alarmOutOfRange' : k === 'no_one_on_shift' ? 'alarmNoOne' : 'alarmManager';
  const isRed = (k: AlarmKind) => k !== 'due';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={markAll}>
      <View style={{ flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end', alignItems: 'center', padding: space.md }}>
        <View testID="alarm-overlay" style={{ width: '100%', maxWidth: MAX_WIDTH, backgroundColor: colors.bg, borderRadius: radius, overflow: 'hidden', maxHeight: '90%' }}>
          <View style={{ backgroundColor: isRed(top.kind) ? colors.danger : colors.accent, padding: space.lg }}>
            <Row gap={space.md}>
              <Icon name="alarm-light" size={34} color={isRed(top.kind) ? '#fff' : colors.onAccent} />
              <Txt size="xxl" weight="display" color={isRed(top.kind) ? '#fff' : colors.onAccent} style={{ flex: 1 }} testID="alarm-title">
                {t(titleKey(top.kind))}
              </Txt>
            </Row>
          </View>
          <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
            {cards.map((a) => {
              const tv = taskOf(a.instanceKey);
              const lateMin = Math.max(0, Math.floor((now - a.dueAt) / MIN));
              const lines: [IconName, string, string][] = [
                ['clipboard-check-outline', t('taskLabel'), tv ? L.taskName(tv.template) : tl(a.taskName)],
                // The employee knows who and where they are.
                ...(isManager ? ([['account', t('employeeLabel'), L.userName(a.employeeId)]] as [IconName, string, string][]) : []),
                ...(!isManager ? [] : ([['store-outline', t('branchLabel'), L.branchShort(L.branchById(a.branchId))]] as [IconName, string, string][])),
                ['clock-outline', t('dueLabel'), `${L.clock(a.dueAt)}${lateMin > 0 ? ' · ' + t('minutesLate', { n: duration(lateMin) }) : ''}`],
              ];
              if (a.kind === 'out_of_range' && a.temperature !== undefined) lines.push(['thermometer', t('temperature'), temp(a.temperature)]);
              return (
                <Card key={a.id} style={{ gap: space.sm, borderColor: isRed(a.kind) ? colors.danger : colors.accent, borderWidth: 1.5 }}>
                  {cards.length > 1 ? (
                    <Txt weight="bold" color={isRed(a.kind) ? colors.danger : colors.text}>
                      {t(titleKey(a.kind))}
                    </Txt>
                  ) : null}
                  {lines.map(([icon, label, value]) => (
                    <Row key={label} gap={space.sm} align="flex-start">
                      <Icon name={icon} size={20} color={colors.muted} />
                      <Txt size="sm" color={colors.muted} style={{ width: 76 }}>
                        {label}
                      </Txt>
                      <Txt weight="semibold" style={{ flex: 1 }}>
                        {value}
                      </Txt>
                    </Row>
                  ))}
                </Card>
              );
            })}
            {managerWasAlerted ? (
              <Row gap={space.sm} style={{ backgroundColor: colors.dangerSoft, padding: space.md, borderRadius: radius }}>
                <Icon name="account-alert" color={colors.danger} />
                <Txt weight="semibold" color={colors.danger} style={{ flex: 1 }} testID="manager-notified">
                  {t('managerNotified', { name: managerName })}
                </Txt>
              </Row>
            ) : null}
          </ScrollView>
          <View style={{ padding: space.lg, gap: space.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
            {isManager ? (
              <Button
                testID="alarm-open-report"
                icon="file-document-outline"
                label={t('seeReport')}
                onPress={async () => {
                  await markAll();
                  router.push({ pathname: '/report', params: { branchId: user.branchId! } });
                }}
              />
            ) : topTask && !topTask.completion && topTask.status !== 'missed' ? (
              <Button
                testID="alarm-open-task"
                icon="clipboard-check-outline"
                label={t('openTask')}
                onPress={async () => {
                  await markAll();
                  router.push({ pathname: '/task/[key]', params: { key: top.instanceKey } });
                }}
              />
            ) : null}
            {managerWasAlerted ? (
              <Button
                testID="alarm-as-manager"
                variant="outline"
                icon="account-tie"
                label={t('openAsManager')}
                onPress={async () => {
                  await markAll();
                  const mgr = catalog.data?.users.find((u) => u.role === 'manager' && u.branchId === user.branchId);
                  if (mgr) await repo.login(mgr.username, '1234');
                  router.replace('/');
                }}
              />
            ) : null}
            <Button testID="alarm-dismiss" variant="outline" label={t('ok')} onPress={markAll} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
