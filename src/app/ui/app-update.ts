import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';

/** Notices new app versions. Data-only deploys don't count, as the app itself hasn't changed. */
@Injectable({ providedIn: 'root' })
export class AppUpdate {
  private readonly updates = inject(SwUpdate);
  private readonly document = inject(DOCUMENT);
  private readonly isReady = signal(false);
  readonly ready = this.isReady.asReadonly();

  constructor() {
    if (!this.updates.isEnabled) {
      return;
    }
    this.updates.versionUpdates.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event.type === 'VERSION_READY') {
        this.isReady.set(true);
      }
    });
    this.updates.unrecoverable
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.isReady.set(true));
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') {
        this.check();
      }
    });
  }

  /** Looks for a new version now. `ready` turns true once one has downloaded. */
  check(): void {
    if (this.updates.isEnabled) {
      // Rejects when offline, which is no news.
      this.updates.checkForUpdate().catch(() => undefined);
    }
  }

  /** A reload is enough: the service worker serves the newest version to a fresh page. */
  apply(): void {
    this.document.defaultView?.location.reload();
  }
}
