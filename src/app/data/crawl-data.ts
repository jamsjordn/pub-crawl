import { DOCUMENT, Injectable, computed, inject } from '@angular/core';
import { DataFeed } from './data-feed';
import { parseItinerary, parseStatus } from './models';

const POLL_MS = 30_000;

/** The shared, read-only side of the app: the plan and who's on the crawl. */
@Injectable({ providedIn: 'root' })
export class CrawlData {
  private readonly document = inject(DOCUMENT);
  private readonly itineraryFeed = new DataFeed(
    this.resolve('data/itinerary.json'),
    parseItinerary,
    'gooch-week.itinerary',
  );
  private readonly statusFeed = new DataFeed(
    this.resolve('data/status.json'),
    parseStatus,
    'gooch-week.status',
  );
  private readonly feeds = [this.itineraryFeed, this.statusFeed];

  readonly itinerary = computed(() => this.itineraryFeed.current()?.value ?? null);
  readonly itineraryState = this.itineraryFeed.state;
  readonly status = computed(() => this.statusFeed.current()?.value ?? null);
  readonly statusState = this.statusFeed.state;

  /** Set when what's on screen may be out of date, with the age of the oldest copy in use. */
  readonly staleness = computed(() => {
    const troubled = this.feeds.filter(
      (feed) => feed.state() === 'offline' || feed.state() === 'unreadable',
    );
    if (troubled.length === 0) {
      return null;
    }
    const ages = troubled.flatMap((feed) => feed.current()?.fetchedAt ?? []);
    return {
      reason: troubled.some((feed) => feed.state() === 'offline') ? 'offline' : 'unreadable',
      fetchedAt: ages.length > 0 ? Math.min(...ages) : null,
    } as const;
  });

  constructor() {
    const window = this.document.defaultView;
    const refreshIfVisible = () => {
      if (this.document.visibilityState === 'visible') {
        void this.refresh();
      }
    };
    void this.refresh();
    setInterval(refreshIfVisible, POLL_MS);
    this.document.addEventListener('visibilitychange', refreshIfVisible);
    window?.addEventListener('focus', refreshIfVisible);
    window?.addEventListener('online', refreshIfVisible);
    window?.addEventListener('offline', refreshIfVisible);
  }

  async refresh(): Promise<void> {
    await Promise.all(this.feeds.map((feed) => feed.refresh()));
  }

  private resolve(path: string): string {
    return new URL(path, this.document.baseURI).href;
  }
}
