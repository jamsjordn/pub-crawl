import { DataFeed } from './data-feed';

const KEY = 'test.feed';
const parse = (raw: unknown) =>
  typeof raw === 'object' && raw !== null && 'n' in raw ? (raw.n as number) : null;

function respond(body: string, options: { status?: number; url?: string } = {}) {
  return vi.fn(async (input: string) => {
    const response = new Response(body, { status: options.status ?? 200 });
    Object.defineProperty(response, 'url', { value: options.url ?? input });
    return response;
  });
}

describe('DataFeed', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'], now: 1_000_000 });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('fetches uncached with a cache-busting query and remembers the result', async () => {
    const fetch = respond('{"n":1}');
    vi.stubGlobal('fetch', fetch);
    const feed = new DataFeed('http://x/data/f.json', parse, KEY);
    await feed.refresh();
    expect(fetch).toHaveBeenCalledWith(
      'http://x/data/f.json?t=1000000',
      expect.objectContaining({ cache: 'no-store' }),
    );
    expect(feed.state()).toBe('live');
    expect(new DataFeed('http://x', parse, KEY).current()).toEqual({
      value: 1,
      fetchedAt: 1_000_000,
    });
  });

  it('keeps the last good copy when offline', async () => {
    vi.stubGlobal('fetch', respond('{"n":1}'));
    const feed = new DataFeed('http://x/f', parse, KEY);
    await feed.refresh();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await feed.refresh();
    expect(feed.state()).toBe('offline');
    expect(feed.current()?.value).toBe(1);
  });

  it('keeps the last good copy when the file is broken, missing or the wrong shape', async () => {
    vi.stubGlobal('fetch', respond('{"n":1}'));
    const feed = new DataFeed('http://x/f', parse, KEY);
    await feed.refresh();
    for (const broken of [respond('{"n":'), respond('', { status: 404 }), respond('{}')]) {
      vi.stubGlobal('fetch', broken);
      await feed.refresh();
      expect(feed.state()).toBe('unreadable');
      expect(feed.current()?.value).toBe(1);
    }
  });

  it('spots an old copy served by the service worker and never goes backwards', async () => {
    vi.stubGlobal('fetch', respond('{"n":2}'));
    const feed = new DataFeed('http://x/f', parse, KEY);
    await feed.refresh();
    vi.setSystemTime(2_000_000);
    vi.stubGlobal('fetch', respond('{"n":1}', { url: 'http://x/f?t=900000' }));
    await feed.refresh();
    expect(feed.state()).toBe('offline');
    expect(feed.current()).toEqual({ value: 2, fetchedAt: 1_000_000 });
  });

  it('survives junk in storage', () => {
    localStorage.setItem(KEY, '{nope');
    expect(new DataFeed('http://x/f', parse, KEY).current()).toBeNull();
  });
});
