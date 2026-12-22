import { useEffect, useSyncExternalStore } from 'react';

// Counts open full-screen windows (camera, scanner, sheets). The alarm waits
// for them: it must not cover the camera mid-photo, and an iPhone cannot show
// two of these windows at once.
let open = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function useMarkBusy(visible: boolean) {
  useEffect(() => {
    if (!visible) return;
    open++;
    emit();
    return () => {
      open--;
      emit();
    };
  }, [visible]);
}

export function useIsBusy() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open > 0,
    () => false,
  );
}
