import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Drink, DrinkKind } from './drink';
import { DrinkStore } from './drink-store';
import { GroupUpdate, OPEN_GROUP, OpenGroup, Tally } from './group-connection';
import { GroupTotal } from './group-total';

const tally = (counts: Partial<Tally> = {}): Tally => ({
  beer: 0,
  wine: 0,
  spirits: 0,
  cocktail: 0,
  mocktail: 0,
  water: 0,
  cigarette: 0,
  bag: 0,
  piss: 0,
  shit: 0,
  ...counts,
});
const drink = (kind: DrinkKind, at = Date.now()): Drink => ({
  id: `${Math.random()}`,
  at,
  kind,
  note: 'secret',
});

describe('GroupTotal', () => {
  afterEach(() => vi.useRealTimers());

  async function setup(open?: OpenGroup) {
    const drinks = signal<readonly Drink[]>([]);
    const sent: Tally[] = [];
    let push!: (update: GroupUpdate) => void;
    const fake: OpenGroup = async (_night, onUpdate) => {
      push = onUpdate;
      return { send: async (value) => void sent.push(value), close: () => undefined };
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: DrinkStore, useValue: { drinks } },
        { provide: OPEN_GROUP, useValue: open ?? fake },
      ],
    });
    const group = TestBed.inject(GroupTotal);
    const settle = async () => {
      TestBed.tick();
      await Promise.resolve();
      await Promise.resolve();
      TestBed.tick();
    };
    await settle();
    const receive = async (update: GroupUpdate) => {
      push(update);
      await settle();
    };
    return { drinks, sent, group, settle, receive };
  }

  it('adds this phone to everyone else, and sends counts only', async () => {
    const { drinks, sent, group, settle, receive } = await setup();
    drinks.set([drink('beer'), drink('water'), drink('cigarette'), drink('bag')]);
    await settle();
    expect(group.total()).toBeNull();
    expect(sent).toEqual([]);
    await receive({
      mine: null,
      others: [tally({ beer: 3, mocktail: 1, water: 2, cigarette: 2 })],
      live: true,
    });
    expect(group.total()).toEqual({
      drinks: 5,
      waters: 3,
      extras: { cigarette: 3, bag: 0, piss: 0, shit: 0 },
      live: true,
    });
    expect(sent).toEqual([tally({ beer: 1, water: 1, cigarette: 1 })]);
  });

  it('sends nothing when there is nothing to add, and corrects a stale tally', async () => {
    const { sent, receive } = await setup();
    await receive({ mine: null, others: [], live: true });
    expect(sent).toEqual([]);
    await receive({ mine: tally({ beer: 2 }), others: [], live: true });
    expect(sent).toEqual([tally()]);
  });

  it("doesn't resend a refused tally until it changes", async () => {
    const { drinks, sent, settle, receive } = await setup();
    drinks.set([drink('beer')]);
    await receive({ mine: null, others: [], live: true });
    await receive({ mine: tally({ beer: 1 }), others: [], live: true });
    await receive({ mine: null, others: [], live: true });
    expect(sent).toHaveLength(1);
    drinks.update((items) => [...items, drink('wine')]);
    await settle();
    expect(sent).toHaveLength(2);
  });

  it('leaves out drinks from other nights and caps silly numbers', async () => {
    const { drinks, sent, receive } = await setup();
    drinks.set([
      drink('beer', Date.now() - 3 * 86_400_000),
      ...Array.from({ length: 60 }, () => drink('water')),
    ]);
    await receive({ mine: null, others: [], live: true });
    expect(sent).toEqual([tally({ water: 50 })]);
  });

  it('keeps the last total when the signal drops', async () => {
    const { group, receive } = await setup();
    await receive({ mine: null, others: [tally({ beer: 4 })], live: true });
    await receive({ mine: null, others: [tally({ beer: 4 })], live: false });
    expect(group.total()).toEqual({
      drinks: 4,
      waters: 0,
      extras: { cigarette: 0, bag: 0, piss: 0, shit: 0 },
      live: false,
    });
  });

  it('tries again when it cannot connect', async () => {
    vi.useFakeTimers();
    const open = vi.fn<OpenGroup>().mockRejectedValue(new Error('offline'));
    const { settle } = await setup(open);
    expect(open).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(15_000);
    await settle();
    expect(open).toHaveBeenCalledTimes(2);
  });
});
