import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { Install } from './install';

export const PUSH_KEY = 'gooch-week.push';

export interface PushBackend {
  subscribe(): Promise<void>;
  unsubscribe(): Promise<void>;
}

/** Null when notifications aren't set up. */
export const PUSH_BACKEND = new InjectionToken<PushBackend | null>('PUSH_BACKEND');

/** Whether this phone gets notified about banners and changes to the plan. */
@Injectable({ providedIn: 'root' })
export class Push {
  private readonly backend = inject(PUSH_BACKEND);
  private readonly supported =
    this.backend !== null &&
    !inject(Install).needsHomeScreen &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  private readonly choice = signal(recall());

  readonly busy = signal(false);
  readonly on = computed(() => this.supported && this.choice() === 'on');
  readonly offered = computed(() => this.supported && this.choice() === null);

  constructor() {
    if (this.choice() === 'on' && this.supported) {
      if (Notification.permission === 'granted') {
        // Registrations expire now and then, so renew on each visit.
        this.backend?.subscribe().catch(() => undefined);
      } else {
        this.remember(null);
      }
    }
  }

  /** Resolves to how it went. Call straight from a tap, or phones refuse to ask. */
  async turnOn(): Promise<'on' | 'refused' | 'failed'> {
    this.busy.set(true);
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        return 'refused';
      }
      await this.backend?.subscribe();
      this.remember('on');
      return 'on';
    } catch {
      return 'failed';
    } finally {
      this.busy.set(false);
    }
  }

  async turnOff(): Promise<boolean> {
    this.busy.set(true);
    try {
      await this.backend?.unsubscribe();
      this.remember(null);
      return true;
    } catch {
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  dismiss(): void {
    this.remember('no');
  }

  private remember(choice: 'on' | 'no' | null): void {
    this.choice.set(choice);
    try {
      if (choice === null) {
        localStorage.removeItem(PUSH_KEY);
      } else {
        localStorage.setItem(PUSH_KEY, choice);
      }
    } catch {
      // Storage blocked. It'll ask again next time.
    }
  }
}

function recall(): 'on' | 'no' | null {
  try {
    const saved = localStorage.getItem(PUSH_KEY);
    return saved === 'on' || saved === 'no' ? saved : null;
  } catch {
    return null;
  }
}
