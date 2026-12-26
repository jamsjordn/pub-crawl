import { CrewEvent, CrawlStatus, Person } from '../data/models';
import { CheckIn } from './checkin-connection';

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

/** One list from the organiser's check-ins and everyone's own, one person per name. */
export function mergePeople(status: CrawlStatus | null, checkIns: readonly CheckIn[]): Person[] {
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
  for (const { name, at, type } of [...checkIns].sort((a, b) => a.at - b.at)) {
    add(name, [{ at, type }]);
  }
  return [...people.values()];
}
