// What a person can do on the page: count, write in a field, press a button, open a row.
import { DRAFT, FROM, HIST, SENT, ST } from './state.js';
import { P, PLAN } from './engine/core.js';
import { BUY, FIELD, PROJECT } from './records.js';
import { $, small, sure, toast } from './dom.js';
import { change, newRef, queue, refresh, undo } from './changes.js';
import { NOW, flatSteps, isArchived, isDone, recordOf, saveWaiting, setDone, takeApart, want } from './projects.js';
import { goBack, goTo, itemOf, keepAt, key, look0, onPage, partNow, route, swap } from './router.js';
import { planNow, tapScene, wireNow } from './project-view.js';
import { clamp } from './part-view.js';
import { copyProgram, recolor } from './project-details.js';
import { draftKey, rowOpen, tabsOf } from './details.js';
import { placeFor } from './places.js';
import { logNow } from './log.js';
import { chooseModel, saveModel } from './model-file.js';
import { paint } from './page.js';

// ---- What a person can change
export function count(f, value) { // The number changes at once. Pinbin saves it a moment after the last press.
  const it = itemOf(ST.cur), saved = SENT[f + ST.cur[1]]?.now ?? (f == 'owned' ? it.owned : it.want);
  if (ST.pend && (ST.pend.id != ST.cur[1] || ST.pend.f != f)) saveCount();
  ST.pend ||= { f, id: ST.cur[1], base: saved, now: saved };
  ST.pend.now = clamp(value(ST.pend.now), f == 'owned' ? 0 : 1, f == 'owned' ? 99999 : 9999);
  clearTimeout(ST.pend.timer); ST.pend.timer = setTimeout(saveCount, 1000);
}
export function saveCount() {
  if (!ST.pend) return;
  const { f, id, base, now, timer } = ST.pend, p = f == 'owned' ? P[id] : P[BUY[id]?.part];
  clearTimeout(timer); ST.pend = null;
  if (!p || now == base && !(f == 'owned' && p.count)) return paint();
  const sent = SENT[f + id] = { now }, job = f == 'owned' ? change('Counted', () => [...now == base ? [] : [{ do: 'count', id, was: base, now }], ...P[id]?.count ? [{ do: 'edit', id, rev: P[id].rev, set: { count: '' } }] : []], `${p.name}: ${now} owned.`)
    : change('Changed the number to buy', () => BUY[id] && [{ do: 'edit', id, rev: BUY[id].rev, set: { want: now } }], `${p.name}: ${now} to buy.`);
  job.then(status => {
    if (SENT[f + id] == sent) delete SENT[f + id];
    if (status != 200 && ST.pend?.id == id && ST.pend.f == f) ST.pend.base = (f == 'owned' ? P : BUY)[id]?.[f] ?? ST.pend.base; // It was not saved, so the next change starts from what the server has
    paint();
  });
}

const SAID = { place: 'Moved', note: 'Changed the note', order: 'Changed the order', price: 'Changed the price' };
const asIs = (r, f) => ({ was: r[f] || '', rev: r.rev });
export function typing(f, text) {
  const k = draftKey(f); if (DRAFT[k] === undefined) FROM[k] = asIs(itemOf(ST.cur), f);
  DRAFT[k] = text;
}
export function saveField(e) {
  const [kind, id] = ST.cur, f = e.dataset.f, k = draftKey(f), rec = () => (kind == 'part' ? P : BUY)[id], val = f == 'place' ? placeFor(rec(), e.value.trim()) : e.value.trim();
  if (val == (rec()[f] || '') || !val && ST.write == k && f == 'place') { delete DRAFT[k]; return; } // An empty name is no new place
  if (DRAFT[k] === undefined) FROM[k] = asIs(rec(), f);
  if (val == FROM[k].was) { delete DRAFT[k]; return paint(); } // The person changed nothing, but another device did
  DRAFT[k] = val;
  const save = () => change(SAID[f], () => {
    const r = rec(), now = r?.[f] || '';
    return !r || now == val ? null : [{ do: 'edit', id, rev: now == FROM[k].was ? r.rev : FROM[k].rev, set: { [f]: val } }];
  }, f == 'place' ? (val ? `Place: ${val}.` : 'Place cleared.') : `${FIELD[f]} saved.`).then(status => {
    const r = rec();
    if (r && (status == 200 || status == 409)) FROM[k] = asIs(r, f); // The person has now seen this text, or wrote it
    if (status == 200) { if (DRAFT[k] == val) delete DRAFT[k]; }
    else if (status == 409 && r) toast(`${FIELD[f]} was changed on another device: “${(r[f] || 'empty').slice(0, 80)}”. Your text is not saved.`, save, 'Save mine');
    paint();
  });
  save();
}

export function write(f) { // The field takes the place of the text, or of the list of places
  ST.write = draftKey(f); paint();
  const e = $('#f-' + f); e.focus({ preventScroll: true }); e.setSelectionRange(e.value.length, e.value.length);
}
export function written() { if (ST.write && draftKey(document.activeElement?.dataset?.f) != ST.write) { ST.write = ''; paint(); } } // The person left the field

export const DOES = {
  write() { write('note'); },
  want() { const id = 'buy-' + newRef().slice(4, 16), part = ST.cur[0] == 'project' ? recordOf(PLAN[ST.cur[1]], ST.sel[1]) : ST.cur[1]; change('Added to To Buy', () => [{ do: 'create', kind: 'buy', id, data: { part, want: 1, state: 'buy' } }], `${P[part].name} is on your To Buy list.`); },
  ordered() { const id = ST.cur[1]; change('Ordered', () => [{ do: 'edit', id, rev: BUY[id].rev, set: { state: 'ordered' } }], 'Marked as ordered.'); },
  arrived() { saveCount(); arrive([ST.cur[1]], 'Arrived'); },
  open() { goInside('part-' + recordOf(PLAN[ST.cur[1]], ST.sel[1])); },
  remove() { const id = ST.cur[1], p = partNow(); sure('Remove from the list', `${p.name} stays in Pinbin. Only the row in To Buy goes away.`, 'Remove', () => change('Removed from To Buy', () => [{ do: 'remove', id, rev: BUY[id].rev }], `${p.name} is off the list.`).then(s => s == 200 && leave(p.id))); },
  decide() { if (ST.entry.step !== undefined) { ST.home = true; goBack(); } else { ST.sel = null; paint(); } },
  accept() { const { id, rev } = planNow().draft, { name } = planNow(); change(`Kept the draft ${name}`, () => [{ do: 'keep', id, rev }], `${name} is one of your projects now.`); },
  bin() { const { id, rev } = planNow().draft, { name } = planNow(); sure('Delete this draft', 'Only this plan goes away. Your parts and projects stay as they are.', 'Delete', () => change(`Deleted the draft ${name}`, () => [{ do: 'remove', id, rev }], 'The draft is deleted.').then(s => { if (s == 200 && ST.here == 'project-' + id) closed('projects'); })); },
  keepModel() { const { id, rev, name } = P[ST.cur[1]]; change(`Kept the new 3D model of ${name}`, () => [{ do: 'keep', id, rev }], `${name} has its new 3D model.`); },
  dropModel() { const { id, name } = P[ST.cur[1]]; sure('Delete this 3D model', 'Only the new model goes away. The part stays as it is.', 'Delete', () => change(`Deleted the new 3D model of ${name}`, () => P[id]?.soon && [{ do: 'edit', id, rev: P[id].rev, set: { newshape: {} } }], 'The new model is deleted.')); },
  saveModel() { saveModel(ST.cur[1]); },
  useModel() { chooseModel(ST.cur[1]); },
  archive() { const id = ST.cur[1], { name } = PLAN[id], archived = !isArchived(PLAN[id]); change(archived ? `Put ${name} in the archive` : `Brought ${name} back from the archive`, () => PROJECT[id] && [{ do: 'edit', id, rev: PROJECT[id].rev, set: { archived } }], archived ? `${name} is in the archive.` : `${name} is back in your projects.`); },
  apart() { const pr = PLAN[ST.cur[1]]; sure('I took it apart', `Pinbin clears the steps that you marked in ${pr.name}. Its parts are free for other projects.`, 'Clear the steps', () => takeApart(pr)); },
  takeBack() { undo(logNow().id); },
  undo() { const c = HIST.rows[ST.sel[1]]; ST.sel = null; undo(c.id); },
};
export function arrive(ids, message) {
  const part = BUY[ids[0]].part, l = ids.map(id => BUY[id]);
  const done = l.length > 1 ? `${l.length} parts arrived. Pinbin counted them.` : `${P[part].name}: ${l[0].want} more.`;
  return change(message, () => ids.map(id => BUY[id]).filter(b => b && b.state != 'arrived').flatMap(b => [{ do: 'edit', id: b.id, rev: b.rev, set: { state: 'arrived' } }, { do: 'add', id: b.part, more: b.want }]), done).then(s => s == 200 && leave(part));
}
export const allArrived = (ids, order) => sure('All arrived', `Pinbin adds all ${ids.length} parts of ${order} to your counts. If one is missing, choose Cancel and mark each part on its own page.`, 'All arrived', () => arrive(ids, `Arrived: ${order}`), true);
export function leave(part) { // The open row of To Buy is gone, so show the part
  if (route() || !/^buy-/.test(ST.here) && ST.cur && itemOf(ST.cur)) return;
  closed('to-buy', 'part-' + part);
}
export function closed(l, page) { // The open page is gone: back to its list, or beside the list to another page
  if (small()) { if (ST.entry.from) { ST.entry = { ...ST.entry, from: '', step: undefined }; keepAt(); } ST.list = l; ST.going = 0; return goBack(); }
  ST.entry = { ...ST.entry, from: '', root: '' }; swap(page || l);
}

const TAB_OF = { strip: 'Holes', step: 'Steps', wire: 'Wires', obj: 'Parts', chk: 'Checks', help: 'Checks' };
export function pick(k, i) {
  if ((rowOpen() || k == 'drawer') && ST.sel?.[0] == k && ST.sel[1] == i) { ST.sel = null; return paint(); } // The same row again closes it
  if (onPage()) ST.leaving ||= look0();
  ST.shut = false; ST.term = null; ST.pal = false; ST.write = ''; ST.move = null; ST.sel = [k, ['obj', 'edit', 'log'].includes(k) ? i : +i];
  if (k == 'pin' && ST.cur[0] != 'find') ST.tab[key(ST.cur)] = tabsOf(partNow()).find(t => /^(Pins|Legs)$/.test(t)); // Also after a press on the picture
  if (TAB_OF[k]) ST.tab[key(ST.cur)] = TAB_OF[k];
  if (k == 'step') ST.at[ST.cur[1]] = +i;
  paint();
}

// ---- Events
export function inProject(pr, b, d) { // The presses that only a project has
  if (d.done !== undefined) {
    const S = flatSteps(pr), n = +d.done, yes = !isDone(pr.id, S[n]);
    setDone(pr, S[n], yes);
    if (yes && n < S.length - 1) pick('step', n + 1); else paint();
  } else if (d.start !== undefined) { // The step where the person was, or the first open one
    const S = flatSteps(pr), a = ST.at[pr.id];
    pick('step', S[a] && !isDone(pr.id, S[a]) ? a : Math.max(0, NOW[pr.id].next));
  } else if (d.copy !== undefined) copyProgram(pr);
  else if (d.checks !== undefined) pick('chk', 0);
  else if (d.pal !== undefined) { ST.pal = !ST.pal; paint(); }
  else if (d.c) { ST.pal = false; recolor(pr, wireNow(), d.c); paint(); }
  else if (d.v) { if (ST.v[pr.id] != d.v) want(pr.id, { variant: d.v }, `Variant: ${pr.variants.find(v => v.id == d.v).name}`); pick('var', 0); }
  else if (d.w) tapScene('wire', d.w);
  else if (d.k == 'obj' && b.closest('#flat')) tapScene('obj', d.i);
  else return false;
  return true;
}
export function goInside(h) { saveCount(); ST.leaving = look0(); ST.opened = true; goTo(h); } // From one page to another
export const news = () => { if (ST.guest) return; saveWaiting(); queue(() => refresh()); };
