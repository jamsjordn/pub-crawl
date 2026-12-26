import { Signal, computed, signal } from '@angular/core';

const PATIENCE_MS = 10_000;

/**
 * Tells "still loading" from "no signal". Something that isn't ready counts as loading for the
 * first ten seconds, unless the phone already knows it's offline.
 */
export function patience(now: Signal<number>, ready: Signal<boolean>) {
  const since = signal(now());
  return {
    loading: computed(() => !ready() && navigator.onLine && now() - since() < PATIENCE_MS),
    /** Starts the ten seconds again, for when a connection comes back. */
    restart: () => since.set(now()),
  };
}
