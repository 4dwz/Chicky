import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { EmployeeReportRow, Reason } from '../data/types';
import { groupIssues } from '../data/rules/engine';
import { Button, Card, EmptyState, ErrorState, Header, Icon, IconName, Pill, Row, Screen, SectionTitle, SkeletonList, Txt } from '../ui/components';
import { colors, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { CountsCard } from '../ui/branchParts';
import { IssueRow } from '../ui/issues';
import { DayPicker } from '../ui/DayPicker';
import { Guard } from '../ui/Guard';
import { formatDate } from '../lib/time';

export default function DailyReport() {
  const { t } = useI18n();
  return (
    <Guard roles={['owner', 'manager']} title={t('dailyReport')}>
      <Report />
    </Guard>
  );
}

/** One branch, one day: each employee's missed and late tasks, and the reason once someone has asked. */
function Report() {
  const params = useLocalSearchParams<{ branchId?: string; date?: string }>();
  const { user } = useRepo();
  const { t, lang } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  // Without a branch in the link, open the person's own (or the first) branch instead of an empty page.
  const branchId = L.branchById(params.branchId)?.id ?? user?.branchId ?? catalog.data?.branches[0]?.id;
  const denied = !!catalog.data && !!params.branchId && !L.branchById(params.branchId);
  const [picked, setPicked] = useState(params.date);
  const day = picked ?? catalog.data?.today;
  const enabled = !!catalog.data && !!branchId;
  const rows = useQuery((r) => r.getDailyReport(user!.id, branchId!, day), [user?.id, branchId, day], { live: true, enabled });
  const reasons = useQuery((r) => r.getReasons(user!.id, branchId!, day), [user?.id, branchId, day], { enabled });

  const list = rows.data ?? [];
  const withIssues = list.filter((r) => r.items.length > 0);
  const allGood = list.filter((r) => r.items.length === 0 && r.counts.onTime > 0);
  const total = list.reduce((a, r) => ({ onTime: a.onTime + r.counts.onTime, late: a.late + r.counts.late, missed: a.missed + r.counts.missed }), { onTime: 0, late: 0, missed: 0 });

  return (
    <Screen
      testID="report-screen"
      header={<Header back title={t('dailyReport')} subtitle={catalog.data && day && !denied ? `${L.branchShort(L.branchById(branchId))} · ${formatDate(day, lang)}` : ' '} />}
    >
      {denied ? (
        <>
          <EmptyState icon="store-remove-outline" text={t('errNotFound')} />
          <Button testID="go-home" label={t('goHome')} onPress={() => router.replace('/')} />
        </>
      ) : rows.error ? (
        <ErrorState error={rows.error} onRetry={rows.reload} />
      ) : rows.loading || !catalog.data || !day ? (
        <SkeletonList />
      ) : (
        <View style={{ gap: space.md }}>
          <DayPicker catalog={catalog.data} value={day} onChange={setPicked} />
          <CountsCard counts={total} />
          {withIssues.length > 0 ? <SectionTitle title={t('whoMissed')} /> : <EmptyState text={t('noneMissed')} />}
          {withIssues.map((row) => (
            <EmployeeCard key={row.employee?.id ?? 'nobody'} row={row} reasons={reasons.data ?? []} />
          ))}
          {allGood.length > 0 ? (
            <>
              <SectionTitle title={t('allGood')} />
              <Card style={{ gap: space.md }}>
                {allGood.map((row) => (
                  <Row key={row.employee!.id} justify="space-between">
                    <Txt weight="medium" style={{ flex: 1 }}>
                      {L.userName(row.employee!.id)} · {L.sectionName(row.employee!.sectionId)}
                    </Txt>
                    <Pill tone="primary" label={t('onTimeN', { n: row.counts.onTime })} />
                  </Row>
                ))}
              </Card>
            </>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

function EmployeeCard({ row, reasons }: { row: EmployeeReportRow; reasons: Reason[] }) {
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const groups = groupIssues(row.items, reasons);
  const { employee, counts } = row;
  return (
    <Card style={{ gap: space.xs, paddingBottom: 0 }} testID={`report-${employee?.username ?? 'nobody'}`}>
      <Row gap={space.sm} align="flex-start">
        <Icon name={employee ? (L.sectionIcon(employee.sectionId) as IconName) : 'account-off-outline'} size={26} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Txt size="xl" weight="display">
            {employee ? L.userName(employee.id) : t('noOneOnShiftRow')}
          </Txt>
          <Txt size="sm" color={colors.muted}>
            {employee ? `${L.sectionName(employee.sectionId)} · ` : ''}
            {t('onTimeN', { n: counts.onTime })} · {t('lateN', { n: counts.late })} · {t('missedN', { n: counts.missed })}
          </Txt>
        </View>
      </Row>
      {groups.map((g, i) => (
        <IssueRow key={g.id} group={g} showPerson={false} last={i === groups.length - 1} />
      ))}
    </Card>
  );
}
