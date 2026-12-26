import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { CrewList } from '../crew/crew-list';
import { CrawlData } from '../data/crawl-data';
import { directionsUrl } from '../data/maps';
import { Clock } from '../time/clock';
import { Install } from '../ui/install';
import { hero } from './hero';

@Component({
  selector: 'app-now-page',
  imports: [MatButtonModule, MatIcon, MatProgressBar, RouterLink],
  templateUrl: './now-page.html',
  styleUrl: './now-page.scss',
})
export class NowPage {
  private readonly data = inject(CrawlData);
  private readonly clock = inject(Clock);
  private readonly list = inject(CrewList);

  protected readonly install = inject(Install);

  protected readonly directionsUrl = directionsUrl;
  protected readonly loading = computed(() => this.data.itineraryState() === 'loading');

  protected readonly hero = computed(() => {
    const itinerary = this.data.itinerary();
    return itinerary && hero(itinerary.stops, this.clock.now());
  });

  protected readonly crewLine = computed(() => {
    const on = this.list.crew().on.length;
    return on === 0 ? "No one's checked in yet" : `${on} on the crawl`;
  });
}
