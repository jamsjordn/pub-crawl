import { TestBed } from '@angular/core/testing';
import { countByKind } from './drink';
import { DrinkStore } from './drink-store';
import { DRINKS_KEY, LocalDrinkStore } from './local-drink-store';

function freshStore(): DrinkStore {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [{ provide: DrinkStore, useClass: LocalDrinkStore }],
  });
  return TestBed.inject(DrinkStore);
}

describe('LocalDrinkStore', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('adds drinks with a time, kind and trimmed note, and survives a reload', async () => {
    const store = freshStore();
    const before = Date.now();
    await store.add('beer', '  Batch Pash the Magic Dragon ');
    await store.add('water');
    const [beer, water] = freshStore().drinks();
    expect(beer).toMatchObject({ kind: 'beer', note: 'Batch Pash the Magic Dragon' });
    expect(beer.at).toBeGreaterThanOrEqual(before);
    expect(water).toMatchObject({ kind: 'water', note: '' });
    expect(beer.id).not.toBe(water.id);
  });

  it('edits a note', async () => {
    const store = freshStore();
    const drink = await store.add('wine');
    await store.setNote(drink.id, 'House red');
    expect(store.drinks()[0].note).toBe('House red');
    expect(freshStore().drinks()[0].note).toBe('House red');
  });

  it('removes a drink and restores it to its old spot, once', async () => {
    let now = 1000;
    vi.spyOn(Date, 'now').mockImplementation(() => now++);
    const store = freshStore();
    const first = await store.add('beer');
    const second = await store.add('spirits');
    await store.remove(first.id);
    expect(store.drinks()).toEqual([second]);
    await store.restore(first);
    await store.restore(first);
    expect(store.drinks()).toEqual([first, second]);
  });

  it('ignores corrupt storage and unusable entries', () => {
    localStorage.setItem(DRINKS_KEY, '{nope');
    expect(freshStore().drinks()).toEqual([]);
    const good = { id: 'a', at: 1, kind: 'beer', note: '' };
    localStorage.setItem(
      DRINKS_KEY,
      JSON.stringify([null, { ...good, kind: 'petrol' }, { id: 'b' }, good]),
    );
    expect(freshStore().drinks()).toEqual([good]);
  });

  it('keeps counting and says so when the browser refuses to save', async () => {
    const store = freshStore();
    expect(store.storageNotice()).toContain('this phone only');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await store.add('beer');
    expect(store.drinks()).toHaveLength(1);
    expect(store.storageNotice()).toContain("won't let us save");
  });

  it('counts by kind', async () => {
    const store = freshStore();
    await store.add('beer');
    await store.add('beer');
    await store.add('water');
    expect(countByKind(store.drinks())).toEqual({
      beer: 2,
      wine: 0,
      spirits: 0,
      cocktail: 0,
      mocktail: 0,
      water: 1,
      cigarette: 0,
      bag: 0,
      piss: 0,
      shit: 0,
    });
  });
});
