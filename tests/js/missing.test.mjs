// What is missing: the parts that the person owns and whose record has a gap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, python } from './load.mjs';

const part = (id, name, type, more = {}) => ({ id, rev: 1, name, type, owned: 1, ...more }), full = { photo: 'a.webp', place: 'Blue box' };
const WORKSHOP = { part: [
  part('uno', 'Arduino', 'Boards', full), part('led', 'Red LED', 'Lights', { photo: 'b.webp' }), part('some', 'Box of LEDs', 'Lights', { owned: 0, count: 'Some', place: 'Blue box' }),
  part('aht', 'Air sensor', 'Sensors', { ...full, unsure: true }), part('soon', 'Fan', 'Lights', { owned: 0, unsure: true }),
], buy: [] };
const js = await load(WORKSHOP); js(`ST.types = ['Boards', 'Lights', 'Sensors']`);
const ids = k => [...js(`missing('${k}').map(p => p.id)`)], rows = k => js(`missingRows('${k}').map(f => f()).join('|')`);

test('only parts that the person owns count, also without a number', () => {
  assert.deepEqual(ids('not-checked'), ['aht']);
  assert.deepEqual(ids('no-photo'), ['some']);
  assert.deepEqual(ids('no-place'), ['led']);
});

test('Settings shows a line only for what is missing', async () => {
  const body = js('missingBody()');
  assert.deepEqual([...body.matchAll(/href="([^"]+)".*?class="v">(\d+)/g)].map(m => [m[1], m[2]]), [['/settings/not-checked', '1'], ['/settings/no-photo', '1'], ['/settings/no-place', '1']]);
  js(`P.led.place = 'Drawer'`); assert.doesNotMatch(js('missingBody()'), /no-place/); js(`delete P.led.place`);
  const all = await load({ part: [part('uno', 'Arduino', 'Boards', full)], buy: [] }); assert.match(all('missingBody()'), /Nothing\. The records/); assert.doesNotMatch(all('missingBody()'), /<a /);
});

test('the list has the way back first, and then the parts in their groups', () => {
  js(`P.uno.place = ''`); assert.match(rows('no-place'), /^<a class="r up" href="\/settings".*>No place<.*>2<.*\|<h3><span>Boards<.*Arduino.*\|<h3><span>Lights<.*Red LED/); js(`P.uno.place = 'Blue box'`);
  js(`P.led.place = 'Drawer'`); assert.match(rows('no-place'), /\|<h3><span>Every part that you own has a place\.</); js(`delete P.led.place`);
});

test('each list has an address, and other names have none', () => {
  for (const k of js('Object.keys(MISSING)')) { assert.equal(js(`urlOf('${k}')`), '/settings/' + k); assert.equal(js(`keyOf('/settings/${k}')`), k); assert.equal(js(`isList('${k}')`), true); assert.equal(js(`keyOf('/${k}')`), ''); }
  for (const a of ['/settings/price', '/settings/constructor', '/constructor']) assert.equal(js(`keyOf('${a}')`), '');
  assert.equal(js(`keyOf('/settings')`), 'settings');
});

test('an agent gets the same lists', () => {
  assert.deepEqual(JSON.parse(python('import json; from pinbin.mcp import MISSING; print(json.dumps(list(MISSING)))')), [...js('Object.keys(MISSING)')]);
});
