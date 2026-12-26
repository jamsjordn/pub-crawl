import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { DRINK_KINDS, Drink, DrinkKind } from './drink';
import { DrinkStore } from './drink-store';

export const DRINKS_KEY = 'gooch-week.drinks';

@Injectable()
export class LocalDrinkStore extends DrinkStore {
  private readonly items = signal<readonly Drink[]>(read());
  private readonly saved = signal(true);

  readonly drinks = this.items.asReadonly();
  readonly storageNotice = computed(() =>
    this.saved()
      ? 'Saved on this phone only. Nobody else can see your tally.'
      : "This browser won't let us save. Your tally will vanish when you close the app.",
  );

  constructor() {
    super();
    // Keep two open tabs in agreement. A null key means storage was cleared.
    const sync = (event: StorageEvent) => {
      if (event.key === DRINKS_KEY || event.key === null) {
        this.items.set(read());
      }
    };
    window.addEventListener('storage', sync);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', sync));
  }

  async add(kind: DrinkKind, note = ''): Promise<Drink> {
    const drink: Drink = { id: newId(), at: Date.now(), kind, note: note.trim() };
    this.write([...this.items(), drink]);
    return drink;
  }

  async setNote(id: string, note: string): Promise<void> {
    this.write(
      this.items().map((drink) => (drink.id === id ? { ...drink, note: note.trim() } : drink)),
    );
  }

  async remove(id: string): Promise<void> {
    this.write(this.items().filter((drink) => drink.id !== id));
  }

  async restore(drink: Drink): Promise<void> {
    if (!this.items().some((existing) => existing.id === drink.id)) {
      this.write([...this.items(), drink].sort((a, b) => a.at - b.at));
    }
  }

  private write(drinks: readonly Drink[]): void {
    this.items.set(drinks);
    try {
      localStorage.setItem(DRINKS_KEY, JSON.stringify(drinks));
      this.saved.set(true);
    } catch {
      this.saved.set(false);
    }
  }
}

function read(): readonly Drink[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(DRINKS_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter(isDrink).sort((a, b) => a.at - b.at) : [];
  } catch {
    return [];
  }
}

function isDrink(value: unknown): value is Drink {
  const drink = value as Partial<Drink> | null;
  return (
    typeof drink === 'object' &&
    drink !== null &&
    typeof drink.id === 'string' &&
    typeof drink.at === 'number' &&
    typeof drink.note === 'string' &&
    DRINK_KINDS.includes(drink.kind as DrinkKind)
  );
}

function newId(): string {
  // randomUUID needs HTTPS or localhost; the fallback covers testing on a phone over plain HTTP.
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
