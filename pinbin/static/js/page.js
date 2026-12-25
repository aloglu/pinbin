// Draws the whole page from ST: the list, the picture and the details.
import { ST } from './state.js';
import { PLAN } from './engine/core.js';
import { DRAFTS, PROJECT } from './records.js';
import { esc } from './text.js';
import { $, small, stacked } from './dom.js';
import { FIND } from './resistor.js';
import { DRAFT_OF, syncBuilds } from './projects.js';
import { LIST_OF, entry, isList, itemOf, key, partNow, route, setQ, settle, swap, urlOf } from './router.js';
import { called } from './rows.js';
import { showProject } from './project-view.js';
import { VIEW, showHoles, showPart } from './part-view.js';
import { drawDetails, past, tabNow, titleBar } from './details.js';
import { readAll } from './log.js';
import { KEEP, firstPage, list, rowsIn, searching, showInList } from './list.js';

export function paint(resized) {
  if (ST.held) { if (ST.owed != 'model') ST.owed = resized || 'later'; return; }
  ST.owed = '';
  draw1(resized); settle(); titleBar(title); // Last, because the arrow leads out of the step that is open now
}
let title = '';
function draw1(resized) {
  syncBuilds();
  const gone = /^project-(draft-\d+)$/.exec(ST.here)?.[1], kept = gone && !DRAFTS[gone] && DRAFT_OF[gone];
  if (kept && PROJECT[kept]) return swap('project-' + kept); // The draft that was open is a project now
  const r = route(), h = ST.here, was = ST.list;
  if (r) ST.cur = r;
  if (ST.cur && !itemOf(ST.cur)) ST.cur = null;
  if (isList(h)) ST.list = h; else if (r && (!ST.painted || small() && !ST.q)) ST.list = LIST_OF[r[0]];
  if (was != ST.list && ST.listTop === null) setQ('');
  const gone1 = !$('#ls').clientHeight, y = ST.listTop === undefined ? ST.listTop : ST.listTop ?? (was != ST.list || gone1 ? KEEP[ST.list] : $('#ls').scrollTop); ST.listTop = null;
  if (location.pathname != urlOf(r || isList(h) ? h : ST.list)) history.replaceState(entry(), '', urlOf(r || isList(h) ? h : ST.list)); // The record got another name, or this is “/”
  $('#app').classList.toggle('item', !!r); searching(); // First, because a list that is hidden has no height and gets no rows
  if (!r && ST.list != 'settings' && ST.cur?.[0] == 'set') ST.cur = itemOf(ST.beside) && ST.beside; // A page of Settings stays only beside its own list
  list(); if (!ST.cur && !stacked()) ST.cur = firstPage();
  if (ST.cur && ST.cur[0] != 'set' && !ST.entry.root?.startsWith('set-')) ST.beside = ST.cur;
  if (y !== undefined) $('#ls').scrollTop = y; else if (ST.cur) showInList(key(ST.cur));
  if (ST.reveal && !small()) showInList(key(ST.cur)); // Somebody typed the address. After a press in the list, the row is on the screen already
  ST.reveal = false;
  rowsIn();
  $('#app').classList.toggle('empty', !ST.cur);
  const name = ST.cur && (ST.cur[0] == 'project' ? esc(PLAN[ST.cur[1]].name) : ST.cur[0] == 'set' ? esc(itemOf(ST.cur).name) : called(partNow())); title = r && name;
  document.title = r ? `${r[0] == 'project' ? PLAN[r[1]].name : r[0] == 'set' ? itemOf(r).name : partNow().name} · Pinbin` : 'Pinbin';
  $('#app').classList.toggle('shut', ST.shut && ST.cur?.[0] != 'set'); $('#app').classList.toggle('sets', ST.cur?.[0] == 'set'); $('#app').classList.toggle('full', ST.cur?.[0] == 'set' && !!itemOf(ST.cur).wide);
  if (!ST.cur || stacked() && !r) { ST.painted ||= 'list'; ST.returned = null; return; }

  const now = key(ST.cur), fresh = ST.painted != now, came = fresh || !!ST.returned, p = partNow(), it = itemOf(ST.cur);
  if (fresh) { Object.assign(ST, { term: null, sel: ST.returned?.sel || null, pal: false }); }
  else if (ST.returned) Object.assign(ST, { term: null, sel: ST.returned.sel, pal: false });
  ST.painted = now;
  const pr = ST.cur[0] == 'project' && it;
  $('#app').classList.toggle('fr', ST.cur[0] == 'find');
  if (ST.cur[0] == 'find') { if (ST.sel?.[0] != 'pin') ST.sel = ['pin', 0]; ST.sel[1] = Math.min(ST.sel[1], FIND.v.length - 1); } // One stripe is always chosen
  showHoles(ST.sel?.[0] == 'strip');
  drawDetails(p, pr, name, fresh, ST.returned?.top); ST.returned = null;
  if (now == 'set-history') readAll(came); // Each time when the person arrives, also from the list on a phone
  if (ST.cur[0] == 'set') return;
  if (pr) showProject(pr, fresh || resized == 'model' && !VIEW.moved); else showPart(p, fresh || resized == 'model' && !VIEW.moved);
  if (tabNow() == 'History') past(p.id);
}
