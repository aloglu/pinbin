// Projects: what the marks of a person become in the records, on one device and on two, with and without a connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { load, WORDS_ONLY as FILES } from './page.mjs';

const py = (code, input = '') => execFileSync(process.env.PYTHON || 'python3', ['-c', code], { cwd: new URL('../..', import.meta.url), input, maxBuffer: 1e8 }).toString();
// The real plans, and the sample workshop with the parts that they need
const { SOLDERED, part, buy, project, draft } = JSON.parse(py(`import json, tempfile
from pinbin.kinds import SOLDERED
from pinbin.store import Store
from tests.new.sample import fill
with tempfile.TemporaryDirectory() as d:
    fill(d, True, True)
    s = Store(d + "/pinbin.db"); a = s.all(); s.close()
print(json.dumps({"SOLDERED": SOLDERED, **{k: a[k] for k in ("part", "buy", "project", "draft")}}))`));

// A server in a few lines: it keeps the builds, and it refuses a change of a field that changed in the meantime, as store.py does.
function server(build = []) {
  const s = { version: 1, build, sent: [], off: false, part, project };
  const now = () => ({ version: s.version, part: s.part, buy, project: s.project, draft: s.draft || [], build: structuredClone(s.build) });
  s.fetch = async (url, o) => {
    if (s.off) throw new Error('No connection');
    if (!o) return url.endsWith('=' + s.version) ? { ok: false, status: 204 } : { ok: true, status: 200, json: async () => now() };
    const body = JSON.parse(o.body), no = (status, detail) => ({ ok: false, status, json: async () => ({ detail }) });
    if (s.refuse) return no(422, s.refuse);
    for (const a of body.actions) {
      const b = s.build.find(x => x.id == a.id);
      if (a.do == 'create') { if (b) return no(409, 'used'); s.build.push({ ...a.data, id: a.id, rev: 1, at: {} }); }
      if (a.do == 'edit') {
        if (Object.keys(a.set).some(k => (b.at[k] || 1) > a.rev)) return no(409, 'changed');
        b.rev++; for (const k in a.set) { b[k] = a.set[k]; b.at[k] = b.rev; }
      }
    }
    s.version++; s.sent.push(body);
    return { ok: true, status: 200, json: async () => ({ change: s.version, again: false, workshop: now() }) };
  };
  return s;
}
function device(s, kept = {}, parts = s.part) {
  const store = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  const more = { fetch: s.fetch, localStorage: store, ST: { v: {}, wire: {}, tab: {}, at: {}, sel: null, pal: false }, M3: undefined, paint: () => {}, setTimeout: f => setTimeout(f, 0),
    console: { ...console, warn() {} }, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }, SOLDERED, structuredClone };
  const run = load(FILES, { version: s.version, part: parts, buy, project: s.project, draft: s.draft || [], build: structuredClone(s.build) }, more);
  run('globalThis.SAID = []; toast = msg => SAID.push(msg); syncBuilds()');
  return { js: run, said: () => [...run('SAID')], kept, done: (id, n, yes = true) => run(`setDone(PLAN.${id}, flatSteps(PLAN.${id})[${n}], ${yes})`), state: id => (run('syncBuilds()'), run(`stateOf(PLAN.${id})[1]`)), news: () => run('saveWaiting(); line = line.then(() => refresh())') };
}

test('all projects are there, and the state of each follows from the records', () => {
  const d = device(server());
  assert.deepEqual([...d.js('projects().map(p => p.id)')].sort(), ['kadran', 'night', 'timer']);
  assert.equal(d.state('night'), 'Not started');
  assert.equal(d.state('kadran'), 'Waits for parts');
  assert.equal(device(server([{ id: 'b', rev: 1, project: 'timer', state: 'apart' }])).state('timer'), 'Taken apart');
  assert.equal(device(server([{ id: 'b', rev: 1, project: 'timer', state: 'built' }])).state('timer'), 'Built');
});

test('a done step shows at once and becomes a record', async () => {
  const s = server(), d = device(s), saved = d.done('night', 0);
  assert.match(d.state('night'), /^Step 2 of \d+$/);
  await saved;
  assert.deepEqual([s.sent[0].message, s.sent[0].actions[0].do, s.build[0].project, s.build[0].state], ['Done: Unplug everything', 'create', 'night', 'building']);
  assert.deepEqual([...s.build[0].done], ['unplug-everything']);
  assert.equal(d.kept['pinbin-want'], '{}');
  await d.done('night', 0, false);
  assert.deepEqual([...s.build[0].done], []);
  assert.equal(d.state('night'), 'Not started');
});

test('the last step makes it built, and one step back opens it again', async () => {
  const s = server(), d = device(s), n = d.js('flatSteps(PLAN.night).length');
  for (let i = 0; i < n; i++) d.done('night', i);
  await d.js('line');
  assert.equal(s.build[0].state, 'built'); assert.equal(s.build[0].done.length, n);
  assert.equal(d.state('night'), 'Built');
  await d.done('night', 3, false);
  assert.equal(s.build[0].state, 'building');
  assert.equal(d.state('night'), `Step 4 of ${n}`);
});

test('two devices at the same time: the marks of both count', async () => {
  const s = server(), a = device(s), b = device(s);
  await a.done('night', 0); await b.done('night', 1); // Both start without a build
  assert.deepEqual([...s.build[0].done], ['turn-the-breadboard', 'unplug-everything']); assert.equal(s.build.length, 1);
  await a.done('night', 2); await b.done('night', 0, false); // The other device goes back at the same time
  assert.deepEqual([...s.build[0].done], ['test-the-meter', 'turn-the-breadboard']);
  await a.news();
  assert.deepEqual([...a.js(`syncBuilds(); [...NOW.night.done]`)].sort(), [...s.build[0].done]);
});

test('without a connection the marks stay on the device, also after a new start', async () => {
  const s = server(), a = device(s);
  s.off = true;
  await a.done('night', 0); await a.done('night', 1);
  assert.match(a.state('night'), /^Step 3/); assert.equal(s.build.length, 0);
  assert.deepEqual(a.said().length, 1); // It says so once, not after each step
  const again = device(s, a.kept);
  assert.match(again.state('night'), /^Step 3/);
  s.off = false; await again.news();
  assert.equal(s.build[0].done.length, 2); assert.equal(again.kept['pinbin-want'], '{}');
});

test('a refused mark goes away, and the page says why', async () => {
  const s = server(), d = device(s);
  s.refuse = 'Not a step.';
  await d.done('night', 0);
  assert.deepEqual(d.said(), ['Not saved. Not a step.']); assert.equal(d.state('night'), 'Not started');
});

test('marks for a project that is gone do not stay forever', () => {
  const d = device(server(), { 'pinbin-want': '{"gone":{"done":{"a":true}}}' });
  d.js('saveWaiting()');
  assert.equal(d.js('Object.keys(WANT).length'), 0);
  assert.equal(device(server(), { 'pinbin-want': 'not JSON' }).state('night'), 'Not started');
});

test('a colour is kept, and the colour of the plan is not', async () => {
  const s = server(), d = device(s), wire = 'PLAN.night.wires()[0]', plan = d.js(`colourOf(${wire}.plan)`), id = d.js(wire + '.id');
  d.js(`recolour(PLAN.night, ${wire}, 'Purple')`); await d.js('line');
  assert.deepEqual({ ...s.build[0].wires }, { [id]: 'Purple' });
  assert.equal(d.js(`colourOf(${wire}.c)`), 'purple');
  assert.equal(d.state('night'), 'Not started'); // A colour is not work on the desk
  d.js(`recolour(PLAN.night, ${wire}, ${JSON.stringify(plan[0].toUpperCase() + plan.slice(1))})`); await d.js('line');
  assert.deepEqual({ ...s.build[0].wires }, {});
});

test('the other variant keeps the steps that both have, and names the wires that must go', async () => {
  const s = server(), d = device(s);
  await d.done('kadran', 0);
  const only = d.js(`(() => { const t = () => PLAN.kadran.wires().map(w => w.t), a = t(); ST.v.kadran = 'd0'; const b = t(); ST.v.kadran = 'v2'; return a.filter(x => !b.includes(x)); })()`);
  assert.ok(only.length > 0);
  await d.js(`want('kadran', { done: { [slug(${JSON.stringify(only[0])})]: true } }, 'x')`);
  await d.js(`want('kadran', { variant: 'd0' }, 'Variant')`);
  assert.equal(s.build[0].variant, 'd0');
  assert.match(d.state('kadran'), /^Step 2 /);
  assert.deepEqual([...d.js('leftOver(PLAN.kadran)')], [only[0]]);
});

test('a project that is built has its parts, and another project says so', async () => {
  const s = server([{ id: 'build-night-1', rev: 1, at: {}, project: 'night', state: 'built' }]), d = device(s);
  assert.match(d.js('takenSay(PLAN.timer)'), /Night light has/);
  assert.match(d.js('takenSay(PLAN.timer)'), /your only Arduino Uno and your only USB cable/);
  d.js(`takeApart(PLAN.night)`); await d.js('line');
  assert.equal(s.build[0].state, 'apart'); assert.equal(d.state('night'), 'Taken apart');
  assert.equal(d.js('takenSay(PLAN.timer)') || '', '');
  await d.done('night', 0); // A second try is a new build
  assert.deepEqual(s.build.map(b => [b.id, b.state]), [['build-night-1', 'apart'], ['build-night-2', 'building']]);
});

test('a project without a part record is left out, and the others stay', () => {
  const d = device(server(), {}, part.filter(p => p.id != 'lcd'));
  assert.deepEqual([...d.js('projects().map(p => p.id)')].sort(), ['kadran', 'night']);
});

test('the parts of a project say how many there are', () => {
  const d = device(server()), say = (id, n) => d.js(`haveSay(P['${id}'], ${n})`);
  assert.equal(say('btn', 1), '1 of 4');
  assert.equal(say('enc2', 1), '2 ordered');
  assert.equal(say('ledy', 1), '1, some');
  assert.equal(say('pb', 1), 'None');
});

test('the server accepts each step, wire and variant of each project', () => {
  const d = device(server()), all = d.js(`JSON.stringify(projects().flatMap(pr => (pr.variants || [{}]).map(v => { if (v.id) ST.v[pr.id] = v.id;
    return { project: pr.id, state: 'built', done: flatSteps(pr).map(s => slug(s.t)), wires: Object.fromEntries(pr.wires().map(w => [w.id, 'Red'])), ...v.id && { variant: v.id } }; })))`);
  const n = +py('import json, sys; from pinbin.kinds import check; l = json.load(sys.stdin); [check("build", b) for b in l]; print(len(l))', all);
  assert.equal(n, 4);
  for (const b of JSON.parse(all)) assert.equal(new Set(b.done).size, b.done.length, `${b.project}: two steps have the same name, so one mark would count for both`);
});

test('a project that comes in, changes or goes shows at once', () => {
  const s = server(), d = device(s), now = more => d.js(`take(${JSON.stringify({ version: 2, part, buy, project, build: [], ...more })}); syncBuilds(); projects().map(p => p.name + ' ' + p.goal)`), night = project.find(p => p.id == 'night');
  const key = d.js('PLAN.night.key3()'), obj = d.js('PLAN.night');
  now({}); assert.equal(d.js('PLAN.night'), obj, 'the same project is not made again');
  const other = { ...night, id: 'second', rev: 1, name: 'Second light' };
  assert.ok([...now({ project: [...project, other] })].some(n => n.startsWith('Second light')));
  assert.ok([...now({ project: [{ ...night, rev: 9, goal: 'Another goal' }] })].some(n => n.endsWith('Another goal')));
  assert.notEqual(d.js('PLAN.night.key3()'), key, 'a new version gets a new 3D model');
  assert.deepEqual([...now({ project: [] })].map(n => n.split(' ')[0]), ['Kadran']);
});

test('a draft is a whole project, and no other list knows it', async () => {
  const s = server(); s.draft = structuredClone(draft);
  const d = device(s), has = "Object.keys(P).includes('r470')";
  assert.deepEqual([...d.js('drafts().map(p => p.id)')], ['draft-1']);
  assert.equal(d.js("projects().some(p => p.draft)"), false);
  assert.equal(d.js("syncBuilds(); stateOf(PLAN['draft-1'])[1]"), 'Draft');
  assert.ok(d.js("PLAN['draft-1'].steps().length") > 5 && d.js("PLAN['draft-1'].wires().length") > 5);
  assert.deepEqual([d.js(has), d.js('P.r470.name'), d.js('P.r470.ghost')], [false, 'Resistor, 470 Ω', 1]); // Its new part has a name, and it is in no list
  assert.equal(d.js("usesOf('ledr').some(([p]) => p.draft)"), false);
  assert.equal(d.js("alsoSay(DRAFTS['draft-1'])"), ' Keep also adds Resistor, 470 Ω to your parts and puts 5 × Resistor, 470 Ω on your shopping list.');
  // A new version of the draft
  s.draft[0].rev = 2; s.draft[0].show.goal = 'Another goal.'; s.version++;
  await d.news(); assert.equal(d.js("PLAN['draft-1'].goal"), 'Another goal.');
  // Kept: the part and the project are real, and the draft is gone
  const [r470, dim] = s.draft[0].actions; s.draft = []; s.version++;
  s.part = [...s.part, { ...r470.data, id: 'r470', rev: 1, owned: 0 }]; s.project = [...s.project, { ...dim.data, plan: draft[0].show.plan, id: 'dim', rev: 1 }];
  await d.news();
  assert.deepEqual([d.js(has), d.js('P.r470.ghost'), d.js('drafts().length'), d.js("!!PLAN['draft-1']"), d.js("projects().some(p => p.id == 'dim')"), d.js("DRAFT_OF['draft-1']")], [true, undefined, 0, false, true, 'dim']);
});

test('a draft of a project and a part that exist: both stay as they are, and Keep says what it changes', () => {
  const s = server(), night = project.find(p => p.id == 'night'), led = part.find(p => p.id == 'ledr');
  s.draft = [{ id: 'draft-7', rev: 1, project: 'night', show: { ...night, goal: 'New.' }, parts: [{ ...led, name: 'Other LED', care: 'Careful.' }], actions: [{ do: 'edit', id: 'night', rev: 1, set: { goal: 'New.' } }, { do: 'edit', id: 'ledr', rev: 1, set: { care: 'Careful.', name: 'Other LED' } }] }];
  const d = device(s);
  assert.deepEqual([d.js("PLAN['draft-7'].goal"), d.js('PLAN.night.goal'), d.js('P.ledr.name'), d.js('P.ledr.ghost')], ['New.', night.goal, led.name, undefined]);
  assert.equal(d.js("alsoSay(DRAFTS['draft-7'])"), ' Keep also replaces what is in Night light now and changes Other LED (Advice, Name).');
});

test('steps and wires are made once, and again when something changes', () => {
  const d = device(server()), same = () => d.js('PLAN.night.steps() == PLAN.night.steps() && flatSteps(PLAN.night) == flatSteps(PLAN.night) && PLAN.night.wires() == PLAN.night.wires()');
  assert.equal(same(), true);
  d.js("globalThis.W0 = PLAN.night.wires(); const w = W0.find(w => !w.bare); globalThis.ID = w.id; ST.wire.night = { [w.id]: 'Purple' }");
  assert.deepEqual([d.js('PLAN.night.wires() == W0'), d.js('PLAN.night.wires().find(w => w.id == ID).c == COLOURS.Purple'), same()], [false, true, true]);
  d.js("globalThis.K0 = PLAN.kadran.steps(); ST.v.kadran = PLAN.kadran.variants[1].id"); assert.equal(d.js('PLAN.kadran.steps() == K0'), false);
  assert.throws(() => d.js('PLAN.night.steps().push(1)'), /extensible|read only|frozen/); // Everybody gets the same list, so nobody may change it
});
