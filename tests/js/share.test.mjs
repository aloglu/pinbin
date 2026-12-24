// A visitor with a link gets fewer records than the owner. The steps, the wires and the checks must still be the same.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, python, sample } from './load.mjs';

const all = sample(), shown = JSON.parse(python(`import json, sys
from pinbin.share import shown
now = json.load(sys.stdin)
print(json.dumps({p["id"]: shown(now, p["id"])[1] for p in now["project"]}))`, JSON.stringify(all)));
const plain = x => JSON.parse(JSON.stringify(x));
const told = `(id => { const pr = PLAN[id]; return { needs: needsOf(pr).map(n => n[0]).sort(), steps: pr.steps(), wires: pr.wires(), checks: pr.checks(), help: pr.help(), program: pr.program }; })`;

for (const { id } of all.project) test(`a visitor sees the same ${id} as the owner`, async () => {
  const owner = await load({ ...all, build: [] }), guest = await load({ ...shown[id], project: shown[id].project });
  assert.deepEqual(plain(guest(told)(id)), plain(owner(told)(id)));
  assert.deepEqual(shown[id].part.map(p => p.id).sort(), plain(guest(told)(id)).needs); // Every part that it needs, and no other one
});

test('the marks of the owner stay out of a shared page, and a visitor saves nothing', async () => {
  const kept = { 'pinbin-want': JSON.stringify({ kadran: { done: { 'solder-safely': true }, variant: 'd0' } }) }, asked = [];
  const run = await load(shown.kadran, { localStorage: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }, fetch: async u => { asked.push(u); throw Error(); } }), before = kept['pinbin-want'];
  run(`ST.guest = 'project-kadran'; forgetWants(); syncBuilds()`);
  assert.equal(run('NOW.kadran.count'), 0);
  const [first, second] = plain(run('PLAN.kadran.variants.map(v => v.id)'));
  assert.equal(run('ST.v.kadran'), first);
  run(`want('kadran', { variant: '${second}' }, 'x'); syncBuilds(); saveWaiting(); news()`); await run('line');
  assert.equal(run('ST.v.kadran'), second); // They can look at the other variant
  assert.deepEqual(asked, []); assert.equal(kept['pinbin-want'], before);
});
