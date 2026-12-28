import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { CrewList } from '../crew/crew-list';
import { CrawlData } from '../data/crawl-data';
import { directionsUrl } from '../data/maps';
import { Stop } from '../data/models';
import { Clock } from '../time/clock';
import { Install } from '../ui/install';
import { Push } from '../ui/push';
import { hero } from './hero';
import { MenuDialog } from './menu-dialog';

@Component({
  selector: 'app-now-page',
  imports: [MatButtonModule, MatIcon, MatProgressBar, MatProgressSpinner, RouterLink],
  templateUrl: './now-page.html',
  styleUrl: './now-page.scss',
})
export class NowPage {
  private readonly data = inject(CrawlData);
  private readonly clock = inject(Clock);
  private readonly list = inject(CrewList);

  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly install = inject(Install);
  protected readonly push = inject(Push);

  protected readonly directionsUrl = directionsUrl;
  protected readonly loading = computed(() => this.data.itineraryState() === 'loading');

  protected readonly hero = computed(() => {
    const itinerary = this.data.itinerary();
    return itinerary && hero(itinerary.stops, this.clock.now());
  });

  protected readonly finished = computed(() => !!this.data.status()?.final);

  protected readonly checkingCrew = this.list.loading;

  protected readonly crewLine = computed(() => {
    if (this.checkingCrew()) {
      return "Checking who's here";
    }
    const { on, left } = this.list.crew();
    if (on.length === 0) {
      return left.length > 0 ? "Everyone's gone home" : "No one's checked in yet";
    }
    return `${on.length} on the crawl`;
  });

  protected openMenu(stop: Stop): void {
    this.dialog.open(MenuDialog, { data: stop, width: '480px', autoFocus: 'dialog' });
  }

  protected async turnOnPush(): Promise<void> {
    const result = await this.push.turnOn();
    this.say(
      {
        on: "Notifications are on. We'll only ping you when something changes.",
        refused: "Your phone said no. You can allow notifications in this app's settings.",
        failed: "That didn't work. Check your signal and try again.",
      }[result],
    );
  }

  protected async turnOffPush(): Promise<void> {
    const done = await this.push.turnOff();
    this.say(
      done ? 'Notifications are off.' : "That didn't work. Check your signal and try again.",
    );
  }

  private say(message: string): void {
    this.snackBar.open(message, undefined, { duration: 6000 });
  }
}
