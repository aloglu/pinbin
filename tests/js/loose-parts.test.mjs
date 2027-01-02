// Where a loose part lies in the picture of a project, and how the plugs of its wires sit: in a socket, on an upright pin, and on a pin at the edge. Every part here is invented.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { Path2D, createCanvas } from '@napi-rs/canvas';
import * as T from '../../pinbin/static/vendor/three.module.min.js';
import { PLAN } from '../../pinbin/static/js/engine/core.js';
import { FIT, gapsOf, lieOf, nameOn, sideDir, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { models } from '../../pinbin/static/js/engine/models/index.js';
import { cornerOf, footprint, moved } from '../../pinbin/static/js/engine/own-shape.js';
import { make } from '../../pinbin/static/js/engine/project.js';
import { offPadsOf } from '../../pinbin/static/js/engine/solder-fit.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
import { take } from '../../pinbin/static/js/records.js';
import { checkOne } from '../../pinbin/node/agent.js';
import { apart } from '../../pinbin/node/stand.js';
import * as E from './every-piece.mjs';

const wasDoc = globalThis.document, wasPath = globalThis.Path2D;
globalThis.document = { createElement: () => createCanvas(1, 1), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }; globalThis.Path2D = Path2D;
after(() => { globalThis.document = wasDoc; globalThis.Path2D = wasPath; });

// The model stands upright, 40 wide and 60 deep. Its record lies on its side, 60 wide and 40 deep. A turn of 270 and 40 mm toward the person puts a point x, y of the model at y, 40 - x
const TALL = { size: [40, 60], thick: 1.6, pins: [{ name: 'GND', at: [38, 10, 8] }, { name: '5V', at: [38, 20, 8] }, { name: '5V', at: [2, 50, 8] }, { name: '2', at: [2, 30, 8] }], items: [{ is: 'box', at: [0, 0, 0], size: [40, 60, 8], color: '#335577' }], stand: { items: [{ is: 'self', at: [0, 40, 0], turn: 270 }] } };
const WIDE = { pins: { GND: [10, 2], '5V': [20, 2], 2: [30, 38] }, size: [60, 40] };
// Its legs go into a breadboard at 3, 6 from its corner, so stand moves it there. Beside the breadboard, its corner counts
const METER = { size: [30, 20], thick: 1.6, pins: [{ name: 'GND', at: [0, 6, 0] }, { name: 'VCC', at: [0, 8.54, 0] }, { name: 'S', at: [0, 11.08, 0] }], items: [{ is: 'box', at: [0, 0, 0], size: [30, 20, 3], color: '#335577' }], stand: { items: [{ is: 'self', at: [-3, -6, 9] }] } };
const beside = { size: [30, 20], pins: { GND: [0, 6], VCC: [0, 8.54], S: [0, 11.08] }, high: [6, 0], wire: 'mf' };
const src = [{ name: 'Sheet', url: 'https://maker.example/sheet', say: '' }], part = (id, name, fit, more = {}) => ({ id, rev: 1, owned: 9, type: 'Boards', name, fit, src, ...more });
const parts = [
  part('brain', 'Wide board', { job: 'Board', me: 'the wide board', board: { at: [-70, 0], high: [5, 8], room: [4, 4, 4, 4], slide: [-10, 0, -20, 20], ...WIDE, hubs: { GND: ['GND'], '5V': ['5V'] }, volts: 5, pinMax: 20, all: 200, can: { any: ['2'], notice: ['2'], dim: ['2'], measure: ['2'] }, usb: [0, 20, 5], again: 'Press reset.', start: [{ t: 'Send', b: 'Upload.', copy: true }] } }, { shape: TALL }),
  part('gauge', 'Gauge', { job: 'Gauge', me: 'the gauge', volts: [3, 5.5], gives: ['S'], ways: [{ from: 'VCC', to: 'GND', ma: 5, one: 1 }], beside }, { type: 'Sensors', shape: METER }),
  part('twin', 'Small gauge', { job: 'Gauge', me: 'the small gauge', volts: [3, 5.5], ways: [{ from: 'VCC', to: 'GND', ma: 5, one: 1 }], beside: { ...beside, pins: { GND: [0, 6], VCC: [0, 8.54] } } }, { type: 'Sensors', shape: METER }),
  part('leads', 'Panel button', { solder: { me: 'the panel button', plain: true, contact: 'lead', legs: [['a', 0, 0], ['b', 2, 0]], ways: [{ from: 'a', to: 'b', press: 1, ohm: 0 }] } }, { type: 'Buttons and knobs' }),
  part('plate', 'Solder board', { solder: { board: { cols: 12, rows: 10, size: [40, 34], most: 3, posts: [] } } }),
  part('thin', 'Thin wire', { amps: 1 }, { type: 'Wires and sockets' }),
  part('pins', 'Row of pins', { solder: { me: 'the row of pins', row: 40, cutLoss: 0, contact: 'pin' } }, { type: 'Wires and sockets' }),
  ...['mf', 'ff', 'mm'].filter(id => !E.parts.some(p => p.id == id)).map(id => part(id, 'Jumper ' + id, { amps: 1 }, { type: 'Wires and sockets' })),
];
take({ version: 1, part: [...E.parts.filter(p => !parts.some(q => q.id == p.id)), ...parts], buy: [], project: [], build: [], draft: [] }); takeFits();

const near = (a, b, d = .02) => assert.ok(a.length == b.length && a.every((v, i) => Math.abs(v - b[i]) <= d), `${a.map(v => +v.toFixed(2))} is not ${b}`);
const scene = pr => { PLAN[pr.id] = pr; const s = models(T).make(pr.id); s.g.updateMatrixWorld(true); return id => s.it.find(o => o.userData.id == id); };
const box = o => { const b = new T.Box3().setFromObject(o); return [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z]; };

test('a loose part lies the way that puts its own pins at the pins of its record', () => {
  const self = [{ is: 'self' }], board = { pin: WIDE.pins, size: WIDE.size };
  const pin = (d, items, n, i = 0) => moved(cornerOf(d, items), d.pins.filter(p => p.name == n)[i].at).slice(0, 2);
  assert.equal(lieOf(TALL, board), TALL.stand.items); near(footprint(TALL, lieOf(TALL, board)), [0, 60, 0, 40]);
  near(pin(TALL, TALL.stand.items, 'GND'), WIDE.pins.GND); near(pin(TALL, TALL.stand.items, '2'), WIDE.pins[2]);
  assert.deepEqual(lieOf(METER, { pin: beside.pins, size: beside.size }), self, 'stand is only for a breadboard here');
  assert.deepEqual(lieOf(METER, { pins: beside.pins, size: beside.size }), self, 'on a board for solder, the same pins have another field');
  assert.deepEqual(lieOf({ ...METER, stand: undefined }, {}), self);
  // The same name can be there twice. The nearest one counts, and not the first one
  const first = { ...TALL, pins: [{ name: '5V', at: [2, 50, 8] }, { name: '5V', at: [38, 20, 8] }] }; assert.equal(lieOf(first, board), TALL.stand.items);
  // A main board for solder also has pin, with the limits of its signal pins. They are no places
  assert.equal(lieOf({ ...TALL, size: [1, 1] }, { pin: { volts: 5, most: 5.5, 2: { ma: 20 } }, pins: WIDE.pins, size: [40, 60] }), TALL.stand.items, 'the places decide, also against the outline');
  // No name is the same: the outline decides
  const other = d => ({ ...d, pins: [{ name: 'X', at: [1, 1, 0] }] }); assert.equal(lieOf(other(TALL), board), TALL.stand.items); assert.deepEqual(lieOf(other(METER), { pin: beside.pins, size: beside.size }), self); assert.equal(lieOf({ ...TALL, pins: undefined }, board), TALL.stand.items);
  // A record without a size takes its numbers from stand, so the picture takes stand too
  assert.equal(lieOf(METER, { pins: beside.pins, offBox: [-3, 27, -6, 14] }), METER.stand.items);
  // If both fit, stand counts: only it can say how high the part is
  const up = { ...METER, stand: { items: [{ is: 'self', at: [0, 0, 4] }] } }; assert.equal(lieOf(up, { pin: beside.pins, size: beside.size }), up.stand.items);
});

test('beside a board for solder: the part is where its wires end, and each plug sits on its contact', () => {
  const d = { id: 'loose', name: 'Loose', goal: 'Loose parts.', board: 'plate', wire: 'thin',
    with: { main: { part: 'brain', beside: true, legs: { GND: 'GND', '5V': '5V', 2: 'SIG' } }, gauge: { part: 'gauge', beside: true, legs: { GND: 'GND', VCC: '5V', S: 'SIG' } }, row: { part: 'pins', n: 3, edge: 'bottom', me: 'the row', legs: { 1: 'GND', 2: '5V', 3: 'SIG' } }, more: { part: 'pins', n: 3, edge: 'top', me: 'the other row', legs: { 1: 'GND', 2: '5V', 3: 'SIG' } } },
    nets: { '5V': { job: 'power' } }, solder: [{ on: ['row'] }, { on: ['more'] }], code: 'const byte SIG = 2;\nvoid setup() { pinMode(SIG, INPUT); }\nvoid loop() {}', stages: [{ name: 'Try', try: [{ t: 'Send', b: 'Copy.', copy: true }] }] };
  const r = checkOne(d, false); assert.equal(r.wrong, undefined, String(r.wrong)); const pr = makeSolder(d, r.plan), at = scene(pr);
  const [mx, mz] = pr.plan.place.main.off, [gx, gz] = pr.plan.place.gauge.off, b = box(at('main')), g = box(at('gauge'));
  near([b[0], b[1], b[4], b[5]], [mx, mx + 60, mz, mz + 40]); near([g[0], g[1], g[4], g[5]], [gx, gx + 30, gz, gz + 20]); near([b[2], b[3], g[2]], [5, 13, 6]);
  const seen = new Set();
  for (const w of pr.wires().filter(w => w.off)) for (const [i, k] of [w.a, w.b].entries()) {
    const sleeve = at(w.id).children[i], body = box(sleeve.children[0]), [x, z] = pr.mm(k), id = k.split('.')[0]; seen.add(id);
    if (id == 'gauge') near(body, [x - 8.8, x + 5.2, 6 - 1.24, 6 + 1.24, z - 1.24, z + 1.24]); // The pins look to the left. The plug lies flat and covers 5.2 mm of the pin
    else { near([body[0], body[1], body[4], body[5]], [x - 1.24, x + 1.24, z - 1.24, z + 1.24]); near([body[2]], [id == 'main' ? 13.1 : 2.5]); } // 5 + 8, and the black plastic under the pins is 2.5 mm high
    const end = box(sleeve.children[1]); if (id == 'main') assert.ok(end[2] < 8 && end[3] > 13, 'its metal pin goes into the socket'); else assert.ok(Math.max(end[1] - end[0], end[3] - end[2], end[5] - end[4]) < 2, 'its end is open');
  }
  assert.deepEqual([...seen].sort(), ['gauge', 'main', 'more', 'row'].filter(k => seen.has(k))); assert.ok(seen.has('gauge') && seen.has('main') && (seen.has('row') || seen.has('more')));
  // The flat picture shows all of the part, also what stands out over the edge
  const wide = structuredClone(TALL); wide.items.push({ is: 'box', at: [10, -12, 0], size: [10, 12, 8], color: '#999999' }); const was = pr.cast.main.p.m3; pr.cast.main.p.m3 = ['data', wide, 'wide'];
  try { const [x, , w] = makeSolder(d, r.plan).box; assert.ok(x <= mx - 12 - 4 + .1 && x + w >= mx + 60, `${x} is too far to the right`); } finally { pr.cast.main.p.m3 = was; }
});

test('a wire with one plug and one bare end has one plug', () => {
  const d = { id: 'bare', name: 'Bare', goal: 'One bare end.', board: 'plate', wire: 'thin', with: { main: { part: 'brain', beside: true, legs: { GND: 'GND', 2: 'SIG' } }, push: { part: 'leads', beside: true, legs: { a: 'SIG', b: 'GND' } } }, code: 'const byte SIG = 2;\nvoid setup() { pinMode(SIG, INPUT_PULLUP); }\nvoid loop() {}', stages: [{ name: 'Try', try: [{ t: 'Send', b: 'Copy.', copy: true }] }] };
  const pr = makeSolder(d, { cols: 12, rows: 10, place: { main: { off: [-90, 0] }, push: { off: [40, 0] } }, wires: { all: [] } }), at = scene(pr), W = pr.wires().filter(w => w.off); assert.ok(W.length);
  for (const w of W) { assert.match(w.plug, /^main\./); const l = at(w.id).children; assert.equal(l.length, 2, 'one plug and the cable'); near([box(l[0].children[0])[2]], [13.1]); }
});

test('beside a breadboard: the part is where its wires end', () => {
  assert.deepEqual(sideDir(FIT.gauge, 'S'), [-1, 0]); assert.deepEqual(sideDir(offPadsOf('gauge'), 'S'), [-1, 0]); assert.equal(sideDir(offPadsOf('brain'), 'GND'), null, 'its sockets look up');
  assert.deepEqual(sideDir({ side: 1, pin: { volts: 5, 2: { ma: 20 } }, pins: { 2: [0, 20] }, size: [60, 40] }, '2'), [-1, 0], 'on a board for solder, pin holds limits and no places');
  const d = { id: 'desk', name: 'Desk', goal: 'A gauge.', board: 'brain', stages: [{ name: 'First try' }], with: { gauge: { part: 'gauge', name: 'Gauge', legs: { GND: 'GND', VCC: '5V', S: 'SIG' } } }, code: 'const byte SIG = 2;\nvoid setup() { pinMode(SIG, INPUT); }\nvoid loop() {}' };
  const r = checkOne(d, false); assert.equal(r.wrong, undefined, String(r.wrong)); const pr = make(d, r.plan, d.code), at = scene(pr);
  for (const [id, o, size] of [['gauge', pr.cast.gauge, [30, 20]], ['brain', pr.main, [60, 40]]]) { const [x, y] = pr.moved(o), b = box(at(id)); near([b[0], b[1], b[4], b[5]], [x, x + size[0], y, y + size[1]]); }
});

test('the record and the model of a loose part must have each pin at the same place', () => {
  const fit = (pins, k = 'beside') => ({ [k]: { ...beside, pins } }), ok = beside.pins; assert.deepEqual(apart(METER, fit(ok)), []); assert.deepEqual(apart(TALL, { board: WIDE }), [], 'the model lies on its side');
  assert.deepEqual(apart(METER, fit({ ...ok, S: [1, 11.08] })), [], '1 mm away is still on the pin'); assert.match(apart(METER, fit({ ...ok, S: [1.1, 11.08] })).join('|'), /^beside\.pins: these pins are not where the 3D model has them: S \(1\.1 mm\)\. Then a plug hangs in the air beside its pin\. [^|]+$/);
  assert.match(apart(METER, fit({ GND: [0, 6], VCC: [0, 10.54], S: [3, 15.08] }, 'screen'))[0], /^screen\.pins: .*: S \(5 mm\), VCC \(2 mm\)\./, 'the worst one first'); // 3 and 4 make 5
  assert.match(apart(METER, fit({ ...ok, OUT: [0, 3] })).join('|'), /^pins: the 3D model has no pin with the name OUT, so Pinbin cannot compare its place with beside\.pins\. Use the same names in both$/);
  const five = Object.fromEntries(['A', 'B', 'C', 'D', 'E', 'F'].map((n, i) => [n, [0, i]])); assert.match(apart({ ...METER, pins: undefined }, fit(five)).join('|'), /^pins: .* the name A, B, C, D and 2 more, so/);
  // A record gives the second pin with the same name a number, and the model shows the name that stands on the board
  const two = { ...METER, pins: [...METER.pins, { name: 'GND', at: [30, 6, 0] }] }; assert.deepEqual(apart(two, fit({ ...ok, GND2: [30, 6] })), []); assert.match(apart(two, fit({ ...ok, GND2: [20, 6] }))[0], /GND2 \(10 mm\)/);
  const own = { ...METER, pins: [...METER.pins, { name: 'GND2', at: [30, 6, 0] }] }; assert.match(apart(own, fit({ ...ok, GND2: [0, 6] }))[0], /GND2 \(30 mm\)/, 'the model has this exact name, so the other GND does not count');
  assert.deepEqual(['GND2', 'GND_2', '3V3_2', '3V3', '5V', 'A2', 'GND'].map(nameOn), ['GND', 'GND', '3V3', '3V3', '5V', 'A2', 'GND']); assert.deepEqual(gapsOf(METER, { A2: [0, 0] }, lieOf(METER, {})), [['A2', null]]);
  for (const [d, f] of [[undefined, fit(ok)], [{ ready: 'led' }, fit(ok)], [METER, undefined], [METER, {}], [METER, { legs: [['a', 0, 0]], board: WIDE }], [METER, { beside: {} }]]) assert.deepEqual(apart(d, f), [], 'nothing to compare');
});

test('the planner leaves room for what stands out over the edge of a loose part', () => {
  const d = { id: 'room', name: 'Room', goal: 'Loose parts.', board: 'plate', wire: 'thin', with: { main: { part: 'brain', beside: true, legs: { GND: 'GND', '5V': '5V', 2: 'SIG' } }, gauge: { part: 'gauge', beside: true, legs: { GND: 'GND', VCC: '5V', S: 'SIG' } }, two: { part: 'twin', beside: true, legs: { GND: 'GND', VCC: '5V' } }, row: { part: 'pins', n: 4, edge: 'bottom', me: 'the row', legs: { 1: 'GND', 2: '5V', 3: 'SIG', 4: 'SIG' } }, more: { part: 'pins', n: 4, edge: 'top', me: 'the other row', legs: { 1: 'GND', 2: 'GND', 3: '5V', 4: '5V' } } },
    nets: { '5V': { job: 'power' } }, solder: [{ on: ['row'] }, { on: ['more'] }], code: 'const byte SIG = 2;\nvoid setup() { pinMode(SIG, INPUT); }\nvoid loop() {}', stages: [{ name: 'Try', try: [{ t: 'Send', b: 'Copy.', copy: true }] }] };
  const place = (o, n) => { const r = checkOne(d, false); assert.equal(r.wrong, undefined, String(r.wrong)); return r.plan.place; };
  const plain = place(); assert.deepEqual([plain.main, plain.gauge.size], [{ off: [-92, -20], size: [60, 40] }, [30, 20]]); // 40 / 2 + 12 + 60
  // Both get a plug 8 mm long: the board at its right side, as it lies on the desk, and the gauge at its left side and at the front
  const was = [TALL.items, METER.items]; TALL.items = [...was[0], { is: 'box', at: [10, 60, 0], size: [10, 8, 8], color: '#999999' }]; METER.items = [...was[1], { is: 'box', at: [-8, 2, 0], size: [8, 4, 3], color: '#999999' }, { is: 'box', at: [10, 20, 0], size: [4, 8, 3], color: '#999999' }];
  try {
    const p = place(); assert.deepEqual(p.main, { off: [-100, -20], size: [60, 40] }, '8 mm farther away, and its size is still that of the record');
    // Two times 8 + 30, and 12 between them: from -44 to 44. That reaches over the main board, whose back edge is at -20. 12 mm of space, 8 of the plug, and 20 of the gauge
    assert.deepEqual([p.gauge, p.two].map(q => q.off).sort((a, b) => a[0] - b[0]), [[-36, -60], [14, -60]]);
    assert.deepEqual([p.gauge.size, p.two.size], [[30, 20], [30, 20]]);
    // Now the plug of the board looks to the left and its other one to the back, and the gauge has one only at the back. On the desk, the left of the board is y 0 of its model, and its back is x 40
    TALL.items = [...was[0], { is: 'box', at: [10, -8, 0], size: [10, 8, 8], color: '#999999' }, { is: 'box', at: [40, 20, 0], size: [6, 10, 8], color: '#999999' }]; METER.items = [...was[1], { is: 'box', at: [10, -5, 0], size: [4, 5, 3], color: '#999999' }];
    const q = place(); assert.deepEqual(q.main.off, [-92, -17], 'a plug at the left costs no room at the right, and the middle of 6 + 40 mm is at 0'); // -23 + 6
    assert.deepEqual([q.gauge, q.two].map(o => o.off).sort((a, b) => a[0] - b[0]), [[-36, -55], [6, -55]]); // 30 + 12 + 30 is 72. The board is 46 mm deep, so -23 - 12 - 20
  } finally { [TALL.items, METER.items] = was; }
});
