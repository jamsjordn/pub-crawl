import { parseInstant } from '../time/sydney';

export type StopStatus = 'confirmed' | 'tbc';

export interface MenuItem {
  readonly name: string;
  readonly price: string | null;
  readonly about: string | null;
}

export interface Menu {
  readonly name: string;
  readonly items: readonly MenuItem[];
}

export interface Stop {
  readonly id: string;
  readonly name: string;
  /** Null until a time is set. */
  readonly start: number | null;
  /** Null when it's open-ended, and always when there's no start. */
  readonly end: number | null;
  /** The times are a rough guide. */
  readonly approx: boolean;
  readonly address: string;
  readonly note: string | null;
  readonly status: StopStatus;
  /** Usually none until someone gets there and sends a photo. */
  readonly menus?: readonly Menu[];
  /** The venue's own online menu. */
  readonly menuUrl?: string | null;
}

export interface Itinerary {
  /** In visiting order, as listed in the file. */
  readonly stops: readonly Stop[];
}

export interface CrewEvent {
  readonly at: number;
  readonly type: 'in' | 'out';
  /** Set when the crew voted them off. */
  readonly kicked?: boolean;
}

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly log: readonly CrewEvent[];
}

/** The group's score once the crawl is over. */
export interface FinalScore {
  /** The date the crawl started, like 2026-12-27. */
  readonly night: string;
  readonly drinks: number;
  readonly waters: number;
  readonly cigarette: number;
  readonly piss: number;
  readonly shit: number;
}

export interface CrawlStatus {
  readonly updatedAt: number | null;
  readonly banner: string | null;
  /** Set when it's all over, which makes the app read-only. */
  readonly final?: FinalScore | null;
  readonly people: readonly Person[];
  /** Two names, one person: `from` is shown as `to`. */
  readonly merge: readonly { readonly from: string; readonly to: string }[];
  /** Names to leave off the list, whoever added them. */
  readonly hide: readonly string[];
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/** Only https, so a typo can't turn into something that isn't a web page. */
function webLink(value: unknown): string | null {
  const link = text(value);
  return link !== null && URL.canParse(link) && new URL(link).protocol === 'https:' ? link : null;
}

function compact<T>(items: readonly (T | null)[]): T[] {
  return items.filter((item): item is T => item !== null);
}

function parseMenuItem(raw: unknown): MenuItem | null {
  const name = isObject(raw) ? text(raw['name']) : null;
  return isObject(raw) && name !== null
    ? { name, price: text(raw['price']), about: text(raw['about']) }
    : null;
}

function parseMenu(raw: unknown): Menu | null {
  if (!isObject(raw) || !Array.isArray(raw['items'])) {
    return null;
  }
  const items = compact(raw['items'].map(parseMenuItem));
  return items.length > 0 ? { name: text(raw['name']) ?? 'Menu', items } : null;
}

function parseStop(raw: unknown): Stop | null {
  if (!isObject(raw)) {
    return null;
  }
  const name = text(raw['name']);
  const start = parseInstant(raw['start']);
  const end = parseInstant(raw['end']);
  if (name === null) {
    return null;
  }
  return {
    id: text(raw['id']) ?? name,
    name,
    start,
    // An end that makes no sense is worse than none.
    end: start !== null && end !== null && end > start ? end : null,
    approx: raw['approx'] === true,
    address: text(raw['address']) ?? '',
    note: text(raw['note']),
    // Anything we don't recognise is treated as unconfirmed, the safer assumption.
    status: raw['status'] === 'confirmed' ? 'confirmed' : 'tbc',
    menus: Array.isArray(raw['menus']) ? compact(raw['menus'].map(parseMenu)) : [],
    menuUrl: webLink(raw['menuUrl']),
  };
}

function parseEvent(raw: unknown): CrewEvent | null {
  if (!isObject(raw)) {
    return null;
  }
  const at = parseInstant(raw['at']);
  const type = raw['type'];
  return at !== null && (type === 'in' || type === 'out')
    ? { at, type, ...(raw['kicked'] === true && { kicked: true }) }
    : null;
}

function parseFinal(raw: unknown): FinalScore | null {
  if (!isObject(raw) || !/^\d{4}-\d\d-\d\d$/.test(text(raw['night']) ?? '')) {
    return null;
  }
  const count = (key: string) => (typeof raw[key] === 'number' ? raw[key] : 0);
  return {
    night: text(raw['night'])!,
    drinks: count('drinks'),
    waters: count('waters'),
    cigarette: count('cigarette'),
    piss: count('piss'),
    shit: count('shit'),
  };
}

function parsePerson(raw: unknown): Person | null {
  if (!isObject(raw)) {
    return null;
  }
  const name = text(raw['name']);
  if (name === null) {
    return null;
  }
  const log = Array.isArray(raw['log']) ? compact(raw['log'].map(parseEvent)) : [];
  return { id: text(raw['id']) ?? name, name, log };
}

/**
 * These files are edited by hand on a phone, so one bad entry is skipped rather than sinking the
 * lot. Null means the file as a whole is unusable and the last good copy should stay up.
 */
export function parseItinerary(raw: unknown): Itinerary | null {
  if (!isObject(raw) || !Array.isArray(raw['stops'])) {
    return null;
  }
  const stops = compact(raw['stops'].map(parseStop));
  if (stops.length === 0 && raw['stops'].length > 0) {
    return null;
  }
  return { stops };
}

export function parseStatus(raw: unknown): CrawlStatus | null {
  if (!isObject(raw) || !Array.isArray(raw['people'])) {
    return null;
  }
  return {
    updatedAt: parseInstant(raw['updatedAt']),
    banner: text(raw['banner']),
    final: parseFinal(raw['final']),
    people: compact(raw['people'].map(parsePerson)),
    merge: isObject(raw['merge'])
      ? Object.entries(raw['merge']).flatMap(([from, value]) => {
          const to = text(value);
          return to === null ? [] : [{ from, to }];
        })
      : [],
    hide: Array.isArray(raw['hide']) ? compact(raw['hide'].map(text)) : [],
  };
}
