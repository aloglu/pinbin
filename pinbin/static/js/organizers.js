// Organizers: things with drawers. An organizer is a record with rows of drawers, and a part in a drawer has the drawer as its place: @desk/7.
// A drawer has a number that never changes, and a name that the person can change. This file has the pictures of the drawers and the page of one organizer.
import { P } from './engine/core.js';
import { sizeOf, tooLarge } from './engine/size.js';
import { ORG, byName, drawerOf, drawersOf, inDrawer, placeSay, soonIn } from './records.js';
import { esc, units } from './text.js';
import { small } from './dom.js';
import { change } from './changes.js';
import { art, called, partRow, pic } from './rows.js';
import { editorButtons, editorOf, editorTitle, unsaved } from './organizer-edit.js';
import { putBody, putButtons } from './put-parts.js';
import { boxPage, inPlace, spotKey } from './places.js';
import { urlOf } from './router.js';
import { paint } from './page.js';
import { ST } from './state.js';

export const many = (n, one = 'part') => `${n} ${n == 1 ? one : one + 's'}`;
export const inside = q => q.w && q.h && q.d ? units(`Inside: ${q.w} mm wide, ${q.h} mm high, ${q.d} mm deep.`) : '';

// ---- The picture: every drawer from the front, in its real shape. A drawer is as wide as it really is only when Pinbin knows all widths of its row
// --h: the height of a drawer, in hundredths of the width of the picture. --of: its share of the height of all rows, so an organizer with many rows gets flatter drawers and stays on the screen
const highOf = row => Math.max(...row.map(q => q.h || 40));
export function drawnAs(rows) {
  const known = rows.filter(row => row.every(q => q.w)).map(row => row.reduce((n, q) => n + q.w, 0)), W = known.length ? Math.max(...known) : Math.max(...rows.map(row => row.length)) * 54, H = rows.reduce((n, row) => n + highOf(row), 0);
  return (q, row) => `--h:${((q.h || 40) / W * 100).toFixed(2)};--of:${((q.h || 40) / H).toFixed(3)};flex-grow:${wideOf(q, row)}`;
}
export const wideOf = (q, row) => row.every(x => x.w) ? q.w / Math.max(...row.map(x => x.w)) : 1;
const miniMap = (o, here) => `<div class="minimap" aria-hidden="true">${o.rows.map(row => `<div>${row.map(q => `<i style="${drawnAs(o.rows)(q, row)}" class="${q.id == here ? 'here' : inDrawer(o.id, q.id).length ? 'on' : ''}"></i>`).join('')}</div>`).join('')}</div>`;

// First one part of each kind, then the others. The drawer shows as many as it has space for
const kindOf = p => p.type + p.name.split(/[ ,]/)[0];
export function faces(l) {
  const seen = new Set(), one = [], more = [];
  for (const p of l) { (seen.has(kindOf(p)) ? more : one).push(p); seen.add(kindOf(p)); }
  return [...one, ...more].slice(0, 12);
}
// press: the attributes of the button of a drawer. soon: the parts that the agent suggests for a drawer. They wait in the picture, with a broken line. mark: more classes. end: what stands after a row. below: what stands below the drawers
export function front(o, here, press, { bare, soon = () => [], mark = () => '', end = () => '', below = '' } = {}) {
  const less = small(), shape = drawnAs(o.rows);
  return `<div class="front${bare ? ' bare' : ''}">${o.rows.map((row, r) => `<div>${row.map((q, c) => {
    const l = inDrawer(o.id, q.id).sort(byName), more = soon(q), name = esc(q.name), say = more.length ? less ? '+' + more.length : `Add ${more.length}` : l.length > 1 ? less ? l.length : many(l.length) : l.length && !less ? esc(l[0].name) : '';
    return `<button class="drawer${l.length ? '' : ' no'}${q.name.length > 3 ? ' long' : ''}${more.length ? ' soon' : ''}${mark(q, r, c)}" style="${shape(q, row)}" ${press(q, r, c)} aria-pressed="${q === here || !!q.id && q.id == here}" title="${name}" aria-label="${name}, ${l.length ? l.map(p => esc(p.name)).join(', ') : 'empty'}${more.length ? `. Suggested: ${more.map(p => esc(p.name)).join(', ')}` : ''}"><b>${name}</b>${bare ? '' : `<span class="a">${faces([...l, ...more]).map(art).join('')}</span>${say ? `<small>${say}</small>` : ''}`}</button>`;
  }).join('')}${end(row, r)}</div>`).join('')}${below}</div>`;
}

// ---- The pages. set-storage:desk is an organizer, set-storage:desk:change its editor, set-storage:desk:7 puts parts in a drawer, and set-storage:+ is a new organizer. A place without drawers starts with =: see places.js
// up: the pages above this one. They stand before the title, in one line: Storage › Desk organizer › Add parts to A1
const TOP = ['set-storage', 'Storage'];
export function organizerPage(at) {
  const [id, what] = at.split(':'), o = ORG[id];
  if (id[0] == '=') return boxPage(id, what, TOP);
  if (id == '+') return { name: 'Add an organizer', wide: true, up: [TOP], title: () => editorTitle(''), buttons: () => editorButtons(''), body: () => editorOf('') };
  if (!o) return null;
  if (what == 'change') return { name: `Change ${o.name}`, wide: true, up: [TOP], title: () => editorTitle(id), buttons: () => editorButtons(id), body: () => editorOf(id) };
  if (what) { const q = drawerOf(id, +what); return q ? { name: `Add parts to ${q.name}`, wide: true, up: [TOP, ['set-storage:' + id, o.name]], ...(to => ({ buttons: () => putButtons(to), body: () => putBody(to) }))({ at: `@${id}/${q.id}`, name: q.name, page: `set-storage:${id}:${q.id}`, drawer: q, map: () => miniMap(o, q.id) }) } : null; }
  return { name: o.name, wide: true, up: [TOP], body: () => organizerBody(o), buttons: () => `${unsaved(id) ? '<span class="uns">Not saved yet</span>' : ''}<a class="b" href="${urlOf(`set-storage:${id}:change`)}" data-page="set-storage:${id}:change">Change</a>` };
}
function organizerBody(o) {
  const q = ST.sel?.[0] == 'drawer' && drawerOf(o.id, ST.sel[1]), l = q ? inDrawer(o.id, q.id).sort(byName) : [], put = q && `set-storage:${o.id}:${q.id}`, all = soonIn(o.id), mine = q ? soonIn(o.id, q.id) : [];
  const tabs = all.length ? `<div class="tabs"><button data-home data-bold="Suggested ${all.length}" aria-pressed="${!q}"><span>Suggested <small>${all.length}</small></span></button>${q ? `<button aria-pressed="true">${esc(q.name)}</button>` : ''}</div>` : '';
  const why = p => `<small>${[p.place && `Now in ${esc(placeSay(p.place))}.`, large(p, drawerOf(...partsOf(p.suggest.place))) && `<span class="uns">Too large: ${sizeOf(p.look).join(' × ')} mm.</span>`, esc(p.suggest.why || '')].filter(Boolean).join(' ')}</small>`;
  const ask = (n, at) => `<p class="acts"><button class="b k" data-o="keep" data-at="${at}">Keep${n > 1 ? ` all ${n}` : ''}</button><button class="b bad" data-o="drop" data-at="${at}">Delete</button></p>`;
  const waits = '<p>Nothing moves until you press Keep.</p>';
  if (all.length && !q) return `<div class="duo">${front(o, 0, x => `data-k="drawer" data-i="${x.id}"`, { soon: x => soonIn(o.id, x.id) })}<div class="panel">${tabs}${waits}<ul>${all.map(p => { const [, n] = partsOf(p.suggest.place); return `<li><button class="r" data-k="drawer" data-i="${n}">${pic(p)}<span class="n">${called(p)}${why(p)}</span><b>${esc(drawerOf(o.id, n).name)}</b></button></li>`; }).join('')}</ul>${ask(all.length, '')}</div></div>`;
  return `<div class="duo">${front(o, q?.id, x => `data-k="drawer" data-i="${x.id}"`, { soon: x => soonIn(o.id, x.id) })}<div class="panel">${tabs}${q ? `${tabs ? '' : `<h2>${esc(q.name)}</h2>`}<p>${l.length ? many(l.length) : 'Empty'}. ${inside(q)}</p>${l.length ? `<ul>${l.map(p => `<li>${partRow(p)()}</li>`).join('')}</ul>` : ''}${mine.length ? `<h2>Suggestions</h2>${waits}<ul>${mine.map(p => `<li class="r">${pic(p)}<span class="n">${called(p)}${why(p)}</span></li>`).join('')}</ul>${ask(mine.length, q.id)}` : ''}<p class="acts"><a class="b${mine.length ? '' : ' k'}" href="${urlOf(put)}" data-page="${put}">Add parts</a></p>` : '<h2>Drawers</h2><p>Press a drawer to see what is in it, or to put parts in it.</p>'}</div></div>`;
}
export const organizerRow = o => {
  const all = drawersOf(o), n = all.filter(q => inDrawer(o.id, q.id).length).length, soon = soonIn(o.id).length;
  return placeRow('set-storage:' + o.id, miniMap(o), o.name, `${n} of ${many(all.length, 'drawer')} ${n == 1 ? 'has' : 'have'} parts`, soon ? `<span class="s ask">${soon} suggested</span>` : '');
};
export const placeRow = (h, map, name, say, more = '') => `<li><a class="r orgr" href="${urlOf(h)}" data-page="${esc(h)}">${map}<span class="n">${esc(name)}<small>${say}</small>${more}</span></a></li>`; // An organizer or a box on the page Storage

// ---- The row Place of a part: the organizer that the person looks at, and the drawer that the part is in
export const partsOf = place => { const [, id, n] = /^@([^/]+)\/(\d+)$/.exec(place || '') || []; return id && ORG[id] ? [id, +n] : []; };
export function drawersFor(p) { // Below the list of places. A row leads to the drawer or the box
  const [id, n] = partsOf(p.place), look = ST.move?.[0] == p.id && ORG[ST.move[1]] ? ST.move[1] : id, o = ORG[look], box = p.place && p.place[0] != '@' && spotKey(p.place);
  if (!o) return { text: '', after: box ? `<ul class="wide"><li><a class="r" href="${urlOf(box)}" data-page="${esc(box)}"><span class="n">${esc(p.place)}</span><span class="v">${many(inPlace(p.place).length)}</span></a></li></ul>` : '' };
  const q = look == id && drawerOf(id, n), at = placeSay(p.place);
  return {
    text: `${front(o, q?.id, x => `data-drawer="@${o.id}/${x.id}"`, { bare: true })}<p class="hint"><small>${q ? 'Press another drawer to move the part.' : `Press a drawer to put the part in it.${at ? ` It is in ${esc(at)} now.` : ''}`}</small></p>`,
    after: q ? `<ul class="wide"><li><a class="r" href="${urlOf('set-storage:' + id)}" data-page="set-storage:${id}" data-at="${n}"><span class="n">Drawer ${esc(q.name)}</span><span class="v">${many(inDrawer(id, n).length)}</span></a></li></ul>` : '',
  };
}
export const large = (p, q) => tooLarge(p.look, q) ? sizeOf(p.look) : null;
export function moveTo(id, to) { // One press on a drawer moves the part
  const [org, n] = partsOf(to), size = large(P[id], drawerOf(org, n)); ST.move = null;
  return change('Moved', () => P[id] && P[id].place != to ? [{ do: 'edit', id, rev: P[id].rev, set: { place: to } }] : null, `Place: ${placeSay(to)}.${size ? ` The part is ${size.join(' × ')} mm. That is too large for this drawer.` : ''}`);
}
export function decide(keep, n) { // n: one drawer, or nothing for all of them
  const id = ST.cur[1].split(':')[1], l = soonIn(id, +n), one = l.length == 1 ? l[0] : null, to = n ? drawerOf(id, +n).name : ORG[id].name; if (!n) ST.sel = null;
  return change(keep ? 'Kept a suggestion' : 'Deleted a suggestion', () => l.map(p => [p.suggest, P[p.id]]).filter(([s, p]) => p?.suggest?.place == s.place).map(([s, p]) => ({ do: 'edit', id: p.id, rev: p.rev, set: keep ? { place: s.place } : { suggest: {} } })),
    keep ? one ? `${one.name}: ${placeSay(one.suggest.place)}.` : `${many(l.length)} moved${n ? ` to ${to}` : ''}.` : `The suggestion for ${n ? to : one ? one.name : many(l.length)} is deleted.`);
}
export function lookIn(id) { ST.move = [ST.cur[1], id]; paint(); } // Another organizer. The part moves only when the person presses a drawer
