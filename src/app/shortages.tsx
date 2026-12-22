import React from 'react';
import { useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Header, Screen } from '../ui/components';
import { ShortageList } from '../ui/shortages';
import { Guard } from '../ui/Guard';

/** Shortages for the manager (own branch) or owner (all branches). */
export default function Shortages() {
  const { user } = useRepo();
  const { t } = useI18n();
  const isOwner = user?.role === 'owner';
  const title = isOwner ? t('allShortages') : t('shortagesTab');
  return (
    <Guard roles={['owner', 'manager']} title={title}>
      <Screen testID="shortages-screen" header={<Header back title={title} />}>
        <ShortageList showBranch={isOwner} allowNew={user?.role === 'manager'} />
      </Screen>
    </Guard>
  );
}
