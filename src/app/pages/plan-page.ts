import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { CrawlData } from '../data/crawl-data';
import { directionsUrl } from '../data/maps';
import { Clock } from '../time/clock';
import { stopState } from '../time/schedule';
import { formatDate, formatSlot } from '../time/sydney';
import { EGGS } from './eggs';

@Component({
  selector: 'app-plan-page',
  imports: [MatButtonModule, MatIcon, MatProgressBar],
  templateUrl: './plan-page.html',
  styleUrl: './plan-page.scss',
})
export class PlanPage {
  protected readonly egg = EGGS.whatNext;
  private readonly data = inject(CrawlData);
  private readonly clock = inject(Clock);

  protected readonly loading = computed(() => this.data.itineraryState() === 'loading');

  protected readonly plan = computed(() => {
    const itinerary = this.data.itinerary();
    if (!itinerary) {
      return null;
    }
    const now = this.clock.now();
    const first = itinerary.stops.find((stop) => stop.start !== null)?.start ?? null;
    return {
      date: first === null ? null : formatDate(first),
      stops: itinerary.stops.map((stop, index) => ({
        ...stop,
        time: formatSlot(stop),
        directions: directionsUrl(stop),
        state: stopState(itinerary.stops, index, now),
      })),
    };
  });
}
