// The rows that every list and every page uses.
import { ST } from './state.js';
import { ART, draw, svgOf } from './engine/drawing.js';
import { P } from './engine/core.js';
import { SHAPES } from './engine/shapes.js';
import { countSay } from './records.js';
import { esc, units } from './text.js';
import { urlOf } from './router.js';
import { rowOpen, rowSay } from './details.js';

// ---- One row, used for everything
const eq = (k, i) => ST.sel && ST.sel[0] == k && ST.sel[1] == i;
export const row = (k, i, name, val = '', lead = '') => {
  const on = !!eq(k, i), opens = k != 'step' && ST.cur[0] != 'find'; // A row opens and shows its explanation
  return `<li><button class="r" data-k="${k}" data-i="${i}" ${opens ? `aria-expanded="${on}"` : `aria-pressed="${on}"`}>${lead}<span class="n">${name}</span>${val ? `<span class="v">${val}</span>` : ''}</button>${opens && on && rowOpen() ? rowSay() : ''}</li>`;
};
export const link = (h, name, val = '', lead = '') => `<a class="r" href="${urlOf(h)}" data-page="${h}">${lead}<span class="n">${name}</span>${val ? `<span class="v">${val}</span>` : ''}</a>`;
export const num = n => `<span class="l num">${n}</span>`;
const CROP = { npn: [0, 0, 5.4, 6], link: [0, 0, 22, 12], lcd: [0, 0, 82, 36], ledr: [0, 0, 6.2, 6.4], ledy: [0, 0, 6.2, 6.4], ldr: [0, 0, 6, 6] };
for (const k in SHAPES) if (SHAPES[k].m3?.[0] == 'res') CROP[k] = [5, -.3, 10, 3.4];
export const art = p => p.look ? (CROP[p.look] ||= ART[p.look][3]) ? `<svg class="art" viewBox="${CROP[p.look].join(' ')}" aria-hidden="true">${draw(p.look)}</svg>` : svgOf(p.look, .6) : p.photo ? `<img class="th" src="/photos/${p.photo}" alt="" loading="lazy">` : '';
export const pic = p => `<span class="l">${art(p)}</span>`;
export const headRow = (t, more = '') => Object.assign(() => `<h3><span>${t}</span>${more}</h3>`, { head: 1 });
export const rowTo = (h, ...a) => Object.assign(() => link(h, ...a.map(x => typeof x == 'function' ? x() : x)), { to: h }); // to: the page that it opens
// Two parts can have the same name, such as two copies of one board with another chip. Then the model stands below it.
const twins = p => p.model && Object.values(P).some(x => x != p && x.name.toLowerCase() == p.name.toLowerCase());
export const called = p => units(esc(p.name)) + (twins(p) ? `<small class="md">${esc(p.model)}</small>` : '');
export const partRow = p => rowTo('part-' + p.id, () => called(p), () => esc(countSay(p)), () => pic(p));
export const byKind = (l, one = p => `<li>${partRow(p)()}</li>`) => ST.types.map(t => { const of = l.filter(p => p.type == t); return of.length ? `<h3>${esc(t)}</h3><ul>${of.map(one).join('')}</ul>` : ''; }).join(''); // Parts below the names of their kinds, as in the list Parts
export const buyRow = b => rowTo('buy-' + b.id, () => called(P[b.part]), () => b.want, () => pic(P[b.part]));
export const button = (does, t, main, bad) => `<button class="b ${main ? 'k' : bad ? 'bad' : ''}" data-does="${does}">${t}</button>`;
// Who did a change, and Undo on the right in the same line. When the change is undone, the place of the button stays, so nothing below it moves
export const doneBy = (html, does, undone) => `<div class="who"><p>${html}</p>${does ? button(does, 'Undo') : undone ? '<button class="b free" disabled>Undo</button>' : ''}</div>`;
export const goRow = (h, name, val1) => `<li><a class="r go" href="${urlOf(h)}" data-page="${h}"><span class="n">${name}</span><span class="v">${val1}</span></a></li>`;
