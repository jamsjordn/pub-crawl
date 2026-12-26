import { Person } from '../data/models';
import { crewMember } from './crew-status';
import { tally } from './votekick';

const MIN = 60_000;
/** One vote per entry, each from a new phone unless named. */
const votes = (...minutes: (number | [number, string])[]) =>
  minutes.map((entry, index) => {
    const [at, by] = Array.isArray(entry) ? entry : [entry, `phone-${index}`];
    return { id: `${index}`, target: 'Jimbo', by, at: at * MIN };
  });
const count = (list: ReturnType<typeof votes>, now: number) => tally(list, now * MIN).voters.size;

describe('tally', () => {
  it('counts each phone once', () => {
    expect(count(votes([1, 'a'], [2, 'a'], [3, 'b']), 4)).toBe(2);
  });

  it('needs the first two inside half an hour', () => {
    expect(count(votes(0, 29), 29)).toBe(2);
    expect(count(votes(0, 31), 31)).toBe(1);
    expect(count(votes(0), 31)).toBe(0);
  });

  it('keeps a rolling bandwagon going, until it stalls', () => {
    expect(count(votes(0, 1, 31), 32)).toBe(3);
    expect(count(votes(0, 1), 32)).toBe(0);
  });

  it('kicks on the fifth, then starts again', () => {
    const result = tally(votes(0, 1, 2, 3, 4, 5), 6 * MIN);
    expect(result.kickedAt).toEqual([4 * MIN]);
    expect(result.voters.size).toBe(1);
  });

  it('does not kick on four', () => {
    expect(tally(votes(0, 1, 2, 3, [4, 'phone-0']), 5 * MIN).kickedAt).toEqual([]);
  });

  it('lets the same people kick again', () => {
    const phones = ['a', 'b', 'c', 'd', 'e'];
    const round = (start: number) => phones.map((by, i): [number, string] => [start + i, by]);
    expect(tally(votes(...round(0), ...round(60)), 70 * MIN).kickedAt).toEqual([4 * MIN, 64 * MIN]);
  });
});

describe('a kicked crew member', () => {
  const person = (...log: Person['log'][number][]): Person => ({ id: 'j', name: 'Jimbo', log });

  it('is marked as voted off, and can come back', () => {
    const kicked = { at: 5, type: 'out', kicked: true } as const;
    expect(crewMember(person({ at: 1, type: 'in' }, kicked))).toMatchObject({
      on: false,
      leftAt: 5,
      kicked: true,
    });
    expect(crewMember(person({ at: 1, type: 'in' }, kicked, { at: 9, type: 'in' }))).toMatchObject({
      on: true,
      kicked: false,
    });
  });

  it('is not marked when they had already left', () => {
    expect(
      crewMember(
        person({ at: 1, type: 'in' }, { at: 3, type: 'out' }, { at: 5, type: 'out', kicked: true }),
      ),
    ).toMatchObject({ leftAt: 3, kicked: false });
  });
});
