import { Person } from '../data/models';

export interface Gap {
  readonly from: number;
  readonly to: number;
}

export interface CrewMember {
  readonly id: string;
  readonly name: string;
  readonly on: boolean;
  /** First check-in, or null if the log only has a check-out. */
  readonly arrivedAt: number | null;
  /** Latest check-out, only while they're off the crawl. */
  readonly leftAt: number | null;
  /** Whether that check-out was the crew's idea. */
  readonly kicked: boolean;
  /** Times they left and came back. */
  readonly gaps: readonly Gap[];
}

export interface Crew {
  readonly on: readonly CrewMember[];
  readonly left: readonly CrewMember[];
}

/** Null when there's nothing usable in the log, i.e. they haven't turned up yet. */
export function crewMember(person: Person): CrewMember | null {
  const log = [...person.log].sort((a, b) => a.at - b.at);
  if (log.length === 0) {
    return null;
  }
  let on = false;
  let arrivedAt: number | null = null;
  let leftAt: number | null = null;
  let kicked = false;
  const gaps: Gap[] = [];
  for (const event of log) {
    if (event.type === 'in' && !on) {
      on = true;
      arrivedAt ??= event.at;
      if (leftAt !== null) {
        gaps.push({ from: leftAt, to: event.at });
      }
      leftAt = null;
      kicked = false;
    } else if (event.type === 'out' && (on || leftAt === null)) {
      on = false;
      leftAt = event.at;
      kicked = event.kicked === true;
    }
  }
  return { id: person.id, name: person.name, on, arrivedAt, leftAt, kicked, gaps };
}

/** On the crawl in order of arrival; left with the most recent departure first. */
export function deriveCrew(people: readonly Person[]): Crew {
  const members = people.map(crewMember).filter((member) => member !== null);
  return {
    on: members
      .filter((member) => member.on)
      .sort((a, b) => (a.arrivedAt ?? 0) - (b.arrivedAt ?? 0)),
    left: members.filter((member) => !member.on).sort((a, b) => (b.leftAt ?? 0) - (a.leftAt ?? 0)),
  };
}
