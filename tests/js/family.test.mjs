// The ready-made models: common things without the name of a part. Their sizes come from the sheets of makers. Also the letters that a board prints.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const js = await load(), get = x => JSON.parse(js(`JSON.stringify(${x})`)), J = JSON.stringify, made = (ready, more, pins) => js(`learn('x', ${J({ ready, ...more })}, ${J(pins)})`), of = look => get(`SHAPES['${look}']`), size = look => get(`ART['${look}'].slice(0, 2)`);
const near = (a, b, d = .01) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`), within = (v, a, b) => assert.ok(v >= a && v <= b, `${v} is not from ${a} to ${b}`), wrong = d => get(`wrongShape('x', ${J(d)}, [])`);
// Each ready-made model with its smallest set of fields, and with all of them
const LITTLE = { resistor: { ohm: 220 }, led: { color: 'red' }, breadboard: { size: 'half' }, pins: { n: 3 }, sockets: { n: 4 }, capacitor: { text: '10 µF', wide: 5, high: 11 }, diode: { wide: 2.4, long: 4.6, wire: .8 }, 'to-92': { text: 'BC547', below: 'B' }, 'to-220': { text: 'L7805' }, dip: { n: 8, text: 'NE555' }, button: {}, screw: { wide: 2, long: 6 }, post: { high: 10 }, cap: { color: '#d8322b' }, magnet: { wide: 5, high: 3 }, battery: { text: 'CELL', size: [51, 22, 5] }, wires: { ends: 'bent' }, 'usb cable': {} };
const FULL = { 'usb cable': { plug: 'micro' }, resistor: { ohm: 0, stripes: 1 }, breadboard: { size: 'mini', color: '#b3282d' }, pins: { n: 40, long: 12, bent: true, color: '#f0b81c' }, sockets: { n: 5, bent: true }, diode: { wide: 1.6, long: 3, wire: .5, text: '4148', color: '#c1502e', band: '#111111', glass: true }, battery: { text: 'CELL', size: [51, 22, 5], below: '3.7 V' } };

test('each ready-made model has a flat drawing with its own size, and only the right fields pass', () => {
  assert.deepEqual([...js('Object.keys(READY)')].sort(), Object.keys(LITTLE).sort());
  for (const [k, more] of [...Object.entries(LITTLE), ...Object.entries(FULL), ['sockets', { n: 6, round: true }], ['breadboard', { size: 'full' }], ...['B', 'mini', 'C'].map(plug => ['usb cable', { plug }]), ['breadboard', { size: 'mini with screws' }], ...['pin to pin', 'pin to socket', 'socket to socket'].map(ends => ['wires', { ends }])]) {
    assert.deepEqual(wrong({ ready: k, ...more }), [], k); const look = made(k, more), d = js(`draw('${look}')`); assert.ok(d.length > 40 && !/NaN|undefined|null/.test(d), k); assert.ok(size(look).every(v => v > 0), k); assert.ok(js(`!!FAMILY[SHAPES['${look}'].m3[0]]`), k); assert.deepEqual(of(look).m3d, get('SHAPE3'), k);
    assert.match(wrong({ ready: k, ...more, colour: 1 }).join(), /colour is not a field/, k); for (const f of Object.keys(LITTLE[k])) { const { [f]: _, ...rest } = LITTLE[k]; assert.match(wrong({ ready: k, ...rest }).join(), new RegExp(`${f} must be`), `${k} ${f}`); }
  }
  for (const [k, more, re] of [['resistor', { ohm: .5 }, /ohm must be its size/], ['resistor', { ohm: 2e7 }, /ohm must be/], ['resistor', { ohm: 5, stripes: 3 }, /stripes must be one of: 1, 4, 5/], ['led', { color: 'pink' }, /one of: red/], ['pins', { n: 2.5 }, /a whole number from 1 to 80/], ['pins', { n: 81 }, /whole number/], ['pins', { n: 2, bent: false }, /bent must be true, or not there/], ['pins', { n: 2, color: 'red' }, /a color such as/], ['pins', { n: 2, long: 41 }, /from 2 to 40, in mm/], ['dip', { n: 10, text: 'X' }, /one of: 8, 14/], ['capacitor', { text: 'x'.repeat(21), wide: 5, high: 5 }, /at most 20 characters/], ['battery', { text: 'X', size: [5, 5] }, /length, width, thickness/], ['toString', {}, /ready must be one of/], [5, {}, /ready must be one of/], ['button', { from: { title: 'A' } }, /from must say/]]) assert.match(wrong({ ready: k, ...more }).join(), re);
  assert.deepEqual(of(made('button', { from: { title: 'A shop', text: 'It gave the size.' } })).m3d, ['A shop', 'It gave the size.']); assert.equal(js(`learn('x', { ready: 'nothing' })`), '', 'nobody knows it, so it has no picture');
  assert.match(wrong({ ready: 'usb cable', plug: 'A' }).join(), /plug must be one of: B, mini, micro, C/); assert.equal(js(`draw('${made('usb cable', { plug: 'B' })}')`), js(`draw('${made('usb cable')}')`)); assert.equal(new Set(['B', 'mini', 'micro', 'C'].map(plug => js(`draw('${made('usb cable', { plug })}')`))).size, 4);
  assert.equal(of(made('usb cable')).bends, 1); assert.ok(!js.files.some(f => /engine\/models|vendor/.test(f))); // The server and the lists never read a file for the 3D pictures
});

test('the names of the pins stand at a ready-made model only where Pinbin knows their places', () => {
  const pins = [{ name: 'Long leg' }, { name: 'Short leg' }]; assert.deepEqual(get(`PINS['${made('led', { color: 'red' }, pins)}']`).map(p => [p.name, p.g, p.side]), [['Long leg', 'pow', 'b'], ['Short leg', 'gnd', 'b']]);
  for (const [k, more, l] of [['led', { color: 'blue' }, pins.slice(1)], ['led', { color: 'blue' }, undefined], ['button', {}, pins]]) assert.equal(js(`PINS['${made(k, more, l)}']`), undefined, k);
});

test('the letters of a board: middle, foot, height and turn are where the caller says', () => {
  const box = l => { const p = l.flatMap(o => [[0, 0], [4, 6]].map(([u, v]) => { const a = (o.r || 0) * Math.PI / 180, x = u * o.s, y = v * (o.sy || o.s); return [o.x + x * Math.cos(a) - y * Math.sin(a), o.y + x * Math.sin(a) + y * Math.cos(a)]; })); return [0, 1].flatMap(i => [Math.min(...p.map(q => q[i])), Math.max(...p.map(q => q[i]))]); };
  const [x0, x1, y0, y1] = box(get(`silk('GND', 10, 20, 1.2)`)); near((x0 + x1) / 2, 10); near(y1, 20); near(y0, 18.8);
  const [a, b, c, d] = box(get(`silk('GND', 10, 20, 1.2, 90)`)); near(a, 10); near(b, 11.2); near((c + d) / 2, 20); // It reads from top to bottom, and its foot is at the left
  const w = box(get(`silk('GND', 10, 20, 1.2, 0, { l: 5 })`)); near(w[1] - w[0], 5);
  assert.equal(js(`silk('RoHS', 0, 0)[1].d`), js('SILK.o')); assert.equal(js(`silk('vcc', 0, 0)[0].d`), js('SILK.v')); assert.notEqual(js('SILK.v'), js('SILK.V')); // A small letter stays small
});

test('breadboards: size and number of holes', () => {
  const count = k => js(`(b => b.rows.reduce((n, z) => n + Array.from({ length: b.n }, (_, i) => i + 1).filter(c => !b.rails.some(r => r[0] == z) || b.has(c)).length, 0))(BREADS.${k})`);
  assert.deepEqual([count('half'), count('full'), count('mini'), count('screw')], [400, 830, 170, 170]);
  for (const s of ['mini', 'mini with screws']) assert.deepEqual(size(made('breadboard', { size: s })), [45.7, 35.6]); // BusBoard BB170: 45.7 × 35.6 × 9.4 mm
  assert.equal(js('BREADS.mini.top'), 9.4); assert.equal(js('BREADS.full.n'), 63); // BusBoard BB830: 63 columns, and four lines of 50 holes
  assert.equal(js('Array.from({ length: 63 }, (_, i) => i + 1).filter(BREADS.full.has).length'), 50);
  for (const k of ['half', 'full', 'mini', 'screw']) { // Every hole is 2.54 mm from the next one, or a whole number of holes farther
    const b = JSON.parse(js(`JSON.stringify(BREADS.${k})`)); for (const z of b.rows) { const n = (z - b.rows[0]) / 2.54; near(n, Math.round(n)); } assert.ok(b.x0 + 2.54 > 1.2 && b.x0 + b.n * 2.54 < b.W - 1.2, k);
  }
  // Custom rail orders from back to front: default is -+-+, and all four orders move holes, stripes and signs together
  for (const r of ['-+-+', '+-+-', '-++-', '+--+']) {
    assert.deepEqual(wrong({ ready: 'breadboard', size: 'half', rails: r }), [], r);
    const look = made('breadboard', { size: 'half', rails: r }), d = js(`draw('${look}')`);
    assert.ok(d.length > 40 && !/NaN|undefined|null/.test(d), r);
    const b = get(`breadWith(BREADS.half, '${r}')`);
    assert.equal(b.rails.map(([, , plus]) => plus ? '+' : '-').sort((a, b) => 0).length, 4);
    const byY = [...b.rails].sort((a, c) => a[0] - c[0]);
    assert.equal(byY.map(([, , plus]) => plus ? '+' : '-').join(''), r, r);
    assert.deepEqual(byY.map(([, d]) => d), [-1.35, 1.35, -1.35, 1.35], 'stripes stay outside each pair');
    const [tn, tp, bn, bp] = ['tn1', 'tp1', 'bn1', 'bp1'].map(k => get(`hole('${k}', breadWith(BREADS.half, '${r}'))`)[1]);
    assert.equal(tn < tp, r[0] == '-', `${r} back`);
    assert.equal(bn < bp, r[2] == '-', `${r} front`);
  }
  assert.equal(js(`breadWith(BREADS.half, '+-+-') === breadWith(BREADS.half, '+-+-')`), true, 'cached');
  assert.equal(js(`breadWith(BREADS.mini, '+-+-') === BREADS.mini`), true, 'mini has no rails');
  assert.match(wrong({ ready: 'breadboard', size: 'half', rails: '++++' }).join(), /rails must be one of/);
});

test('a model has the size that the record gives', () => {
  for (const n of [1, 9, 40]) for (const k of ['pins', 'sockets']) near(size(made(k, { n }))[0], n * 2.54);
  near(size(made('pins', { n: 5, long: 9.5 }))[1], 15); assert.deepEqual(size(made('magnet', { wide: 12, high: 1 })), [12, 12]); assert.equal(size(made('capacitor', LITTLE.capacitor))[0], 5); assert.equal(size(made('diode', LITTLE.diode))[1], 2.4);
  assert.deepEqual(of(made('screw', { wide: 2, long: 4 })).m3, ['screw', 2, 4]); assert.deepEqual(of(made('battery', LITTLE.battery)).m3, ['lipo', 'CELL', 51, 22, 5, '']);
});

test('a sensor in the shape of a transistor looks like one in a project, and its flat side looks to where the record says', () => {
  const o = (legs, flat, m3 = ['to92', 'LM35', 'DZ']) => JSON.stringify({ p: { m3 }, f: { legs, flat } }), row = [['VS', 0, 0], ['OUT', 1, 0], ['GND', 2, 0]];
  assert.equal(js(`inTo92(${o(row, [0, 1])})`), true);
  assert.equal(js(`inTo92(${o([['VS', 0, 0], ['OUT', 1, 1], ['GND', 2, 0]])})`), false); assert.equal(js(`inTo92(${o([['VS', 0, 0], ['OUT', 2, 0], ['GND', 4, 0]])})`), false);
  assert.equal(js(`inTo92(${o(row, [0, 1], ['dip', 8, 'X'])})`), false); assert.equal(js(`inTo92(${o(row.slice(1))})`), false);
  assert.equal(js(`flatWay(${o(row, [0, 1])})`), 1); assert.equal(js(`flatWay(${o(row, [0, -1])})`), -1);
});

test('every resistor has a picture: its size gives the stripes', () => {
  const look = r => get(`(p => [p.look, SHAPES[p.look]?.m3])(partOf(${J({ owned: 1, ...r })}))`);
  assert.deepEqual(look({ id: 'r470', fit: { ohm: 470 } })[1], ['res', [4, 7, 0, 0, 1]]); // Yellow, violet, black, black, brown
  assert.deepEqual(look({ id: 'any', fit: { ohm: 1e6 } })[1], ['res', [1, 0, 0, 4, 1]]); const five = look({ id: 'r470', fit: { ohm: 470 } })[0]; assert.ok(js(`draw('${five}')`).includes('#79aecb'));
  const four = look({ id: 'r820', fit: { ohm: 820 }, shape: { ready: 'resistor', ohm: 820, stripes: 4 } }); assert.deepEqual(four[1], ['res', [8, 2, 1, 10]], 'the model of the record comes first'); assert.ok(!js(`draw('${four[0]}')`).includes('#79aecb'), 'four stripes: not a blue one');
  assert.equal(look({ id: 'ledx', fit: {} })[0], ''); assert.equal(look({ id: 'odd', fit: { ohm: 471.23 } })[0], '', 'stripes cannot say this size');
  assert.equal((js(`draw('${made('resistor', { ohm: 0 })}')`).match(/<rect/g) || []).length, 2); // The body and one black stripe
});

test('without records, Pinbin knows no part', async () => {
  const empty = await load(); for (const l of ['P', 'ART', 'SHAPES', 'PINS', 'FIT', 'PADS', 'SRC', 'PLAN']) assert.deepEqual([...empty(`Object.keys(${l})`)].filter(k => k != 'bands'), [], l); // bands: the picture of the page that reads a resistor
});
