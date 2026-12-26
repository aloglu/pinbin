// The edges of the safety checks: a little less is a mistake, a little more is none. The mutation tests of 27 December 2026 found that no other test looked there.
// A person worked out each number from the invented parts in more-boards.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIT, fitOf, plugAt, seatsOf, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { castOf, electric, make, powersOf } from '../../pinbin/static/js/engine/project.js';
import { clashes } from '../../pinbin/static/js/engine/clearance.js';
import { take } from '../../pinbin/static/js/records.js';
import * as M from './more-boards.mjs';

take({ version: 1, part: M.parts, buy: [], project: [], build: [], draft: [] }); takeFits();
const PLANS = JSON.parse(readFileSync(new URL('./more-boards.plans.json', import.meta.url), 'utf8')), copy = structuredClone, made = k => make({ ...copy(M[k]), board: 'slim' }, copy(PLANS[k + ' slim']), M[k].code);
const other = (id, change, f) => { const was = FIT[id]; FIT[id] = { ...was, ...change }; try { return f(); } finally { FIT[id] = was; } };
const steps = pr => pr.steps().flatMap(g => g[1]), beep = pr => steps(pr).find(s => s.t == 'Beep test from + to −'), plug = pr => steps(pr).find(s => /^Plug in the USB cable/.test(s.t));
const said = (k, f) => { const d = { ...copy(M[k]), board: 'slim' }; f?.(d); return electric({ data: d, cast: castOf(d), program: d.code, plan: { pin: { LIGHT: 'U.D1', TRIG: 'U.D2', ECHO: 'U.D6', HEAT: 'U.A0', BUTTON: 'U.D3' } }, wires: () => [], wiresOf: () => [], LEG: {}, loose: {} }); }, titles = (l, re) => l.filter(c => re.test(c[1])).map(c => c[1]);

test('how near a body may come to a hole', () => {
  // One body of 2 × 2 mm at 0, 0. Its right edge is at 1. The hole is d mm further to the right
  const near = (d, { w, seat, on = 'part' }) => clashes({ main: { id: 'board' }, bodies: () => [{ id: on, p: [0, 0], w: 1, h: 1 }], point: k => k == 'a1' ? [1 + d, 0] : k == 'L.GND' ? [0, 0] : [50, 50], seats: seat ? [['leg', 'a1']] : [], wires: () => w ? [{ id: 'wire', a: 'a1', b: 'L.GND', k: w }] : [] }).map(c => c.join(' '));
  const bad = on => [`${on} a1 wire`], ok = [];
  assert.deepEqual([near(1.23, { w: 'mm' }), near(1.25, { w: 'mm' })], [bad('part'), ok], 'a jumper wire: half of its black end is 1.24 mm wide. Its other end is a pin of a loose board, which is no hole');
  assert.deepEqual([near(1.08, { w: 'mm', on: 'board' }), near(1.1, { w: 'mm', on: 'board' })], [bad('board'), ok], 'it may press a little against the main board (TOUCH)'); assert.deepEqual(near(1.1, { w: 'mm' }), bad('part'), 'but not against another part');
  for (const on of ['part', 'board']) { assert.deepEqual([near(.39, { w: 'link', on }), near(.41, { w: 'link', on })], [bad(on), ok], 'a short wire'); assert.deepEqual([near(.29, { seat: 1, on }), near(.31, { seat: 1, on })], [[`${on} a1 leg`], ok], 'the leg of a part'); }
});
test('where the plug of a USB cable ends', () => {
  assert.deepEqual(plugAt({ socket: 'C' }, [0, 0]), [[-22, -6], [-22, 6]], 'the plug is 12 mm wide and 18 mm long, and starts 4 mm before the socket'); assert.deepEqual(plugAt({ socket: 'C' }, [3, 10]), [[-19, 4], [-19, 16]]);
});
test('each body of a board counts for its free holes', () => {
  const pins = body => seatsOf(fitOf({ ...M.slim(10), body: [...M.slim(10).body, ...body] }, 'x')).map(s => s[1].size); assert.deepEqual(pins([]), [10, 10]); assert.deepEqual(pins([{ x: 11.43, y: -2.54, w: 30, h: 2 }]), [10, 0], 'the second body lies over the free row at the back');
});
test('the supply with the volts of the pins comes first, also if the record names it last', () => {
  assert.deepEqual(powersOf({ volts: 3.3, hubs: { '5V': ['5V'], GND: ['GND'], '3V3': ['3V3'] } }), ['3V3', '5V']); assert.deepEqual(powersOf({ volts: 5, hubs: { '3V3': ['3V3'], '5V': ['5V'] } }), ['5V', '3V3']);
});
test('the beep test without a + line', () => {
  const pr = made('LIGHT'), used = pr.wires().flatMap(w => [w.a, w.b]); assert.ok(beep(pr).pts.every(k => !used.includes(k)), 'both holes stay free');
  const hubs = h => other('slim', { hubs: h }, () => { const p = made('LIGHT'); return beep(p); }); assert.equal(hubs({ GND: ['GND', 'GND2'] }), undefined, 'no pin gives power, so there is nothing to touch');
});
test('what the first step with power can show, on a board without a light', () => {
  const l = plug(made('LIGHT')); assert.deepEqual(l.res.map(r => r.slice(0, 2)), [['Heat or a smell', 'stop'], ['Nothing happens', 'ok']]); assert.match(l.res[0][2], /unplug/i); assert.doesNotMatch(l.b, /so look at/);
  other('pane', { shows: true }, () => { const s = plug(made('HEAT')); assert.deepEqual(s.res.map(r => r.slice(0, 2)), [['Heat or a smell', 'stop'], ['It lights up', 'ok'], ['It stays dark', 'stop']]); assert.match(s.b, /so look at the pane/); });
});
test('a lamp from 3.3 V to 5 V lets nothing through, and the other way around it does', () => {
  const lamp = (plus, minus) => said('FAR', d => { d.with.join = { part: 'lamp', name: 'Second lamp', legs: { plus, minus } }; }).filter(c => c[0] == 'stop').map(c => c[1]); assert.deepEqual(lamp('3V3', '5V'), []); assert.deepEqual(lamp('5V', '3V3'), ['Lamp 2 has no resistor']);
});
test('the gate of a transistor lets no volts through to a pin', () => {
  const via = way => other('push', { ways: [{ from: 'x', to: 'y', ...way }] }, () => titles(said('LIGHT', d => { d.with.push.legs = { x: '5V', y: 'BUTTON' }; }), /Too many volts/)); assert.deepEqual(via({ gate: 1 }), []); assert.deepEqual(via({}), ['Too many volts for pin D3']);
});
test('exactly the most volts after two resistors is no mistake', () => {
  const at = ohm => other('r1000', { ohm, ways: FIT.r1000.ways.map(w => ({ ...w, ohm })) }, () => titles(said('FAR'), /volts/)); // 5 × 1800 / (1800 + 700) = 3.6 V, and 3.6 V is the most
  assert.deepEqual(at(700), ['Pin D6 does not get too many volts']); assert.deepEqual(at(690), ['Too many volts for pin D6'], '5 × 1800 / 2490 = 3.61 V');
});
test('a part with the same volts as the pins notices their signal', () => {
  other('far', { volts: [3, 5.5], hears: undefined }, () => { const notice = v => titles(said('FAR', d => { d.with.far.legs.VCC = v; }), /notice/); assert.deepEqual(notice('3V3'), []); assert.deepEqual(notice('5V'), ['Does the distance sensor notice 3.3 V?']); });
});
