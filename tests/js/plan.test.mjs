// The planner of layouts: it must find each kind of mistake, and its own layout must have none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { betterLayout, planner } from '../../pinbin/node/planner.js';
import { clashes } from '../../pinbin/static/js/engine/clearance.js';
import { P as PARTS, PLAN } from '../../pinbin/static/js/engine/core.js';
import { FIT, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { make, needOf } from '../../pinbin/static/js/engine/project.js';
import { take } from '../../pinbin/static/js/records.js';
import { sample, text } from './load.mjs';

const records = sample(); take(records); takeFits();
const project = id => { const d = records.project.find(p => p.id == id); return { data: d, plan: d.plan, code: d.code }; };
for (const { id } of records.project.filter(p => p.board == 'uno')) { const p = project(id); PLAN[id] = make(p.data, p.plan, p.code); }
const TIMER = PLAN.timer, PLANNED = JSON.parse(readFileSync(new URL('./knob_timer.planned.json', import.meta.url), 'utf8')); // A layout that the planner made, with other places than the one in the example
const NET = { g1: 'GND', g2: 'GND', g3: 'GND', g4: 'GND', g5: 'GND', g6: 'GND', s1: 'SDA', s2: 'SCL', s3: 'KNOB_1', s4: 'KNOB_2', s7: 'BUTTON', s5: 'LIGHT', s6: 'BUZZER', p1: '5V', p3: '5V', p4: '5V' };
const need = TIMER.need, P = planner(need), built = () => ({ place: structuredClone(TIMER.plan.place), wires: TIMER.wires().map(w => ({ slot: w.id, net: NET[w.id], a: w.a, b: w.b, k: w.k, st: +/g6|s6|p4/.test(w.id) })) });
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

test('the saved plan is right', () => {
  const L = PLANNED, J = P.judge(L); assert.deepEqual(J.bad, []); assert.deepEqual(J.late, []); assert.deepEqual(J.hand, []); assert.deepEqual(J.order, L.order); assert.ok(J.crossings <= L.crossings, J.crossings + ' crossings');
  // Follow the electricity with other code than the planner: strips, wires and legs, from each pin to each leg.
  const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]), join = (a, b) => { up[f(a)] = f(b); }, rows = 'jihgf__edcba', strip = k => k[1] == '.' ? k : /^[tb][np]/.test(k) ? k.slice(0, 2) : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1);
  for (const w of L.wires) join(strip(w.a), strip(w.b)); for (const k of ['U.GND2', 'U.GND3']) join('U.GND', k); join('U.SDA', 'U.A4'); join('U.SCL', 'U.A5');
  const leg = (id, n) => { const p = L.place[id], [, x, y] = need.parts[id].legs.map(l => l.map(v => v === 'n' ? p.span : v)).find(l => l[0] == n), t = [[x, y], [-y, x], [-x, -y], [y, -x]][p.turn]; return f(strip(rows[p.y + t[1] - 3] + (p.x + t[0]))); }, pin = L.pin;
  const nets = [[f('U.GND'), f('L.GND'), leg('ec11', 'C'), leg('btn', 'q'), leg('led', 'minus'), leg('npn', 'E')], [f('U.5V'), f('L.VCC'), leg('buzz', 'plus')], [f('U.SDA'), f('L.SDA')], [f('U.SCL'), f('L.SCL')], [f(pin.KNOB_1), leg('ec11', 'B')], [f(pin.KNOB_2), leg('ec11', 'A')], [f(pin.BUTTON), leg('btn', 'r')], [f(pin.LIGHT), leg('r220', '1')], [leg('r220', '2'), leg('led', 'plus')], [f(pin.BUZZER), leg('r1000', '1')], [leg('r1000', '2'), leg('npn', 'B')], [leg('npn', 'C'), leg('buzz', 'minus')], ...[['ec11', 's1'], ['ec11', 's2'], ['btn', 'p'], ['btn', 's']].map(l => [leg(...l)])];
  nets.forEach((n, i) => assert.equal(new Set(n).size, 1, 'connection ' + i)); assert.equal(new Set(nets.map(n => n[0])).size, nets.length, 'no two connections touch'); assert.deepEqual([pin.KNOB_1, pin.KNOB_2].sort(), ['U.2', 'U.3']);
});

// ---- Any project: the same code must build it from data alone
const copy = structuredClone, night = project('night'), timer = project('timer'), stops = pr => pr.checks().filter(c => c[0] == 'stop').map(c => c[1]), flat = pr => pr.steps().flatMap(g => g[1]);
const broken = (p, f) => { const q = { data: copy(p.data), plan: copy(p.plan), code: p.code }; f(q); return make(q.data, q.plan, q.code); };
test('the general files name no project and hold no place of one', () => {
  const files = ['node/planner.js', ...readdirSync(new URL('../../pinbin/static/js/engine/', import.meta.url), { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'static/js/engine/' + f)]; assert.ok(files.length > 15);
  for (const f of files) assert.doesNotMatch(text(f), /TIMER|METER\b|[Tt]est meter|PLAN\.\w+|[Kk]nob timer|[Nn]ight light|'timer'|'night'|KNOB_1|SENSOR\b/, f);
});
test('the projects that work have no Stop', () => { for (const p of Object.values(PLAN)) { assert.deepEqual(stops(p), [], p.id); assert.ok(p.checks().some(c => c[1] == 'Plus and minus do not touch')); } });
test('the numbers for the electricity are right', () => { // Ohm's law, with the values from the makers' sheets
  const say = (p, t) => p.checks().find(c => c[1] == t)?.[2]; assert.match(say(PLAN.timer, 'The LED has a resistor'), /220.Ω, about 14 mA .* 20 mA/); assert.match(say(PLAN.timer, 'The buzzer does not load the pin'), /about 4 mA/); assert.match(say(PLAN.night, 'The LED has a resistor'), /about 13 mA/); assert.match(say(PLAN.night, 'Almost nothing goes through the light sensor'), /0\.5 mA/);
});
test('a dangerous project gets a Stop, whoever wrote it', () => {
  const has = (p, f, re) => { const s = stops(broken(p, f)); assert.ok(s.some(t => re.test(t)), `${re}: ${s}`); assert.ok(!broken(p, f).checks().some(c => c[1] == 'Plus and minus do not touch'), 'no comfort next to a Stop'); };
  has(night, q => { q.data.with.led.legs.plus = 'LIGHT'; }, /The LED has no resistor/); has(night, q => { q.data.with.r220.legs[2] = 'LIGHT'; q.data.with.led.legs.plus = 'LIGHT'; }, /The LED has no resistor/);
  has(night, q => { q.data.with.led.legs = { plus: '5V', minus: 'GND' }; }, /The LED has no resistor/); has(night, q => { q.data.with.btn.legs = { q: 'GND', r: '5V' }; }, /Plus can touch minus/);
  has(night, q => { q.data.with.ldr.legs[2] = 'GND'; }, /Plus can touch minus/); assert.throws(() => broken(night, q => { q.data.with.r10k.part = 'bread'; }), /does not say where its legs are/); has(night, q => { delete q.data.with.led.legs.minus; }, /LED has a leg without a wire/);
  has(timer, q => { q.data.with.buzz.legs = { plus: 'BUZZER', minus: 'GND' }; }, /The buzzer needs more than a pin can give/); has(timer, q => { q.data.with.npn.legs.B = 'BUZZER'; }, /The transistor has no resistor/);
  has(night, q => { q.code = q.code.replace('pinMode(BUTTON, INPUT_PULLUP)', 'pinMode(BUTTON, INPUT)'); }, /Pin 4 has nothing to rest on/); has(night, q => { q.code = q.code.replace(/\bBUTTON\b/g, 'KEY'); }, /goes nowhere/);
  has(night, q => { q.code = q.code.replace('pinMode(BUTTON, INPUT_PULLUP)', 'pinMode(BUTTON, OUTPUT)'); }, /Plus can touch minus/); // An output that a switch connects to ground
});
test('a layout that does not match the connections gets a Stop', () => {
  const W = (q, s) => q.plan.wires.find(w => w.slot == s), one = (p, f, re) => { const s = stops(broken(p, f)); assert.ok(s.some(t => re.test(t)), `${re}: ${s}`); };
  one(night, q => { W(q, 'led.minus').b = 'bp28'; }, /missing wire|connections touch/); one(night, q => { W(q, 'ldr.1').b = 'tn10'; }, /missing wire/); one(night, q => { W(q, 'BUTTON').b = 'U.5'; }, /missing wire/);
  one(timer, q => { [W(q, 'L.GND').a, W(q, 'L.VCC').a] = ['L.VCC', 'L.GND']; }, /connections touch/); one(night, q => { q.plan.wires = q.plan.wires.filter(w => w.slot != 'in bn'); q.plan.order = q.plan.wires.map(w => w.slot); }, /missing wire/);
  one(night, q => { q.plan.place.led.x = 21; q.plan.place.led.y = 6; }, /in the way of|connections touch/);
});
test('the words for a hole are true', () => { // Check each “behind the left leg” with other code than the generator
  const L = PLANNED, all = [PLAN.timer, PLAN.night, make(timer.data, L, timer.code)], rows = 'jihgfedcba'; let n = 0;
  for (const p of all) for (const w of p.wires()) for (const [k, t] of [[w.a, w.A], [w.b, w.B]]) {
    if (/^[tb][np]/.test(k)) { assert.equal(t, `the ${k[1] == 'n' ? '−' : '+'} line at the ${k[0] == 't' ? 'back' : 'front'}`); continue; } if (k[1] == '.') { assert.ok(t.startsWith(k.slice(2).replace(/^GND\d$/, 'GND') + ' on the ')); continue; }
    const m = /^hole (\w+), (behind|in front of) (?:the (.+? leg) of )?(.+)$/.exec(t); assert.ok(m, t); assert.equal(m[1], k); const o = Object.values(p.cast).find(o => o.me == m[4]), legs = Object.entries(p.LEG).filter(([l]) => l.startsWith(o.id + '.')), same = legs.filter(([, h]) => h.slice(1) == k.slice(1) && (h[0] <= 'e') == (k[0] <= 'e')); assert.equal(same.length, 1, t);
    assert.equal(rows.indexOf(k[0]) < rows.indexOf(same[0][1][0]), m[2] == 'behind', t); if (/left|middle|right/.test(m[3])) { const x = legs.filter(([, h]) => h[0] == same[0][1][0]).map(([, h]) => +h.slice(1)).sort((a, b) => a - b), at = x.indexOf(+k.slice(1)); assert.equal(m[3], (x.length == 2 ? ['left', 'right'] : ['left', 'middle', 'right'])[at] + ' leg', t); } n++;
  }
  assert.ok(n > 25); const t = flat(all[2]).find(s => s.t == 'Transistor'); assert.match(t.b, /flat side toward you/); assert.match(flat(all[2]).find(s => s.t == 'Knob').b, /to the back, into g27, g28 and g29/); assert.deepEqual(stops(all[2]), []);
});
test('the program gets the pins of the layout', () => {
  const L = PLANNED, t = make(timer.data, L, timer.code).program; for (const [n, v] of [['KNOB_1', '3'], ['KNOB_2', '2'], ['BUTTON', '4'], ['LIGHT', 'A3'], ['BUZZER', 'A1']]) assert.match(t, new RegExp(`const byte ${n}\\s*= ${v};`)); assert.equal(PLAN.timer.program.replace(/  \/\/ Pinbin adds this light test.*\n.*\n/, ''), timer.code, 'apart from the light test, the program on the desk stays as it is');
});
test('a third project, with two of the same part and a part that is only sizes', () => { // Nobody prepared this one. It lives only in this test.
  const code = 'const byte LEFT = 1; const byte RIGHT = 1; const byte RED = 1; const byte GREEN = 1; const byte RAIN = 1;\nvoid setup() { pinMode(LEFT, INPUT_PULLUP); pinMode(RIGHT, INPUT_PULLUP); pinMode(RAIN, INPUT_PULLUP); pinMode(RED, OUTPUT); pinMode(GREEN, OUTPUT); }';
  const data = { id: 'game', name: 'Fast fingers', state: 'Test', board: 'uno', program: 'x', goal: 'g', saved: 's', nets: {}, stages: [{ name: 'First try' }], with: { a: { part: 'btn', legs: { q: 'GND', r: 'LEFT' } }, b: { part: 'btn', legs: { q: 'GND', r: 'RIGHT' } }, l1: { part: 'ledr', legs: { plus: 'x1', minus: 'GND' } }, l2: { part: 'ledr', legs: { plus: 'x2', minus: 'GND' } }, r1: { part: 'r220', legs: { 1: 'RED', 2: 'x1' } }, r2: { part: 'r220', legs: { 1: 'GREEN', 2: 'x2' } }, t: { part: 'rain', legs: { 1: 'RAIN', 2: 'GND' } } } };
  PARTS.rain = { id: 'rain', name: 'Rain switch', what: '', care: '' }; FIT.rain = { legs: [['1', 0, 0], ['2', 1, 0]], body: [{ x: 1.27, y: 0, w: 6, h: 6 }], turns: [0, 1, 2, 3] };
  const plan = planner(needOf(data, code)).search({ seed: 2, runs: 1, steps: 9000 }); assert.deepEqual(plan.judge.bad, []); const p = make(data, { ...plan, order: plan.judge.order }, code), S = flat(p), t = S.map(s => s.t);
  assert.equal(new Set(t).size, t.length, t.join()); for (const n of ['Push button 1', 'Push button 2', 'Test the button 2', 'Red LED 1', 'Rain switch', 'Button 1 signal', 'Light 2 signal']) assert.ok(t.includes(n), n + ': ' + t); assert.match(p.wires().find(w => w.t == 'Button 2 signal').A, /button 2$/);
  assert.deepEqual(stops(p), []); assert.ok(p.checks().some(c => c[0] == 'check' && c[1] == 'Pinbin has no numbers for the rain switch'), 'a part without numbers is never a silent yes'); assert.equal(/.{0,80}(undefined|NaN)/.exec(JSON.stringify([S, p.checks(), p.help(), p.wires()]))?.[0], undefined);
  assert.match(S.find(s => /^Beep test from/.test(s.t)).b, /into 5V on the Arduino, next to 3\.3V\. Push another one into GND/); assert.ok(!S.some(s => /\+ line/.test(s.b)), 'no + line in this plan');
  for (const s of S) if (s.pts) assert.ok(s.pts.every(Boolean), s.t); assert.match(p.flat(null, [], '', null), /data-i="t"/);
});
test('a part that cannot fit anywhere stops cleanly instead of hanging', () => {
  const N = { ...need, parts: { ...need.parts, led: { ...need.parts.led, legs: [['plus', 0, 0], ['minus', 40, 0]] } } };
  assert.equal(planner(N).search({ seed: 1, runs: 1, steps: 10 }), null);
});

test('a layout with a blocked hole cannot displace a valid one, even with fewer crossings', () => {
  const blocked = { bad: [['covers', 'a', 'b']], score: 400 }, valid = { bad: [], score: 500 };
  assert.equal(betterLayout(blocked, valid), false);
  assert.equal(betterLayout(valid, blocked), true);
  assert.equal(betterLayout({ bad: [], score: 300 }, valid), true);
  assert.equal(betterLayout(valid, valid), false);
});
