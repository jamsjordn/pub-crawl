import { signal } from '@angular/core';

export interface Loaded<T> {
  readonly value: T;
  /** When this copy actually came off the network. */
  readonly fetchedAt: number;
}

/** `offline`: couldn't reach the site. `unreadable`: reached it, but the file is missing or broken. */
export type FeedState = 'loading' | 'live' | 'offline' | 'unreadable';

const REQUEST_TIMEOUT_MS = 12_000;

/**
 * One JSON file, kept fresh. The last good copy is held in localStorage, so a dead spot or a typo
 * in the file never blanks the screen.
 */
export class DataFeed<T> {
  private readonly currentCopy = signal<Loaded<T> | null>(null);
  private readonly currentState = signal<FeedState>('loading');
  private inFlight: Promise<void> | null = null;

  readonly current = this.currentCopy.asReadonly();
  readonly state = this.currentState.asReadonly();

  constructor(
    private readonly url: string,
    private readonly parse: (raw: unknown) => T | null,
    private readonly storageKey: string,
  ) {
    this.restore();
  }

  refresh(): Promise<void> {
    this.inFlight ??= this.load().finally(() => (this.inFlight = null));
    return this.inFlight;
  }

  private async load(): Promise<void> {
    const sentAt = Date.now();
    let response: Response;
    try {
      response = await fetch(`${this.url}?t=${sentAt}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      this.currentState.set('offline');
      return;
    }
    if (!response.ok) {
      // The service worker answers 504 when it has neither a network nor a cached copy.
      this.currentState.set(response.status === 504 ? 'offline' : 'unreadable');
      return;
    }

    let raw: unknown;
    try {
      raw = await response.json();
    } catch {
      this.currentState.set('unreadable');
      return;
    }
    const value = this.parse(raw);
    if (value === null) {
      this.currentState.set('unreadable');
      return;
    }

    // Offline, the service worker hands back an old response, which still carries the URL (and so
    // the `t`) it was first fetched with. That tells us its true age.
    const fetchedAt = requestTime(response.url) ?? sentAt;
    if (fetchedAt > (this.currentCopy()?.fetchedAt ?? -Infinity)) {
      this.currentCopy.set({ value, fetchedAt });
      this.persist(raw, fetchedAt);
    }
    this.currentState.set(fetchedAt === sentAt ? 'live' : 'offline');
  }

  private restore(): void {
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey) ?? 'null') as {
        raw: unknown;
        fetchedAt: unknown;
      } | null;
      const value = saved && this.parse(saved.raw);
      if (saved && value && typeof saved.fetchedAt === 'number') {
        this.currentCopy.set({ value, fetchedAt: saved.fetchedAt });
      }
    } catch {
      // Nothing usable saved; the network copy will do.
    }
  }

  private persist(raw: unknown, fetchedAt: number): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({ raw, fetchedAt }));
    } catch {
      // Storage blocked or full. The in-memory copy still works.
    }
  }
}

function requestTime(url: string): number | null {
  const match = /[?&]t=(\d+)/.exec(url);
  return match ? Number(match[1]) : null;
}
