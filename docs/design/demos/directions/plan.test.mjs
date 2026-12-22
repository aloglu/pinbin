// node --test plan.test.mjs — the route planner: it must find each kind of mistake, and its own layout must have none.
import { readFileSync as r, existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const src = ['art.js', 'w-data.js', 'util.js', 'look.js', 'w-look.js', 'w-timer.js', 'w-route.js', 'w-need.js', 'w-plan.js'].map(f => r(new URL('./src/' + f, import.meta.url), 'utf8')).join('\n').replace('/*PROGRAM*/', '""');
globalThis.ST = { v: {}, side: 0 }; const { TIMER, planner, clashes } = new Function('document', 'window', src + ';return {TIMER,planner,clashes}')({ addEventListener() {} }, {});
const NET = { g1: 'GND', g2: 'GND', g3: 'GND', g4: 'GND', g5: 'GND', g6: 'GND', s1: 'SDA', s2: 'SCL', s3: 'KNOB_1', s4: 'KNOB_2', s7: 'BUTTON', s5: 'LIGHT', s6: 'BUZZER', p1: '5V', p3: '5V', p4: '5V' };
const need = TIMER.need(), P = planner(need), built = () => ({ place: structuredClone(TIMER.at), wires: TIMER.wires().map(w => ({ slot: w.id, net: NET[w.id], a: w.a, b: w.b, k: w.k, st: +/g6|s6|p4/.test(w.id) })) });
const wire = (id, o) => { const L = built(); Object.assign(L.wires.find(w => w.slot == id), o); return P.judge(L); }, part = (id, o) => { const L = built(); Object.assign(L.place[id], o); return P.judge(L); }, kinds = J => J.bad.map(b => b[0]);

test('the layout on the desk has no mistake, and both checks agree', () => { assert.deepEqual(P.judge(built()).bad, []); assert.deepEqual(clashes(TIMER), []); });
test('it finds each kind of mistake', () => {
  assert.ok(wire('p1', { b: 'tp5' }).bad.some(b => b[0] == 'covers' && b[1] == 'g3' && b[2] == 'tp5' && b[3] == 'p1'), 'the mistake that the owner found: a wire has to go under another one');
  assert.ok(kinds(wire('g3', { b: 'tn1' })).includes('same place'), 'two wires in one hole');
  assert.ok(kinds(wire('g3', { b: 'tp5' })).includes('joins'), 'ground touches the + line');
  assert.ok(kinds(wire('s3', { a: 'j7' })).includes('no pin'), 'a wire next to its strip'); assert.ok(kinds(wire('g3', { a: 'j7' })).includes('not joined')); assert.ok(kinds(wire('s3', { b: 'U.7' })).includes('no pin'), 'a pin that cannot notice the knob');
  assert.ok(kinds(wire('s7', { a: 'a4' })).includes('joins'), 'a leg that must stay alone'); assert.ok(kinds(wire('g6', { a: 'c29' })).includes('covers'), 'under the transistor');
  assert.ok(kinds(wire('g5', { b: 'tn29' })).some(k => /covers|cross|same place/.test(k)), 'a flat wire across others'); assert.ok(kinds(wire('g5', { a: 'j19', b: 'bn5' })).includes('too long'));
  assert.ok(kinds(part('led', { x: 10, y: 6 })).includes('too close'), 'a part inside another part'); assert.ok(kinds(part('buzz', { x: 26 })).length > 0);
});
test('it knows which wire hangs over a hole that a later wire needs', () => { assert.deepEqual(P.judge(built()).late, [['s5', 'p3']]); });
test('it orders the wires safely: ground, then signals, then power, and the sound after that', () => {
  const o = P.judge(built()).order, s = o.map(i => (/g6|s6|p4/.test(i) ? 3 : 0) + 'gsp'.indexOf(i[0])); assert.deepEqual(s, [...s].sort((a, b) => a - b));
});
test('a short search finds a layout without a mistake, the same one each time', () => {
  const go = () => P.search({ seed: 3, runs: 1, steps: 6000 }), a = go(), b = go(); assert.deepEqual(a.wires, b.wires); assert.deepEqual(a.judge.bad, []); assert.ok(a.judge.crossings < P.judge(built()).crossings);
});

const file = new URL('./src/plan-timer.json', import.meta.url);
test('the saved plan is right', { skip: !existsSync(file) }, () => {
  const L = JSON.parse(r(file, 'utf8')), J = P.judge(L); assert.deepEqual(J.bad, []); assert.deepEqual(J.late, []); assert.deepEqual(J.hand, []); assert.deepEqual(J.order, L.order); assert.ok(J.crossings <= L.crossings, J.crossings + ' crossings');
  // Follow the electricity with other code than the planner: strips, wires and legs, from each pin to each leg.
  const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]), join = (a, b) => { up[f(a)] = f(b); }, rows = 'jihgf__edcba', strip = k => k[1] == '.' ? k : /^[tb][np]/.test(k) ? k.slice(0, 2) : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1);
  for (const w of L.wires) join(strip(w.a), strip(w.b)); for (const k of ['U.GND2', 'U.GND3']) join('U.GND', k); join('U.SDA', 'U.A4'); join('U.SCL', 'U.A5');
  const leg = (id, n) => { const p = L.place[id], [, x, y] = need.parts[id].legs(p.span).find(l => l[0] == n), t = [[x, y], [-y, x], [-x, -y], [y, -x]][p.turn]; return f(strip(rows[p.y + t[1] - 3] + (p.x + t[0]))); }, pin = L.pin;
  const nets = [[f('U.GND'), f('L.GND'), leg('ec11', 'C'), leg('btn', 'q'), leg('led', 'minus'), leg('npn', 'E')], [f('U.5V'), f('L.VCC'), leg('buzz', 'plus')], [f('U.SDA'), f('L.SDA')], [f('U.SCL'), f('L.SCL')], [f(pin.KNOB_1), leg('ec11', 'B')], [f(pin.KNOB_2), leg('ec11', 'A')], [f(pin.BUTTON), leg('btn', 'r')], [f(pin.LIGHT), leg('r220', '1')], [leg('r220', '2'), leg('led', 'plus')], [f(pin.BUZZER), leg('r1000', '1')], [leg('r1000', '2'), leg('npn', 'B')], [leg('npn', 'C'), leg('buzz', 'minus')], ...[['ec11', 's1'], ['ec11', 's2'], ['btn', 'p'], ['btn', 's']].map(l => [leg(...l)])];
  nets.forEach((n, i) => assert.equal(new Set(n).size, 1, 'connection ' + i)); assert.equal(new Set(nets.map(n => n[0])).size, nets.length, 'no two connections touch'); assert.deepEqual([pin.KNOB_1, pin.KNOB_2].sort(), ['U.2', 'U.3']);
});
