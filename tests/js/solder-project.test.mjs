// A project on a board for solder, from its data to its page. The example is invented and stands in tests/projects/. The connections are written here again by hand, and do not come from the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../../pinbin/static/js/engine/core.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { softPath } from '../../pinbin/static/js/engine/solder.js';
import { isBoard, padsOf } from '../../pinbin/static/js/engine/solder-fit.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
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
  const D = (a, c) => Math.hypot(AT[a][0] - AT[c][0], AT[a][1] - AT[c][1]), caps = ['caphalf.1', 'capsensor.1', 'capscreen.1'], near = (c, l) => Math.min(...l.map(k => D(c, k))), x = k => 15 - AT[k][0], w = /next to the resistors, on the (left|right)$/.exec(METER.legSay('caphalf.1', 1))[1];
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
const second = pr => { let n = 0; for (const s of flat(pr).filter(s => /^Solder the parts/.test(s.g))) { const m = /It goes (\d) holes? (?:to the )?(up|down|left|right)|The other goes (\d) holes? (?:to the )?(up|down|left|right)|Minus goes into the hole (below|above|to the left|to the right)/.exec(s.b); if (!m || s.on.length > 1) continue; n++;
  const d = +(m[1] || m[3] || 1), w = m[2] || m[4] || { below: 'down', above: 'up', 'to the left': 'left', 'to the right': 'right' }[m[5]], [p, q] = pr.cast[s.on[0]].f.legs.map(l => pr.AT[`${s.on[0]}.${l[0]}`]); assert.deepEqual([q[0] - p[0], q[1] - p[1]], { up: [0, -d], down: [0, d], left: [-d, 0], right: [d, 0] }[w], s.t); } return n; };
test('the steps for the small parts say the right way for the second leg, also after a turn', () => {
  assert.equal(second(METER), 6); const S = flat(METER); assert.doesNotMatch(S.find(s => s.t == 'Sensor').b, /next to the sensor/, 'a part is not placed by its own place'); for (const s of S.filter(s => /^Solder the parts/.test(s.g))) assert.doesNotMatch(s.b, /capacitor next to/, s.t);
  for (const turn of [0, 1, 2, 3]) assert.equal(second(made((d, p) => { for (const id of ['caphalf', 'big', 'batsock', 'mainsock']) p.place[id].turn = turn; })), 6, turn);
});
test('the words for a hole lead to that hole', () => { // Follow the count from a corner or part, as a person does
  const N = { first: 0, second: 1, third: 2, fourth: 3 }, spot = (k, bk, have) => METER.from(k, bk, have).say;
  for (const bk of [0, 1]) for (const k in AT) { const s = spot(k, bk, []), m = /^the (?:hole )?(?:(\d+) holes? (up|down))?(?: and )?(?:(\d+) holes? (left|right))? ?(?:from the )?(top|bottom) (left|right) corner hole$/.exec(s); assert.ok(m, s); const x = (m[6] == 'left' ? 1 : 14) + (m[3] ? +m[3] * (m[4] == 'left' ? -1 : 1) : 0), y = (m[5] == 'top' ? 1 : 20) + (m[1] ? +m[1] * (m[2] == 'up' ? -1 : 1) : 0); assert.deepEqual([bk ? 15 - x : x, y], AT[k], s); }
  const S = spot('main.P9', 1, ['rowlow']), m = /^the (\w+) hole from the (left|right) in the lower row$/.exec(S); assert.ok(m, S); assert.equal(m[2] == 'left' ? 2 + N[m[1]] : 7 - N[m[1]], 15 - AT['main.P9'][0]);
  assert.equal(spot('screen.CLK', 0, ['rowscreen']), 'the middle hole of the screen socket');
  for (const w of METER.wires()) for (const t of [w.A, w.B]) assert.doesNotMatch(t, /corner/, 'the back has better places to count from');
});
test('the program goes in before the USB test, and the knob gets a test before the battery', () => { for (const v of V) as(v, () => { const T = flat(METER).map(s => s.t), at = t => { const i = T.indexOf(t); assert.ok(i >= 0, t); return i; }, order = ['Put the program on the main board', 'Solder the plug to the main board', 'Connect the USB cable', 'Try the knob', 'Unplug USB and take the screen out', 'Plug in the battery'].map(at); assert.deepEqual(order, [...order].sort((a, c) => a - c)); }); });
test('a variant has its own steps, checks, words and wires', () => {
  as('b', () => { const S = flat(METER), i = S.findIndex(s => /RST_PIN to -1/.test(s.b)); assert.ok(i > 0 && i < S.findIndex(s => /^Connect the USB/.test(s.t))); assert.ok(S.some(s => s.t == 'Restart pin of the screen')); assert.ok(METER.checks().some(c => c[1] == 'The program must change first')); assert.match(METER.saved, /This is B\./); assert.equal(METER.wires().find(w => w.b == 'screen.RST').t, 'Hold the screen’s restart pin'); });
  const S = flat(METER); assert.ok(!S.some(s => /-1\b/.test(s.b) || s.t == 'Restart pin of the screen')); assert.ok(!METER.checks().some(c => c[1] == 'The program must change first')); assert.match(METER.saved, /This is A\./); assert.equal(METER.wires().find(w => w.b == 'screen.RST').t, 'Screen restart');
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
  assert.match(flat(METER).find(s => s.t == 'Battery measurement').b, /Pin P2 measures/);
  for (const [t, re] of [['{at nobody.1}', /nothing is called nobody\.1/], ['{pin NOTHING}', /no pin is connected to NOTHING/], ['{jump a b}', /nothing is called jump a b/]]) assert.throws(() => made(d => { d.about = t; }).saved, re);
  assert.match(made(d => { d.about = '{end main.P2} {next batsock.plus batsock.minus} {way r1.1 r1.2}'; }).saved, /^P2 of the main board \(the \w+ hole from the (left|right) in the upper row\) the hole below it 4 holes to the right$/);
});
test('a small project without a battery, sockets or variants', () => { // Nobody prepared this one. It lives only in this test
  const data = { id: 'small', name: 'Small', goal: 'A test.', board: 'pcb-a', with: { res: { part: 'r100000', legs: { 1: 'IN', 2: 'OUT' } }, cap: { part: 'c104', legs: { 1: 'OUT', 2: 'GND' } }, plug: { part: 'socket-a', legs: { plus: 'IN', minus: 'GND' } } }, nets: { IN: { job: 'power' } }, solder: [{ on: ['res'] }, { on: ['cap'] }, { on: ['plug'] }], stages: [{ name: 'Look', try: [{ t: 'Look at it', b: 'Look at the back.', side: 'back' }] }] };
  const mm = ([c, r]) => [(c - 7.5) * 2.54, (r - 10.5) * 2.54], plan = { place: { res: { x: 4, y: 4, turn: 0, span: 4 }, cap: { x: 9, y: 4, turn: 0, span: 2 }, plug: { x: 4, y: 8, turn: 0 } }, wires: { all: [{ net: 'GND', a: 'plug.minus', b: 'cap.2', path: [mm([4, 9]), mm([11, 9]), mm([11, 4])] }, { net: 'OUT', a: 'res.2', b: 'cap.1', path: [mm([8, 4]), mm([9, 4])] }, { net: 'IN', a: 'plug.plus', b: 'res.1', path: [mm([4, 8]), mm([4, 4])] }] } };
  const pr = makeSolder(data, plan), S = flat(pr); assert.deepEqual(pr.wrong(), []); assert.deepEqual(stops(pr), []); assert.equal(pr.variants, undefined); assert.equal(pr.saved, ''); assert.deepEqual(pr.help(), []); assert.equal(S[0].t, 'Keep USB away'); assert.ok(!S.some(s => /^Keep the battery|Pins next to|and ground$/.test(s.t)));
  assert.deepEqual(pr.wires().map(w => w.t), ['Capacitor 1', 'Capacitor 2', 'Resistor']); assert.match(pr.wires()[0].why, /^It joins minus of the socket and the left leg of the capacitor\.$/);
  assert.match(S.find(s => /^Resistor/.test(s.t)).b, /^One leg goes into the hole .* Either way around works\.$/); assert.equal(S.at(-1).under, true); assert.deepEqual(pr.needs, [['r100000', 1], ['c104', 1], ['socket-a', 1], ['pcb-a', 1]]);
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
