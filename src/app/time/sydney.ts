/** Everything on screen is Sydney time, whatever the phone thinks. */
const TIME_ZONE = 'Australia/Sydney';

const timeFormat = new Intl.DateTimeFormat('en-AU', {
  timeZone: TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const dateFormat = new Intl.DateTimeFormat('en-AU', {
  timeZone: TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const HOUR = 3_600_000;

/** "12:30 pm" */
export function formatTime(at: number): string {
  // Some engines put a narrow no-break space or "p.m." in here; normalise so it reads the same.
  return timeFormat
    .format(at)
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/([ap])\.m\./i, '$1m')
    .toLowerCase();
}

interface Slot {
  readonly start: number | null;
  readonly end: number | null;
  readonly approx: boolean;
}

/** "1:00 pm to 2:00 pm", "About 1:00 pm to 2:00 pm", "From 1:00 pm" or "Time to be confirmed" */
export function formatSlot({ start, end, approx }: Slot): string {
  if (start === null) {
    return 'Time to be confirmed';
  }
  if (end === null) {
    return `From ${approx ? 'about ' : ''}${formatTime(start)}`;
  }
  return `${approx ? 'About ' : ''}${formatTime(start)} to ${formatTime(end)}`;
}

/** "Sunday 27 December" */
export function formatDate(at: number): string {
  return dateFormat.format(at).replace(',', '');
}

/**
 * Which night out a moment belongs to, as YYYY-MM-DD. Nights run until 5 am, so a 1 am kebab
 * still counts towards the day before.
 */
export function nightOf(at: number): string {
  const parts = partsFormat.formatToParts(at - 5 * HOUR);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Parses an ISO date-time. If someone hand-edits the JSON and forgets the offset, assume Sydney
 * summer time rather than whatever zone the phone is in. Returns null when it isn't a date.
 */
export function parseInstant(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    return null;
  }
  const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const ms = Date.parse(hasOffset ? value : `${value}+11:00`);
  return Number.isNaN(ms) ? null : ms;
}

/** "1d 4h 12m", "2h 05m 09s" or "4m 09s". Rounds up so it never shows zero early. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${hours}h ${pad(minutes)}m`;
  }
  if (hours > 0) {
    return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${minutes}m ${pad(seconds)}s`;
}

/** "just now", "5 min ago", "2 hr ago", "3 days ago" */
export function formatAgo(at: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - at) / 60_000);
  if (minutes < 1) {
    return 'just now';
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hr ago`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}
