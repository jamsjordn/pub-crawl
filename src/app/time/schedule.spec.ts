import { Stop } from '../data/models';
import { hero } from '../pages/hero';
import { crawlMoment, stopState } from './schedule';

const at = (time: string, day = '2026-12-27') => Date.parse(`${day}T${time}:00+11:00`);

function stop(name: string, start?: string, end?: string): Stop {
  return {
    id: name,
    name,
    start: start ? at(start) : null,
    end: end ? at(end) : null,
    approx: false,
    address: '1 Test St',
    note: null,
    status: 'confirmed',
  };
}

const first = stop('First', '12:00', '12:30');
const second = stop('Second', '13:00', '14:00');
const stops = [first, second];

describe('crawlMoment', () => {
  it('has no plan without stops', () => {
    expect(crawlMoment([], at('12:00'))).toEqual({ phase: 'no-plan' });
  });

  it('counts down to the first stop beforehand', () => {
    expect(crawlMoment(stops, at('11:59'))).toEqual({ phase: 'before', next: first });
  });

  it('starts a stop on the dot and ends it on the dot', () => {
    expect(crawlMoment(stops, at('12:00'))).toEqual({
      phase: 'at-stop',
      stop: first,
      next: second,
    });
    expect(crawlMoment(stops, at('12:30') - 1).phase).toBe('at-stop');
    expect(crawlMoment(stops, at('12:30'))).toEqual({
      phase: 'between',
      previous: first,
      next: second,
    });
  });

  it('knows when a stop is the last one', () => {
    expect(crawlMoment(stops, at('13:30'))).toEqual({ phase: 'at-stop', stop: second, next: null });
  });

  it('goes open-ended after the last stop until 5 am, then calls it', () => {
    expect(crawlMoment(stops, at('14:00'))).toEqual({ phase: 'after-last', last: second });
    expect(crawlMoment(stops, at('04:59', '2026-12-28')).phase).toBe('after-last');
    expect(crawlMoment(stops, at('05:00', '2026-12-28')).phase).toBe('over');
  });

  it('prefers the later stop when two overlap', () => {
    const overlap = stop('Overlap', '12:15', '12:45');
    const moment = crawlMoment([first, overlap, second], at('12:20'));
    expect(moment).toEqual({ phase: 'at-stop', stop: overlap, next: second });
  });

  it('moves straight on when stops are back to back', () => {
    const next = stop('Next', '12:30', '13:00');
    expect(crawlMoment([first, next], at('12:30'))).toMatchObject({ phase: 'at-stop', stop: next });
  });
});

describe('stops without times', () => {
  const walk = stop('Walk-in');
  const later = stop('Later');
  const last = stop('Last');
  const mixed = [first, walk, second, later, last];
  const card = (time: string, day?: string) => {
    const { eyebrow, title, then } = hero(mixed, at(time, day));
    return [eyebrow, title, then];
  };

  it('offers them in order around the timed ones', () => {
    expect(card('11:00')).toEqual(['First stop', 'First', 'Then Walk-in']);
    expect(card('12:10')).toEqual(['Now at', 'First', 'Then Walk-in']);
    expect(card('12:40')).toEqual(['Next stop', 'Walk-in', 'Then Second at 1:00 pm']);
    expect(card('13:10')).toEqual(['Now at', 'Second', 'Then Later']);
    expect(card('14:10')).toEqual(['Next stop', 'Later', 'Then Last']);
    expect(card('23:00')).toEqual(['Next stop', 'Later', 'Then Last']);
    expect(crawlMoment(mixed, at('05:00', '2026-12-28')).phase).toBe('over');
  });

  it("doesn't count down to a time that isn't set", () => {
    expect(hero(mixed, at('14:10'))).toMatchObject({
      countdown: null,
      detail: 'Time to be confirmed',
      stop: later,
    });
  });

  it('marks them done once a later stop has started', () => {
    const states = (time: string, day?: string) =>
      mixed.map((_, index) => stopState(mixed, index, at(time, day)));
    expect(states('11:00')).toEqual(Array(5).fill('upcoming'));
    expect(states('12:40')).toEqual(['done', 'upcoming', 'upcoming', 'upcoming', 'upcoming']);
    expect(states('13:10')).toEqual(['done', 'done', 'current', 'upcoming', 'upcoming']);
    expect(states('05:00', '2026-12-28')).toEqual(Array(5).fill('done'));
  });

  it('runs a stop with only a start until the next one starts', () => {
    const open = stop('Open', '12:00');
    expect(hero([open, second], at('12:59'))).toMatchObject({
      title: 'Open',
      countdown: null,
      detail: 'From 12:00 pm',
    });
    expect(hero([open, second], at('13:00')).title).toBe('Second');
    expect(hero([open], at('23:00')).title).toBe('Open');
  });

  it('works when nothing has a time', () => {
    expect(hero([walk, later], at('12:00'))).toMatchObject({ title: 'Walk-in', countdown: null });
  });
});

describe('hero', () => {
  it('includes the date only when the stop is on another day', () => {
    expect(hero(stops, at('12:00', '2026-12-26'))).toMatchObject({
      eyebrow: 'First stop',
      title: 'First',
      countdown: { value: '1d 0h 00m' },
      detail: 'Sunday 27 December, 12:00 pm to 12:30 pm',
      then: 'Then Second at 1:00 pm',
    });
    expect(hero(stops, at('11:00')).detail).toBe('12:00 pm to 12:30 pm');
  });

  it('says when times are rough', () => {
    const rough = stops.map((item) => ({ ...item, approx: true }));
    expect(hero(rough, at('11:00'))).toMatchObject({
      detail: 'About 12:00 pm to 12:30 pm',
      then: 'Then Second at about 1:00 pm',
    });
    expect(hero(rough, at('12:00', '2026-12-26')).detail).toBe(
      'Sunday 27 December, about 12:00 pm to 12:30 pm',
    );
    expect(hero(rough, at('12:10')).detail).toBe('Until about 12:30 pm');
  });

  it('counts down the time left at a stop', () => {
    expect(hero(stops, at('13:30'))).toMatchObject({
      title: 'Second',
      countdown: { label: 'Time left here', value: '30m 00s' },
      then: 'Then nothing planned',
    });
  });

  it('sends nobody anywhere once the plan runs out', () => {
    expect(hero(stops, at('15:00'))).toMatchObject({ countdown: null, stop: null });
  });
});
