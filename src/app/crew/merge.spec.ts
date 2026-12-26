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
});
