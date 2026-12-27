// Runs after each deploy. Tells everyone who's opted in about a new banner or changed times.
// Needs FIREBASE_SERVICE_ACCOUNT, the JSON key from Firebase's project settings.
import { createSign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const SITE = 'https://jamesjordan.dev/pub-crawl/';
const HOUR = 3_600_000;

const time = (iso) =>
  new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(Date.parse(iso))
    .replace(/[\u202f\u00a0]/g, ' ')
    .toLowerCase();

/** What to say about the plan right now, or null when there's nothing left of it. */
export function planLine(stops, now) {
  const about = (stop) => (stop.approx ? 'about ' : '');
  const index = stops.findLastIndex((stop) => stop.start && Date.parse(stop.start) <= now);
  const current = stops[index];
  const next = stops[index + 1];
  if (current && now - Date.parse(current.start) > 12 * HOUR) {
    return null;
  }
  if (current && (!current.end || now < Date.parse(current.end))) {
    // With no end of its own, a stop runs until the next one starts.
    const until = current.end
      ? ` until ${about(current)}${time(current.end)}`
      : next?.start
        ? ` until ${about(next)}${time(next.start)}`
        : '';
    return `Still at ${current.name}${until}, ${next ? `then heading to ${next.name}` : 'then nothing planned'}.`;
  }
  if (!next) {
    return null;
  }
  const when = next.start ? ` at ${about(next)}${time(next.start)}` : ', time to be confirmed';
  return `${current ? 'Next' : 'First'} stop is ${next.name}${when}.`;
}

/** The parts worth a notification. Notes and addresses can change quietly. */
export function snapshot(status, itinerary) {
  return {
    banner: status.banner?.trim() || null,
    times: JSON.stringify(
      itinerary.stops.map((stop) => [stop.id, stop.start ?? null, stop.end ?? null]),
    ),
  };
}

/** The notification for a change, or null when there's nothing to say. */
export function compose(before, after, stops, now) {
  const plan = before.times === after.times ? null : planLine(stops, now);
  const banner = before.banner === after.banner ? null : after.banner;
  if (!plan && !banner) {
    return null;
  }
  return {
    title: banner ? 'Gooch Week' : 'Change of plan',
    body: [banner, plan].filter(Boolean).join('\n'),
  };
}

/** Signs in as the sender. Good for ten minutes. */
export async function connect(account, now = Date.now()) {
  const token = await accessToken(account, now);
  const root = `projects/${account.project_id}`;
  const db = `https://firestore.googleapis.com/v1/${root}/databases/(default)/documents`;
  const call = async (url, method = 'GET', body = undefined) => {
    const response = await fetch(url, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, ok: response.ok, body: await response.json() };
  };
  const must = (result, what) => {
    if (!result.ok) {
      throw new Error(`${what} failed: ${result.status} ${result.body.error?.message ?? ''}`);
    }
    return result.body;
  };
  return { root, db, call, must };
}

export async function run({ account, status, itinerary, now = Date.now(), log = console.log }) {
  const google = await connect(account, now);
  const { db, call, must } = google;

  const after = snapshot(status, itinerary);
  const saved = await call(`${db}/push/state`);
  if (saved.status !== 404) {
    must(saved, 'Reading the last state');
  }
  const save = async () =>
    must(
      await call(`${db}/push/state`, 'PATCH', {
        fields: {
          banner: after.banner === null ? { nullValue: null } : { stringValue: after.banner },
          times: { stringValue: after.times },
        },
      }),
      'Saving the state',
    );
  if (saved.status === 404) {
    await save();
    log('First run. Saved the current state and sent nothing.');
    return;
  }

  const before = {
    banner: saved.body.fields.banner?.stringValue ?? null,
    times: saved.body.fields.times?.stringValue ?? '',
  };
  const message = compose(before, after, itinerary.stops, now);
  if (!message) {
    await save();
    log('Nothing new to say.');
    return;
  }

  // If nothing gets through this throws, leaving the state alone so the next run tries again.
  await broadcast(google, message, log);
  await save();
}

/** Sends a notification to everyone who's opted in, and forgets the phones that are gone. */
export async function broadcast({ root, db, call, must }, message, log = console.log) {
  const phones = [];
  let page = '';
  do {
    const list = must(
      await call(`${db}/pushTokens?pageSize=300${page && `&pageToken=${page}`}`),
      'Listing phones',
    );
    phones.push(...(list.documents ?? []));
    page = list.nextPageToken ?? '';
  } while (page);

  let sent = 0;
  let gone = 0;
  const problems = new Set();
  await Promise.all(
    phones.map(async (phone) => {
      const result = await call(`https://fcm.googleapis.com/v1/${root}/messages:send`, 'POST', {
        message: {
          token: phone.fields.token.stringValue,
          webpush: {
            headers: { TTL: '3600', Urgency: 'high' },
            notification: {
              ...message,
              icon: `${SITE}icons/icon-192.png`,
              // Read by Angular's service worker when the notification is tapped.
              data: {
                onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url: SITE } },
              },
            },
          },
        },
      });
      if (result.ok) {
        sent++;
      } else if (result.status === 404) {
        // Uninstalled, or notifications turned off in settings.
        gone++;
        await call(`https://firestore.googleapis.com/v1/${phone.name}`, 'DELETE');
      } else {
        problems.add(`${result.status} ${result.body.error?.message ?? ''}`);
      }
    }),
  );
  log(`Sent to ${sent} of ${phones.length} phones. Removed ${gone} that are gone.`);
  if (problems.size > 0) {
    log([...problems].join('\n'));
  }
  if (problems.size > 0 && sent === 0) {
    throw new Error('No notification got through.');
  }
}

async function accessToken(account, now) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const seconds = Math.floor(now / 1000);
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: account.client_email,
    scope:
      'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: seconds,
    exp: seconds + 600,
  })}`;
  const signature = createSign('RSA-SHA256')
    .update(unsigned)
    .sign(account.private_key, 'base64url');
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  if (!response.ok) {
    throw new Error(`Signing in failed: ${response.status}`);
  }
  return (await response.json()).access_token;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const secret = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!secret) {
    console.log('No FIREBASE_SERVICE_ACCOUNT secret, so notifications are off.');
  } else {
    let account;
    try {
      account = JSON.parse(secret);
    } catch {
      // Not the parser's own message, which can quote the secret.
      throw new Error("FIREBASE_SERVICE_ACCOUNT isn't valid JSON. Paste the whole key file.");
    }
    const read = async (path) => JSON.parse(await readFile(path, 'utf8'));
    await run({
      account,
      status: await read('data/status.json'),
      itinerary: await read('data/itinerary.json'),
    });
  }
}
