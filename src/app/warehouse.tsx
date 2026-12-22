import React, { useState } from 'react';
import { router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { ShortageStatus } from '../data/types';
import { BottomTabs, Button, Header, IconName, Screen } from '../ui/components';
import { space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { SHORTAGE_FLOW, ShortageList } from '../ui/shortages';
import { Guard } from '../ui/Guard';

const ICONS: Record<ShortageStatus, IconName> = { new: 'inbox-arrow-down-outline', preparing: 'package-variant', sent: 'truck-delivery-outline', received: 'check-all' };

/** Warehouse: requests from all branches, moved new → preparing → sent → received. */
export default function Warehouse() {
  const { t } = useI18n();
  return (
    <Guard roles={['warehouse']} title={t('role_warehouse')}>
      <Home />
    </Guard>
  );
}

function Home() {
  const { user } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [status, setStatus] = useState<ShortageStatus>('new');
  const list = useQuery((r) => r.listShortages(user!.id), [user?.id]);
  const count = (s: ShortageStatus) => (list.data ?? []).filter((x) => x.status === s).length;
  return (
    <Screen
      testID="warehouse-home"
      header={<Header account title={t('branchRequests')} subtitle={catalog.data ? `${L.userName(user?.id)} · ${t('role_warehouse')}` : ' '} />}
      tabs={
        <BottomTabs<ShortageStatus>
          value={status}
          onChange={setStatus}
          // Received requests are finished, so they get no number asking for attention.
          items={SHORTAGE_FLOW.map((s) => ({ value: s, label: t(`sh_${s}`), icon: ICONS[s], badge: s === 'received' ? undefined : count(s) }))}
        />
      }
    >
      <ShortageList statuses={[status]} showBranch />
      <Button
        testID="warehouse-send-btn"
        variant="outline"
        size="md"
        icon="truck-fast-outline"
        label={t('warehouseSend')}
        onPress={() => router.push('/warehouse-send')}
        style={{ marginTop: space.lg }}
      />
    </Screen>
  );
}
