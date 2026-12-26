import { EGGS } from './eggs';
import { Stop } from '../data/models';
import { crawlMoment } from '../time/schedule';
import { formatCountdown, formatDate, formatTime, nightOf } from '../time/sydney';

export interface Hero {
  readonly eyebrow: string;
  readonly title: string;
  readonly countdown: { readonly label: string; readonly value: string } | null;
  readonly detail: string | null;
  /** The venue to head for, when there is one. */
  readonly stop: Stop | null;
  readonly then: string | null;
}

/** Turns the state of the crawl into what the top card says. */
export function hero(stops: readonly Stop[], now: number): Hero {
  const moment = crawlMoment(stops, now);
  switch (moment.phase) {
    case 'no-plan':
      return plain('Next stop', 'No plan yet', 'Stops will show up here once there are some.');
    case 'before':
    case 'between': {
      const { next } = moment;
      const following = stops.find((stop) => stop.start > next.start);
      const day = nightOf(next.start) === nightOf(now) ? '' : `${formatDate(next.start)}, `;
      return {
        eyebrow: moment.phase === 'before' ? 'First stop' : 'Next stop',
        title: next.name,
        countdown: { label: 'Starts in', value: formatCountdown(next.start - now) },
        detail: `${day}${formatTime(next.start)} to ${formatTime(next.end)}`,
        stop: next,
        then: thenLine(following),
      };
    }
    case 'at-stop':
      return {
        eyebrow: 'Now at',
        title: moment.stop.name,
        countdown: { label: 'Time left here', value: formatCountdown(moment.stop.end - now) },
        detail: `Until ${formatTime(moment.stop.end)}`,
        stop: moment.stop,
        then: thenLine(moment.next),
      };
    case 'after-last':
      return plain(
        'What now?',
        `“${EGGS.whatNext.line}”`,
        `${EGGS.whatNext.by}. That's every planned stop done, so stick with the crew.`,
      );
    case 'over':
      return plain(
        "That's a wrap",
        `“${EGGS.allOver.line}”`,
        `${EGGS.allOver.by}. Drink some water, eat something beige, have a lie down.`,
      );
  }
}

function plain(eyebrow: string, title: string, detail: string): Hero {
  return { eyebrow, title, countdown: null, detail, stop: null, then: null };
}

function thenLine(next: Stop | null | undefined): string {
  return next ? `Then ${next.name} at ${formatTime(next.start)}` : 'Then nothing planned';
}
