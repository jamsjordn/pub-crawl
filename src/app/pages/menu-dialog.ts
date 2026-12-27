import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { Stop } from '../data/models';

@Component({
  selector: 'app-menu-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ stop.name }}</h2>
    <mat-dialog-content>
      @for (menu of stop.menus; track $index) {
        <h3>{{ menu.name }}</h3>
        <ul>
          @for (item of menu.items; track $index) {
            <li>
              <p class="item">
                <span>{{ item.name }}</span>
                <span class="price">{{ item.price }}</span>
              </p>
              @if (item.about) {
                <p class="about">{{ item.about }}</p>
              }
            </li>
          }
        </ul>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    h3 {
      color: var(--mat-sys-primary);
      font: var(--mat-sys-title-small);
    }
    ul + h3 {
      margin-top: 24px;
    }
    li {
      padding: 12px 0;
    }
    li + li {
      border-top: 1px solid var(--mat-sys-outline-variant);
    }
    .item {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      color: var(--mat-sys-on-surface);
      font: var(--mat-sys-title-medium);
    }
    .price {
      flex: none;
      max-width: 50%;
      text-align: right;
    }
    .about {
      margin-top: 4px;
      font: var(--mat-sys-body-medium);
    }
  `,
})
export class MenuDialog {
  protected readonly stop = inject<Stop>(MAT_DIALOG_DATA);
}
