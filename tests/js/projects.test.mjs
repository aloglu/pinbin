// Projects: what the marks of a person become in the records, on one device and on two, with and without a connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, python, sample } from './load.mjs';

const { part, buy, project, draft } = sample(true);

// A server in a few lines: it keeps the builds, and it refuses a change of a field that changed in the meantime, as store.py does.
function server(build = []) {
  const s = { version: 1, build, sent: [], off: false, part, project };
  const now = () => ({ version: s.version, part: s.part, buy, project: s.project, draft: s.draft || [], build: structuredClone(s.build) });
  s.fetch = async (url, o) => {
    if (s.off) throw new Error('No connection');
    if (s.out) return s.out;
    if (!o?.body) return url.endsWith('=' + s.version) ? { ok: false, status: 204 } : { ok: true, status: 200, json: async () => now() };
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
async function device(s, kept = {}, parts = s.part) {
  const store = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  const run = await load({ version: s.version, part: parts, buy, project: s.project, draft: s.draft || [], build: structuredClone(s.build) }, { fetch: s.fetch, localStorage: store, setTimeout: f => setTimeout(f, 0), console: { ...console, warn() {} } });
  run('globalThis.HEARD = []; hooks.toast = msg => HEARD.push(msg); syncBuilds()');
  return { js: run, said: () => [...run('HEARD')], kept, done: (id, n, yes = true) => run(`setDone(PLAN.${id}, flatSteps(PLAN.${id})[${n}], ${yes})`), state: id => (run('syncBuilds()'), run(`stateOf(PLAN.${id})[1]`)), news: () => run('saveWaiting(); queue(() => refresh())') };
}

test('all projects are there, and the state of each follows from the records', async () => {
  const d = await device(server());
  assert.deepEqual([...d.js('projects().map(p => p.id)')].sort(), ['meter', 'night', 'timer']);
  assert.equal(d.state('night'), 'Not started');
  assert.equal(d.state('meter'), 'Waits for parts');
  assert.equal((await device(server([{ id: 'b', rev: 1, project: 'timer', state: 'apart' }]))).state('timer'), 'Taken apart');
  assert.equal((await device(server([{ id: 'b', rev: 1, project: 'timer', state: 'built' }]))).state('timer'), 'Built');
});

test('a done step shows at once and becomes a record', async () => {
  const s = server(), d = await device(s), saved = d.done('night', 0);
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
  const s = server(), d = await device(s), n = d.js('flatSteps(PLAN.night).length');
  for (let i = 0; i < n; i++) d.done('night', i);
  await d.js('line');
  assert.equal(s.build[0].state, 'built'); assert.equal(s.build[0].done.length, n);
  assert.equal(d.state('night'), 'Built');
  await d.done('night', 3, false);
  assert.equal(s.build[0].state, 'building');
  assert.equal(d.state('night'), `Step 4 of ${n}`);
});

test('two devices at the same time: the marks of both count', async () => {
  const s = server(), a = await device(s), b = await device(s);
  await a.done('night', 0); await b.done('night', 1); // Both start without a build
  assert.deepEqual([...s.build[0].done], ['turn-the-breadboard', 'unplug-everything']); assert.equal(s.build.length, 1);
  await a.done('night', 2); await b.done('night', 0, false); // The other device goes back at the same time
  assert.deepEqual([...s.build[0].done], ['test-the-meter', 'turn-the-breadboard']);
  await a.news();
  assert.deepEqual([...a.js(`syncBuilds(); [...NOW.night.done]`)].sort(), [...s.build[0].done]);
});

test('without a connection the marks stay on the device, also after a new start', async () => {
  const s = server(), a = await device(s);
  s.off = true;
  await a.done('night', 0); await a.done('night', 1);
  assert.match(a.state('night'), /^Step 3/); assert.equal(s.build.length, 0);
  assert.deepEqual(a.said().length, 1); // It says so once, not after each step
  const again = await device(s, a.kept);
  assert.match(again.state('night'), /^Step 3/);
  s.off = false; await again.news();
  assert.equal(s.build[0].done.length, 2); assert.equal(again.kept['pinbin-want'], '{}');
});

test('signed out: the marks stay on the device, and the message has a button', async () => {
  for (const out of [{ type: 'opaqueredirect', status: 0 }, { status: 401, json: async () => ({ detail: 'Sign in.' }) }]) {
    const s = server(), d = await device(s);
    s.out = out;
    await d.done('night', 0); await d.done('night', 1);
    assert.match(d.state('night'), /^Step 3/);
    assert.equal(d.said().length, 1); assert.match(d.said()[0], /signed out/);
    s.out = null; await (await device(s, d.kept)).news();
    assert.equal(s.build[0].done.length, 2);
  }
});

test('a refused mark goes away, and the page says why', async () => {
  const s = server(), d = await device(s);
  s.refuse = 'Not a step.';
  await d.done('night', 0);
  assert.deepEqual(d.said(), ['Not saved. Not a step.']); assert.equal(d.state('night'), 'Not started');
});

test('marks for a project that is gone do not stay forever', async () => {
  const d = await device(server(), { 'pinbin-want': '{"gone":{"done":{"a":true}}}' });
  d.js('saveWaiting()');
  assert.equal(d.js('Object.keys(WANT).length'), 0);
  assert.equal((await device(server(), { 'pinbin-want': 'not JSON' })).state('night'), 'Not started');
});

test('a color is kept, and the color of the plan is not', async () => {
  const s = server(), d = await device(s), wire = 'PLAN.night.wires()[0]', plan = d.js(`colorOf(${wire}.plan)`), id = d.js(wire + '.id');
  d.js(`recolor(PLAN.night, ${wire}, 'Purple')`); await d.js('line');
  assert.deepEqual({ ...s.build[0].wires }, { [id]: 'Purple' });
  assert.equal(d.js(`colorOf(${wire}.c)`), 'purple');
  assert.equal(d.state('night'), 'Not started'); // A color is not work on the desk
  d.js(`recolor(PLAN.night, ${wire}, ${JSON.stringify(plan[0].toUpperCase() + plan.slice(1))})`); await d.js('line');
  assert.deepEqual({ ...s.build[0].wires }, {});
});

test('the other variant keeps the steps that both have, and names the wires that must go', async () => {
  const s = server(), d = await device(s);
  await d.done('meter', 0);
  const only = d.js(`(() => { const t = () => PLAN.meter.wires().map(w => w.t), a = t(); ST.v.meter = 'b'; const b = t(); ST.v.meter = 'a'; return a.filter(x => !b.includes(x)); })()`);
  assert.ok(only.length > 0);
  await d.js(`want('meter', { done: { [slug(${JSON.stringify(only[0])})]: true } }, 'x')`);
  await d.js(`want('meter', { variant: 'b' }, 'Variant')`);
  assert.equal(s.build[0].variant, 'b');
  assert.match(d.state('meter'), /^Step 2 /);
  assert.deepEqual([...d.js('leftOver(PLAN.meter)')], [only[0]]);
});

test('the same title cannot hide a different soldered wire', async () => {
  const d = await device(server([{ id: 'b', project: 'meter', state: 'building', variant: 'b', done: ['signal'] }]));
  const check = (a, b) => d.js("leftOver({ id: 'meter', variants: PLAN.meter.variants, wires: () => ST.v.meter == 'a' ? [{ t: 'Signal', a: 'x.1', b: 'y.1' }] : [{ t: 'Signal', a: '" + a + "', b: '" + b + "' }] })");
  assert.deepEqual([...check('x.1', 'z.1')], ['Signal']);
  assert.deepEqual([...check('y.1', 'x.1')], []);
  assert.equal(d.js('ST.v.meter'), 'b');
});

test('old marks for a test with a part name still count after expansion', async () => {
  const s = server([{ id: 'b', project: 'meter', state: 'building', variant: 'a', done: ['check-me'] }]);
  s.part = structuredClone(s.part);
  s.part.find(p => p.id == 'switch-a').fit.solder.test.t = 'Check {me}';
  const d = await device(s);
  assert.equal(d.js("isDone('meter', flatSteps(PLAN.meter).find(s => s.legacy == 'check-me'))"), true);
  assert.equal(d.js('NOW.meter.count'), 1);
});

test('a project that is built has its parts, and another project says so', async () => {
  const s = server([{ id: 'build-night-1', rev: 1, at: {}, project: 'night', state: 'built' }]), d = await device(s);
  assert.match(d.js('takenSay(PLAN.timer)'), /Night light has/);
  assert.match(d.js('takenSay(PLAN.timer)'), /your only Arduino Uno and your only USB cable/);
  d.js(`takeApart(PLAN.night)`); await d.js('line');
  assert.equal(s.build[0].state, 'apart'); assert.equal(d.state('night'), 'Taken apart');
  assert.equal(d.js('takenSay(PLAN.timer)') || '', '');
  await d.done('night', 0); // A second try is a new build
  assert.deepEqual(s.build.map(b => [b.id, b.state]), [['build-night-1', 'apart'], ['build-night-2', 'building']]);
});

test('a project without a part record is left out, and the others stay', async () => {
  const d = await device(server(), {}, part.filter(p => p.id != 'lcd'));
  assert.deepEqual([...d.js('projects().map(p => p.id)')].sort(), ['meter', 'night']);
});

test('the parts of a project say how many there are', async () => {
  const d = await device(server()), say = (id, n) => d.js(`haveSay(P['${id}'], ${n})`);
  assert.equal(say('btn', 1), '1 of 4');
  assert.equal(say('knob-a', 1), '2 ordered');
  assert.equal(say('ledy', 1), '1, not counted');
  assert.equal(say('pcb-a', 1), 'None');
});

test('the server accepts each step, wire and variant of each project', async () => {
  const d = await device(server()), all = d.js(`JSON.stringify(projects().flatMap(pr => (pr.variants || [{}]).map(v => { if (v.id) ST.v[pr.id] = v.id;
    return { project: pr.id, state: 'built', done: flatSteps(pr).map(s => slug(s.t)), wires: Object.fromEntries(pr.wires().map(w => [w.id, 'Red'])), ...v.id && { variant: v.id } }; })))`);
  const n = +python('import json, sys; from pinbin.kinds import check; l = json.load(sys.stdin); [check("build", b) for b in l]; print(len(l))', all);
  assert.equal(n, 4);
  for (const b of JSON.parse(all)) assert.equal(new Set(b.done).size, b.done.length, `${b.project}: two steps have the same name, so one mark would count for both`);
});

test('a project that comes in, changes or goes shows at once', async () => {
  const s = server(), d = await device(s), now = more => d.js(`take(${JSON.stringify({ version: 2, part, buy, project, build: [], ...more })}); syncBuilds(); projects().map(p => p.name + ' ' + p.goal)`), night = project.find(p => p.id == 'night');
  const key = d.js('PLAN.night.key3()'), obj = d.js('PLAN.night');
  now({}); assert.equal(d.js('PLAN.night'), obj, 'the same project is not made again');
  const other = { ...night, id: 'second', rev: 1, name: 'Second light' };
  assert.ok([...now({ project: [...project, other] })].some(n => n.startsWith('Second light')));
  assert.ok([...now({ project: [{ ...night, rev: 9, goal: 'Another goal' }] })].some(n => n.endsWith('Another goal')));
  assert.notEqual(d.js('PLAN.night.key3()'), key, 'a new version gets a new 3D model');
  const desk = () => JSON.parse(d.js('JSON.stringify(DESK)')); assert.deepEqual(desk(), []);
  now({}); assert.deepEqual(desk().map(t => [t.of, t.has.length]), [['meter', 5]], 'an earlier try comes from the record of its project');
  assert.deepEqual([...now({ project: [] })], []);
});

test('a draft is a whole project, and no other list knows it', async () => {
  const s = server(); s.draft = structuredClone(draft);
  const d = await device(s), has = "Object.keys(P).includes('r470')";
  assert.deepEqual([...d.js('drafts().map(p => p.id)')], ['draft-1']);
  assert.equal(d.js("projects().some(p => p.draft)"), false);
  assert.equal(d.js("syncBuilds(); stateOf(PLAN['draft-1'])[1]"), 'Draft');
  assert.ok(d.js("PLAN['draft-1'].steps().length") > 5 && d.js("PLAN['draft-1'].wires().length") > 5);
  assert.deepEqual([d.js(has), d.js('P.r470.name'), d.js('P.r470.ghost')], [false, 'Resistor, 470 Ω', 1]); // Its new part has a name, and it is in no list
  assert.equal(d.js("usesOf('ledr').some(([p]) => p.draft)"), false);
  assert.equal(d.js("alsoSay(DRAFTS['draft-1'])"), ' Keep also adds Resistor, 470 Ω to your parts and puts 5 × Resistor, 470 Ω on your To Buy list.');
  // A new version of the draft
  s.draft[0].rev = 2; s.draft[0].show.goal = 'Another goal.'; s.version++;
  await d.news(); assert.equal(d.js("PLAN['draft-1'].goal"), 'Another goal.');
  // Kept: the part and the project are real, and the draft is gone
  const [r470, dim] = s.draft[0].actions; s.draft = []; s.version++;
  s.part = [...s.part, { ...r470.data, id: 'r470', rev: 1, owned: 0 }]; s.project = [...s.project, { ...dim.data, plan: draft[0].show.plan, id: 'dim', rev: 1 }];
  await d.news();
  assert.deepEqual([d.js(has), d.js('P.r470.ghost'), d.js('drafts().length'), d.js("!!PLAN['draft-1']"), d.js("projects().some(p => p.id == 'dim')"), d.js("DRAFT_OF['draft-1']")], [true, undefined, 0, false, true, 'dim']);
});

test('a draft of a project and a part that exist: both stay as they are, and Keep says what it changes', async () => {
  const s = server(), night = project.find(p => p.id == 'night'), led = part.find(p => p.id == 'ledr');
  s.draft = [{ id: 'draft-7', rev: 1, project: 'night', show: { ...night, goal: 'New.' }, parts: [{ ...led, name: 'Other LED', care: 'Careful.' }], actions: [{ do: 'edit', id: 'night', rev: 1, set: { goal: 'New.' } }, { do: 'edit', id: 'ledr', rev: 1, set: { care: 'Careful.', name: 'Other LED' } }] }];
  const d = await device(s);
  assert.deepEqual([d.js("PLAN['draft-7'].goal"), d.js('PLAN.night.goal'), d.js('P.ledr.name'), d.js('P.ledr.ghost')], ['New.', night.goal, led.name, undefined]);
  assert.equal(d.js("alsoSay(DRAFTS['draft-7'])"), ' Keep also replaces what is in Night light now and changes Other LED (Advice, Name).');
});

test('steps and wires are made once, and again when something changes', async () => {
  const d = await device(server()), same = () => d.js('PLAN.night.steps() == PLAN.night.steps() && flatSteps(PLAN.night) == flatSteps(PLAN.night) && PLAN.night.wires() == PLAN.night.wires()');
  assert.equal(same(), true);
  d.js("globalThis.W0 = PLAN.night.wires(); const w = W0.find(w => !w.bare); globalThis.ID = w.id; ST.wire.night = { [w.id]: 'Purple' }");
  assert.deepEqual([d.js('PLAN.night.wires() == W0'), d.js('PLAN.night.wires().find(w => w.id == ID).c == COLORS.Purple'), same()], [false, true, true]);
  d.js("globalThis.K0 = PLAN.meter.steps(); ST.v.meter = PLAN.meter.variants[1].id"); assert.equal(d.js('PLAN.meter.steps() == K0'), false);
  assert.throws(() => d.js('PLAN.night.steps().push(1)'), /extensible|read only|frozen/); // Everybody gets the same list, so nobody may change it
});

test('the marks of a project with a long id arrive too', async () => {
  const long = 'a-very-long-id-' + 'x'.repeat(49), s = server(); s.project = [{ ...project.find(p => p.id == 'night'), id: long }];
  const d = await device(s); await d.js(`setDone(PLAN['${long}'], flatSteps(PLAN['${long}'])[0], true)`);
  assert.equal(long.length, 64); assert.equal(s.build.length, 1); assert.match(s.build[0].id, /^[a-z0-9][a-z0-9-]{1,63}$/); assert.equal(s.build[0].project, long);
});

test('the archive stands below the other projects, and nothing else changes', async () => {
  const s = server(), d = await device(s), rows = () => [...d.js('projectRows().map(f => f.head ? "head" : f.archive ? "archive" : f.to)')], set = async archived => { s.project = s.project.map(p => p.id == 'night' ? { archived, ...p, archived, rev: p.rev + 1 } : p); s.version++; await d.news(); };
  assert.ok(!rows().includes('archive')); d.js('globalThis.PLAN0 = PLAN.night; globalThis.KEY0 = PLAN.night.key3(); globalThis.USES0 = usesOf("uno").length');
  await set(true); assert.equal(rows().at(-1), 'archive'); assert.ok(!rows().includes('project-night'));
  assert.deepEqual([d.js('isArchived(PLAN.night)'), d.js('PLAN.night == PLAN0'), d.js('PLAN.night.key3() == KEY0'), d.js('PLAN.night.steps().length > 3')], [true, true, true, true]); // The same plan, so the picture stays
  assert.equal(d.js('usesOf("uno").length'), d.js('USES0') - 1); // Nobody builds it, so it needs no parts
  d.js('ST.archive = true'); assert.deepEqual(rows().slice(-2), ['archive', 'project-night']);
  assert.ok(d.js('findProjects("night").length') > 0); // The search finds it
  await d.js(`setDone(PLAN.night, flatSteps(PLAN.night)[0], true)`); d.js('syncBuilds()');
  assert.equal(d.js('usesOf("uno").length'), d.js('USES0')); assert.deepEqual([...d.js('holders("uno")')].map(x => x[0]), ['Night light']); // It has the parts, so they still count as used
  await set(undefined); assert.ok(rows().includes('project-night') && !rows().includes('archive'));
});

test('a pin of a board says what each project uses it for, but not when more pins have its name', async () => {
  const d = await device(server()), [id, key, say] = JSON.parse(d.js(`JSON.stringify(Object.keys(P).flatMap(id => (PINS[P[id].look] || []).map(q => [id, q.key || q.name, pinUse(id, q.key || q.name)])).find(x => x[2]))`)); // Any part with a pin that a project uses
  const read = l => d.js(`{ const p = P['${id}'], was = p.look; PINS.test = ${JSON.stringify(l)}.map((name, i) => ({ n: i + 1, name, role: '', say: '' })); p.look = 'test'; ST.cur = ['part', '${id}']; const t = read(['pin', 0]).text; p.look = was; t }`); // The part has its own drawing now, with another name
  assert.match(say, /it is for/); assert.ok(read([key, 'X']).includes(say), read([key, 'X'])); assert.match(read([key, key]), /no explanation/); assert.match(read(['X', key]), /no explanation/);
});

test('proxy and temporary refusals keep unsaved marks, warn once, and save later', async () => {
  for (const [status, body] of [[403, { detail: 'Blocked.' }], [408, {}], [429, {}], [404, {}], [422, {}]]) {
    const s = server(), real = s.fetch;
    let fail = true;
    s.fetch = async (url, o) => o?.body && fail ? { ok: false, status, json: async () => body } : real(url, o);
    const d = await device(s);
    await d.done('night', 0);
    await d.done('night', 1);
    assert.match(d.state('night'), /^Step 3/, `status ${status} must keep marks`);
    assert.equal(d.said().length, 1, `status ${status} must warn once`);
    assert.ok(JSON.parse(d.kept['pinbin-want']).night?.done, `status ${status} stays in localStorage`);
    fail = false;
    await d.news();
    assert.equal(s.build[0].done.length, 2, `status ${status} saves when recovered`);
    assert.equal(d.kept['pinbin-want'], '{}');
  }
  // 404 with Pinbin's own JSON detail still drops marks
  const s404 = server(), real404 = s404.fetch;
  s404.fetch = async (url, o) => o?.body ? { ok: false, status: 404, json: async () => ({ detail: 'No such build.' }) } : real404(url, o);
  const d404 = await device(s404);
  await d404.done('night', 0);
  assert.deepEqual(d404.said(), ['Not saved. No such build.']);
  assert.equal(d404.state('night'), 'Not started');
});

test('saveWaiting keeps marks when PLAN is missing because a part is absent', async () => {
  const s = server();
  const kept = { 'pinbin-want': JSON.stringify({ timer: { done: { 'unplug-everything': true }, say: 'Done: Unplug everything' } }) };
  // Load without lcd so PROJECT.timer exists, but PLAN.timer is absent
  const d = await device(s, kept, part.filter(p => p.id != 'lcd'));
  assert.equal(d.js('!!PROJECT.timer && !PLAN.timer'), true);
  d.js('saveWaiting()');
  await d.js('line');
  assert.equal(d.js('!!WANT.timer?.done?.["unplug-everything"]'), true, 'marks stay when project exists but PLAN is missing');
  assert.equal(JSON.parse(d.kept['pinbin-want']).timer.done['unplug-everything'], true);
  // Once lcd returns, saveWaiting saves the preserved mark
  d.js(`take(${JSON.stringify({ version: 2, part, buy, project, draft: [], build: [] })})`);
  d.js('saveWaiting()');
  await d.js('line');
  assert.equal(s.build.length, 1);
  assert.deepEqual([...s.build[0].done], ['unplug-everything']);
});

test('saveBuild does a full refresh when take() rejects a thin response so a mark never looks undone', async () => {
  const s = server(), real = s.fetch, fullUrls = [];
  let first = true;
  s.fetch = async (url, o) => {
    if (o?.body && first) {
      first = false;
      const r = await real(url, o);
      const data = await r.json();
      // Inject a new part whose shape is true (missing on client), forcing take() -> false
      data.workshop.part = [...data.workshop.part, { id: 'mystery', rev: 1, name: 'Mystery', type: 'Tools', owned: 1, shape: true }];
      return { ok: true, status: 200, json: async () => data };
    }
    if (!o?.body) fullUrls.push({ url, since: o?.headers?.['X-Pinbin-Since'] });
    return real(url, o);
  };
  const d = await device(s);
  await d.done('night', 0);
  assert.equal(fullUrls.length, 1);
  assert.equal(fullUrls[0].url, '/api/workshop?since=-1');
  assert.equal(fullUrls[0].since, undefined);
  assert.match(d.state('night'), /^Step 2/, 'mark stays done after thin miss');
  assert.equal(d.kept['pinbin-want'], '{}');
});

test('saveBuild coalesces waiting saves per project without losing a press during an in-flight save', async () => {
  const s = server(), real = s.fetch, timeouts = [];
  let releaseFirst;
  const firstStarted = new Promise(r => { s.onFirst = r; });
  let count = 0;
  s.fetch = async (url, o) => {
    if (o?.body) {
      count++;
      if (count == 1) {
        s.onFirst();
        await new Promise(r => { releaseFirst = r; });
      }
    }
    return real(url, o);
  };
  const kept = {};
  const store = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  const run = await load({ version: s.version, part: s.part, buy, project: s.project, draft: [], build: [] }, {
    fetch: s.fetch, localStorage: store, setTimeout: f => setTimeout(f, 0),
    AbortSignal: { timeout: ms => (timeouts.push(ms), undefined) },
    console: { ...console, warn() {} },
  });
  run('syncBuilds()');
  // First press starts immediately
  const p1 = run(`setDone(PLAN.night, flatSteps(PLAN.night)[0], true)`);
  await firstStarted;
  // Three presses and two saveWaiting calls arrive while first save is in flight
  const p2 = run(`setDone(PLAN.night, flatSteps(PLAN.night)[1], true)`);
  const p3 = run(`setDone(PLAN.night, flatSteps(PLAN.night)[2], true)`);
  const p4 = run(`setDone(PLAN.night, flatSteps(PLAN.night)[3], true)`);
  run('saveWaiting(); saveWaiting();');
  assert.equal(p2, p3); assert.equal(p3, p4);
  releaseFirst();
  await Promise.all([p1, p4]);
  assert.equal(count, 2, 'one in-flight save + one coalesced follow-up save');
  assert.equal(s.build[0].done.length, 4, 'no press lost while save was running');
  assert.ok(timeouts.every(ms => ms == 15000), `expected short timeout 15000, got ${timeouts}`);
});
