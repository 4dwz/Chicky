import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { ltr, useI18n } from '../i18n';
import { ChecklistKind, TaskTemplate } from '../data/types';
import { TemplateInput } from '../data/repository';
import { Button, Card, Chip, ChipRow, EmptyState, ErrorState, Field, Header, Icon, IconName, Row, Screen, SectionTitle, SkeletonList, Stepper, Toast, Txt } from '../ui/components';
import { colors, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { Guard, useLeaveGuard } from '../ui/Guard';
import { useAction, useDelayedBack } from '../ui/useAction';
import { formatHhmm, hhmmToMin, minToHhmm } from '../lib/time';

const KINDS: ChecklistKind[] = ['opening', 'recurring', 'closing'];
const INTERVALS = [15, 30, 60, 120];

/** Owner edits or adds a checklist task. Employees see the change right away. */
export default function ChecklistEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t } = useI18n();
  return (
    <Guard roles={['owner']} title={id ? t('editTask') : t('addTask')}>
      <Form />
    </Guard>
  );
}

function Form() {
  const { id, branchId } = useLocalSearchParams<{ id?: string; branchId: string }>();
  const { repo, user } = useRepo();
  const { t, tl, lang } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const branch = L.branchById(branchId);
  const existing = useQuery<TaskTemplate | null>(
    async (r) => (id ? ((await r.listTemplates(user!.id, branchId)).find((x) => x.id === id) ?? null) : null),
    [user?.id, id, branchId],
    { enabled: !!branch },
  );
  const saved0 = existing.data;
  // The form starts from the saved task (or a blank one) and keeps the owner's edits in `draft`.
  const base = useMemo<TemplateInput | null>(() => {
    if (existing.loading || !branch) return null;
    if (saved0) return { ...saved0 };
    if (id) return null;
    return { branchId, sectionId: branch.sectionIds[0], kind: 'opening', name: { ar: '', en: '' }, time: '10:30', requirePhoto: true, active: true };
  }, [existing.loading, saved0, branch, branchId, id]);
  const [draft, setDraft] = useState<TemplateInput | null>(null);
  const form = draft ?? base;
  const [saved, setSaved] = useState(false);
  const action = useAction();
  const backSoon = useDelayedBack();
  const guard = useLeaveGuard(!!draft && !saved);

  const set = (patch: Partial<TemplateInput>) =>
    setDraft((d) => {
      const cur = d ?? base;
      return cur ? { ...cur, ...patch } : d;
    });
  const devices = (catalog.data?.devices ?? []).filter((d) => d.branchId === branchId && d.sectionId === form?.sectionId);
  const ar = form?.name.ar.trim() ?? '';
  const en = form?.name.en.trim() ?? '';
  const recurring = form?.kind === 'recurring';
  const badRange = recurring && form.startTime === form.endTime;

  const save = async () => {
    if (!form) return;
    if (!(await action.run(() => repo.saveTemplate(user!.id, { ...form, name: { ar: ar || en, en: en || ar } })))) return;
    setSaved(true);
    backSoon(1200);
  };
  const timeFmt = (m: number) => formatHhmm(minToHhmm(m), lang);
  const missing = (!!catalog.data && !branch) || (!!id && !existing.loading && !saved0);

  return (
    <Screen
      testID="checklist-edit"
      header={<Header back onBack={guard.back} title={id ? t('editTask') : t('addTask')} subtitle={L.branchShort(branch) || ' '} />}
      footer={
        missing || existing.error ? undefined : saved ? (
          <Toast text={t('savedVisible')} />
        ) : (
          <View style={{ gap: space.sm }}>
            {action.error ? <Toast tone="accent" text={action.error} /> : null}
            <Button testID="save-task" icon="content-save-outline" label={t('save')} disabled={!(ar || en) || badRange} loading={action.busy} onPress={save} />
          </View>
        )
      }
    >
      {guard.sheet}
      {existing.error ? (
        <ErrorState error={existing.error} onRetry={existing.reload} />
      ) : missing ? (
        <>
          <EmptyState icon="clipboard-remove-outline" text={t('errTaskGone')} />
          <Button label={t('back')} onPress={guard.back} />
        </>
      ) : !form || !catalog.data ? (
        <SkeletonList rows={3} />
      ) : (
        <View style={{ gap: space.md }}>
          <Field testID="name-ar" label={t('nameAr')} value={form.name.ar} onChangeText={(v) => set({ name: { ...form.name, ar: v } })} style={{ textAlign: 'right', writingDirection: 'rtl' }} />
          <Field testID="name-en" label={t('nameEn')} value={form.name.en} onChangeText={(v) => set({ name: { ...form.name, en: v } })} style={{ textAlign: 'left', writingDirection: 'ltr' }} />
          {(ar || en) && !(ar && en) ? (
            <Txt size="sm" color={colors.muted}>
              {t('nameSame')}
            </Txt>
          ) : null}

          <View>
            <SectionTitle title={t('section')} />
            <ChipRow>
              {(branch?.sectionIds ?? []).map((sid) => (
                <Chip
                  key={sid}
                  testID={`sec-${sid}`}
                  label={L.sectionName(sid)}
                  active={form.sectionId === sid}
                  onPress={() => {
                    // The fridge belongs to the old section. The printed QR code stays as it is.
                    if (sid !== form.sectionId) set({ sectionId: sid, deviceId: undefined });
                  }}
                />
              ))}
            </ChipRow>
          </View>

          <View>
            <SectionTitle title={t('type')} />
            <ChipRow>
              {KINDS.map((k) => (
                <Chip
                  key={k}
                  testID={`kind-${k}`}
                  label={t(`kind_${k}`)}
                  active={form.kind === k}
                  onPress={() =>
                    set(
                      k === 'recurring'
                        ? { kind: k, intervalMin: form.intervalMin ?? 120, startTime: form.startTime ?? '10:00', endTime: form.endTime ?? '22:00' }
                        : { kind: k, time: form.time ?? (k === 'opening' ? '10:30' : '23:15') },
                    )
                  }
                />
              ))}
            </ChipRow>
          </View>

          {recurring ? (
            <Card style={{ gap: space.md }}>
              <Txt weight="semibold">{t('interval')}</Txt>
              <ChipRow>
                {INTERVALS.map((n) => (
                  <Chip key={n} testID={`interval-${n}`} label={L.intervalLabel(n)} active={form.intervalMin === n} onPress={() => set({ intervalMin: n })} />
                ))}
              </ChipRow>
              <Row justify="space-between">
                <Txt weight="semibold">{t('from')}</Txt>
                <Stepper label={t('from')} value={hhmmToMin(form.startTime ?? '10:00')} step={30} min={0} max={1410} format={timeFmt} onChange={(v) => set({ startTime: minToHhmm(v) })} />
              </Row>
              <Row justify="space-between">
                <Txt weight="semibold">{t('to')}</Txt>
                <Stepper label={t('to')} value={hhmmToMin(form.endTime ?? '22:00')} step={30} min={0} max={1410} format={timeFmt} onChange={(v) => set({ endTime: minToHhmm(v) })} />
              </Row>
              {badRange ? <Toast tone="accent" text={t('errSameTime')} /> : null}
            </Card>
          ) : (
            <Card>
              <Row justify="space-between">
                <Txt weight="semibold">{t('time')}</Txt>
                <Stepper testID="time" label={t('time')} value={hhmmToMin(form.time ?? '10:30')} step={15} min={0} max={1425} format={timeFmt} onChange={(v) => set({ time: minToHhmm(v) })} />
              </Row>
            </Card>
          )}

          <View style={{ gap: space.sm }}>
            <SectionTitle title={t('requirements')} />
            <Toggle testID="req-photo" icon="camera-outline" label={t('reqPhoto')} value={form.requirePhoto} onChange={(v) => set({ requirePhoto: v })} />
            <Toggle
              testID="req-qr"
              icon="qrcode-scan"
              label={t('reqQr')}
              value={!!form.qrCode}
              // Turning it back on must match the sticker already on the wall.
              onChange={(v) => set({ qrCode: v ? (saved0?.qrCode ?? saved0?.lastQrCode ?? `QR-${branchId}-${form.sectionId}`) : undefined })}
            />
            {devices.length > 0 ? (
              <Card style={{ gap: space.sm }}>
                <Row gap={space.sm}>
                  <Icon name="thermometer" color={colors.primary} />
                  <Txt weight="semibold">{t('reqTemp')}</Txt>
                </Row>
                <ChipRow>
                  <Chip label={t('none')} active={!form.deviceId} onPress={() => set({ deviceId: undefined })} />
                  {devices.map((d) => (
                    <Chip key={d.id} label={tl(d.name)} sub={ltr(`${d.min} – ${d.max} °C`)} active={form.deviceId === d.id} onPress={() => set({ deviceId: d.id })} />
                  ))}
                </ChipRow>
              </Card>
            ) : null}
          </View>

          <Field
            testID="instruction"
            label={t('instructionOptional')}
            multiline
            value={form.instruction?.[lang] ?? ''}
            onChangeText={(v) => set({ instruction: { ar: form.instruction?.ar ?? '', en: form.instruction?.en ?? '', [lang]: v } })}
          />
          <Toggle testID="active" icon="check-circle-outline" label={t(form.active ? 'active' : 'inactive')} value={form.active} onChange={(v) => set({ active: v })} />
        </View>
      )}
    </Screen>
  );
}

function Toggle({ label, value, onChange, icon, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; icon: IconName; testID?: string }) {
  const { dir } = useI18n();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={[dir.row, { minHeight: 60, alignItems: 'center', gap: space.md, paddingHorizontal: space.md, borderRadius: radius, borderWidth: 1.5, borderColor: value ? colors.primary : colors.borderStrong, backgroundColor: value ? colors.primarySoft : colors.surface }]}
    >
      <Icon name={icon} color={colors.primary} />
      <Txt weight="semibold" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Icon name={value ? 'checkbox-marked' : 'checkbox-blank-outline'} size={30} color={value ? colors.primary : colors.muted} />
    </Pressable>
  );
}
