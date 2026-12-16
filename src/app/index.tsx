import React from 'react';
import { Redirect } from 'expo-router';
import { useRepo } from '../data/RepoProvider';
import { Screen, SkeletonList } from '../ui/components';

/** Sends each person to their own home screen. */
export default function Index() {
  const { ready, user } = useRepo();
  if (!ready) {
    return (
      <Screen>
        <SkeletonList />
      </Screen>
    );
  }
  if (!user) return <Redirect href="/login" />;
  switch (user.role) {
    case 'owner':
      return <Redirect href="/owner" />;
    case 'manager':
      return <Redirect href="/manager" />;
    case 'warehouse':
      return <Redirect href="/warehouse" />;
    default:
      return <Redirect href="/employee" />;
  }
}
