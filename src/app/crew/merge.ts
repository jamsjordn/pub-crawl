import { CrewEvent, CrawlStatus, Person } from '../data/models';
import { CheckIn } from './checkin-connection';
import { COOLDOWN_MS, Vote, tally } from './votekick';

/** Names that differ only in case or spacing are the same person. */
export function nameKey(name: string): string {
  return tidyName(name).toLowerCase();
}

export function tidyName(name: string): string {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ');
}

type Corrections = Pick<CrawlStatus, 'merge' | 'hide'>;

/** The name someone goes by once merges in status.json are applied. */
export function realName(name: string, corrections: Corrections | null): string {
  return corrections?.merge.find((entry) => nameKey(entry.from) === nameKey(name))?.to ?? name;
}

/** Votes grouped by who they're against, allowing for merged names. */
export function votesById(
  votes: readonly Vote[],
  corrections: Corrections | null,
): Map<string, Vote[]> {
  const groups = new Map<string, Vote[]>();
  for (const vote of votes) {
    const id = nameKey(realName(vote.target, corrections));
    groups.set(id, [...(groups.get(id) ?? []), vote]);
  }
  return groups;
}

/** One list from the organiser's check-ins and everyone's own, one person per name. */
export function mergePeople(
  status: CrawlStatus | null,
  checkIns: readonly CheckIn[],
  votes: readonly Vote[] = [],
): Person[] {
  const hidden = new Set(status?.hide.map(nameKey));
  const people = new Map<string, { id: string; name: string; log: CrewEvent[] }>();
  const add = (original: string, log: readonly CrewEvent[]) => {
    const name = realName(original, status);
    const id = nameKey(name);
    if (hidden.has(nameKey(original)) || hidden.has(id)) {
      return;
    }
    const person = people.get(id) ?? { id, name, log: [] };
    person.log.push(...log);
    people.set(id, person);
  };
  for (const person of status?.people ?? []) {
    add(person.name, person.log);
  }
  const kicks = new Map(
    [...votesById(votes, status)].map(([id, against]) => [id, tally(against, Infinity).kickedAt]),
  );
  for (const { name, at, type } of [...checkIns].sort((a, b) => a.at - b.at)) {
    // No sneaking back in early. The organiser's own list is above this.
    const barred = kicks
      .get(nameKey(realName(name, status)))
      ?.some((kick) => at > kick && at < kick + COOLDOWN_MS);
    if (type === 'out' || !barred) {
      add(name, [{ at, type }]);
    }
  }
  for (const [id, kickedAt] of kicks) {
    people.get(id)?.log.push(...kickedAt.map((at) => ({ at, type: 'out', kicked: true }) as const));
  }
  return [...people.values()];
}
