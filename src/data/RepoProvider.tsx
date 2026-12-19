import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Repository } from './repository';
import { User } from './types';
import { createLocalRepository } from './local/createLocalRepository';

interface RepoState {
  repo: Repository;
  ready: boolean;
  /** Increases on every data change, so screens reload what they show. */
  version: number;
  /** Demo clock, refreshed every few seconds. */
  now: number;
  user: User | null;
}

const RepoContext = createContext<RepoState | null>(null);

const TICK_MS = 5000;

export function RepoProvider({ children }: { children: React.ReactNode }) {
  const [repo] = useState<Repository>(() => createLocalRepository());
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let alive = true;
    repo.init().then(async () => {
      if (!alive) return;
      setUser(await repo.currentUser());
      setNow(repo.now());
      setReady(true);
    });
    const unsub = repo.subscribe(() => {
      setVersion((v) => v + 1);
      setNow(repo.now());
      void repo.currentUser().then(setUser);
    });
    return () => {
      alive = false;
      unsub();
    };
  }, [repo]);

  useEffect(() => {
    if (!ready) return;
    const id = setInterval(() => setNow(repo.now()), TICK_MS);
    return () => clearInterval(id);
  }, [ready, repo]);

  const value = useMemo(() => ({ repo, ready, version, now, user }), [repo, ready, version, now, user]);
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
 * Keeps showing the previous data while reloading, so screens never go blank.
 */
export function useQuery<T>(
  fn: (repo: Repository) => Promise<T>,
  deps: unknown[],
  opts: { live?: boolean; enabled?: boolean } = {},
) {
  const { repo, ready, version, now } = useRepo();
  const enabled = ready && opts.enabled !== false;
  const [state, setState] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: true });
  const clock = opts.live ? now : 0;
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });

  const run = useCallback(() => {
    let alive = true;
    fnRef
      .current(repo)
      .then((data) => alive && setState({ data, loading: false }))
      .catch((error) => alive && setState((s) => ({ ...s, error, loading: false })));
    return () => {
      alive = false;
    };
  }, [repo]);

  useEffect(() => {
    if (!enabled) return;
    return run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, version, clock, run, ...deps]);

  return state;
}
