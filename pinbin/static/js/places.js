// The places where the parts are, such as a drawer or a box. A place is only a word in the record of each part, so it exists as long as one part is there.
// The page of a place is a list of its parts, like every other list of parts. Change turns the title into a field, and Add parts opens the same page as for a drawer.
import { P } from './engine/core.js';
import { ORG, byName, organizers, places } from './records.js';
import { many, organizerRow, placeRow } from './organizers.js';
import { goBack, swap, urlOf } from './router.js';
import { esc } from './text.js';
import { $, small, sure, toast } from './dom.js';
import { change } from './changes.js';
import { byKind } from './rows.js';
import { chosenParts, putBody, putButtons, redrawPut } from './put-parts.js';
import { ST } from './state.js';

export const inPlace = name => Object.values(P).filter(p => (p.place || '') == name);
// A place that exists already keeps its spelling, so “drawer 2” does not become another place than “Drawer 2”. but: a place that gets another name now
export const placeLike = (name, but) => places().find(t => t != but && t.toLowerCase() == name.toLowerCase()) || name;

export const placeFor = (p, name) => placeLike(name, p.place && inPlace(p.place).length == 1 ? p.place : undefined);

// ---- The key and the address of a place. A place has no record and no id, so its key is =, and then its name
const MOVED = {}; // The new name of each place that got one. An older step of Back still has the old name
const nameNow = t => places().includes(t) || !MOVED[t] ? t : nameNow(MOVED[t]);
export const spotKey = name => 'set-storage:=' + encodeURIComponent(name);
export const spotOf = id => { try { return nameNow(decodeURIComponent(id.slice(1))); } catch { return ''; } };
const simple = t => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); // As in server.py
export const spotPath = name => { const s = simple(name); return s && !Object.values(ORG).some(o => o.path == s) && places().filter(t => simple(t) == s).length < 2 ? s : encodeURIComponent(name); }; // Two places with one address: each keeps its whole name
export const spotAt = path => places().find(t => spotPath(t) == path || encodeURIComponent(t) == path);

// ---- The pages
export const placesSay = () => String(organizers().length + places().length);
const box = '<div class="minimap" aria-hidden="true"><div><i class="on" style="--h:36;--of:.5"></i></div></div>', act = (h, t) => `<a class="r act" href="${urlOf(h)}" data-page="${h}"><span class="n">${t}</span></a>`;
export const placesBody = () => `<h3>Organizers</h3>${organizers().length ? `<ul>${organizers().map(organizerRow).join('')}</ul>` : ''}${act('set-storage:+', 'Add an organizer')}<h3>Other places</h3>${places().length ? `<ul>${places().map(t => placeRow(spotKey(t), box, t, many(inPlace(t).length))).join('')}</ul>` : ''}${act('set-storage:=', 'Add a place')}`;

let NAME = { id: '', text: null }; // The name that the person writes: for which page, and the text. It stays when the person goes away and comes back
const written = id => NAME.id == id && NAME.text !== null ? NAME.text : id == '=' ? '' : spotOf(id);
export const forgetName = () => { NAME = { id: '', text: null }; };
const unnamed = id => written(id).trim() != (id == '=' ? '' : spotOf(id)); // There is a name that is not saved yet
const field = id => `<input id="org-name" data-spot="${esc(id)}" aria-label="Name of the place" maxlength="60" autocomplete="off" value="${esc(written(id))}" placeholder="Place name">`;
export function naming(e) { // The person writes the name of a place. False: it is another field
  if (e.dataset.spot === undefined) return false;
  NAME = { id: e.dataset.spot, text: e.value }; $('#toast').hidden = true; if (NAME.id == '=') redrawPut(); return true;
}
export function boxPage(id, what, top) {
  const page = 'set-storage:' + id;
  if (id == '=') { const to = { at: '', page, box: true, name: written(id).trim() || 'New place' }; return { name: 'Add a place', wide: true, up: [top], title: () => field(id), buttons: () => putButtons(to), body: () => putBody(to) }; }
  const name = spotOf(id), l = inPlace(name).sort(byName), put = page + ':put'; if (!name || !l.length) return null;
  if (what == 'put') { const to = { at: name, page: put, box: true, name }; return { name: `Add parts to ${name}`, wide: true, up: [top, [page, name]], title: () => 'Add parts', buttons: () => putButtons(to), body: () => putBody(to) }; }
  const all = { name, up: [top], say: many(l.length) + '.' }, list = b => `<p class="acts">${b}</p>${byKind(l)}`; // The button stands at the same place on both pages, so the list does not move
  if (what == 'change') return { ...all, name: `Change ${name}`, title: () => field(id), buttons: () => `${small() ? '' : '<button class="b" data-back>Cancel</button>'}<button class="b k" data-o="spot">Save</button>`, body: () => list('<button class="b bad" data-o="nospot">Remove place</button>') };
  return what ? null : { ...all, buttons: () => `${unnamed(id) ? '<span class="uns">Not saved yet</span>' : ''}<a class="b" href="${urlOf(page + ':change')}" data-page="${page}:change">Change</a>`, body: () => list(`<a class="b k" href="${urlOf(put)}" data-page="${put}">Add parts</a>`) };
}

// What changes: the parts that the person ticked or cleared, and with a new name every other part of this place too. A part that another device moved in the meantime stays where it is
export function placeEdits(old, name, ticked = new Set(), cleared = new Set()) {
  return Object.values(P).flatMap(p => {
    const was = p.place || '', here = old && was == old, now = ticked.has(p.id) ? name : here ? cleared.has(p.id) ? '' : name : was;
    return now == was ? [] : [{ do: 'edit', id: p.id, rev: p.rev, set: { place: now } }];
  });
}
const noName = () => { toast('Write a name for the place first.'); $('#org-name').focus(); };
export function saveSpot() { // Another name for a place
  const id = ST.cur[1].split(':')[1], old = spotOf(id), name = placeLike(written(id).trim().replace(/\s+/g, ' '), old), page = ST.here; if (!name) return noName();
  if (name == old) { forgetName(); return goBack(); }
  const go = () => change('Renamed a place', () => placeEdits(old, name), `${name} is saved.`).then(status => { if (status != 200) return; forgetName(); delete MOVED[name]; MOVED[old] = name; if (ST.here == page) goBack(); });
  if (inPlace(name).length) sure('Put both together', `There is already a place with the name ${name}. All parts of ${old} move there.`, 'Put together', go, true); else go();
}
export function saveNew(ids, forget) { // A new place needs a name and at least one part
  const name = placeLike(written('=').trim().replace(/\s+/g, ' ')), page = ST.here; if (!name) return noName();
  const go = () => change('Added a place', () => placeEdits('', name, new Set(ids)), `${name} is saved.`).then(status => { if (status != 200) return; forgetName(); forget(); if (ST.here == page) swap(spotKey(name)); });
  if (inPlace(name).length) sure('Put both together', `There is already a place with the name ${name}. The parts that you chose move there.`, 'Put together', go, true); else go();
}
export function removeSpot() {
  const id = ST.cur[1].split(':')[1], old = spotOf(id);
  sure(`Remove ${old}`, `${many(inPlace(old).length)} will have no place. The parts stay in Pinbin.`, 'Remove', () => change('Removed a place', () => placeEdits(old, ''), `${old} is removed.`).then(status => { if (status == 200) { forgetName(); if (ST.here.startsWith('set-storage:' + id)) swap('set-storage'); } }));
}
export const spotWork = (id, what) => id == '=' ? unnamed(id) || chosenParts('set-storage:=') > 0 : what == 'change' && unnamed(id);
