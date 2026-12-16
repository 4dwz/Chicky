import React from 'react';
import { View } from 'react-native';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Alarm } from '../data/types';
import { EmptyState, Header, Screen, SkeletonList } from '../ui/components';
import { space } from '../ui/theme';
import { useCatalog } from '../ui/labels';
import { AlarmRow } from '../ui/branchParts';

/** Alarm history: managers see their branch, the owner sees all branches. */
export default function Alarms() {
  const { user, now } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const alarms = useQuery((r) => (user ? r.getAlarms(user.id) : Promise.resolve([] as Alarm[])), [user?.id]);
  const list = (alarms.data ?? []).filter((a) => user?.role === 'employee' || (a.kind !== 'due' && a.kind !== 'late'));
  return (
    <Screen testID="alarms-screen" header={<Header back title={t('alarms')} />}>
      {alarms.loading ? (
        <SkeletonList />
      ) : list.length === 0 ? (
        <EmptyState text={t('noAlarms')} />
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
