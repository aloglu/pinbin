// The edges of the safety checks: a little less is a mistake, a little more is none. The mutation tests of 27 December 2026 found that no other test looked there.
// A person worked out each number from the invented parts in more-boards.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIT, ROW_AT, fitOf, plugAt, seatsOf, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { castOf, electric, make, needOf, powersOf } from '../../pinbin/static/js/engine/project.js';
import { clashes } from '../../pinbin/static/js/engine/clearance.js';
import { hole } from '../../pinbin/static/js/engine/drawing.js';
import { planner } from '../../pinbin/node/planner.js';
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
test('a lamp from 3.3 V to 5 V stays dark, and the other way around it lets too much through', () => {
  const lamp = (plus, minus) => said('FAR', d => { d.with.join = { part: 'lamp', name: 'Second lamp', legs: { plus, minus } }; }).filter(c => c[0] == 'stop').map(c => c[1]); assert.deepEqual(lamp('3V3', '5V'), ['Lamp 2 is the wrong way around']); assert.deepEqual(lamp('5V', '3V3'), ['Lamp 2 has no resistor']);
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
test('the planner sees a body that lies over the hole of a wire', () => {
  // A small extra body of 1 × 1 mm next to a hole that a wire uses. d: how many mm lie between them
  const plan = PLANS['HEAT slim'], bad = (id, k, d, y = 0) => { const p = plan.place[id], from = hole(ROW_AT[p.y] + p.x), at = hole(k); assert.equal(p.turn, 0); return other(id, { body: [...FIT[id].body, { x: at[0] - from[0] + .5 + d, y: at[1] - from[1] + y, w: 1, h: 1 }] }, () => { const n = { ...copy(M.HEAT), board: 'slim' }; return planner(needOf(n, n.code)).judge(copy(plan)).bad.filter(b => b[0] == 'covers' && b[1] == id && b[2] == (y ? 'path' : k)).length > 0; }); };
  const jump = plan.wires.find(w => w.k == 'mm').a, link = plan.wires.find(w => w.k == 'link'), mid = Math.abs(hole(link.b)[1] - hole(link.a)[1]) / 2;
  assert.deepEqual([bad('push', jump, 1.23), bad('push', jump, 1.25)], [true, false], 'the black end of a jumper wire'); assert.deepEqual([bad('slim', jump, 1.08), bad('slim', jump, 1.1)], [true, false], 'it may press a little against the main board');
  assert.deepEqual([bad('push', link.a, .39), bad('push', link.a, .41)], [true, false], 'the end of a short wire'); assert.equal(hole(link.a)[0], hole(link.b)[0]); assert.ok(mid > 1); const y = Math.sign(hole(link.b)[1] - hole(link.a)[1]) * mid; assert.deepEqual([bad('push', link.a, .61, y), bad('push', link.a, .63, y)], [true, false], 'the middle of a short wire');
});
test('what a supply can give: exactly enough is enough, and only its own parts count', () => {
  const at = spare => other('slim', { spare }, () => said('FAR').filter(c => /is not enough/.test(c[1])).map(c => [c[1].replaceAll('\u00a0', ' '), [...c[3]].sort().join()])); // 5 V: the distance sensor, 15 mA. 3.3 V: the heat sensor 2 mA, and the lamp (3.3 − 2) / 300 Ω = 4.3 mA over a pin
  assert.deepEqual(at({ '5V': 15, '3V3': 7 }), []); assert.deepEqual(at({ '5V': 14.9 }), [['The 5 V of the slim board is not enough', 'far']]); assert.deepEqual(at({ '3V3': 6 }), [['The 3.3 V of the slim board is not enough', 'hold,lamp,warm']], 'what the pins give comes from the 3.3 V too');
});
test('a part at the lowest or the highest volts that it can take', () => {
  const at = volts => other('far', { volts }, () => said('FAR').filter(c => /does not fit/.test(c[1])).map(c => [c[2].replaceAll('\u00a0', ' '), c[3]])); assert.deepEqual([at([5, 6]), at([4, 5]), at([5, 5])], [[], [], []]);
  const [[a, on]] = at([5.1, 6]), [[b]] = at([4.8, 4.8]); assert.match(a, /made for 5\.1 to 6 V\./); assert.deepEqual(on, ['far']); assert.match(b, /made for 4\.8 V\./);
});
test('only resistors lower the volts on a pin', () => {
  const direct = d => { d.with.far.legs.Echo = 'ECHO'; delete d.with.top; delete d.with.low; }; assert.deepEqual(titles(said('FAR', d => { direct(d); d.with.push = { part: 'push', name: 'Button', legs: { x: 'ECHO', y: 'GND' } }; }), /volts for pin|get too many/), ['Too many volts for pin D6'], 'a button to ground is open most of the time');
  // From Echo to the pin: 1000 Ω in one piece, or 300 + 300 Ω. The way with fewer Ω counts: 5 × 1800 / 2400 = 3.75 V. The order in the record does not matter
  const ways = { top: ['r1000', 'high', 'ECHO'], one: ['r300', 'high', 'mid'], two: ['r300', 'mid', 'ECHO'] }; for (const l of [['top', 'one', 'two'], ['one', 'two', 'top'], ['two', 'top', 'one']]) assert.deepEqual(titles(said('FAR', d => { delete d.with.top; for (const k of l) d.with[k] = { part: ways[k][0], name: k, legs: { 1: ways[k][1], 2: ways[k][2] } }; }), /volts for pin/), ['Too many volts for pin D6'], l.join());
});
test('a wire to a pin of the main board that nothing uses', () => {
  const d = { ...copy(M.LIGHT), board: 'slim' }, plan = copy(PLANS['LIGHT slim']), pr = make(d, copy(plan), d.code), used = new Set([...Object.values(pr.LEG), ...pr.wires().flatMap(w => [w.a, w.b])]), rows = k => [...(k[0] <= 'e' ? 'abcde' : 'fghij')].map(r => r + k.slice(1)), spare = k => rows(k).find(h => !used.has(h)), free = ['D7', 'D8', 'D9', 'D3', 'D4'].find(n => !Object.values(plan.pin).includes('U.' + n));
  const stops = p => make(d, p, d.code).checks().filter(c => c[0] == 'stop').map(c => c[1]); assert.deepEqual(stops(copy(plan)), []); const more = copy(plan); more.wires.push({ ...more.wires.find(w => w.net == 'LIGHT'), slot: 'more', k: 'link', a: spare(pr.LEG['slim.' + plan.pin.LIGHT.slice(2)]), b: spare(pr.LEG['slim.' + free]) }); assert.ok(stops(more).includes('Two connections touch'));
});
