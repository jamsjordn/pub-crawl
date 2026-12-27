import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { afterEach, test } from 'node:test';
import { leavers, message, nightOf, watch } from './leavers.mjs';

const start = Date.parse('2026-12-27T16:00:00+11:00');
const event = (name, type, seconds) => ({ name, type, at: start + seconds * 1000 });
const names = (events, seconds, { status = {}, told = new Map() } = {}) =>
  leavers(events, status, told, start + seconds * 1000).map(({ name }) => name);

test('waits for second thoughts', () => {
  const out = event('Kez', 'out', 0);
  assert.deepEqual(names([out], 44), []);
  assert.deepEqual(names([out], 45), ['Kez']);
  assert.deepEqual(names([out, event(' kez', 'in', 10)], 60), []);
});

test('uses the same names as the app', () => {
  const status = { merge: { Bn: 'Ben' }, hide: ['Test'] };
  const events = [event('bn', 'out', 0), event('Test', 'out', 0)];
  assert.deepEqual(names(events, 60, { status }), ['Ben']);
  assert.deepEqual(names([...events, event('Ben', 'in', 5)], 60, { status }), []);
});

test("doesn't repeat itself", () => {
  const told = new Map([['kez', start]]);
  assert.deepEqual(names([event('Kez', 'out', 0)], 60, { told }), []);
  assert.deepEqual(names([event('Kez', 'out', 600)], 700, { told }), []);
  assert.deepEqual(names([event('Kez', 'out', 1800)], 1900, { told }), ['Kez']);
});

test('names everyone, with a new line each time', () => {
  assert.match(message(['A', 'B', 'C'], 0).body, /A, B and C left the crawl/);
  assert.notEqual(message(['A'], 0).body, message(['A'], 1).body);
  assert.equal(message(['A'], 4).body, message(['A'], 0).body);
});

test('the night ends at 5 am', () => {
  assert.equal(nightOf(Date.parse('2026-12-28T04:59:00+11:00')), '2026-12-27');
  assert.equal(nightOf(Date.parse('2026-12-28T05:00:00+11:00')), '2026-12-28');
});

const realFetch = globalThis.fetch;
afterEach(() => (globalThis.fetch = realFetch));

test('announces once, retries failures, and keeps names out of the log', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const account = {
    project_id: 'p',
    client_email: 'x@example.com',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  };
  let now = start;
  let sends = 0;
  const sent = [];
  const queries = [];
  const logs = [];
  globalThis.fetch = async (url, { body } = {}) => {
    const reply = (value, status = 200) => new Response(JSON.stringify(value), { status });
    if (url.includes('oauth2')) return reply({ access_token: 't' });
    if (url.includes('status.json')) return reply({ people: [], merge: {} });
    if (url.includes(':runQuery')) {
      queries.push({ url, body });
      const fields = {
        name: { stringValue: 'Kez' },
        type: { stringValue: 'out' },
        at: { timestampValue: new Date(start + 5000).toISOString() },
      };
      return reply(now > start + 5000 ? [{ document: { fields } }] : [{ readTime: 'x' }]);
    }
    if (url.includes('messages:send')) {
      if (++sends === 1) return reply({ error: { message: 'busy' } }, 500);
      sent.push(JSON.parse(body).message.webpush.notification.body);
      return reply({});
    }
    return reply({ documents: [{ name: 'n', fields: { token: { stringValue: 'one' } } }] });
  };
  await watch({
    account,
    until: start + 600_000,
    clock: () => now,
    wait: async (ms) => (now += ms),
    log: (line) => logs.push(line),
  });
  assert.equal(sends, 2);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /Kez left/);
  assert.match(queries[0].url, /nights\/2026-12-27:runQuery$/);
  assert.match(queries[0].body, /2026-12-27T05:00:00.000Z/);
  assert.doesNotMatch(logs.join(), /Kez/);
});
