import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CrewList } from './crew-list';
import { KICKED } from './votekick';

/** Casting a vote, from the crew list or the bandwagon banner. */
@Injectable({ providedIn: 'root' })
export class VoteAction {
  private readonly list = inject(CrewList);
  private readonly snackBar = inject(MatSnackBar);

  cast(member: { id: string; name: string }): void {
    if (!this.list.canVote(member.id)) {
      return;
    }
    const failed = () =>
      this.snackBar.open("Your vote didn't go through. Try again.", undefined, { duration: 5000 });
    const count = (this.list.votes().get(member.id)?.count ?? 0) + 1;
    try {
      const { sent, undo } = this.list.vote(member.name);
      sent.catch(failed);
      this.snackBar
        .open(
          count >= KICKED
            ? `That's ${KICKED}. ${member.name} has been voted off.`
            : `Vote ${count} of ${KICKED} to kick ${member.name}.`,
          'Undo',
          { duration: 8000 },
        )
        .onAction()
        .subscribe(() => undo().catch(failed));
    } catch {
      failed();
    }
  }
}
