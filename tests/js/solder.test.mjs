// The planner for a board that you solder, on a small board that lives only here. The check of a real board is in solder-project.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { netsOf, planSolder, solderer, wireOrder } from '../../pinbin/node/solder-planner.js';
import { P, PLAN } from '../../pinbin/static/js/engine/core.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { softPath } from '../../pinbin/static/js/engine/solder.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
import { take } from '../../pinbin/static/js/records.js';
import { sample } from './load.mjs';

test('a small board: the planner goes around points, picks a free pin and keeps a capacitor direct', () => {
  const small = { cols: 10, rows: 10, pitch: 2.54, size: [30, 30], most: 2, posts: [], keep: [[-30, 2, 30, 30]], at: { P1: [2, 9], P2: [5, 9], P3: [8, 9], A: [2, 2], M: [5, 5], N: [5, 7], B: [8, 2] }, always: ['P1', 'P2', 'P3', 'A', 'B', 'M', 'N'],
    move: { cap: { pads: { c1: [0, 0], c2: ['n', 0] }, spans: [1, 2], body: [1.8, .95], turns: [0, 1], near: [['c1', 'A', 9]] } }, nets: { one: { job: 's', pins: ['P1', 'P3'], pads: ['A', 'c1'] }, two: { job: 's', pins: ['P1', 'P3'], pads: ['B'] }, mid: { job: 'g', pins: ['P2'], pads: ['M', 'c2'] } }, together: [['c1', 'A']], variants: { all: {}, less: { without: 'two', join: ['one', 'B'] } } };
  const S = solderer(small), run = () => { const { s } = S.search({ seed: 3, steps: 6000 }); return { s, ...S.refine(s, 'all', { seed: 3, ms: 300 }) }; }, r = run(), places = S.padsOf(r.s); assert.deepEqual(r.J.bad, []); assert.equal(r.J.crossings, 0); assert.ok(r.wires.some(w => [w.a, w.b].sort().join() == 'A,c1')); assert.deepEqual([r.s.pin.one, r.s.pin.two], ['P1', 'P3'], 'the pins that need no crossing');
  const own = { at: places, pin: r.s.pin, wires: { all: r.wires } }; assert.deepEqual(S.judge(r.wires, places, netsOf(small, own, 'all')).bad, []); const l = S.variant(r.s, r.wires, 'less'); assert.deepEqual(l.J.bad, []); own.wires.less = l.wires; assert.deepEqual(S.judge(l.wires, places, netsOf(small, own, 'less')).bad, []); assert.ok(!l.wires.some(w => [w.a, w.b].includes('P3')));
  for (const v of ['all', 'less']) { const W = wireOrder(small, own, v), seen = {}; assert.equal(W.length, own.wires[v].length); assert.match(W.map(w => w.job).join(''), /^g+s+$/); assert.equal(new Set(W.map(w => w.id)).size, W.length); // Every wire starts where solder already is
    for (const w of W) { const s = seen[w.net] ||= new Set([w.net == 'mid' ? 'P2' : r.s.pin[w.net]]); assert.ok(s.has(w.a) && !s.has(w.b), w.id); s.add(w.b); assert.ok(Math.hypot(...S.XY(places[w.a]).map((q, i) => q - w.path[0][i])) < .02, w.id + ' runs the wrong way'); } }
  assert.throws(() => solderer({ ...small, keep: [[-30, -30, 30, 30]] }), /No place for cap/); assert.ok(S.SPOT.cap.every(p => p.bx[3] <= 2 + 1e-6), 'no part on a forbidden area');
  const tight = { ...small, keep: [], move: { a: { pads: { a1: [0, 0] }, body: [20, 20], turns: [0] }, b: { pads: { b1: [0, 0] }, body: [20, 20], turns: [0] } }, nets: { x: { job: 's', pads: ['a1', 'b1'] } }, variants: { all: {} } };
  assert.throws(() => solderer(tight).search({ seed: 1, steps: 10 }), /Parts do not fit together/);
});
test('a wire between two rows of points bends around them', () => { const row = Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['w' + i, [i + 3, 5]])), n = { cols: 10, rows: 10, pitch: 2.54, size: [30, 30], most: 2, posts: [], keep: [], at: { A: [5, 2], B: [5, 8], ...row }, always: Object.keys(row), move: {}, nets: { x: { job: 's', pads: ['A', 'B'] } }, variants: { v: {} } }, S = solderer(n), r = S.route({ place: {}, pin: {}, order: { v: { x: ['A', 'B'] } } }, 'v'); assert.deepEqual(r.J.bad, []); assert.ok(r.wires[0].path.length > 2 && r.J.len > 15.3 && r.J.len < 24, r.J.len); });
test('round bends start and end on the same points', () => { const p = [[0, 0], [10, 0], [10, 10]], q = softPath(p); assert.deepEqual(q[0], p[0]); assert.deepEqual(q.at(-1), p[2]); assert.ok(Math.min(...q.map(a => Math.hypot(a[0] - 10, a[1]))) > .2, 'round'); assert.ok(q.every(a => a[1] < .01 || a[0] > 8.9), 'close to the plan'); assert.deepEqual(softPath([[0, 0], [2, 0]]).length, 7); });

test('planSolder plans a board with socket rows, edges, helps, variants, and legless parts', async () => {
  const records = sample(); take({ draft: [], ...records }); takeFits();
  // Add a custom part with explicit solder.body (box + round), a vertical socketed part, and a bare part without body/stand
  const extra = [
    { id: 'box-s', rev: 1, owned: 1, name: 'Box sensor', type: 'Sensors', fit: { body: [{ x: 1.27, y: 0, w: 5, h: 3 }, { a: [0, 0], b: [2.54, 0], r: 1 }], solder: { me: 'the box sensor', plain: true, legs: [['1', 0, 0], ['2', 1, 0]], ways: [{ from: '1', to: '2', ohm: 1000 }] } } },
    { id: 'bare-s', rev: 1, owned: 1, name: 'Bare jumper', type: 'Small parts', fit: { solder: { me: 'the bare part', plain: true, legs: [['1', 0, 0], ['2', 1, 0]], ways: [{ from: '1', to: '2', ohm: 1000 }] } } },
    { id: 'vmod', rev: 1, owned: 1, name: 'Vertical mod', type: 'Sensors', fit: { solder: { me: 'the vertical module', seat: true, z: 2, legs: [['VCC', 0, 0], ['GND', 0, 1], ['OUT', 0, 2]], gets: [['VCC', 2.5, 3.6]], ma: 5 } } },
    { id: 'tiny-pcb', rev: 1, owned: 1, name: 'Tiny board', type: 'Boards to build on', fit: { solder: { board: { cols: 2, rows: 2, size: [10, 10], most: 2, posts: [] } } } },
    { id: 'pad-s', rev: 1, owned: 1, name: 'Foam pad', type: 'Screws and covers', fit: { solder: { me: 'the pad', z: 5 } } },
    { id: 'sledr', rev: 1, owned: 1, name: 'Red LED', type: 'Lights', shape: { ready: 'led', color: 'red' }, fit: { body: [{ a: [1.27, 0], b: [1.27, 0], r: 2.9 }], solder: { me: 'the red LED', legs: [['plus', 0, 0], ['minus', 1, 0]], say: { plus: 'long leg', minus: 'short leg' }, put: 'Long leg into {at plus}, short into {next plus minus}.', ways: [{ from: 'plus', to: 'minus', one: 1, v: 2, max: 20 }] } } },
    { id: 'sledg', rev: 1, owned: 1, name: 'Green LED', type: 'Lights', shape: { ready: 'led', color: 'green' }, fit: { like: 'sledr', me: 'the green LED', ways: [{ from: 'plus', to: 'minus', one: 1, v: 1.9, max: 20 }] } },
    { id: 'snpn', rev: 1, owned: 1, name: 'Transistor', type: 'Small parts', shape: { ready: 'to-92', text: 'TEST', below: 'NPN' }, fit: { body: [{ x: 0, y: .65, w: 4.8, h: 3.6 }], flat: [0, -1], solder: { me: 'the transistor', legs: [['C', -1, 0], ['B', 0, 0], ['E', 1, 0]], put: 'Put C into {at C}, B into {at B}, E into {at E}.', ways: [{ from: 'B', to: 'E', gate: 1, one: 1, v: .7, gain: 40 }, { from: 'C', to: 'E', one: 1, press: 1, max: 500 }] } } },
  ];
  take({ draft: [], ...records, part: [...records.part, ...extra] }); takeFits();

  // 1. Socket rows + helps + variants + all four edges + electrolytic cap + explicit body + bare part + legless pad
  const proj = {
    id: 'auto1', name: 'Auto board', goal: 'Tests solder planning.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3', P1: 'S1', P2: 'S2', P3: 'OPT' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'row for the bottom' },
      vmod: { part: 'vmod', legs: { VCC: '3V3', GND: 'GND', OUT: 'S1' } },
      rv: { part: 'row-a', n: 3, under: 'vmod', me: 'the module row' },
      cap: { part: 'c104', helps: 'vmod', legs: { 1: '3V3', 2: 'GND' } },
      big: { part: 'cap-big', edge: 'top', legs: { plus: '3V3', minus: 'GND' } },
      boxs: { part: 'box-s', edge: 'right', legs: { 1: 'OPT', 2: 'GND' } },
      bares: { part: 'bare-s', edge: 'bottom', legs: { 1: 'S2', 2: 'GND' } },
      res: { part: 'r100000', edge: 'left', legs: { 1: '3V3', 2: 'S2' } },
      pad: { part: 'pad-s' },
    },
    nets: { '3V3': { job: 'power' } },
    variants: [
      { id: 'v1', name: 'V1', title: 'V1: P3 on sensor', say: 'Uses P3.', on: ['boxs.1'] },
      { id: 'v2', name: 'V2', title: 'V2: P3 free', say: 'P3 is free.', on: ['boxs.1'], legs: { 'main.P3': null, 'boxs.1': '3V3' } },
    ],
    solder: [{ on: ['res'] }, { on: ['cap'] }, { on: ['big'] }, { on: ['boxs'] }, { on: ['bares'] }, { on: ['rtop'] }, { on: ['rbot'] }, { on: ['rv'] }],
    stages: [{ name: 'Try', try: [{ t: 'Check USB', b: 'Plug in USB.' }] }],
  };
  const r = planSolder(proj, { ms: 12000 });
  assert.equal(r.bad, undefined, r.bad);
  const pr = makeSolder(proj, r.plan);
  assert.deepEqual(pr.wrong(), []);
  assert.equal(pr.checks().filter(c => c[0] == 'stop').length, 0);
  assert.ok(r.plan.wires.v1.length > 0 && r.plan.wires.v2.length > 0);
  assert.equal(Math.min(pr.AT['res.1'][0], pr.AT['res.2'][0]), 1, 'edge left');
  assert.equal(Math.max(pr.AT['boxs.1'][0], pr.AT['boxs.2'][0]), 14, 'edge right');
  assert.equal(Math.min(pr.AT['big.plus'][1], pr.AT['big.minus'][1]), 1, 'edge top');
  assert.equal(Math.max(pr.AT['bares.1'][1], pr.AT['bares.2'][1]), 20, 'edge bottom');
  assert.ok(Array.isArray(r.plan.place.pad.mm), 'legless part placed in mm');
  // Socket rows get clean default step text and end pin pts when s.b / s.pts are omitted
  const allSteps = pr.steps().flatMap(g => g[1]), rowStep = allSteps.find(s => s.t == 'Upper row'), botStep = allSteps.find(s => s.t == 'Row for the bottom');
  assert.ok(rowStep && botStep, 'default titles strip only leading "the "');
  assert.equal(rowStep.pts.length, 2); assert.ok(rowStep.pts.every(k => typeof k == 'string' && k.startsWith('main.')), 'row step pts resolve to end seat pins');
  const [h0, h1] = rowStep.pts.map(k => pr.AT[k]);
  assert.equal(Math.abs(h0[0] - h1[0]) + Math.abs(h0[1] - h1[1]), 5, 'row step pts span all 6 holes');
  const m = rowStep.b.match(/^Solder the upper row \(6 holes\) from (.+) to (.+)\.$/);
  assert.ok(m, rowStep.b);
  assert.notEqual(m[1], m[2]);
  const sameRowH = pr.rowsOf.find(o => o.id == 'rtop').holes;
  assert.equal(Math.abs(sameRowH[0][0] - sameRowH.at(-1)[0]) + Math.abs(sameRowH[0][1] - sameRowH.at(-1)[1]), 5);

  // 2. Battery + tape (legless parts) + socket-row inference from solder.pts (without explicit under)
  const batProj = {
    id: 'batp', name: 'Bat board', goal: 'Battery board.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', plug: 'msock', legs: { GND: 'GND', '3V3': '3V3' } },
      rtop: { part: 'row-a', n: 6, me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, me: 'the lower row' },
      bsock: { part: 'socket-a', me: 'the battery socket', legs: { plus: 'BATP', minus: 'BATN' } },
      msock: { part: 'socket-a', me: 'the board socket', legs: { plus: 'ON', minus: 'BATN' } },
      sw: { part: 'switch-a', edge: 'left', legs: { 2: 'BATP', 3: 'ON' } },
      res: { part: 'r100000', legs: { 1: '3V3', 2: 'GND' } },
      bat: { part: 'battery-a', plug: 'bsock' },
      tape: { part: 'tape-a' },
      post: { part: 'post-a', n: 4 },
    },
    nets: { BATN: { job: 'ground' }, BATP: { job: 'power' }, ON: { job: 'power' }, '3V3': { job: 'power' } },
    solder: [{ on: ['res'] }, { on: ['sw'] }, { on: ['bsock'] }, { on: ['msock'] }, { on: ['rtop'], pts: ['main.P1', 'main.P6'] }, { on: ['rbot'], pts: ['main.5V', 'main.P9'] }],
    stages: [{ name: 'USB', try: [{ t: 'USB', b: 'Try USB.' }] }, { name: 'Bat', try: [{ t: 'Battery', b: 'Plug in battery.', on: ['bat'] }] }],
  };
  const br = planSolder(batProj, { ms: 8000 });
  assert.equal(br.bad, undefined, br.bad);
  assert.deepEqual(makeSolder(batProj, br.plan).wrong(), []);
  assert.deepEqual(br.plan.place.tape.mm, br.plan.place.bat.mm, 'tape sits under the battery');

  // 3. Missing socket row for a seat part and unmatched socket row both fail cleanly
  const noRow = structuredClone(proj); delete noRow.with.rv; noRow.solder = noRow.solder.filter(s => !s.on.includes('rv'));
  assert.match(planSolder(noRow).bad, /vmod needs a row of sockets/);
  const badRow = structuredClone(proj); badRow.with.rv.n = 4;
  assert.match(planSolder(badRow).bad, /rv has no matching row of 4 pins/);
  // 4. Impossible board (part larger than 2x2 board) fails cleanly
  const tiny = { ...proj, board: 'tiny-pcb' };
  assert.match(planSolder(tiny).bad, /No place for/);

  // 5. Ready-made LED (inherited via like) and TO-92 transistor plan, check, and draw cleanly on a solder board
  const ledProj = {
    id: 'ledp', name: 'LED switch', goal: 'Switches a green LED with a transistor.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3', P1: 'DRV' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      rb: { part: 'r100000', legs: { 1: 'DRV', 2: 'BASE' } },
      rl: { part: 'r100000', legs: { 1: '3V3', 2: 'ANODE' } },
      led: { part: 'sledg', legs: { plus: 'ANODE', minus: 'SINK' } },
      q1: { part: 'snpn', legs: { B: 'BASE', C: 'SINK', E: 'GND' } },
    },
    nets: { '3V3': { job: 'power' } },
    solder: [{ on: ['rb'], t: 'Base resistor' }, { on: ['rl'], t: 'LED resistor' }, { on: ['led'] }, { on: ['q1'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [{ name: 'Try', try: [{ t: 'Check LED', b: 'Plug in USB.' }] }],
  };
  const lr = planSolder(ledProj, { ms: 8000 });
  assert.equal(lr.bad, undefined, lr.bad);
  const lpr = makeSolder(ledProj, lr.plan);
  assert.deepEqual(lpr.wrong(), []);
  assert.equal(lpr.checks().filter(c => c[0] == 'stop').length, 0);
  const svg = lpr.flat([], []);
  assert.ok(svg.includes('#35b757'), 'green LED dome drawn in flat solder view');
  assert.ok(svg.includes('#26292c'), 'TO-92 transistor drawn in flat solder view');
  // The 3D model of a solder board with a ready-made LED and TO-92 transistor also builds cleanly
  const { Path2D, createCanvas } = await import('@napi-rs/canvas'), wasDoc = globalThis.document, wasPath = globalThis.Path2D;
  globalThis.document = { createElement: () => createCanvas(1, 1) }; globalThis.Path2D = Path2D;
  try {
    const T = await import('../../pinbin/static/vendor/three.module.min.js'), { models } = await import('../../pinbin/static/js/engine/models/index.js');
    PLAN[lpr.id] = lpr;
    const m = models(T).make(lpr.id);
    assert.ok(m?.g && m.it.length >= Object.keys(lpr.cast).length + lpr.wires().length + 1);
    assert.ok(m.it.some(o => o.userData.id == 'q1') && m.it.some(o => o.userData.id == 'led'));
  } finally {
    delete PLAN[lpr.id];
    if (wasDoc === undefined) delete globalThis.document; else globalThis.document = wasDoc;
    if (wasPath === undefined) delete globalThis.Path2D; else globalThis.Path2D = wasPath;
  }
});
