// The places where the parts are, such as a drawer or a box. A place is only a word in the record of each part, so it exists as long as one part is there.
import { P } from './engine/core.js';
import { byName, places, search } from './records.js';
import { esc, units } from './text.js';
import { $, $$, sure } from './dom.js';
import { change } from './changes.js';
import { partRow, row } from './rows.js';
import { ST } from './state.js';

const inPlace = name => Object.values(P).filter(p => (p.place || '') == name);
const parts = n => `${n} ${n == 1 ? 'part' : 'parts'}`;
// A place that exists already keeps its spelling, so “drawer 2” does not become another place than “Drawer 2”. but: a place that gets another name now
export const placeLike = (name, but) => places().find(t => t != but && t.toLowerCase() == name.toLowerCase()) || name;

export const placeFor = (p, name) => placeLike(name, p.place && inPlace(p.place).length == 1 ? p.place : undefined);

export const placesSay = () => String(places().length);
export const placesBody = () => `<ul>${places().map(t => row('spot', esc(t), esc(t), parts(inPlace(t).length))).join('')}</ul><button class="r act" data-place=""><span class="n">New place</span></button>`;
export const spotSay = t => ({ text: `<ul class="wide">${inPlace(t).sort(byName).map(p => `<li>${partRow(p)()}</li>`).join('')}</ul>`, does: `<button class="b" data-place="${esc(t)}">Change this place</button>` }); // The open row of a place shows its parts

// What changes: the parts that the person ticked or cleared, and with a new name every other part of this place too. A part that another device moved in the meantime stays where it is
export function placeEdits(old, name, ticked = new Set(), cleared = new Set()) {
  return Object.values(P).flatMap(p => {
    const was = p.place || '', here = old && was == old, now = ticked.has(p.id) ? name : here ? cleared.has(p.id) ? '' : name : was;
    return now == was ? [] : [{ do: 'edit', id: p.id, rev: p.rev, set: { place: now } }];
  });
}

const line = (p, old) => `<li data-id="${esc(p.id)}"><label><input type="checkbox"${old && p.place == old ? ' checked' : ''}><span class="n">${units(esc(p.name))}</span>${p.place && p.place != old ? `<span class="v">${esc(p.place)}</span>` : ''}</label></li>`;
export function openPlace(old) { // One window, for a new place and for one that exists
  const d = $('#ask'), rank = p => old && p.place == old ? 0 : p.place ? 2 : 1, l = Object.values(P).sort((a, b) => rank(a) - rank(b) || byName(a, b)), had = new Set(l.filter(p => !rank(p)).map(p => p.id));
  d.innerHTML = `<h2 id="ask-t" tabindex="-1">${old ? esc(old) : 'New place'}</h2><form method="dialog" class="place"><label for="ask-n">Name</label><input id="ask-n" maxlength="60" autocomplete="off" required pattern=".*\\S.*" value="${esc(old)}" placeholder="For example: blue box">
    <label for="ask-f">Parts in this place</label><input id="ask-f" type="search" autocomplete="off" placeholder="Search your parts"><ul>${l.map(p => line(p, old)).join('')}<li class="none0" hidden>No part has this name.</li></ul>
    <p class="how" aria-live="polite"></p><p class="acts">${old ? '<button class="b bad" value="remove" formnovalidate>Remove</button>' : ''}<button class="b" type="button">Cancel</button><button class="b k" value="yes">Save</button></p></form>`;
  const rows = $$('li[data-id]', d), on = e => $('input', e).checked, find = $('#ask-f'), save = $('[value=yes]', d);
  const tally = () => { const n = rows.filter(on).length; save.disabled = !n; $('.how', d).textContent = n ? `${parts(n)} chosen` : 'Choose at least one part.'; };
  $('ul', d).onchange = tally; tally();
  find.oninput = () => {
    const hits = find.value.trim() && new Set(search(find.value));
    for (const e of rows) e.hidden = !!hits && !hits.has(e.dataset.id);
    $('.none0', d).hidden = rows.some(e => !e.hidden); $('ul', d).scrollTop = 0;
  };
  d.querySelector('form').onkeydown = e => { if (e.key != 'Enter' || e.target.tagName != 'INPUT') return; e.preventDefault(); if (e.target.id == 'ask-n') save.click(); }; // On its own, Enter presses the first button of the window
  $('[type=button]', d).onclick = () => d.close();
  d.onclose = () => {
    const what = d.returnValue; d.returnValue = ''; if (!what) return;
    if (what == 'remove') return sure(`Remove ${old}`, `${parts(inPlace(old).length)} will have no place. The parts stay in Pinbin.`, 'Remove', () => change('Removed a place', () => placeEdits(old, ''), `${old} is removed.`));
    const ids = f => new Set(rows.filter(f).map(e => e.dataset.id)), ticked = ids(e => on(e) && !had.has(e.dataset.id)), cleared = ids(e => !on(e) && had.has(e.dataset.id));
    const name = placeLike($('#ask-n').value.trim(), old), go = () => { if (ST.sel?.[0] == 'spot') ST.sel = ['spot', name]; return change(old && name != old ? 'Renamed a place' : 'Changed a place', () => placeEdits(old, name, ticked, cleared), `${name} is saved.`); };
    if (old && name != old && inPlace(name).length) sure('Put both together', `There is already a place with the name ${name}. All parts of ${old} move there.`, 'Put together', go, true); else go();
  };
  d.returnValue = ''; d.showModal(); $(old ? 'h2' : '#ask-n', d).focus(); // A keyboard on the screen would hide the parts of a place that exists
}
