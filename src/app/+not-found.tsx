import React from 'react';
import { router } from 'expo-router';
import { useI18n } from '../i18n';
import { Button, EmptyState, Header, Screen } from '../ui/components';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <Screen testID="not-found" header={<Header title={t('appName')} />}>
      <EmptyState icon="map-marker-question-outline" text={t('errNotFound')} />
      <Button testID="go-home" label={t('goHome')} onPress={() => router.replace('/')} />
    </Screen>
  );
}
