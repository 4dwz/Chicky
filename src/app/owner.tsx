import React, { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { BranchSummary } from '../data/types';
import { Card, Header, Icon, IconName, Pill, Row, Screen, SectionTitle, Segmented, SkeletonList, Txt } from '../ui/components';
import { colors, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';

export default function OwnerHome() {
  const { repo, user, ready } = useRepo();
  const { t, dir } = useI18n();
  const [range, setRange] = useState<'today' | '30d'>('today');
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const summaries = useQuery((r) => (user ? r.getBranchSummaries(user.id, range) : Promise.resolve([] as BranchSummary[])), [user?.id, range], { live: true });

  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && user.role !== 'owner') return <Redirect href="/" />;

  const list = summaries.data ?? [];
  const weakest = list.length ? [...list].sort((a, b) => a.pct.onTime - b.pct.onTime)[0].branch.id : undefined;
  const open = (id: string) => router.push({ pathname: '/branch/[id]', params: { id } });

  const link = (icon: IconName, label: string, path: string, testID: string) => (
    <Card key={testID} testID={testID} onPress={() => router.push(path as never)} style={{ flexGrow: 1, flexBasis: '45%', alignItems: 'center', gap: space.sm, paddingVertical: space.lg }}>
      <Icon name={icon} size={30} color={colors.primary} />
      <Txt weight="semibold" align="center">
        {label}
      </Txt>
    </Card>
  );

  return (
    <Screen
      testID="owner-home"
      header={
        <Header
          title={t('role_owner')}
          subtitle={t('ownerHint')}
          onSwitchUser={async () => {
            await repo.logout();
            router.replace('/login');
          }}
        />
      }
    >
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: 'today', label: t('today') },
          { value: '30d', label: t('last30') },
        ]}
      />
      <SectionTitle title={t('compareBranches')} />
      {summaries.loading || !catalog.data ? (
        <SkeletonList rows={2} />
      ) : (
        <>
          <View style={[dir.row, { gap: space.sm }]} testID="branch-compare">
            {list.map((s) => (
              <BranchColumn key={s.branch.id} s={s} weakest={s.branch.id === weakest} onPress={() => open(s.branch.id)} />
            ))}
          </View>
          <Row gap={space.md} style={{ marginTop: space.sm }} justify="center">
            <Legend color={colors.primary} label={t('onTime')} />
            <Legend color="#E58A80" label={t('late')} />
            <Legend color={colors.danger} label={t('missed')} />
          </Row>

          <SectionTitle title={t('branches')} right={<Txt size="sm" color={colors.muted}>{t('tapBranch')}</Txt>} />
          <View style={{ gap: space.sm }}>
            {list.map((s) => (
              <Card key={s.branch.id} testID={`branch-row-${s.branch.id}`} onPress={() => open(s.branch.id)} style={{ gap: 4, borderColor: s.branch.id === weakest ? colors.accent : colors.border, borderWidth: s.branch.id === weakest ? 1.5 : 1 }}>
                <Row gap={space.sm}>
                  <View style={{ flex: 1 }}>
                    <Txt weight="bold">{L.branchBrands(s.branch)}</Txt>
                    <Txt size="sm" color={colors.muted}>
                      {L.branchLocation(s.branch)}
                    </Txt>
                  </View>
                  {s.branch.id === weakest ? <Pill tone="accent" solid label={t('weakest')} /> : null}
                  <Icon name={dir.forwardIcon} color={colors.faint} />
                </Row>
                <Txt size="sm" color={s.counts.missed > 0 ? colors.danger : colors.muted}>
                  {t('onTimeN', { n: s.counts.onTime })} · {t('lateN', { n: s.counts.late })} · {t('missedN', { n: s.counts.missed })}
                </Txt>
              </Card>
            ))}
          </View>
        </>
      )}

      <SectionTitle title={t('overview')} />
      <Row gap={space.sm} wrap>
        {link('compare-horizontal', t('comparePhotos'), '/compare', 'link-compare')}
        {link('package-variant-closed', t('allShortages'), '/shortages', 'link-shortages')}
        {link('alarm-light-outline', t('alarms'), '/alarms', 'link-alarms')}
        {link('cog-outline', t('settings'), '/settings', 'link-settings')}
        {link('forum-outline', t('groups'), '/groups', 'link-groups')}
      </Row>
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Row gap={4}>
      <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: color }} />
      <Txt size="xs" color={colors.muted}>
        {label}
      </Txt>
    </Row>
  );
}

/** One branch as a vertical bar, so the four branches read side by side. */
function BranchColumn({ s, weakest, onPress }: { s: BranchSummary; weakest: boolean; onPress: () => void }) {
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const H = 150;
  return (
    <Card testID={`compare-${s.branch.id}`} onPress={onPress} style={{ flex: 1, padding: space.sm, gap: 6, alignItems: 'center', borderColor: weakest ? colors.accent : colors.border, borderWidth: weakest ? 2 : 1 }}>
      <Txt size="xs" weight="bold" align="center" numberOfLines={2} style={{ minHeight: 36 }}>
        {L.branchBrands(s.branch)}
      </Txt>
      <Txt size="xs" color={colors.muted} align="center" numberOfLines={2} style={{ minHeight: 34 }}>
        {L.branchLocation(s.branch)}
      </Txt>
      <Txt size="xl" weight="bold" color={weakest ? colors.danger : colors.primary} align="center">
        {s.pct.onTime}%
      </Txt>
      <View style={{ width: 34, height: H, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.neutralSoft, justifyContent: 'flex-end' }}>
        <View style={{ height: (H * s.pct.missed) / 100, backgroundColor: colors.danger }} />
        <View style={{ height: (H * s.pct.late) / 100, backgroundColor: '#E58A80' }} />
        <View style={{ height: (H * s.pct.onTime) / 100, backgroundColor: colors.primary }} />
      </View>
      <Txt size="xs" color={colors.danger} align="center">
        {t('late')} {s.pct.late}%
      </Txt>
      <Txt size="xs" color={colors.danger} align="center">
        {t('missed')} {s.pct.missed}%
      </Txt>
      {weakest ? <Pill tone="accent" solid label={t('weakest')} /> : <View style={{ height: 22 }} />}
    </Card>
  );
}
