// Add parts to a drawer or to a box: a page to find them, by words, by kind, or all of one kind at once. A tick means that the part is there.
import { P } from './engine/core.js';
import { byName, countSay, placeSay, search, toCome } from './records.js';
import { esc } from './text.js';
import { $, $$, bolden, small } from './dom.js';
import { change } from './changes.js';
import { called, pic } from './rows.js';
import { inside, large, many } from './organizers.js';
import { inPlace, saveNew } from './places.js';
import { goBack } from './router.js';
import { paint } from './page.js';
import { ST } from './state.js';

const fresh = page => ({ page, set: new Set(), out: new Set(), q: '', kind: '', tab: 'no' });
let PUT = fresh(''); // page: the drawer or the box. set: the parts that go in. out: the parts that go away from there. It stays when the person goes away and comes back
const now = page => PUT.page == page ? PUT : PUT = fresh(page);
export const chosenParts = page => PUT.page == page ? PUT.set.size + PUT.out.size : 0;
export const forgetParts = () => { PUT = fresh(''); };

// to: where the parts go. { at: the place as the records have it, page: the key of the page, name, box: it has no drawers, drawer: its size, map: the small picture }
let shown = null;
const here = to => to.at ? inPlace(to.at) : [], isHere = p => !!shown.at && p.place == shown.at, isIn = p => isHere(p) ? !PUT.out.has(p.id) : PUT.set.has(p.id);
const put1 = (p, on) => isHere(p) ? PUT.out[on ? 'delete' : 'add'](p.id) : PUT.set[on ? 'add' : 'delete'](p.id);
const inTray = to => { const add = [...now(to.page).set].map(id => P[id]).filter(p => p && !(to.at && p.place == to.at)), l = here(to), stay = l.filter(p => !PUT.out.has(p.id)); return { add, stay: stay.sort(byName), out: l.length - stay.length, n: add.length + stay.length }; };
const ready = to => { const { add, out, n } = inTray(to); return add.length + out > 0 && (!to.box || n > 0); }; // A box without parts does not exist

const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const tab = (at, name, n) => `<button data-o="only" data-at="${at}" data-bold="${name} ${n}" aria-pressed="${PUT.tab == at}"><span>${name} <small>${n}</small></span></button>`;
function results(to) { // Everything below the search. The search itself stays, so a keyboard on a phone never loses a letter
  const s = now(to.page), q = to.drawer, kinds = new Set(here(to).map(p => p.type)), hit = s.q.trim() && new Set(search(s.q));
  const hits = Object.values(P).filter(p => !p.ghost && (!toCome(p) || isHere(p)) && (!hit || hit.has(p.id)) && (!s.kind || p.type == s.kind)), l0 = { no: hits.filter(p => !p.place), all: hits, here: hits.filter(isHere) }, show = (s.tab == 'no' ? hits.filter(p => !p.place || s.set.has(p.id)) : l0[s.tab]).sort(byName);
  const types = ST.types.filter(t => show.some(p => p.type == t)).sort((a, b) => kinds.has(b) - kinds.has(a)); // The kinds that are there already come first
  const row = p => { const on = isIn(p), size = q && large(p, q); return `<li><label class="r tick${on ? ' on' : ''}"><input type="checkbox" data-tick="${esc(p.id)}"${on ? ' checked' : ''}>${pic(p)}<span class="n">${called(p)}<small>${size ? `<span class="uns">Too large: ${size.join(' × ')} mm</span>` : esc(countSay(p)) + (p.place ? `. ${esc(placeSay(p.place))}` : '')}</small></span></label></li>`; };
  return `<div class="tabs">${tab('no', 'No place', l0.no.length)}${tab('all', 'All parts', l0.all.length)}${here(to).length ? tab('here', 'Here', l0.here.length) : ''}</div>${to.box ? '' : `<p class="say">${inside(q) ? `${inside(q)} Pinbin compares the length and the width, but it does not know how thick a part is.` : 'This drawer has no full size, so Pinbin cannot tell you if a part is too large.'}</p>`}${
    types.map(t => { const l = show.filter(p => p.type == t), ok = l.filter(p => fits(p)), on = ok.length && ok.every(isIn); return `<h3><span>${esc(t)}</span>${ok.length > 1 ? `<button data-o="kind" data-at="${esc(t)}">${on ? 'Choose none' : `Choose all ${ok.length}`}</button>` : ''}</h3><ul class="grid">${l.map(row).join('')}</ul>`; }).join('')
    || `<p class="none0">${hits.length ? s.tab == 'here' ? 'None of these parts is here.' : 'These parts have a place already. They are in All parts.' : hit ? `Nothing matches “${esc(s.q)}”.` : 'You have no parts of this kind.'}</p>`}`;
}
const fits = p => isHere(p) || !shown.drawer || !large(p, shown.drawer); // “Choose all” leaves out the parts that are too large
const one = (p, v) => `<li class="r">${pic(p)}<span class="n">${called(p)}</span><span class="v">${v}</span><button class="sq" data-o="out" data-at="${esc(p.id)}" aria-label="${v ? 'Do not add' : 'Take out'} ${esc(p.name)}">${X}</button></li>`;
function tray(to) {
  const { add, stay, out, n } = inTray(to), say = [n ? many(n) : 'Empty', add.length ? `${add.length} new` : '', out ? `${out} out` : ''].filter(Boolean).join(', ');
  return `<h2>${esc(to.name)}</h2><p>${to.box && !n ? 'Choose at least one part.' : say}</p>${to.map?.() || ''}<ul>${add.map(p => one(p, 'New')).join('')}${stay.map(p => one(p, '')).join('')}</ul>`;
}
export const putButtons = to => { shown = to; return `${small() ? '' : '<button class="b" data-back>Cancel</button>'}<button class="b k" data-o="put"${ready(to) ? '' : ' disabled'}>Save</button>`; };
export function putBody(to) {
  const s = now(to.page); shown = to;
  return `<div class="duo put-in"><div><div class="filter"><input type="search" data-o-find value="${esc(s.q)}" placeholder="Search your parts" aria-label="Search your parts" autocomplete="off"><div class="pick"><select data-o-kind aria-label="Kind"><option value="">All kinds</option>${ST.types.filter(t => Object.values(P).some(p => p.type == t)).map(t => `<option${t == s.kind ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div><div class="results">${results(to)}</div></div><div class="panel tray">${tray(to)}</div></div>`;
}
const redraw = () => { $('#rows .results').innerHTML = results(shown); $('#rows .tray').innerHTML = tray(shown); for (const b of $$('[data-o=put]')) b.disabled = !ready(shown); bolden($('#rows')); };
export function redrawPut() { shown.name = $('#org-name').value.trim() || 'New place'; const h = $('#rows .tray h2'); if (h) h.textContent = shown.name; } // The name of a new place follows each letter
export function findParts(e) { if (e.dataset.oKind !== undefined) PUT.kind = e.value; else PUT.q = e.value; redraw(); }
export function tick(id, on) { put1(P[id], on); redraw(); $(`#rows [data-tick="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); }

export const putPress = {
  only(at) { PUT.tab = at; redraw(); $(`#rows [data-o=only][data-at="${CSS.escape(at)}"]`)?.focus({ preventScroll: true }); },
  kind(t) { const l = $$('#rows [data-tick]').map(e => P[e.dataset.tick]).filter(p => p.type == t && fits(p)), on = !l.every(isIn); for (const p of l) put1(p, on); redraw(); $(`#rows [data-o=kind][data-at="${CSS.escape(t)}"]`)?.focus({ preventScroll: true }); },
  out(id) { const btns = $$('#rows [data-o=out]'), i = btns.findIndex(b => b.dataset.at == id); put1(P[id], false); redraw(); const after = $$('#rows [data-o=out]'); (after[Math.min(i, after.length - 1)] || $('#rows [data-o-find]'))?.focus({ preventScroll: true }); },
  put() {
    const { page, set, out } = PUT, { at, name } = shown, ids = [...set].filter(id => P[id]), gone = [...out].filter(id => P[id]?.place == at), forget = () => { if (PUT.page == page) forgetParts(); };
    if (!at) return saveNew(ids, forget);
    const to = (id, place) => ({ do: 'edit', id, rev: P[id].rev, set: { place } }), one = ids.length == 1;
    change(ids.length ? `Put ${many(ids.length)} in ${name}` : `Took ${many(gone.length)} out of ${name}`, () => [...ids.filter(id => P[id] && P[id].place != at).map(id => to(id, at)), ...gone.filter(id => P[id]?.place == at).map(id => to(id, ''))],
      ids.length && gone.length ? `${name} is saved.` : gone.length ? `${gone.length == 1 ? P[gone[0]].name : many(gone.length)}: no place now.` : one ? `${P[ids[0]].name}: ${placeSay(at)}.` : `${many(ids.length)} moved to ${name}.`)
      .then(status => { if (status != 200) return; forget(); if (ST.here == page) goBack(); else paint(); });
  },
};
