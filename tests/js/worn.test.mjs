import test from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './load.mjs';
import { take } from '../../pinbin/static/js/records.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { ST } from '../../pinbin/static/js/state.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
import { wrongData } from '../../pinbin/node/agent.js';
import { wrongSolder } from '../../pinbin/node/solder-data.js';

const records = sample();
take({ draft: [], ...records });
takeFits();
const meter = records.project.find(p => p.id == 'meter'), night = records.project.find(p => p.id == 'night');
const steps = pr => pr.steps().flatMap(g => g[1]);
const titles = ['Battery protection', 'Case and skin', 'Charging and USB', 'When to take it off'];

test('wear requires a solder board and exactly one battery', () => {
  assert.deepEqual(wrongData(night), []);
  assert.match(wrongData({ ...night, worn: true }).join(), /Leave out worn.*desk test.*board for solder/);
  assert.deepEqual(wrongSolder(meter), []);
  assert.deepEqual(wrongSolder({ ...meter, worn: true }), []);
  for (const worn of [1, false, 'yes']) assert.match(wrongSolder({ ...meter, worn }).join(), /Set worn to true/);
  const usb = structuredClone(meter);
  delete usb.with.bat;
  assert.match(wrongSolder({ ...usb, worn: true }).join(), /exactly one battery.*protection.*desk/);
  const two = { ...meter, worn: true, with: { ...meter.with, spare: meter.with.bat } };
  assert.match(wrongSolder(two).join(), /exactly one battery/);
});

test('both variants keep all earlier checks and steps and end with the desk test', () => {
  for (const v of meter.variants) {
    ST.v.meter = v.id;
    const before = makeSolder(meter, meter.plan), after = makeSolder({ ...meter, worn: true }, meter.plan);
    assert.ok(!before.checks().some(c => titles.includes(c[1])));
    const added = after.checks().filter(c => titles.includes(c[1]));
    assert.deepEqual(added.map(c => c[1]), titles);
    assert.ok(added.every(c => c[0] == 'check'));
    assert.match(added[0][2], /own protection circuit.*maker.*agent.*cannot confirm.*use a different battery.*burn your skin/);
    assert.match(added[1][2], /hard, closed case.*no metal.*battery and all solder.*press.*bend.*hole.*skin/);
    assert.match(added[2][2], /Never wear it while it charges.*USB.*Stay with it/);
    assert.match(added[3][2], /immediately.*warm.*swells.*wet.*smells.*Do not sleep.*Nobody has checked/);
    assert.deepEqual(after.checks().filter(c => !titles.includes(c[1])), before.checks());
    assert.equal(after.steps().at(-1)[0], 'Before you wear it');
    const list = steps(after), last = list.pop();
    assert.deepEqual(list, steps(before));
    assert.equal(last.t, 'Test on the desk before you wear it');
    assert.match(last.b, /battery power.*USB out.*desk for several hours.*Stay with it.*stay cool, stop.*Close the case.*Only then/);
  }
});
