// Two half-size breadboards side by side: their holes, the wires that join their long lines, the plan and the words. The project is invented (MANY in more-boards.mjs): six plates that do not fit on one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BREADS, TWO, colsOf, hole, onRight } from '../../pinbin/static/js/engine/drawing.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { make, needOf } from '../../pinbin/static/js/engine/project.js';
import { take } from '../../pinbin/static/js/records.js';
import { checkOne } from '../../pinbin/node/agent.js';
import { planner } from '../../pinbin/node/planner.js';
import * as M from './more-boards.mjs';

take({ version: 1, part: M.parts, buy: [], project: [], build: [], draft: [] }); takeFits();
const PLANS = JSON.parse(readFileSync(new URL('./more-boards.plans.json', import.meta.url), 'utf8')), copy = structuredClone, near = (a, b) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < .001), `${a} is not ${b}`);
const plan = f => { const p = copy(PLANS['MANY slim']); f?.(p); return p; }, made = f => make(M.MANY, plan(f), M.MANY.code), steps = pr => pr.steps().flatMap(g => g[1]), stops = pr => pr.checks().filter(c => c[0] == 'stop').map(c => c[1]), S = planner(needOf(M.MANY, M.MANY.code)), bad = f => S.judge(plan(f)).bad.map(b => b[0]);

test('the holes of the right breadboard: one board is 84 mm wide, and column 1 is 5.17 mm from its edge', () => {
  near(hole('a105', TWO), [84 + 2.63 + 5 * 2.54, hole('a5')[1]]); near(hole('a5', TWO), hole('a5')); near(hole('tn101', TWO), [84 + 2.63 + 2.54, hole('tn1')[1]]);
  for (const k of ['a31', 'a100', 'a131', 'a0', 'tn6', 'tn106', 'tp31']) assert.throws(() => hole(k, TWO), /No such hole/, k); assert.throws(() => hole('a105'), /No such hole/); assert.throws(() => hole('a105', BREADS.full), /No such hole/);
  assert.deepEqual(['a101', 'tn130', 'a30', 'tp5', 'U.D104', 'U.104', 'L.S130', 'over tn'].map(onRight), [true, true, false, false, false, false, false, false], 'a pin can have any name');
  assert.equal(colsOf(BREADS.half).length, 30); assert.deepEqual([colsOf(TWO).length, colsOf(TWO)[29], colsOf(TWO)[30], colsOf(TWO).at(-1)], [60, 30, 101, 130]);
});
test('a part stands in one of them, never across both', () => {
  const at = (x, y = 7) => S.fits('plate1', { x, y, turn: 0, span: 0 }); assert.deepEqual([28, 29, 30, 99, 100, 101, 128, 129].map(x => at(x)), [true, false, false, false, false, true, true, false]);
  for (const bread of [1, 2]) { const n = needOf({ ...M.MANY, breads: bread }, M.MANY.code); assert.equal(planner(n).fits('plate1', { x: 101, y: 7, turn: 0, span: 0 }), bread == 2); }
});
test('the long lines of the two do not touch, so a wire joins each one that is needed', () => {
  const pr = made(), over = pr.wires().filter(w => w.slot.startsWith('over ')); assert.deepEqual(over.map(w => [w.t, w.net, w.k]), [['Ground for the right breadboard', 'GND', 'mm'], ['Power for the right breadboard', '3V3', 'mm']]);
  assert.equal(over[0].A, 'the − line at the back of the left breadboard'); assert.equal(over[0].B, 'the − line at the back of the right breadboard'); assert.deepEqual(stops(pr), []); assert.deepEqual(bad(), []);
  for (const slot of ['over tn', 'over tp']) { const drop = p => { p.wires = p.wires.filter(w => w.slot != slot); }; assert.ok(bad(drop).includes('not joined'), slot); assert.ok(stops(made(drop)).length, `without ${slot}, the page stops`); }
  // A plan that joins + of the left one with − of the right one
  const swap = p => { const w = p.wires.find(w => w.slot == 'over tn'); w.a = 'tp5'; if (p.wires.some(v => v != w && [v.a, v.b].includes('tp5'))) w.a = 'tp9'; }; assert.ok(bad(swap).includes('joins')); assert.ok(stops(made(swap)).length);
});
test('the planner brings ground and power to the right one only if something there needs it', () => {
  const L = { ...M.LIGHT, breads: 2 }, need = needOf(L, L.code), P = planner(need), one = PLANS['LIGHT slim'], pin = one.pin, lay = x => { const place = { ...copy(one.place), lamp: { x, y: 12, turn: 2, span: 0 }, hold: { x: x + 6, y: 5, turn: 0, span: 4 } }; return P.lay({ place, desk: {}, pin: { ...pin, GND0: 'U.GND', GND1: 'U.GND2' }, c: {}, side: 0, end: 0 }); };
  assert.ok(!lay(20).wires.some(w => w.slot.startsWith('over ')), 'all on the left'); const l = lay(110).wires, w = l.filter(w => w.slot.startsWith('over ')); assert.equal(w.length, 1, 'only ground, because nothing there needs power'); assert.equal(w[0].net, 'GND'); const n = k => +k.slice(2); assert.ok(n(w[0].a) <= 30 && n(w[0].b) > 100); assert.ok(l.some(w => w.slot.startsWith('in ')), 'and the main board feeds the left one');
  for (const w of l) if ((n(w.a) > 100 || +w.a.slice(1) > 100) != (n(w.b) > 100 || +w.b.slice(1) > 100)) assert.equal(w.k, 'mm', `${w.slot} goes across, so it is a jumper wire`);
});
test('a short bent wire from one to the other is wrong', () => assert.ok(bad(p => { p.wires.find(w => w.slot == 'over tn').k = 'link'; }).includes('too long')));
test('the words say which breadboard, with the printed number', () => {
  const pr = made(), all = JSON.stringify([steps(pr).map(s => [s.t, s.b, s.res]), pr.wires().map(w => [w.A, w.B, w.t, w.why]), pr.checks(), pr.help()]); assert.doesNotMatch(all, /\b[a-j]1[0-3]\d\b/, 'no number above 100'); assert.match(all, /\b[a-j]\d+ \(right\)/); assert.match(all, /\b[a-j]\d+ \(left\)/); assert.doesNotMatch(all, /(?:hole|into) [a-j]\d+(?!\d| \()/, 'no hole without its side');
  assert.equal(steps(pr)[1].t, 'Put the breadboards side by side'); assert.deepEqual(steps(pr)[1].on, ['bread', 'bread2']); const t = steps(pr).find(s => s.t == 'Test the long lines'); assert.match(t.b, /− line at the back of the left breadboard.*\+ line of the left breadboard, the − line of the right breadboard and the \+ line of the right breadboard/);
  assert.equal(pr.show('a105'), 'a5 (right)'); assert.equal(pr.show('j30'), 'j30 (left)'); assert.deepEqual(pr.needs.find(n => n[0] == 'bread'), ['bread', 2]); assert.deepEqual([pr.part.bread, pr.part.bread2], ['bread', 'bread']); assert.ok(pr.box[2] > 168, 'the picture shows both');
});
test('if everything fits on one, the project shows only one', () => {
  const pr = make({ ...M.LIGHT, breads: 2 }, copy(PLANS['LIGHT slim']), M.LIGHT.code), one = make(M.LIGHT, copy(PLANS['LIGHT slim']), M.LIGHT.code); assert.deepEqual(pr.needs, one.needs); assert.deepEqual(steps(pr).map(s => s.b), steps(one).map(s => s.b)); assert.equal(pr.part.bread2, undefined); assert.deepEqual(pr.box, one.box);
});
test('what the agent hears about breads', () => {
  const wrong = d => checkOne({ ...copy(M.LIGHT), plan: copy(PLANS['LIGHT slim']), ...d }).wrong; assert.match(wrong({ bread: 'long', breads: 2 }).join(), /breads: 2 is only for half-size breadboards/); assert.equal(wrong({ breads: 2 }), undefined); assert.equal(wrong({ breads: 1 }), undefined); assert.match(wrong({ with: { bread2: { part: 'push', legs: { x: 'BUTTON', y: 'GND' } } } }).join(), /bread2/);
});
