import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery, useRepo } from '../data/RepoProvider';
import { ltr, temp, useI18n } from '../i18n';
import { L10n, Settings } from '../data/types';
import { BottomTabs, Button, Card, Chip, ChipRow, EmptyState, ErrorState, Field, Header, Row, Screen, SectionTitle, SkeletonList, Stepper, Toast, Txt } from '../ui/components';
import { colors, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { Guard, useLeaveGuard } from '../ui/Guard';
import { useAction } from '../ui/useAction';
import { formatDate, dateKey, formatHhmm, hhmmToMin, minToHhmm } from '../lib/time';
import { StringKey } from '../i18n/strings';

type Tab = 'hours' | 'temps' | 'rules' | 'log';

/** Changes not saved yet, by branch, device and rule. */
interface Draft {
  hours: Record<string, { open: string; close: string }>;
  devices: Record<string, { min?: number; max?: number; fixSteps?: L10n }>;
  settings: Partial<Settings>;
}
const EMPTY: Draft = { hours: {}, devices: {}, settings: {} };

/** Owner settings: opening hours, temperature ranges, alarm rules, photo retention, change log. */
export default function SettingsScreen() {
  const { t } = useI18n();
  return (
    <Guard roles={['owner']} title={t('settings')}>
      <Form />
    </Guard>
  );
}

function Form() {
  const { repo, user } = useRepo();
  const { t, tl, lang, duration } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [tab, setTab] = useState<Tab>('hours');
  const [picked, setPicked] = useState<string>();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [saved, setSaved] = useState(false);
  const action = useAction();
  const dirty = [draft.hours, draft.devices, draft.settings].some((o) => Object.keys(o).length > 0);
  const guard = useLeaveGuard(dirty);

  if (!catalog.data) {
    return (
      <Screen header={<Header back title={t('settings')} />}>
        <SkeletonList />
      </Screen>
    );
  }
  const { branches, devices, settings } = catalog.data;
  const branchId = picked ?? branches[0]?.id;
  const s = { ...settings, ...draft.settings };
  const timeFmt = (m: number) => formatHhmm(minToHhmm(m), lang);
  const change = (fn: (d: Draft) => Draft) => {
    setSaved(false);
    setDraft(fn);
  };
  const setS = (patch: Partial<Settings>) => change((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  // One save for everything, so a long press on + is one line in the log and not twenty.
  const save = async () => {
    const ok = await action.run(async () => {
      // Each part leaves the draft once it is stored, so a retry never repeats it.
      for (const [id, h] of Object.entries(draft.hours)) {
        await repo.updateBranchHours(user!.id, id, h.open, h.close);
        setDraft((d) => ({ ...d, hours: omit(d.hours, id) }));
      }
      for (const [id, patch] of Object.entries(draft.devices)) {
        await repo.updateDevice(user!.id, id, patch);
        setDraft((d) => ({ ...d, devices: omit(d.devices, id) }));
      }
      if (Object.keys(draft.settings).length > 0) {
        await repo.updateSettings(user!.id, draft.settings);
        setDraft((d) => ({ ...d, settings: {} }));
      }
    });
    setSaved(ok);
  };

  const ruleRow = (key: StringKey, field: keyof Settings) => (
    <View key={field} style={{ paddingVertical: space.sm, gap: space.xs }}>
      <Txt weight="medium">{t(key)}</Txt>
      <Stepper testID={`rule-${field}`} label={t(key)} value={s[field]} min={1} max={60} onChange={(v) => setS({ [field]: v })} format={duration} />
    </View>
  );

  return (
    <Screen
      testID="settings-screen"
      header={<Header back onBack={guard.back} title={t('settings')} subtitle={t('editableNote')} />}
      footer={
        dirty || saved ? (
          <View style={{ gap: space.sm }}>
            {action.error ? <Toast tone="accent" text={action.error} /> : null}
            {dirty ? <Button testID="save-settings" icon="content-save-outline" label={t('save')} loading={action.busy} onPress={save} /> : <Toast text={t('savedChanges')} />}
          </View>
        ) : undefined
      }
      tabs={
        <BottomTabs<Tab>
          value={tab}
          onChange={(v) => {
            setTab(v);
            setSaved(false);
          }}
          items={[
            { value: 'hours', label: t('hoursTab'), icon: 'clock-outline' },
            { value: 'temps', label: t('tempsTab'), icon: 'thermometer' },
            { value: 'rules', label: t('rulesTab'), icon: 'bell-cog-outline' },
            { value: 'log', label: t('logTab'), icon: 'history' },
          ]}
        />
      }
    >
      {guard.sheet}
      {tab === 'hours' ? (
        <View style={{ gap: space.sm }}>
          <SectionTitle title={t('openingHours')} />
          {branches.map((b) => {
            const h = draft.hours[b.id] ?? { open: b.openTime, close: b.closeTime };
            const set = (patch: Partial<typeof h>) => change((d) => ({ ...d, hours: { ...d.hours, [b.id]: { ...h, ...patch } } }));
            return (
              <Card key={b.id} style={{ gap: space.sm }} testID={`hours-${b.id}`}>
                <Txt size="lg" weight="bold">
                  {L.branchShort(b)}
                </Txt>
                <Row justify="space-between">
                  <Txt>{t('opens')}</Txt>
                  <Stepper testID={`open-${b.id}`} label={t('opens')} value={hhmmToMin(h.open)} step={30} min={0} max={1410} format={timeFmt} onChange={(v) => set({ open: minToHhmm(v) })} />
                </Row>
                <Row justify="space-between">
                  <Txt>{t('closes')}</Txt>
                  <Stepper testID={`close-${b.id}`} label={t('closes')} value={hhmmToMin(h.close)} step={30} min={0} max={1410} format={timeFmt} onChange={(v) => set({ close: minToHhmm(v) })} />
                </Row>
              </Card>
            );
          })}
        </View>
      ) : tab === 'temps' ? (
        <View style={{ gap: space.sm }}>
          <SectionTitle title={t('tempRanges')} />
          <ChipRow>
            {branches.map((b) => (
              <Chip key={b.id} testID={`temp-branch-${b.id}`} label={L.branchShort(b)} active={branchId === b.id} onPress={() => setPicked(b.id)} />
            ))}
          </ChipRow>
          {devices
            .filter((d) => d.branchId === branchId)
            .map((device) => {
              const d = { ...device, ...draft.devices[device.id] };
              const step = device.kind === 'fryer' ? 5 : 0.5;
              const set = (patch: Draft['devices'][string]) => change((x) => ({ ...x, devices: { ...x.devices, [device.id]: { ...x.devices[device.id], ...patch } } }));
              return (
                <Card key={device.id} style={{ gap: space.sm }} testID={`device-${device.id}`}>
                  <Txt size="lg" weight="bold">
                    {tl(device.name)} · {L.sectionName(device.sectionId)}
                  </Txt>
                  <Row justify="space-between">
                    <Txt>{t('min')}</Txt>
                    <Stepper testID={`min-${device.id}`} label={t('min')} value={d.min} step={step} max={d.max - step} onChange={(v) => set({ min: v })} format={temp} />
                  </Row>
                  <Row justify="space-between">
                    <Txt>{t('max')}</Txt>
                    <Stepper testID={`max-${device.id}`} label={t('max')} value={d.max} step={step} min={d.min + step} onChange={(v) => set({ max: v })} format={temp} />
                  </Row>
                  <Field testID={`fix-${device.id}`} label={t('fixSteps')} multiline value={d.fixSteps[lang]} onChangeText={(v) => set({ fixSteps: { ...d.fixSteps, [lang]: v } })} />
                </Card>
              );
            })}
        </View>
      ) : tab === 'rules' ? (
        <View>
          <SectionTitle title={t('alarmRules')} />
          <Card>
            {ruleRow('graceMin', 'onTimeGraceMin')}
            {ruleRow('repeatMin', 'employeeRepeatMin')}
            {ruleRow('managerMin', 'managerAfterMin')}
            {ruleRow('shortManagerMin', 'shortTaskManagerAfterMin')}
          </Card>
          <SectionTitle title={t('photoRetention')} />
          <ChipRow>
            {[30, 60, 90, 180].map((n) => (
              <Chip key={n} testID={`retention-${n}`} label={`${ltr(String(n))} ${t('days')}`} active={s.photoRetentionDays === n} onPress={() => setS({ photoRetentionDays: n })} />
            ))}
          </ChipRow>
        </View>
      ) : (
        <Log />
      )}
    </Screen>
  );
}

function omit<T>(o: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));
}

function Log() {
  const { user, now } = useRepo();
  const { t, tl, lang } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const audit = useQuery((r) => r.getAudit(user!.id), [user?.id]);
  const list = (audit.data ?? []).slice(0, 50);
  return (
    <View>
      <SectionTitle title={t('changeLog')} />
      {audit.error ? (
        <ErrorState error={audit.error} onRetry={audit.reload} />
      ) : audit.loading ? (
        <SkeletonList rows={3} />
      ) : list.length === 0 ? (
        <EmptyState icon="history" text={t('noChanges')} />
      ) : (
        <Card style={{ paddingVertical: 0 }}>
          {list.map((a, i) => (
            <View key={a.id} style={{ borderBottomWidth: i === list.length - 1 ? 0 : 1, borderBottomColor: colors.border, paddingVertical: space.sm }}>
              <Txt size="sm" weight="medium">
                {tl(a.detail)}
              </Txt>
              <Txt size="xs" color={colors.muted}>
                {L.userName(a.userId)} · {dateKey(a.at) === dateKey(now) ? '' : `${formatDate(dateKey(a.at), lang)} `}
                {L.clock(a.at)}
              </Txt>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}
