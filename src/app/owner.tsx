import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n, ltr } from '../i18n';
import { Branch, BranchSummary, IssueGroup } from '../data/types';
import { BottomTabs, Card, EmptyState, ErrorState, Header, Icon, Pill, ProgressBar, Row, Screen, Segmented, SkeletonList, Txt } from '../ui/components';
import { colors, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { IssueRow } from '../ui/issues';
import { DayPicker } from '../ui/DayPicker';
import { MenuRow } from '../ui/branchParts';
import { Guard } from '../ui/Guard';
import { formatDate } from '../lib/time';

type Tab = 'missed' | 'branches' | 'more';

export default function OwnerHome() {
  const { t } = useI18n();
  return (
    <Guard roles={['owner']} title={t('role_owner')}>
      <Home />
    </Guard>
  );
}

function Home() {
  const { t, lang } = useI18n();
  const catalog = useCatalog();
  const [tab, setTab] = useState<Tab>('missed');
  const [picked, setPicked] = useState<string>();
  const day = (tab === 'missed' && picked) || catalog.data?.today;
  const titles: Record<Tab, string> = { missed: t('missedToday'), branches: t('branches'), more: t('more') };
  return (
    <Screen
      testID="owner-home"
      header={<Header account title={titles[tab]} subtitle={day ? `${t('role_owner')} · ${formatDate(day, lang)}` : ' '} />}
      tabs={
        <BottomTabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'missed', label: t('missedNow'), icon: 'clipboard-alert-outline' },
            { value: 'branches', label: t('branches'), icon: 'store-outline' },
            { value: 'more', label: t('more'), icon: 'dots-horizontal' },
          ]}
        />
      }
    >
      {!catalog.data ? <SkeletonList /> : tab === 'missed' ? <Missed day={picked ?? catalog.data.today} onDay={setPicked} /> : tab === 'branches' ? <Branches /> : <More />}
    </Screen>
  );
}

const isMissed = (g: IssueGroup) => g.status === 'missed' || g.outOfRange;
const total = (gs: IssueGroup[]) => gs.reduce((a, g) => a + g.items.length, 0);

/** The question the owner opens the app with: what was missed, by whom, and where. */
function Missed({ day, onDay }: { day: string; onDay: (d: string) => void }) {
  const { user } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [kind, setKind] = useState<'missed' | 'late'>('missed');
  const [only, setOnly] = useState<string | null>(null);
  const issues = useQuery((r) => r.getIssues(user!.id, day), [user?.id, day], { live: true });
  if (issues.error) return <ErrorState error={issues.error} onRetry={issues.reload} />;

  const all = issues.data ?? [];
  const branches = catalog.data!.branches;
  const inBranch = all.filter((g) => !only || g.branchId === only);
  const shown = inBranch.filter((g) => isMissed(g) === (kind === 'missed'));
  return (
    <View style={{ gap: space.md }}>
      <DayPicker catalog={catalog.data!} value={day} onChange={onDay} />
      {issues.loading ? (
        <SkeletonList />
      ) : (
        <>
          <Row gap={space.sm} align="stretch">
            {branches.map((b) => (
              <BranchCount key={b.id} branch={b} n={total(all.filter((g) => g.branchId === b.id && isMissed(g) === (kind === 'missed')))} active={only === b.id} onPress={() => setOnly(only === b.id ? null : b.id)} />
            ))}
          </Row>
          <Segmented
            testPrefix="kind"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'missed', label: t('missedTab', { n: total(inBranch.filter(isMissed)) }) },
              { value: 'late', label: t('lateTab', { n: total(inBranch.filter((g) => !isMissed(g))) }) },
            ]}
          />
          {shown.length === 0 ? <EmptyState text={t(kind === 'missed' ? 'noneMissed' : 'noneLate')} /> : null}
          {branches.map((b) => {
            const list = shown.filter((g) => g.branchId === b.id);
            if (list.length === 0) return null;
            return (
              <Card key={b.id} testID={`missed-${b.id}`} style={{ paddingVertical: 0 }}>
                <Pressable accessibilityRole="button" testID={`missed-report-${b.id}`} onPress={() => router.push({ pathname: '/report', params: { branchId: b.id, date: day } })}>
                  <BranchLine title={L.branchShort(b)} link={t('fullReport')} />
                </Pressable>
                {list.map((g, i) => (
                  <IssueRow key={g.id} group={g} last={i === list.length - 1} />
                ))}
              </Card>
            );
          })}
        </>
      )}
    </View>
  );
}

function BranchLine({ title, link }: { title: string; link: string }) {
  const { dir } = useI18n();
  return (
    <Row gap={space.sm} style={{ minHeight: 56, borderBottomWidth: 2, borderBottomColor: colors.text }}>
      <Txt size="lg" weight="display" style={{ flex: 1 }}>
        {title}
      </Txt>
      <Txt size="sm" weight="semibold" color={colors.primary}>
        {link}
      </Txt>
      <Icon name={dir.forwardIcon} color={colors.primary} />
    </Row>
  );
}

/** Four branches in one line. The number is what was missed; tapping keeps only that branch. */
function BranchCount({ branch, n, active, onPress }: { branch: Branch; n: number; active: boolean; onPress: () => void }) {
  const { tl } = useI18n();
  const catalog = useCatalog();
  const brand = tl(catalog.data?.brands.find((x) => x.id === branch.brandIds[0])?.name);
  return (
    <Pressable
      testID={`count-${branch.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${brand}, ${tl(branch.name)}: ${n}`}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{ flex: 1, alignItems: 'center', paddingVertical: space.sm, paddingHorizontal: 2, borderRadius: radius, borderWidth: active ? 3 : 1, borderColor: active ? colors.text : colors.border, backgroundColor: n > 0 ? colors.dangerSoft : colors.primarySoft }}
    >
      <Txt size="xxl" weight="display" align="center" color={n > 0 ? colors.danger : colors.primary} style={{ lineHeight: 44 }}>
        {n}
      </Txt>
      <Txt size="xs" weight="bold" align="center" numberOfLines={3} style={{ fontSize: 13, lineHeight: 18 }}>
        {brand}
      </Txt>
      <Txt size="xs" align="center" color={colors.muted} numberOfLines={2} style={{ fontSize: 13, lineHeight: 18 }}>
        {tl(branch.name)}
      </Txt>
    </Pressable>
  );
}

/** The lowest branch, only when there is something to compare. */
function weakestOf(list: BranchSummary[]) {
  const counted = list.filter((s) => s.total > 0).sort((a, b) => a.pct.onTime - b.pct.onTime);
  return counted.length > 1 && counted[0].pct.onTime < counted[1].pct.onTime ? counted[0].branch.id : undefined;
}

function Branches() {
  const { user } = useRepo();
  const { t } = useI18n();
  const [range, setRange] = useState<'today' | '30d'>('today');
  const summaries = useQuery((r) => r.getBranchSummaries(user!.id, range), [user?.id, range], { live: true });
  const list = summaries.data ?? [];
  const weakest = weakestOf(list);
  return (
    <View style={{ gap: space.md }}>
      <Segmented
        testPrefix="range"
        value={range}
        onChange={setRange}
        options={[
          { value: 'today', label: t('today') },
          { value: '30d', label: t('last30') },
        ]}
      />
      {summaries.error ? (
        <ErrorState error={summaries.error} onRetry={summaries.reload} />
      ) : summaries.loading ? (
        <SkeletonList rows={3} />
      ) : (
        <View style={{ gap: space.sm }} testID="branch-compare">
          {list.map((s) => (
            <BranchCard key={s.branch.id} s={s} weakest={s.branch.id === weakest} />
          ))}
        </View>
      )}
    </View>
  );
}

function BranchCard({ s, weakest }: { s: BranchSummary; weakest: boolean }) {
  const { t, tl } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const landmark = tl(s.branch.landmark);
  return (
    <Card
      testID={`compare-${s.branch.id}`}
      onPress={() => router.push({ pathname: '/branch/[id]', params: { id: s.branch.id } })}
      style={{ gap: space.sm, borderColor: weakest ? colors.text : colors.border, borderWidth: weakest ? 2 : 1 }}
    >
      <Row gap={space.sm} align="flex-start">
        <View style={{ flex: 1 }}>
          <Txt size="xl" weight="display">
            {L.branchShort(s.branch)}
          </Txt>
          {landmark ? (
            <Txt size="sm" color={colors.muted}>
              {landmark}
            </Txt>
          ) : null}
          {weakest ? (
            <Row>
              <Pill tone="accent" solid label={t('weakest')} />
            </Row>
          ) : null}
        </View>
        <View>
          <Txt size="xxl" weight="display" align="end" color={s.total === 0 ? colors.faint : colors.primary} style={{ lineHeight: 44 }}>
            {s.total === 0 ? '-' : ltr(`${s.pct.onTime}%`)}
          </Txt>
          <Txt size="xs" align="end" color={colors.muted}>
            {t('onTime')}
          </Txt>
        </View>
      </Row>
      <ProgressBar
        height={14}
        parts={[
          { value: s.counts.onTime, color: colors.primary },
          { value: s.counts.late, color: colors.late },
          { value: s.counts.missed, color: colors.danger },
        ]}
      />
      <Txt size="sm" weight="medium">
        {t('onTimeN', { n: s.counts.onTime })} · {t('lateN', { n: s.counts.late })} ·{' '}
        <Txt size="sm" weight="bold" color={s.counts.missed > 0 ? colors.danger : colors.text}>
          {t('missedN', { n: s.counts.missed })}
        </Txt>
      </Txt>
    </Card>
  );
}

function More() {
  const { t } = useI18n();
  return (
    <View style={{ gap: space.sm }}>
      <MenuRow testID="link-shortages" icon="package-variant-closed" label={t('allShortages')} onPress={() => router.push('/shortages')} />
      <MenuRow testID="link-compare" icon="compare-horizontal" label={t('comparePhotos')} hint={t('comparePhotosHint')} onPress={() => router.push('/compare')} />
      <MenuRow testID="link-alarms" icon="alarm-light-outline" label={t('alarms')} onPress={() => router.push('/alarms')} />
      <MenuRow testID="link-settings" icon="cog-outline" label={t('settings')} hint={`${t('openingHours')} · ${t('tempRanges')}`} onPress={() => router.push('/settings')} />
      <MenuRow testID="link-groups" icon="forum-outline" label={t('groups')} onPress={() => router.push('/groups')} />
    </View>
  );
}
