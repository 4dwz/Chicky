import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Button, Card, Chip, ErrorState, Field, Header, Screen, SectionTitle, SkeletonList, Toast } from '../ui/components';
import { space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { QtyInput } from '../ui/shortages';
import { ItemPicker } from '../ui/ItemPicker';
import { Guard } from '../ui/Guard';
import { useAction, useDelayedBack } from '../ui/useAction';

/** Warehouse records something it sent to a branch without a request, so the owner still sees every movement. */
export default function WarehouseSend() {
  const { t } = useI18n();
  return (
    <Guard roles={['warehouse', 'owner']} title={t('warehouseSend')}>
      <Form />
    </Guard>
  );
}

function Form() {
  const { repo, user } = useRepo();
  const { t, tl } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  // No branch is chosen in advance: stock recorded for the wrong branch is hard to notice later.
  const [branchId, setBranchId] = useState<string | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
  const action = useAction();
  const backSoon = useDelayedBack();
  const branches = useMemo(() => [...(catalog.data?.branches ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [catalog.data]);
  const items = useQuery((r) => r.listShortageItems(user!.id, branchId!), [user?.id, branchId], { enabled: !!branchId });
  const item = items.data?.find((i) => i.id === itemId);

  const send = async () => {
    if (!branchId || !itemId) return;
    if (!(await action.run(() => repo.createWarehouseSend(user!.id, { branchId, itemId, qty, note })))) return;
    setDone(true);
    backSoon(900);
  };

  return (
    <Screen
      testID="warehouse-send"
      header={<Header back title={t('warehouseSend')} subtitle={t('warehouseSendHint')} />}
      footer={
        done ? (
          <Toast text={t('sendRecorded')} />
        ) : (
          <>
            {action.error ? <Toast tone="accent" text={action.error} /> : null}
            <Button testID="send-unrequested" icon="truck-delivery-outline" label={t('send')} disabled={!item || !(qty > 0)} loading={action.busy} onPress={send} />
          </>
        )
      }
    >
      {!catalog.data ? (
        <SkeletonList rows={3} />
      ) : (
        <>
          <SectionTitle title={t('chooseBranch')} />
          <View style={{ gap: space.sm }}>
            {branches.map((b) => (
              <Chip
                key={b.id}
                testID={`branch-${b.id}`}
                label={L.branchShort(b)}
                sub={tl(b.landmark) || undefined}
                active={b.id === branchId}
                onPress={() => {
                  setBranchId(b.id);
                  setItemId(null);
                }}
                style={{ justifyContent: 'flex-start', minHeight: 56 }}
              />
            ))}
          </View>
          {!branchId ? null : items.error ? (
            <ErrorState error={items.error} onRetry={items.reload} />
          ) : items.loading ? (
            <SkeletonList rows={2} />
          ) : (
            <ItemPicker key={branchId} items={items.data ?? []} value={itemId} onChange={setItemId} />
          )}
          {item ? (
            <>
              <SectionTitle title={t('quantity')} />
              <Card>
                <QtyInput testID="unrequested-qty" value={qty} onChange={setQty} unit={tl(item.unit)} />
              </Card>
              <View style={{ marginTop: space.lg }}>
                <Field testID="unrequested-note" label={t('noteOptional')} value={note} onChangeText={setNote} maxLength={200} />
              </View>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
