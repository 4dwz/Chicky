import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { ShortageItem, ShortageRequest, ShortageStatus } from '../data/types';
import { Button, Card, EmptyState, Pill, Row, SkeletonList, Txt } from './components';
import { colors, space } from './theme';
import { useCatalog, useLabels } from './labels';
import { formatDate, dateKey } from '../lib/time';

export const SHORTAGE_FLOW: ShortageStatus[] = ['new', 'preparing', 'sent', 'received'];

function Steps({ status }: { status: ShortageStatus }) {
  const { t, dir } = useI18n();
  const idx = SHORTAGE_FLOW.indexOf(status);
  return (
    <View style={[dir.row, { gap: 4 }]}>
      {SHORTAGE_FLOW.map((s, i) => (
        <View key={s} style={{ flex: 1, gap: 4 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: i <= idx ? colors.primary : colors.neutralSoft }} />
          <Txt size="xs" align="center" weight={i === idx ? 'bold' : 'regular'} color={i <= idx ? colors.text : colors.faint} numberOfLines={1}>
            {t(`sh_${s}`)}
          </Txt>
        </View>
      ))}
    </View>
  );
}

export function ShortageCard({
  req,
  item,
  showBranch,
}: {
  req: ShortageRequest;
  item?: ShortageItem;
  showBranch?: boolean;
}) {
  const { repo, user, now } = useRepo();
  const { t, tl, lang } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const idx = SHORTAGE_FLOW.indexOf(req.status);
  const next = SHORTAGE_FLOW[idx + 1];
  const isWarehouse = user?.role === 'warehouse' || user?.role === 'owner';
  const canReceive = next === 'received' && user?.branchId === req.branchId;
  const showAction = next && (isWarehouse || canReceive);
  const when = dateKey(req.createdAt) === dateKey(now) ? L.clock(req.createdAt) : `${formatDate(dateKey(req.createdAt), lang)} ${L.clock(req.createdAt)}`;
  return (
    <Card style={{ gap: space.sm }} testID={`shortage-${req.id}`}>
      <Row justify="space-between" align="flex-start">
        <View style={{ flex: 1 }}>
          <Txt size="lg" weight="bold">
            {tl(item?.name)}
          </Txt>
          <Txt weight="semibold" color={colors.primary}>
            {req.qty} {tl(item?.unit)}
          </Txt>
        </View>
        {req.urgent ? <Pill tone="accent" solid label={t('urgent')} icon="lightning-bolt" /> : <Pill label={t('notUrgent')} />}
      </Row>
      {showBranch ? (
        <Txt size="sm" color={colors.muted}>
          {L.branchFull(L.branchById(req.branchId))} · {L.sectionName(req.sectionId)}
        </Txt>
      ) : null}
      <Txt size="xs" color={colors.faint}>
        {when}
        {catalog.data?.users.some((u) => u.id === req.createdBy) ? ` · ${t('by', { name: L.userName(req.createdBy) })}` : ''}
      </Txt>
      <Steps status={req.status} />
      {showAction ? (
        <Button
          testID={`advance-${req.id}`}
          size="md"
          variant={next === 'received' ? 'outline' : 'primary'}
          label={next === 'received' && !isWarehouse ? t('confirmReceived') : t('moveTo', { status: t(`sh_${next}`) })}
          onPress={() => user && repo.advanceShortage(user.id, req.id)}
        />
      ) : null}
    </Card>
  );
}

/** Shortage list for the signed-in person (filtered by role in the repository). */
export function ShortageList({ statuses, showBranch, allowNew }: { statuses?: ShortageStatus[]; showBranch?: boolean; allowNew?: boolean }) {
  const { user } = useRepo();
  const { t } = useI18n();
  const list = useQuery((r) => (user ? r.listShortages(user.id) : Promise.resolve([])), [user?.id]);
  const allItems = useQuery(async (r) => {
    if (!user) return [] as ShortageItem[];
    const catalog = await r.getCatalog(user.id);
    const lists = await Promise.all(catalog.branches.map((b) => r.listShortageItems(user.id, b.id).catch(() => [] as ShortageItem[])));
    return lists.flat();
  }, [user?.id]);
  if (list.loading || allItems.loading) return <SkeletonList rows={3} />;
  const itemOf = (id: string) => allItems.data?.find((i) => i.id === id);
  const shown = (list.data ?? []).filter((s) => !statuses || statuses.includes(s.status));
  return (
    <View style={{ gap: space.md }}>
      {allowNew ? <Button testID="new-shortage" icon="plus" label={t('reportShortage')} onPress={() => router.push('/shortage-new')} /> : null}
      {shown.length === 0 ? <EmptyState text={t('noShortages')} icon="package-variant-closed" /> : null}
      {shown.map((s) => (
        <ShortageCard key={s.id} req={s} item={itemOf(s.itemId)} showBranch={showBranch} />
      ))}
    </View>
  );
}
