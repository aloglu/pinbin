// Passkeys in the browser: the name of a device, the words for each problem, and the way from JSON to bytes and back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

test('a new passkey gets the name of its device', async () => {
  const run = await load();
  for (const [agent, touch, want] of [ // As each browser sends it
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', 5, 'iPhone, Safari'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', 5, 'iPhone'], // The app on the home screen
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1', 5, 'iPhone, Chrome'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', 0, 'Mac, Safari'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', 5, 'iPad, Safari'], // An iPad says that it is a Mac
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', 0, 'Windows, Edge'],
    ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 5, 'Android, Chrome'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', 0, 'Linux, Firefox'],
    ['something else', 0, 'Device'],
  ]) assert.equal(run(`deviceName(${JSON.stringify(agent)}, ${touch})`), want);
});

test('each problem has words, and a closed window has none', async () => {
  const run = await load(), why = (name, said) => run(`whyNot({ name: '${name}', said: ${JSON.stringify(said)} })`);
  assert.equal(why('NotAllowedError'), ''); assert.equal(why('AbortError'), '');
  assert.match(why('InvalidStateError'), /has a passkey for Pinbin already/); assert.match(why('SecurityError'), /at this address/);
  assert.equal(why('Error', 'This code is wrong.'), 'This code is wrong.'); assert.match(why('UnknownError'), /could not/);
});

test('the browser gets bytes, and the server gets JSON', async () => {
  const seen = [], raw = new Uint8Array([251, 255, 0, 62]), response = Object.fromEntries(['clientDataJSON', 'authenticatorData', 'signature', 'attestationObject'].map(n => [n, raw.buffer]));
  const credentials = Object.fromEntries(['get', 'create'].map(k => [k, async o => { seen.push(o.publicKey); return { id: '-_8APg', rawId: raw.buffer, type: 'public-key', response }; }]));
  const run = await load({}, { navigator: { credentials, userAgent: '', maxTouchPoints: 0 }, atob, btoa, Uint8Array });
  assert.equal(run('canPasskey()'), false);
  const got = await run(`usePasskey({ challenge: '-_8APg', rpId: 'x' })`), made = await run(`makePasskey({ challenge: '-_8APg', user: { id: 'AQI', name: 'Pinbin' }, excludeCredentials: [{ id: '-_8APg', type: 'public-key' }] })`);
  same(got, { id: '-_8APg', rawId: '-_8APg', type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: '-_8APg', authenticatorData: '-_8APg', signature: '-_8APg' } });
  same(Object.keys(made.response), ['clientDataJSON', 'attestationObject']);
  same([...seen[0].challenge], [251, 255, 0, 62]); same([...seen[1].user.id], [1, 2]); same([...seen[1].excludeCredentials[0].id], [251, 255, 0, 62]); assert.equal(seen[1].user.name, 'Pinbin');
});

test('without an answer of the server, the person gets words too', async () => {
  const of = async (status, body) => { const run = await load({}, { fetch: status ? async () => ({ ok: status < 400, status, json: async () => JSON.parse(body) }) : async () => { throw Error(); } }); try { return JSON.parse(JSON.stringify(await run(`post('/x', { a: 1 })`))); } catch (e) { return [e.status, e.said]; } };
  assert.deepEqual(await of(200, '{"ok":true}'), { ok: true }); assert.deepEqual(await of(403, '{"detail":"No."}'), [403, 'No.']);
  assert.deepEqual(await of(502, '<html>'), [502, 'Pinbin does not answer.']); assert.deepEqual(await of(0), [undefined, 'Pinbin does not answer.']);
});
