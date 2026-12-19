import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { EmployeeReportRow, Reason, ReasonCode, TaskView } from '../data/types';
import { Button, Card, Header, Icon, Pill, Row, Screen, SectionTitle, SkeletonList, StatusPill, Toast, Txt } from '../ui/components';
import { colors, fonts, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { CountsCard } from '../ui/branchParts';
import { formatDate } from '../lib/time';

const REASONS: ReasonCode[] = ['busy', 'equipment', 'forgot', 'shift_change', 'not_trained', 'other'];

/** Daily report: for each employee, on time / late / missed today, and the reason the manager writes. */
export default function DailyReport() {
  const { branchId } = useLocalSearchParams<{ branchId: string }>();
  const { user } = useRepo();
  const { t, lang } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const rows = useQuery((r) => (user && branchId ? r.getDailyReport(user.id, branchId) : Promise.resolve([])), [user?.id, branchId], { live: true });
  const reasons = useQuery((r) => (user && branchId ? r.getReasons(user.id, branchId) : Promise.resolve([])), [user?.id, branchId]);

  const withIssues = (rows.data ?? []).filter((r) => r.items.length > 0);
  const allGood = (rows.data ?? []).filter((r) => r.items.length === 0);
  const total = (rows.data ?? []).reduce(
    (a, r) => ({ onTime: a.onTime + r.counts.onTime, late: a.late + r.counts.late, missed: a.missed + r.counts.missed }),
    { onTime: 0, late: 0, missed: 0 },
  );

  return (
    <Screen
      testID="report-screen"
      header={
        <Header
          back
          title={t('dailyReport')}
          subtitle={catalog.data ? `${L.branchFull(L.branchById(branchId))} · ${formatDate(catalog.data.today, lang)}` : ' '}
        />
      }
    >
      {rows.error ? (
        <Toast tone="accent" text={t('notAllowed')} />
      ) : rows.loading || !catalog.data ? (
        <SkeletonList />
      ) : (
        <>
          <CountsCard counts={total} />
          <SectionTitle title={t('whoMissed')} />
          <View style={{ gap: space.md }}>
            {withIssues.map((row) => (
              <EmployeeCard key={row.employee.id} row={row} reasons={reasons.data ?? []} />
            ))}
          </View>
          {allGood.length > 0 ? (
            <>
              <SectionTitle title={t('allGood')} />
              <Card style={{ gap: space.sm }}>
                {allGood.map((row) => (
                  <Row key={row.employee.id} justify="space-between">
                    <Txt weight="medium" style={{ flex: 1 }}>
                      {L.userName(row.employee.id)} · {L.sectionName(row.employee.sectionId)}
                    </Txt>
                    <Pill tone="primary" label={t('onTimeN', { n: row.counts.onTime })} />
                  </Row>
                ))}
              </Card>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function EmployeeCard({ row, reasons }: { row: EmployeeReportRow; reasons: Reason[] }) {
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  return (
    <Card style={{ gap: space.sm }} testID={`report-${row.employee.username}`}>
      <Row gap={space.sm}>
        <Icon name="account" color={colors.muted} />
        <View style={{ flex: 1 }}>
          <Txt size="lg" weight="bold">
            {L.userName(row.employee.id)}
          </Txt>
          <Txt size="sm" color={colors.muted}>
            {L.sectionName(row.employee.sectionId)}
          </Txt>
        </View>
      </Row>
      <Row gap={space.sm} wrap>
        <Pill tone="primary" label={t('onTimeN', { n: row.counts.onTime })} />
        <Pill tone="danger" label={t('lateN', { n: row.counts.late })} />
        <Pill tone="danger" solid={row.counts.missed > 0} label={t('missedN', { n: row.counts.missed })} />
      </Row>
      {row.items.map((item) => (
        <ReportItem key={item.key} item={item} employeeId={row.employee.id} reason={reasons.find((r) => r.instanceKey === item.key)} />
      ))}
    </Card>
  );
}

function ReportItem({ item, employeeId, reason }: { item: TaskView; employeeId: string; reason?: Reason }) {
  const { repo, user } = useRepo();
  const { t, dir } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState<ReasonCode | null>(reason?.code ?? null);
  const [note, setNote] = useState(reason?.note ?? '');
  const [saving, setSaving] = useState(false);
  const canEdit = user?.role === 'manager' || user?.role === 'owner';
  const save = async () => {
    if (!user || !code) return;
    setSaving(true);
    await repo.setReason(user.id, { instanceKey: item.key, employeeId, code, note: note.trim() || undefined });
    setSaving(false);
    setEditing(false);
  };
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.sm, gap: space.sm }} testID={`item-${item.key}`}>
      <Row gap={space.sm} align="flex-start">
        <View style={{ flex: 1 }}>
          <Txt weight="semibold">{L.taskName(item.template)}</Txt>
          <Txt size="sm" color={colors.muted}>
            {t('dueAt', { time: L.clock(item.dueAt) })}
            {item.completion ? ` · ${t('doneAtTime', { time: L.clock(item.completion.doneAt) })}` : ''}
          </Txt>
        </View>
        <StatusPill status={item.status} />
      </Row>
      {reason && !editing ? (
        <Row gap={space.sm} style={{ backgroundColor: colors.neutralSoft, padding: space.sm, borderRadius: radius }}>
          <Icon name="comment-text-outline" size={20} color={colors.muted} />
          <Txt size="sm" style={{ flex: 1 }} testID="reason-line">
            {t('reasonLine', { reason: t(`reason_${reason.code}`) })}
            {reason.note ? ` — ${reason.note}` : ''}
          </Txt>
          {canEdit ? (
            <Pressable onPress={() => setEditing(true)} hitSlop={8}>
              <Icon name="pencil-outline" size={20} color={colors.primary} />
            </Pressable>
          ) : null}
        </Row>
      ) : null}
      {!reason && !editing && canEdit ? (
        <Button testID="add-reason" size="sm" variant="light" icon="comment-plus-outline" label={t('addReason')} onPress={() => setEditing(true)} />
      ) : null}
      {editing ? (
        <View style={{ gap: space.sm, backgroundColor: colors.bg, padding: space.sm, borderRadius: radius }}>
          <Txt size="sm" color={colors.muted}>
            {t('reasonAfterTalk')}
          </Txt>
          <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]}>
            {REASONS.map((r) => (
              <Pressable
                key={r}
                testID={`reason-${r}`}
                onPress={() => setCode(r)}
                style={{
                  paddingHorizontal: space.md,
                  paddingVertical: space.sm,
                  borderRadius: radius,
                  borderWidth: 1.5,
                  borderColor: code === r ? colors.primary : colors.border,
                  backgroundColor: code === r ? colors.primarySoft : colors.surface,
                }}
              >
                <Txt size="sm" weight="semibold">
                  {t(`reason_${r}`)}
                </Txt>
              </Pressable>
            ))}
          </View>
          <TextInput
            testID="reason-note"
            value={note}
            onChangeText={setNote}
            placeholder={t('noteOptional')}
            placeholderTextColor={colors.faint}
            style={[dir.textStart, { fontFamily: fonts.regular, fontSize: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius, padding: space.sm, color: colors.text }]}
          />
          <Row gap={space.sm}>
            <Button size="md" variant="outline" label={t('cancel')} onPress={() => setEditing(false)} style={{ flex: 1 }} />
            <Button testID="save-reason" size="md" label={t('save')} disabled={!code} loading={saving} onPress={save} style={{ flex: 1 }} />
          </Row>
        </View>
      ) : null}
    </View>
  );
}
