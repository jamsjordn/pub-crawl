import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

/** Closes with a name, or undefined when cancelled. */
@Component({
  selector: 'app-mate-dialog',
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Check in a mate</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline">
        <mat-label>First name or nickname</mat-label>
        <input
          matInput
          #name
          maxlength="30"
          autocomplete="off"
          autocapitalize="words"
          enterkeyhint="done"
          (keydown.enter)="ref.close(name.value)"
        />
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" (click)="ref.close()">Cancel</button>
      <button matButton type="button" (click)="ref.close(name.value)">Check in</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-form-field {
      width: 100%;
      padding-top: 8px;
    }
  `,
})
export class MateDialog {
  protected readonly ref = inject<MatDialogRef<MateDialog, string>>(MatDialogRef);
}
