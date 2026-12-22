import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useI18n } from '../i18n';
import { StringKey } from '../i18n/strings';

const KNOWN: Record<string, StringKey> = {
  already_done: 'errAlreadyDone',
  task_missed: 'errMissed',
  task_not_open: 'errNotOpen',
  not_allowed: 'notAllowed',
  owner_only: 'notAllowed',
  bad_range: 'errBadRange',
  same_time: 'errSameTime',
  name_required: 'errName',
};

/** Turns an internal error into a sentence the person can act on. */
export function errorKey(e: unknown): StringKey {
  return KNOWN[(e as Error | undefined)?.message ?? ''] ?? 'saveFailed';
}

/**
 * Runs a save. The lock is a ref, so a second tap is ignored even before the
 * button has redrawn, and a failure always ends in a readable message.
 */
export function useAction() {
  const { t } = useI18n();
  const lock = useRef(false);
  const alive = useRef(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const run = useCallback(async (fn: () => Promise<unknown>): Promise<boolean> => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      if (alive.current) setError(errorKey(e));
      return false;
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }, []);
  return { busy, run, error: error ? t(error) : null };
}

/** Back, or home when the screen was opened directly and there is nothing behind it. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Goes back after a short confirmation, unless the person already left by themselves. */
export function useDelayedBack() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return useCallback((ms: number) => {
    timer.current = setTimeout(goBack, ms);
  }, []);
}

export function buzz(kind: 'success' | 'warning') {
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
