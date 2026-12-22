import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { Redirect } from 'expo-router';
import { useRepo } from '../data/RepoProvider';
import { AccessError } from '../data/repository';
import { Role } from '../data/types';
import { useI18n } from '../i18n';
import { ConfirmSheet, ErrorState, Header, Screen, SkeletonList } from './components';
import { goBack } from './useAction';

/**
 * Only the listed roles get to the screen. The data layer refuses on its own as
 * well; this keeps the person from landing on an empty shell.
 */
export function Guard({ roles, title, children }: { roles: Role[]; title: string; children: React.ReactNode }) {
  const { ready, user } = useRepo();
  if (!ready) {
    return (
      <Screen header={<Header title={title} />}>
        <SkeletonList />
      </Screen>
    );
  }
  if (!user) return <Redirect href="/login" />;
  if (!roles.includes(user.role)) {
    return (
      <Screen header={<Header back title={title} />}>
        <ErrorState error={new AccessError()} />
      </Screen>
    );
  }
  return <>{children}</>;
}

/** Asks before leaving with unsaved work (back arrow and Android back button). */
export function useLeaveGuard(dirty: boolean) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const back = useCallback(() => {
    if (dirty) setAsking(true);
    else goBack();
  }, [dirty]);
  useEffect(() => {
    if (!dirty) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setAsking(true);
      return true;
    });
    return () => sub.remove();
  }, [dirty]);
  const sheet = (
    <ConfirmSheet
      visible={asking}
      title={t('leaveTitle')}
      body={t('leaveBody')}
      yes={t('leaveYes')}
      no={t('stay')}
      onNo={() => setAsking(false)}
      onYes={() => {
        setAsking(false);
        goBack();
      }}
    />
  );
  return { back, sheet };
}
