import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DRINK_LABELS, Drink } from './drink';

/** Closes with the new note, or undefined when cancelled. */
@Component({
  selector: 'app-note-dialog',
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Edit {{ label }}</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline">
        <mat-label>What was it?</mat-label>
        <input
          matInput
          #note
          maxlength="120"
          autocomplete="off"
          enterkeyhint="done"
          [value]="drink.note"
          (keydown.enter)="ref.close(note.value)"
        />
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" (click)="ref.close()">Cancel</button>
      <button matButton type="button" (click)="ref.close(note.value)">Save</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-form-field {
      width: 100%;
      padding-top: 8px;
    }
  `,
})
export class NoteDialog {
  protected readonly ref = inject<MatDialogRef<NoteDialog, string>>(MatDialogRef);
  protected readonly drink = inject<Drink>(MAT_DIALOG_DATA);
  protected readonly label = DRINK_LABELS[this.drink.kind].toLowerCase();
}
