// Incomplete: what is missing in the records of the parts that the person owns. Settings has a page for it, with a tab for each kind of gap.
import { P } from './engine/core.js';
import { byName, drawersOf, organizers, placeSay, places } from './records.js';
import { esc } from './text.js';
import { askName } from './dom.js';
import { byKind, called, pic } from './rows.js';
import { change } from './changes.js';
import { placeFor } from './places.js';
import { entry, urlOf } from './router.js';
import { paint } from './page.js';
import { ST } from './state.js';

// The key is also the end of the address: /settings/no-photo. mcp.py gives an agent the same lists
export const MISSING = {
  'not-checked': { name: 'Not checked', none: 'Every part that you own is checked.', is: p => p.unsure },
  'no-photo': { name: 'No photo', none: 'Every part that you own has a photo.', is: p => !p.photo },
  'no-place': { name: 'No place', none: 'Every part that you own has a place.', is: p => !p.place },
};
export const isMissing = k => Object.hasOwn(MISSING, k);
export const missing = k => Object.values(P).filter(p => !p.ghost && (p.owned || p.count) && MISSING[k].is(p)).sort(byName); // A part that is not here yet cannot have a place

const gaps = () => Object.values(P).filter(p => Object.keys(MISSING).some(k => missing(k).includes(p))).length;
export const missingSay = () => { const n = gaps(); return n ? `${n} ${n == 1 ? 'part' : 'parts'}` : 'Nothing'; };

// The open tab is a part of the address, so a new load of the page and Back show the same one
const tabNow = () => /^set-incomplete-(.+)$/.exec(ST.here)?.[1] || ST.tab['set-incomplete'] || Object.keys(MISSING).find(k => missing(k).length) || 'not-checked';
export function showGap(k) { ST.tab['set-incomplete'] = k; ST.here = 'set-incomplete-' + k; history.replaceState(entry(), '', urlOf(ST.here)); ST.returned = { sel: null, top: 0 }; paint(); }

const NEW = ' new'; // No place starts with a space
const placeRow = p => `<li class="r put"><a href="${urlOf('part-' + p.id)}" data-page="part-${p.id}">${pic(p)}<span class="n">${called(p)}</span></a><select data-put="${esc(p.id)}" aria-label="Place of ${esc(p.name)}"><option value="">Choose</option>${organizers().map(o => `<optgroup label="${esc(o.name)}">${drawersOf(o).map(q => `<option value="@${o.id}/${q.id}">${esc(q.name)}</option>`).join('')}</optgroup>`).join('')}${places().map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}<option value="${NEW}">New place…</option></select></li>`;
export function putPart(e) { // The person chose a place in the row of a part. The part then leaves the list, and the next one takes its place
  const id = e.dataset.put, name = e.value, next = e.closest('li').nextElementSibling?.querySelector('select')?.dataset.put, field = '#rows [data-put="' + CSS.escape(next) + '"]';
  const put = to => { const t = placeFor(P[id], to); return change('Moved', () => P[id] && [{ do: 'edit', id, rev: P[id].rev, set: { place: t } }], `${P[id].name}: ${placeSay(t)}.`).then(() => { if (next && document.activeElement == document.body) document.querySelector(field)?.focus({ preventScroll: true }); }); };
  if (name == NEW) { e.value = ''; askName('New place', '', 'Save', put); } else if (name) put(name);
}

export function missingBody() {
  const k = tabNow(), l = missing(k), row = k == 'no-place' ? placeRow : undefined;
  return `<div class="tabs">${Object.keys(MISSING).map(x => `<button data-gap="${x}" data-bold="${MISSING[x].name} ${missing(x).length}" aria-pressed="${x == k}"><span>${MISSING[x].name} <small>${missing(x).length}</small></span></button>`).join('')}</div>${
    l.length ? byKind(l, row) : `<p class="none0">${MISSING[k].none}</p>`}`;
}
