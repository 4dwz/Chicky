import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useRepo } from '../../data/RepoProvider';
import { useI18n } from '../../i18n';
import { countViews, percentages } from '../../data/rules/engine';
import { ChecklistKind, TaskTemplate } from '../../data/types';
import { DayCell, PhotoItem } from '../../data/repository';
import { PhotoGrid, PhotoViewer } from '../../ui/photos';
import {
  Button,
  Card,
  EmptyState,
  Header,
  Icon,
  IconName,
  Pill,
  Row,
  Screen,
  SectionTitle,
  Segmented,
  SkeletonList,
  Toast,
  Txt,
} from '../../ui/components';
import { colors, space } from '../../ui/theme';
import { useCatalog, useLabels } from '../../ui/labels';
import { CountsCard } from '../../ui/branchParts';
import { RequirementIcons, TaskLine } from '../../ui/tasks';
import { addDays, daysInMonth, formatDate, formatHhmm, monthName, weekday, WEEKDAYS_SHORT_AR, WEEKDAYS_SHORT_EN } from '../../lib/time';

type Tab = 'overview' | 'photos' | 'calendar' | 'checklists';

export default function BranchScreen() {
  const params = useLocalSearchParams<{ id: string; tab?: Tab; section?: string }>();
  const { user } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [tab, setTab] = useState<Tab>(params.tab ?? 'overview');
  const branch = L.branchById(params.id);
  const isOwner = user?.role === 'owner';

  const options: { value: Tab; label: string }[] = [
    { value: 'overview', label: t('overview') },
    { value: 'photos', label: t('photos') },
    { value: 'calendar', label: t('calendar') },
  ];
  if (isOwner) options.push({ value: 'checklists', label: t('checklists') });

  return (
    <Screen testID="branch-screen" header={<Header back title={branch ? L.branchBrands(branch) : ' '} subtitle={branch ? L.branchLocation(branch) : undefined} />}>
      <Segmented value={tab} onChange={setTab} options={options} />
      <View style={{ marginTop: space.md }}>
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
      </View>
    </Screen>
  );
}

function Overview({ branchId, focusSection }: { branchId: string; focusSection?: string }) {
  const { user, now } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const day = useQuery((r) => (user ? r.getBranchDay(user.id, branchId) : Promise.resolve([])), [user?.id, branchId], { live: true });
  const report = useQuery((r) => (user ? r.getDailyReport(user.id, branchId) : Promise.resolve([])), [user?.id, branchId], { live: true });
  const onShift = useQuery((r) => (user ? r.getOnShift(user.id, branchId) : Promise.resolve({} as Record<string, string[]>)), [user?.id, branchId], { live: true });
  if (day.error) return <Toast tone="accent" text={t('notAllowed')} />;
  if (day.loading) return <SkeletonList />;
  const views = (day.data ?? []).filter((v) => v.dueAt <= now || v.completion);
  const branch = L.branchById(branchId);
  return (
    <View style={{ gap: space.md }}>
      <CountsCard title={t('todayAtBranch')} counts={countViews(views)} />
      <Button testID="branch-report" icon="file-document-outline" label={t('dailyReport')} onPress={() => router.push({ pathname: '/report', params: { branchId } })} />
      <SectionTitle title={t('liveTasks')} />
      {(branch?.sectionIds ?? []).map((sid) => {
        const mine = views.filter((v) => v.sectionId === sid);
        const focus = focusSection === sid;
        const problems = focus ? mine : mine.filter((v) => v.status !== 'on_time');
        const okCount = mine.filter((v) => v.status === 'on_time').length;
        const staff = onShift.data?.[sid] ?? [];
        return (
          <Card key={sid} style={{ gap: 4, borderColor: focus ? colors.primary : colors.border }} testID={`overview-${sid}`}>
            <Row gap={space.sm}>
              <Icon name={L.sectionIcon(sid) as IconName} color={colors.primary} />
              <Txt weight="bold" style={{ flex: 1 }}>
                {L.sectionName(sid)}
              </Txt>
              <Pill tone="primary" label={t('onTimeN', { n: okCount })} />
            </Row>
            <Txt size="sm" color={colors.muted}>
              {t('onShiftNow')}: {staff.length ? staff.map((id) => L.userName(id)).join('، ') : t('nobody')}
            </Txt>
            {problems.slice(-8).map((v) => (
              <TaskLine key={v.key} view={v} catalog={catalog.data} />
            ))}
          </Card>
        );
      })}
      <SectionTitle title={t('employees')} />
      <Card style={{ gap: space.sm }}>
        {(report.data ?? []).map((row) => (
          <Row key={row.employee.id} gap={space.sm}>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">{L.userName(row.employee.id)}</Txt>
              <Txt size="xs" color={colors.muted}>
                {L.sectionName(row.employee.sectionId)}
              </Txt>
            </View>
            <Txt size="sm" color={row.counts.missed + row.counts.late ? colors.danger : colors.primary}>
              {row.counts.onTime} / {row.counts.late} / {row.counts.missed}
            </Txt>
          </Row>
        ))}
        <Txt size="xs" color={colors.faint}>
          {t('onTime')} / {t('late')} / {t('missed')}
        </Txt>
      </Card>
    </View>
  );
}

function Photos({ branchId }: { branchId: string }) {
  const { user } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const [which, setWhich] = useState<'today' | 'yesterday'>('today');
  const date = catalog.data ? (which === 'today' ? catalog.data.today : addDays(catalog.data.today, -1)) : '';
  const photos = useQuery((r) => (user && date ? r.getPhotos(user.id, branchId, date) : Promise.resolve([])), [user?.id, branchId, date]);
  const [open, setOpen] = useState<PhotoItem | null>(null);
  return (
    <View style={{ gap: space.md }}>
      <Segmented
        value={which}
        onChange={setWhich}
        options={[
          { value: 'today', label: t('today') },
          { value: 'yesterday', label: t('yesterday') },
        ]}
      />
      {photos.loading ? <SkeletonList rows={2} /> : null}
      {!photos.loading && (photos.data ?? []).length === 0 ? <EmptyState text={t('noPhoto')} icon="image-off-outline" /> : null}
      <PhotoGrid items={photos.data ?? []} onOpen={setOpen} />
      <PhotoViewer item={open} onClose={() => setOpen(null)} />
    </View>
  );
}

function cellColor(pct: number) {
  if (pct >= 90) return { bg: colors.primary, fg: '#fff' };
  if (pct >= 75) return { bg: colors.primarySoft, fg: colors.primaryDark };
  return { bg: colors.accentSoft, fg: '#7A5208' };
}

function Calendar({ branchId }: { branchId: string }) {
  const { user } = useRepo();
  const { t, lang, dir } = useI18n();
  const cal = useQuery((r) => (user ? r.getCalendar(user.id, branchId) : Promise.resolve([] as DayCell[])), [user?.id, branchId]);
  const catalog = useCatalog();
  const today = catalog.data?.today ?? '';
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);
  const cells = useMemo(() => new Map((cal.data ?? []).map((c) => [c.date, c])), [cal.data]);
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
        <Pressable onPress={() => shift(-1)} hitSlop={10} testID="cal-prev" style={{ padding: space.sm }}>
          <Icon name={dir.isRTL ? 'chevron-right' : 'chevron-left'} size={28} />
        </Pressable>
        <Txt size="lg" weight="bold">
          {monthName(first, lang)}
        </Txt>
        <Pressable onPress={() => shift(1)} hitSlop={10} testID="cal-next" style={{ padding: space.sm }}>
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
                    style={{ borderRadius: 4, backgroundColor: col.bg, paddingVertical: 4, borderWidth: d === today || d === selected ? 2 : 0, borderColor: colors.text, minHeight: 46, justifyContent: 'center' }}
                  >
                    <Txt size="xs" align="center" color={col.fg} weight="semibold">
                      {Number(d.slice(8))}
                    </Txt>
                    {c ? (
                      <Txt size="xs" align="center" color={col.fg}>
                        {pct}%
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
              {['≥ 90%', '75–89%', '< 75%'][i]}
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
  const { t, lang } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const list = useQuery((r) => (user ? r.listTemplates(user.id, branchId) : Promise.resolve([] as TaskTemplate[])), [user?.id, branchId]);
  if (list.loading) return <SkeletonList />;
  const edit = (id?: string) => router.push({ pathname: '/checklist', params: id ? { id, branchId } : { branchId } });
  return (
    <View style={{ gap: space.sm }}>
      <Button testID="add-task" icon="plus" label={t('addTask')} onPress={() => edit()} />
      {KINDS.map((k) => {
        const items = (list.data ?? []).filter((x) => x.kind === k);
        return (
          <View key={k} style={{ gap: space.sm }}>
            <SectionTitle title={t(`kind_${k}`)} right={<Txt size="sm" color={colors.muted}>{t('tasksCount', { n: items.length })}</Txt>} />
            {items.map((tpl) => (
              <Card key={tpl.id} testID={`tpl-${tpl.id.split('_').slice(1).join('_')}`} onPress={() => edit(tpl.id)} style={{ gap: 4, opacity: tpl.active ? 1 : 0.55 }}>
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
                      ? `${L.intervalLabel(tpl.intervalMin)} · ${formatHhmm(tpl.startTime ?? '00:00', lang)}–${formatHhmm(tpl.endTime ?? '00:00', lang)}`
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
