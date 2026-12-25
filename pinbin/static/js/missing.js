// What is missing in the records of the parts that the person owns. Settings counts it, and each number opens its list.
import { P } from './engine/core.js';
import { byName } from './records.js';
import { I } from './text.js';
import { headRow, partRow } from './rows.js';
import { ST } from './state.js';

// The key is also the end of the address: /settings/no-photo. mcp.py gives an agent the same lists
export const MISSING = {
  'not-checked': { name: 'Not checked yet', none: 'Every part that you own is checked.', is: p => p.unsure },
  'no-photo': { name: 'No photo', none: 'Every part that you own has a photo.', is: p => !p.photo },
  'no-place': { name: 'No place', none: 'Every part that you own has a place.', is: p => !p.place },
};
export const isMissing = k => Object.hasOwn(MISSING, k);
export const missing = k => Object.values(P).filter(p => !p.ghost && (p.owned || p.count) && MISSING[k].is(p)).sort(byName); // A part that is not here yet cannot have a place

export function missingBody() {
  const l = Object.keys(MISSING).map(k => [k, missing(k).length]).filter(([, n]) => n);
  return `<li class="set"><h2>What is missing</h2><p>${l.length ? 'The parts that you own, and what their records still need.' : 'Nothing. The records of all the parts that you own are complete.'}</p>${l.map(([k, n]) => `<a class="r go" href="/settings/${k}" data-page="${k}"><span class="n">${MISSING[k].name}</span><span class="v">${n}</span></a>`).join('')}</li>`;
}

export function missingRows(k) { // The way back to Settings, and then the parts in their groups
  const l = missing(k), up = () => `<a class="r up" href="/settings" data-page="settings" data-up aria-label="${MISSING[k].name}: ${l.length}. Back to Settings">${I.l}<span class="n">${MISSING[k].name}</span><span class="v">${l.length || ''}</span></a>`;
  return [up, ...l.length ? ST.types.flatMap(t => { const of = l.filter(p => p.type == t); return of.length ? [headRow(t), ...of.map(partRow)] : []; }) : [headRow(MISSING[k].none)]];
}
