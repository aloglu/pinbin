// A project on a board for solder, from its data to its page. Kadran is the example, in tests/projects/. The connections come from its guide, and not from the code.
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
const DATA = records.project.find(p => p.id == 'kadran'), V = ['v2', 'd0'], copy = structuredClone, KADRAN = makeSolder(DATA, DATA.plan), AT = KADRAN.AT;
const as = (v, f) => { ST.v.kadran = v; try { return f(); } finally { ST.v.kadran = 'v2'; } }, wires = v => as(v, () => KADRAN.wires()), flat = pr => pr.steps().flatMap(([g, l]) => l.map(s => ({ ...s, g }))), stops = pr => pr.checks().filter(c => c[0] == 'stop');
const made = f => { const d = copy(DATA); f(d, d.plan); return makeSolder(d, d.plan); };
ST.v.kadran = 'v2';

// The connections that the guide of Kadran V2 asks for. Seeed’s XIAO page gives the pin names. The program (branch knob-and-air, kadran.ino) sets the pins for the turning and the sensor.
const NETS = v => ({
  ground: ['xiao.GND', 'screen.GND', 'capbat.2', 'r2.2', 'capscreen.2', 'c47.minus', 'capair.2', 'air.GND', 'knob.GND', 'knob.GND2'], batMinus: ['batsock.minus', 'xiaosock.minus'], batPlus: ['batsock.plus', 'slide.2'], switched: ['slide.3', 'xiaosock.plus', 'r1.1'],
  half: ['r1.2', 'r2.1', 'capbat.1', 'xiao.D5'], v33: ['xiao.3V3', 'screen.VCC', 'capscreen.1', 'c47.plus', 'capair.1', 'air.VIN', ...(v == 'd0' ? ['screen.RST'] : [])], sda: ['xiao.D10', 'screen.SDA'], scl: ['xiao.D8', 'screen.SCL'], cs: ['xiao.D3', 'screen.CS'], dc: ['xiao.D1', 'screen.DC'],
  ...(v == 'v2' ? { rst: ['xiao.D0', 'screen.RST'] } : {}), clk: ['xiao.D7', 'knob.CLK'], dt: ['xiao.D9', 'knob.DT'], sw: ['xiao.D4', 'knob.SW'], airData: ['xiao.D2', 'air.SDA'], airClock: ['xiao.D6', 'air.SCL'], // The XIAO writes on D6 when it starts, so no knob leg goes there
});
for (const v of V) test(`${v}: connections match the guide`, () => {
  const W = wires(v), up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]); W.forEach(w => up[f(w.a)] = f(w.b));
  const N = NETS(v), ids = Object.entries(N).map(([n, l]) => { assert.equal(new Set(l.map(f)).size, 1, n); return f(l[0]); }); assert.equal(new Set(ids).size, ids.length, 'two groups touch');
  const used = new Set(Object.values(N).flat()); for (const w of W) for (const k of [w.a, w.b]) assert.ok(used.has(k), k); assert.equal(W.length, Object.values(N).reduce((a, l) => a + l.length - 1, 0), 'no wire too many'); if (v == 'd0') assert.ok(!used.has('xiao.D0')); assert.ok(!used.has('xiao.5V'));
});
for (const v of V) test(`${v}: solder points stay free and never get a third wire`, () => {
  const W = wires(v), c = {}; W.forEach(w => [w.a, w.b].forEach(k => c[k] = (c[k] || 0) + 1)); for (const k in c) assert.ok(c[k] <= 2, `${k} has ${c[k]}`);
  assert.match(W.map(w => w.id[0]).join(''), /^g+s+p+$/); const holes = Object.values(AT).map(String); assert.equal(new Set(holes).size, holes.length); for (const [x, y] of Object.values(AT)) assert.ok(x >= 1 && x <= 18 && y >= 1 && y <= 24);
  const seen = {}; // Every wire starts where solder already is, and its way starts there too
  W.forEach((w, i) => { const s = seen[w.net] ||= new Set([w.a]); assert.ok(s.has(w.a) && !s.has(w.b), w.id); s.add(w.b); const p = KADRAN.path(w), [a, b] = [w.a, w.b].map(KADRAN.mm); assert.ok(Math.hypot(p[0][0] - a[0], p[0][1] - a[1]) < .02 && Math.hypot(p.at(-1)[0] - b[0], p.at(-1)[1] - b[1]) < .02, w.id);
    for (const [x, z] of p) assert.ok(Math.abs(x) < 25 && Math.abs(z) < 35, w.id); for (const l of W.slice(i + 1)) for (const k of [l.a, l.b]) { if (k == w.a || k == w.b) continue; const [x, z] = KADRAN.mm(k); assert.ok(Math.min(...p.map(q => Math.hypot(q[0] - x, q[1] - z))) > 1.2, `${w.id} covers ${k}, which ${l.id} still needs`); } });
});
// Measured here again with small steps along the wire, without the code that checks it in Pinbin
const walk = p => p.slice(1).flatMap((b, i) => { const a = p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05) || 1; return Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }), nearest = (p, q) => Math.min(...p.map(a => Math.hypot(a[0] - q[0], a[1] - q[1])));
test('every wire leaves every other point free, as planned and as drawn', () => {
  const size = [50, 70], posts = [[-23.2, -33.2], [23.2, -33.2], [-23.2, 33.2], [23.2, 33.2]]; // The guide gives the size of the board. A post is 4.6 mm wide with its nut
  for (const v of V) for (const w of DATA.plan.wires[v]) for (const [name, path] of [['plan', w.path], ['drawing', softPath(w.path)]]) { const l = walk(path);
    for (const k in AT) if (k != w.a && k != w.b) assert.ok(nearest(l, KADRAN.mm(k)) >= .95 + .5 - .03, `${name} ${v}: ${w.a}-${w.b} lies on ${k}`); // A solder point is 1.9 mm wide and a wire 1 mm
    for (const [x, y] of l) assert.ok(Math.abs(x) <= size[0] / 2 - .5 && Math.abs(y) <= size[1] / 2 - .5, 'over the edge'); for (const q of posts) assert.ok(nearest(l, q) > 2.3 + .4, 'under a post'); }
});
test('the check finds each kind of mistake in the wires', () => {
  const change = f => { const l = copy(DATA.plan.wires.v2); return new Set(KADRAN.judge(f(l) || l).bad.map(b => b[0])); }, end = (l, k) => l.find(w => w.b == k), P = KADRAN.mm;
  assert.ok(change(l => { l[0].path[0][0] += .5; }).has('misses')); assert.ok(change(l => { const w = end(l, 'screen.SDA'); w.path = [P(w.a), P('xiao.D9'), P(w.b)]; }).has('covers'));
  assert.ok(change(l => { l[0].path.splice(1, 0, [24.6, 0]); }).has('off the board')); assert.ok(change(l => { l[0].path.splice(1, 0, [23.2, 33.2]); }).has('off the board'));
  assert.ok(change(l => l.filter(w => w.b != 'screen.VCC')).has('not direct')); assert.ok(change(l => l.filter(w => w.b != 'screen.SDA')).has('not joined'));
  assert.ok(change(l => { l.push({ net: 'x', a: 'xiao.3V3', b: 'xiao.GND', path: [P('xiao.3V3'), P('xiao.GND')] }); }).has('joined by mistake')); assert.ok(change(l => { l.push({ net: 'x', a: 'xiao.5V', b: 'screen.VCC', path: [P('xiao.5V'), P('screen.VCC')] }); }).has('not in the plan'));
  assert.ok(change(l => { l.push({ net: 'GND', a: 'capbat.2', b: 'c47.minus', path: [P('capbat.2'), P('c47.minus')] }); }).has('too many wires'));
  for (const v of V) as(v, () => { const J = KADRAN.judge(DATA.plan.wires[v]); assert.deepEqual(J.bad, []); assert.ok(J.crossings <= 10, `${v}: ${J.crossings}`); });
});
test('the variants differ in one wire', () => {
  const s = v => wires(v).map(w => [w.a, w.b].join()), d = (x, y) => s(x).filter(k => !s(y).includes(k)); assert.deepEqual(d('v2', 'd0'), ['xiao.D0,screen.RST']); const o = d('d0', 'v2'); assert.equal(o.length, 1); assert.match(o[0], /,screen\.RST$/); assert.equal(wires('d0').find(w => w.b == 'screen.RST').net, '3V3');
  for (const x of KADRAN.variants) as(x.id, () => { const ids = KADRAN.wires().map(w => w.id); assert.ok(x.on.length == 1 && x.on.every(i => ids.includes(i)), x.id); });
});
test('a capacitor stands next to the part that names it, and its wires go straight there', () => {
  const D = (a, c) => Math.hypot(AT[a][0] - AT[c][0], AT[a][1] - AT[c][1]), caps = ['capbat.1', 'capair.1', 'capscreen.1'], near = (c, l) => Math.min(...l.map(k => D(c, k))), x = k => 19 - AT[k][0], w = /next to the resistors, on the (left|right)$/.exec(KADRAN.legSay('capbat.1', 1))[1];
  for (const k of ['capbat.1', 'capbat.2']) for (const o of ['capscreen.1', 'capscreen.2']) assert.ok(w == 'left' ? x(k) < x(o) : x(k) > x(o)); assert.ok(near('capbat.1', ['r1.1', 'r1.2', 'r2.1', 'r2.2']) < 3);
  for (const [me, l] of [['capair.1', ['air.VIN', 'air.GND']], ['capscreen.1', ['screen.VCC', 'screen.GND']]]) for (const c of caps) if (c != me) assert.ok(near(me, l) < near(c, l), `${me} and ${c}`);
  for (const v of V) { const W = wires(v).map(w => [w.a, w.b].sort().join()); for (const p of [['screen.VCC', 'capscreen.1'], ['capscreen.2', 'screen.GND'], ['capair.1', 'air.VIN'], ['capair.2', 'air.GND']]) assert.ok(W.includes(p.sort().join()), p.join()); }
});
test('the name of a leg is right from both sides', () => { // Left and right swap when the board lies on its face
  const x = (k, bk) => bk ? 19 - AT[k][0] : AT[k][0]; for (const bk of [0, 1]) { for (const id of ['capbat', 'capair', 'capscreen']) for (const [k, o] of [['.1', '.2'], ['.2', '.1']].map(l => l.map(n => id + n))) { const w = /^the (left|right|upper|lower) leg/.exec(KADRAN.legSay(k, bk))[1], dx = x(k, bk) - x(o, bk), dy = AT[k][1] - AT[o][1]; assert.equal(w, dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'upper' : 'lower', k); }
    const r = ['r1.1', 'r1.2', 'r2.1', 'r2.2'].sort((p, q) => x(p, bk) - x(q, bk)).map(k => KADRAN.legSay(k, bk)); assert.deepEqual(r, ['the resistor leg at the left end', 'the second resistor leg from the left', 'the second resistor leg from the right', 'the resistor leg at the right end']); }
  assert.deepEqual(['slide.1', 'slide.2', 'slide.3', 'batsock.plus', 'xiao.D5', 'knob.GND2'].map(k => KADRAN.legSay(k, 1)), ['the top leg of the switch', 'the middle leg of the switch', 'the bottom leg of the switch', 'plus of the battery socket', 'D5 of the XIAO', 'the second GND of the knob']);
});
// The steps for the small parts say which way the second leg goes
const second = pr => { let n = 0; for (const s of flat(pr).filter(s => /^Solder the parts/.test(s.g))) { const m = /It goes (\d) holes? (?:to the )?(up|down|left|right)|The other goes (\d) holes? (?:to the )?(up|down|left|right)|Minus goes into the hole (below|above|to the left|to the right)/.exec(s.b); if (!m || s.on.length > 1) continue; n++;
  const d = +(m[1] || m[3] || 1), w = m[2] || m[4] || { below: 'down', above: 'up', 'to the left': 'left', 'to the right': 'right' }[m[5]], [p, q] = pr.cast[s.on[0]].f.legs.map(l => pr.AT[`${s.on[0]}.${l[0]}`]); assert.deepEqual([q[0] - p[0], q[1] - p[1]], { up: [0, -d], down: [0, d], left: [-d, 0], right: [d, 0] }[w], s.t); } return n; };
test('the steps for the small parts say the right way for the second leg, also after a turn', () => {
  assert.equal(second(KADRAN), 6); const S = flat(KADRAN); assert.doesNotMatch(S.find(s => s.t == 'Air sensor').b, /next to the sensor/, 'a part is not placed by its own place'); for (const s of S.filter(s => /^Solder the parts/.test(s.g))) assert.doesNotMatch(s.b, /capacitor next to/, s.t);
  for (const turn of [0, 1, 2, 3]) assert.equal(second(made((d, p) => { for (const id of ['capbat', 'c47', 'batsock', 'xiaosock']) p.place[id].turn = turn; })), 6, turn);
});
test('the words for a hole lead to that hole', () => { // Follow the count from a corner or part, as a person does
  const N = { first: 0, second: 1, third: 2, fourth: 3 }, spot = (k, bk, have) => KADRAN.from(k, bk, have).say;
  for (const bk of [0, 1]) for (const k in AT) { const s = spot(k, bk, []), m = /^the (?:hole )?(?:(\d+) holes? (up|down))?(?: and )?(?:(\d+) holes? (left|right))? ?(?:from the )?(top|bottom) (left|right) corner hole$/.exec(s); assert.ok(m, s); const x = (m[6] == 'left' ? 1 : 18) + (m[3] ? +m[3] * (m[4] == 'left' ? -1 : 1) : 0), y = (m[5] == 'top' ? 1 : 24) + (m[1] ? +m[1] * (m[2] == 'up' ? -1 : 1) : 0); assert.deepEqual([bk ? 19 - x : x, y], AT[k], s); }
  const S = spot('xiao.D9', 1, ['rowlow']), m = /^the (\w+) hole from the (left|right) in the lower XIAO socket$/.exec(S); assert.ok(m, S); assert.equal(m[2] == 'left' ? 1 + N[m[1]] : 7 - N[m[1]], 19 - AT['xiao.D9'][0]);
  assert.equal(spot('xiao.D3', 0, ['rowup']), 'the middle hole of the upper XIAO socket');
  for (const w of KADRAN.wires()) for (const t of [w.A, w.B]) assert.doesNotMatch(t, /corner/, 'the back has better places to count from');
});
test('the new program goes in before the USB test, and the knob and the sensor get a test before the battery', () => { for (const v of V) as(v, () => { const T = flat(KADRAN).map(s => s.t), at = t => { const i = T.indexOf(t); assert.ok(i >= 0, t); return i; }, order = ['Put the new program on the XIAO', 'Solder the plug to the XIAO', 'Connect the USB cable', 'Try the knob', 'Try the air sensor', 'Unplug USB and take the screen out', 'Plug in the battery'].map(at); assert.deepEqual(order, [...order].sort((a, c) => a - c)); }); });
test('a variant has its own steps, checks, words and wires', () => {
  as('d0', () => { const S = flat(KADRAN), i = S.findIndex(s => /lcd\(D3,D1,-1\)/.test(s.b)); assert.ok(i > 0 && i < S.findIndex(s => /^Connect the USB/.test(s.t))); assert.ok(S.some(s => s.t == 'Restart pin of the screen')); assert.ok(KADRAN.checks().some(c => c[1] == 'The program must change first')); assert.match(KADRAN.saved, /This is V2 with pin D0 free\./); assert.equal(KADRAN.wires().find(w => w.b == 'screen.RST').t, 'Hold the screen’s restart pin'); });
  const S = flat(KADRAN); assert.ok(!S.some(s => /-1\)/.test(s.b) || s.t == 'Restart pin of the screen')); assert.ok(!KADRAN.checks().some(c => c[1] == 'The program must change first')); assert.match(KADRAN.saved, /This is V2\. /); assert.equal(KADRAN.wires().find(w => w.b == 'screen.RST').t, 'Screen restart');
  for (const v of V) as(v, () => { assert.deepEqual(stops(KADRAN), [], v); assert.ok(KADRAN.checks().some(c => c[1] == 'Plus and minus do not touch')); });
});
test('a mistake in the wires gives Stop, and no comfort next to it', () => {
  const one = (f, re, title) => { const pr = made(f), C = pr.checks(); assert.equal(C[0][0], 'stop'); assert.ok(C.some(c => c[1] == title && re.test(c[2])), `${re}: ${C.filter(c => c[0] == 'stop').map(c => c[2])}`); assert.ok(!C.some(x => /^No wire covers|do not touch/.test(x[1]))); return pr; }, W = p => p.wires.v2;
  one((d, p) => { const w = W(p).find(w => w.b == 'screen.SDA'); w.path = [w.path[0], KADRAN.mm('xiao.D9'), w.path.at(-1)]; }, /“Screen, SDA” lies over D9 of the XIAO/, 'A wire lies over a point that you still need');
  one((d, p) => { p.wires.v2 = W(p).filter(w => w.b != 'screen.VCC'); }, /does not join what this project needs/, 'A wire of this plan is wrong');
  one(d => { d.with.xiao.legs.D7 = 'KNOB_DT'; d.with.xiao.legs.D9 = 'KNOB_CLK'; }, /does not join/, 'A wire of this plan is wrong');
  assert.deepEqual(stops(KADRAN), []);
});
test('a layout with a mistake is found, for every variant', () => {
  assert.deepEqual(KADRAN.wrong(), []); const one = (f, re) => { const l = made(f).wrong(); assert.ok(l.some(t => re.test(t)), `${re}: ${l.join('; ')}`); };
  one((d, p) => { p.place.air.x = 19; }, /VIN of the sensor is outside the board/); one((d, p) => { p.place.c47.x = 13; p.place.c47.y = 18; p.place.rowup.y = 1; }, /are in the same hole/); one((d, p) => { p.place.slide.x = 6; p.place.slide.y = 15; }, /in the same hole/);
  one((d, p) => { p.place.rowscreen.x = 7; }, /RST of the screen has no socket under it/); one((d, p) => { p.place.rowscreen.y = 14; }, /the screen socket covers the hole of/);
  one((d, p) => { delete p.wires.d0; }, /the layout has no wires for d0/); one((d, p) => { p.wires.d0 = p.wires.d0.filter(w => w.b != 'screen.RST'); }, /not joined: screen\.RST/); // The variant that nobody looks at now
  one((d, p) => { p.wires.v2.find(w => w.b == 'screen.VCC').a = 'air.VIN'; }, /not direct: capscreen\.1, screen\.VCC/);
  assert.throws(() => made((d, p) => { delete p.place.knob; }), /no place for knob/);
});
test('words with places in them follow the layout', () => {
  const b = pr => flat(pr).find(s => s.t == 'Big capacitor').b, was = b(KADRAN), now = b(made((d, p) => { p.place.c47.y = 10; }))
  assert.notEqual(was, now); for (const t of [was, now]) assert.doesNotMatch(t, /[{}]|undefined/);
  assert.match(flat(KADRAN).find(s => s.t == 'Battery measurement').b, /Pin D5 measures/);
  for (const [t, re] of [['{at nobody.1}', /nothing is called nobody\.1/], ['{pin NOTHING}', /no pin is connected to NOTHING/], ['{jump a b}', /nothing is called jump a b/]]) assert.throws(() => made(d => { d.about = t; }).saved, re);
  assert.match(made(d => { d.about = '{end xiao.D5} {next batsock.plus batsock.minus} {way r1.1 r1.2}'; }).saved, /^D5 of the XIAO \(the \w+ hole from the (left|right) in the upper XIAO socket\) the hole below it 4 holes to the right$/);
});
test('a small project without a battery, sockets or variants', () => { // Nobody prepared this one. It lives only in this test
  const data = { id: 'small', name: 'Small', goal: 'A test.', board: 'pb', with: { res: { part: 'r220000', legs: { 1: 'IN', 2: 'OUT' } }, cap: { part: 'c104', legs: { 1: 'OUT', 2: 'GND' } }, plug: { part: 'jst', legs: { plus: 'IN', minus: 'GND' } } }, nets: { IN: { job: 'power' } }, solder: [{ on: ['res'] }, { on: ['cap'] }, { on: ['plug'] }], stages: [{ name: 'Look', try: [{ t: 'Look at it', b: 'Look at the back.', side: 'back' }] }] };
  const mm = ([c, r]) => [(c - 9.5) * 2.54, (r - 12.5) * 2.54], plan = { place: { res: { x: 4, y: 4, turn: 0, span: 4 }, cap: { x: 9, y: 4, turn: 0, span: 2 }, plug: { x: 4, y: 8, turn: 0 } }, wires: { all: [{ net: 'GND', a: 'plug.minus', b: 'cap.2', path: [mm([4, 9]), mm([11, 9]), mm([11, 4])] }, { net: 'OUT', a: 'res.2', b: 'cap.1', path: [mm([8, 4]), mm([9, 4])] }, { net: 'IN', a: 'plug.plus', b: 'res.1', path: [mm([4, 8]), mm([4, 4])] }] } };
  const pr = makeSolder(data, plan), S = flat(pr); assert.deepEqual(pr.wrong(), []); assert.deepEqual(stops(pr), []); assert.equal(pr.variants, undefined); assert.equal(pr.saved, ''); assert.deepEqual(pr.help(), []); assert.equal(S[0].t, 'Keep USB away'); assert.ok(!S.some(s => /^Keep the battery|Pins next to|and ground$/.test(s.t)));
  assert.deepEqual(pr.wires().map(w => w.t), ['Capacitor 1', 'Capacitor 2', 'Resistor']); assert.match(pr.wires()[0].why, /^It joins minus of the socket and the left leg of the capacitor\.$/);
  assert.match(S.find(s => /^Resistor/.test(s.t)).b, /^One leg goes into the hole .* Either way around works\.$/); assert.equal(S.at(-1).under, true); assert.deepEqual(pr.needs, [['r220000', 1], ['c104', 1], ['jst', 1], ['pb', 1]]);
});
test('Pinbin names the part that it does not know', () => {
  assert.ok(isBoard('pb') && !isBoard('uno') && !isBoard('nobody')); assert.equal(padsOf('uno'), null); assert.ok(P.r220 && padsOf('r220').plain, 'every resistor sits the same way');
  assert.throws(() => made(d => { d.with.air.part = 'uno'; }), /does not know how uno sits/); assert.throws(() => made(d => { d.with.air.part = 'nobody'; }), /No record of nobody/); assert.throws(() => made(d => { d.wire = 'nobody'; }), /No record of nobody/);
});

test('a connection can have its own color, also in an old record with the British spelling', () => {
  const colorIn = (f, net) => as('v2', () => made(d => { delete d.wiring; for (const v of d.variants) delete v.wiring; f(d.nets); }).wires().filter(w => w.net == net && !w.bare).map(w => w.c)), purple = '#7d43a8', nets = [...new Set(as('v2', () => KADRAN.wires()).filter(w => w.job == 's' && !w.bare).map(w => w.net))], net = nets[0];
  assert.ok(nets.length > 1); assert.ok(!colorIn(() => {}, net).includes(purple), 'without one, Pinbin chooses');
  for (const word of ['color', 'colour']) { const l = colorIn(n => { n[net] = { [word]: 'Purple' }; }, net); assert.ok(l.length); assert.ok(l.every(c => c == purple), word); }
  assert.ok(colorIn(n => { n[net] = { color: 'Purple' }; }, nets[1]).every(c => c != purple), 'the other connections keep theirs');
});
