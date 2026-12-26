// Organizers: the names of drawers, what fits in one, and what the page says about places.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const part = (id, name, more = {}) => ({ id, rev: 1, name, type: 'Small parts', owned: 1, ...more });
const q = (id, name, w, h, d) => ({ id, name, ...w && { w, h, d } });
const WORKSHOP = { part: [
  part('uno', 'Arduino Uno', { type: 'Boards', place: '@desk/3', shape: { from: { title: 'A', text: 'B' }, size: [53.34, 74.8], items: [{ is: 'plate', size: [53.34, 74.8], high: 1.6 }] } }), part('red', 'LED, red', { place: '@desk/1' }), part('blue', 'LED, blue', { place: '@desk/1' }), part('btn', 'Button', { place: '@desk/1' }),
  part('box', 'Clear box', { place: 'Blue box' }), part('lost', 'Fan', { place: '@desk/9' }), part('new', 'Buzzer', { suggest: { place: '@desk/2', why: 'Sound <b>' } }), part('two', 'Motor', { place: 'Blue box', suggest: { place: '@desk/2' } }),
], buy: [], organizer: [{ id: 'desk', rev: 1, path: 'desk-organizer', name: 'Desk & co', rows: [[q(1, 'A1', 50, 40, 140), q(2, 'A2', 100, 40, 140)], [q(3, 'Big things')]] }] };
const js = await load(WORKSHOP), get = code => JSON.parse(js(`JSON.stringify(${code})`)), J = JSON.stringify;
const names = l => l.map(row => row.map(name => ({ name })));

test('a new drawer gets the next name that is free', () => {
  for (const [name, used, want] of [['B5', [], 'B6'], ['B5', ['b6'], 'B7'], ['09', [], '10'], ['Drawer 9', [], 'Drawer 10'], ['Sensors', [], 'Sensors 2'], ['Sensors', ['sensors 2'], 'Sensors 3'], ['007', ['008'], '009']]) assert.equal(js(`after(${J(name)}, new Set(${J(used)}))`), want);
});

test('a new row goes on from the row above', () => {
  const below = l => get(`namesBelow(${J(names(l))})`);
  assert.deepEqual(below([['A1', 'A2'], ['B1', 'B2', 'B3']]), ['C1', 'C2', 'C3']);
  assert.deepEqual(below([['C1'], ['A1', 'A2']]), ['B1', 'B2']); assert.deepEqual(below([['B1'], ['A1', 'A2']]), ['C1', 'C2'], 'a letter that has drawers already is never used again');
  assert.deepEqual(below([['1', '2'], ['3', '4']]), ['5', '6']); assert.deepEqual(below([['5'], ['1', '2']]), ['3', '4']); assert.deepEqual(below([['3'], ['1', '2']]), ['4', '5']);
  assert.deepEqual(below([['Sensors', 'Long things']]), ['Long things 2', 'Long things 3']); assert.deepEqual(below([['Z1', 'Z2']]), ['Z3', 'Z4']);
});

test('one name can count for a row, or for all of them', () => {
  const count = (first, ...rows) => get(`countFrom(${J(first)}, ${J(rows.map(n => Array(n).fill({})))})`);
  assert.deepEqual(count('A1', 2, 3), [['A1', 'A2'], ['B1', 'B2', 'B3']]); assert.deepEqual(count('b01', 2), [['b01', 'b02']]); assert.deepEqual(count('A1', 2), [['A1', 'A2']]);
  assert.deepEqual(count('1', 2, 2), [['1', '2'], ['3', '4']]); assert.deepEqual(count('Drawer 09', 2, 1), [['Drawer 09', 'Drawer 10'], ['Drawer 11']]); assert.deepEqual(count('Tray', 2), [['Tray 1', 'Tray 2']]);
  assert.deepEqual(count('Y1', 1, 1), [['Y1'], ['Z1']]); assert.deepEqual(count('Z1', 1, 1), [['Z1'], ['Z2']], 'after Z the numbers go on');
});

test('two drawers never have one name', () => {
  const wrong = l => get(`wrongIn(${J(names(l))})`);
  assert.equal(wrong([['A1', 'A2'], ['B1']]), null); assert.deepEqual(wrong([['A1'], [' a1 ']]), ['a1', 'Two drawers have the name a1.']); assert.deepEqual(wrong([['A1', ' ']]), ['', 'A drawer has no name.']);
});

test('a drawer is too small for a part, or nobody knows', () => {
  assert.deepEqual(get(`sizeOf(P.uno.look)`), [75, 54]); // 74.8 × 53.34 mm
  assert.equal(get(`sizeOf(learn('usbb', { ready: 'usb cable' }))`), null, 'a cable bends, so nobody knows');
  const large = (...a) => get(`tooLarge(P.uno.look, ${J(q(1, 'x', ...a))})`);
  assert.equal(large(45, 35, 90), true); assert.equal(large(54, 40, 140), false); assert.equal(large(140, 40, 54), false, 'it can lie the other way too'); assert.equal(large(), null); assert.equal(get(`tooLarge('nothing', ${J(q(1, 'x', 1, 1, 1))})`), null);
  assert.deepEqual(get(`large(P.uno, { w: 45, h: 35, d: 90 })`), [75, 54]); assert.equal(get(`large(P.uno, { w: 145, h: 35, d: 90 })`), null);
});

test('a place in words, and the places that are only words', () => {
  assert.equal(js(`placeSay('@desk/2')`), 'Desk & co, A2'); assert.equal(js(`placeSay('Blue box')`), 'Blue box'); assert.equal(js(`placeSay('')`), ''); assert.equal(js(`placeSay()`), ''); assert.equal(js(`placeSay(P.lost.place)`), 'A drawer that is gone');
  assert.deepEqual(get('places()'), ['Blue box']); assert.equal(js('placesSay()'), '2'); assert.ok(get(`search('desk a1')`).includes('red')); assert.ok(!get(`search('desk a1')`).includes('uno'));
  assert.deepEqual(get(`partsOf('@desk/2')`), ['desk', 2]); assert.deepEqual(get(`partsOf('@shelf/2')`), []); assert.deepEqual(get(`partsOf('Blue box')`), []);
});

test('the history uses the names of the drawers', () => {
  const say = set => js(`didSay(${J({ do: 'edit', kind: 'part', set })})`);
  assert.equal(say({ place: [null, '@desk/2'] }), 'Place: Desk & co, A2'); assert.equal(say({ place: ['Blue box', '@desk/1'] }), 'Place: Blue box → Desk & co, A1'); assert.equal(say({ place: ['@desk/1', null] }), 'Place cleared');
  const s = { place: '@desk/2', why: 'x' }; assert.equal(say({ suggest: [null, s] }), 'Suggested place: Desk & co, A2'); assert.equal(say({ suggest: [s, null] }), 'Suggested place cleared'); assert.equal(say({ place: [null, '@desk/2'], suggest: [s, null] }), 'Place: Desk & co, A2', 'a move says only where the part is now');
  assert.equal(js(`didSay(${J({ do: 'edit', kind: 'organizer', set: { rows: [[[]], [[]]] } })})`), 'Drawers changed');
});

test('each page of an organizer has an address', () => {
  for (const [k, a] of [['set-storage:desk', 'storage/desk-organizer'], ['set-storage:desk:change', 'storage/desk-organizer/change'], ['set-storage:desk:2', 'storage/desk-organizer/2'], ['set-storage:+', 'add-an-organizer'], ['set-storage:=', 'add-a-place'], ['set-storage:=Blue%20box', 'storage/blue-box'], ['set-storage:=Blue%20box:change', 'storage/blue-box/change'], ['set-storage:=Blue%20box:put', 'storage/blue-box/put']]) { assert.equal(js(`urlOf('${k}')`), '/settings/' + a); assert.equal(js(`keyOf('/settings/${a}')`), k); }
  for (const a of ['storage/shelf', 'storage/desk-organizer/9', 'storage/desk-organizer/x', 'storage/desk-organizer/2/3', 'storage/blue-box/2', 'storage/red-box', 'storage/red-box/put']) assert.equal(js(`keyOf('/settings/${a}')`), '', a);
});

test('the old addresses of three pages of Settings still work', () => { assert.equal(js(`keyOf('/settings/places')`), 'set-storage'); assert.equal(js(`keyOf('/settings/missing')`), 'set-incomplete'); assert.equal(js(`keyOf('/settings/colours')`), 'set-colors'); });

test('a drawer has its real shape in every picture', () => {
  const shape = rows => { const out = get(`(rows => rows.map(row => row.map(q => drawnAs(rows)(q, row))))(${J(rows)})`); return out.map(row => row.map(s => Object.fromEntries(s.split(';').map(x => x.split(':')).map(([k, v]) => [k, +v])))); };
  const five = Array.from({ length: 5 }, (_, i) => q(i, 'x', 45, 35, 90)), [[a], [b]] = shape([five, [q(6, 'y', 120, 55, 140), q(7, 'z', 120, 55, 140)]]);
  assert.equal(a['--h'], +(35 / 240 * 100).toFixed(2), 'the height in hundredths of the width of the widest row'); assert.equal(b['--h'], +(55 / 240 * 100).toFixed(2)); assert.equal(a['--of'], +(35 / 90).toFixed(3), 'its share of the height of all rows');
  assert.deepEqual(shape([[{}, {}]])[0][0], { '--h': +(40 / 108 * 100).toFixed(2), '--of': 1, 'flex-grow': 1 }, 'without sizes: a usual drawer of 54 × 40 mm');
  assert.equal(shape([[q(1, 'x', 50, 40, 90), {}], [q(2, 'y', 200, 40, 90)]])[0][0]['--h'], 20, 'a row without all widths does not count for the width');
});

test('the picture shows one part of each kind first, and what the agent suggests', () => {
  assert.deepEqual(get(`faces([P.red, P.blue, P.btn]).map(p => p.id)`), ['red', 'btn', 'blue']);
  assert.equal(js(`wideOf({ w: 50 }, [{ w: 50 }, { w: 100 }])`), 0.5); assert.equal(js(`wideOf({ w: 50 }, [{ w: 50 }, {}])`), 1, 'without all widths, all drawers are the same');
  assert.deepEqual(get(`soonIn('desk').map(p => p.id)`), ['new', 'two']); assert.deepEqual(get(`soonIn('desk', 1)`), []); assert.equal(get(`soonIn('desk', 2)`).length, 2);
});

test('two places with one address keep their whole name in it', async () => {
  const at = l => load({ part: l.map((place, i) => part('p' + i, 'Part ' + i, { place })), buy: [], organizer: WORKSHOP.organizer });
  const a = await at(['Blue box', 'blue-box!', 'Küche', '箱', 'desk organizer', 'A/B: 1']), back = (js1, name) => js1(`spotOf(keyOf('/settings/storage/' + spotPath(${J(name)})).split(':')[1])`);
  for (const n of ['Blue box', 'blue-box!', 'Küche', '箱', 'desk organizer', 'A/B: 1']) assert.equal(back(a, n), n, n);
  assert.equal(a(`spotPath('Küche')`), 'kuche'); assert.equal(a(`spotPath('A/B: 1')`), 'a-b-1'); assert.equal(a(`spotPath('Blue box')`), 'Blue%20box'); assert.equal(a(`spotPath('desk organizer')`), 'desk%20organizer', 'the organizer keeps its address');
  assert.equal(a(`keyOf('/settings/storage/desk-organizer')`), 'set-storage:desk'); assert.ok(!/[/]/.test(a(`spotKey('A/B: 1')`)), 'a key has no / and no second :'); assert.equal(a(`spotKey('A/B: 1').split(':').length`), 2);
});
