// The editor of an organizer. The person edits the picture itself: they press a drawer, and choose if a change is for this drawer, its row or all of them.
import { ORG, inDrawer } from './records.js';
import { esc } from './text.js';
import { $, $$, small, sure, toast } from './dom.js';
import { change, newRef } from './changes.js';
import { drawnAs, front, many } from './organizers.js';
import { goBack, swap } from './router.js';
import { paint } from './page.js';
import { ST } from './state.js';

const MOST = { rows: 16, drawers: 10 }; // As in kinds.py
const SIZES = [['w', 'Inside width'], ['h', 'Inside height'], ['d', 'Inside depth']]; // Somebody who measures the outside gets a number that is too large, and a part does not go in
let ED = null; // What the person edits: { id, rev, name, rows, was: how it started, r, c: the chosen drawer, scope: one, row or all, from: the first name of many, old: the names before that }
const shapeOf = () => JSON.stringify([ED.name, ED.rows]), copy = rows => rows.map(row => row.map(q => ({ ...q })));
export const unsaved = id => ED?.id === id && shapeOf() != ED.was;
export const forgetEdit = () => { ED = null; };
function begin(id) { // The work stays when the person goes away and comes back. Without any, the page shows the newest record
  const o = ORG[id]; if (ED?.id === id && (unsaved(id) || ED.rev == o?.rev)) return;
  const { r = 0, c = 0, scope = id ? 'one' : 'all' } = ED?.id === id ? ED : {};
  ED = { id, rev: o?.rev, name: o?.name || '', rows: o ? copy(o.rows) : [Array.from({ length: 5 }, (_, i) => ({ name: 'A' + (i + 1) }))], r, c, scope, from: '', old: null };
  ED.was = shapeOf(); stay();
}
const stay = () => { ED.r = Math.min(ED.r, ED.rows.length - 1); ED.c = Math.min(ED.c, ED.rows[ED.r].length - 1); };
const chosen = (r, c) => ED.scope == 'all' || r == ED.r && (ED.scope == 'row' || c == ED.c), all = () => ED.rows.flatMap((row, r) => row.filter((_, c) => chosen(r, c)));

// ---- Names. A new drawer gets the next free name. The other names never change by themselves, because the labels on the real drawers do not change either
const same = n => n.trim().toLowerCase();
export function after(name, used) { // B5 gives B6, 09 gives 10, and Sensors gives Sensors 2
  const [, words, n] = /^(.*?)(\d+)$/.exec(name.trim()) || [0, name.trim() + ' ', '1']; let i = +n + 1; const next = () => words + String(i).padStart(n.length, '0'); while (used?.has(same(next()))) i++;
  return next();
}
export function namesBelow(rows) { // The names of a new row: C1, C2 … below B1, B2 …
  const used = new Set(rows.flat().map(q => same(q.name))), last = rows.at(-1), letter = /^([a-z])\d+$/i.exec(last[0].name.trim())?.[1];
  if (letter) for (let c = letter.charCodeAt(0) + 1; /[a-z]/i.test(String.fromCharCode(c)); c++) if (![...used].some(n => RegExp(`^${String.fromCharCode(c)}\\d+$`, 'i').test(n))) return last.map((_, i) => String.fromCharCode(c) + (i + 1));
  let n = last.at(-1).name; return last.map(() => { n = after(n, used); used.add(same(n)); return n; });
}
export function countFrom(first, rows) { // From A1, each row gets the next letter. From anything else, the numbers go on through all rows
  const [, letter, n] = /^([a-z])(\d+)$/i.exec(first) || [], end = letter && letter.toUpperCase().charCodeAt(0) + rows.length - 1; let name = '';
  return rows.map((row, r) => row.map((_, c) => letter && rows.length > 1 && end <= 90 ? String.fromCharCode(letter.charCodeAt(0) + r) + String(+n + c).padStart(n.length, '0') : name = name ? after(name) : /\d$/.test(first) ? first : first + ' 1'));
}
export function wrongIn(rows) { // Two drawers with one name, or a drawer without a name: [the name, what to say]
  const seen = new Set();
  for (const q of rows.flat()) { const n = same(q.name); if (!n) return ['', 'A drawer has no name.']; if (seen.has(n)) return [n, `Two drawers have the name ${q.name.trim()}.`]; seen.add(n); }
  return null;
}
const wrong = () => wrongIn(ED.rows), nameNow = () => ED.rows[ED.r][ED.c].name.trim() || 'No name';

// ---- The drawing beside the numbers. A number that nobody knows yet gets a usual value and a broken line
const line = (...l) => l.map((v, i) => (i % 2 ? ' ' : i ? 'L' : 'M') + v.toFixed(1)).join(''), dash = (v, gap) => v ? '' : ` stroke-dasharray="${gap}"`, usual = q => [q.w || 54, q.h || 40, q.d || 140];
function oneDrawer(q) {
  // The lines that belong to the numbers run inside the walls
  const [w, h, d] = usual(q), X = d * .5, Y = d * .29, k = Math.min(150 / (w + X), 92 / (h + Y)), n = v => Math.max(9, v * k), a = n(w), b = n(h), x = n(X), y = Math.max(6, Y * k), x0 = 62 + (150 - a - x) / 2, y1 = 24 + (92 + b + y) / 2, y0 = y1 - b, t = Math.min(4, a / 6, y / 4), i = Math.min(6, a / 5, b / 5);
  return `<svg class="sketch" viewBox="0 0 280 140" aria-hidden="true"><path class="box" d="${line(x0, y0, x0 + x, y0 - y, x0 + a + x, y0 - y, x0 + a, y0)}Z${line(x0 + t * 1.8, y0 - t * .6, x0 + x + t * .4, y0 - y + t * .8, x0 + a + x - t * 1.8, y0 - y + t * .8, x0 + a - t * .4, y0 - t * .6)}Z${line(x0 + a + x, y0 - y, x0 + a + x, y1 - y)}${line(x0 + a, y0, x0 + a, y1)}${line(x0, y0, x0, y1, x0 + a, y1, x0 + a + x, y1 - y)}"/>
    <path class="kw"${dash(q.w, '4 5')} d="${line(x0 + i, y1 - i, x0 + a - i, y1 - i)}"/><path class="kh"${dash(q.h, '4 5')} d="${line(x0 + i, y0, x0 + i, y1 - i)}"/><path class="kd"${dash(q.d, '4 5')} d="${line(x0 + a - i, y1 - i, x0 + a + x - i, y1 - y - i)}"/>
    <text class="kw" x="${x0 + a / 2}" y="${y1 + 17}" text-anchor="middle">Width</text><text class="kh" x="${x0 - 8}" y="${y0 + b / 2 + 5}" text-anchor="end">Height</text><text class="kd" x="${x0 + a + x / 2 + 9}" y="${y1 - y / 2 + 13}">Depth</text></svg>`;
}
function manyDrawers(rows) { // Every drawer with its own size, all in one scale. The lowest row comes first, so the others stand on it
  const sum = row => row.reduce((n, q) => n + usual(q)[0], 0), W = Math.max(...rows.map(sum)), high = rows.map(row => Math.max(...row.map(q => usual(q)[1]))), H = high.reduce((a, b) => a + b), D = Math.max(...rows.flat().map(q => usual(q)[2])), k = Math.min(262 / (W + D * .5), 126 / (H + D * .29));
  let out = '', y1 = 70 + (H + D * .29) * k / 2;
  for (let r = rows.length - 1; r >= 0; r--) {
    let x0 = 140 - (W + D * .5) * k / 2; const f = W / sum(rows[r]);
    for (const q of rows[r]) {
      const [w, h, d] = usual(q), a = w * k * f, b = h * k, x = d * .5 * k, y = d * .29 * k, y0 = y1 - b, i = Math.min(3, a / 6, y / 5), left = x0 + i * 1.8, back = x0 + x + i * .4, near = y0 - i * .6, far = y0 - y + i * .7, hole = line(left, near, back, far, x0 + a + x - i * 1.8, far, x0 + a - i * .4, near) + 'Z', id = `in-${r}-${rows[r].indexOf(q)}`;
      out += `<path class="box" d="${line(x0, y1, x0, y0, x0 + x, y0 - y, x0 + a + x, y0 - y, x0 + a + x, y1 - y, x0 + a, y1)}Z${line(x0, y0, x0 + a, y0, x0 + a + x, y0 - y)}${line(x0 + a, y0, x0 + a, y1)}"/><path class="hole" d="${hole}"/><clipPath id="${id}"><path d="${hole}"/></clipPath><path class="wall" clip-path="url(#${id})" d="${line(left, near, back, far, back, Math.min(near, far + b * .8), left + Math.max(0, x - i) * Math.max(0, 1 - b * .8 / y), near)}Z"/><path class="kw"${dash(q.w, '3 3')} d="${line(x0, y1, x0 + a, y1)}"/><path class="kh"${dash(q.h, '3 3')} d="${line(x0, y0, x0, y1)}"/><path class="kd"${dash(q.d, '3 3')} d="${line(x0, y0, x0 + x, y0 - y)}"/>`;
      x0 += a;
    }
    y1 -= high[r] * k;
  }
  return `<svg class="sketch many" viewBox="0 0 280 140" aria-hidden="true">${out}</svg>`;
}
const sketch = () => ED.scope == 'one' || ED.rows.flat().length == 1 ? oneDrawer(ED.rows[ED.r][ED.c]) : manyDrawers(ED.scope == 'row' ? [ED.rows[ED.r]] : ED.rows);

// ---- The page
const removable = () => ED.scope == 'all' ? !!ED.id : ED.rows.flat().length > 1 && !(ED.scope == 'row' && ED.rows.length == 1);
// The title of the page is the field for the name, so the picture and the panel stand in the same place as before the person pressed Change
export const editorTitle = id => { begin(id); return `<input id="org-name" data-org-name aria-label="Name of the organizer" maxlength="60" autocomplete="off" value="${esc(ED.name)}" placeholder="Organizer name">`; };
export const editorButtons = id => { begin(id); return `${small() ? '' : '<button class="b" data-back>Cancel</button>'}<button class="b k" data-o="save"${wrong() ? ' disabled' : ''}>Save</button>`; };
export function editorOf(id) {
  begin(id);
  const n = ED.rows.flat().length, l = all(), bad = wrong(), scopes = [['one', 'This drawer'], ['row', 'This row'], ['all', 'All ' + n]]; // The number can change, so it stands last
  const number = ([k, name]) => { const v = new Set(l.map(q => q[k] || '')), one = v.size == 1; return `<label class="size k${k}"><span>${name}</span><input data-mm="${k}" inputmode="numeric" autocomplete="off" maxlength="4" value="${one ? [...v][0] : ''}" placeholder="${one ? '' : 'Mixed'}"><i>mm</i></label>`; };
  const more = (row, r) => row.length < MOST.drawers ? `<button class="plus" data-o="more" data-at="${r}" aria-label="Add a drawer to row ${r + 1}" title="Add a drawer">+</button>` : '';
  const word = { one: 'Remove drawer', row: 'Remove row', all: 'Remove organizer' };
  return `<div class="duo editor">${front(ED, ED.rows[ED.r][ED.c], (q, r, c) => `data-o="cell" data-at="${r} ${c}"`, { mark: (q, r, c) => (chosen(r, c) ? ' chosen' : '') + (bad?.[0] === same(q.name) ? ' er' : ''), end: more, below: ED.rows.length < MOST.rows ? '<button class="plus below" data-o="row">+ Add a row</button>' : '' })}
    <div class="panel"><div class="tabs" role="group" aria-label="What to change">${scopes.map(([k, t]) => `<button data-o="scope" data-at="${k}" data-bold="${t}" aria-pressed="${ED.scope == k}">${t}</button>`).join('')}</div><div class="sizes">${sketch()}${
      ED.scope == 'one' ? `<label class="size name"><span>Name</span><input data-called autocomplete="off" maxlength="24" value="${esc(ED.rows[ED.r][ED.c].name)}"></label>` : `<label class="size name"><span>Name from</span><input data-count-from autocomplete="off" maxlength="20" value="${esc(ED.from)}" placeholder="A1"></label>`}${SIZES.map(number).join('')}</div>
    <div class="foot"><span class="er">${esc(bad?.[1] || '')}</span><button class="b bad" data-o="${ED.scope == 'all' ? 'gone' : 'less'}" data-bold="${word.all}"${removable() ? '' : ' disabled'}>${word[ED.scope]}</button></div></div></div>`;
}
function follow() { // The picture follows each letter, and the field stays, so a keyboard on a phone never loses a letter
  const bad = wrong(), shape = drawnAs(ED.rows); $('#toast').hidden = true;
  for (const b of $$('#rows [data-o=cell]')) { const [r, c] = b.dataset.at.split(' '), row = ED.rows[r], q = row[c], l = ED.id && q.id ? inDrawer(ED.id, q.id) : []; b.style.cssText = shape(q, row); b.firstChild.textContent = b.title = q.name; b.ariaLabel = `${q.name}, ${l.length ? l.map(p => p.name).join(', ') : 'empty'}`; b.classList.toggle('er', bad?.[0] === same(q.name)); b.classList.toggle('long', q.name.length > 3); }
  $('#rows .sketch').outerHTML = sketch();
  $('#rows .foot span').textContent = bad?.[1] || '';
  for (const b of $$('[data-o=save]')) b.disabled = !!bad;
}
export function editing(e) { // The person writes in a field of the editor. False: it is another field
  const d = e.dataset, q = ED?.rows[ED.r]?.[ED.c];
  if (d.orgName !== undefined) { ED.name = e.value; return true; }
  if (d.called !== undefined) q.name = e.value;
  else if (d.mm) { const v = e.value.replace(/\D/g, ''); if (v != e.value) e.value = v; for (const x of all()) if (+v) x[d.mm] = Math.min(+v, 2000); else delete x[d.mm]; }
  else if (d.countFrom !== undefined) { // An empty field gives the old names back
    const rows = ED.scope == 'row' ? [ED.rows[ED.r]] : ED.rows; ED.old ??= rows.map(row => row.map(x => x.name)); ED.from = e.value;
    const names = e.value.trim() ? countFrom(e.value.trim(), rows) : ED.old; rows.forEach((row, r) => row.forEach((x, c) => { x.name = names[r][c]; }));
  } else return false;
  follow(); return true;
}
export function nextDrawer(e) { // Enter goes to the same field of the next drawer, so a person can measure one after the other
  const sel = e.dataset.mm ? `[data-mm=${e.dataset.mm}]` : e.dataset.called !== undefined ? '[data-called]' : ''; if (!sel || ED.scope != 'one') return e.blur();
  if (ED.c < ED.rows[ED.r].length - 1) ED.c++; else if (ED.r < ED.rows.length - 1) { ED.r++; ED.c = 0; } else return e.blur();
  paint(); const f = $('#rows ' + sel); f.focus({ preventScroll: true }); f.select();
}

const partsIn = l => l.reduce((n, q) => n + (ED.id && q.id ? inDrawer(ED.id, q.id).length : 0), 0);
const press = { // Each press in the editor. at: the drawer, the row or the tab
  cell(at) { [ED.r, ED.c] = at.split(' ').map(Number); ED.scope = 'one'; },
  scope(at) { ED.scope = at; },
  more(at) { // A copy of the last drawer of the row where the person pressed +
    const row = ED.rows[at], { id, ...q } = row.at(-1); row.push({ ...q, name: after(q.name, new Set(ED.rows.flat().map(x => same(x.name)))) });
    if (ED.scope != 'all') { ED.r = +at; ED.c = row.length - 1; }
  },
  row() { const names = namesBelow(ED.rows); ED.rows.push(ED.rows.at(-1).map(({ id, ...q }, i) => ({ ...q, name: names[i] }))); if (ED.scope != 'all') { ED.r = ED.rows.length - 1; ED.c = 0; } }, // A copy of the row above
  less() {
    const was = ED.rows.map(row => [...row]), whole = ED.scope == 'row' || ED.rows[ED.r].length == 1, n = partsIn(whole ? ED.rows[ED.r] : [ED.rows[ED.r][ED.c]]), name = ED.scope == 'row' ? 'The row' : nameNow(), ed = ED;
    if (whole) ED.rows.splice(ED.r, 1); else ED.rows[ED.r].splice(ED.c, 1); stay();
    toast(`${name} is removed.${n ? ` ${many(n)} will have no place.` : ''}`, () => { if (ED == ed) { ED.rows = was; paint(); } });
  },
};
export function inEditor(what, at) { if (what != 'less') $('#toast').hidden = true; ED.from = ''; ED.old = null; press[what](at); paint(); } // Undo of a drawer that went away stands only until the next change
export const isPress = what => Object.hasOwn(press, what);

export function saveOrganizer() {
  const { id, rev } = ED, name = ED.name.trim().replace(/\s+/g, ' '), rows = ED.rows.map(row => row.map(q => ({ ...q, name: q.name.trim() }))), [name0, rows0] = JSON.parse(ED.was), set = { ...name != name0 && { name }, ...JSON.stringify(rows) != JSON.stringify(rows0) && { rows } }, ed = ED;
  if (!name) { toast('Write a name for the organizer first.'); return $('#org-name').focus(); }
  if (id && !Object.keys(set).length) { forgetEdit(); return goBack(); }
  const made = id || 'org-' + newRef().slice(4, 16), page = ST.here;
  return change(id ? `Changed ${name}` : `Added ${name}`, () => [id ? { do: 'edit', id, rev, set } : { do: 'create', kind: 'organizer', id: made, data: { name, rows } }], `${name} is saved.`)
    .then(status => { if (status == 409 && ED == ed && ORG[id] && ORG[id].rev != rev) return toast(`${ORG[id].name} was changed on another device. Your changes are not saved.`, () => mine(ed), 'Save mine'); if (status != 200) return; if (ED == ed) forgetEdit(); if (ST.here != page) return paint(); if (id) goBack(); else swap('set-storage:' + made); });
}
function mine(ed) { // The person wants their own version. A drawer that is gone on the other device comes back as a new one
  const o = ORG[ed.id]; if (ED != ed || !o) return;
  const there = new Set(o.rows.flat().map(q => q.id)); ed.rev = o.rev; ed.rows = ed.rows.map(row => row.map(({ id, ...q }) => there.has(id) ? { id, ...q } : q)); ed.was = JSON.stringify([o.name, o.rows]); return saveOrganizer();
}
export function removeOrganizer() {
  const { id, name } = ORG[ED.id], n = partsIn(ORG[id].rows.flat());
  sure(`Remove ${name}`, n ? `${many(n)} will have no place. The parts stay in Pinbin.` : 'It has no parts.', 'Remove', () => change(`Removed ${name}`, () => ORG[id] && [{ do: 'remove', id, rev: ORG[id].rev }], `${name} is removed.`).then(status => { if (status == 200) { forgetEdit(); if (ST.here.startsWith('set-storage:' + id)) swap('set-storage'); } }));
}
