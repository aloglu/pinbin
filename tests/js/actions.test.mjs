// What a press does when something else happens at the same time: another device, a slow answer, or no answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const led = { id: 'led', rev: 1, name: 'LED', type: 'x', owned: 2 }, row = { id: 'b1', rev: 1, part: 'led', want: 1, state: 'buy' };
const all = (version, more = {}) => ({ version, part: [led], buy: [row], project: [], build: [], ...more });
async function page(answer, more, globals = {}) { // answer: a function that gets the address and the body, and gives a status with a body
  const sent = [], painted = [];
  const js = await load(all(1, more), {
    setTimeout: () => 0, clearTimeout() {}, painted, ...globals,
    fetch: async (url, o) => { const body = o?.body && JSON.parse(o.body); sent.push(body || url); const [status, data] = await answer(url, body); return { ok: status == 200, status, json: async () => data }; },
  }, { 'static/js/page.js': 'export const paint = () => { painted.push(1); };' });
  return { js, sent, painted };
}
const wait = p => p.js('line');

test('a row that another device removed does not stop every later press', async () => {
  const p = await page(() => [200, { change: 2, workshop: all(2) }]);
  p.js(`ST.cur = ['buy', 'b1']; count('want', n => n + 1)`);
  p.js(`take(${JSON.stringify(all(2, { buy: [] }))}); saveCount()`);
  assert.equal(p.js('ST.pend'), null); assert.equal(p.sent.length, 0); assert.equal(p.painted.length, 1);
  p.js(`ST.cur = ['part', 'led']; count('owned', n => n + 1); saveCount()`); await wait(p);
  assert.deepEqual(p.sent.map(s => s.actions[0]), [{ do: 'count', id: 'led', was: 2, now: 3 }]);
});

test('a row that goes away while its number waits for an earlier change', async () => {
  let go; const p = await page(() => new Promise(done => { go = () => done([200, { change: 2, workshop: all(2, { buy: [] }) }]); }));
  p.js(`change('First', () => [{ do: 'add', id: 'led', more: 1 }], ''); ST.cur = ['buy', 'b1']; count('want', n => n + 1); saveCount()`);
  await new Promise(setImmediate); go(); await wait(p); await new Promise(setImmediate);
  assert.equal(p.sent.length, 1); assert.deepEqual(Object.keys(p.js('SENT')), [], 'the number does not wait for ever');
});

test('a count goes as high as the server allows', async () => {
  const p = await page(() => [200, { change: 2, workshop: all(2) }], { part: [{ ...led, owned: 20000 }] });
  p.js(`ST.cur = ['part', 'led']; count('owned', n => n + 1)`); assert.equal(p.js('ST.pend.now'), 20001);
  p.js(`count('owned', () => 1e9)`); assert.equal(p.js('ST.pend.now'), 99999); p.js(`count('owned', () => -1)`); assert.equal(p.js('ST.pend.now'), 0);
  p.js(`ST.pend = null; ST.cur = ['buy', 'b1']; count('want', () => 1e9)`); assert.equal(p.js('ST.pend.now'), 9999); p.js(`count('want', () => 0)`); assert.equal(p.js('ST.pend.now'), 1);
});

const change = (id, set = 'place') => ({ id, at: '2026-12-24T10:00:00Z', actor: 'owner', message: 'm', count: 1, undone: false, did: [{ do: 'edit', id: 'led', kind: 'part', name: 'LED', set: { [set]: ['a', 'b'] } }] });
const history = p => p.js(`ST.cur = ['part', 'led']; ST.tab['part-led'] = 'History'; past('led')`);

test('the history asks again after a failure', async () => {
  let up = false; const p = await page(() => up ? [200, [change(1)]] : [500, {}]);
  await history(p); assert.equal(p.js('HIST.failed'), true); assert.match(p.js(`pastRows(P.led)`), /does not answer/);
  up = true; await history(p); assert.equal(p.js('HIST.failed'), false); assert.equal(p.js('HIST.rows.length'), 1); assert.equal(p.sent.length, 2);
  await history(p); assert.equal(p.sent.length, 2, 'and not when it has the newest rows');
});

test('Undo stays with the row that is open when a new change comes', async () => {
  let rows = [change(5), change(4)]; const p = await page((url, body) => body ? [200, { change: 9, workshop: all(9) }] : [200, rows]);
  await history(p); p.js(`ST.sel = ['past', 1]`);
  rows = [change(6), ...rows]; p.js(`take(${JSON.stringify(all(6))})`); await history(p);
  assert.deepEqual([...p.js('ST.sel')], ['past', 2]);
  p.js('DOES.undo()'); await wait(p);
  assert.deepEqual(p.sent.at(-1).actions, [{ do: 'undo', change: 4 }]);
  rows = [change(8)]; p.js(`ST.sel = ['past', 0]; take(${JSON.stringify(all(10))})`); await history(p); assert.equal(p.js('ST.sel'), null, 'the open row is not there any more');
});

test('an old answer about the history never replaces a newer one', async () => {
  const open = [], p = await page(() => new Promise(done => open.push(done)));
  const first = history(p); p.js(`take(${JSON.stringify(all(2))})`); const second = history(p);
  open[1]([200, [change(2), change(1)]]); await second; open[0]([200, [change(1)]]); await first;
  assert.equal(p.js('HIST.rows.length'), 2);
});

test('an old link that is no address does not stop the page', async () => {
  const p = await page(() => [204], { buy: [{ ...row, link: 'https://a b.com' }] });
  assert.match(p.js(`ST.cur = ['buy', 'b1']; body('')`), /Shop page/);
  const q = await page(() => [204], { buy: [{ ...row, link: 'https://www.shop.example/x' }] });
  assert.match(q.js(`ST.cur = ['buy', 'b1']; body('')`), />shop\.example</);
});

test('typed text gives way when the server has it', async () => {
  const p = await page(() => [204]), note = text => p.js(`take(${JSON.stringify(all(p.js('VERSION') + 1, { part: [{ ...led, note: text }] }))}); ST.cur = ['part', 'led']; editRow('note') + read(['edit', 'note']).text`);
  p.js(`DRAFT['part-led.note'] = 'Mine'`); assert.match(note('Old'), /Not saved yet[^]*>Mine</); assert.doesNotMatch(note('Mine'), /Not saved yet/);
  assert.match(note('From the phone'), />From the phone</);
});

// A small workshop that answers as the server does: an edit with an old rev is refused if the same field changed since
const notes = () => {
  let part = { ...led, note: 'Old' }, version = 1; const changed = { 1: 1 }, now = () => all(version, { part: [part] });
  const edit = note => { part = { ...part, note, rev: part.rev + 1 }; version++; changed.note = part.rev; };
  return { now, edit, answer: (url, body) => { const a = body.actions[0]; if (a.rev < (changed.note || 0)) return [409, { detail: 'x' }]; edit(a.set.note); return [200, { change: version, workshop: now() }]; } };
};
const says = async p => { await wait(p); await new Promise(setImmediate); return p.js('P.led.note'); };
const notePage = async server => {
  const button = {}, box = { innerHTML: '', querySelector: () => button }, p = await page((url, body) => /workshop/.test(url) ? [200, server.now()] : server.answer(url, body), { part: [{ ...led, note: 'Old' }] },
    { document: { addEventListener() {}, querySelectorAll: () => [], querySelector: q => q == '#toast' ? box : null } });
  p.js(`ST.cur = ['part', 'led']`); return { ...p, box, button };
};
const leaveField = (p, value) => p.js(`saveField({ dataset: { f: 'note' }, value: ${JSON.stringify(value)} })`);

test('a change from another device that comes while the person types is not lost', async () => {
  const s = notes(), p = await notePage(s);
  p.js(`typing('note', 'Mi')`); s.edit('From the tablet'); p.js(`take(${JSON.stringify(s.now())})`); p.js(`typing('note', 'Mine')`);
  leaveField(p, 'Mine'); assert.equal(await says(p), 'From the tablet'); assert.equal(p.js(`DRAFT['part-led.note']`), 'Mine', 'the typed text is still there');
  assert.match(p.box.innerHTML, /changed on another device: “From the tablet”.*Save mine/); p.button.onclick(); assert.equal(await says(p), 'Mine'); assert.equal(p.js(`DRAFT['part-led.note']`), undefined);
  // Two saves of one person never look like two devices
  p.js(`typing('note', 'A')`); leaveField(p, 'A'); p.js(`typing('note', 'AB')`); leaveField(p, 'AB'); assert.equal(await says(p), 'AB');
});

test('typing and then going back to the old text changes nothing', async () => {
  const s = notes(), p = await notePage(s);
  p.js(`typing('note', 'Old!')`); s.edit('From the tablet'); p.js(`take(${JSON.stringify(s.now())})`); leaveField(p, 'Old');
  assert.equal(await says(p), 'From the tablet'); assert.equal(p.sent.length, 0); assert.equal(p.js(`DRAFT['part-led.note']`), undefined);
});
