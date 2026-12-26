import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { afterEach, test } from 'node:test';
import { compose, planLine, run, snapshot } from './notify.mjs';

const at = (time) => `2026-12-27T${time}:00+11:00`;
const stops = [
  { id: 'a', name: 'Batch', start: at('12:00'), end: at('13:00'), approx: true },
  { id: 'b', name: 'Philter', start: at('13:15'), end: at('14:30') },
  { id: 'c', name: 'Grifter' },
];
const line = (time, list = stops) => planLine(list, Date.parse(at(time)));

test('says where we are and where next', () => {
  assert.equal(line('11:00'), 'First stop is Batch at about 12:00 pm.');
  assert.equal(line('12:30'), 'Still at Batch until about 1:00 pm, then heading to Philter.');
  assert.equal(line('13:05'), 'Next stop is Philter at 1:15 pm.');
  assert.equal(line('13:30'), 'Still at Philter until 2:30 pm, then heading to Grifter.');
  assert.equal(line('15:00'), 'Next stop is Grifter, time to be confirmed.');
  assert.equal(
    line('13:30', stops.slice(0, 2)),
    'Still at Philter until 2:30 pm, then nothing planned.',
  );
  assert.equal(line('15:00', stops.slice(0, 2)), null);
  const open = [{ id: 'a', name: 'Batch', start: at('12:00') }, stops[1]];
  assert.equal(line('12:30', open), 'Still at Batch until 1:15 pm, then heading to Philter.');
});

test('only speaks up about new banners and changed times', () => {
  const now = Date.parse(at('12:30'));
  const before = snapshot({ banner: null }, { stops });
  const say = (status, list = stops) =>
    compose(before, snapshot(status, { stops: list }), list, now);
  assert.equal(say({ banner: null }), null);
  assert.equal(
    say({ banner: null }, [{ ...stops[0], note: 'Out the back' }, ...stops.slice(1)]),
    null,
  );
  assert.deepEqual(say({ banner: 'Late' }), { title: 'Gooch Week', body: 'Late' });
  const later = [{ ...stops[0], end: at('13:30') }, ...stops.slice(1)];
  assert.deepEqual(say({ banner: null }, later), {
    title: 'Change of plan',
    body: 'Still at Batch until about 1:30 pm, then heading to Philter.',
  });
  const up = snapshot({ banner: 'Late' }, { stops });
  assert.equal(compose(up, before, stops, now), null, 'taking a banner down is silent');
});

const realFetch = globalThis.fetch;
afterEach(() => (globalThis.fetch = realFetch));

function fakeGoogle({ state, tokens = [], send = () => 200 }) {
  const seen = { sent: [], deleted: [], saved: null };
  globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
    const reply = (status, value = {}) => new Response(JSON.stringify(value), { status });
    if (url.includes('oauth2')) return reply(200, { access_token: 't' });
    if (url.includes('messages:send')) {
      const { message } = JSON.parse(body);
      const status = send(message.token);
      if (status === 200) seen.sent.push(message);
      return reply(status, { error: { message: 'nope' } });
    }
    if (url.endsWith('push/state')) {
      if (method === 'PATCH') {
        seen.saved = JSON.parse(body).fields;
        return reply(200);
      }
      return state ? reply(200, { fields: state }) : reply(404);
    }
    if (method === 'DELETE') {
      seen.deleted.push(url.split('/').at(-1));
      return reply(200);
    }
    return reply(200, {
      documents: tokens.map((token) => ({
        name: `projects/p/databases/(default)/documents/pushTokens/${token}`,
        fields: { token: { stringValue: token } },
      })),
    });
  };
  return seen;
}
const account = {
  project_id: 'p',
  client_email: 'x@example.com',
  private_key: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({
    type: 'pkcs8',
    format: 'pem',
  }),
};
const old = { banner: { nullValue: null }, times: { stringValue: snapshot({}, { stops }).times } };
const go = (banner) => run({ account, status: { banner }, itinerary: { stops }, log: () => {} });

test('stays quiet on the first run', async () => {
  const seen = fakeGoogle({ tokens: ['one'] });
  await go('Hello');
  assert.equal(seen.sent.length, 0);
  assert.equal(seen.saved.banner.stringValue, 'Hello');
});

test('sends to everyone and forgets phones that are gone', async () => {
  const seen = fakeGoogle({
    state: old,
    tokens: ['one', 'two', 'gone'],
    send: (token) => (token === 'gone' ? 404 : 200),
  });
  await go('Late');
  assert.deepEqual(seen.sent.map((message) => message.token).sort(), ['one', 'two']);
  assert.equal(seen.sent[0].webpush.notification.body, 'Late');
  assert.deepEqual(seen.deleted, ['gone']);
  assert.equal(seen.saved.banner.stringValue, 'Late');
});

test('tries again next time when nothing got through', async () => {
  const seen = fakeGoogle({ state: old, tokens: ['one'], send: () => 500 });
  await assert.rejects(go('Late'));
  assert.equal(seen.saved, null);
});
