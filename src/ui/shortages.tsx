import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { canDoShortageStep } from '../data/rules/engine';
import { ShortageItem, ShortageRequest, ShortageStatus } from '../data/types';
import { Button, Card, EmptyState, ErrorState, Icon, Pill, Row, SkeletonList, Toast, Txt, styles as baseStyles } from './components';
import { colors, fonts, radius, space, TAP } from './theme';
import { useAction } from './useAction';
import { useCatalog, useLabels } from './labels';
import { formatDate, dateKey } from '../lib/time';

export const SHORTAGE_FLOW: ShortageStatus[] = ['new', 'preparing', 'sent', 'received'];

const fmtQty = (n: number) => String(Math.round(n * 100) / 100);

function Steps({ status }: { status: ShortageStatus }) {
  const { t, dir } = useI18n();
  const idx = SHORTAGE_FLOW.indexOf(status);
  return (
    <View style={[dir.row, { gap: 4 }]}>
      {SHORTAGE_FLOW.map((s, i) => (
        <View key={s} style={{ flex: 1, gap: 4 }}>
          <View style={{ height: 6, borderRadius: 2, backgroundColor: i <= idx ? colors.primary : colors.neutralSoft }} />
          <Txt size="xs" align="center" weight={i === idx ? 'bold' : 'regular'} color={i <= idx ? colors.text : colors.faint} numberOfLines={1} style={{ fontSize: 13 }}>
            {t(`sh_${s}`)}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** Quantity you can type or nudge with − / +. Typing matters: going from 40 to 30 should not take ten taps. */
export function QtyInput({ value, onChange, unit, testID }: { value: number; onChange: (v: number) => void; unit?: string; testID?: string }) {
  const { dir } = useI18n();
  const [text, setText] = useState(value > 0 ? fmtQty(value) : '');
  // Keep what is being typed (e.g. "2."), but follow changes made with − / +.
  const shown = (parseFloat(text) || 0) === value ? text : value > 0 ? fmtQty(value) : '';
  const set = (v: number) => onChange(Math.max(0, Math.round(v * 100) / 100));
  return (
    <View style={[dir.ltrRow, { alignItems: 'center', gap: space.sm }]}>
      <Pressable testID={testID ? `${testID}-minus` : undefined} accessibilityRole="button" accessibilityLabel={`${unit ?? ''} -`} style={baseStyles.stepBtn} onPress={() => set(Math.max(1, value - 1))}>
        <Icon name="minus" size={26} color={colors.primary} />
      </Pressable>
      <View style={{ flex: 1, minWidth: 90, gap: 2 }}>
        <TextInput
          testID={testID}
          value={shown}
          onChangeText={(v) => {
            const clean = v.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^0-9.]/g, '');
            setText(clean);
            onChange(parseFloat(clean) || 0);
          }}
          keyboardType="decimal-pad"
          inputMode="decimal"
          selectTextOnFocus
          style={{
            height: 54,
            borderWidth: 1.5,
            borderColor: value > 0 ? colors.primary : colors.border,
            borderRadius: radius,
            backgroundColor: colors.surface,
            fontFamily: fonts.bold,
            fontSize: 24,
            textAlign: 'center',
            color: colors.text,
          }}
        />
        {unit ? (
          <Txt size="xs" align="center" color={colors.muted}>
            {unit}
          </Txt>
        ) : null}
      </View>
      <Pressable testID={testID ? `${testID}-plus` : undefined} accessibilityRole="button" accessibilityLabel={`${unit ?? ''} +`} style={baseStyles.stepBtn} onPress={() => set(value + 1)}>
        <Icon name="plus" size={26} color={colors.primary} />
      </Pressable>
    </View>
  );
}

/** Inline "how much is really going out" step, shown before a request is marked sent and when the warehouse corrects it. */
function SentQtyEditor({
  req,
  unit,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  req: ShortageRequest;
  unit: string;
  confirmLabel: string;
  onConfirm: (qty: number) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const [qty, setQty] = useState(req.sentQty ?? req.qty);
  const [saving, setSaving] = useState(false);
  const diff = req.origin === 'warehouse' ? 0 : qty - req.qty;
  return (
    <View style={{ gap: space.sm, padding: space.md, borderRadius: radius, backgroundColor: colors.primarySoft }} testID={`sentqty-${req.id}`}>
      <Txt weight="semibold">{t('howManySent')}</Txt>
      {req.origin !== 'warehouse' ? (
        <Txt size="sm" color={colors.muted}>
          {t('requestedQty', { qty: `${fmtQty(req.qty)} ${unit}` })}
        </Txt>
      ) : null}
      <QtyInput testID={`sentqty-input-${req.id}`} value={qty} onChange={setQty} unit={unit} />
      {qty > 0 && diff !== 0 ? (
        <Row>
          <Pill tone="accent" icon="alert-circle-outline" label={diff < 0 ? t('shortBy', { qty: `${fmtQty(-diff)} ${unit}` }) : t('extraBy', { qty: `${fmtQty(diff)} ${unit}` })} />
        </Row>
      ) : null}
      <Row gap={space.sm}>
        <Button size="md" variant="outline" label={t('cancel')} onPress={onCancel} style={{ flex: 1 }} />
        <Button
          testID={`confirm-sent-${req.id}`}
          size="md"
          icon="truck-delivery-outline"
          label={confirmLabel}
          disabled={!(qty > 0)}
          loading={saving}
          style={{ flex: 2 }}
          onPress={async () => {
            setSaving(true);
            try {
              await onConfirm(qty);
            } finally {
              setSaving(false);
            }
          }}
        />
      </Row>
    </View>
  );
}

function History({ req, unit }: { req: ShortageRequest; unit: string }) {
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  return (
    <View style={{ gap: 6, paddingTop: space.xs }} testID={`history-${req.id}`}>
      {[...req.history].reverse().map((h, i) => {
        const what =
          h.action === 'undo'
            ? t('h_undo', { status: t(`sh_${h.status}`) })
            : h.action === 'qty'
              ? t('h_qty', { qty: `${fmtQty(h.qty ?? 0)} ${unit}` })
              : h.qty !== undefined
                ? `${t(`sh_${h.status}`)} · ${fmtQty(h.qty)} ${unit}`
                : t(`sh_${h.status}`);
        return (
          <Row key={i} gap={space.sm} align="flex-start">
            <Icon
              name={h.action === 'undo' ? 'undo-variant' : h.action === 'qty' ? 'pencil-outline' : 'circle-small'}
              size={16}
              color={h.action ? colors.accentText : colors.muted}
            />
            <Txt size="xs" color={colors.muted} style={{ flex: 1 }}>
              {what} · {L.clock(h.at)}
              {catalog.data?.users.some((u) => u.id === h.by) ? ` · ${L.userName(h.by)}` : ''}
            </Txt>
          </Row>
        );
      })}
    </View>
  );
}

export function ShortageCard({
  req,
  item,
  showBranch,
  onChanged,
}: {
  req: ShortageRequest;
  item?: ShortageItem;
  showBranch?: boolean;
  /** Called after this card moved a step, so the list can keep it in view (for undo). */
  onChanged?: (id: string) => void;
}) {
  const { repo, user, now } = useRepo();
  const { t, tl, lang, dir } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [editing, setEditing] = useState<null | 'send' | 'fix'>(null);
  const [showLog, setShowLog] = useState(false);
  const action = useAction();
  const busy = action.busy;
  const idx = SHORTAGE_FLOW.indexOf(req.status);
  const next = SHORTAGE_FLOW[idx + 1];
  const unit = tl(item?.unit);
  const isWarehouse = user?.role === 'warehouse' || user?.role === 'owner';
  const showAction = !!next && !!user && canDoShortageStep(user, req, next);
  const fromWarehouse = req.origin === 'warehouse';
  const canUndo = req.status !== 'new' && !!user && canDoShortageStep(user, req, req.status);
  const sentQty = req.sentQty;
  const gap = sentQty !== undefined && !fromWarehouse ? sentQty - req.qty : 0;
  const hasEdits = req.history.some((h) => h.action);
  const when = dateKey(req.createdAt) === dateKey(now) ? L.clock(req.createdAt) : `${formatDate(dateKey(req.createdAt), lang)} ${L.clock(req.createdAt)}`;

  const run = async (fn: () => Promise<void>) => {
    if (!user) return;
    if (await action.run(fn)) onChanged?.(req.id);
  };

  return (
    <Card style={{ gap: space.sm }} testID={`shortage-${req.id}`}>
      <Row justify="space-between" align="flex-start">
        <View style={{ flex: 1 }}>
          <Txt size="xl" weight="display">
            {tl(item?.name)}
          </Txt>
          {sentQty !== undefined && gap !== 0 ? (
            <Txt weight="semibold" color={colors.primary}>
              {t('requestedQty', { qty: fmtQty(req.qty) })} · {t('sentQty', { qty: `${fmtQty(sentQty)} ${unit}` })}
            </Txt>
          ) : (
            <Txt weight="semibold" color={colors.primary}>
              {fmtQty(req.qty)} {unit}
            </Txt>
          )}
        </View>
        <View style={[{ gap: 6 }, dir.alignEnd]}>
          {fromWarehouse ? (
            <Pill tone="neutral" label={t('unrequested')} icon="truck-fast-outline" testID={`unrequested-${req.id}`} />
          ) : req.urgent ? (
            <Pill tone="accent" solid label={t('urgent')} icon="lightning-bolt" />
          ) : (
            <Pill label={t('notUrgent')} />
          )}
          {gap !== 0 ? (
            <Pill
              tone="accent"
              icon="alert-circle-outline"
              testID={`gap-${req.id}`}
              label={gap < 0 ? t('shortBy', { qty: `${fmtQty(-gap)} ${unit}` }) : t('extraBy', { qty: `${fmtQty(gap)} ${unit}` })}
            />
          ) : null}
        </View>
      </Row>
      {showBranch ? (
        <Txt size="sm" color={colors.muted}>
          {L.branchShort(L.branchById(req.branchId))} · {L.sectionName(req.sectionId)}
        </Txt>
      ) : null}
      {req.note ? (
        <Txt size="sm" color={colors.text}>
          “{req.note}”
        </Txt>
      ) : null}
      <Txt size="xs" color={colors.muted}>
        {when}
        {catalog.data?.users.some((u) => u.id === req.createdBy) ? ` · ${t('by', { name: L.userName(req.createdBy) })}` : ''}
      </Txt>
      <Steps status={req.status} />

      {action.error ? <Toast tone="accent" text={action.error} /> : null}

      {editing ? (
        <SentQtyEditor
          req={req}
          unit={unit}
          confirmLabel={editing === 'send' ? t('confirmSend') : t('save')}
          onCancel={() => setEditing(null)}
          onConfirm={(qty) =>
            run(async () => {
              if (editing === 'send') await repo.advanceShortage(user!.id, req.id, { sentQty: qty, from: req.status });
              else await repo.updateSentQty(user!.id, req.id, qty);
              setEditing(null);
            })
          }
        />
      ) : showAction ? (
        <Button
          testID={`advance-${req.id}`}
          size="md"
          loading={busy}
          variant={next === 'received' ? 'outline' : 'primary'}
          label={next === 'received' && !isWarehouse ? t('confirmReceived') : t(`step_${next as 'preparing' | 'sent' | 'received'}`)}
          onPress={() => (next === 'sent' ? setEditing('send') : run(() => repo.advanceShortage(user!.id, req.id, { from: req.status })))}
        />
      ) : null}

      {!editing ? (
        <Row justify="space-between" gap={space.sm} wrap>
          <Row gap={space.sm} wrap>
            <Pressable testID={`log-${req.id}`} onPress={() => setShowLog((v) => !v)} hitSlop={8} style={{ minHeight: TAP, justifyContent: 'center' }}>
              <Row gap={4}>
                <Icon name={showLog ? 'chevron-up' : 'history'} size={18} color={hasEdits ? colors.accentText : colors.muted} />
                <Txt size="sm" weight="semibold" color={hasEdits ? colors.accentText : colors.muted}>
                  {t('historyLog')}
                </Txt>
              </Row>
            </Pressable>
            {isWarehouse && req.status === 'sent' ? (
              <Pressable testID={`edit-sent-${req.id}`} onPress={() => setEditing('fix')} hitSlop={8} style={{ minHeight: TAP, justifyContent: 'center' }}>
                <Row gap={4}>
                  <Icon name="pencil-outline" size={18} color={colors.primary} />
                  <Txt size="sm" weight="semibold" color={colors.primary}>
                    {t('editSentQty')}
                  </Txt>
                </Row>
              </Pressable>
            ) : null}
          </Row>
          {canUndo ? (
            <Pressable testID={`undo-${req.id}`} disabled={busy} onPress={() => run(() => repo.undoShortage(user!.id, req.id))} hitSlop={8} style={{ minHeight: TAP, justifyContent: 'center' }}>
              <Row gap={4}>
                <Icon name="undo-variant" size={18} color={colors.muted} />
                <Txt size="sm" weight="semibold" color={colors.muted}>
                  {fromWarehouse && req.status === 'sent' ? t('undoSend') : t('undoStep')}
                </Txt>
              </Row>
            </Pressable>
          ) : null}
        </Row>
      ) : null}
      {showLog ? <History req={req} unit={unit} /> : null}
    </Card>
  );
}

/** Shortage list for the signed-in person (filtered by role in the repository). */
export function ShortageList({ statuses, showBranch, allowNew }: { statuses?: ShortageStatus[]; showBranch?: boolean; allowNew?: boolean }) {
  const { user } = useRepo();
  const { t } = useI18n();
  // A card that was just moved stays in this tab until the tab changes, so its undo button is still in reach.
  const statusKey = statuses?.join(',') ?? '';
  const [keptState, setKeptState] = useState<{ key: string; ids: string[] }>({ key: statusKey, ids: [] });
  const kept = keptState.key === statusKey ? keptState.ids : [];
  const keep = (id: string) => setKeptState((k) => ({ key: statusKey, ids: k.key === statusKey ? [...k.ids, id] : [id] }));
  const list = useQuery((r) => (user ? r.listShortages(user.id) : Promise.resolve([])), [user?.id]);
  const allItems = useQuery(async (r) => {
    if (!user) return [] as ShortageItem[];
    const catalog = await r.getCatalog(user.id);
    const lists = await Promise.all(catalog.branches.map((b) => r.listShortageItems(user.id, b.id).catch(() => [] as ShortageItem[])));
    return lists.flat();
  }, [user?.id]);
  if (list.error || allItems.error) return <ErrorState error={list.error ?? allItems.error} onRetry={list.reload} />;
  if (list.loading || allItems.loading) return <SkeletonList rows={3} />;
  const itemOf = (id: string) => allItems.data?.find((i) => i.id === id);
  const shown = (list.data ?? []).filter((s) => !statuses || statuses.includes(s.status) || kept.includes(s.id));
  return (
    <View style={{ gap: space.md }}>
      {allowNew ? <Button testID="new-shortage" icon="plus" label={t('reportShortage')} onPress={() => router.push('/shortage-new')} /> : null}
      {shown.length === 0 ? <EmptyState text={t('noShortages')} icon="package-variant-closed" /> : null}
      {shown.map((s) => (
        <ShortageCard
          key={s.id}
          req={s}
          item={itemOf(s.itemId)}
          showBranch={showBranch}
          onChanged={keep}
        />
      ))}
    </View>
  );
}
