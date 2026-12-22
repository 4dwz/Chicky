import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { countViews } from '../data/rules/engine';
import { BottomTabs, Button, Card, EmptyState, ErrorState, Header, IconName, Screen, SectionTitle, SkeletonList } from '../ui/components';
import { space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { AlarmRow, CountsCard, MenuRow, SectionCard } from '../ui/branchParts';
import { IssueRow } from '../ui/issues';
import { Guard } from '../ui/Guard';

type Tab = 'today' | 'sections' | 'alarms' | 'more';

export default function ManagerHome() {
  const { t } = useI18n();
  return (
    <Guard roles={['manager']} title={t('role_manager')}>
      <Home />
    </Guard>
  );
}

function Home() {
  const { user, now } = useRepo();
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('today');
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const branchId = user?.branchId ?? '';
  const day = useQuery((r) => r.getBranchDay(user!.id, branchId), [user?.id, branchId], { live: true });
  const issues = useQuery((r) => r.getIssues(user!.id), [user?.id], { live: true });
  const alarms = useQuery((r) => r.getAlarms(user!.id), [user?.id]);
  const shifts = useQuery((r) => r.getOnShift(user!.id, branchId), [user?.id, branchId], { live: true });

  const branch = L.branchById(branchId);
  const settled = (day.data ?? []).filter((v) => v.dueAt <= now || v.completion);
  const open = (params: { tab?: string; section?: string }) => router.push({ pathname: '/branch/[id]', params: { id: branchId, ...params } });

  return (
    <Screen
      testID="manager-home"
      header={<Header account title={catalog.data ? L.branchShort(branch) : ' '} subtitle={catalog.data ? `${L.userName(user?.id)} · ${t('role_manager')}` : ' '} />}
      tabs={
        <BottomTabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'today', label: t('todayTab'), icon: 'clipboard-alert-outline' },
            { value: 'sections', label: t('sectionsTab'), icon: 'view-grid-outline' },
            { value: 'alarms', label: t('alarms'), icon: 'alarm-light-outline' },
            { value: 'more', label: t('more'), icon: 'dots-horizontal' },
          ]}
        />
      }
      footer={
        tab === 'today' ? (
          <Button testID="open-report" icon="file-document-outline" label={t('dailyReport')} onPress={() => router.push({ pathname: '/report', params: { branchId } })} />
        ) : undefined
      }
    >
      {day.error || issues.error ? (
        <ErrorState error={day.error ?? issues.error} onRetry={day.reload} />
      ) : day.loading || issues.loading || !catalog.data ? (
        <SkeletonList />
      ) : tab === 'today' ? (
        <View>
          <CountsCard counts={countViews(settled)} testID="manager-counts" />
          <SectionTitle title={t('whoMissed')} />
          {(issues.data ?? []).length === 0 ? (
            <EmptyState text={t('noneMissed')} />
          ) : (
            <Card style={{ paddingVertical: 0 }}>
              {(issues.data ?? []).map((g, i, a) => (
                <IssueRow key={g.id} group={g} last={i === a.length - 1} />
              ))}
            </Card>
          )}
        </View>
      ) : tab === 'sections' ? (
        <View style={{ gap: space.sm }}>
          {(branch?.sectionIds ?? []).map((sid) => {
            const mine = settled.filter((v) => v.sectionId === sid);
            return (
              <SectionCard
                key={sid}
                testID={`section-${sid}`}
                icon={L.sectionIcon(sid) as IconName}
                title={L.sectionName(sid)}
                staff={(shifts.data?.[sid] ?? []).map((id) => L.userName(id)).join('، ')}
                counts={countViews(mine)}
                openNow={mine.filter((v) => v.status === 'due' || v.status === 'overdue').length}
                onPress={() => open({ section: sid })}
              />
            );
          })}
        </View>
      ) : tab === 'alarms' ? (
        <View style={{ gap: space.sm }}>
          {(alarms.data ?? []).length === 0 ? <EmptyState icon="bell-off-outline" text={t('noAlarms')} /> : null}
          {(alarms.data ?? []).map((a) => (
            <AlarmRow key={a.id} alarm={a} catalog={catalog.data} now={now} />
          ))}
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <MenuRow testID="link-shortages" icon="package-variant-closed" label={t('shortagesTab')} onPress={() => router.push('/shortages')} />
          <MenuRow testID="link-photos" icon="image-multiple-outline" label={t('photos')} onPress={() => open({ tab: 'photos' })} />
          <MenuRow testID="link-calendar" icon="calendar-month-outline" label={t('calendar')} onPress={() => open({ tab: 'calendar' })} />
          <MenuRow testID="link-groups" icon="forum-outline" label={t('groups')} onPress={() => router.push('/groups')} />
        </View>
      )}
    </Screen>
  );
}
