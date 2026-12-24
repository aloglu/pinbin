// Flat drawings of a whole project, from its plan. Each part is drawn around its first leg, seen from above, and then turned to its place.
import { ART, C, L, PITCH, R, breadboard, draw, ledHead, n2 } from './drawing.js';
import { BLACK } from './core.js';
import { esc } from '../text.js';
import { EC, UNO, buzzTop, encTop, lcdFlat, lcdPins, npnTop, res5, unoFlat } from './parts/boards.js';
import { FIT, bodyOf, drawnAs, flatWay, holeMm, inTo92, legsAt } from './fit.js';

const smooth = l => { // Each bend keeps to the length of its own piece, so a short piece at the end makes no hook
  const way = i => { const a = l[Math.max(0, i - 1)], c = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / d, (c[1] - a[1]) / d]; };
  return `M${n2(l[0][0])} ${n2(l[0][1])}` + l.slice(1).map((c, i) => { const b = l[i], k = Math.hypot(c[0] - b[0], c[1] - b[1]) / 3, u = way(i), v = way(i + 1); return `C${n2(b[0] + u[0] * k)} ${n2(b[1] + u[1] * k)} ${n2(c[0] - v[0] * k)} ${n2(c[1] - v[1] * k)} ${n2(c[0])} ${n2(c[1])}`; }).join('');
};
const LEDC2 = { r: '#ef3b2f', y: '#f0b400', g: '#2fae4e' }, ledTop2 = c => L(`M0 0V-4M${PITCH} 0V-4`, '#a9aeb3', .55) + `<g transform="translate(-1.73 -9)">${ledHead(LEDC2[c], '#0003')}</g>`;
const ldrTop = () => `<path d="M-2.55 0A2.55 2.55 0 0 1 -1.37 -2.15H1.37A2.55 2.55 0 0 1 1.37 2.15H-1.37A2.55 2.55 0 0 1 -2.55 0Z" fill="#d9b98a" class="ol"/>` + L('M-1.7 1.2V-1.2H-1V1.2H-.3V-1.2H.4V1.2H1.1V-1.2H1.7V1.2', '#7d2f22', .34);
ART.ldr = [6, 18, () => L('M1.73 3V17M4.27 3V17', '#a9aeb3', .5) + `<g transform="translate(3 3)">${ldrTop()}</g>`];
export const TOPS = {
  ec11: () => `<g transform="translate(0 ${EC.back})">${encTop()}</g>`, btn: () => `<g transform="translate(${PITCH} ${2.5 * PITCH}) rotate(90) translate(-7 -6)">${draw('btn')}</g>`, ledr: () => ledTop2('r'), ledy: () => ledTop2('y'), ledg: () => ledTop2('g'), buzz: () => `<g transform="translate(${1.5 * PITCH} 0)">${buzzTop()}</g>`, npn: npnTop,
  ldr: () => `<g transform="translate(${PITCH / 2} 0)">${ldrTop()}</g>`, res: (o, p) => L(`M0 0H${n2(p.span * PITCH)}`, '#a9aeb3', .55) + `<g transform="translate(${n2(p.span * PITCH / 2)} 0)">${res5(o.p.m3[1])}</g>`,
  to92: o => `<g transform="translate(${o.f.legs[1][1] * PITCH} ${o.f.legs[1][2] * PITCH}) rotate(${flatWay(o) < 0 ? 0 : 180})">${npnTop()}</g>`,
  any: (o, p) => legsAt(o.f, { ...p, x: 0, y: 0, turn: 0 }).map(([, x, y]) => C(x * PITCH, y * PITCH, .5, '#a9aeb3')).join('') + bodyOf(o.f, p.span).map(s => s.w ? R(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, '#3a3f44', .6, 'class="ol"') : L(`M${s.a}L${s.b}`, '#3a3f44', s.r * 2, 'stroke-linecap="round"')).join(''), // A part without a drawing: its true outline
};
const SLABS = { uno: () => unoFlat(), lcd: t => `<g transform="translate(80 0) scale(-1 1)">${lcdPins()}</g>${lcdFlat(t || 0)}` };
// One path for a wire. End pieces of jumper wires are black.
function wireF(w, pr, cl, sel) {
  const [x1, y1] = pr.point(w.a), [x2, y2] = pr.point(w.b), dx = x2 - x1, dy = y2 - y1, lk = w.k == 'link', k = Math.min(16, Math.hypot(dx, dy) * .16), l = pr.path(w);
  const d = lk ? `M${n2(x1)} ${n2(y1)}L${n2(x2)} ${n2(y2)}` : l ? smooth([[x1, y1], ...l]) : `M${n2(x1)} ${n2(y1)}C${n2(x1 + dx * .3)} ${n2(y1 + dy * .3 - k)} ${n2(x1 + dx * .7)} ${n2(y1 + dy * .7 - k)} ${n2(x2)} ${n2(y2)}`;
  const cap = (k, x, y) => l && k == w.a ? R(x - 6, y - 1.1, 12, 2.2, '#1d2022', .3) : lk ? C(x, y, .75, '#b7bcc1') : R(x - 1.15, y - 1.15, 2.3, 2.3, '#1d2022', .3) + C(x, y, .45, w.c == BLACK ? '#888' : w.c);
  return `<g class="wire ${cl(w.id)} ${sel == w.id ? 'sel' : ''}" data-w="${w.id}" aria-label="${esc(w.t)}">${L(d, w.c == BLACK ? '#000' : '#0006', 1.75)}${L(d, w.c, 1.35)}${cap(w.a, x1, y1)}${cap(w.b, x2, y2)}<path d="${d}" class="hit"/></g>`;
}
export function flatOf(pr, on, gone, sel, screen) {
  const lit = on?.length ? new Set(on) : null, cl = id => gone.includes(id) ? 'gone' : lit && !lit.has(id) ? 'dim' : '', put = (id, s, at = '') => `<g class="${cl(id)}" data-k="obj" data-i="${id}"${at ? ` transform="${at}"` : ''}>${s}</g>`, [ux, uy] = pr.moved({ f: FIT[pr.data.board] });
  const usb = `<g transform="translate(${n2(ux - UNO.at[0])} ${n2(uy - UNO.at[1])})">${L('M-118 40C-112 15.3 -106 15.3 -100 15.3', '#1b1d1f', 4.2)}${R(-106, 9.8, 16.5, 11, 'url(#blk)', 1.2, 'class="ol"')}</g>`;
  return put('usb', usb) + Object.values(pr.loose).map(id => { const o = pr.cast[id], part = o?.part || id, f = FIT[part]; return put(id, SLABS[part](screen), `translate(${pr.moved({ f }).map(n2)})`); }).join('') + put('bread', breadboard())
    + Object.values(pr.cast).filter(o => !o.f.mark).map(o => { const p = pr.plan.place[o.id], [x, y] = holeMm(p.x, p.y); return put(o.id, (TOPS[drawnAs(o)] || (inTo92(o) ? TOPS.to92 : o.p.m3?.[0] == 'res' ? TOPS.res : TOPS.any))(o, p), `translate(${n2(x)} ${n2(y)})${p.turn ? ` rotate(${p.turn * 90})` : ''}`); }).join('') + pr.wires().map(w => wireF(w, pr, cl, sel)).join('');
}
