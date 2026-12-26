import { EGGS, LAST_DRINKS } from './eggs';
import { Stop } from '../data/models';
import { crawlMoment } from '../time/schedule';
import { formatCountdown, formatDate, formatSlot, formatTime, nightOf } from '../time/sydney';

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
      const following = stops.at(stops.indexOf(next) + 1);
      const day =
        next.start === null || nightOf(next.start) === nightOf(now)
          ? ''
          : `${formatDate(next.start)}, `;
      return {
        eyebrow: moment.phase === 'before' ? 'First stop' : 'Next stop',
        title: next.name,
        countdown:
          next.start === null
            ? null
            : { label: 'Starts in', value: formatCountdown(next.start - now) },
        detail: day ? `${day}${lowerFirst(formatSlot(next))}` : formatSlot(next),
        stop: next,
        then: thenLine(following),
      };
    }
    case 'at-stop': {
      const { end } = moment.stop;
      return {
        eyebrow: 'Now at',
        title: moment.stop.name,
        countdown:
          end === null ? null : { label: 'Time left here', value: formatCountdown(end - now) },
        detail:
          end === null ? formatSlot(moment.stop) : `Until ${about(moment.stop)}${formatTime(end)}`,
        stop: moment.stop,
        then: thenLine(moment.next),
      };
    }
    case 'after-last':
      if (now >= Date.parse(`${nightOf(now)}T22:00+11:00`)) {
        return plain(
          'Last drinks',
          `“${LAST_DRINKS.line}”`,
          `“${LAST_DRINKS.reply}” ${LAST_DRINKS.by}. Get home safe.`,
        );
      }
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
  if (!next) {
    return 'Then nothing planned';
  }
  return next.start === null
    ? `Then ${next.name}`
    : `Then ${next.name} at ${about(next)}${formatTime(next.start)}`;
}

function about(stop: Stop): string {
  return stop.approx ? 'about ' : '';
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
