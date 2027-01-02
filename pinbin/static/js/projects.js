// Projects. A plan is data from the server, and the engine turns it into steps, wires, checks and pictures.
// What the person did is a build: a record with the done steps, the colors of the wires, the variant and a state.
import { ST } from './state.js';
import { DESK, P, PLAN, needsOf, slug } from './engine/core.js';
import { AFTER, BUILD, DRAFTS, PROJECT, VERSION, partOf, take } from './records.js';
import { takeFits } from './engine/fit.js';
import { make } from './engine/project.js';
import { isBoard } from './engine/solder-fit.js';
import { makeSolder } from './engine/solder-project.js';
import { QUICK_TIMEOUT, change, hooks, newRef, post, queue, refresh, signIn } from './changes.js';

// The steps, wires and checks of a project stay the same until a record, a color, the variant or the side changes. The picture asks for them many times in a second.
const TOLD = new WeakMap();
function told(pr, k, f) {
  const sig = JSON.stringify([VERSION, ST.v[pr.id], ST.wire[pr.id], ST.side]);
  let m = TOLD.get(pr);
  if (m?.sig != sig) TOLD.set(pr, m = { sig });
  return m[k] ||= Object.freeze(f());
}
const tellOnce = pr => { for (const k of ['steps', 'wires', 'checks', 'help']) { const f = pr[k].bind(pr); pr[k] = () => told(pr, k, f); } return pr; };

// The plan of a project: on a breadboard, or on a board for solder
export const planOf = (d, plan = d.plan) => isBoard(d.board) ? makeSolder(d, plan) : make(d, plan, d.code);

const MADE = {}, stateOfDone = pr => Object.defineProperties(tellOnce(pr), { done: { get: () => NOW[pr.id]?.count > 0 }, state: { get: () => stateOf(pr)[1] } }); // done: it has its parts now
const TEXT = {}, madeIn = d => { // The version that made this plan. The archive makes a new version of the record, but not another plan, so the picture stays
  const { rev, path: _path, archived: _archived, ...plan } = d, text = JSON.stringify(plan);
  if (TEXT[d.id]?.text != text) TEXT[d.id] = { text, rev };
  return TEXT[d.id].rev;
};
function remake() { // After each change of the records. Only a project that is new or different is made again.
  takeFits();
  for (const id in MADE) if (!PROJECT[id] && !DRAFTS[id]) { delete MADE[id]; delete PLAN[id]; }
  DESK.splice(0, DESK.length, ...Object.values(PROJECT).filter(d => d.trial).map(d => ({ name: d.trial.name, of: d.id, has: Object.entries(d.trial.has) })));
  for (const d of Object.values(PROJECT)) {
    const sig = JSON.stringify([madeIn(d), P[d.board]?.rev, ...Object.values(d.boards || {}).map(b => P[b.part]?.rev), ...Object.values(d.with).flatMap(o => [o.part, P[o.part]?.rev, P[P[o.part]?.fit?.like]?.rev])]);
    if (!d.plan || MADE[d.id] == sig) continue;
    delete PLAN[d.id];
    try { PLAN[d.id] = stateOfDone(planOf(d)); PLAN[d.id].key3 = () => `project ${d.id} ${sig} ${ST.v[d.id] || ''} ${ST.board?.[d.id] || ''}`; } catch (e) { console.warn(e); } // It needs a part that has no record
    MADE[d.id] = sig;
  }
}
// A draft is a whole project that is not saved yet. It can bring new or changed parts, and only its own page may see them.
export const DRAFT_OF = {}; // The project of each draft that this page has seen
function remakeDrafts() {
  for (const d of Object.values(DRAFTS)) {
    const was = {}, sig = `${d.rev} ${VERSION}`;
    DRAFT_OF[d.id] = d.project;
    const new1 = (r, now = P[r.id]) => partOf(now?.shape ? { ...r, shape: now.shape } : r); // A draft cannot change a model, so the one of today counts
    if (MADE[d.id] != sig) {
      for (const r of d.parts || []) { if (P[r.id] && !P[r.id].ghost) was[r.id] = P[r.id]; const p = new1(r); delete P[r.id]; P[r.id] = p; }
      takeFits();
      delete PLAN[d.id];
      try { PLAN[d.id] = Object.assign(stateOfDone(planOf({ ...d.show, id: d.id })), { draft: d, key3: () => `project ${d.id} ${d.rev} ${ST.v[d.id] || ''} ${ST.board?.[d.id] || ''}` }); } catch (e) { console.warn(e); }
      MADE[d.id] = sig;
      for (const r of d.parts || []) { delete P[r.id]; if (was[r.id]) P[r.id] = was[r.id]; }
      takeFits();
    }
    for (const r of d.parts || []) if (!P[r.id]) Object.defineProperty(P, r.id, { value: { ...new1(r), ghost: 1 }, configurable: true, enumerable: false, writable: true }); // Its name and picture. No list shows it.
  }
}
export const drafts = () => Object.values(PLAN).filter(pr => pr.draft);
export const recordOf = (pr, i) => pr.part?.[i] || i; // The part record of a thing in the picture
export const projects = () => Object.values(PLAN).filter(pr => !pr.draft && needsOf(pr).every(([k]) => P[k]));
export const flatSteps = pr => told(pr, 'flat', () => pr.steps().flatMap(([g, l]) => l.map(s => ({ ...s, g }))));
export const isArchived = pr => !pr.draft && !!PROJECT[pr.id]?.archived;
export const usesOf = part => projects().filter(pr => pr.done || !isArchived(pr)).map(pr => [pr, needsOf(pr).find(n => n[0] == part)?.[1]]).filter(x => x[1]);

// ---- The build as it is now: what the server has, and what this device has not saved yet
export const WANT = (() => { try { return JSON.parse(localStorage.getItem('pinbin-want')) || {}; } catch { return {}; } })();
export const NOW = {};
export const forgetWants = () => { for (const id in WANT) delete WANT[id]; }; // The owner can open their own link, in a browser that has marks of theirs
let synced = '', silent = false; // silent: Pinbin did not answer, and the page said so already

const buildsOf = id => Object.values(BUILD).filter(b => b.project == id);
export const buildOf = id => buildsOf(id).filter(b => b.state != 'apart').at(-1);
export const isDone = (id, s) => NOW[id].done.has(slug(s.t));

export function syncBuilds() {
  const sig = VERSION + JSON.stringify(WANT);
  if (sig == synced) return;
  synced = sig;
  for (const pr of [...drafts(), ...projects()]) {
    const { id } = pr, b = buildOf(id), w = WANT[id] || {}, was = b?.variant || pr.variants?.[0].id, variant = w.variant || was;
    ST.v[id] = variant;
    ST.wire[id] = Object.fromEntries(Object.entries({ ...b?.wires, ...w.wires }).filter(x => x[1]));
    const steps = flatSteps(pr), all = steps.map(s => slug(s.t)), done = new Set(b?.done);
    for (const s of steps) if (s.legacy && done.has(s.legacy) && !all.includes(s.legacy) && steps.filter(q => q.legacy == s.legacy).length == 1) {
      done.delete(s.legacy);
      done.add(slug(s.t));
    }
    if (b?.state == 'built' && variant == was) all.forEach(s => done.add(s)); // A finished build stays finished when the words of a step change
    for (const [s, yes] of Object.entries(w.done || {})) if (yes) done.add(s); else done.delete(s);
    NOW[id] = { variant, done, count: all.filter(s => done.has(s)).length, of: all.length, next: all.findIndex(s => !done.has(s)) };
  }
}

// What a list says about a project. The state follows from the records, so nobody has to set it.
export function stateOf(pr) {
  if (pr.draft) return ['draft', 'Draft'];
  const n = NOW[pr.id];
  if (n.count == n.of) return ['built', 'Built'];
  if (n.count) return ['building', `Step ${n.next + 1} of ${n.of}`];
  if (needsOf(pr).some(([k]) => !P[k].own && !P[k].count)) return ['plan', 'Waits for parts'];
  return ['plan', buildsOf(pr.id).some(b => b.state == 'apart') ? 'Taken apart' : 'Not started'];
}
AFTER.push(remake, remakeDrafts);

// ---- Saving. A mark shows at once. It stays on this device until the server has it.
const keepWant = () => { try { localStorage.setItem('pinbin-want', JSON.stringify(WANT)); } catch { /* A private window: the marks still go to the server */ } };

export function want(id, patch, say) { // patch: { done: { step: true or false }, wires: { wire: color or null }, variant }
  const w = WANT[id] ||= {};
  for (const k of ['done', 'wires']) if (patch[k]) w[k] = { ...w[k], ...patch[k] };
  if (patch.variant) w.variant = patch.variant;
  if (ST.guest) return null; // A visitor can look at the other variant, but nobody saves that
  w.say = say;
  keepWant();
  return saveBuild(id);
}

function forget(id, sent) { // The server has these. Newer presses stay.
  const w = WANT[id];
  if (!w) return;
  for (const k of ['done', 'wires']) { for (const i in sent[k]) if (w[k]?.[i] === sent[k][i]) delete w[k][i]; if (w[k] && !Object.keys(w[k]).length) delete w[k]; }
  if (w.variant == sent.variant) delete w.variant;
  if (!w.done && !w.wires && !w.variant) delete WANT[id];
  keepWant();
}

function buildActions(id, again) {
  syncBuilds();
  const b = buildOf(id), n = NOW[id], same = (x, y) => JSON.stringify(x) == JSON.stringify(y), sorted = o => Object.fromEntries(Object.entries(o || {}).sort());
  const data = { state: n.count == n.of ? 'built' : 'building', done: [...n.done].sort(), wires: sorted(ST.wire[id]), ...n.variant && { variant: n.variant } };
  if (!b) return [{ do: 'create', kind: 'build', id: `build-${id.slice(0, 48)}-${buildsOf(id).length + 1}${again ? '-' + newRef().slice(4, 10) : ''}`, data: { project: id, ...data } }];
  const set = Object.fromEntries(Object.entries(data).filter(([k, v]) => !same(v, k == 'done' ? b.done || [] : k == 'wires' ? sorted(b.wires) : b[k])));
  return Object.keys(set).length ? [{ do: 'edit', id: b.id, rev: b.rev, set }] : [];
}

const saving = {};
function saveBuild(id) {
  if (saving[id]) return saving[id];
  let p;
  p = queue(async () => {
    if (saving[id] === p) delete saving[id];
    for (let again = 0; again < 4 && WANT[id]; again++) { // If another device was faster, start again from the newest records. Both marks count.
      if (!PROJECT[id]) { delete WANT[id]; keepWant(); return; }
      syncBuilds();
      if (!NOW[id]) return;
      const sent = JSON.parse(JSON.stringify(WANT[id])), actions = buildActions(id, again);
      if (!actions.length) return forget(id, sent);
      const [status, got] = await post(JSON.stringify({ ref: newRef(), message: sent.say, actions }), 3, QUICK_TIMEOUT);
      if (status == 200) {
        silent = false;
        if (take(got.workshop) || await refresh(true, true)) forget(id, sent);
        return hooks.paint();
      }
      if (status == 409) { await refresh(true); continue; }
      if ((status == 422 || status == 404) && typeof got?.detail == 'string' && got.detail.trim()) {
        delete WANT[id]; keepWant(); hooks.toast(`Not saved. ${got.detail}`); return hooks.paint();
      }
      if (!silent) {
        if (!status && got.out) signIn('You are signed out. Your marks stay on this device, and Pinbin saves them after you sign in.');
        else if (!status) hooks.toast('Pinbin does not answer. Your marks stay on this device, and Pinbin saves them later. If it takes long, load the page again.');
        else hooks.toast('Pinbin could not save this right now. Your marks stay on this device, and Pinbin saves them later.');
      }
      silent = true;
      return;
    }
  });
  return saving[id] = p;
}
export function saveWaiting() {
  if (ST.guest) return;
  let dropped = false;
  for (const id of Object.keys(WANT)) {
    if (!PROJECT[id]) { delete WANT[id]; dropped = true; }
    else if (PLAN[id] && needsOf(PLAN[id]).every(([k]) => P[k])) saveBuild(id);
  }
  if (dropped) keepWant();
}

export const setDone = (pr, s, yes) => want(pr.id, { done: { [slug(s.t)]: yes } }, (yes ? 'Done: ' : 'Not done: ') + s.t);
export function takeApart(pr) {
  change(`Took ${pr.name} apart`, () => { const b = buildOf(pr.id); return b ? [{ do: 'edit', id: b.id, rev: b.rev, set: { state: 'apart' } }] : null; }, `${pr.name} is taken apart. Its parts are free.`);
}
