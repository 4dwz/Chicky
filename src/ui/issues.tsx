import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useRepo } from '../data/RepoProvider';
import { useI18n, temp } from '../i18n';
import { IssueGroup, ReasonCode } from '../data/types';
import { Button, Chip, ChipRow, Field, Icon, Pill, Row, Toast, Txt } from './components';
import { colors, space, TAP } from './theme';
import { useCatalog, useLabels } from './labels';
import { useAction } from './useAction';

const REASONS: ReasonCode[] = ['busy', 'equipment', 'forgot', 'shift_change', 'not_trained', 'other'];
const MAX_TIMES = 6;

/**
 * One thing to ask an employee about: who, which task, when, and the answer.
 * Repeats of the same task are one line with one reason.
 * The manager writes the reason, the owner only reads it.
 */
export function IssueRow({ group, showPerson = true, last }: { group: IssueGroup; showPerson?: boolean; last?: boolean }) {
  const { repo, user } = useRepo();
  const { t, count, dir, lang } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const { reason, items } = group;
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState<ReasonCode | null>(null);
  const [note, setNote] = useState('');
  const action = useAction();
  const canWrite = user?.role === 'manager';

  const edit = () => {
    setCode(reason?.code ?? null);
    setNote(reason?.note ?? '');
    setEditing(true);
  };
  const save = async () => {
    if (!user || !code) return;
    const ok = await action.run(() =>
      repo.setReason(user.id, { instanceKeys: items.map((i) => i.key), employeeId: group.employeeId, code, note: note.trim() || undefined }),
    );
    if (ok) setEditing(false);
  };

  const times = items.slice(0, MAX_TIMES).map((i) => L.clock(i.dueAt));
  const reading = group.outOfRange ? items[items.length - 1].completion?.temperature : undefined;
  const tone = group.status === 'missed' || group.outOfRange;
  return (
    <View testID={`issue-${group.id}`} style={{ paddingVertical: space.md, gap: space.sm, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}>
      <Row gap={space.sm} align="flex-start">
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/task/[key]', params: { key: items[items.length - 1].key } })} style={{ flex: 1, minHeight: TAP }}>
            {showPerson ? (
              <Txt size="lg" weight="bold">
                {group.employeeId ? L.userName(group.employeeId) : t('noOneOnShiftRow')}
              </Txt>
            ) : null}
            <Txt weight={showPerson ? 'medium' : 'bold'}>{L.taskName(group.template)}</Txt>
            <Txt size="sm" color={colors.muted}>
              {[...times, ...(items.length > MAX_TIMES ? ['…'] : [])].join(lang === 'ar' ? '، ' : ', ')}
              {showPerson || !group.employeeId ? ` · ${L.sectionName(group.sectionId)}` : ''}
            </Txt>
        </Pressable>
          <View style={[{ gap: 4 }, dir.alignEnd]}>
            <View>
            <Pill
              tone="danger"
              solid={tone}
              icon={group.outOfRange ? 'thermometer-alert' : undefined}
              label={reading !== undefined ? temp(reading) : group.status === 'overdue' ? t('notDoneYet') : items.length > 1 ? `${t(`st_${group.status}`)} ${count(items.length, 'times')}` : t(`st_${group.status}`)}
            />
            </View>
            {items[0].isRecheck ? (
              <View>
                <Pill tone="neutral" label={t('recheck')} />
              </View>
            ) : null}
            {!canWrite && !reason ? (
              <Txt size="xs" color={colors.muted} testID="no-reason">
                {t('noReasonYet')}
              </Txt>
            ) : null}
            {canWrite && !editing && !reason ? <Button testID="add-reason" size="sm" variant="outline" label={t('addReason')} onPress={edit} style={{ paddingHorizontal: space.md, marginTop: 2 }} /> : null}
          </View>
      </Row>

      {editing ? (
        <View style={{ gap: space.md, backgroundColor: colors.bg, padding: space.md, borderRadius: 4 }}>
          <Txt size="sm" color={colors.muted}>
            {t('reasonAfterTalk')}
          </Txt>
          <ChipRow>
            {REASONS.map((r) => (
              <Chip key={r} testID={`reason-${r}`} label={t(`reason_${r}`)} active={code === r} onPress={() => setCode(r)} />
            ))}
          </ChipRow>
          <Field testID="reason-note" value={note} onChangeText={setNote} placeholder={t('noteOptional')} maxLength={200} />
          {action.error ? <Toast tone="accent" text={action.error} /> : null}
          <Row gap={space.sm}>
            <Button size="md" variant="outline" label={t('cancel')} onPress={() => setEditing(false)} style={{ flex: 1 }} />
            <Button testID="save-reason" size="md" label={t('save')} disabled={!code} loading={action.busy} onPress={save} style={{ flex: 2 }} />
          </Row>
        </View>
      ) : reason ? (
        <Pressable disabled={!canWrite} accessibilityRole={canWrite ? 'button' : 'text'} accessibilityLabel={canWrite ? t('editReason') : undefined} onPress={edit} style={{ minHeight: TAP, justifyContent: 'center' }}>
          <Row gap={space.sm}>
            <Icon name="comment-text-outline" size={22} color={colors.primary} />
            <Txt size="sm" weight="medium" style={{ flex: 1 }} testID="reason-line">
              {t(`reason_${reason.code}`)}
              {reason.note ? `: ${reason.note}` : ''}
            </Txt>
            {canWrite ? <Icon name="pencil-outline" size={22} color={colors.primary} /> : null}
          </Row>
        </Pressable>
      ) : null}
    </View>
  );
}
