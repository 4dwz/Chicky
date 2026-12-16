import React from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { countViews } from '../data/rules/engine';
import { Button, Card, Header, Icon, IconName, Row, Screen, SectionTitle, SkeletonList, Txt } from '../ui/components';
import { colors, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { AlarmRow, CountsCard } from '../ui/branchParts';

export default function ManagerHome() {
  const { repo, user, ready, now } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const branchId = user?.branchId ?? '';
  const day = useQuery((r) => (user && branchId ? r.getBranchDay(user.id, branchId) : Promise.resolve([])), [user?.id, branchId], { live: true });
  const alarms = useQuery((r) => (user ? r.getAlarms(user.id) : Promise.resolve([])), [user?.id]);
  const shifts = useQuery((r) => (user && branchId ? r.getOnShift(user.id, branchId) : Promise.resolve({} as Record<string, string[]>)), [user?.id, branchId], { live: true });

  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && user.role !== 'manager') return <Redirect href="/" />;

  const branch = L.branchById(branchId);
  const views = day.data ?? [];
  const settled = views.filter((v) => v.dueAt <= now);
  const counts = countViews(settled);
  const todayAlarms = (alarms.data ?? []).filter((a) => a.kind !== 'due' && a.kind !== 'late').slice(0, 3);

  const link = (icon: IconName, label: string, onPress: () => void, testID: string) => (
    <Card key={testID} testID={testID} onPress={onPress} style={{ flexGrow: 1, flexBasis: '45%', alignItems: 'center', gap: space.sm, paddingVertical: space.lg }}>
      <Icon name={icon} size={30} color={colors.primary} />
      <Txt weight="semibold" align="center">
        {label}
      </Txt>
    </Card>
  );

  return (
    <Screen
      testID="manager-home"
      header={
        <Header
          title={`${L.userName(user?.id)} · ${t('role_manager')}`}
          subtitle={L.branchFull(branch)}
          onSwitchUser={async () => {
            await repo.logout();
            router.replace('/login');
          }}
        />
      }
    >
      {day.loading || !catalog.data ? (
        <SkeletonList />
      ) : (
        <>
          <CountsCard title={t('todayAtBranch')} counts={counts} testID="manager-counts" />
          <Button
            testID="open-report"
            icon="file-document-outline"
            label={t('dailyReport')}
            onPress={() => router.push({ pathname: '/report', params: { branchId } })}
            style={{ marginTop: space.md }}
          />

          <SectionTitle
            title={t('alarms')}
            right={
              <Button size="sm" variant="ghost" label={t('openNow')} onPress={() => router.push('/alarms')} testID="all-alarms" />
            }
          />
          <View style={{ gap: space.sm }}>
            {todayAlarms.length === 0 ? (
              <Card>
                <Txt color={colors.muted}>{t('noAlarms')}</Txt>
              </Card>
            ) : (
              todayAlarms.map((a) => <AlarmRow key={a.id} alarm={a} catalog={catalog.data} now={now} />)
            )}
          </View>

          <SectionTitle title={t('liveTasks')} />
          <View style={{ gap: space.sm }}>
            {(branch?.sectionIds ?? []).map((sid) => {
              const mine = views.filter((v) => v.sectionId === sid);
              const c = countViews(mine.filter((v) => v.dueAt <= now));
              const open = mine.filter((v) => v.status === 'due' || v.status === 'overdue').length;
              const staff = shifts.data?.[sid] ?? [];
              return (
                <Card key={sid} testID={`section-${sid}`} onPress={() => router.push({ pathname: '/branch/[id]', params: { id: branchId, section: sid } })} style={{ gap: 4 }}>
                  <Row gap={space.sm}>
                    <Icon name={L.sectionIcon(sid) as IconName} color={colors.primary} />
                    <Txt weight="bold" style={{ flex: 1 }}>
                      {L.sectionName(sid)}
                    </Txt>
                    {open > 0 ? <Txt color={colors.accent} weight="bold">{`${open} ${t('st_due')}`}</Txt> : null}
                  </Row>
                  <Txt size="sm" color={colors.muted}>
                    {t('onShiftNow')}: {staff.length ? staff.map((id) => L.userName(id)).join('، ') : t('nobody')}
                  </Txt>
                  <Txt size="sm" color={c.missed + c.late > 0 ? colors.danger : colors.muted}>
                    {t('onTimeN', { n: c.onTime })} · {t('lateN', { n: c.late })} · {t('missedN', { n: c.missed })}
                  </Txt>
                </Card>
              );
            })}
          </View>

          <SectionTitle title={t('overview')} />
          <Row gap={space.sm} wrap>
            {link('image-multiple-outline', t('photos'), () => router.push({ pathname: '/branch/[id]', params: { id: branchId, tab: 'photos' } }), 'link-photos')}
            {link('calendar-month-outline', t('calendar'), () => router.push({ pathname: '/branch/[id]', params: { id: branchId, tab: 'calendar' } }), 'link-calendar')}
            {link('package-variant-closed', t('shortagesTab'), () => router.push('/shortages'), 'link-shortages')}
            {link('forum-outline', t('groups'), () => router.push('/groups'), 'link-groups')}
          </Row>
        </>
      )}
    </Screen>
  );
}
