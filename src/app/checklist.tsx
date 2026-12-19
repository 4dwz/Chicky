import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { ChecklistKind, TaskTemplate } from '../data/types';
import { TemplateInput } from '../data/repository';
import { Button, Card, Header, Icon, Row, Screen, SectionTitle, SkeletonList, Stepper, Toast, Txt } from '../ui/components';
import { colors, fonts, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { formatHhmm, hhmmToMin, minToHhmm } from '../lib/time';

const KINDS: ChecklistKind[] = ['opening', 'recurring', 'closing'];
const INTERVALS = [15, 30, 60, 120];

/** Owner edits or adds a checklist task. Employees see the change right away. */
export default function ChecklistEdit() {
  const { id, branchId } = useLocalSearchParams<{ id?: string; branchId: string }>();
  const { repo, user } = useRepo();
  const { t, tl, lang, dir } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const existing = useQuery(
    async (r) => (user && id ? (await r.listTemplates(user.id, branchId)).find((x) => x.id === id) ?? null : null),
    [user?.id, id, branchId],
  );
  const branch = L.branchById(branchId);
  // The form starts from the saved task (or a blank one) and keeps the owner's edits in `draft`.
  const base = useMemo<TemplateInput | null>(() => {
    if (existing.loading || !branch) return null;
    const e = existing.data as TaskTemplate | null | undefined;
    return e
      ? { ...e }
      : {
          branchId,
          sectionId: branch.sectionIds[0],
          kind: 'opening',
          name: { ar: '', en: '' },
          time: '10:30',
          requirePhoto: true,
          active: true,
        };
  }, [existing.loading, existing.data, branch, branchId]);
  const [draft, setDraft] = useState<TemplateInput | null>(null);
  const form = draft ?? base;
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  if (user && user.role !== 'owner') {
    return (
      <Screen header={<Header back title={t('editTask')} />}>
        <Toast tone="accent" text={t('notAllowed')} />
      </Screen>
    );
  }

  const set = (patch: Partial<TemplateInput>) =>
    setDraft((d) => {
      const cur = d ?? base;
      return cur ? { ...cur, ...patch } : d;
    });
  const devices = (catalog.data?.devices ?? []).filter((d) => d.branchId === branchId && d.sectionId === form?.sectionId);
  const valid = !!form && (form.name.ar.trim() || form.name.en.trim());

  const save = async () => {
    if (!user || !form) return;
    setSaving(true);
    const name = { ar: form.name.ar.trim() || form.name.en.trim(), en: form.name.en.trim() || form.name.ar.trim() };
    await repo.saveTemplate(user.id, { ...form, name });
    setSaving(false);
    setSaved(true);
    setTimeout(() => router.back(), 1200);
  };

  const chip = (active: boolean) => ({
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    borderRadius: radius,
    borderWidth: 1.5,
    borderColor: active ? colors.primary : colors.border,
    backgroundColor: active ? colors.primarySoft : colors.surface,
  });
  const input = [
    dir.textStart,
    { fontFamily: fonts.regular, fontSize: 17, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius, padding: space.md, color: colors.text },
  ];
  const timeFmt = (m: number) => formatHhmm(minToHhmm(m), lang);

  return (
    <Screen
      testID="checklist-edit"
      header={<Header back title={id ? t('editTask') : t('addTask')} subtitle={L.branchFull(branch)} />}
      footer={saved ? <Toast text={t('savedVisible')} /> : <Button testID="save-task" icon="content-save-outline" label={t('save')} disabled={!valid} loading={saving} onPress={save} />}
    >
      {!form || !catalog.data ? (
        <SkeletonList rows={3} />
      ) : (
        <View style={{ gap: space.sm }}>
          <Txt weight="semibold">{t('nameAr')}</Txt>
          <TextInput testID="name-ar" value={form.name.ar} onChangeText={(v) => set({ name: { ...form.name, ar: v } })} style={input} />
          <Txt weight="semibold">{t('nameEn')}</Txt>
          <TextInput testID="name-en" value={form.name.en} onChangeText={(v) => set({ name: { ...form.name, en: v } })} style={[input, { textAlign: 'left', writingDirection: 'ltr' }]} />

          <SectionTitle title={t('section')} />
          <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]}>
            {(branch?.sectionIds ?? []).map((sid) => (
              <Pressable key={sid} testID={`sec-${sid}`} onPress={() => set({ sectionId: sid, deviceId: undefined })} style={chip(form.sectionId === sid)}>
                <Txt weight="semibold">{L.sectionName(sid)}</Txt>
              </Pressable>
            ))}
          </View>

          <SectionTitle title={t('type')} />
          <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]}>
            {KINDS.map((k) => (
              <Pressable
                key={k}
                testID={`kind-${k}`}
                onPress={() =>
                  set(
                    k === 'recurring'
                      ? { kind: k, intervalMin: form.intervalMin ?? 120, startTime: form.startTime ?? '10:00', endTime: form.endTime ?? '22:00' }
                      : { kind: k, time: form.time ?? (k === 'opening' ? '10:30' : '23:15') },
                  )
                }
                style={chip(form.kind === k)}
              >
                <Txt weight="semibold">{t(`kind_${k}`)}</Txt>
              </Pressable>
            ))}
          </View>

          {form.kind === 'recurring' ? (
            <Card style={{ gap: space.md, marginTop: space.sm }}>
              <Txt weight="semibold">{t('interval')}</Txt>
              <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]}>
                {INTERVALS.map((n) => (
                  <Pressable key={n} onPress={() => set({ intervalMin: n })} style={chip(form.intervalMin === n)}>
                    <Txt weight="semibold">{L.intervalLabel(n)}</Txt>
                  </Pressable>
                ))}
              </View>
              <Row justify="space-between">
                <Txt weight="semibold">{t('from')}</Txt>
                <Stepper value={hhmmToMin(form.startTime ?? '10:00')} step={30} min={0} max={1410} format={timeFmt} onChange={(v) => set({ startTime: minToHhmm(v) })} />
              </Row>
              <Row justify="space-between">
                <Txt weight="semibold">{t('to')}</Txt>
                <Stepper value={hhmmToMin(form.endTime ?? '22:00')} step={30} min={0} max={1410} format={timeFmt} onChange={(v) => set({ endTime: minToHhmm(v) })} />
              </Row>
            </Card>
          ) : (
            <Card style={{ marginTop: space.sm }}>
              <Row justify="space-between">
                <Txt weight="semibold">{t('time')}</Txt>
                <Stepper testID="time" value={hhmmToMin(form.time ?? '10:30')} step={15} min={0} max={1425} format={timeFmt} onChange={(v) => set({ time: minToHhmm(v) })} />
              </Row>
            </Card>
          )}

          <SectionTitle title={t('requirements')} />
          <Toggle testID="req-photo" icon="camera-outline" label={t('reqPhoto')} value={form.requirePhoto} onChange={(v) => set({ requirePhoto: v })} />
          <Toggle
            testID="req-qr"
            icon="qrcode-scan"
            label={t('reqQr')}
            value={!!form.qrCode}
            onChange={(v) => set({ qrCode: v ? `QR-${branchId}-${form.sectionId}` : undefined })}
          />
          {devices.length > 0 ? (
            <Card style={{ gap: space.sm }}>
              <Row gap={space.sm}>
                <Icon name="thermometer" color={colors.primary} />
                <Txt weight="semibold">{t('reqTemp')}</Txt>
              </Row>
              <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]}>
                <Pressable onPress={() => set({ deviceId: undefined })} style={chip(!form.deviceId)}>
                  <Txt weight="semibold">{t('none')}</Txt>
                </Pressable>
                {devices.map((d) => (
                  <Pressable key={d.id} onPress={() => set({ deviceId: d.id })} style={chip(form.deviceId === d.id)}>
                    <Txt weight="semibold">
                      {tl(d.name)} ({d.min}–{d.max} °C)
                    </Txt>
                  </Pressable>
                ))}
              </View>
            </Card>
          ) : null}

          <SectionTitle title={t('instructionOptional')} />
          <TextInput
            testID="instruction"
            multiline
            value={lang === 'ar' ? form.instruction?.ar ?? '' : form.instruction?.en ?? ''}
            onChangeText={(v) => set({ instruction: { ar: form.instruction?.ar ?? '', en: form.instruction?.en ?? '', [lang]: v } })}
            style={[input, { minHeight: 80, textAlignVertical: 'top' }]}
          />
          <Toggle testID="active" icon="check-circle-outline" label={t('active')} value={form.active} onChange={(v) => set({ active: v })} />
        </View>
      )}
    </Screen>
  );
}

function Toggle({ label, value, onChange, icon, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; icon: React.ComponentProps<typeof Icon>['name']; testID?: string }) {
  const { dir } = useI18n();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={[dir.row, { alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius, borderWidth: 1.5, borderColor: value ? colors.primary : colors.border, backgroundColor: value ? colors.primarySoft : colors.surface }]}
    >
      <Icon name={icon} color={colors.primary} />
      <Txt weight="semibold" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Icon name={value ? 'checkbox-marked' : 'checkbox-blank-outline'} size={28} color={value ? colors.primary : colors.faint} />
    </Pressable>
  );
}
