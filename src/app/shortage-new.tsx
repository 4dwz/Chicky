import React, { useState } from 'react';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Button, Card, Chip, EmptyState, ErrorState, Header, Row, Screen, SectionTitle, SkeletonList, Toast } from '../ui/components';
import { space } from '../ui/theme';
import { QtyInput } from '../ui/shortages';
import { ItemPicker } from '../ui/ItemPicker';
import { Guard } from '../ui/Guard';
import { useAction, useDelayedBack } from '../ui/useAction';

/** Report a missing item: type, item, quantity, urgent. Only items this section uses. */
export default function NewShortage() {
  const { t } = useI18n();
  return (
    <Guard roles={['employee', 'manager']} title={t('reportShortage')}>
      <Form />
    </Guard>
  );
}

function Form() {
  const { repo, user } = useRepo();
  const { t, tl } = useI18n();
  const items = useQuery((r) => r.listShortageItems(user!.id), [user?.id]);
  const [itemId, setItemId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [urgent, setUrgent] = useState(false);
  const [sent, setSent] = useState(false);
  const action = useAction();
  const backSoon = useDelayedBack();
  const item = items.data?.find((i) => i.id === itemId);

  const send = async () => {
    if (!itemId) return;
    if (!(await action.run(() => repo.createShortage(user!.id, { itemId, qty, urgent })))) return;
    setSent(true);
    backSoon(900);
  };

  return (
    <Screen
      testID="shortage-new"
      header={<Header back title={t('reportShortage')} />}
      footer={
        sent ? (
          <Toast text={t('sentOk')} />
        ) : (
          <>
            {action.error ? <Toast tone="accent" text={action.error} /> : null}
            <Button testID="send-shortage" icon="send" label={t('send')} disabled={!itemId || !(qty > 0)} loading={action.busy} onPress={send} />
          </>
        )
      }
    >
      {items.error ? (
        <ErrorState error={items.error} onRetry={items.reload} />
      ) : items.loading ? (
        <SkeletonList rows={3} />
      ) : (items.data ?? []).length === 0 ? (
        <EmptyState icon="package-variant-closed" text={t('none')} />
      ) : (
        <>
          <ItemPicker items={items.data ?? []} value={itemId} onChange={setItemId} />
          {item ? (
            <>
              <SectionTitle title={t('quantity')} />
              <Card style={{ gap: space.md }}>
                <QtyInput testID="qty" value={qty} onChange={setQty} unit={tl(item.unit)} />
                <Row gap={space.sm} wrap justify="center">
                  {[2, 5, 10, 20, 50].map((n) => (
                    <Chip key={n} label={String(n)} active={qty === n} onPress={() => setQty(n)} style={{ minWidth: 52 }} />
                  ))}
                </Row>
              </Card>
              <SectionTitle title={t('urgentQuestion')} />
              <Row gap={space.sm}>
                <Chip testID="urgent-no" label={t('notUrgent')} active={!urgent} onPress={() => setUrgent(false)} style={{ flex: 1, minHeight: 56 }} />
                <Chip testID="urgent-yes" icon="lightning-bolt" label={t('urgent')} active={urgent} onPress={() => setUrgent(true)} style={{ flex: 1, minHeight: 56 }} />
              </Row>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
