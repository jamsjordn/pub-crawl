import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

/** The current time as a signal, ticking once a second and catching up when the phone wakes. */
@Injectable({ providedIn: 'root' })
export class Clock {
  private readonly current = signal(Date.now());
  readonly now = this.current.asReadonly();

  constructor() {
    const document = inject(DOCUMENT);
    const tick = () => this.current.set(Date.now());
    setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
  }
}
