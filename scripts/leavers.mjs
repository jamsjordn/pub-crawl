// Watches for people checking out and tells everyone who's opted in. Runs until 5 am, Sydney time.
// Needs FIREBASE_SERVICE_ACCOUNT, like notify.mjs. Names stay out of the log, which is public.
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { broadcast, connect } from './notify.mjs';

const STATUS = 'https://jamesjordan.dev/pub-crawl/data/status.json';
const MINUTE = 60_000;
/** Time to undo an accidental tap before everyone hears about it. */
export const SETTLE_MS = 45_000;
/** Going in and out again doesn't get another announcement for this long. */
export const REPEAT_MS = 30 * MINUTE;
const POLL_MS = 20_000;

const LINES = [
  (who) => `🔦 ${who} left the crawl. Check the gutters, then check they're getting home okay.`,
  (who) => `💨 Smoke bomb! ${who} vanished. Did anyone get a goodbye?`,
  (who) => `🕵️ ${who} disappeared. Smoke bomb or gutter? Someone go and look.`,
  (who) => `🪦 We lost ${who}. Check the gutters first, then the kebab shop.`,
];

const tidy = (name) => name.normalize('NFKC').trim().replace(/\s+/g, ' ');
const key = (name) => tidy(name).toLowerCase();

/** The night runs until 5 am, so that's when the date changes. */
export function nightOf(now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(
    now - 5 * 60 * MINUTE,
  );
}

export function message(names, count) {
  const who = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return { title: 'Gooch Week', body: LINES[count % LINES.length](who) };
}

/**
 * Who to announce, given every check-in and check-out since we last looked. `told` maps people to
 * the check-out last announced.
 */
export function leavers(events, status, told, now) {
  const merges = new Map(Object.entries(status.merge ?? {}).map(([from, to]) => [key(from), to]));
  const hidden = new Set((status.hide ?? []).map(key));
  const latest = new Map();
  for (const event of [...events].sort((a, b) => a.at - b.at)) {
    const name = tidy(merges.get(key(event.name)) ?? event.name);
    if (!hidden.has(key(event.name)) && !hidden.has(key(name))) {
      latest.set(key(name), { ...event, name });
    }
  }
  return [...latest]
    .filter(
      ([id, { type, at }]) =>
        type === 'out' && now - at >= SETTLE_MS && !(at - told.get(id) < REPEAT_MS),
    )
    .map(([id, { name, at }]) => ({ id, name, at }));
}

export async function watch({ account, until, log = console.log, wait = sleep, clock = Date.now }) {
  const night = nightOf(clock());
  const told = new Map();
  const since = clock();
  let google;
  let signedInAt = -Infinity;
  let count = 0;

  while (clock() < until && nightOf(clock()) === night) {
    try {
      if (clock() - signedInAt > 5 * MINUTE) {
        google = await connect(account, clock());
        signedInAt = clock();
      }
      const events = await checkInsSince(google, night, since);
      if (events.some((event) => event.type === 'out')) {
        const response = await fetch(`${STATUS}?t=${clock()}`);
        if (!response.ok) {
          throw new Error(`Reading the status failed: ${response.status}`);
        }
        const gone = leavers(events, await response.json(), told, clock());
        if (gone.length > 0) {
          await broadcast(
            google,
            message(
              gone.map(({ name }) => name),
              count,
            ),
            log,
          );
          count++;
          gone.forEach(({ id, at }) => told.set(id, at));
        }
      }
    } catch (error) {
      log(`Trying again shortly. ${error.message}`);
    }
    await wait(POLL_MS);
  }
}

/** Only what's new, because every document read counts towards Firebase's daily limit. */
async function checkInsSince({ db, call, must }, night, since) {
  const rows = must(
    await call(`${db}/nights/${night}:runQuery`, 'POST', {
      structuredQuery: {
        from: [{ collectionId: 'checkins' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'at' },
            op: 'GREATER_THAN',
            value: { timestampValue: new Date(since).toISOString() },
          },
        },
      },
    }),
    'Reading check-ins',
  );
  return rows
    .filter((row) => row.document)
    .map(({ document: { fields } }) => ({
      name: fields.name.stringValue,
      type: fields.type.stringValue,
      at: Date.parse(fields.at.timestampValue),
    }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let account;
  try {
    account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  } catch {
    // Not the parser's own message, which can quote the secret.
    throw new Error("FIREBASE_SERVICE_ACCOUNT isn't valid JSON. Paste the whole key file.");
  }
  // Signing in first, so a bad key fails the job instead of retrying all night.
  await connect(account);
  console.log('Watching for leavers.');
  await watch({ account, until: Date.now() + Number(process.env.WATCH_MINUTES ?? 340) * MINUTE });
  console.log('Done watching.');
}
