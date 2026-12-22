import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Catalog, Repository } from './repository';
import { User } from './types';
import { createLocalRepository } from './local/createLocalRepository';
import { businessDate } from '../lib/time';

interface RepoState {
  repo: Repository;
  ready: boolean;
  /** Opening the saved data failed. `retry` tries again. */
  initFailed: boolean;
  retry: () => void;
  /** Increases on every data change, so screens reload what they show. */
  version: number;
  /** Demo clock, refreshed every few seconds. */
  now: number;
  user: User | null;
  /** Names of branches, sections and people. Loaded once here, not by every card. */
  catalog: Catalog | null;
  saveFailed: boolean;
}

const RepoContext = createContext<RepoState | null>(null);

const TICK_MS = 5000;

export function RepoProvider({ children }: { children: React.ReactNode }) {
  const [repo] = useState<Repository>(() => createLocalRepository());
  const [ready, setReady] = useState(false);
  const [initFailed, setInitFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [version, setVersion] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [user, setUser] = useState<User | null>(null);
  const [catalogState, setCatalogState] = useState<{ userId: string; catalog: Catalog } | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    repo
      .init()
      .then(async () => {
        const u = await repo.currentUser();
        if (!alive) return;
        setUser(u);
        setNow(repo.now());
        setReady(true);
        setInitFailed(false);
      })
      .catch(() => alive && setInitFailed(true));
    const unsub = repo.subscribe(() => {
      setVersion((v) => v + 1);
      setNow(repo.now());
      setSaveFailed(repo.saveFailed());
      void repo.currentUser().then((u) => alive && setUser(u));
    });
    return () => {
      alive = false;
      unsub();
    };
  }, [repo, attempt]);

  useEffect(() => {
    if (!ready) return;
    const id = setInterval(() => setNow(repo.now()), TICK_MS);
    // A phone may close a background app at any moment, so save before that.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setNow(repo.now());
      else void repo.flush();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [ready, repo]);

  const userId = user?.id;
  const day = businessDate(now);
  useEffect(() => {
    if (!ready || !userId) return;
    let alive = true;
    repo
      .getCatalog(userId)
      .then((c) => alive && setCatalogState({ userId, catalog: c }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [repo, ready, userId, version, day]);

  const catalog = catalogState && catalogState.userId === userId ? catalogState.catalog : null;
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const value = useMemo(
    () => ({ repo, ready, initFailed, retry, version, now, user, catalog, saveFailed }),
    [repo, ready, initFailed, retry, version, now, user, catalog, saveFailed],
  );
  return <RepoContext.Provider value={value}>{children}</RepoContext.Provider>;
}

export function useRepo() {
  const v = useContext(RepoContext);
  if (!v) throw new Error('RepoProvider missing');
  return v;
}

/**
 * Loads data through the repository and reloads it when data changes.
 * With live: true it also reloads as the clock moves (task status changes with time).
 * Keeps showing the previous data while reloading, so screens never go blank, but
 * never shows data loaded for something else (another person, branch or day).
 */
export function useQuery<T>(
  fn: (repo: Repository) => Promise<T>,
  deps: (string | number | boolean | null | undefined)[],
  opts: { live?: boolean; enabled?: boolean } = {},
) {
  const { repo, ready, version, now } = useRepo();
  const enabled = ready && opts.enabled !== false;
  const key = JSON.stringify(deps);
  const [state, setState] = useState<{ key: string; data?: T; error?: unknown }>({ key: '' });
  const [attempt, setAttempt] = useState(0);
  const clock = opts.live ? now : 0;
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fnRef
      .current(repo)
      .then((data) => alive && setState({ key, data }))
      .catch((error) => alive && setState({ key, error }));
    return () => {
      alive = false;
    };
  }, [enabled, version, clock, repo, key, attempt]);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);
  const current = state.key === key;
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, loading: !current, reload };
}
