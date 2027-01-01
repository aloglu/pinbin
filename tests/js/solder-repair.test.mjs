import test from 'node:test';
import assert from 'node:assert/strict';
import { take } from '../../pinbin/static/js/records.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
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
