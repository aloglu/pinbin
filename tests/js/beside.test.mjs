// Parts that lie beside the breadboard on their own wires, such as a motor with a plug or a sensor that goes into water: the data, the plan, the steps and the checks. Every part here is invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P, PLAN } from '../../pinbin/static/js/engine/core.js';
import { MORE3 } from '../../pinbin/static/js/engine/models/boards.js';
import { FIT, sideDir, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { castOf, make, needOf } from '../../pinbin/static/js/engine/project.js';
import { take } from '../../pinbin/static/js/records.js';
import { checkOne } from '../../pinbin/node/agent.js';
import { wrongFit } from '../../pinbin/node/fit-data.js';
import { planner } from '../../pinbin/node/planner.js';
import * as E from './every-piece.mjs';

const src = [{ name: 'Sheet', url: 'https://maker.example/sheet', say: '' }], part = (id, name, fit, more = {}) => ({ id, rev: 1, owned: 9, type: 'Motors and switches', name, fit, src, ...more });
const TURNER = { job: 'Turner', me: 'the turner', needs: 5, volts: [4.5, 6], say: { M: 'brown wire', P: 'red wire', T: 'orange wire' }, gives: [], ways: [{ from: 'P', to: 'M', ma: 100, one: 1 }], put: 'It lies behind the breadboard.', beside: { size: [50, 12], pins: { M: [2, 5], P: [2, 7], T: [2, 9] }, high: [0, 1], wire: 'mm' } };
const DIP = { job: 'Water', me: 'the dip sensor', volts: [3, 5], gives: ['S'], ways: [{ from: 'VCC', to: 'GND', ma: 5, one: 1 }], beside: { size: [20, 60], pins: { GND: [8, 60], VCC: [10, 60], S: [12, 60] }, high: [2, -1] } };
const green = { ...E.parts.find(p => p.id == 'lamp'), id: 'lampg', name: 'Lamp, green' };
take({ version: 1, part: [...E.parts, part('turner', 'Turner', TURNER), part('dip', 'Dip sensor', DIP), green], buy: [], project: [], build: [], draft: [] }); takeFits();
const copy = structuredClone, change = (o, f) => { const c = copy(o); f(c); return c; }, step = (pr, t) => pr.steps().flatMap(g => g[1]).find(s => s.t == t);
const base = { id: 'one', name: 'One', goal: 'One thing.', board: 'main', stages: [{ name: 'First try' }] };
const TURN = { ...base, with: { arm: { part: 'turner', name: 'Turner', legs: { M: 'GND', P: '5V', T: 'ARM' } }, push: { part: 'push', name: 'Button', legs: { x: 'BUTTON', y: 'GND' } } }, code: '#include <Servo.h>\nconst byte ARM = 3;\nconst byte BUTTON = 4;\nServo s;\nvoid setup() {\n  pinMode(BUTTON, INPUT_PULLUP);\n  s.attach(ARM);\n}\nvoid loop() { s.write(digitalRead(BUTTON) ? 0 : 90); }\n' };
const plan = d => { const r = checkOne(d); assert.equal(r.wrong, undefined, String(r.wrong)); return make(d, r.plan, d.code); };

test('the data of a part beside the breadboard: what Pinbin takes, and each mistake is named', () => {
  const wrong = f => wrongFit('turner', change(TURNER, f)).join('\n');
  assert.equal(wrong(() => {}), ''); assert.equal(wrong(t => { delete t.beside.wire; }), '', 'without a word about the wires'); assert.equal(wrong(t => { Object.assign(t.beside, { at: [10, -60], room: [1, 1, 1, 1], slide: [0, 0, 0, 0] }); }), '');
  for (const [f, re] of [[t => { t.beside = 5; }, /beside must be a set/], [t => { t.beside.wire = 'ff'; }, /wire must be "mf" if the part has pins/], [t => { t.beside.pins['+'] = [2, 3]; }, /name of a pin has letters/], [t => { delete t.beside.size; }, /size must be/], [t => { delete t.beside.high; }, /high must be two heights/],
    [t => { t.beside.pins.M = [70, 5]; }, /pins must give the place/], [t => { t.beside.shows = {}; }, /shows is not a field/], [t => { t.legs = [['a', 0, 0]]; }, /leave out legs, body and like/], [t => { t.body = []; }, /leave out legs, body and like/], [t => { t.screen = copy(t.beside); }, /Use only one of board, screen and beside/], [t => { delete t.me; }, /me must name it/], [t => { delete t.job; }, /job must be/], [t => { t.ways[0].from = 'X'; }, /ways/]]) assert.match(wrong(f), re);
  takeFits(); // The questions keep the last fit that was right
});

test('each thing beside the breadboard has its own letter and its own place', () => {
  assert.deepEqual([FIT.turner.mark, FIT.turner.wire, FIT.turner.at, FIT.turner.legs], ['L', 'mm', [4, -36], [['M'], ['P'], ['T']]]); assert.equal(FIT.dip.wire, 'mf'); // −24 − 12
  const c = castOf({ ...TURN, with: { ...TURN.with, dip: { part: 'dip', legs: {} }, two: { part: 'turner', legs: {} } } });
  assert.deepEqual(['arm', 'dip', 'two', 'push'].map(k => c[k].f.mark), ['L', 'M', 'N', undefined]); assert.deepEqual(['arm', 'dip', 'two'].map(k => c[k].f.at), [[4, -36], [64, -84], [94, -36]]); // 4 + 50 + 4 + 6, and 64 + 20 + 4 + 6
  assert.equal(FIT.turner.mark, 'L', 'the record itself stays as it is'); assert.deepEqual(castOf({ ...TURN, with: { dip: { part: 'dip', legs: {} } } }).dip.f.at, [4, -84]);
  const pane = castOf({ ...TURN, with: { pane: { part: 'pane', legs: {} }, arm: TURN.with.arm } }); assert.deepEqual([pane.pane.f.at, pane.arm.f.at, pane.arm.f.mark], [[2, -54], [88, -36], 'M']); // Next to the screen: 2 + 80 + 0 + 6
});

test('a motor with a plug: each of its wires has an end, and none of them lies over it', () => {
  const pr = plan(TURN), W = pr.wires(), of = n => W.find(w => w.id.endsWith(n)); assert.deepEqual(pr.checks().filter(c => c[0] == 'stop'), []);
  assert.deepEqual([of('L.M').t, of('L.T').t, of('L.T').A, of('L.T').k], ['Turner ground', 'Turner, orange wire', 'the orange wire of the turner', 'mm']); assert.match(of('L.T').b, /^U\.\w+$/); assert.equal(of('L.T').b, pr.plan.pin.ARM); assert.match(of('L.P').b, /^[tb]p/); assert.match(of('L.M').b, /^[tb]n/);
  const put = step(pr, 'Turner'); assert.equal(put.b, 'It lies behind the breadboard.'); assert.equal(pr.steps().find(g => g[1].some(s => s.t == 'Turner'))[0], 'Push in the parts'); assert.deepEqual(pr.loose, { U: 'main', L: 'arm' });
  const [x, y] = pr.moved(pr.cast.arm), over = w => { const [a, b] = [pr.point(w.a), pr.point(w.b)]; return Array.from({ length: 101 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 100, a[1] + (b[1] - a[1]) * i / 100]).some(([p, q]) => p > x + 4 && p < x + 46 && q > y + 4 && q < y + 8); }; assert.deepEqual(W.filter(w => w.k != 'link' && over(w)).map(w => w.id), []);
  assert.equal(planner(needOf(TURN, TURN.code)).judge(copy(pr.plan)).hand.length, 0);
  assert.deepEqual(needOf(TURN, TURN.code).things({ L: [10, 0] }), [{ id: 'arm', x: 41, y: -30, w: 23, h: 6 }], 'without the 4 mm at the left, where its pins are'); // 4 + 10 + (50 + 4) / 2 and −36 + 12 / 2
  const far = { ...needOf(TURN, TURN.code), things: () => [{ id: 'arm', x: 40, y: -20, w: 300, h: 1 }] }; assert.ok(planner(far).judge(copy(pr.plan)).hand.length >= 3, 'a wire over a thing counts against a layout');
});

test('a thing beside the breadboard can end at a part, and not only at the main board', () => {
  const d = { ...base, with: { dip: { part: 'dip', name: 'Dip sensor', legs: { GND: 'GND', VCC: '5V', S: 'high' } }, top: { part: 'r1000', name: '1 kΩ resistor', legs: { 1: 'high', 2: 'WET' } }, low: { part: 'r10000', name: '10 kΩ resistor', legs: { 1: 'WET', 2: 'GND' } } }, code: 'const byte WET = A0;\nvoid setup() {}\nvoid loop() { analogRead(WET); }\n' };
  const pr = plan(d), w = pr.wires().find(w => w.slot == 'L.S'); assert.equal(w.k, 'mf'); assert.match(w.b, /^[a-j]\d+$/, 'it ends in a hole'); assert.deepEqual(pr.checks().filter(c => c[0] == 'stop'), []);
  // The pin also has a part in the breadboard. A socket of the main board holds one wire, so the thing goes to that part
  const both = { ...d, with: { dip: { ...d.with.dip, legs: { ...d.with.dip.legs, S: 'WET' } }, low: d.with.low } }, q = plan(both), at = q.wires().filter(w => w.b == q.plan.pin.WET || w.a == q.plan.pin.WET); assert.equal(at.length, 1); assert.match(q.wires().find(w => w.slot == 'L.S').b, /^[a-j]\d+$/);
});

test('Pinbin refuses what it cannot plan, and asks for missing numbers', () => {
  const four = { ...TURN, with: { ...TURN.with, b: { part: 'dip', legs: { GND: 'GND', VCC: '5V', S: 'B1' } }, c: { part: 'dip', legs: { GND: 'GND', VCC: '5V', S: 'C1' } }, d: { part: 'dip', legs: { GND: 'GND', VCC: '5V', S: 'D1' } } } }; assert.match(checkOne(four).wrong.join(), /only three things can lie beside/);
  assert.match(checkOne(change(TURN, d => { d.with.arm.stage = 1; d.stages.push({ name: 'Then', last: 'Look.' }); })).wrong.join(), /must be there from the start/);
  const ways = FIT.turner.ways, pr = plan(TURN); FIT.turner.ways = []; try { assert.ok(make(TURN, pr.plan, TURN.code).checks().some(c => c[1] == 'Pinbin has no numbers for the turner')); } finally { FIT.turner.ways = ways; }
});

test('two lights of a different color have different names in the steps', () => {
  const two = { ...base, with: { r: { part: 'lamp', name: 'Red lamp', legs: { plus: 'a1', minus: 'GND' } }, g: { part: 'lampg', name: 'Green lamp', legs: { plus: 'b1', minus: 'GND' } }, x: { part: 'r300', name: 'Resistor 1', legs: { 1: 'ONE', 2: 'a1' } }, y: { part: 'r300', name: 'Resistor 2', legs: { 1: 'TWO', 2: 'b1' } } }, code: 'const byte ONE = 3;\nconst byte TWO = 4;\nvoid setup() {\n  pinMode(ONE, OUTPUT);\n  pinMode(TWO, OUTPUT);\n}\nvoid loop() { digitalWrite(ONE, HIGH); digitalWrite(TWO, HIGH); }\n' };
  const c = castOf(two); assert.deepEqual([c.r.me, c.g.me], ['the red lamp', 'the green lamp']); assert.equal(castOf({ ...two, with: { r: two.with.r } }).r.me, 'the lamp', 'one alone keeps its short name'); assert.equal(castOf(change(two, d => { d.with.g.me = 'the go light'; })).g.me, 'the go light');
  const l = plan(two).steps().flatMap(g => g[1]).map(s => s.t); assert.ok(l.includes('Test the red lamp') && l.includes('Test the green lamp'));
});

test('a text of a result that is too long is named, with its length', () => {
  const at = (a, b) => checkOne(change(TURN, d => { d.stages[0].try = [{ t: 'Press it', b: 'Press.', res: [[a, 'ok', b]] }]; })).wrong?.join(); assert.match(at('Works', 'x'.repeat(91)), /try, “Press it”: res must be a list.*This one has 91: “x+”$/); assert.match(at('y'.repeat(31), 'Good.'), /This one has 31: “y+”$/); assert.doesNotMatch(at('', 'Good.'), /This one has/); assert.equal(at('y'.repeat(30), 'x'.repeat(90)), undefined);
});

test('a pin-to-socket wire in 3D puts a metal pin only on its pin end, and lies flat along an edge', () => {
  const d = { ...base, id: 'dip3d', with: { dip: { part: 'dip', name: 'Dip sensor', legs: { GND: 'GND', VCC: '5V', S: 'WET' } }, arm: { part: 'turner', name: 'Turner', legs: { M: 'GND', P: '5V', T: 'ARM' } }, push: { part: 'push', name: 'Button', legs: { x: 'BTN', y: 'GND' } } }, code: '#include <Servo.h>\nconst byte WET = A0;\nconst byte ARM = 3;\nconst byte BTN = 4;\nServo s;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); s.attach(ARM); }\nvoid loop() { analogRead(WET); s.write(digitalRead(BTN) ? 0 : 90); }\n' };
  const pr = plan(d); PLAN.dip3d = pr;
  assert.deepEqual(sideDir(FIT.dip, 'GND'), [0, 1]); assert.deepEqual(sideDir(FIT.turner, 'M'), [-1, 0]); assert.equal(sideDir(FIT.main, 'GND'), null);
  const g3 = () => ({ children: [], userData: {}, position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); }, copy(p) { Object.assign(this, p); } }, rotation: { x: 0, y: 0, z: 0, set() {} }, add(c) { this.children.push(c); return c; } });
  const stub = () => ({}), m3 = MORE3({ T: { Shape: class { absarc() {} closePath() {} } }, pi: Math.PI, std: stub, gold: stub, tin: stub, steel: stub, black: stub, epoxy: stub, pvc: stub, mesh: (g, geo, m, x, y, z) => { const o = { geo, x, y, z }; g.add(o); return o; }, group: (p, x = 0, y = 0, z = 0) => { const g = g3(); g.position.set(x, y, z); if (p) p.add(g); return g; }, round: stub, plate: stub, bx: (g, x, y, z, w, h, d) => { const o = { box: [w, h, d], x, y, z }; g.add(o); return o; }, cyl: stub, lathe: g => { const o = g3(); g.add(o); return o; }, tube: stub, cable: stub, print: stub, ink: stub, pinGeo: l => ({ pin: l }), TOP: 8.5, bread: () => ({ g: g3() }), lead: stub, resBody: stub, ledTop: stub, dropAll: stub });
  const scene = m3.project('dip3d'), walk = o => [o, ...(o.children || []).flatMap(walk)];
  for (const w of pr.wires().filter(w => w.k != 'link')) {
    const o = scene.it.find(x => x.userData.id == w.id), pins = walk(o).filter(c => c.geo?.pin).length;
    assert.equal(pins, w.k == 'mf' ? 1 : 2, `${w.id} (${w.k})`);
    if (w.a.startsWith('L.')) assert.ok(Math.abs(o.children[1].rotation.x - Math.PI / 2) < .01, 'front edge sleeve lies along +z');
    if (w.a.startsWith('M.')) assert.ok(Math.abs(o.children[1].rotation.z - Math.PI / 2) < .01, 'left edge sleeve lies along -x');
  }
  assert.ok(pr.wires().some(w => w.k == 'mf') && pr.wires().some(w => w.k == 'mm'));
  delete PLAN.dip3d;
});

test('external parts keep their places across permutations, renaming and a store round trip', () => {
  const screen = E.data.with.pane, probe = { part: 'dip', legs: { GND: 'GND', VCC: '5V', S: 'WET' } };
  const code = 'const byte WET = A0;\nvoid setup() {}\nvoid loop() { analogRead(WET); }';
  for (const [a, b, reverse] of [['screen', 'probe', false], ['zz', 'aa', true], ['xx', 'yy', true]]) {
    const d = { ...base, code, with: reverse ? { [b]: probe, [a]: screen } : { [a]: screen, [b]: probe } };
    const pr = plan(d);
    assert.equal(pr.cast[a].f.mark, 'L');
    assert.equal(pr.cast[b].f.mark, 'M');
    assert.ok(pr.plan.wires.some(w => w.a == 'M.S' && w.b == 'U.A0'));
    assert.ok(pr.plan.wires.some(w => w.a == 'L.SDA' && ['U.SDA', 'U.A1'].includes(w.b)));
    const saved = { ...d, plan: pr.plan, with: { [b]: probe, [a]: screen } };
    assert.deepEqual(checkOne(saved, true).steps, checkOne({ ...d, plan: pr.plan }, true).steps);
  }
});
