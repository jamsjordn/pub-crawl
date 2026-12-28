import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CrawlData } from '../data/crawl-data';
import { FinalScore } from '../data/models';
import { Drink, DrinkKind } from '../drinks/drink';
import { DrinkStore } from '../drinks/drink-store';
import { OPEN_GROUP } from '../drinks/group-connection';
import { provideIcons } from '../ui/icons';
import { DrinksPage } from './drinks-page';

/** Stands in for a networked store: every write lands a little later. */
class SlowStore extends DrinkStore {
  private readonly items = signal<readonly Drink[]>([]);
  readonly drinks = this.items.asReadonly();
  readonly storageNotice = signal('Shared with the crew');
  private nextId = 1;

  async add(kind: DrinkKind, note = '') {
    await Promise.resolve();
    const drink = { id: `${this.nextId++}`, at: Date.now(), kind, note };
    this.items.update((items) => [...items, drink]);
    return drink;
  }
  async setNote(id: string, note: string) {
    await Promise.resolve();
    this.items.update((items) => items.map((d) => (d.id === id ? { ...d, note } : d)));
  }
  async remove(id: string) {
    await Promise.resolve();
    this.items.update((items) => items.filter((d) => d.id !== id));
  }
  async restore(drink: Drink) {
    await Promise.resolve();
    this.items.update((items) => [...items, drink]);
  }
}

describe('DrinksPage', () => {
  async function setup(final: FinalScore | null = null) {
    TestBed.configureTestingModule({
      providers: [
        provideIcons(),
        { provide: DrinkStore, useClass: SlowStore },
        { provide: OPEN_GROUP, useValue: null },
        { provide: CrawlData, useValue: { status: signal({ final }) } },
      ],
    });
    const fixture = TestBed.createComponent(DrinksPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const click = async (selector: string) => {
      root.querySelector<HTMLElement>(selector)!.click();
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    return { root, click, store: TestBed.inject(DrinkStore), fixture };
  }

  it('adds in one tap through whatever store is provided', async () => {
    const { root, click, store } = await setup();
    await click('.tile.beer');
    await click('.tile.water');
    expect(store.drinks().map((drink) => drink.kind)).toEqual(['beer', 'water']);
    expect(root.querySelector('.tile.beer .tile-count')?.textContent).toBe('1');
    expect(root.textContent).toContain('1 drink, 1 water today');
    expect(root.textContent).toContain('Shared with the crew');
  });

  it('shows the score and takes nothing more once it is over', async () => {
    const night = '2026-12-27';
    const { root, store, fixture } = await setup({
      night,
      drinks: 72,
      waters: 13,
      cigarette: 12,
      piss: 20,
      shit: 1,
    });
    await store.restore({
      id: 'a',
      at: Date.parse(`${night}T20:00+11:00`),
      kind: 'beer',
      note: '',
    });
    await fixture.whenStable();
    expect(root.textContent).toContain('72 drinks, 13 waters');
    expect(root.textContent).toContain('12 smokes, 20 pisses, 1 shit');
    expect(root.querySelector('header')?.textContent).toMatch(/1 drink, 0 waters\s*$/);
    expect(root.querySelectorAll('button').length).toBe(0);
  });

  it('counts the extras apart from drinks, without asking for details', async () => {
    const { root, click } = await setup();
    await click('.tile.beer');
    await click('.tile.cigarette');
    await click('.tile.bag');
    await click('.tile.piss');
    await click('.tile.piss');
    await click('.tile.shit');
    expect(root.textContent).toContain('1 drink, 0 waters, 1 smoke, 1 bag, 2 pisses, 1 shit today');
    expect(root.querySelector('.added')).toBeNull();
  });

  it('keeps a half-typed note for the right drink when another is added', async () => {
    const { root, click, store } = await setup();
    await click('.tile.beer');
    const input = root.querySelector<HTMLInputElement>('.added input')!;
    input.value = 'Pash the Magic Dragon';
    input.dispatchEvent(new Event('input'));
    await click('.tile.water');
    expect(store.drinks().map((drink) => drink.note)).toEqual(['Pash the Magic Dragon', '']);
    expect(root.querySelector<HTMLInputElement>('.added input')!.value).toBe('');
  });

  it('deletes from history and offers undo', async () => {
    const { click, store } = await setup();
    await click('.tile.beer');
    await click('[aria-label^="Delete Beer"]');
    expect(store.drinks()).toEqual([]);
    const undo = document.querySelector<HTMLElement>('mat-snack-bar-container button')!;
    undo.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.drinks()).toHaveLength(1);
  });
});
