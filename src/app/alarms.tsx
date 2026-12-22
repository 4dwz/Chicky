import React from 'react';
import { View } from 'react-native';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { EmptyState, ErrorState, Header, Screen, SkeletonList } from '../ui/components';
import { space } from '../ui/theme';
import { useCatalog } from '../ui/labels';
import { AlarmRow } from '../ui/branchParts';
import { Guard } from '../ui/Guard';

/** Alarm history: managers see their branch, the owner sees all branches. */
export default function Alarms() {
  const { t } = useI18n();
  return (
    <Guard roles={['owner', 'manager']} title={t('alarms')}>
      <AlarmList />
    </Guard>
  );
}

function AlarmList() {
  const { user, now } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const alarms = useQuery((r) => r.getAlarms(user!.id), [user?.id]);
  const list = (alarms.data ?? []).filter((a) => a.kind !== 'due' && a.kind !== 'late');
  return (
    <Screen testID="alarms-screen" header={<Header back title={t('alarms')} />}>
      {alarms.error ? (
        <ErrorState error={alarms.error} onRetry={alarms.reload} />
      ) : alarms.loading || !catalog.data ? (
        <SkeletonList />
      ) : list.length === 0 ? (
        <EmptyState icon="bell-off-outline" text={t('noAlarms')} />
      ) : (
        <View style={{ gap: space.sm }}>
          {list.map((a) => (
            <AlarmRow key={a.id} alarm={a} catalog={catalog.data} now={now} />
          ))}
        </View>
      )}
    </Screen>
  );
}
