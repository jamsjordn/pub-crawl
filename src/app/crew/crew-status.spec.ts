import { Person } from '../data/models';
import { crewMember, deriveCrew } from './crew-status';

const person = (id: string, ...log: [number, 'in' | 'out'][]): Person => ({
  id,
  name: `Person ${id}`,
  log: log.map(([at, type]) => ({ at, type })),
});

describe('crewMember', () => {
  it('ignores people who have not turned up', () => {
    expect(crewMember(person('a'))).toBeNull();
  });

  it('is on after checking in', () => {
    expect(crewMember(person('a', [1, 'in']))).toMatchObject({
      on: true,
      arrivedAt: 1,
      leftAt: null,
      gaps: [],
    });
  });

  it('has left after checking out', () => {
    expect(crewMember(person('a', [1, 'in'], [5, 'out']))).toMatchObject({
      on: false,
      arrivedAt: 1,
      leftAt: 5,
    });
  });

  it('keeps the first arrival when someone leaves and comes back', () => {
    expect(crewMember(person('a', [1, 'in'], [5, 'out'], [9, 'in']))).toMatchObject({
      on: true,
      arrivedAt: 1,
      leftAt: null,
      gaps: [{ from: 5, to: 9 }],
    });
  });

  it('copes with out-of-order and repeated entries', () => {
    const messy = person('a', [5, 'out'], [1, 'in'], [2, 'in'], [6, 'out']);
    expect(crewMember(messy)).toMatchObject({ on: false, arrivedAt: 1, leftAt: 5 });
  });

  it('copes with a check-out that has no check-in', () => {
    expect(crewMember(person('a', [5, 'out']))).toMatchObject({
      on: false,
      arrivedAt: null,
      leftAt: 5,
      gaps: [],
    });
  });
});

describe('deriveCrew', () => {
  it('splits and orders the crew', () => {
    const crew = deriveCrew([
      person('late', [9, 'in']),
      person('early', [1, 'in']),
      person('gone-first', [1, 'in'], [3, 'out']),
      person('gone-last', [1, 'in'], [8, 'out']),
      person('no-show'),
    ]);
    expect(crew.on.map((member) => member.id)).toEqual(['early', 'late']);
    expect(crew.left.map((member) => member.id)).toEqual(['gone-last', 'gone-first']);
  });
});
