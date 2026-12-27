// A 3D model as a file for another person: what the file has, and what Pinbin takes from one. Every part here is invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromFile, modelFile } from '../../pinbin/static/js/engine/model-file.js';
import { ART, T } from '../../pinbin/static/js/engine/drawing.js';
import { FAMILY } from '../../pinbin/static/js/engine/parts/families.js';
import { learn } from '../../pinbin/static/js/engine/own-shape.js';

const pin = (name, x) => ({ name, at: [x, 2, 0], kind: 'sig', side: 'l' }), pins = [pin('GND', 1), pin('OUT', 3), pin('GND', 5)], items = [{ is: 'box', size: [6, 4, 2] }];
const part = { id: 'eye', name: 'Eye for light', place: '@desk/3', note: 'From my sister', photo: 'mine.webp', owned: 4, src: [{ name: 'My photos' }], shape: { from: { title: 'My photos', text: 'The table in my room.' }, size: [6, 4], pins, items } };
const file = (more = {}) => JSON.stringify({ ...modelFile(part), ...more }), names = l => l.map(name => ({ name })), at = r => r.shape.pins.map(q => [q.name, q.at[0]]);

test('the file has only the model and the name of the part', () => {
  assert.deepEqual(modelFile(part), { pinbin: '3D model', format: 1, name: 'Eye for light', shape: { size: [6, 4], pins, items } });
});
test('a part takes the model, and each name stays at its own pin', () => {
  const want = { title: 'From a file', text: 'Somebody saved this model as “Eye for light”. Compare it with your own part.' };
  const same = fromFile(file(), names(['GND', 'OUT', 'GND'])); assert.deepEqual(same.shape.from, want); assert.deepEqual(at(same), [['GND', 1], ['OUT', 3], ['GND', 5]]); assert.deepEqual(same.shape.items, items);
  assert.deepEqual(at(fromFile(file(), names(['OUT', 'GND', 'GND']))), [['OUT', 3], ['GND', 1], ['GND', 5]], 'the order of the record counts');
  const none = fromFile(file(), []); assert.ok(!('pins' in none.shape)); assert.deepEqual(none.shape.size, [6, 4]);
  const ready = { ready: 'pins', n: 4 }; assert.deepEqual(fromFile(file({ shape: ready }), names(['A'])).shape, { ...ready, from: want }, 'a ready-made model has no names');
  assert.match(fromFile(file({ name: undefined }), []).shape.from.text, /as “a part”/); assert.equal(fromFile(file({ name: 'x'.repeat(500) }), []).shape.from.text.length, want.text.length - 13 + 80);
});
test('the model of another part is refused, with the pins of both', () => {
  assert.equal(fromFile(file(), names(['GND', 'IN', 'GND'])).wrong, 'This is the model of another part. It has the pins GND, OUT, GND, and your part has the pins GND, IN, GND.');
  for (const l of [['GND', 'OUT'], ['GND', 'OUT', 'GND', 'GND'], ['OUT', 'OUT', 'GND']]) assert.match(fromFile(file(), names(l)).wrong, /another part/, l.join());
  assert.equal(fromFile(file({ shape: { size: [6, 4], items } }), names(['A'])).wrong, 'This is the model of another part. It has no pins, and your part has the pins A.');
});
test('any other file is refused', () => {
  for (const t of ['', 'hello', '[]', 'null', '5', '{}', file({ pinbin: 'backup' }), file({ shape: 'x' }), file({ shape: [1] }), file({ shape: null })]) assert.deepEqual(fromFile(t, []), { wrong: 'This file has no 3D model from Pinbin.' }, t.slice(0, 40));
  assert.match(fromFile(file({ format: 2 }), []).wrong, /newer Pinbin/); assert.match(fromFile(file({ shape: { size: [6, 4], items, pins: ['x', null] } }), names(['A'])).wrong, /no pins/);
});
test('a text in the file of another person never becomes a part of the page', () => {
  const bad = '</text><a href=//x>X', shape = { ready: 'battery', text: '3.7V', size: [20, 10, 4], below: bad }, r = fromFile(file({ shape }), []); assert.equal(r.wrong, undefined);
  const drawn = ART[learn('bad', r.shape)][2](); assert.ok(!drawn.includes('<a'), drawn); assert.match(drawn, /&#60;\/text&#62;&#60;a href=\/\/x&#62;X/);
  for (const [k, f] of Object.entries(FAMILY)) assert.equal(typeof f, 'function', k); assert.match(T(0, 0, 1, 5), />5<\/text>$/, 'a number stays a number');
});
