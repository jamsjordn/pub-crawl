import { signal } from '@angular/core';
import { patience } from './patience';

describe('patience', () => {
  afterEach(() => vi.restoreAllMocks());

  it('loads for ten seconds, then admits defeat until restarted', () => {
    const now = signal(1000);
    const ready = signal(false);
    const { loading, restart } = patience(now, ready);
    expect(loading()).toBe(true);
    now.set(11_000);
    expect(loading()).toBe(false);
    restart();
    expect(loading()).toBe(true);
    ready.set(true);
    expect(loading()).toBe(false);
  });

  it("doesn't pretend to load when the phone is offline", () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(patience(signal(0), signal(false)).loading()).toBe(false);
  });
});
