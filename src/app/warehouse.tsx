import React, { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { ShortageStatus } from '../data/types';
import { Button, Header, Screen, Segmented } from '../ui/components';
import { space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { SHORTAGE_FLOW, ShortageList } from '../ui/shortages';

/** Warehouse: requests from all branches, moved new → preparing → sent → received. */
export default function Warehouse() {
  const { repo, user, ready } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [status, setStatus] = useState<ShortageStatus>('new');
  const list = useQuery((r) => (user ? r.listShortages(user.id) : Promise.resolve([])), [user?.id]);
  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && user.role !== 'warehouse') return <Redirect href="/" />;
  const count = (s: ShortageStatus) => (list.data ?? []).filter((x) => x.status === s).length;
  return (
    <Screen
      testID="warehouse-home"
      header={
        <Header
          title={`${L.userName(user?.id)} · ${t('role_warehouse')}`}
          subtitle={t('branchRequests')}
          onSwitchUser={async () => {
            await repo.logout();
            router.replace('/login');
          }}
        />
      }
    >
      <Button
        testID="warehouse-send-btn"
        variant="light"
        icon="truck-fast-outline"
        label={t('warehouseSend')}
        onPress={() => router.push('/warehouse-send')}
        style={{ marginBottom: space.md }}
      />
      <Segmented value={status} onChange={setStatus} options={SHORTAGE_FLOW.map((s) => ({ value: s, label: t(`sh_${s}`), badge: count(s) }))} />
      <View style={{ marginTop: space.lg }}>
        <ShortageList statuses={[status]} showBranch />
      </View>
    </Screen>
  );
}
