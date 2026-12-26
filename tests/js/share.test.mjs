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
  const { needs } = plain(guest(told)(id)), lent = shown[id].part.flatMap(p => p.fit?.like || []); // A part can take its legs from another one
  assert.deepEqual(shown[id].part.map(p => p.id).sort(), [...new Set([...needs, ...lent])].sort()); // Every part that it needs, and no other one
  for (const p of shown[id].part) for (const x of p.src || []) assert.ok(x.url || Object.values(x).every(v => !v), 'a note of the owner in a source stays private');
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

test('the list To Buy as a message: only what is not ordered yet, and no price, note or order', async () => {
  const part = (id, name, model) => ({ id, name, model, type: 'Tools' }), row = (id, part, want, state, more) => ({ id, part, want, state, ...more });
  const run = await load({ part: [part('b', 'Wire, 25 m'), part('a', 'Sensor', 'GY-1'), part('c', 'Brush')], buy: [row('1', 'b', 2, 'buy', { price: '9 €', note: 'secret', order: 'Shop' }), row('2', 'a', 10, 'buy', { link: 'https://shop.example/a?b=1' }), row('3', 'c', 1, 'ordered'), row('4', 'c', 1, 'arrived')] });
  assert.equal(run('listText()'), '10 × Sensor (GY-1)\nhttps://shop.example/a?b=1\n\n2 × Wire, 25 m');
});
