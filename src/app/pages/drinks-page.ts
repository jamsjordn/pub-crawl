import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatRipple } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  DRINK_ICONS,
  DRINK_KINDS,
  DRINK_LABELS,
  Drink,
  DrinkKind,
  EXTRA_KINDS,
  ExtraKind,
  countByKind,
  isExtra,
} from '../drinks/drink';
import { CrawlData } from '../data/crawl-data';
import { DrinkStore } from '../drinks/drink-store';
import { GroupTotal } from '../drinks/group-total';
import { FIRST_DRINK, NO_SIGNAL, Quote } from './eggs';
import { NoteDialog } from '../drinks/note-dialog';
import { Clock } from '../time/clock';
import { formatDate, formatTime, nightOf } from '../time/sydney';

@Component({
  selector: 'app-drinks-page',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIcon,
    MatInputModule,
    MatProgressBar,
    MatRipple,
  ],
  templateUrl: './drinks-page.html',
  styleUrl: './drinks-page.scss',
})
export class DrinksPage {
  private readonly store = inject(DrinkStore);
  private readonly data = inject(CrawlData);
  private readonly clock = inject(Clock);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  /** The group's score once it's all over. From then on this page is read-only. */
  protected readonly final = computed(() => this.data.status()?.final ?? null);
  private readonly tonight = computed(() => this.final()?.night ?? nightOf(this.clock.now()));
  private readonly tonightsDrinks = computed(() => {
    const night = this.tonight();
    return this.store.drinks().filter((drink) => nightOf(drink.at) === night);
  });
  private readonly justAddedId = signal<string | null>(null);
  /** A lyric for the first water or mocktail of the night. */
  protected readonly addedEgg = signal<Quote | null>(null);
  protected readonly noSignalEgg = NO_SIGNAL;

  protected readonly group = inject(GroupTotal);
  protected readonly storageNotice = this.store.storageNotice;
  protected readonly draft = signal('');

  protected readonly tiles = computed(() => {
    const counts = countByKind(this.tonightsDrinks());
    return DRINK_KINDS.map((kind) => ({
      kind,
      label: DRINK_LABELS[kind],
      icon: DRINK_ICONS[kind],
      count: counts[kind],
    }));
  });

  protected readonly summary = computed(() => {
    const drinks = this.tonightsDrinks();
    const counts = countByKind(drinks);
    const real = drinks.filter((drink) => !isExtra(drink.kind)).length - counts.water;
    const line = [tallyLine(real, counts.water), extrasLine(counts)].filter(Boolean).join(', ');
    return this.final() ? line : `${line} today`;
  });

  protected readonly groupLine = computed(() => {
    const total = this.group.total();
    return total && tallyLine(total.drinks, total.waters);
  });

  protected readonly groupExtras = computed(() => {
    const total = this.group.total();
    return total && extrasLine(total.extras);
  });

  protected readonly finalLines = computed(() => {
    const final = this.final();
    return final && [tallyLine(final.drinks, final.waters), extrasLine({ ...final, bag: 0 })];
  });

  /** The freshly added drink, while it still wants a name. A list so each drink gets a new form. */
  protected readonly justAdded = computed(() =>
    this.store
      .drinks()
      .filter((drink) => drink.id === this.justAddedId())
      .map(describe),
  );

  /** Newest first, split by night. */
  protected readonly history = computed(() => {
    const nights = new Map<string, ReturnType<typeof describe>[]>();
    for (const drink of [...this.store.drinks()].reverse()) {
      const night = nightOf(drink.at);
      nights.set(night, [...(nights.get(night) ?? []), describe(drink)]);
    }
    return [...nights].map(([night, drinks]) => ({
      night,
      title:
        night === this.tonight() && !this.final()
          ? 'Today'
          : formatDate(Date.parse(`${night}T12:00+11:00`)),
      drinks,
    }));
  });

  constructor() {
    // Switching tabs mid-note shouldn't lose it.
    inject(DestroyRef).onDestroy(() => void this.saveDraft());
  }

  protected async add(kind: DrinkKind): Promise<void> {
    // A half-typed name belongs to the previous drink; keep it.
    await this.saveDraft();
    await this.attempt(async () => {
      const first = !this.tonightsDrinks().some((drink) => drink.kind === kind);
      const drink = await this.store.add(kind);
      this.addedEgg.set((first && FIRST_DRINK[kind]) || null);
      // Nobody needs the details of anything that isn't a drink.
      this.justAddedId.set(isExtra(kind) ? null : drink.id);
    });
  }

  protected async saveDraft(): Promise<void> {
    const id = this.justAddedId();
    const note = this.draft().trim();
    this.justAddedId.set(null);
    this.draft.set('');
    if (id && note) {
      await this.attempt(() => this.store.setNote(id, note));
    }
  }

  protected edit(drink: Drink): void {
    this.dialog
      .open<NoteDialog, Drink, string>(NoteDialog, { data: drink, width: '400px' })
      .afterClosed()
      .subscribe((note) => {
        if (note !== undefined) {
          void this.attempt(() => this.store.setNote(drink.id, note));
        }
      });
  }

  protected async remove(drink: Drink): Promise<void> {
    await this.attempt(async () => {
      await this.store.remove(drink.id);
      if (drink.id === this.justAddedId()) {
        this.justAddedId.set(null);
        this.draft.set('');
      }
      this.snackBar
        .open(`${DRINK_LABELS[drink.kind]} deleted`, 'Undo', { duration: 8000 })
        .onAction()
        .subscribe(() => void this.attempt(() => this.store.restore(drink)));
    });
  }

  private async attempt(change: () => Promise<void>): Promise<void> {
    try {
      await change();
    } catch {
      this.snackBar.open("That didn't save. Try again.", undefined, { duration: 5000 });
    }
  }
}

function tallyLine(drinks: number, waters: number): string {
  return `${drinks} ${drinks === 1 ? 'drink' : 'drinks'}, ${waters} ${waters === 1 ? 'water' : 'waters'}`;
}

const EXTRA_WORDS: Record<ExtraKind, readonly [one: string, many: string]> = {
  cigarette: ['smoke', 'smokes'],
  bag: ['bag', 'bags'],
  piss: ['piss', 'pisses'],
  shit: ['shit', 'shits'],
};

/** Only what there's been any of. Empty when there's been none. */
function extrasLine(counts: Readonly<Record<ExtraKind, number>>): string {
  return EXTRA_KINDS.filter((kind) => counts[kind] > 0)
    .map((kind) => `${counts[kind]} ${EXTRA_WORDS[kind][counts[kind] === 1 ? 0 : 1]}`)
    .join(', ');
}

function describe(drink: Drink) {
  return {
    drink,
    label: DRINK_LABELS[drink.kind],
    icon: DRINK_ICONS[drink.kind],
    time: formatTime(drink.at),
  };
}
