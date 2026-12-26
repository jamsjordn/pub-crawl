import { Stop } from '../data/models';
import { nightOf } from './sydney';

export type CrawlMoment =
  | { readonly phase: 'no-plan' }
  | { readonly phase: 'before'; readonly next: Stop }
  | { readonly phase: 'at-stop'; readonly stop: Stop; readonly next: Stop | null }
  | { readonly phase: 'between'; readonly previous: Stop; readonly next: Stop }
  | { readonly phase: 'after-last'; readonly last: Stop }
  | { readonly phase: 'over' };

export type StopState = 'done' | 'current' | 'upcoming';

/** The last stop whose start has passed. Stops without a time can't be it. */
function lastStarted(stops: readonly Stop[], now: number): number {
  return stops.findLastIndex((stop) => stop.start !== null && stop.start <= now);
}

/** The night isn't over until 5 am, plan or no plan. Never over while nothing has a time. */
function isOver(stops: readonly Stop[], now: number): boolean {
  const last = stops.findLast((stop) => stop.start !== null);
  return !!last && last.start !== null && nightOf(now) > nightOf(last.start);
}

/**
 * Where the crawl is up to. Stops are in visiting order and may not have times yet. A stop includes
 * its start instant and excludes its end; without an end it runs until the next one starts.
 */
export function crawlMoment(stops: readonly Stop[], now: number): CrawlMoment {
  if (stops.length === 0) {
    return { phase: 'no-plan' };
  }
  if (isOver(stops, now)) {
    return { phase: 'over' };
  }
  const index = lastStarted(stops, now);
  const next = stops.at(index + 1) ?? null;
  if (index === -1) {
    return { phase: 'before', next: stops[0] };
  }
  const latest = stops[index];
  if (latest.end === null || now < latest.end) {
    return { phase: 'at-stop', stop: latest, next };
  }
  return next
    ? { phase: 'between', previous: latest, next }
    : { phase: 'after-last', last: latest };
}

export function stopState(stops: readonly Stop[], index: number, now: number): StopState {
  const latest = lastStarted(stops, now);
  if (index < latest || isOver(stops, now)) {
    return 'done';
  }
  if (index > latest) {
    return 'upcoming';
  }
  const { end } = stops[index];
  return end === null || now < end ? 'current' : 'done';
}
