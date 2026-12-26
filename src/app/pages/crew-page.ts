import { Component, computed, inject } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { CrewMember, deriveCrew } from '../crew/crew-status';
import { CrawlData } from '../data/crawl-data';
import { Clock } from '../time/clock';
import { formatAgo, formatTime } from '../time/sydney';

function describe(member: CrewMember) {
  const times = [
    member.arrivedAt === null ? null : `Arrived ${formatTime(member.arrivedAt)}`,
    ...member.gaps.map((gap) => `Away ${formatTime(gap.from)} to ${formatTime(gap.to)}`),
    member.leftAt === null ? null : `Left ${formatTime(member.leftAt)}`,
  ].filter((line) => line !== null);
  return { id: member.id, name: member.name, initial: Array.from(member.name)[0], times };
}

@Component({
  selector: 'app-crew-page',
  imports: [MatIcon, MatProgressBar],
  templateUrl: './crew-page.html',
  styleUrl: './crew-page.scss',
})
export class CrewPage {
  private readonly data = inject(CrawlData);
  private readonly clock = inject(Clock);

  protected readonly loading = computed(() => this.data.statusState() === 'loading');
  protected readonly loaded = computed(() => this.data.status() !== null);

  protected readonly groups = computed(() => {
    const crew = deriveCrew(this.data.status()?.people ?? []);
    return [
      { id: 'on', title: 'On the crawl', members: crew.on.map(describe) },
      { id: 'left', title: 'Left', members: crew.left.map(describe) },
    ].filter((group) => group.members.length > 0);
  });

  protected readonly updated = computed(() => {
    const at = this.data.status()?.updatedAt ?? null;
    return at === null ? null : `List last changed ${formatAgo(at, this.clock.now())}`;
  });
}
