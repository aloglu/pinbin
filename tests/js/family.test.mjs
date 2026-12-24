// The parts that come in families. The sizes that a maker gives are compared with the maker's sheet. browser.mjs compares each drawing with its 3D model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const js = await load(), of = id => JSON.parse(js(`JSON.stringify(SHAPES[${JSON.stringify(id)}])`)), size = id => JSON.parse(js(`JSON.stringify(ART[${JSON.stringify(id)}].slice(0, 2))`));
const near = (a, b, d = .01) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`), within = (v, a, b) => assert.ok(v >= a && v <= b, `${v} is not from ${a} to ${b}`);

test('each part of a family has a flat drawing, and says how exact its model is', () => {
  const l = [...js('Object.keys(SHAPES)')].filter(id => of(id).m3 && !['own', 'res'].includes(of(id).m3[0])); assert.ok(l.length > 40);
  for (const id of l) {
    const d = js(`draw(${JSON.stringify(id)})`), k = of(id).m3[0]; assert.ok(d.length > 40 && !/NaN|undefined/.test(d), id);
    assert.ok(js(`!!FAMILY[${JSON.stringify(k)}]`), `${id}: ${k}`); assert.equal(of(id).m3d.length, 2, id);
  }
  assert.ok(!js.files.some(f => /engine\/models|vendor/.test(f))); // The server and the lists never read a file for the 3D pictures
});

test('breadboards: size and number of holes', () => {
  const count = k => js(`(b => b.rows.reduce((n, z) => n + Array.from({ length: b.n }, (_, i) => i + 1).filter(c => !b.rails.some(r => r[0] == z) || b.has(c)).length, 0))(BREADS.${k})`);
  assert.deepEqual([count('half'), count('full'), count('mini'), count('screw')], [400, 830, 170, 170]);
  assert.deepEqual(size('bread-red'), [45.7, 35.6]); assert.deepEqual(size('bread-yellow'), [45.7, 35.6]); // BusBoard BB170: 45.7 × 35.6 × 9.4 mm
  assert.equal(js('BREADS.mini.top'), 9.4); assert.equal(js('BREADS.full.n'), 63); // BusBoard BB830: 63 columns, and four lines of 50 holes
  assert.equal(js('Array.from({ length: 63 }, (_, i) => i + 1).filter(BREADS.full.has).length'), 50);
  for (const k of ['half', 'full', 'mini', 'screw']) { // Every hole is 2.54 mm from the next one, or a whole number of holes farther
    const b = JSON.parse(js(`JSON.stringify(BREADS.${k})`)); for (const z of b.rows) { const n = (z - b.rows[0]) / 2.54; near(n, Math.round(n)); } assert.ok(b.x0 + 2.54 > 1.2 && b.x0 + b.n * 2.54 < b.W - 1.2, k);
  }
});

test('diodes, capacitors, transistors and the battery have the size of their sheet or their name', () => {
  for (const id of ['diode-5819', 'diode-4007']) { const { d, l, lead } = of(id).m3[1]; within(d, 2.0, 2.7); within(l, 4.1, 5.2); within(lead, .71, .86); } // Vishay, DO-41
  { const { d, l, lead } = of('diode-4148').m3[1]; within(d, 1.5, 1.75); within(l, 2, 3.4); within(lead, .3, .55); } // Vishay, DO-35
  assert.deepEqual([of('c100u'), of('c10u'), of('c1u')].map(s => s.m3.slice(2)), [[5, 12], [5, 11], [5, 11]]);
  assert.deepEqual([of('magnet-12'), of('magnet-5'), of('screw-m2-4'), of('screw-m2-3')].map(s => s.m3.slice(1)), [[12, 1], [5, 3], [2, 4], [2, 3]]);
  const [, n, w, h, t] = of('lipo-long').m3; assert.equal(n, `PX${String(t * 10)}${h}${w}`); // PX 50 22 51: the thickness in tenths, the width and the length
  for (const [id, k] of [['pins', 40], ['sockets', 40], ['sock-10', 10], ['sock-9', 9], ['sock-5', 5]]) near(size(id)[0], k * 2.54);
  near(size('pins-15')[1], 15);
});

test('the distance sensor has the size and the pins of its sheet', () => { // ElecFreaks HC-SR04: 45 × 20 mm. The drawing also shows the pins.
  assert.equal(size('sonar')[0], 45); assert.deepEqual([...js('PINS.sonar.map(p => p.name)')], ['Vcc', 'Trig', 'Echo', 'Gnd']);
  assert.deepEqual([...js('PINS.sonar.map(p => +(p.x - PINS.sonar[0].x).toFixed(2))')], [0, 2.54, 5.08, 7.62]);
  near(js('(PINS.sonar[0].x + PINS.sonar[3].x) / 2'), 22.5);
});

test('a sensor in the shape of a transistor looks like one in a project, and its flat side looks to where the record says', () => {
  const o = (legs, flat, m3 = ['to92', 'LM35', 'DZ']) => JSON.stringify({ p: { m3 }, f: { legs, flat } }), row = [['VS', 0, 0], ['OUT', 1, 0], ['GND', 2, 0]];
  assert.equal(js(`inTo92(${o(row, [0, 1])})`), true);
  assert.equal(js(`inTo92(${o([['VS', 0, 0], ['OUT', 1, 1], ['GND', 2, 0]])})`), false); assert.equal(js(`inTo92(${o([['VS', 0, 0], ['OUT', 2, 0], ['GND', 4, 0]])})`), false);
  assert.equal(js(`inTo92(${o(row, [0, 1], ['dip', 8, 'X'])})`), false); assert.equal(js(`inTo92(${o(row.slice(1))})`), false);
  assert.match(js(`TOPS.to92(${o(row, [0, 1])})`), /translate\(2\.54 0\) rotate\(180\)/); assert.match(js(`TOPS.to92(${o(row, [0, -1])})`), /rotate\(0\)/); // The drawing itself has its flat side at the back
});

test('each flat drawing belongs to a kind of part, so no old drawing stays behind', () => {
  assert.deepEqual([...js('Object.keys(ART)')].filter(id => id != 'bands' && !of(id)), []);
});
