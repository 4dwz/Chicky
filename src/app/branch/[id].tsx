import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useRepo } from '../../data/RepoProvider';
import { ltr, useI18n } from '../../i18n';
import { countViews, percentages } from '../../data/rules/engine';
import { ChecklistKind } from '../../data/types';
import { PhotoItem } from '../../data/repository';
import { PhotoGrid, PhotoViewer } from '../../ui/photos';
import { BottomTabs, Button, Card, Chip, ChipRow, EmptyState, ErrorState, Header, Icon, IconName, Pill, Row, Screen, SectionTitle, Segmented, SkeletonList, TabItem, Txt } from '../../ui/components';
import { colors, space, TAP } from '../../ui/theme';
import { useCatalog, useLabels } from '../../ui/labels';
import { CountsCard } from '../../ui/branchParts';
import { Guard } from '../../ui/Guard';
import { RequirementIcons, TaskLine } from '../../ui/tasks';
import { addDays, daysInMonth, formatDate, formatHhmm, monthName, weekday, WEEKDAYS_SHORT_AR, WEEKDAYS_SHORT_EN } from '../../lib/time';

type Tab = 'overview' | 'photos' | 'calendar' | 'checklists';

export default function BranchScreen() {
  const { t } = useI18n();
  return (
    <Guard roles={['owner', 'manager']} title={t('branchLabel')}>
      <BranchTabs />
    </Guard>
  );
}

function BranchTabs() {
  const params = useLocalSearchParams<{ id: string; tab?: Tab; section?: string }>();
  const { user } = useRepo();
  const { t, tl } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const branch = L.branchById(params.id);
  const items: TabItem<Tab>[] = [
    { value: 'overview', label: t('overview'), icon: 'view-dashboard-outline' },
    { value: 'photos', label: t('photos'), icon: 'image-multiple-outline' },
    { value: 'calendar', label: t('calendar'), icon: 'calendar-month-outline' },
  ];
  if (user?.role === 'owner') items.push({ value: 'checklists', label: t('checklists'), icon: 'format-list-checks' });
  const [picked, setTab] = useState<Tab | undefined>(params.tab);
  // A link can ask for a tab this person does not have.
  const tab = items.find((i) => i.value === picked)?.value ?? 'overview';

  if (catalog.data && !branch) {
    return (
      <Screen testID="branch-screen" header={<Header back title={t('branchLabel')} />}>
        <EmptyState icon="store-remove-outline" text={t('errNotFound')} />
        <Button testID="go-home" label={t('goHome')} onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  return (
    <Screen
      testID="branch-screen"
      header={<Header back title={branch ? L.branchShort(branch) : ' '} subtitle={branch ? [L.branchBrands(branch), tl(branch.landmark)].filter(Boolean).join(' · ') : ' '} />}
      tabs={<BottomTabs value={tab} onChange={setTab} items={items} />}
      footer={
        tab === 'overview' ? (
          <Button testID="branch-report" icon="file-document-outline" label={t('dailyReport')} onPress={() => router.push({ pathname: '/report', params: { branchId: params.id } })} />
        ) : tab === 'checklists' ? (
          <Button testID="add-task" icon="plus" label={t('addTask')} onPress={() => router.push({ pathname: '/checklist', params: { branchId: params.id } })} />
        ) : undefined
      }
    >
      {!catalog.data ? (
        <SkeletonList />
      ) : tab === 'overview' ? (
        <Overview branchId={params.id} focusSection={params.section} />
      ) : tab === 'photos' ? (
        <Photos branchId={params.id} />
      ) : tab === 'calendar' ? (
        <Calendar branchId={params.id} />
      ) : (
        <Checklists branchId={params.id} />
      )}
    </Screen>
  );
}

function Overview({ branchId, focusSection }: { branchId: string; focusSection?: string }) {
  const { user, now } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [only, setOnly] = useState<string | undefined>(focusSection);
  const day = useQuery((r) => r.getBranchDay(user!.id, branchId), [user?.id, branchId], { live: true });
  const report = useQuery((r) => r.getDailyReport(user!.id, branchId), [user?.id, branchId], { live: true });
  const onShift = useQuery((r) => r.getOnShift(user!.id, branchId), [user?.id, branchId], { live: true });
  if (day.error) return <ErrorState error={day.error} onRetry={day.reload} />;
  if (day.loading) return <SkeletonList />;
  const views = (day.data ?? []).filter((v) => v.dueAt <= now || v.completion);
  const sections = L.branchById(branchId)?.sectionIds ?? [];
  const chosen = only && sections.includes(only) ? only : undefined;
  const staff = (report.data ?? []).filter((row) => row.employee && (!chosen || row.employee.sectionId === chosen));
  const scoped = chosen ? views.filter((v) => v.sectionId === chosen) : views;
  return (
    <View style={{ gap: space.md }}>
      <CountsCard title={chosen ? L.sectionName(chosen) : t('todayAtBranch')} counts={countViews(scoped)} />
      <ChipRow>
        <Chip testID="section-all" label={t('allBranches')} active={!chosen} onPress={() => setOnly(undefined)} />
        {sections.map((sid) => (
          <Chip key={sid} testID={`section-chip-${sid}`} label={L.sectionName(sid)} active={chosen === sid} onPress={() => setOnly(sid)} />
        ))}
      </ChipRow>
      {(chosen ? [chosen] : sections).map((sid) => {
        const mine = views.filter((v) => v.sectionId === sid);
        // All sections: only what needs a look. One section: everything it did today.
        const lines = chosen ? mine : mine.filter((v) => v.status !== 'on_time').slice(-6);
        const names = (onShift.data?.[sid] ?? []).map((id) => L.userName(id));
        return (
          <Card key={sid} style={{ gap: 4 }} testID={`overview-${sid}`}>
            <Row gap={space.sm}>
              <Icon name={L.sectionIcon(sid) as IconName} color={colors.primary} />
              <Txt size="lg" weight="bold" style={{ flex: 1 }}>
                {L.sectionName(sid)}
              </Txt>
              <Pill tone="primary" label={t('onTimeN', { n: mine.filter((v) => v.status === 'on_time').length })} />
            </Row>
            <Txt size="sm" color={colors.muted}>
              {t('onShiftNow')}: {names.join('، ') || t('nobody')}
            </Txt>
            {lines.map((v, i) => (
              <TaskLine key={v.key} view={v} catalog={catalog.data} last={i === lines.length - 1} />
            ))}
          </Card>
        );
      })}
      {staff.length > 0 ? (
        <>
          <SectionTitle title={t('employees')} />
          <Card style={{ paddingVertical: 0 }}>
            {staff.map((row, i) => (
              <View key={row.employee!.id} style={{ paddingVertical: space.sm, borderBottomWidth: i === staff.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
                <Txt weight="semibold">
                  {L.userName(row.employee!.id)} · {L.sectionName(row.employee!.sectionId)}
                </Txt>
                <Txt size="sm" weight="medium" color={row.counts.missed + row.counts.late > 0 ? colors.danger : colors.muted}>
                  {t('onTimeN', { n: row.counts.onTime })} · {t('lateN', { n: row.counts.late })} · {t('missedN', { n: row.counts.missed })}
                </Txt>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </View>
  );
}

function Photos({ branchId }: { branchId: string }) {
  const { user } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const [which, setWhich] = useState<'today' | 'yesterday'>('today');
  const date = catalog.data ? (which === 'today' ? catalog.data.today : addDays(catalog.data.today, -1)) : '';
  const photos = useQuery((r) => r.getPhotos(user!.id, branchId, date), [user?.id, branchId, date], { enabled: !!date });
  const [open, setOpen] = useState<PhotoItem | null>(null);
  return (
    <View style={{ gap: space.md }}>
      <Segmented
        testPrefix="photo-day"
        value={which}
        onChange={setWhich}
        options={[
          { value: 'today', label: t('today') },
          { value: 'yesterday', label: t('yesterday') },
        ]}
      />
      {photos.error ? <ErrorState error={photos.error} onRetry={photos.reload} /> : photos.loading ? <SkeletonList rows={2} /> : null}
      {!photos.loading && !photos.error && (photos.data ?? []).length === 0 ? <EmptyState text={t('noPhoto')} icon="image-off-outline" /> : null}
      <PhotoGrid key={date} items={photos.data ?? []} onOpen={setOpen} />
      <PhotoViewer item={open} onClose={() => setOpen(null)} />
    </View>
  );
}

function cellColor(pct: number) {
  if (pct >= 90) return { bg: colors.primary, fg: '#fff' };
  if (pct >= 75) return { bg: colors.primarySoft, fg: colors.primaryDark };
  return { bg: colors.accentSoft, fg: colors.accentText };
}

function Calendar({ branchId }: { branchId: string }) {
  const { user } = useRepo();
  const { t, lang, dir } = useI18n();
  const cal = useQuery((r) => r.getCalendar(user!.id, branchId), [user?.id, branchId]);
  const catalog = useCatalog();
  const today = catalog.data?.today ?? '';
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);
  const cells = useMemo(() => new Map((cal.data ?? []).map((c) => [c.date, c])), [cal.data]);
  if (cal.error) return <ErrorState error={cal.error} onRetry={cal.reload} />;
  if (cal.loading || !today) return <SkeletonList rows={2} />;
  const m = month || today.slice(0, 7);
  const first = `${m}-01`;
  const count = daysInMonth(first);
  const lead = weekday(first);
  const days: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`)];
  const shift = (delta: number) => {
    const [y, mo] = m.split('-').map(Number);
    const d = new Date(Date.UTC(y, mo - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
    setSelected(null);
  };
  const sel = selected ? cells.get(selected) : undefined;
  const names = lang === 'ar' ? WEEKDAYS_SHORT_AR : WEEKDAYS_SHORT_EN;
  return (
    <View style={{ gap: space.md }}>
      <Row justify="space-between">
        <Pressable onPress={() => shift(-1)} hitSlop={10} testID="cal-prev" accessibilityRole="button" style={{ width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={dir.isRTL ? 'chevron-right' : 'chevron-left'} size={28} />
        </Pressable>
        <Txt size="lg" weight="bold">
          {monthName(first, lang)}
        </Txt>
        <Pressable onPress={() => shift(1)} hitSlop={10} testID="cal-next" accessibilityRole="button" style={{ width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={dir.isRTL ? 'chevron-left' : 'chevron-right'} size={28} />
        </Pressable>
      </Row>
      <Card style={{ padding: space.sm }} testID="calendar">
        <View style={[dir.row, { flexWrap: 'wrap' }]}>
          {names.map((n) => (
            <View key={n} style={{ width: `${100 / 7}%`, paddingVertical: 4 }}>
              <Txt size="xs" color={colors.muted} align="center">
                {n}
              </Txt>
            </View>
          ))}
          {days.map((d, i) => {
            const c = d ? cells.get(d) : undefined;
            const pct = c ? percentages(c.counts).onTime : 0;
            const col = c ? cellColor(pct) : { bg: 'transparent', fg: colors.faint };
            return (
              <View key={i} style={{ width: `${100 / 7}%`, padding: 2 }}>
                {d ? (
                  <Pressable
                    testID={`cal-${d}`}
                    disabled={!c}
                    onPress={() => setSelected(d)}
                    style={{ borderRadius: 4, backgroundColor: col.bg, paddingVertical: 4, borderWidth: d === today || d === selected ? 2 : 0, borderColor: colors.text, minHeight: 50, justifyContent: 'center' }}
                  >
                    <Txt size="xs" align="center" color={col.fg} weight="semibold">
                      {Number(d.slice(8))}
                    </Txt>
                    {c ? (
                      <Txt size="xs" align="center" color={col.fg} style={{ fontSize: 13, lineHeight: 18 }}>
                        {ltr(`${pct}%`)}
                      </Txt>
                    ) : null}
                    {c && c.counts.missed > 0 ? <View style={{ position: 'absolute', top: 3, right: 3, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger }} /> : null}
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      </Card>
      <Row gap={space.md} justify="center" wrap>
        {[95, 80, 60].map((p, i) => (
          <Row key={p} gap={4}>
            <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: cellColor(p).bg, borderWidth: 1, borderColor: colors.border }} />
            <Txt size="xs" color={colors.muted}>
              {ltr(['90-100%', '75-89%', '0-74%'][i])}
            </Txt>
          </Row>
        ))}
        <Row gap={4}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger }} />
          <Txt size="xs" color={colors.muted}>
            {t('missed')}
          </Txt>
        </Row>
      </Row>
      {sel ? (
        <View testID="cal-detail">
          <Txt weight="bold" style={{ marginBottom: space.sm }}>
            {formatDate(sel.date, lang)}
          </Txt>
          <CountsCard counts={sel.counts} />
        </View>
      ) : (
        <Txt size="sm" color={colors.muted} align="center">
          {t('onTimeShare')}
        </Txt>
      )}
    </View>
  );
}

const KINDS: ChecklistKind[] = ['opening', 'recurring', 'closing'];

function Checklists({ branchId }: { branchId: string }) {
  const { user } = useRepo();
  const { t, lang, count } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const list = useQuery((r) => r.listTemplates(user!.id, branchId), [user?.id, branchId]);
  if (list.error) return <ErrorState error={list.error} onRetry={list.reload} />;
  if (list.loading) return <SkeletonList />;
  const edit = (id: string) => router.push({ pathname: '/checklist', params: { id, branchId } });
  return (
    <View style={{ gap: space.sm }}>
      {KINDS.map((k) => {
        const items = (list.data ?? []).filter((x) => x.kind === k);
        return (
          <View key={k} style={{ gap: space.sm }}>
            <SectionTitle title={t(`kind_${k}`)} right={<Txt size="sm" color={colors.muted}>{count(items.length, 'task')}</Txt>} />
            {items.map((tpl) => (
              <Card key={tpl.id} testID={`tpl-${tpl.id.split('_').slice(1).join('_')}`} onPress={() => edit(tpl.id)} style={{ gap: 4, backgroundColor: tpl.active ? colors.surface : colors.neutralSoft }}>
                <Row gap={space.sm} align="flex-start">
                  <Txt weight="semibold" style={{ flex: 1 }}>
                    {L.taskName(tpl)}
                  </Txt>
                  <RequirementIcons template={tpl} />
                </Row>
                <Row gap={space.sm} wrap>
                  <Pill label={L.sectionName(tpl.sectionId)} />
                  <Txt size="sm" color={colors.muted}>
                    {tpl.kind === 'recurring'
                      ? `${L.intervalLabel(tpl.intervalMin)} · ${t('from')} ${formatHhmm(tpl.startTime ?? '00:00', lang)} ${t('to')} ${formatHhmm(tpl.endTime ?? '00:00', lang)}`
                      : formatHhmm(tpl.time ?? '00:00', lang)}
                  </Txt>
                  {!tpl.active ? <Pill label={t('inactive')} /> : null}
                </Row>
              </Card>
            ))}
          </View>
        );
      })}
    </View>
  );
}
