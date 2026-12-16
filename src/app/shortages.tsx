import React from 'react';
import { useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Header, Screen } from '../ui/components';
import { ShortageList } from '../ui/shortages';

/** Shortages for the manager (own branch) or owner (all branches). */
export default function Shortages() {
  const { user } = useRepo();
  const { t } = useI18n();
  const isOwner = user?.role === 'owner';
  return (
    <Screen testID="shortages-screen" header={<Header back title={isOwner ? t('allShortages') : t('shortagesTab')} />}>
      <ShortageList showBranch={isOwner} allowNew={user?.role === 'manager'} />
    </Screen>
  );
}
