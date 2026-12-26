// Incomplete: the parts that the person owns and whose record has a gap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, python } from './load.mjs';

const part = (id, name, type, more = {}) => ({ id, rev: 1, name, type, owned: 1, ...more }), full = { photo: 'a.webp', place: 'Blue box' };
const WORKSHOP = { part: [
  part('uno', 'Arduino', 'Boards', full), part('led', 'Red LED', 'Lights', { photo: 'b.webp' }), part('some', 'Box of LEDs', 'Lights', { owned: 0, count: 'Some', place: 'Blue box' }),
  part('air', 'Air sensor', 'Sensors', { ...full, unsure: true }), part('soon', 'Fan', 'Lights', { owned: 0, unsure: true }),
], buy: [] };
const js = await load(WORKSHOP); js(`ST.types = ['Boards', 'Lights', 'Sensors']`);
const ids = k => [...js(`missing('${k}').map(p => p.id)`)];

test('only parts that the person owns count, also without a number', () => {
  assert.deepEqual(ids('not-checked'), ['air']);
  assert.deepEqual(ids('no-photo'), ['some']);
  assert.deepEqual(ids('no-place'), ['led']);
});

test('Settings says how many parts have a gap, and each gap has a tab with its number', async () => {
  const tabs = () => [...js('missingBody()').matchAll(/data-gap="([^"]+)".*?aria-pressed="(\w+)".*?<small>(\d+)/g)].map(m => m.slice(1).join(' '));
  js(`ST.here = 'set-incomplete'`); assert.deepEqual(tabs(), ['not-checked true 1', 'no-photo false 1', 'no-place false 1']); assert.equal(js('missingSay()'), '3 parts');
  js(`P.air.unsure = false`); assert.deepEqual(tabs(), ['not-checked false 0', 'no-photo true 1', 'no-place false 1']); js(`P.air.unsure = true`); // The first one with a part is open
  js(`P.some.place = ''`); assert.equal(js('missingSay()'), '3 parts', 'a part with two gaps counts once'); js(`P.some.place = 'Blue box'`);
  const all = await load({ part: [part('uno', 'Arduino', 'Boards', full)], buy: [] }); assert.equal(all('missingSay()'), 'Nothing'); all(`ST.types = ['Boards']; ST.here = 'set-incomplete'`); assert.match(all('missingBody()'), /class="none0"/); assert.doesNotMatch(all('missingBody()'), /<a /);
});

test('the parts stand in their groups, and only No place has a field for the place', () => {
  js(`P.uno.place = ''; ST.here = 'set-incomplete-no-place'`); const b = js('missingBody()'); assert.match(b, /<h3>Boards<.*Arduino.*<h3>Lights<.*Red LED/s); assert.deepEqual([...b.matchAll(/data-put="(\w+)"/g)].map(m => m[1]), ['uno', 'led']); assert.match(b, /<option value="Blue box">/); js(`P.uno.place = 'Blue box'`);
  js(`P.led.place = 'Drawer'`); assert.match(js('missingBody()'), /Every part that you own has a place\./); js(`delete P.led.place`);
  js(`ST.here = 'set-incomplete-no-photo'`); assert.doesNotMatch(js('missingBody()'), /data-put/);
});

test('each page of Settings has an address, and other names have none', () => {
  for (const k of js('Object.keys(MISSING)')) { assert.equal(js(`urlOf('set-incomplete-${k}')`), '/settings/' + k); assert.equal(js(`keyOf('/settings/${k}')`), 'set-incomplete-' + k); assert.equal(js(`isList('${k}')`), false); assert.equal(js(`keyOf('/${k}')`), ''); }
  for (const k of ['incomplete', 'storage', 'colors', 'backup']) { assert.equal(js(`urlOf('set-${k}')`), '/settings/' + k); assert.equal(js(`keyOf('/settings/${k}')`), 'set-' + k); }
  for (const a of ['/settings/price', '/settings/constructor', '/constructor', '/settings/sign-in', '/settings/agents']) assert.equal(js(`keyOf('${a}')`), ''); // Without passkeys there is no page for them
  assert.equal(js(`keyOf('/settings')`), 'settings');
});

test('an agent gets the same lists, and two more for the 3D models', () => {
  assert.deepEqual(JSON.parse(python('import json; from pinbin.mcp import MISSING; print(json.dumps(list(MISSING)))')), [...js('Object.keys(MISSING)'), 'no-model', 'new-model']);
});
