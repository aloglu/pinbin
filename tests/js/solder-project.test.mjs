// A project on a board for solder, from its data to its page. The example is invented and stands in tests/projects/. The connections are written here again by hand, and do not come from the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLORS, P } from '../../pinbin/static/js/engine/core.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { softPath } from '../../pinbin/static/js/engine/solder.js';
import { isBoard, padsOf } from '../../pinbin/static/js/engine/solder-fit.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
import { SRC, takeSources } from '../../pinbin/static/js/engine/sources.js';
import { take } from '../../pinbin/static/js/records.js';
import { ST } from '../../pinbin/static/js/state.js';
import { sample } from './load.mjs';

const records = sample(); take({ draft: [], ...records }); takeFits();
const DATA = records.project.find(p => p.id == 'meter'), V = ['a', 'b'], copy = structuredClone, METER = makeSolder(DATA, DATA.plan), AT = METER.AT;
const as = (v, f) => { ST.v.meter = v; try { return f(); } finally { ST.v.meter = 'a'; } }, wires = v => as(v, () => METER.wires()), flat = pr => pr.steps().flatMap(([g, l]) => l.map(s => ({ ...s, g }))), stops = pr => pr.checks().filter(c => c[0] == 'stop');
const made = f => { const d = copy(DATA); f(d, d.plan); return makeSolder(d, d.plan); };
ST.v.meter = 'a';

// What must be connected, written from the names of the pins of the invented parts
const NETS = v => ({
  ground: ['main.GND', 'screen.GND', 'caphalf.2', 'r2.2', 'capscreen.2', 'big.minus', 'capsensor.2', 'sensor.GND', 'knob.GND', 'knob.GND2'], batMinus: ['batsock.minus', 'mainsock.minus'], batPlus: ['batsock.plus', 'switch.2'], switched: ['switch.3', 'mainsock.plus', 'r1.1'],
  half: ['r1.2', 'r2.1', 'caphalf.1', 'main.P2'], v33: ['main.3V3', 'screen.VCC', 'capscreen.1', 'big.plus', 'capsensor.1', 'sensor.VIN', ...(v == 'b' ? ['screen.RST'] : [])], data: ['main.P4', 'screen.DATA'], clock: ['main.P3', 'screen.CLK'],
  ...(v == 'a' ? { restart: ['main.P5', 'screen.RST'] } : {}), turnA: ['main.P8', 'knob.A'], turnB: ['main.P9', 'knob.B'], press: ['main.P7', 'knob.SW'], heat: ['main.P1', 'sensor.OUT'],
});
for (const v of V) test(`${v}: connections are right`, () => {
  const W = wires(v), up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]); W.forEach(w => up[f(w.a)] = f(w.b));
  const N = NETS(v), ids = Object.entries(N).map(([n, l]) => { assert.equal(new Set(l.map(f)).size, 1, n); return f(l[0]); }); assert.equal(new Set(ids).size, ids.length, 'two groups touch');
  const used = new Set(Object.values(N).flat()); for (const w of W) for (const k of [w.a, w.b]) assert.ok(used.has(k), k); assert.equal(W.length, Object.values(N).reduce((a, l) => a + l.length - 1, 0), 'no wire too many'); if (v == 'b') assert.ok(!used.has('main.P5')); assert.ok(!used.has('main.5V'));
});
for (const v of V) test(`${v}: solder points stay free and never get a third wire`, () => {
  const W = wires(v), c = {}; W.forEach(w => [w.a, w.b].forEach(k => c[k] = (c[k] || 0) + 1)); for (const k in c) assert.ok(c[k] <= 2, `${k} has ${c[k]}`);
  assert.match(W.map(w => w.id[0]).join(''), /^g+s+p+$/); const holes = Object.values(AT).map(String); assert.equal(new Set(holes).size, holes.length); for (const [x, y] of Object.values(AT)) assert.ok(x >= 1 && x <= 14 && y >= 1 && y <= 20);
  const seen = {}; // Every wire starts where solder already is, and its way starts there too
  W.forEach((w, i) => { const s = seen[w.net] ||= new Set([w.a]); assert.ok(s.has(w.a) && !s.has(w.b), w.id); s.add(w.b); const p = METER.path(w), [a, b] = [w.a, w.b].map(METER.mm); assert.ok(Math.hypot(p[0][0] - a[0], p[0][1] - a[1]) < .02 && Math.hypot(p.at(-1)[0] - b[0], p.at(-1)[1] - b[1]) < .02, w.id);
    for (const [x, z] of p) assert.ok(Math.abs(x) < 21 && Math.abs(z) < 30, w.id); for (const l of W.slice(i + 1)) for (const k of [l.a, l.b]) { if (k == w.a || k == w.b) continue; const [x, z] = METER.mm(k); assert.ok(Math.min(...p.map(q => Math.hypot(q[0] - x, q[1] - z))) > 1.2, `${w.id} covers ${k}, which ${l.id} still needs`); } });
});
// Measured here again with small steps along the wire, without the code that checks it in Pinbin
const walk = p => p.slice(1).flatMap((b, i) => { const a = p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05) || 1; return Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }), nearest = (p, q) => Math.min(...p.map(a => Math.hypot(a[0] - q[0], a[1] - q[1])));
test('every wire leaves every other point free, as planned and as drawn', () => {
  const size = [42, 60], posts = [[-18.2, -27.2], [18.2, -27.2], [-18.2, 27.2], [18.2, 27.2]]; // The invented board. A post is 4 mm wide with its nut
  for (const v of V) for (const w of DATA.plan.wires[v]) for (const [name, path] of [['plan', w.path], ['drawing', softPath(w.path)]]) { const l = walk(path);
    for (const k in AT) if (k != w.a && k != w.b) assert.ok(nearest(l, METER.mm(k)) >= .95 + .5 - .03, `${name} ${v}: ${w.a}-${w.b} lies on ${k}`); // A solder point is 1.9 mm wide and a wire 1 mm
    for (const [x, y] of l) assert.ok(Math.abs(x) <= size[0] / 2 - .5 && Math.abs(y) <= size[1] / 2 - .5, 'over the edge'); for (const q of posts) assert.ok(nearest(l, q) > 2 + .4, 'under a post'); }
});
test('the check finds each kind of mistake in the wires', () => {
  const change = f => { const l = copy(DATA.plan.wires.a); return new Set(METER.judge(f(l) || l).bad.map(b => b[0])); }, end = (l, k) => l.find(w => w.b == k), P = METER.mm;
  assert.ok(change(l => { l[0].path[0][0] += .5; }).has('misses')); assert.ok(change(l => { const w = end(l, 'screen.DATA'); w.path = [P(w.a), P('main.P9'), P(w.b)]; }).has('covers'));
  assert.ok(change(l => { l[0].path.splice(1, 0, [20.6, 0]); }).has('off the board')); assert.ok(change(l => { l[0].path.splice(1, 0, [18.2, 27.2]); }).has('off the board'));
  assert.ok(change(l => l.filter(w => w.b != 'capscreen.1')).has('not direct')); assert.ok(change(l => l.filter(w => w.b != 'screen.DATA')).has('not joined'));
  assert.ok(change(l => { l.push({ net: 'x', a: 'main.3V3', b: 'main.GND', path: [P('main.3V3'), P('main.GND')] }); }).has('joined by mistake')); assert.ok(change(l => { l.push({ net: 'x', a: 'main.5V', b: 'screen.VCC', path: [P('main.5V'), P('screen.VCC')] }); }).has('not in the plan'));
  assert.ok(change(l => { l.push({ net: 'GND', a: 'caphalf.2', b: 'big.minus', path: [P('caphalf.2'), P('big.minus')] }); }).has('too many wires'));
  for (const v of V) as(v, () => { const J = METER.judge(DATA.plan.wires[v]); assert.deepEqual(J.bad, []); assert.ok(J.crossings <= 10, `${v}: ${J.crossings}`); });
});
test('the variants differ in one wire', () => {
  const s = v => wires(v).map(w => [w.a, w.b].join()), d = (x, y) => s(x).filter(k => !s(y).includes(k)); assert.deepEqual(d('a', 'b'), ['main.P5,screen.RST']); const o = d('b', 'a'); assert.equal(o.length, 1); assert.match(o[0], /,screen\.RST$/); assert.equal(wires('b').find(w => w.b == 'screen.RST').net, '3V3');
  for (const x of METER.variants) as(x.id, () => { const ids = METER.wires().map(w => w.id); assert.ok(x.on.length == 1 && x.on.every(i => ids.includes(i)), x.id); });
});
test('a capacitor stands next to the part that names it, and its wires go straight there', () => {
  const D = (a, c) => Math.hypot(AT[a][0] - AT[c][0], AT[a][1] - AT[c][1]), caps = ['caphalf.1', 'capsensor.1', 'capscreen.1'], near = (c, l) => Math.min(...l.map(k => D(c, k))), x = k => 15 - AT[k][0], w = /beside the resistor pair, on the (left|right)$/.exec(METER.legSay('caphalf.1', 1))[1];
  for (const k of ['caphalf.1', 'caphalf.2']) for (const o of ['capscreen.1', 'capscreen.2']) assert.ok(w == 'left' ? x(k) < x(o) : x(k) > x(o)); assert.ok(near('caphalf.1', ['r1.1', 'r1.2', 'r2.1', 'r2.2']) < 3);
  for (const [me, l] of [['capsensor.1', ['sensor.VIN', 'sensor.GND']], ['capscreen.1', ['screen.VCC', 'screen.GND']]]) for (const c of caps) if (c != me) assert.ok(near(me, l) < near(c, l), `${me} and ${c}`);
  for (const v of V) { const W = wires(v).map(w => [w.a, w.b].sort().join()); for (const p of [['screen.VCC', 'capscreen.1'], ['capscreen.2', 'screen.GND'], ['capsensor.1', 'sensor.VIN'], ['capsensor.2', 'sensor.GND']]) assert.ok(W.includes(p.sort().join()), p.join()); }
});
test('the name of a leg is right from both sides', () => { // Left and right swap when the board lies on its face
  const x = (k, bk) => bk ? 15 - AT[k][0] : AT[k][0]; for (const bk of [0, 1]) { for (const id of ['caphalf', 'capsensor', 'capscreen']) for (const [k, o] of [['.1', '.2'], ['.2', '.1']].map(l => l.map(n => id + n))) { const w = /^the (left|right|upper|lower) leg/.exec(METER.legSay(k, bk))[1], dx = x(k, bk) - x(o, bk), dy = AT[k][1] - AT[o][1]; assert.equal(w, dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'upper' : 'lower', k); }
    const r = ['r1.1', 'r1.2', 'r2.1', 'r2.2'].sort((p, q) => x(p, bk) - x(q, bk)).map(k => METER.legSay(k, bk)); assert.deepEqual(r, ['the resistor leg at the left end', 'the second resistor leg from the left', 'the second resistor leg from the right', 'the resistor leg at the right end']); }
  assert.deepEqual(['switch.1', 'switch.2', 'switch.3', 'batsock.plus', 'main.P2', 'knob.GND2'].map(k => METER.legSay(k, 1)), ['the top leg of the switch', 'the middle leg of the switch', 'the bottom leg of the switch', 'plus of the battery socket', 'P2 of the main board', 'the second GND of the knob']);
});
// The steps for the small parts say which way the second leg goes
const second = pr => { let n = 0; for (const s of flat(pr).filter(s => /^Solder the parts/.test(s.g))) { const m = /(?:It|Minus) goes (\d) holes? (?:to the )?(up|down|left|right)|The other goes (\d) holes? (?:to the )?(up|down|left|right)|Next comes minus, in the hole (below|above|to the left|to the right)/.exec(s.b); if (!m || s.on.length > 1) continue; n++;
  const d = +(m[1] || m[3] || 1), w = m[2] || m[4] || { below: 'down', above: 'up', 'to the left': 'left', 'to the right': 'right' }[m[5]], [p, q] = pr.cast[s.on[0]].f.legs.map(l => pr.AT[`${s.on[0]}.${l[0]}`]); assert.deepEqual([q[0] - p[0], q[1] - p[1]], { up: [0, -d], down: [0, d], left: [-d, 0], right: [d, 0] }[w], s.t); } return n; };
test('the steps for the small parts say the right way for the second leg, also after a turn', () => {
  assert.equal(second(METER), 6); const S = flat(METER); assert.doesNotMatch(S.find(s => s.t == 'Sensor').b, /beside the sensor/, 'a part is not placed by its own place'); for (const s of S.filter(s => /^Solder the parts/.test(s.g))) assert.doesNotMatch(s.b, /capacitor (next to|beside)/, s.t);
  for (const turn of [0, 1, 2, 3]) assert.equal(second(made((d, p) => { for (const id of ['caphalf', 'big', 'batsock', 'mainsock']) p.place[id].turn = turn; })), 6, turn);
});
test('the words for a hole lead to that hole', () => { // Follow the count from a corner or part, as a person does
  const N = { first: 0, second: 1, third: 2, fourth: 3 }, spot = (k, bk, have) => METER.from(k, bk, have).say;
  for (const bk of [0, 1]) for (const k in AT) { const s = spot(k, bk, []), m = /^the (?:hole )?(?:(\d+) holes? (up|down))?(?: and )?(?:(\d+) holes? (left|right))? ?(?:from the )?(top|bottom) (left|right) corner hole$/.exec(s); assert.ok(m, s); const x = (m[6] == 'left' ? 1 : 14) + (m[3] ? +m[3] * (m[4] == 'left' ? -1 : 1) : 0), y = (m[5] == 'top' ? 1 : 20) + (m[1] ? +m[1] * (m[2] == 'up' ? -1 : 1) : 0); assert.deepEqual([bk ? 15 - x : x, y], AT[k], s); }
  const S = spot('main.P9', 1, ['rowlow']), m = /^the (\w+) hole from the (left|right) in the lower row$/.exec(S); assert.ok(m, S); assert.equal(m[2] == 'left' ? 2 + N[m[1]] : 7 - N[m[1]], 15 - AT['main.P9'][0]);
  assert.equal(spot('screen.CLK', 0, ['rowscreen']), 'the middle hole of the screen socket');
  for (const w of METER.wires()) for (const t of [w.A, w.B]) assert.doesNotMatch(t, /corner/, 'the back has better places to count from');
});
test('the program goes in before the USB test, and the knob gets a test before the battery', () => { for (const v of V) as(v, () => { const T = flat(METER).map(s => s.t), at = t => { const i = T.indexOf(t); assert.ok(i >= 0, t); return i; }, order = ['Put the program on the main board', 'Solder the plug to the main board', 'Plug in the USB cable', 'Try the knob', 'Unplug USB, then the screen', 'Battery in'].map(at); assert.deepEqual(order, [...order].sort((a, c) => a - c)); }); });
test('a variant has its own steps, checks, words and wires', () => {
  as('b', () => { const S = flat(METER), i = S.findIndex(s => /RST_PIN to -1/.test(s.b)); assert.ok(i > 0 && i < S.findIndex(s => /^Plug in the USB/.test(s.t))); assert.ok(S.some(s => s.t == 'RST at the screen')); assert.ok(METER.checks().some(c => c[1] == 'This variant needs a change in the program')); assert.match(METER.saved, /This is B\./); assert.equal(METER.wires().find(w => w.b == 'screen.RST').t, 'Keep RST at 3.3 V'); });
  const S = flat(METER); assert.ok(!S.some(s => /-1\b/.test(s.b) || s.t == 'RST at the screen')); assert.ok(!METER.checks().some(c => c[1] == 'This variant needs a change in the program')); assert.match(METER.saved, /This is A\./); assert.equal(METER.wires().find(w => w.b == 'screen.RST').t, 'Screen restart');
  for (const v of V) as(v, () => { assert.deepEqual(stops(METER), [], v); assert.ok(METER.checks().some(c => c[1] == 'Plus and minus do not touch')); });
});
test('a mistake in the wires gives Stop, and no comfort next to it', () => {
  const one = (f, re, title) => { const pr = made(f), C = pr.checks(); assert.equal(C[0][0], 'stop'); assert.ok(C.some(c => c[1] == title && re.test(c[2])), `${re}: ${C.filter(c => c[0] == 'stop').map(c => c[2])}`); assert.ok(!C.some(x => /^No wire covers|do not touch/.test(x[1]))); return pr; }, W = p => p.wires.a;
  one((d, p) => { const w = W(p).find(w => w.b == 'screen.DATA'); w.path = [w.path[0], METER.mm('main.P9'), w.path.at(-1)]; }, /“Screen, DATA” lies over P9 of the main board/, 'A wire lies over a point that you still need');
  one((d, p) => { p.wires.a = W(p).filter(w => w.b != 'screen.VCC'); }, /does not join what this project needs/, 'A wire of this plan is wrong');
  one(d => { d.with.main.legs.P8 = 'TURN_B'; d.with.main.legs.P9 = 'TURN_A'; }, /does not join/, 'A wire of this plan is wrong');
  assert.deepEqual(stops(METER), []);
});
test('a layout with a mistake is found, for every variant', () => {
  assert.deepEqual(METER.wrong(), []); const one = (f, re) => { const l = made(f).wrong(); assert.ok(l.some(t => re.test(t)), `${re}: ${l.join('; ')}`); };
  one((d, p) => { p.place.sensor.x = 19; }, /VIN of the sensor is outside the board/); one((d, p) => { p.place.big.y = 14; }, /are in the same hole/); one((d, p) => { p.place.switch.x = 6; p.place.switch.y = 12; }, /in the same hole/);
  one((d, p) => { p.place.rowscreen.x = 7; }, /RST of the screen has no socket under it/); one((d, p) => { p.place.rowscreen.y = 14; }, /the screen socket covers the hole of/);
  one((d, p) => { delete p.wires.b; }, /the layout has no wires for b/); one((d, p) => { p.wires.b = p.wires.b.filter(w => w.b != 'screen.RST'); }, /not joined: screen\.RST/); // The variant that nobody looks at now
  one((d, p) => { p.wires.a.find(w => w.b == 'capscreen.1').a = 'sensor.VIN'; }, /not direct: capscreen\.1, screen\.VCC/);
  assert.throws(() => made((d, p) => { delete p.place.knob; }), /no place for knob/);
});
test('words with places in them follow the layout', () => {
  const b = pr => flat(pr).find(s => s.t == 'Big capacitor').b, was = b(METER), now = b(made((d, p) => { p.place.big.y = 7; }))
  assert.notEqual(was, now); for (const t of [was, now]) assert.doesNotMatch(t, /[{}]|undefined/);
  assert.match(flat(METER).find(s => s.t == 'Battery measurement').b, /shared voltage with P2/);
  for (const [t, re] of [['{at nobody.1}', /nothing is called nobody\.1/], ['{pin NOTHING}', /no pin is connected to NOTHING/], ['{jump a b}', /nothing is called jump a b/]]) assert.throws(() => made(d => { d.about = t; }).saved, re);
  assert.match(made(d => { d.about = '{end main.P2} {next batsock.plus batsock.minus} {way r1.1 r1.2}'; }).saved, /^P2 of the main board \(the \w+ hole from the (left|right) in the upper row\) the hole below it 4 holes to the right$/);
});
test('a small project without a battery, sockets or variants', () => { // Nobody prepared this one. It lives only in this test
  const data = { id: 'small', name: 'Small', goal: 'A test.', board: 'pcb-a', with: { res: { part: 'r100000', legs: { 1: 'IN', 2: 'OUT' } }, cap: { part: 'c104', legs: { 1: 'OUT', 2: 'GND' } }, plug: { part: 'socket-a', legs: { plus: 'IN', minus: 'GND' } } }, nets: { IN: { job: 'power' } }, solder: [{ on: ['res'] }, { on: ['cap'] }, { on: ['plug'] }], stages: [{ name: 'Look', try: [{ t: 'Look at it', b: 'Look at the back.', side: 'back' }] }] };
  const mm = ([c, r]) => [(c - 7.5) * 2.54, (r - 10.5) * 2.54], plan = { place: { res: { x: 4, y: 4, turn: 0, span: 4 }, cap: { x: 9, y: 4, turn: 0, span: 2 }, plug: { x: 4, y: 8, turn: 0 } }, wires: { all: [{ net: 'GND', a: 'plug.minus', b: 'cap.2', path: [mm([4, 9]), mm([11, 9]), mm([11, 4])] }, { net: 'OUT', a: 'res.2', b: 'cap.1', path: [mm([8, 4]), mm([9, 4])] }, { net: 'IN', a: 'plug.plus', b: 'res.1', path: [mm([4, 8]), mm([4, 4])] }] } };
  const pr = makeSolder(data, plan), S = flat(pr); assert.deepEqual(pr.wrong(), []); assert.deepEqual(stops(pr), []); assert.equal(pr.variants, undefined); assert.equal(pr.saved, ''); assert.deepEqual(pr.help(), []); assert.equal(S[0].t, 'Keep USB away'); assert.ok(!S.some(s => /^Keep the battery|Pins next to|and ground$/.test(s.t)));
  assert.deepEqual(pr.wires().map(w => w.t), ['Capacitor 1', 'Capacitor 2', 'Resistor']); assert.match(pr.wires()[0].why, /^It joins minus of the socket and the left leg of the capacitor\.$/);
  assert.match(S.find(s => /^Resistor/.test(s.t)).b, /^Use the 100\s+kΩ resistor\. Its stripes are brown, black, black, orange, brown\. With four stripes: brown, black, yellow, gold\. One leg goes into the hole .* Either way around works\.$/); assert.equal(S.at(-1).under, true); assert.deepEqual(pr.needs, [['r100000', 1], ['c104', 1], ['socket-a', 1], ['pcb-a', 1]]);
});
test('Pinbin names the part that it does not know', () => {
  assert.ok(isBoard('pcb-a') && !isBoard('uno') && !isBoard('nobody')); assert.equal(padsOf('uno'), null); assert.ok(P.r220 && padsOf('r220').plain, 'every resistor sits the same way');
  assert.throws(() => made(d => { d.with.sensor.part = 'uno'; }), /does not know how uno sits/); assert.throws(() => made(d => { d.with.sensor.part = 'nobody'; }), /No record of nobody/); assert.throws(() => made(d => { d.wire = 'nobody'; }), /No record of nobody/);
});

test('a connection can have its own color, also in an old record with the British spelling', () => {
  const colorIn = (f, net) => as('a', () => made(d => { delete d.wiring; for (const v of d.variants) delete v.wiring; f(d.nets); }).wires().filter(w => w.net == net && !w.bare).map(w => w.c)), purple = '#7d43a8', nets = [...new Set(as('a', () => METER.wires()).filter(w => w.job == 's' && !w.bare).map(w => w.net))], net = nets[0];
  assert.ok(nets.length > 1); assert.ok(!colorIn(() => {}, net).includes(purple), 'without one, Pinbin chooses');
  for (const word of ['color', 'colour']) { const l = colorIn(n => { n[net] = { [word]: 'Purple' }; }, net); assert.ok(l.length); assert.ok(l.every(c => c == purple), word); }
  assert.ok(colorIn(n => { n[net] = { color: 'Purple' }; }, nets[1]).every(c => c != purple), 'the other connections keep theirs');
});

test('the sources of a project stay when the records change', () => {
  const want = ['Test plan of the meter', 'https://maker.example/meter', 'Invented for the tests']; assert.deepEqual([...SRC['meter/sheet']], want);
  takeSources(Object.values(P)); assert.deepEqual([...SRC['meter/sheet']], want); assert.deepEqual([...DATA.sources.sheet], want); assert.equal(DATA.sources.sheet.own, undefined, 'the data of the project did not change');
});

// ---- Every word that a person reads. A person compared each line of meter-texts.json with the layout: the side, the number of holes, the pin and the reason. If a text changes on purpose, change it there too
const WORDS = JSON.parse(readFileSync(new URL('meter-texts.json', import.meta.url))), plain = o => JSON.parse(JSON.stringify(o)), colorName = c => Object.keys(COLORS).find(n => COLORS[n] == c) || 'bare', lines = l => l.map(w => [w.id, colorName(w.c), w.t, w.A, w.B, w.why]);
test('every wire: its color, its name, both of its ends seen from the back, and its reason', () => {
  assert.deepEqual(lines(wires('a')), WORDS.wires); const had = new Set(WORDS.wires.map(String)); assert.deepEqual(lines(wires('b')).filter(w => !had.has(String(w))), WORDS.onlyB.wires); assert.deepEqual(wires('a').filter(w => w.bare).map(w => [w.id, w.c]), [['s-r1.2', '#c3c7ca']]);
});
test('every step: what to do, what lights up and what each result means', () => {
  const say = ([id, , t, A, B, why], first) => ({ t, b: `${first ? 'Turn the board over like a page. ' : ''}Solder one end to ${A}. The other goes to ${B}. ${why}`, on: [id], wire: id, why: first ? `First turn the board over like a page. Bend each wire as in the picture, so that it covers no point that you still need. ${why}` : why, under: true });
  const read = v => as(v, () => plain(METER.steps())).map(([g, l]) => [g, l.map(({ c, ...s }) => s)]), want = WORDS.steps.map(([g, l]) => [g, l.map((s, i) => typeof s == 'string' ? say(WORDS.wires.find(w => w[0] == s), g.startsWith('Ground') && !i) : { t: s[0], b: s[1], on: s[2], ...s[3] })]);
  assert.deepEqual(read('a'), want); const had = new Set(want.flatMap(g => g[1]).map(s => JSON.stringify(Object.entries(s).sort()))), fresh = read('b').flatMap(g => g[1]).filter(s => !s.wire && !had.has(JSON.stringify(Object.entries(s).sort()))); assert.deepEqual(fresh, WORDS.onlyB.steps.map(s => ({ t: s[0], b: s[1], on: s[2], ...s[3] })));
  for (const v of V) as(v, () => { const W = METER.wires(); for (const s of METER.steps().flatMap(g => g[1])) if (s.wire) assert.equal(s.c, W.find(w => w.id == s.wire).c); });
});
test('every check, every help text and the name of every leg from both sides', () => as('a', () => {
  assert.deepEqual(plain(METER.checks()), WORDS.checks); assert.deepEqual(plain(METER.help()), WORDS.help); assert.deepEqual(Object.keys(AT).map(k => [k, METER.show(k), METER.legSay(k, 0), METER.legSay(k, 1)]), WORDS.names); assert.equal(METER.show([3, 4]), '');
}));
test('what the project needs, and where its things are in the picture', () => {
  assert.deepEqual(Object.fromEntries(METER.needs), { r100000: 2, c104: 3, 'cap-big': 1, 'switch-a': 1, 'socket-a': 2, 'row-a': 1, 'sensor-a': 1, 'knob-a': 1, 'battery-a': 1, 'cap-a': 1, 'board-a': 1, 'post-a': 4, 'screen-a': 1, 'tape-a': 1, 'pcb-a': 1, 'wire-a': 1 });
  assert.deepEqual(METER.box, [-30, -34, 66, 68]); assert.deepEqual(METER.obj['row-a'], ['rowlow', 'rowup', 'rowscreen']); assert.deepEqual(METER.obj['pcb-a'], ['pcb-a']); assert.deepEqual(METER.obj['wire-a'], wires('a').filter(w => !w.bare).map(w => w.id)); assert.ok(Object.keys(METER.obj).includes('wire-a')); assert.equal(METER.part.rowup, 'row-a');
  const was = ST.side, k = 'switch.1', [x, y] = METER.mm(k); try { ST.side = 0; assert.deepEqual([METER.point(k), METER.seenFromBack()], [[x, y], false]); ST.side = 1; assert.deepEqual([METER.point(k), METER.seenFromBack()], [[6 - x, y], true]); } finally { ST.side = was; } // The picture goes from −30 to 36, so its middle is 3
});

// ---- Other layouts and other words
const noWords = d => { delete d.wiring; for (const n in d.nets) d.nets[n] = { job: d.nets[n].job }; for (const v of d.variants) delete v.wiring; };
test('without words and colors from the project, a wire is named after its end, and each connection gets its own color', () => {
  const W = made(noWords).wires(), sig = W.filter(w => w.job == 's' && !w.bare), nets = [...new Set(sig.map(w => w.net))]; assert.deepEqual(nets, ['HALF', 'DATA', 'CLK', 'RST', 'PRESS', 'TURN_A', 'TURN_B', 'HEAT']); assert.deepEqual(nets.map(n => [...new Set(sig.filter(w => w.net == n).map(w => colorName(w.c)))].join()), ['Blue', 'Yellow', 'Green', 'White', 'Brown', 'Orange', 'Purple', 'Gray']);
  assert.deepEqual([...new Set(W.filter(w => w.job != 's').map(w => w.job + colorName(w.c)))], ['gBlack', 'pRed']); const of = id => { const w = W.find(q => q.id == id); return [w.t, w.why]; }; assert.deepEqual(of('s-sensor.OUT'), ['Sensor, OUT', 'It joins P1 of the main board and OUT of the sensor.']); assert.deepEqual(of('p-switch.2')[0], 'Switch');
  assert.deepEqual(W.filter(w => /^Capacitor( |$)/.test(w.t)).map(w => w.t), W.filter(w => /^cap(half|sensor|screen)\./.test(w.b)).map((w, i) => `Capacitor ${i + 1}`), 'a plain part has no leg name, so the wires get numbers');
});
test('the names of plain legs come from their places', () => {
  const names = (f, ...l) => { const pr = made(f); return l.flatMap(k => [pr.legSay(k, 0), pr.legSay(k, 1)]); }; assert.deepEqual(names((d, p) => { p.place.r2 = { x: 2, y: 17, turn: 0, span: 4 }; }, 'r1.1', 'r2.2'), ['the left leg of the resistor', 'the right leg of the resistor', 'the right leg of the resistor', 'the left leg of the resistor'], 'two rows are not one line');
  assert.deepEqual(names((d, p) => { p.place.r1 = { x: 7, y: 12, turn: 0, span: 4 }; p.place.r2 = { x: 2, y: 12, turn: 0, span: 4 }; }, 'r1.1', 'r2.1'), ['the second resistor leg from the right', 'the second resistor leg from the left', 'the resistor leg at the left end', 'the resistor leg at the right end'], 'the line goes from left to right, in any order of the parts'); assert.deepEqual(names((d, p) => { p.place.r1 = { x: 2, y: 14, turn: 1, span: 4 }; p.place.r2 = { x: 7, y: 14, turn: 1, span: 4 }; }, 'r1.1', 'r1.2'), ['the upper leg of the resistor', 'the upper leg of the resistor', 'the lower leg of the resistor', 'the lower leg of the resistor']);
  const across = [1, 3].map(turn => names((d, p) => { p.place.switch = { x: 5, y: 3, turn }; }, 'switch.1', 'switch.2', 'switch.3')), one = made((d, p) => { p.place.switch = { x: 5, y: 3, turn: 1 }; }).AT; assert.ok(one['switch.1'][0] != one['switch.3'][0] && one['switch.1'][1] == one['switch.3'][1]); const L = s => `the ${s} leg of the switch`, [a, b] = one['switch.1'][0] < one['switch.3'][0] ? ['left', 'right'] : ['right', 'left'];
  assert.deepEqual(across, [[L(a), L(b), L('middle'), L('middle'), L(b), L(a)], [L(b), L(a), L('middle'), L('middle'), L(a), L(b)]]);
  assert.match(made(d => { d.with.capscreen.by = 'on the {side caphalf}'; }).legSay('capscreen.1', 1), /on the left$/); assert.match(made(d => { d.with.capscreen.for = 'on the {side caphalf}'; }).legSay('capscreen.1', 0), /on the right$/); assert.match(made(d => { d.with.caphalf.for = 'on the {side capscreen}'; }).legSay('caphalf.1', 0), /on the left$/);
  assert.deepEqual(Object.keys(METER.cast), ['r1', 'r2', 'caphalf', 'capsensor', 'capscreen', 'big', 'switch', 'batsock', 'mainsock', 'rowlow', 'rowup', 'rowscreen', 'sensor', 'knob', 'bat', 'cap', 'main', 'post', 'screen', 'tape'], 'first what you solder, then the rest from a to z'); assert.deepEqual(Object.keys(made(d => { d.with = Object.fromEntries(Object.entries(d.with).reverse()); }).cast), Object.keys(METER.cast), 'in any order of the data');
});
test('how a person finds a hole: the leg itself, a socket, or a count from the nearest thing', () => {
  const say = (k, bk, have, pr = METER) => pr.from(k, bk, have).say, wide = made((d, p) => { d.with.rowlow.n = 14; p.place.rowlow.x = 1; }), odd = made((d, p) => { d.with.rowlow.n = 13; p.place.rowlow.x = 1; }); assert.equal(say('r1.1', 0, ['r1']), 'the resistor leg at the left end'); assert.equal(say('r1.1', 0, []), 'the hole 8 holes up and 1 hole right from the bottom left corner hole'); assert.equal(say('main.P2', 0, ['rowup', 'main']), 'the second hole from the left in the upper row');
  const N = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh']; assert.deepEqual([...Array(14)].map((_, i) => say([i + 1, 19], 0, ['rowlow'], wide)), [...N.map(n => `the ${n} hole from the left in the lower row`), ...N.toReversed().map(n => `the ${n} hole from the right in the lower row`)]); assert.deepEqual([6, 7, 8].map(x => say([x, 19], 0, ['rowlow'], odd)), ['the sixth hole from the left in the lower row', 'the middle hole of the lower row', 'the sixth hole from the right in the lower row']);
  for (const [bk, l] of [[0, ['left', 'right']], [1, ['right', 'left']]]) { assert.equal(say([7, 14], bk, ['rowup']), `the hole 1 hole ${l[0]} from the ${l[0]} end of the upper row`); assert.equal(say([14, 14], bk, ['rowup']), `the hole 1 hole ${l[1]} from the ${l[1]} end of the upper row`); assert.deepEqual([[1, 1], [14, 1], [1, 20], [14, 20]].map(h => METER.from(h, bk, [])), [['top', 0], ['top', 1], ['bottom', 0], ['bottom', 1]].map(([v, i]) => ({ say: `the ${v} ${l[i]} corner hole` }))); }
  assert.equal(say([3, 13], 0, ['r1']), 'the hole 1 hole down and 1 hole right from the resistor leg at the left end');
});
test('{next …} and {way …} say the direction, near and far', () => {
  const say = t => made(d => { d.about = t; }).saved; assert.equal(say('{next batsock.plus batsock.minus}; {next batsock.minus batsock.plus}; {next r1.2 r2.1}; {next r2.1 r1.2}'), 'the hole below it; the hole above it; the hole to the right of it; the hole to the left of it');
  assert.equal(say('{next switch.1 switch.3}; {next switch.3 switch.1}; {next r1.1 r1.2}; {next r1.2 r1.1}'), 'the hole 2 holes down; the hole 2 holes up; the hole 4 holes to the right; the hole 4 holes to the left'); assert.equal(say('{way switch.1 switch.2}; {way switch.3 switch.1}; {way r1.1 r1.2}; {way r2.1 r1.2}'), '1 hole down; 2 holes up; 4 holes to the right; 1 hole to the left');
});
test('two long legs side by side need no wire of their own, and other points do', () => {
  const bare = f => made(f).wires().find(w => w.id == 's-r1.2').bare; assert.equal(bare(() => {}), 1); assert.equal(bare((d, p) => { p.place.r2.x = 8; }), undefined); assert.equal(bare((d, p) => { p.place.r2.x = 8; p.place.r2.y = 13; }), undefined, 'not across a corner'); // Two to the right and one down is also no neighbor
  const l = made((d, p) => { p.wires.a.find(w => w.b == 'r1.2').a = 'caphalf.1'; p.place.caphalf = { x: 6, y: 11, turn: 2, span: 2 }; }).wires().find(w => w.id == 's-r1.2'); assert.equal(l.bare, undefined, 'the leg of a small capacitor is too short');
  const board = padsOf('board-a'), was = board.legs, swap = (a, b) => was.map(q => q[0] == a ? [b, q[1], q[2]] : q[0] == b ? [a, q[1], q[2]] : q), count = () => /Count carefully/.test(made(() => {}).wires().find(w => w.id == 'p-sensor.VIN').why); assert.ok(count()); try { board.legs = swap('GND', 'P9'); assert.ok(!count(), 'ground is far away'); board.legs = swap('GND', 'P4'); assert.ok(!count()); board.legs = was.map(q => q[0] == 'GND' ? ['GND', 4, 4] : q); assert.ok(!count(), 'two holes to the right and one up'); } finally { board.legs = was; }
});
test('a part outside the board, on each side', () => {
  const out = (x, y) => made((d, p) => { Object.assign(p.place.capsensor, { x, y, turn: 0, span: 1 }); }).wrong().filter(t => /outside the board/.test(t)).length; assert.deepEqual([[1, 1], [13, 20], [0, 5], [-1, 5], [14, 5], [15, 5], [5, 0], [5, 21]].map(([x, y]) => out(x, y)), [0, 0, 1, 2, 1, 2, 2, 2]);
});
test('checks from the project stand in the order Stop, Check first, No problem found, and a wrong wire marks itself', () => {
  const C = made(d => { d.checks.reverse(); }).checks().map(c => c[0]); assert.equal(C.join(' '), 'check check check check none none none none none none none'); const pr = made((d, p) => { const w = p.wires.a.find(w => w.b == 'screen.DATA'); w.path = [METER.mm(w.a), METER.mm('main.P9'), METER.mm(w.b)]; d.checks.unshift(['none', 'x', 'y', []]); }), l = pr.checks(); assert.equal(l[0][0], 'stop'); assert.deepEqual(l.filter(c => c[0] == 'stop')[0][3], ['s-screen.DATA']); assert.ok(l.findIndex(c => c[1] == 'x') > l.findLastIndex(c => c[0] == 'check'));
  const gone = made((d, p) => { p.wires.a = p.wires.a.filter(w => w.b != 'screen.DATA'); }).checks().filter(c => c[0] == 'stop'); assert.ok(gone.some(c => /^A wire does not join what this project needs\. Do not solder\./.test(c[2]) && c[3] === null));
  const usb = made(d => { d.with.main.legs['5V'] = '3V3X'; d.with.main.legs.P6 = 'GND'; }).checks().filter(c => c[0] == 'check').map(c => c[1]); assert.ok(usb.includes('Pin P6 of the main board is on ground'));
});
test('the beep tests of the pins that give power', () => { // Their names come from the volts, and a pin that nothing uses must stay silent
  const pads = padsOf('board-a'), { supply } = pads, beeps = f => flat(made(f || (() => {}))).filter(s => / and ground$/.test(s.t)).map(s => [s.t, s.pts[0], s.res[1][1]]);
  assert.deepEqual(beeps(), [['3.3 V and ground', 'main.3V3', 'ok'], ['5 V and ground', 'main.5V', '']]); assert.deepEqual(beeps(d => { d.with.sensor.legs.VIN = '5V'; d.with.main.legs['5V'] = '5V'; }).map(b => b[2]), ['ok', 'ok']); assert.deepEqual(beeps(d => { d.with.main.legs['5V'] = 'ALONE'; }).map(b => b[2]), ['ok', '']);
  pads.supply = { '5V': { volts: 5.1 }, '3V3': {} }; try { assert.deepEqual(beeps().map(b => b[0]), ['5.1 V and ground', '3V3 and ground']); } finally { pads.supply = supply; }
  // A project with a battery always gets a beep test across the battery socket before power, even if data.tests leaves it out
  const noTests = made(d => { d.tests = []; }), checkSteps = noTests.steps().find(g => g[0] == 'Check before you add power')[1];
  const batTest = checkSteps.find(s => s.pts?.includes('batsock.plus') && s.pts?.includes('batsock.minus'));
  assert.ok(batTest, 'automatic battery socket beep test'); assert.equal(batTest.t, 'Battery plus and minus');
  assert.equal(METER.steps().find(g => g[0] == 'Check before you add power')[1].filter(s => s.pts?.includes('batsock.plus') && s.pts?.includes('batsock.minus')).length, 1, 'no duplicate when data.tests already has it');
});
test('a project without a battery and without words for its connections', () => {
  const pr = made(d => { delete d.with.bat; d.stages.length = 1; delete d.nets; delete d.sources; d.wiring = {}; d.checks = [['none', 'A', 'B', [], 'board-a']]; d.tests = undefined; d.stages[0].try.push({ t: 'Lift', b: 'Both.', on: [], lift: ['cap', 'main'] }); }), S = flat(pr); assert.deepEqual([S[0].t, S[0].b], ['Keep USB away', 'You solder everything without power. The steps say when the cable comes in.']); assert.equal(S.find(s => s.t == 'Lift').dip, 7.4, 'one of the two goes into a socket');
  assert.equal(pr.checks().find(c => c[1] == 'A')[4], 'board-a'); const F = METER.flat([], []); assert.ok(typeof F == 'string' && F.includes('<path')); assert.notEqual(METER.flat([], ['knob']), F, 'without the knob');
});
test('unsure, check, and checks of every part show once on a board for solder (1l)', () => {
  const s = P['sensor-a'], c = P.c104, old = [s.unsure, s.check, s.fit.checks, c.unsure];
  s.unsure = true; s.check = [{ title: 'Check sensor pins', say: 'Read the label.' }]; s.fit.checks = [['check', 'Sensor note', 'Check the board.']]; c.unsure = true;
  try {
    const ch = METER.checks().filter(x => x[0] == 'check');
    assert.ok(ch.some(x => x[1] == 'Nobody has checked your Air sensor'));
    assert.ok(ch.some(x => x[1] == 'Check sensor pins'));
    assert.ok(ch.some(x => x[1] == 'Sensor note'));
    const cRows = ch.filter(x => /Nobody has checked your.*100 nF|Capacitor/i.test(x[1]) || x[3].includes('capscreen'));
    assert.equal(cRows.length, 1, 'repeated c104 parts show unsure only once');
    assert.equal(cRows[0][3].length, 3, 'all 3 c104 instances are marked on the single row');
  } finally { [s.unsure, s.check, s.fit.checks, c.unsure] = old; }
});
test('socket rows without custom step text get default title, endpoints, and slug-unique wire titles', () => {
  const pr = made((d, p) => {
    d.solder = d.solder.map(s => s.on.includes('rowup') ? { on: ['rowup'] } : s.on.includes('rowlow') ? { on: ['rowlow'] } : s.on.includes('switch') ? { on: ['switch'] } : s.on.includes('batsock') ? { on: ['batsock'] } : s.on.includes('mainsock') ? { on: ['mainsock'] } : s);
    d.with.rowlow.me = 'row for the bottom';
    d.with.batsock.name = 'Battery plug';
    d.with.mainsock.me = 'the board socket';
    d.wiring = { ...d.wiring, 'sensor.VIN': ['Socket, +', 'Plus wire.'], 'sensor.GND': ['Socket, −', 'Minus wire.'], 'switch.2': ['Test switch A, −', 'Switch power.'] };
  });
  const steps = flat(pr), up = steps.find(s => s.on.includes('rowup')), low = steps.find(s => s.on.includes('rowlow'));
  const sw = steps.find(s => s.on.includes('switch')), sock = steps.find(s => s.on.includes('batsock')), msock = steps.find(s => s.on.includes('mainsock'));
  assert.equal(up.t, 'Upper row'); assert.equal(low.t, 'Row for the bottom');
  assert.equal(sock.t, 'Battery plug', 'solder step without t uses custom name');
  assert.equal(msock.t, 'Board socket', 'solder step without t uses custom me');
  assert.equal(sw.t, 'Test switch A in place', 'solder step without t avoids colliding with a wire slug');
  assert.deepEqual(up.pts, ['main.P1', 'main.P6']);
  assert.match(up.b, /Solder the upper row \(6 holes\) from .+ to .+\.$/);
  assert.notEqual(up.b.split(' to ')[1], pr.from(pr.rowsOf.find(o => o.id == 'rowup').holes[1], 0, ['r1', 'r2', 'caphalf', 'capsensor', 'capscreen', 'big', 'switch', 'batsock', 'mainsock']).say + '.');
  const sockWires = pr.wires().filter(w => w.t.startsWith('Socket,'));
  assert.equal(sockWires.length, 2);
  assert.notEqual(sockWires[0].t, sockWires[1].t);
  assert.ok(sockWires.every(w => / [12]$/.test(w.t)), 'wires whose titles share a slug get numbered');
  // Square and landscape boards adjust the orientation wording
  const b0 = padsOf('pcb-a').board, saved = structuredClone(b0);
  try {
    b0.size = [50, 50];
    assert.match(flat(made(() => {})).find(s => s.t == 'Hold the board upright').b, /Count the holes: 14 across and 20 down\. Make a small pen mark at the top edge\./);
    b0.size = [60, 40]; b0.cols = 20; b0.rows = 14;
    assert.match(flat(made(() => {})).find(s => s.t == 'Hold the board upright').b, /Count the holes: 20 along a long edge and 14 along a short edge\. Put a long edge at the top/);
  } finally { Object.assign(b0, saved); }
});
