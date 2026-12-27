// Flat drawings of a whole project, from its plan. Each part is drawn around its first leg, seen from above, and then turned to its place.
import { BREADS, C, L, PITCH, R, breadboard, ledHead, n2 } from './drawing.js';
import { BLACK, P } from './core.js';
import { esc } from '../text.js';
import { DOTS } from './dots.js';
import { PLUGS, bodyOf, flatWay, holeMm, inLed, inTo92, legsAt, seatOf, sideDir, socketOf } from './fit.js';
import { flatShape } from './own-shape.js';
import { LIGHTS, breadTop, res5 } from './parts/families.js';

const smooth = l => { // Each bend keeps to the length of its own piece, so a short piece at the end makes no hook
  const way = i => { const a = l[Math.max(0, i - 1)], c = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / d, (c[1] - a[1]) / d]; };
  return `M${n2(l[0][0])} ${n2(l[0][1])}` + l.slice(1).map((c, i) => { const b = l[i], k = Math.hypot(c[0] - b[0], c[1] - b[1]) / 3, u = way(i), v = way(i + 1); return `C${n2(b[0] + u[0] * k)} ${n2(b[1] + u[1] * k)} ${n2(c[0] - v[0] * k)} ${n2(c[1] - v[1] * k)} ${n2(c[0])} ${n2(c[1])}`; }).join('');
};
const LEAD = '#a9aeb3';
// A part as it stands in the breadboard. A ready-made model knows how it stands. Every other model says it, in its field stand.
function topOf(o, p) {
  const [is, d] = o.p.m3 || [], seat = is == 'data' && o.f.mark && seatOf(d, o.f); if (seat) return flatShape(d, seat); if (is == 'data' && d.stand) return flatShape(d, d.stand.items);
  if (is == 'res' && o.f.body == 'rod') return L(`M0 0H${n2(p.span * PITCH)}`, LEAD, .55) + `<g transform="translate(${n2(p.span * PITCH / 2)} 0)">${res5(d)}</g>`;
  if (inLed(o)) return L(`M0 0V-4M${PITCH} 0V-4`, LEAD, .55) + `<g transform="translate(-1.73 -9)">${ledHead(LIGHTS[d][1], '#0003')}</g>`;
  if (inTo92(o)) return `<g transform="translate(${o.f.legs[1][1] * PITCH} ${o.f.legs[1][2] * PITCH}) rotate(${flatWay(o) < 0 ? 0 : 180})"><path d="M-2.2 -1.1H2.2A2.4 2.4 0 1 1 -2.2 -1.1Z" fill="#26292c" class="ol"/></g>`;
  return legsAt(o.f, { ...p, x: 0, y: 0, turn: 0 }).map(([, x, y]) => C(x * PITCH, y * PITCH, .5, LEAD)).join('') + bodyOf(o.f, p.span).map(s => s.w ? R(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, '#3a3f44', .6, 'class="ol"') : L(`M${s.a}L${s.b}`, '#3a3f44', s.r * 2, 'stroke-linecap="round"')).join(''); // Pinbin does not know how it stands: its true outline
}
// The letters on a screen of 5 by 8 dots for each place. s: how the record describes the screen. l: the text of each line
function letters(s, l) {
  let d = ''; const [x0, y0] = s.at; for (let r = 0; r < s.rows; r++) for (let i = 0; i < s.cols; i++) (DOTS[l[r]?.[i]] || DOTS[' ']).forEach((c, a) => { for (let b = 0; b < 8; b++) if (c >> b & 1) d += `M${n2(x0 + s.first[0] + i * s.step[0] + a * .6)} ${n2(y0 + s.first[1] + r * s.step[1] + b * .7)}h.55v.65h-.55z`; });
  return R(x0, y0, ...s.size, s.glow[1] || s.glow[0], .4) + `<path d="${d}" fill="#f4f8ff"/>`;
}
const slab = (part, f, text) => { const d = P[part].m3?.[1]; return (d?.items ? flatShape(d, d.stand?.items || [{ is: 'self' }]) : R(0, 0, ...f.size, '#3a3f44', .6, 'class="ol"')) + (f.shows && text ? letters(f.shows, text) : ''); }; // A loose board
// One path for a wire. End pieces of jumper wires are black.
function wireF(w, pr, cl, sel) {
  const [x1, y1] = pr.point(w.a), [x2, y2] = pr.point(w.b), lk = w.k == 'link', l = pr.path(w), dir = !l && w.a[1] == '.' ? sideDir((pr.cast[pr.loose[w.a[0]]] || pr.main)?.f, w.a.slice(2)) : null;
  const back = dir ? (w.k == 'mf' ? 8.5 : 13.8) : 0, sx = x1 + (dir ? dir[0] * back : 0), sy = y1 + (dir ? dir[1] * back : 0), dx = x2 - sx, dy = y2 - sy, k = Math.min(16, Math.hypot(dx, dy) * .16);
  const d = lk ? `M${n2(x1)} ${n2(y1)}L${n2(x2)} ${n2(y2)}` : l ? smooth([[x1, y1], ...l]) : dir ? `M${n2(sx)} ${n2(sy)}C${n2(sx + dir[0] * 10)} ${n2(sy + dir[1] * 10)} ${n2(sx + dx * .7)} ${n2(sy + dy * .7 - k)} ${n2(x2)} ${n2(y2)}` : `M${n2(x1)} ${n2(y1)}C${n2(x1 + dx * .3)} ${n2(y1 + dy * .3 - k)} ${n2(x1 + dx * .7)} ${n2(y1 + dy * .7 - k)} ${n2(x2)} ${n2(y2)}`;
  const flatCap = (x, y) => { const y0 = w.k == 'mf' ? -5.2 : .1; return dir[0] ? R(x + (dir[0] > 0 ? y0 : -y0 - 14), y - 1.1, 14, 2.2, '#1d2022', .3) : R(x - 1.1, y + (dir[1] > 0 ? y0 : -y0 - 14), 2.2, 14, '#1d2022', .3); };
  const cap = (k, x, y) => l && k == w.a ? R(x - 6, y - 1.1, 12, 2.2, '#1d2022', .3) : dir && k == w.a ? flatCap(x, y) : lk ? C(x, y, .75, '#b7bcc1') : R(x - 1.15, y - 1.15, 2.3, 2.3, '#1d2022', .3) + C(x, y, .45, w.c == BLACK ? '#888' : w.c);
  return `<g class="wire ${cl(w.id)} ${sel == w.id ? 'sel' : ''}" data-w="${w.id}" aria-label="${esc(w.t)}">${L(d, w.c == BLACK ? '#000' : '#0006', 1.75)}${L(d, w.c, 1.35)}${cap(w.a, x1, y1)}${cap(w.b, x2, y2)}<path d="${d}" class="hit"/></g>`;
}
export function flatOf(pr, on, gone, sel, screen) {
  const lit = on?.length ? new Set(on) : null, cl = id => gone.includes(id) ? 'gone' : lit && !lit.has(id) ? 'dim' : '', put = (id, s, at = '') => `<g class="${cl(id)}" data-k="obj" data-i="${id}"${at ? ` transform="${at}"` : ''}>${s}</g>`, [ux, uy] = pr.usb, M = pr.main;
  const kind = socketOf(M.f), { body: [wide, , long], front, wire, metal } = PLUGS[kind], usb = `<g transform="translate(${n2(ux)} ${n2(uy)})">` + (kind == 'B' ? L('M-34 24.7C-28 0 -22 0 -16 0', '#1b1d1f', 4.2) + R(-22, -5.5, 16.5, 11, 'url(#blk)', 1.2, 'class="ol"')
    : L(`M${n2(-front - long - 12)} 24.7C${n2(-front - long - 6)} 0 ${n2(-front - long)} 0 ${n2(-front - long + 6)} 0`, '#1b1d1f', wire * 2) + R(-front - .5, -metal[0] / 2, metal[2] + .5, metal[0], 'url(#mt)', .4, 'class="ol"') + R(-front - long, -wide / 2, long, wide, 'url(#blk)', 1.6, 'class="ol"')) + '</g>';
  const main = !M.f.seat ? '' : (([x, y], t) => put(M.id, topOf(M, { x: 0, y: 0, turn: t }), `translate(${n2(x)} ${n2(y)})${t ? ` rotate(${t * 90})` : ''}`))(holeMm(pr.plan.place[M.id].x, pr.plan.place[M.id].y), M.f.turns[0]);
  return put('usb', usb) + Object.values(pr.loose).map(id => { const o = pr.cast[id], part = o?.part || id, f = (o || M).f; return put(id, slab(part, f, screen), `translate(${pr.moved({ f }).map(n2)})`); }).join('') + put('bread', pr.grid.n == BREADS.half.n ? breadboard(pr.grid) : `<g transform="translate(${pr.grid.left} 0)">${breadTop(pr.grid)}</g>`) + (pr.grid.two ? put('bread2', breadboard(pr.grid), `translate(${BREADS.half.W} 0)`) : '') + main
    + Object.values(pr.cast).filter(o => !o.f.mark).map(o => { const p = pr.plan.place[o.id], [x, y] = holeMm(p.x, p.y); return put(o.id, topOf(o, p), `translate(${n2(x)} ${n2(y)})${p.turn ? ` rotate(${p.turn * 90})` : ''}`); }).join('') + pr.wires().map(w => wireF(w, pr, cl, sel)).join('');
}
