import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CrewList } from './crew/crew-list';
import { VoteAction } from './crew/vote-action';
import { CrawlData } from './data/crawl-data';
import { Clock } from './time/clock';
import { formatAgo } from './time/sydney';
import { AppUpdate } from './ui/app-update';
import { Install } from './ui/install';
import { IconName } from './ui/icons';

interface Tab {
  readonly path: string;
  readonly label: string;
  readonly icon: IconName;
  readonly activeIcon: IconName;
}

@Component({
  selector: 'app-root',
  imports: [
    MatButtonModule,
    MatIcon,
    MatProgressBar,
    MatProgressSpinner,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly data = inject(CrawlData);
  private readonly clock = inject(Clock);
  private readonly router = inject(Router);
  protected readonly update = inject(AppUpdate);
  protected readonly crew = inject(CrewList);
  protected readonly votes = inject(VoteAction);

  // Created up front, because the browser may offer to install before the Now page has loaded.
  private readonly install = inject(Install);

  protected readonly tabs: readonly Tab[] = [
    { path: '/now', label: 'Now', icon: 'schedule', activeIcon: 'schedule_fill' },
    { path: '/plan', label: 'Plan', icon: 'route', activeIcon: 'route_fill' },
    { path: '/crew', label: 'Crew', icon: 'groups', activeIcon: 'groups_fill' },
    { path: '/drinks', label: 'Drinks', icon: 'sports_bar', activeIcon: 'sports_bar_fill' },
  ];

  protected readonly banner = computed(() => this.data.status()?.banner ?? null);

  protected readonly staleNotice = computed(() => {
    const stale = this.data.staleness();
    if (!stale) {
      return null;
    }
    const lead = stale.reason === 'offline' ? 'Offline' : "Couldn't read the latest update";
    return stale.fetchedAt === null
      ? `${lead}. Nothing saved to show yet.`
      : `${lead}. Updated ${formatAgo(stale.fetchedAt, this.clock.now())}.`;
  });

  /** True while a page's code is still downloading. */
  protected readonly opening = computed(() => this.router.currentNavigation() !== null);
  protected readonly refreshing = signal(false);

  protected async refresh(): Promise<void> {
    if (this.refreshing()) {
      return;
    }
    this.refreshing.set(true);
    this.update.check();
    // Long enough to see that something happened, even on a good connection.
    await Promise.all([this.data.refresh(), new Promise((resolve) => setTimeout(resolve, 600))]);
    this.refreshing.set(false);
  }
}
