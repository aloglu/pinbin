// How the page saves: one change after the other, a retry that never counts twice, and a clear message when it fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

async function page(answers) { // answers: for each request, a status with a body, or an Error for no connection
  const sent = [], said = [], painted = [], loads = [];
  const fetch = async (url, o) => {
    sent.push({ url, redirect: o?.redirect, keepalive: o?.keepalive, body: o?.body && JSON.parse(o.body) });
    const a = answers.shift();
    if (!a) throw new Error('No connection');
    return { type: a[0] ? 'basic' : 'opaqueredirect', ok: a[0] == 200, status: a[0], json: async () => { if (a[1] instanceof Error) throw a[1]; return a[1]; } };
  };
  const js = await load({ part: [{ id: 'led', rev: 1, name: 'LED', type: 'x', owned: 2 }] },
    { fetch, setTimeout: f => setTimeout(f, 0), location: { reload: () => loads.push(1) } });
  js('hooks').toast = (msg, act, word) => said.push({ msg, act, word }); js('hooks').paint = () => painted.push(1);
  return { js, sent, said, painted, loads };
}
const now = (version, owned) => ({ version, part: [{ id: 'led', rev: 1, name: 'LED', type: 'x', owned }], buy: [], project: [], build: [] });
const ok = (n, owned, again = false) => [200, { change: n, again, workshop: now(n, owned) }];
const add = `change('Counted', () => [{ do: 'add', id: 'led', more: 1 }], 'LED: 3 owned.')`;

test('a saved change shows the new records and offers Undo', async () => {
  const p = await page([ok(7, 3), ok(8, 2)]);
  assert.equal(await p.js(add), 200);
  assert.equal(p.js('P.led.own'), 3);
  assert.equal(p.said[0].msg, 'LED: 3 owned.');
  await p.said[0].act();
  assert.deepEqual(p.sent[1].body.actions, [{ do: 'undo', change: 7 }]);
  assert.equal(p.js('P.led.own'), 2);
});

test('a lost connection is tried again with the same reference', async () => {
  const p = await page([null, [502, {}], ok(2, 3)]);
  assert.equal(await p.js(add), 200);
  assert.equal(p.sent.length, 3);
  assert.equal(new Set(p.sent.map(s => s.body.ref)).size, 1);
});

test('when Pinbin does not answer, Try again sends the same change', async () => {
  const p = await page([null, null, null, ok(2, 3, true)]);
  assert.equal(await p.js(add), 0);
  assert.match(p.said[0].msg, /does not answer/);
  assert.equal(p.said[0].word, 'Try again');
  p.said[0].act();
  await p.js('line');
  assert.equal(p.sent[3].body.ref, p.sent[0].body.ref);
  assert.equal(p.said[1].act, null); // The first try had already arrived, so this page does not know the newest change
});

test('a conflict loads the newest records and says why', async () => {
  const p = await page([[409, { detail: 'The count changed in the meantime. It is 9 now.' }], [200, now(5, 9)]]);
  assert.equal(await p.js(add), 409);
  assert.equal(p.js('P.led.own'), 9);
  assert.equal(p.said[0].msg, 'Not saved. The count changed in the meantime. It is 9 now.');
});

test('changes wait for each other, and each one starts from the newest records', async () => {
  const p = await page([ok(2, 3), ok(3, 4)]);
  const count = `change('Counted', () => [{ do: 'count', id: 'led', was: P.led.own, now: P.led.own + 1 }], '')`;
  await Promise.all([p.js(count), p.js(count)]);
  assert.deepEqual(p.sent.map(s => s.body.actions[0].was), [2, 3]);
});

test('nothing to do sends nothing', async () => {
  const p = await page([]);
  assert.equal(await p.js(`change('x', () => [], 'x')`), 200);
  assert.equal(await p.js(`change('x', () => null, 'x')`), 200);
  assert.equal(p.sent.length, 0);
});

test('looking for news: nothing new, older news, newer news, signed out, no connection', async () => {
  const p = await page([[204], [200, now(0, 50)], [200, now(4, 6)], [401], null]);
  await p.js('refresh()'); await p.js('refresh()');
  assert.equal(p.js('P.led.own'), 2);
  assert.equal(p.painted.length, 0);
  await p.js('refresh()');
  assert.equal(p.js('P.led.own'), 6);
  assert.equal(p.sent[2].url, '/api/workshop?since=1');
  await p.js('refresh()');
  assert.match(p.said[0].msg, /signed out/);
  await p.js('refresh()');
  assert.equal(p.said.length, 1);
});

test('signed out: nothing is sent twice, and Sign in loads the page again', async () => {
  for (const out of [[0], [401, { detail: 'Sign in.' }]]) { // The page of Cloudflare, or the answer of Pinbin
    const p = await page([out]);
    assert.equal(await p.js(add), 0);
    assert.equal(p.sent.length, 1); assert.equal(p.sent[0].redirect, 'manual');
    assert.equal(p.js('P.led.own'), 2);
    assert.equal(p.said[0].msg, 'Not saved. You are signed out.'); assert.equal(p.said[0].word, 'Sign in');
    p.said[0].act();
    assert.equal(p.loads.length, 1);
  }
});

test('the page says once that you are signed out, and again after you were signed in', async () => {
  const p = await page([[0], [0], [204], [0]]);
  await p.js('refresh()'); await p.js('refresh()');
  assert.equal(p.said.length, 1); assert.equal(p.said[0].word, 'Sign in'); assert.equal(p.sent[0].redirect, 'manual');
  await p.js('refresh()'); await p.js('refresh()');
  assert.equal(p.said.length, 2);
});

test('history: the rows, or null when Pinbin does not answer', async () => {
  const p = await page([[200, [1]], [500, {}], null]);
  assert.deepEqual(await p.js(`historyOf('a b')`), [1]);
  assert.equal(p.sent[0].url, '/api/history?record=a%20b');
  assert.equal(await p.js(`historyOf('led')`), null);
  assert.equal(await p.js(`historyOf('led')`), null);
});

test('non-JSON 4xx response falls back cleanly and keepalive counts UTF-8 bytes', async () => {
  const p = await page([[413, new SyntaxError('html')], [204]]);
  const msg = 'é'.repeat(35000);
  assert.equal(await p.js(`change(${JSON.stringify(msg)}, () => [{ do: 'add', id: 'led', more: 1 }], 'ok')`), 413);
  assert.equal(p.sent[0].keepalive, false, '70000 UTF-8 bytes disables keepalive even though length is under 60000');
  assert.match(p.said[0].msg, /Not saved\. Pinbin did not accept this/);
});

test('thin responses keep cached 3D models and fall back to full load if a model is missing', async () => {
  const shape = { ready: 'pins', n: 4 };
  const p = await page([
    [200, { change: 2, again: false, workshop: { version: 2, part: [{ id: 'led', rev: 1, name: 'LED', type: 'x', owned: 3, shape: true }], buy: [], project: [], build: [] } }],
    [200, { version: 3, part: [{ id: 'led', rev: 1, name: 'LED', type: 'x', owned: 4, shape: true }, { id: 'newp', rev: 1, name: 'New', type: 'x', owned: 1, shape: true }], buy: [], project: [], build: [] }],
    [200, { version: 3, part: [{ id: 'led', rev: 1, name: 'LED', type: 'x', owned: 4, shape }, { id: 'newp', rev: 1, name: 'New', type: 'x', owned: 1, shape }], buy: [], project: [], build: [] }],
  ]);
  await p.js(`take({ version: 1, part: [{ id: 'led', rev: 1, name: 'LED', type: 'x', owned: 2, shape: ${JSON.stringify(shape)} }], buy: [], project: [], build: [] })`);
  assert.equal(await p.js(add), 200);
  assert.equal(JSON.stringify(p.js('P.led.shape')), JSON.stringify(shape));
  assert.equal(p.js('P.led.own'), 3);
  // If a thin poll references a shape the client does not have, refresh retries without X-Pinbin-Since
  await p.js('refresh()');
  assert.equal(JSON.stringify(p.js('P.newp.shape')), JSON.stringify(shape));
  assert.equal(p.sent.length, 3);
});

test('temporary refusals (403, 408, 429) offer Try again and retry with the same ref', async () => {
  for (const [code, body, expect] of [
    [403, { detail: 'Try again soon.' }, /Not saved\. Try again soon\./],
    [408, new SyntaxError('html'), /Not saved\. Pinbin could not save this right now\./],
    [429, {}, /Not saved\. Pinbin could not save this right now\./],
  ]) {
    const p = await page([[code, body], ok(2, 3, true)]);
    assert.equal(await p.js(add), code);
    assert.equal(p.sent.length, 1);
    assert.match(p.said[0].msg, expect);
    assert.equal(p.said[0].word, 'Try again');
    p.said[0].act();
    await p.js('line');
    assert.equal(p.sent.length, 2);
    assert.equal(p.sent[1].body.ref, p.sent[0].body.ref);
    assert.equal(p.js('P.led.own'), 3);
  }
});

test('quick writes use the short timeout, planning changes keep the long one, and waiting refreshes coalesce', async () => {
  const timeouts = [], sent = [], gates = [];
  const proj = [{ id: 'p1', rev: 1, name: 'P1', goal: 'g', board: 'uno', with: {} }];
  const fetch = async (url, o) => {
    sent.push({ url, body: o?.body && JSON.parse(o.body) });
    if (gates.length) await gates.shift();
    if (url.startsWith('/api/workshop')) return { type: 'basic', ok: false, status: 204, json: async () => ({}) };
    return { type: 'basic', ok: true, status: 200, json: async () => ({ change: 2, again: false, workshop: { ...now(2, 3), project: proj } }) };
  };
  const AbortSignalMock = { timeout: ms => (timeouts.push(ms), undefined) };
  const js = await load({
    part: [{ id: 'led', rev: 1, name: 'LED', type: 'x', owned: 2 }],
    project: proj,
  }, { fetch, setTimeout: f => setTimeout(f, 0), AbortSignal: AbortSignalMock });

  await js(`change('Note', () => [{ do: 'edit', id: 'led', rev: 1, set: { note: 'Hi' } }], '')`);
  await js(`change('Archive', () => [{ do: 'edit', id: 'p1', rev: 1, set: { archived: true } }], '')`);
  await js(`change('Keep', () => [{ do: 'keep', id: 'draft-1', rev: 1 }], '')`);
  await js(`change('Model', () => [{ do: 'edit', id: 'led', rev: 1, set: { newshape: {} } }], '')`);
  assert.deepEqual(timeouts, [15000, 15000, 120000, 120000]);

  // Coalesce multiple waiting refreshes behind an in-flight change
  sent.length = 0;
  let release;
  gates.push(new Promise(r => { release = r; }));
  const first = js(`change('Count', () => [{ do: 'add', id: 'led', more: 1 }], '')`);
  await new Promise(setImmediate);
  const r1 = js('queueRefresh(true)');
  const r2 = js('queueRefresh(false)');
  const r3 = js('queueRefresh(true, true)');
  assert.equal(r1, r2); assert.equal(r2, r3);
  release();
  await Promise.all([first, r1]);
  const polls = sent.filter(s => s.url.startsWith('/api/workshop'));
  assert.equal(polls.length, 1);
  assert.equal(polls[0].url, '/api/workshop?since=-1');
});
