// The list on the left, and the search over it. It draws only the rows in view.
import { ST } from './state.js';
import { svgOf } from './engine/drawing.js';
import { P, val } from './engine/core.js';
import { byName, isListed, onList, orderOf, search, toCome } from './records.js';
import { esc } from './text.js';
import { $, $$, bolden } from './dom.js';
import { FINDER, findFor, ohmOf } from './resistor.js';
import { inList, key, onPage, pageOf, setQ } from './router.js';
import { buyRow, headRow, link, partRow } from './rows.js';
import { settingRows } from './settings.js';
import { sendListButton } from './share.js';
import { findProjects, projectRows } from './project-details.js';

// ---- The list on the left. It draws only the rows in view.
export const KEEP = {};
const ROWH = 64; // How high a row is. The styles have the same number.
let UP = 0;
export let LS = []; // LSTOP: where the list must stand after the next painting

function rowsFor() {
  if (ST.q.trim()) {
    const l = search(ST.q).filter(id => P[id].owned !== undefined), size = !ST.guest && findFor(ST.q), tool = size && (() => link(size > 0 ? 'find-resistor-' + size : 'find-resistor', FINDER.name, size > 0 ? val(size, 'Ω') : '', `<span class="l">${svgOf('bands', .2)}</span>`)), rows = [...findProjects(ST.q), ...l.map(id => { const b = toCome(P[id]); return b ? buyRow(b) : partRow(P[id]); })];
    if (tool) rows.splice(size > 0 && P[l[0]] && ohmOf(P[l[0]]) == size ? 1 : 0, 0, tool); // The part itself comes first
    return rows;
  }
  if (ST.list == 'settings') return settingRows();
  if (ST.list == 'projects') return projectRows();
  const byPart = (a, b) => byName(P[a.part], P[b.part]);
  if (ST.list == 'to-buy') {
    const l = onList(), buy = l.filter(b => b.state == 'buy').sort(byPart), orders = [...new Set(l.filter(b => b.state == 'ordered').map(orderOf))].sort();
    return [...buy.length ? [headRow('Not ordered', sendListButton()), ...buy.map(buyRow)] : [], ...orders.flatMap(o => {
      const of = l.filter(b => b.state == 'ordered' && orderOf(b) == o).sort(byPart);
      return [headRow(esc(o), of.length > 1 ? `<button data-all="${esc(o)}">All arrived</button>` : ''), ...of.map(buyRow)];
    })];
  }
  return ST.types.flatMap(t => { const l = Object.values(P).filter(p => p.type == t && isListed(p)).sort(byName); return l.length ? [headRow(t), ...l.map(partRow)] : []; });
}

export function list(reset) {
  LS = rowsFor(); ST.drawnRows = ''; UP = LS[0]?.head ? 16 : 0;
  const n = LS.length, el = $('#ls ul');
  $$('#bar [data-page]').forEach(a => a.setAttribute('aria-current', ST.list == a.dataset.page));
  $('#hits').textContent = ST.q.trim() && `${n} ${n == 1 ? 'result' : 'results'}`;
  searching();
  el.style.height = n ? n * ROWH - UP + 'px' : 'auto';
  if (reset) $('#ls').scrollTop = 0;
  if (n) return rowsIn();
  ST.drawnRows = 'none';
  el.innerHTML = `<li class="none0">${ST.q.trim() ? `Nothing matches “${esc(ST.q)}”.` : ST.list == 'to-buy' ? 'Nothing to buy. To add something, open a part and press the cart next to its name.' : ST.list == 'projects' ? 'There are no projects yet.' : 'There are no parts yet. Your agent can add them.'}</li>`;
}

export function rowsIn(keep) { // keep: a row that must exist, for the keyboard
  if (ST.drawnRows == 'none') return;
  const el = $('#ls'), a = Math.max(0, Math.floor(el.scrollTop / ROWH) - 5), b = Math.min(LS.length, Math.ceil((el.scrollTop + el.clientHeight) / ROWH) + 5);
  const at = document.activeElement?.closest?.('#ls li'), f = keep ?? (at ? +at.dataset.n : -1), now = onPage() ? inList(key(ST.cur)) < 0 && (ST.entry.root || key(ST.cur)).replace(/^set-storage:.*/, 'set-storage') || key(ST.cur) : '', sig = [a, b, now, f].join();
  const focus = () => $(`#ls li[data-n="${f}"] :is(a, .r)`)?.focus({ preventScroll: true });
  if (sig == ST.drawnRows) { if (keep !== undefined) focus(); return; }
  ST.drawnRows = sig;
  const ns = Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
  if (LS[f] && !ns.includes(f)) ns.push(f);
  $('#ls ul').innerHTML = ns.map(i => `<li data-n="${i}" style="top:${i * ROWH - UP}px" aria-setsize="${LS.length}" aria-posinset="${i + 1}">${LS[i]()}</li>`).join('');
  $(`#ls [data-page="${CSS.escape(now)}"]`)?.setAttribute('aria-current', 'true'); bolden(el);
  if (LS[f]) focus();
}

export function step(n, d) { // The arrow keys go to the next row that is not a heading
  for (n += d; LS[n]; n += d) {
    if (LS[n].head) continue;
    const el = $('#ls'), y = n * ROWH - UP;
    if (y < el.scrollTop) el.scrollTop = y; else if (y + ROWH > el.scrollTop + el.clientHeight) el.scrollTop = y + ROWH - el.clientHeight;
    return rowsIn(n);
  }
}
export function firstPage() {
  return pageOf(LS.map(f => f.to).find(h => h && !h.startsWith('set-')) || Object.keys(P).slice(0, 1).map(id => 'part-' + id)[0]);
}
export function showInList(now) { // Only when the row is not on the screen
  const n = inList(now), e = $('#ls'), y = n * ROWH - UP; if (n < 0 || y >= e.scrollTop && y + ROWH <= e.scrollTop + e.clientHeight) return;
  e.scrollTop = Math.max(0, y - e.clientHeight / 3); rowsIn();
}
export function showArchive() { // Its first projects are on the screen, so the person sees that something opened
  const el = $('#ls'), n = LS.findIndex(f => f.archive), end = Math.min(LS.length, n + 3) * ROWH - UP;
  if (ST.archive && end > el.scrollTop + el.clientHeight) { el.scrollTop = end - el.clientHeight; rowsIn(); }
}
export function seek(on) { ST.seeking = on; $('#bar .find').hidden = !on; $('#seek').ariaExpanded = on; }
export function searching() { // The results take the place of an open page on a phone. Afterward, the page is as it was
  const c = $('#app').classList, was = c.contains('q');
  if (was == !!ST.q) return;
  if (ST.q) ST.pageTop = $('#pg').scrollTop;
  c.toggle('q', !!ST.q);
  if (!ST.q && c.contains('item')) $('#pg').scrollTop = ST.pageTop;
}
export function openSearch() { seek(true); $('#find').focus(); $('#find').select(); }
export function closeSearch() { setQ(''); list(); $('#ls').scrollTop = KEEP[ST.list] || 0; rowsIn(); $('#seek').focus({ preventScroll: true }); }
