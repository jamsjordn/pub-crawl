import { CrawlStatus } from '../data/models';
import { deriveCrew } from './crew-status';
import { mergePeople } from './merge';

const status = (value: Partial<CrawlStatus>): CrawlStatus => ({
  updatedAt: null,
  banner: null,
  people: [],
  merge: [],
  hide: [],
  ...value,
});
const jimbo = { id: 'x', name: 'Jimbo', log: [{ at: 5, type: 'in' as const }] };

describe('mergePeople', () => {
  it('joins matching names, whatever the case or spacing', () => {
    const people = mergePeople(status({ people: [jimbo] }), [
      { name: ' jimbo ', at: 9, type: 'in' },
      { name: 'JIMBO', at: 12, type: 'out' },
    ]);
    expect(people.map((person) => person.name)).toEqual(['Jimbo']);
    expect(deriveCrew(people).left).toMatchObject([{ arrivedAt: 5, leftAt: 12 }]);
  });

  it('applies merges to later check-ins as well', () => {
    const people = mergePeople(
      status({ people: [jimbo], merge: [{ from: 'james', to: 'Jimbo' }] }),
      [
        { name: 'James', at: 2, type: 'in' },
        { name: 'James', at: 20, type: 'out' },
      ],
    );
    expect(people).toHaveLength(1);
    expect(deriveCrew(people).left).toMatchObject([{ name: 'Jimbo', arrivedAt: 2, leftAt: 20 }]);
  });

  it('hides names and works before the status file arrives', () => {
    const checkIns = [
      { name: 'Joker', at: 1, type: 'in' as const },
      { name: 'Ann', at: 2, type: 'in' as const },
    ];
    expect(mergePeople(null, checkIns)).toHaveLength(2);
    expect(mergePeople(status({ hide: ['joker'] }), checkIns).map((p) => p.name)).toEqual(['Ann']);
  });

  it('keeps a booted person out for half an hour, unless the organiser lets them in', () => {
    const MIN = 60_000;
    const votes = [1, 2, 3, 4, 5].map((n) => ({
      id: `${n}`,
      target: 'ann',
      by: `${n}`,
      at: n * MIN,
    }));
    const ann = (...minutes: number[]) =>
      minutes.map((at) => ({ name: 'Ann', at: at * MIN, type: 'in' as const }));
    const on = (value: CrawlStatus | null, ...minutes: number[]) =>
      deriveCrew(mergePeople(value, ann(...minutes), votes)).on.length === 1;
    expect(on(null, 0)).toBe(false);
    expect(on(null, 0, 20)).toBe(false);
    expect(on(null, 0, 36)).toBe(true);
    const letIn = [{ id: 'ann', name: 'Ann', log: [{ at: 10 * MIN, type: 'in' as const }] }];
    expect(on(status({ people: letIn }), 0)).toBe(true);
  });
});
