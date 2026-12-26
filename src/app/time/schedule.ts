import { Stop } from '../data/models';
import { nightOf } from './sydney';

export type CrawlMoment =
  | { readonly phase: 'no-plan' }
  | { readonly phase: 'before'; readonly next: Stop }
  | { readonly phase: 'at-stop'; readonly stop: Stop; readonly next: Stop | null }
  | { readonly phase: 'between'; readonly previous: Stop; readonly next: Stop }
  | { readonly phase: 'after-last'; readonly last: Stop }
  | { readonly phase: 'over' };

/**
 * Where the crawl is up to. Expects stops sorted by start. A stop includes its start instant and
 * excludes its end; if two overlap, the later-starting one wins.
 */
export function crawlMoment(stops: readonly Stop[], now: number): CrawlMoment {
  if (stops.length === 0) {
    return { phase: 'no-plan' };
  }
  const next = stops.find((stop) => stop.start > now) ?? null;
  const current = stops.findLast((stop) => stop.start <= now && now < stop.end);
  if (current) {
    return { phase: 'at-stop', stop: current, next };
  }
  const previous = stops.findLast((stop) => stop.end <= now);
  if (next) {
    return previous ? { phase: 'between', previous, next } : { phase: 'before', next };
  }
  const last = stops[stops.length - 1];
  // The night isn't over until 5 am, plan or no plan.
  return nightOf(now) > nightOf(last.start) ? { phase: 'over' } : { phase: 'after-last', last };
}
