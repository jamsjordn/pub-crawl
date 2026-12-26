import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CrewList } from './crew-list';
import { VoteDialog } from './vote-dialog';
import { KICKED } from './votekick';

interface Target {
  readonly id: string;
  readonly name: string;
}

/** Casting a vote or taking it back, from the crew list or the bandwagon banner. */
@Injectable({ providedIn: 'root' })
export class VoteAction {
  private readonly list = inject(CrewList);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  cast(member: Target): void {
    this.dialog
      .open<VoteDialog, string, boolean>(VoteDialog, { data: member.name, width: '400px' })
      .afterClosed()
      .subscribe((sure) => {
        if (sure) {
          this.send(member);
        }
      });
  }

  async takeBack(member: Target): Promise<void> {
    try {
      const done = this.list.takeBackVote(member.id);
      this.say(`You took back your vote against ${member.name}.`);
      await done;
    } catch {
      this.say("That didn't go through. Try again.");
    }
  }

  private send(member: Target): void {
    // Things may have moved on while they were deciding.
    if (!this.list.canVote(member.id)) {
      this.say(`Too late to vote on ${member.name}.`);
      return;
    }
    const failed = () => this.say("Your vote didn't go through. Try again.");
    const count = (this.list.votes().get(member.id)?.count ?? 0) + 1;
    try {
      this.list.vote(member.name).sent.catch(failed);
      this.say(
        count >= KICKED
          ? `🥾 ${member.name} has been booted.`
          : `🥾 You voted to boot ${member.name}.`,
      );
    } catch {
      failed();
    }
  }

  private say(message: string): void {
    this.snackBar.open(message, undefined, { duration: 5000 });
  }
}
