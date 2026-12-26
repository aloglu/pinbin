// The small program that the server starts for each question about a project. Here it runs as the server runs it: one job in, one answer out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sample } from './load.mjs';

const all = sample(true), WORKER = fileURLToPath(new URL('../../pinbin/node/worker.js', import.meta.url));
const ask = job => JSON.parse(execFileSync(process.execPath, [WORKER], { input: JSON.stringify(job) }).toString());

test('tell: everything about a project, as text', () => {
  const t = ask({ do: 'tell', workshop: all, project: 'meter' }); assert.match(t, /^# .+ \(meter\)\n/);
  for (const h of ['Checks', 'Parts', 'Wires: id, name, from, to, color', 'Steps: x is done.', 'If something is wrong']) assert.ok(t.includes('\n## ' + h), h);
  assert.match(t, /\nVariants: .*, chosen/); assert.ok(!t.includes('undefined')); assert.ok(!t.includes('\u00a0'), 'a plain space is easier for an agent');
  assert.match(ask({ do: 'tell', workshop: all, project: 'night' }), /\n## Pins that Pinbin chose\n\w+ = /); assert.equal(ask({ do: 'tell', workshop: all, project: 'nobody' }), null);
});
test('check: a project that is right, and one that is wrong', () => {
  const check = (after, more = {}) => ask({ do: 'check', before: all, after, projects: ['meter'], fits: [], stay: [], ...more }), good = check(all);
  assert.deepEqual(good.wrong, []); assert.equal(good.projects.meter.wrong, undefined); assert.ok(good.projects.meter.steps.length > 20); assert.deepEqual(good.projects.meter.old, good.projects.meter.steps);
  const bad = structuredClone(all); bad.project.find(p => p.id == 'meter').with.r1.legs = { 1: 'ON', 2: 'NOWHERE' }; assert.match(check(bad).projects.meter.wrong.join(), /only one leg goes to NOWHERE/);
  const fit = structuredClone(all); fit.part.find(p => p.id == 'r220').fit = { ohm: 0 }; const l = check(fit, { fits: ['r220'] }); assert.match(l.wrong.join(), /ohm must be a number/); assert.deepEqual(l.projects.meter.wrong, l.wrong);
});
test('shapes and sizes', () => {
  assert.deepEqual(ask({ do: 'shapes', all: [] }), []); assert.ok(ask({ do: 'shapes', all: [['thing', {}, []]] }).length); const wide = all.part.find(p => p.id == 'uno');
  assert.deepEqual(ask({ do: 'sizes', all: [[wide, { w: 80, h: 60, d: 20 }], [wide, { w: 60, h: 40, d: 20 }]] }), [null, [75, 54]]); // Its drawing is 74.8 × 53.34 mm: tests/parts.json
});
