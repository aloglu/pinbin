// History: what each row of the log says. The server puts the rows together: see tests/python/test_log.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const js = await load({ part: [{ id: 'led', rev: 1, name: 'Red LED', type: 'Lights', owned: 1 }], buy: [], organizer: [{ id: 'desk', rev: 1, name: 'Desk', rows: [[{ id: 1, name: 'A1' }, { id: 2, name: 'A2' }]] }] });
const D = '2026-12-20T1', part = (id, more) => ({ id, kind: 'part', on: id, of: 'part', name: id == 'led' ? 'Red LED' : id, do: 'edit', ...more });
const change = (id, at, did, more = {}) => ({ id, at: `${D}${at}:00Z`, actor: 'owner', message: 'Moved', undoes: null, undone: null, count: 1, did, ...more });
const rows = l => JSON.parse(js(`JSON.stringify(logRows(${JSON.stringify(l)}))`)), says = l => rows(l).map(r => [r.name, r.about]);

test('a change of one part has the name of the part, and says what happened and which agent did it', () => {
  const place = part('led', { set: { place: ['@desk/1', '@desk/2'] } });
  assert.deepEqual(says([change(1, '0:00', [place])]), [['Red LED', 'Place: Desk, A1 → Desk, A2']]);
  assert.deepEqual(says([change(1, '0:00', [place], { actor: 'agent Claude' }), change(2, '0:00', [place], { actor: 'agent' })]).map(r => r[1].split('. ')[1]), ['By Claude', 'By your agent']);
  assert.deepEqual(says([change(1, '0:00', [{ ...part('led'), kind: 'buy', id: 'b', set: { state: ['ordered', 'arrived'] } }, part('led', { do: 'count', was: 1, now: 6 })])]), [['Red LED', 'Arrived. 1 → 6 owned']]);
  assert.deepEqual(says([change(1, '0:00', [{ ...part('led', { set: { archived: [null, true] } }) }])]), [['Red LED', 'Put in the archive']]);
  assert.equal(rows([change(1, '0:00', [place], { undone: 2 })])[0].val, 'Undone');
});

test('a change of many records has its message, and counts them', () => {
  const p = i => part('p' + i, { set: { place: [null, 'Box'] } }), o = { id: 'desk', kind: 'organizer', on: 'desk', of: 'organizer', name: 'Desk', do: 'create' };
  assert.deepEqual(says([change(1, '0:00', [p(1), p(2), o], { message: 'Sorted' })]), [['Sorted', '2 parts, 1 organizer']]);
});

test('a draft is new, gets a new version, and goes away when the person keeps it', () => {
  const d = (what, more) => ({ id: 'draft-1', kind: 'draft', on: 'night', of: 'project', name: 'Night light', do: what, ...more }), project = { id: 'night', kind: 'project', on: 'night', of: 'project', name: 'Night light', do: 'create' };
  assert.deepEqual(says([change(3, '0:00', [d('remove'), project]), change(2, '0:00', [d('edit', { set: { show: [true, true] } })]), change(1, '0:00', [d('create')]), change(0, '0:00', [d('remove')])]).map(r => r[1]), ['Added to Pinbin', 'New version of the draft', 'New draft', 'Draft deleted']);
});

test('the steps of one project on one day are one row', () => {
  const step = (id, at, was, now, more = {}) => change(id, at, [{ id: 'build-1', kind: 'build', on: 'night', of: 'project', name: 'Night light', do: 'edit', set: { done: [was, now], ...more } }], { message: `Done: step ${now}` });
  const started = change(1, '0:00', [{ id: 'build-1', kind: 'build', on: 'night', of: 'project', name: 'Night light', do: 'create' }], { message: 'Done: step 1' });
  const led = change(9, '0:30', [part('led', { do: 'count', was: 1, now: 2 })]);
  assert.deepEqual(says([step(3, '0:40', 2, 3), led, step(2, '0:20', 1, 2), started]), [['Night light', 'Started. 3 steps done'], ['Red LED', '1 → 2 owned']]);
  assert.deepEqual(says([step(3, '0:40', 2, 3, { state: ['building', 'built'] }), step(2, '0:20', 1, 2)]), [['Night light', '2 steps done. Built']]);
  assert.deepEqual(says([step(3, '0:40', 2, 1), step(2, '0:20', 3, 2)]), [['Night light', '2 steps cleared']]);
  assert.deepEqual(says([step(3, '0:40', 2, 1), step(2, '0:20', 1, 2)]), [['Night light', 'Marked, and cleared again']]);
  assert.deepEqual(says([step(2, '0:20', 1, 2)]), [['Night light', 'Done: step 2']]);
  assert.equal(rows([step(3, '0:40', 2, 3), { ...step(2, '0:20', 1, 2), at: '2026-12-18T10:00:00Z' }]).length, 2);
  assert.equal(rows([step(3, '0:40', 2, 3), { ...step(2, '0:20', 1, 2), actor: 'agent "><b' }]).length, 2);
  assert.doesNotMatch(rows([{ ...step(2, '0:20', 1, 2), actor: 'agent "><b' }])[0].id, /["<>]/); // An agent chooses its own name
});

test('each event of the server has words, and only an event with more to say opens', async () => {
  const { readFileSync } = await import('node:fs'), code = ['keys', 'oauth', 'server', 'log'].map(f => readFileSync(`pinbin/${f}.py`, 'utf8')).join('\n');
  const all = [...new Set([...code.matchAll(/(?:log\.note|_end|self\._add)\("([a-z -]+)"/g)].map(m => m[1]))]; assert.equal(all.length, 16, all.join());
  for (const what of all) {
    const [r] = rows([{ event: 1, at: D + '0:00:00Z', what, name: 'X', site: 'x.example', was: 'W', tries: 2, last: D + '0:00:00Z', until: D + '0:00:00Z' }]);
    assert.notEqual(r.name, what, what); assert.doesNotMatch(r.name + r.about + (r.more || ''), /undefined|Invalid/, what);
  }
  assert.deepEqual(says([{ event: 1, at: D + '0:00:00Z', what: 'sign-in refused', tries: 1, last: '' }, { event: 2, at: D + '0:00:00Z', what: 'sign-in refused', tries: 2, last: D + '1:00:00Z' }]).map(r => r[1]), ['1 try', '2 tries']);
});

test('the days have names', () => {
  const at = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d.toISOString(); }, day = a => rows([{ event: 1, at: a, what: 'backup saved' }])[0].day;
  assert.deepEqual([day(at(0)), day(at(1))], ['Today', 'Yesterday']); assert.match(day(at(400)), /^[A-Z][a-z]{2} \d+, \d{4}$/);
});
