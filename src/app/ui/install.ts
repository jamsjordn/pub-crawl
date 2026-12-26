import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';

export const INSTALLED_KEY = 'gooch-week.installed';

/** How to install from here: `none` covers desktops, which don't need nagging. */
export type InstallRoute = 'ios' | 'android' | 'in-app' | 'none';

/** Chrome's event for showing its own install prompt. Not in the standard DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

export function isIos(userAgent: string, touchPoints: number): boolean {
  // iPads call themselves Macs, but Macs don't have touchscreens.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
}

export function installRoute(userAgent: string, touchPoints: number): InstallRoute {
  const ios = isIos(userAgent, touchPoints);
  const android = /Android/.test(userAgent);
  if (!ios && !android) {
    return 'none';
  }
  // Links opened inside chat and social apps can't be installed from there.
  return /FBAN|FBAV|FB_IAB|Instagram|; wv\)/.test(userAgent) ? 'in-app' : ios ? 'ios' : 'android';
}

/** Whether and how to offer adding the app to the home screen. */
@Injectable({ providedIn: 'root' })
export class Install {
  private readonly window = inject(DOCUMENT).defaultView!;
  private readonly route = installRoute(
    this.window.navigator.userAgent,
    this.window.navigator.maxTouchPoints,
  );
  private readonly nativePrompt = signal<BeforeInstallPromptEvent | null>(null);
  private readonly finished = signal(this.installed() || this.wasInstalled());

  /** True in an iPhone or iPad browser, where notifications can't work until it's installed. */
  readonly needsHomeScreen =
    isIos(this.window.navigator.userAgent, this.window.navigator.maxTouchPoints) &&
    !this.installed();

  /** What to show, or null for nothing. `button` means the browser will do the work. */
  readonly offer = computed(() => {
    if (this.finished()) {
      return null;
    }
    if (this.nativePrompt()) {
      return 'button';
    }
    return this.route === 'none' ? null : this.route;
  });

  constructor() {
    this.window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.nativePrompt.set(event as BeforeInstallPromptEvent);
      // Browsers only offer this when it isn't installed, so it must have been removed.
      this.finished.set(this.installed());
    });
    this.window.addEventListener('appinstalled', () => this.finish());
    if (this.installed()) {
      this.finish();
    }
  }

  async install(): Promise<void> {
    const event = this.nativePrompt();
    // Each event only works once. Chrome sends another if they change their mind.
    this.nativePrompt.set(null);
    await event?.prompt();
  }

  /** Remembered so ordinary tabs stop asking too. iPhones keep the two apart, so it can't help there. */
  private finish(): void {
    this.finished.set(true);
    try {
      this.window.localStorage.setItem(INSTALLED_KEY, '1');
    } catch {
      // Storage blocked. The card will show in ordinary tabs.
    }
  }

  private installed(): boolean {
    const { navigator } = this.window;
    return (
      ('standalone' in navigator && navigator.standalone === true) ||
      (this.window.matchMedia?.('(display-mode: standalone)').matches ?? false)
    );
  }

  private wasInstalled(): boolean {
    try {
      return this.window.localStorage.getItem(INSTALLED_KEY) !== null;
    } catch {
      return false;
    }
  }
}
