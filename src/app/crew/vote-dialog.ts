import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { BOOTS } from '../pages/eggs';

/** Closes with true to go ahead. */
@Component({
  selector: 'app-vote-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>🥾 Vote to boot {{ name }}?</h2>
    <mat-dialog-content>
      <p>
        If enough people agree, {{ name }} gets checked out and can't check back in for half an
        hour.
      </p>
      <p>The app won't show who voted. You can take your vote back while it's still running.</p>
      <p>“{{ egg.line }}” {{ egg.by }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" [mat-dialog-close]="false">Cancel</button>
      <button matButton="filled" type="button" [mat-dialog-close]="true">Vote to boot</button>
    </mat-dialog-actions>
  `,
  styles: `
    p + p {
      margin-top: 12px;
    }
  `,
})
export class VoteDialog {
  protected readonly egg = BOOTS;
  protected readonly name = inject<string>(MAT_DIALOG_DATA);
}
