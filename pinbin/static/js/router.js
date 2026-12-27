// Addresses, and the way forward and back between pages.
import { ST } from './state.js';
import { P, PLAN } from './engine/core.js';
import { BUY, DRAFTS, ORG, PROJECT, toCome } from './records.js';
import { I, esc } from './text.js';
import { $, small, stacked } from './dom.js';
import { FINDER, openFind } from './resistor.js';
import { line } from './changes.js';
import { drafts, projects } from './projects.js';
import { isMissing } from './missing.js';
import { settingOf } from './settings.js';
import { spotAt, spotKey, spotOf, spotPath } from './places.js';
import { scroller } from './details.js';
import { KEEP, LS, seek } from './list.js';
import { saveCount } from './actions.js';
import { paint } from './page.js';

// ---- Which page is open
export const itemOf = r => { const [k, id] = r || []; return k == 'set' ? settingOf(id) : k == 'find' ? id == 'resistor' && FINDER : k == 'part' ? P[id]?.ghost ? null : P[id] : k == 'project' ? [...drafts(), ...projects()].find(pr => pr.id == id) : BUY[id] && BUY[id].state != 'arrived' ? BUY[id] : null; };
export const partNow = () => ST.cur && (ST.cur[0] == 'find' ? FINDER : ST.cur[0] == 'part' ? P[ST.cur[1]]?.soon || P[ST.cur[1]] : P[BUY[ST.cur[1]]?.part]); // On the page of a project: nothing

// Inside the page, a page has a key, such as part-led or project-draft-3, because an id never changes. Outside, it has an address with its name: /parts/red-light-5-mm.
const LISTS = { parts: 'Parts', projects: 'Projects', 'to-buy': 'To Buy' }, PLACES = { parts: () => P, projects: () => PROJECT, drafts: () => DRAFTS, 'to-buy': () => BUY };
const OLD = { places: 'set-storage', missing: 'set-incomplete', colours: 'set-colors' }; // The names of three pages until 25 December 2026. A saved address still works
export const pageOf = h => { const m = /^(find)-(resistor)(?:-|$)/.exec(h) || /^(set)-(incomplete)(?:-|$)/.exec(h) || /^(part|buy|project|set)-(.+)$/.exec(h || ''); return m && [m[1], m[2]]; };
export const route = () => { const r = pageOf(ST.here); return r && itemOf(r) ? r : null; };
export const key = r => r.join('-');
export const nameOf = h => { const [k, id] = pageOf(h) || []; return k == 'set' ? settingOf(id)?.name : k == 'find' ? FINDER.name : k == 'part' ? P[id]?.name : k == 'project' ? PLAN[id]?.name : k ? 'To Buy' : 'the list'; };
const ORGANIZER = /^set-storage:([^:]+)(?::(.+))?$/; // An organizer, its editor or one of its drawers: see organizers.js
const above = h => { const [, , what] = ORGANIZER.exec(h) || []; return ORGANIZER.test(h) ? what ? h.slice(0, -what.length - 1) : 'set-storage' : ''; }; // The page that the arrow leads to when nobody came from anywhere
export const cameFrom = () => ST.entry.from || (ST.cur ? above(key(ST.cur)) : '');
export const urlOf = h => ST.guest && !ST.base ? location.pathname : ST.base + pathOf(h);
function pathOf(h) {
  const [k, id] = pageOf(h) || [];
  if (!k) return '/' + (h || 'parts');
  const [, org, what] = ORGANIZER.exec(h) || []; if (org) return org == '+' ? '/settings/add-an-organizer' : org == '=' ? '/settings/add-a-place' : `/settings/storage/${org[0] == '=' ? spotPath(spotOf(org)) : ORG[org]?.path || org}${what ? '/' + what : ''}`;
  if (k == 'set') return '/settings/' + h.replace(/^set-(incomplete-)?/, ''); // An open tab of Incomplete has its own address
  if (k == 'find') return '/find-a-resistor' + h.replace(/^find-resistor-?/, '/').replace(/\/$/, '');
  const place = k == 'part' ? 'parts' : k == 'buy' ? 'to-buy' : DRAFTS[id] ? 'drafts' : 'projects';
  return `/${place}/${PLACES[place]()[id]?.path || id}`;
}
export function keyOf(path) { // The other way around. Nothing: there is no such page
  if (ST.guest && !ST.base) return ST.guest;
  path = path.slice(ST.base.length); if (ST.base && !/^(\/(parts|projects)(\/.*)?)?$/.test(path)) return ''; // A visitor has only these two lists
  const [, place, name] = /^\/([^/]*)\/?(.*)$/.exec(path) || [], all = PLACES[place]?.();
  if (!place) return 'parts';
  if (place == 'find-a-resistor') return 'find-resistor' + (name && '-' + name);
  if (!name) return isList(place) ? place : '';
  if (name == 'add-an-organizer' || name == 'add-a-place') return name == 'add-a-place' ? 'set-storage:=' : 'set-storage:+';
  const [, path1, what] = place == 'settings' && /^storage\/([^/]+)(?:\/([^/]+))?$/.exec(name) || []; if (path1) { const id = Object.values(ORG).find(o => o.path == path1)?.id, box = id ? '' : spotAt(path1), h = `${box ? spotKey(box) : `set-storage:${id || path1}`}${what ? ':' + what : ''}`; return itemOf(pageOf(h)) ? h : ''; }
  if (place == 'settings' && Object.hasOwn(OLD, name)) return OLD[name];
  if (place == 'settings') return isMissing(name) ? 'set-incomplete-' + name : settingOf(name) ? 'set-' + name : '';
  const id = Object.values(all || {}).find(r => r.path == name)?.id || name, h = `${{ parts: 'part', 'to-buy': 'buy' }[place] || 'project'}-${id}`;
  return all && itemOf(pageOf(h)) ? h : '';
}

// ---- Going somewhere, and back
// HERE: the key of what the address shows. A place is what the browser’s Back leads to: a list, a page, or a page with “/step” when one step is open. Each entry of the browser’s history remembers
// n: its number. way: the places before it. from, root: the page that opened it, and the first page of that row. page: what the details showed beside a list. step: the open step.
let PLACE = '';
const LIST_OF = { set: 'settings', part: 'parts', find: 'parts', buy: 'to-buy', project: 'projects' };
export const listOf = ([k, id]) => k == 'part' && P[id] && toCome(P[id]) ? 'to-buy' : LIST_OF[k]; // The list that a page belongs to
const LEFT = {}; // What each entry looked like when the person left it
export const onPage = () => !!ST.cur && (!!route() || !small()), isList = x => Object.hasOwn(LISTS, x) || x == 'settings';
const whereNow = () => onPage() ? key(ST.cur) + (ST.sel?.[0] == 'step' ? '/step' : '') : ST.list;
const lsTop = () => $('#ls').clientHeight ? $('#ls').scrollTop : KEEP[ST.q ? 'found' : ST.list] || 0;
export const look0 = () => ({ sel: ST.sel, top: scroller()?.scrollTop, list: ST.list, q: ST.q, ls: lsTop() });
export const entry = () => ({ ...ST.entry, at: ST.here }), keepAt = () => history.replaceState(entry(), '');
export const setQ = q => { ST.q = q; $('#find').value = q; seek(!!q); };
export function goTo(h) { // Another page of Pinbin
  if (!h || h == ST.here) return;
  history.pushState(null, '', urlOf(h)); ST.here = h; went();
}

export function moved() { // The address changed, or Back went to another entry of the same page
  const old = history.state?.way && history.state, r = route(), solo = small();
  LEFT[ST.entry.n] = ST.leaving || look0(); ST.leaving = null; ST.going = 0;
  if (old) {
    const v = LEFT[old.n] || {}, sel = ST.home || v.sel?.[0] == 'step' ? null : v.sel || null;
    const steps = ST.entry.step !== undefined && old.step === undefined && old.page == ST.entry.page; // Out of a step: the list shows the step where the person was
    ST.entry = old;
    ST.returned = { sel: ST.entry.step === undefined ? sel : ['step', ST.entry.step], top: steps ? undefined : v.top };
    if (!r && itemOf(pageOf(ST.entry.page))) ST.cur = pageOf(ST.entry.page);
    if (v.list && (solo || v.list != ST.list)) { ST.list = v.list; setQ(v.q); ST.listTop = v.ls; }
  } else { // A new place
    const from = r ? ST.opened && !isList(PLACE) ? PLACE : '' : solo ? '' : ST.entry.from;
    ST.entry = { n: ST.entry.n + 1, way: [...ST.entry.way, PLACE].slice(-60), from, root: from && (ST.entry.root || from.split('/')[0]) };
    delete LEFT[ST.entry.n];
    if (r) ST.returned = { sel: ST.next, top: 0 }; else if (!solo && ST.sel?.[0] == 'step') ST.entry.step = ST.sel[1]; // Beside another list, the page stays as it is
    ST.next = null; if (r && solo) setQ('');
    keepAt();
  }
  if (r) ST.shut = false;
  if (r && !old && !ST.opened && !ST.q && inList(key(r)) < 0) { ST.list = listOf(r); delete KEEP[ST.list]; ST.listTop = undefined; } // Not from the list
  ST.reveal = !!r && !old && !ST.opened; ST.opened = ST.home = false; openFind(ST.here);
}
export function settle() { // After each painting. A step is a place of its own, so Back leaves the step and not the project.
  const step = onPage() && ST.sel?.[0] == 'step' ? ST.sel[1] : undefined, page = ST.cur ? key(ST.cur) : '';
  if (ST.leaving && page == ST.entry.page && (step === undefined) != (ST.entry.step === undefined)) {
    LEFT[ST.entry.n] = ST.leaving;
    ST.entry = { ...ST.entry, n: ST.entry.n + 1, way: [...ST.entry.way, PLACE].slice(-60), page, step }; delete LEFT[ST.entry.n];
    history.pushState(entry(), '');
  } else if (page != ST.entry.page || step !== ST.entry.step) { ST.entry = { ...ST.entry, page, step }; keepAt(); }
  ST.leaving = null; PLACE = whereNow();
}
export function swap(h) { ST.here = h; history.replaceState(entry(), '', urlOf(h)); ST.returned = { sel: null, top: 0 }; openFind(h); paint(); } // Another page in the same place, for a page that is gone
const backTo = () => ST.entry.step !== undefined ? key(ST.cur) : cameFrom() || (small() && (!ST.guest || ST.base) ? ST.list : ''); // Where the arrow and Escape lead
export function goBack(to) { // to: a page above this one. Without it, the page that opened this one
  const t = to || backTo(), list = isList(t), i = ST.entry.way.findLastIndex(x => list ? isList(x) : x == t);
  if (!t || Date.now() - ST.going < 600) return; // The browser needs a moment. A second press must not go farther
  if (i >= 0) { ST.going = Date.now(); return history.go(i - ST.entry.way.length); }
  if (!to && ST.entry.step !== undefined) { ST.sel = ST.term = null; paint(); } else swap(t.split('/')[0]);
}
export const backLink = (inside = '') => { const t = backTo(), h = t.split('/')[0]; return t && `<a class="sq" data-back href="${urlOf(h)}" aria-label="Back to ${isList(h) ? 'the list' : esc(ST.entry.step !== undefined ? 'all steps' : nameOf(h))}">${I.l}${inside}</a>`; };
export const inList = now => LS.findIndex(f => f.to == now);
const MINE = /\/static\/(v-\w+)\//.exec(import.meta.url)?.[1]; // The version of Pinbin that this page came from
export function went() { // The address changed
  if (ST.served && ST.served != MINE) { saveCount(); if (!history.state) { ST.entry = { n: ST.entry.n + 1, way: [...ST.entry.way, PLACE].slice(-60), from: '', root: '' }; keepAt(); } line.then(() => location.reload()); return; } // Pinbin itself is new, and this page is old. The person goes somewhere else now, so a new page loses nothing
  if (!$('#toast button')) $('#toast').hidden = true;
  const from = ST.painted; moved();
  if (small() && route()) $('#find').blur();
  paint();
  if (stacked() && !route()) $(`#ls [data-page="${CSS.escape(from)}"]`)?.focus({ preventScroll: true }); // A person with a keyboard goes on from there
}
