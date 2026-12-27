import { directionsUrl } from './maps';
import { parseItinerary, parseStatus } from './models';
import itinerary from '../../../data/itinerary.json';
import status from '../../../data/status.json';

const goodStop = {
  id: 'a',
  name: 'A',
  start: '2026-12-27T13:00:00+11:00',
  end: '2026-12-27T14:00:00+11:00',
  address: '1 Test St',
  status: 'confirmed',
};

describe('data files', () => {
  it('ships an itinerary and status the app can read in full', () => {
    expect(parseItinerary(itinerary)?.stops.length).toBe(itinerary.stops.length);
    expect(parseStatus(status)?.people.length).toBe(status.people.length);
  });

  it('keeps stops in file order and skips broken ones', () => {
    const second = { ...goodStop, id: 'b', start: '2026-12-27T12:00:00+11:00' };
    const parsed = parseItinerary({ stops: [goodStop, null, { id: 'nameless' }, second] });
    expect(parsed?.stops.map((stop) => stop.id)).toEqual(['a', 'b']);
  });

  it('keeps stops with no times, and drops ends that make no sense', () => {
    const parsed = parseItinerary({
      stops: [
        { name: 'Untimed' },
        { ...goodStop, end: undefined },
        { ...goodStop, end: '2026-12-27T11:00:00+11:00' },
        { ...goodStop, start: 'later' },
      ],
    });
    const start = Date.parse(goodStop.start);
    expect(parsed?.stops.map((stop) => [stop.start, stop.end])).toEqual([
      [null, null],
      [start, null],
      [start, null],
      [null, null],
    ]);
  });

  it('treats an unknown status as unconfirmed', () => {
    expect(parseItinerary({ stops: [{ ...goodStop, status: 'yep' }] })?.stops[0].status).toBe(
      'tbc',
    );
  });

  it('rejects files that are unusable as a whole', () => {
    for (const bad of [null, [], 'x', {}, { stops: {} }, { stops: [{}] }]) {
      expect(parseItinerary(bad)).toBeNull();
    }
    for (const bad of [null, {}, { people: null }]) {
      expect(parseStatus(bad)).toBeNull();
    }
  });

  it('skips bad people and events, and treats a blank banner as none', () => {
    const parsed = parseStatus({
      updatedAt: 'whenever',
      banner: '  ',
      people: [
        {
          name: 'Test Person',
          log: [
            { at: 'x', type: 'in' },
            { at: '2026-12-27T12:00:00+11:00', type: 'in' },
          ],
        },
        { id: 'nameless' },
        7,
      ],
    });
    expect(parsed).toMatchObject({ updatedAt: null, banner: null });
    expect(parsed?.people).toHaveLength(1);
    expect(parsed?.people[0].log).toHaveLength(1);
  });

  it('reads merges and hidden names, skipping junk', () => {
    expect(
      parseStatus({ people: [], merge: { James: 'Jimbo', Bad: 3 }, hide: ['Joker', 4] }),
    ).toMatchObject({ merge: [{ from: 'James', to: 'Jimbo' }], hide: ['Joker'] });
    expect(parseStatus({ people: [] })).toMatchObject({ merge: [], hide: [] });
  });

  it('encodes directions links', () => {
    expect(directionsUrl({ name: 'Beer & Leisure', address: '1 Test St' })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Beer%20%26%20Leisure%2C%201%20Test%20St',
    );
  });
});

describe('menus', () => {
  const menusOf = (menus: unknown) =>
    parseItinerary({ stops: [{ name: 'A', menus }] })?.stops[0].menus;

  it('keeps what it can read', () => {
    expect(
      menusOf([
        { name: 'Food', items: [{ name: 'Fries', price: '$10' }, { price: '$4' }, 'x'] },
        { name: 'Empty', items: [] },
        3,
      ]),
    ).toEqual([{ name: 'Food', items: [{ name: 'Fries', price: '$10', about: null }] }]);
  });

  it('links to an online menu, but only a web page', () => {
    const link = (menuUrl: unknown) =>
      parseItinerary({ stops: [{ name: 'A', menuUrl }] })?.stops[0].menuUrl;
    expect(link('https://example.com/menu')).toBe('https://example.com/menu');
    expect(link('javascript:alert(1)')).toBeNull();
    expect(link('nope')).toBeNull();
    expect(link(undefined)).toBeNull();
  });

  it('is empty when there are none', () => {
    expect(menusOf(undefined)).toEqual([]);
  });
});
