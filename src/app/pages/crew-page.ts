import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CrewList } from '../crew/crew-list';
import { CrewMember } from '../crew/crew-status';
import { VoteAction } from '../crew/vote-action';
import { MateDialog } from '../crew/mate-dialog';
import { tidyName } from '../crew/merge';
import { CrawlData } from '../data/crawl-data';
import { CrewEvent } from '../data/models';
import { Clock } from '../time/clock';
import { formatAgo, formatTime } from '../time/sydney';
import { EGGS } from './eggs';

function describe(member: CrewMember) {
  const times = [
    member.arrivedAt === null ? null : `Arrived ${formatTime(member.arrivedAt)}`,
    ...member.gaps.map((gap) => `Away ${formatTime(gap.from)} to ${formatTime(gap.to)}`),
    member.leftAt === null
      ? null
      : `${member.kicked ? 'Voted off' : 'Left'} ${formatTime(member.leftAt)}`,
  ].filter((line) => line !== null);
  return {
    id: member.id,
    name: member.name,
    on: member.on,
    initial: Array.from(member.name)[0].toUpperCase(),
    times,
  };
}

@Component({
  selector: 'app-crew-page',
  imports: [MatButtonModule, MatFormFieldModule, MatIcon, MatInputModule, MatProgressBar],
  templateUrl: './crew-page.html',
  styleUrl: './crew-page.scss',
})
export class CrewPage {
  private readonly data = inject(CrawlData);
  private readonly clock = inject(Clock);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly list = inject(CrewList);
  protected readonly votes = inject(VoteAction);

  protected readonly egg = EGGS.nobodyHere;
  protected readonly draft = signal(this.list.myName() ?? '');

  protected readonly loading = computed(() => this.data.statusState() === 'loading');
  protected readonly loaded = computed(() => this.data.status() !== null || this.list.ready());

  protected readonly groups = computed(() => {
    const crew = this.list.crew();
    return [
      { id: 'on', title: 'On the crawl', members: crew.on.map(describe) },
      { id: 'left', title: 'Left', members: crew.left.map(describe) },
    ].filter((group) => group.members.length > 0);
  });

  protected readonly updated = computed(() => {
    const at = this.list.changedAt();
    return at === null ? null : `List last changed ${formatAgo(at, this.clock.now())}`;
  });

  protected checkMeIn(): void {
    const name = tidyName(this.draft());
    if (!name || !this.list.ready()) {
      return;
    }
    const before = this.list.myName();
    if (this.list.find(name)?.on) {
      // The organiser or a mate got there first.
      this.list.setMe(name);
      this.snackBar
        .open(`${name} was already checked in, so that's you now.`, 'Not me', { duration: 10_000 })
        .onAction()
        .subscribe(() => this.notMe());
      return;
    }
    this.list.setMe(name);
    this.record(name, 'in', () => this.list.setMe(before));
  }

  protected notMe(): void {
    this.list.setMe(null);
    this.draft.set('');
  }

  protected addMate(): void {
    this.dialog
      .open<MateDialog, void, string>(MateDialog, { width: '400px' })
      .afterClosed()
      .subscribe((typed) => {
        const name = tidyName(typed ?? '');
        if (!name) {
          return;
        }
        this.list.addMate(name);
        if (this.list.find(name)?.on) {
          this.snackBar.open(`${name} is already on the crawl.`, undefined, { duration: 6000 });
        } else {
          this.record(name, 'in');
        }
      });
  }

  protected record(name: string, type: CrewEvent['type'], onUndo?: () => void): void {
    const failed = () =>
      this.snackBar.open("That didn't go through. Try again.", undefined, { duration: 5000 });
    try {
      const { sent, undo } = this.list.record(name, type);
      const done = this.snackBar.open(
        `${name} checked ${type}${this.list.live() ? '' : '. Keep the app open until you have signal'}`,
        'Undo',
        { duration: 8000 },
      );
      sent.catch(() => {
        onUndo?.();
        failed();
      });
      done.onAction().subscribe(() => {
        onUndo?.();
        undo().catch(failed);
      });
    } catch {
      onUndo?.();
      failed();
    }
  }
}
