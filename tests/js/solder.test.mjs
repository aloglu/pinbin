// The planner for a board that you solder, and the plan that it made for Kadran.
import test from 'node:test';
import assert from 'node:assert/strict'; 
import { solderer, wireOrder, softPath, netsOf, traced, SOLDER, lineCross } from '../../pinbin/static/js/engine/solder.js';
import { KADRAN_BOARD } from '../../pinbin/static/js/engine/kadran-board.js';
const BOARDS = { kadran: KADRAN_BOARD }, copy = o => JSON.parse(JSON.stringify(o));
// Measured here again with small steps along the wire, without the code of the planner
const mm = (need, [c, r]) => [(c - (need.cols + 1) / 2) * 2.54, (r - (need.rows + 1) / 2) * 2.54], walk = p => p.slice(1).flatMap((b, i) => { const a = p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05) || 1; return Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
const nearest = (p, q) => Math.min(...p.map(a => Math.hypot(a[0] - q[0], a[1] - q[1])));
for (const id in BOARDS) { const { need, plan } = BOARDS[id], at = { ...need.at, ...plan.at }, S = solderer(need);
  test(`${id}: every wire ends on its points and leaves every other point free`, () => {
    for (const v in need.variants) for (const w of plan.wires[v]) for (const [name, path] of [['plan', w.path], ['drawing', softPath(w.path)]]) { const l = walk(path), A = mm(need, at[w.a]), B = mm(need, at[w.b]); assert.ok(nearest([path[0]], A) < .02 && nearest([path.at(-1)], B) < .02, `${name} ${w.a} ${w.b}`);
      for (const k in at) if (k != w.a && k != w.b) assert.ok(nearest(l, mm(need, at[k])) >= .95 + .5 - .03, `${name} ${v}: ${w.a}-${w.b} lies on ${k}`); // A solder point is 1.9 mm wide and a wire 1 mm
      for (const [x, y] of l) assert.ok(Math.abs(x) <= need.size[0] / 2 - .5 && Math.abs(y) <= need.size[1] / 2 - .5, 'over the edge'); for (const q of need.posts) assert.ok(nearest(l, q) > q[2] + .4, 'under a post'); } });
  test(`${id}: the plan has no mistake and few crossings`, () => { for (const v in need.variants) { const J = S.judge(plan.wires[v], at, netsOf(need, plan, v)); assert.deepEqual(J.bad, [], v); assert.ok(J.crossings <= { v2: 10, d0: 10 }[v], `${v}: ${J.crossings}`); } });
  test(`${id}: parts have their own holes and do not lie on each other`, () => { const l = Object.values(at).map(String); assert.equal(new Set(l).size, l.length); for (const [part, m] of Object.entries(need.move)) assert.ok(S.SPOT[part].some(s => Object.keys(m.pads).every(k => String(s.pads[k]) == String(plan.at[k]))), part + ' stands where it may not stand'); });
  test(`${id}: every wire starts where solder already is, ground first and power last`, () => { for (const v in need.variants) { const W = wireOrder(need, plan, v), seen = {}; assert.equal(W.length, plan.wires[v].length); assert.match(W.map(w => w.job).join(''), /^g+s+p+$/); assert.equal(new Set(W.map(w => w.id)).size, W.length);
    for (const w of W) { const s = seen[w.net] ||= new Set([w.a]); assert.ok(s.has(w.a), w.id); assert.ok(!s.has(w.b)); s.add(w.b); assert.ok(nearest([w.path[0]], mm(need, at[w.a])) < .02, w.id + ' runs the wrong way'); } } });
}
const { need, plan } = KADRAN_BOARD, at = { ...need.at, ...plan.at }, S = solderer(need), kinds = W => new Set(S.judge(W, at, netsOf(need, plan, 'v2')).bad.map(b => b[0]));
test('the check finds each kind of mistake', () => {
  const W = () => copy(plan.wires.v2), i = (a, b) => plan.wires.v2.findIndex(w => [w.a, w.b].sort().join() == [a, b].sort().join()), change = f => { const l = W(); return kinds(f(l) || l); }, P = k => mm(need, at[k]);
  assert.ok(change(l => { l[0].path[0][0] += .5; }).has('misses')); assert.ok(change(l => { const w = l[i('D10', 'SDA')]; w.path = [P(w.a), P('D9'), P(w.b)]; }).has('covers'));
  assert.ok(change(l => { l[0].path.splice(1, 0, [24.6, 0]); }).has('off the board')); assert.ok(change(l => { l[0].path.splice(1, 0, [23.2, 33.2]); }).has('off the board'));
  assert.ok(change(l => l.filter((_, k) => k != i('cDecP', 'VCC'))).has('not direct')); assert.ok(change(l => l.filter((_, k) => k != i('D10', 'SDA'))).has('not joined'));
  assert.ok(change(l => { l.push({ net: 'x', a: '3V3', b: 'GND', path: [P('3V3'), P('GND')] }); }).has('joined by mistake')); assert.ok(change(l => { l.push({ net: 'x', a: '5V', b: 'VCC', path: [P('5V'), P('VCC')] }); }).has('not in the plan'));
  assert.ok(change(l => { l.push({ net: 'GND', a: 'cAdcB', b: 'cElN', path: [P('cAdcB'), P('cElN')] }); }).has('too many wires'));
  assert.deepEqual([...change(() => {})], []);
});
test('both variants share every wire but one', () => { const key = w => w.net + JSON.stringify(w.path), [a, b] = ['v2', 'd0'].map(v => plan.wires[v].map(key)); assert.equal(a.filter(k => !b.includes(k)).length, 1); assert.equal(b.filter(k => !a.includes(k)).length, 1); });
test('a small board: the planner goes around points, picks a free pin and keeps a capacitor direct', () => {
  const small = { cols: 10, rows: 10, pitch: 2.54, size: [30, 30], most: 2, posts: [], keep: [[-30, 2, 30, 30]], at: { P1: [2, 9], P2: [5, 9], P3: [8, 9], A: [2, 2], M: [5, 5], N: [5, 7], B: [8, 2] }, always: ['P1', 'P2', 'P3', 'A', 'B', 'M', 'N'],
    move: { cap: { pads: { c1: [0, 0], c2: ['n', 0] }, spans: [1, 2], body: [1.8, .95], turns: [0, 1], near: [['c1', 'A', 9]] } }, nets: { one: { job: 's', pins: ['P1', 'P3'], pads: ['A', 'c1'] }, two: { job: 's', pins: ['P1', 'P3'], pads: ['B'] }, mid: { job: 'g', pins: ['P2'], pads: ['M', 'c2'] } }, together: [['c1', 'A']], variants: { all: {}, less: { without: 'two', join: ['one', 'B'] } } };
  const S = solderer(small), run = () => { const { s } = S.search({ seed: 3, steps: 6000 }); return { s, ...S.refine(s, 'all', { seed: 3, ms: 300 }) }; }, r = run(), places = S.padsOf(r.s); assert.deepEqual(r.J.bad, []); assert.equal(r.J.crossings, 0); assert.ok(r.wires.some(w => [w.a, w.b].sort().join() == 'A,c1')); assert.deepEqual([r.s.pin.one, r.s.pin.two], ['P1', 'P3'], 'the pins that need no crossing');
  const own = { at: places, pin: r.s.pin, wires: { all: r.wires } }; assert.deepEqual(S.judge(r.wires, places, netsOf(small, own, 'all')).bad, []); const l = S.variant(r.s, r.wires, 'less'); assert.deepEqual(l.J.bad, []); own.wires.less = l.wires; assert.deepEqual(S.judge(l.wires, places, netsOf(small, own, 'less')).bad, []); assert.ok(!l.wires.some(w => [w.a, w.b].includes('P3')));
  assert.throws(() => solderer({ ...small, keep: [[-30, -30, 30, 30]] }), /No place for cap/); assert.ok(S.SPOT.cap.every(p => p.bx[3] <= 2 + 1e-6), 'no part on a forbidden area');
});
test('a wire between two rows of points bends around them', () => { const row = Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['w' + i, [i + 3, 5]])), n = { cols: 10, rows: 10, pitch: 2.54, size: [30, 30], most: 2, posts: [], keep: [], at: { A: [5, 2], B: [5, 8], ...row }, always: Object.keys(row), move: {}, nets: { x: { job: 's', pads: ['A', 'B'] } }, variants: { v: {} } }, S = solderer(n), r = S.route({ place: {}, pin: {}, order: { v: { x: ['A', 'B'] } } }, 'v'); assert.deepEqual(r.J.bad, []); assert.ok(r.wires[0].path.length > 2 && r.J.len > 15.3 && r.J.len < 24, r.J.len); });
test('round bends start and end on the same points', () => { const p = [[0, 0], [10, 0], [10, 10]], q = softPath(p); assert.deepEqual(q[0], p[0]); assert.deepEqual(q.at(-1), p[2]); assert.ok(Math.min(...q.map(a => Math.hypot(a[0] - 10, a[1]))) > .2, 'round'); assert.ok(q.every(a => a[1] < .01 || a[0] > 8.9), 'close to the plan'); assert.deepEqual(softPath([[0, 0], [2, 0]]).length, 7); });
