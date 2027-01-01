import test from 'node:test';
import assert from 'node:assert/strict';
import { take } from '../../pinbin/static/js/records.js';
import { highOf, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { bodyBoxOf, canOverlap, hitsRow } from '../../pinbin/static/js/engine/solder-fit.js';
import { makeSolder, solderCast } from '../../pinbin/static/js/engine/solder-project.js';
import { repairSolder } from '../../pinbin/node/solder-planner.js';
import { checkOne } from '../../pinbin/node/agent.js';
import { sample } from './load.mjs';

function meter(swap = false) {
  const data = sample();
  if (swap) data.part.find(o => o.id == 'sensor-a').fit.solder.legs = [['OUT', 0, 0], ['GND', 0, 1], ['VIN', 0, 2]];
  take({ draft: [], ...data });
  takeFits();
  return data.project.find(o => o.id == 'meter');
}

test('a corrected leg order changes only the paths to the two legs in each version', () => {
  const d = meter(true), old = structuredClone(d.plan);
  assert.equal(checkOne(d, true).moved, 1);
  const { plan } = checkOne(d, false);
  assert.deepEqual(d.plan, old);
  assert.deepEqual(plan.place, old.place);
  // wrong checks every path against all pads, including unwired legs.
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
  for (const { id } of d.variants) {
    const wires = plan.wires[id];
    assert.equal(wires.length, old.wires[id].length);
    for (const [i, w] of wires.entries()) {
      for (const k of [w.a, w.b]) {
        const [part, leg] = k.split('.');
        assert.equal(w.net, d.variants.find(v => v.id == id).legs?.[k] ?? d.with[part].legs[leg]);
      }
      const prior = old.wires[id][i];
      if ([w.a, w.b].some(k => ['sensor.OUT', 'sensor.VIN'].includes(k))) assert.notDeepEqual(w.path, prior.path);
      else assert.deepEqual(w, prior);
    }
  }
});

test('a missing branch is reconnected without moving parts', () => {
  const d = meter();
  d.plan.wires.a.splice(d.plan.wires.a.findIndex(w => w.net == 'HEAT'), 1);
  const { plan } = repairSolder(d);
  assert.deepEqual(plan.place, d.plan.place);
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
  assert.deepEqual(plan.wires.b, d.plan.wires.b);
  assert.deepEqual(plan.wires.a.filter(w => w.net != 'HEAT'), d.plan.wires.a);
  assert.equal(plan.wires.a.filter(w => w.net == 'HEAT').length, 1);
});

test('only the part that no longer fits moves', () => {
  const d = meter();
  d.plan.place.r1.x = -1;
  const { plan } = repairSolder(d);
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
  assert.ok(plan.place.r1.x > 0);
  assert.deepEqual(plan.place, { ...d.plan.place, r1: plan.place.r1 });
});

test('new projects and a different board arrangement use the full planner', () => {
  const d = meter();
  assert.equal(repairSolder({ ...d, plan: undefined }), null);
  assert.equal(repairSolder({ ...d, plan: { ...d.plan, boards: {} } }), null);
});

test('a renamed leg keeps the circuit and a correct wire path', () => {
  const d = meter();
  const prior = structuredClone(d.plan);
  for (const list of Object.values(d.plan.wires)) for (const w of list) {
    if (w.a == 'sensor.VIN') w.a = 'sensor.OLD';
    if (w.b == 'sensor.VIN') w.b = 'sensor.OLD';
  }
  d.plan.namedWires = true;
  d.plan.individualMounts = true;
  const { plan } = repairSolder(d);
  assert.deepEqual(plan, { ...prior, namedWires: true, individualMounts: true });
});

test('a lost socket row and a moved socketed part keep their other neighbors', () => {
  const d = meter(), old = structuredClone(d.plan);
  delete d.plan.place.rowscreen;
  const { plan } = repairSolder(d);
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
  assert.deepEqual(plan.place, old.place);
  d.plan.place.screen.x = -1;
  const next = repairSolder(d).plan;
  assert.deepEqual(makeSolder(d, next).wrong(), []);
  assert.notDeepEqual(next.place.screen, d.plan.place.screen);
  assert.deepEqual(next.place, { ...old.place, screen: next.place.screen, rowscreen: next.place.rowscreen });
});

// What agents do when the person has chosen one version: its changes become part of the project.
function only(d, id) {
  const v = d.variants.find(o => o.id == id), next = structuredClone(d);
  for (const [k, net] of Object.entries(v.legs || {})) { const [part, leg] = k.split('.'); if (net) next.with[part].legs[leg] = net; else delete next.with[part].legs[leg]; }
  Object.assign(next.wiring ||= {}, v.wiring);
  delete next.variants;
  return next;
}

test('a project keeps the wires of its chosen version when the versions go away', () => {
  const d = meter();
  assert.notDeepEqual(d.plan.wires.a, d.plan.wires.b);
  for (const { id } of d.variants) {
    const next = only(d, id), { plan } = repairSolder(next);
    assert.deepEqual(plan.place, d.plan.place);
    assert.deepEqual(plan.wires, { all: d.plan.wires[id] });
    assert.deepEqual(makeSolder(next, plan).wrong(), []);
  }
});

test('a version with another id or a new version starts from the closest saved wires', () => {
  const d = meter(), old = structuredClone(d.plan);
  d.variants = d.variants.map(v => ({ ...v, id: v.id + '2' }));
  assert.deepEqual(repairSolder(d).plan.wires, { a2: old.wires.a, b2: old.wires.b });
  d.variants = [...d.variants.map((v, i) => ({ ...v, id: 'ab'[i] })), { ...d.variants[1], id: 'c' }];
  assert.deepEqual(repairSolder(d).plan.wires, { ...old.wires, c: old.wires.b });
});

test('a version keeps its own wires, and the first of two equal versions counts', () => {
  const d = meter(), { a, b } = structuredClone(d.plan.wires);
  const turned = list => list.map((w, i) => i ? w : { ...w, a: w.b, b: w.a, path: [...w.path].reverse() });
  const some = a.filter(w => !['HEAT', 'RST'].includes(w.net));
  d.plan.wires = { a: some, b: turned(b) }; // The wires of b now have more in common with a than its own
  const own = repairSolder(d).plan.wires;
  assert.equal(own.a.length, a.length);
  assert.deepEqual(own.a.filter(w => some.some(o => o.net == w.net)), some);
  assert.deepEqual(own.b, turned(b));
  const next = only(d, 'b');
  next.plan.wires = { one: turned(b), two: b };
  assert.deepEqual(repairSolder(next).plan.wires.all, turned(b));
  // A wire counts only if both of its ends still belong together
  for (const end of ['a', 'b']) {
    next.plan.wires = { one: b.map(w => w.net == 'GND' ? { ...w, [end]: 'gone.1' } : w), two: turned(b) };
    assert.deepEqual(repairSolder(next).plan.wires.all, turned(b));
  }
});

test('a saved layout without wires gets all of them', () => {
  const d = meter(), old = structuredClone(d.plan);
  d.plan.wires = {};
  const { plan } = repairSolder(d);
  assert.deepEqual(plan.place, old.place);
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
  assert.equal(plan.wires.a.length, old.wires.a.length);
});

test('a path over an unrelated hole and a duplicate wire are repaired in just one version', () => {
  const d = meter();
  const old = structuredClone(d.plan);
  const wires = d.plan.wires.b;
  const w = wires.find(w => w.net == 'HEAT');
  w.path.splice(1, 0, wires.find(w => w.net == 'GND').path[0]);
  wires.push(structuredClone(wires[0]));
  assert.ok(makeSolder(d, d.plan).wrong().length);
  const { plan } = repairSolder(d);
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
  assert.deepEqual(plan.place, old.place);
  assert.deepEqual(plan.wires.a, old.wires.a);
  assert.deepEqual(plan.wires.b.filter(w => w.net != 'HEAT'), old.wires.b.filter(w => w.net != 'HEAT'));
});

test('keep a reversed socket row and the resistor anchor when correcting leg spacing', () => {
  const d = meter();
  // These are still the same six holes, from right to left.
  const row = d.plan.place.rowup;
  row.x += d.with.rowup.n - 1;
  row.turn = 2;
  d.plan.place.r1.span = 3;
  const { plan } = repairSolder(d);
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
  assert.deepEqual(plan.place, { ...d.plan.place, r1: { ...d.plan.place.r1, span: 4 } });
});

test('a new signal branch belongs after ground and before power', () => {
  const d = meter();
  const list = d.plan.wires.a;
  const old = list.splice(list.findIndex(w => w.net == 'HEAT'), 1)[0];
  list.push({ ...old, net: 'RETIRED' });
  const { plan } = repairSolder(d);
  const nets = plan.wires.a.map(w => w.net);
  assert.ok(!nets.includes('RETIRED'));
  assert.ok(nets.indexOf('HEAT') > nets.lastIndexOf('GND'));
  assert.ok(nets.indexOf('HEAT') < nets.indexOf('3V3'));
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
});

// The rows are 2.54 mm wide, and the second socket reaches 2.25 mm to each side of its two legs (see its model in tests/parts.json).
test('a part may not stand inside the body of a socket row', () => {
  const d = meter(), at = y => { const plan = structuredClone(d.plan); plan.place.mainsock.y = y; return makeSolder(d, plan).wrong().filter(t => /overlaps the screen socket/.test(t)); };
  assert.deepEqual(at(8), ['the second socket overlaps the screen socket']); // Its minus leg is one hole above the row
  assert.deepEqual(at(7), []);
  const old = structuredClone(d.plan);
  d.plan.place.mainsock.y = 8;
  const { plan } = repairSolder(d);
  assert.deepEqual(makeSolder(d, plan).wrong(), []);
  const { mainsock, ...others } = plan.place, { mainsock: _, ...before } = old.place;
  assert.deepEqual(others, before);
});

test('a small part may stand in the next hole beside a row', () => {
  const row = [0, 0, 20, 2.54];
  assert.equal(hitsRow(row, [3, 2.5, 6, 5]), false); // 0.04 mm: only the rounding of two sizes
  assert.equal(hitsRow(row, [3, 2.3, 6, 5]), true);
  assert.equal(hitsRow(row, [3, 2.54, 6, 5]), false);
});

test('a part below a raised module must be lower than its sockets', () => {
  const part = (high, more) => ({ f: { legs: [['plus', 0, 0], ['minus', 1, 0]], ...more }, p: { m3: ['ely', '10 µF', 5, high] } }), screen = { f: { seat: true, z: 5 }, p: {} };
  for (const [high, ok] of [[7, true], [8.5, true], [8.6, false], [12, false]]) {
    assert.equal(canOverlap(part(high), screen), ok);
    assert.equal(canOverlap(screen, part(high)), ok);
  }
  assert.equal(canOverlap(part(7, { z: 1 }), screen), false);
  assert.equal(canOverlap(part(7), { f: { seat: true, z: 3 }, p: {} }), false);
  assert.equal(canOverlap(part(7), { f: { z: 5 }, p: {} }), false);
  assert.equal(canOverlap(part(7), part(7)), false);
});

test('a round capacitor takes the room of its width, also without a body in its record', () => {
  const big = { f: { legs: [['plus', 0, 0], ['minus', 1, 0]] }, p: { m3: ['ely', '1000 µF 16 V', 10, 20] } };
  assert.deepEqual(bodyBoxOf(big, 0).map(v => +v.toFixed(2)), [-3.73, -5, 6.27, 5]); // The middle is between its legs, 1.27 mm from the first one
  assert.deepEqual(bodyBoxOf(big, 1).map(v => +v.toFixed(2)), [-5, -3.73, 5, 6.27]);
  assert.equal(highOf(big), 20);
});

test('a new plan keeps every part out of the socket rows, and a high part out from under the screen', () => {
  const data = sample(), big = data.part.find(p => p.id == 'cap-big');
  big.shape.high = 11; // Higher than the sockets of the screen
  take({ draft: [], ...data });
  takeFits();
  const d = { ...data.project.find(o => o.id == 'meter'), plan: undefined }, { plan } = checkOne(d, false), box = {};
  for (const o of Object.values(solderCast(d))) { const p = plan.place[o.id]; if (p?.x) box[o.id] = bodyBoxOf(o, p.turn || 0, p.span).map((v, i) => v + [p.x, p.y][i % 2] * 2.54); }
  const room = (a, b) => Math.min(Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  for (const row of ['rowup', 'rowlow', 'rowscreen']) for (const id in box) if (!['main', 'screen', row].includes(id)) assert.ok(room(box[row], box[id]) < .1, `${id} is inside ${row}`);
  assert.ok(room(box.big, box.screen) < 0, 'the high capacitor is below the screen');
});

// The first hole of the module and of its two rows, by hand: the rows are 5 holes apart and 6 holes long
test('the socket rows turn together with their module', () => {
  for (const [turn, main, rowlow] of [[1, [13, 14], [8, 14]], [2, [13, 19], [13, 14]], [3, [8, 19], [13, 19]]]) {
    const data = sample();
    data.part.find(p => p.id == 'board-a').fit.solder.turns = [turn];
    take({ draft: [], ...data });
    takeFits();
    const d = data.project.find(o => o.id == 'meter'), { plan } = repairSolder(d), at = ([x, y]) => ({ x, y, turn });
    assert.deepEqual(makeSolder(d, plan).wrong(), []);
    assert.deepEqual(plan.place, { ...d.plan.place, main: at(main), rowup: at(main), rowlow: at(rowlow) });
  }
});

test('a part without a correct place gets one, and the others stay', () => {
  for (const bad of [undefined, { x: 2.5, y: 12, turn: 0, span: 4 }, { x: 2, y: 12.5, turn: 0, span: 4 }]) {
    const d = meter();
    if (bad) d.plan.place.r1 = bad; else delete d.plan.place.r1;
    const { plan } = repairSolder(d), { r1, ...others } = plan.place, { r1: _, ...before } = d.plan.place;
    assert.deepEqual(makeSolder(d, plan).wrong(), []);
    assert.ok(Number.isInteger(r1.x) && Number.isInteger(r1.y));
    assert.deepEqual(others, before);
  }
});

test('a part that fits nowhere gives no repaired plan', () => {
  for (const far of [[['VIN', 0, 0], ['GND', 30, 0], ['OUT', 30, 1]], [['VIN', 0, 0], ['GND', 13, 0], ['OUT', 13, 9]]]) { // Longer than the board, and a place for it alone but not beside the others
    const data = sample();
    data.part.find(p => p.id == 'sensor-a').fit.solder.legs = far;
    take({ draft: [], ...data });
    takeFits();
    assert.ok(!repairSolder(data.project.find(o => o.id == 'meter'))?.plan);
  }
});

// The board has 14 columns and 20 rows. The knob reaches one hole to each side of its first hole and 5 holes down.
test('a part with an edge must touch that edge of the board', () => {
  const places = { left: [2, 8], right: [13, 8], top: [7, 1], bottom: [7, 15] };
  for (const edge in places) for (const k in places) {
    const d = meter(), [x, y] = places[k];
    d.with.knob.edge = edge;
    Object.assign(d.plan.place.knob, { x, y });
    assert.deepEqual(makeSolder(d, d.plan).wrong().filter(t => /edge/.test(t)), edge == k ? [] : [`the knob is not on the ${edge} edge`]);
  }
});

test('two bodies in one place are a mistake, also when their legs use different holes', () => {
  const d = meter(), bodies = () => makeSolder(d, d.plan).wrong().filter(t => / overlaps /.test(t));
  assert.deepEqual(bodies(), []);
  Object.assign(d.plan.place.caphalf, { x: 5, y: 12 }); // Both legs now stand between the two legs of the resistor
  assert.equal(bodies().length, 1);
  assert.match(bodies()[0], /capacitor.* overlaps .*resistor|resistor.* overlaps .*capacitor/);
});

test('the lowest height layer that leaves room below is 4, and a part without a model keeps its room', () => {
  const low = { f: { legs: [['1', 0, 0], ['2', 2, 0]] }, p: {} };
  assert.equal(canOverlap(low, { f: { seat: true, z: 4 }, p: {} }), true);
  assert.deepEqual(bodyBoxOf(low, 0).map(v => +v.toFixed(2)), [-1.3, -1.3, 6.38, 1.3]);
});
