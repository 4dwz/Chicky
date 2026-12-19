import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Device, Settings } from '../data/types';
import { Card, Header, Row, Screen, SectionTitle, SkeletonList, Stepper, Toast, Txt } from '../ui/components';
import { colors, fonts, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { formatDate, dateKey, formatHhmm, hhmmToMin, minToHhmm } from '../lib/time';
import { StringKey } from '../i18n/strings';

/** Owner settings: opening hours, temperature ranges, alarm rules, photo retention, change log. */
export default function SettingsScreen() {
  const { repo, user, now } = useRepo();
  const { t, tl, lang, dir } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const audit = useQuery((r) => (user?.role === 'owner' ? r.getAudit(user.id) : Promise.resolve([])), [user?.id]);
  const [branchId, setBranchId] = useState('khalda-top');

  if (user && user.role !== 'owner') {
    return (
      <Screen header={<Header back title={t('settings')} />}>
        <Toast tone="accent" text={t('notAllowed')} />
      </Screen>
    );
  }
  if (!catalog.data || !user) {
    return (
      <Screen header={<Header back title={t('settings')} />}>
        <SkeletonList />
      </Screen>
    );
  }
  const s = catalog.data.settings;
  const timeFmt = (m: number) => formatHhmm(minToHhmm(m), lang);
  const setS = (patch: Partial<Settings>) => repo.updateSettings(user.id, patch);
  const chip = (active: boolean) => ({
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius,
    borderWidth: 1.5,
    borderColor: active ? colors.primary : colors.border,
    backgroundColor: active ? colors.primarySoft : colors.surface,
  });
  const ruleRow = (key: StringKey, field: keyof Settings) => (
    <Row key={field} justify="space-between" style={{ paddingVertical: space.xs }}>
      <Txt size="sm" weight="medium" style={{ flex: 1 }}>
        {t(key)}
      </Txt>
      <Stepper testID={`rule-${field}`} value={s[field]} min={1} max={60} onChange={(v) => setS({ [field]: v })} format={(v) => `${v} ${t('minutes')}`} />
    </Row>
  );

  return (
    <Screen testID="settings-screen" header={<Header back title={t('settings')} subtitle={t('editableNote')} />}>
      <SectionTitle title={t('openingHours')} />
      <View style={{ gap: space.sm }}>
        {catalog.data.branches.map((b) => (
          <Card key={b.id} style={{ gap: space.sm }} testID={`hours-${b.id}`}>
            <Txt weight="bold">{L.branchFull(b)}</Txt>
            <Row justify="space-between">
              <Txt>{t('opens')}</Txt>
              <Stepper testID={`open-${b.id}`} value={hhmmToMin(b.openTime)} step={30} min={0} max={1410} format={timeFmt} onChange={(v) => repo.updateBranchHours(user.id, b.id, minToHhmm(v), b.closeTime)} />
            </Row>
            <Row justify="space-between">
              <Txt>{t('closes')}</Txt>
              <Stepper testID={`close-${b.id}`} value={hhmmToMin(b.closeTime)} step={30} min={0} max={1410} format={timeFmt} onChange={(v) => repo.updateBranchHours(user.id, b.id, b.openTime, minToHhmm(v))} />
            </Row>
          </Card>
        ))}
      </View>

      <SectionTitle title={t('tempRanges')} />
      <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm, marginBottom: space.sm }]}>
        {catalog.data.branches.map((b) => (
          <Pressable key={b.id} onPress={() => setBranchId(b.id)} style={chip(branchId === b.id)} testID={`temp-branch-${b.id}`}>
            <Txt size="sm" weight="semibold">
              {L.branchLocation(b)}
            </Txt>
          </Pressable>
        ))}
      </View>
      <View style={{ gap: space.sm }}>
        {catalog.data.devices
          .filter((d) => d.branchId === branchId)
          .map((d) => (
            <DeviceCard key={d.id} device={d} />
          ))}
      </View>

      <SectionTitle title={t('alarmRules')} />
      <Card style={{ gap: space.xs }}>
        {ruleRow('graceMin', 'onTimeGraceMin')}
        {ruleRow('repeatMin', 'employeeRepeatMin')}
        {ruleRow('managerMin', 'managerAfterMin')}
        {ruleRow('shortManagerMin', 'shortTaskManagerAfterMin')}
      </Card>

      <SectionTitle title={t('photoRetention')} />
      <Row gap={space.sm} wrap>
        {[30, 60, 90, 180].map((n) => (
          <Pressable key={n} testID={`retention-${n}`} onPress={() => setS({ photoRetentionDays: n })} style={chip(s.photoRetentionDays === n)}>
            <Txt weight="semibold">
              {n} {t('days')}
            </Txt>
          </Pressable>
        ))}
      </Row>

      <SectionTitle title={t('changeLog')} />
      <Card style={{ gap: space.sm }}>
        {(audit.data ?? []).length === 0 ? (
          <Txt color={colors.muted}>{t('noChanges')}</Txt>
        ) : (
          (audit.data ?? []).slice(0, 20).map((a) => (
            <View key={a.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.xs }}>
              <Txt size="sm" weight="medium">
                {tl(a.detail)}
              </Txt>
              <Txt size="xs" color={colors.muted}>
                {L.userName(a.userId)} · {dateKey(a.at) === dateKey(now) ? '' : formatDate(dateKey(a.at), lang) + ' '}
                {L.clock(a.at)}
              </Txt>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

function DeviceCard({ device }: { device: Device }) {
  const { repo, user } = useRepo();
  const { t, tl, lang, dir } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [fix, setFix] = useState(tl(device.fixSteps));
  if (!user) return null;
  const step = device.kind === 'fryer' ? 5 : 0.5;
  return (
    <Card style={{ gap: space.sm }} testID={`device-${device.id}`}>
      <Txt weight="bold">
        {tl(device.name)} · {L.sectionName(device.sectionId)}
      </Txt>
      <Row justify="space-between">
        <Txt>{t('min')}</Txt>
        <Stepper testID={`min-${device.id}`} value={device.min} step={step} max={device.max} onChange={(v) => repo.updateDevice(user.id, device.id, { min: v })} format={(v) => `${v} °C`} />
      </Row>
      <Row justify="space-between">
        <Txt>{t('max')}</Txt>
        <Stepper testID={`max-${device.id}`} value={device.max} step={step} min={device.min} onChange={(v) => repo.updateDevice(user.id, device.id, { max: v })} format={(v) => `${v} °C`} />
      </Row>
      <Txt size="sm" weight="semibold">
        {t('fixSteps')}
      </Txt>
      <TextInput
        multiline
        value={fix}
        onChangeText={setFix}
        onBlur={() => repo.updateDevice(user.id, device.id, { fixSteps: { ...device.fixSteps, [lang]: fix } })}
        style={[dir.textStart, { fontFamily: fonts.regular, fontSize: 15, minHeight: 70, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius, padding: space.sm, color: colors.text, textAlignVertical: 'top' }]}
      />
    </Card>
  );
}
