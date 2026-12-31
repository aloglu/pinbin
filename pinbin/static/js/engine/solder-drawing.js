// Flat drawings of a board that you solder, from the plan of a project. Each part is drawn around its first leg, seen from above, and then turned to its place.
import { C, L, PITCH, R, n2, seq } from './drawing.js';
import { BLACK } from './core.js';
import { QUARTER, flatWay, inLed, inTo92 } from './fit.js';
import { flatShape } from './own-shape.js';
import { LIGHTS, res5 } from './parts/families.js';
import { padsOf } from './solder-fit.js';

const LEGS = '#a9aeb3';
const grid = (b, r) => `<path d="${seq(b.cols, c => seq(b.rows, i => `M${n2((c + 1 - (b.cols + 1) / 2) * PITCH - r)} ${n2((i + 1 - (b.rows + 1) / 2) * PITCH)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0`))}"`;
const boardTop = b => R(-b.size[0] / 2, -b.size[1] / 2, ...b.size, '#116247', .5, 'class="ol"') + b.posts.map(p => C(p[0], p[1], .95, 'var(--floor,#ccc)')).join('') + `${grid(b, .85)} fill="#c9cbcc"/>${grid(b, .4)} fill="#1c2b26"/>`;
const resistorTop = (bands, l) => L(`M0 0H${n2(l)}`, LEGS, .55) + `<g transform="translate(${n2(l / 2)} 0)">${res5(bands)}</g>`;

// A ready-made model knows how it stands. Every other model says it, in its field stand.
function topOf(o, at) {
  const [is, d, w] = o.p.m3 || [], r = w / 2; if (o.f.corner || o.in) return ''; // A post shows only from the back, and an inner battery sits inside its host
  if (o.off) {
    if (o.f.row) {
      const [x0, y0] = o.f.pins?.['1'] || [3, 4];
      return R(x0 - PITCH / 2, y0 - PITCH / 2, o.n * PITCH, PITCH, '#17191b', .2, 'class="ol"') + seq(o.n, i => o.contact == 'pin' ? C(x0 + i * PITCH, y0, .42, '#d5a849') : R(x0 + i * PITCH - .45, y0 - .45, .9, .9, '#5b6064'));
    }
    const [bw, bh] = at.size || o.f.size || [20, 14];
    const body = is == 'data' ? flatShape(d, o.f.offBox ? (d.stand?.items || [{ is: 'self' }]) : [{ is: 'self' }]) : R(0, 0, bw, bh, '#3a3f44', .6, 'class="ol"');
    const pins = Object.values(o.f.pins || {}).map(([px, py]) => C(px, py, .55, '#d5a849')).join('');
    return body + pins;
  }
  if (o.f.row) return R(-PITCH / 2, -PITCH / 2, o.n * PITCH, PITCH, '#17191b', .2, 'class="ol"') + seq(o.n, i => o.contact == 'pin' ? C(i * PITCH, 0, .42, '#d5a849') : R(i * PITCH - .45, -.45, .9, .9, '#5b6064'));
  if (is == 'res') return resistorTop(d, at.span * PITCH);
  if (inLed(o)) return C(PITCH / 2, 0, 2.5, LIGHTS[d][1], 'class="ol"') + C(PITCH / 2 - .5, -.5, .7, '#fff6');
  if (inTo92(o)) return `<g transform="translate(${o.f.legs[1][1] * PITCH} ${o.f.legs[1][2] * PITCH}) rotate(${flatWay(o) < 0 ? 0 : 180})"><path d="M-2.2 -1.1H2.2A2.4 2.4 0 1 1 -2.2 -1.1Z" fill="#26292c" class="ol"/></g>`;
  if (is == 'ely' && o.f.legs?.length == 2) return `<g transform="translate(${n2(o.f.legs[1][1] * PITCH / 2)} 0)">${C(0, 0, r, '#232836', 'class="ol"')}${R(r - 1.07, -1.4, .7, 2.8, '#d8dce2', .2)}</g>`;
  if (is == 'data' && d.stand) return flatShape(d, d.stand.items);
  return (o.f.legs || []).map(([, x, y]) => C((x == 'n' ? at.span : x) * PITCH, y * PITCH, .5, LEGS)).join(''); // Without a model, only its legs show
}
// Where a part stands: [x, y] in millimeters, its quarter turns, and its height. A part without legs has its place in millimeters, or it sits on another part. top: where that one holds it
export function standsAt(pr, o) {
  if (o.in) return standsAt(pr, pr.cast[o.in]);
  if (o.on) { const k = pr.cast[o.on], at = pr.plan.place[k.id], [x, y] = pr.mm([at.x, at.y], k.boardId), [u, v, high] = k.f.top || [0, 0, 0], [a, b] = QUARTER([u, v], at.turn || 0); return [x + a, y + b, 0, high]; }
  const at = pr.plan.place[o.id];
  if (at?.off) return [...at.off, 0, o.f.row ? 0 : o.f.high?.[0] || 0];
  if (at?.mm) { const [dx, dy] = pr.shiftOf ? pr.shiftOf(o.boardId) : [0, 0]; return [at.mm[0] + dx, at.mm[1] + dy, 0]; }
  return at?.x !== undefined ? [...pr.mm([at.x, at.y], o.boardId), at.turn || 0] : [...(pr.shiftOf ? pr.shiftOf(o.boardId) : [0, 0]), 0];
}

export function flatBoard(pr, on, gone) {
  const lit = on ? new Set(on) : null, cl = id => gone.includes(id) ? 'gone' : lit && !lit.has(id) ? 'dim' : '', put = (id, s) => `<g class="${cl(id)}" data-k="obj" data-i="${id}">${s}</g>`, half = lit ? 'half' : '', all = Object.values(pr.cast);
  const scope = pr.scope ? pr.scope() : (pr.boards ? 'all' : pr.base[0]), multi = !!pr.boards;
  const boards = multi ? (scope == 'all' ? pr.boards : pr.boards.filter(b => b.id == scope)) : [{ id: pr.base[0], spec: pr.board, at: [0, 0] }];
  const shown = !multi || scope == 'all' ? all : all.filter(o => o.boardId == scope);
  if (!pr.seenFromBack()) {
    const bases = boards.map(b => {
      const [dx, dy] = multi && scope == 'all' ? b.at : [0, 0], tr = dx || dy ? ` transform="translate(${n2(dx)} ${n2(dy)})"` : '';
      const lab = multi && scope == 'all' ? `<text x="0" y="${n2(-b.spec.size[1] / 2 - 2.6)}" text-anchor="middle" font-size="3.4" font-weight="700" fill="currentColor" opacity=".78">${b.name.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>` : '';
      return `<g class="${cl(b.id) || half}" data-k="obj" data-i="${b.id}"${tr}>${boardTop(b.spec)}${lab}</g>`;
    }).join('');
    const ext = !multi || scope == 'all' ? pr.wires().filter(w => w.off).map(w => { const [a, b] = [pr.mm(w.a), pr.mm(w.b)], d = `M${n2(a[0])} ${n2(a[1])}L${n2(b[0])} ${n2(b[1])}`; return `<g class="wire ${cl(w.id)}" data-w="${w.id}">${L(d, w.c == BLACK ? '#000' : '#0006', 1.6)}${L(d, w.c, 1.15)}${C(a[0], a[1], .95, w.c, 'class="ol"')}${C(b[0], b[1], .95, w.c, 'class="ol"')}<path d="${d}" class="hit"/></g>`; }).join('') : '';
    return bases + [...shown].sort((a, b) => ((padsOf(a.part)?.z || 0) - (padsOf(b.part)?.z || 0))).map(o => { const [x, y, t] = standsAt(pr, o); return put(o.id, `<g transform="translate(${n2(x)} ${n2(y)})${t ? ` rotate(${t * 90})` : ''}">${topOf(o, pr.plan.place[o.id] || {})}</g>`); }).join('') + ext;
  }
  const active = boards[0], base = boardTop(active.spec);
  const wires = pr.wires().filter(w => !w.off && (!multi || w.board == scope)).map(w => { const d = 'M' + pr.path(w).map(p => p.map(n2).join(' ')).join('L'); return `<g class="wire ${cl(w.id)}" data-w="${w.id}">${w.bare ? '' : L(d, w.c == BLACK ? '#000' : '#0006', 1.4)}${L(d, w.c, w.bare ? .6 : 1.05)}${[w.a, w.b].map(k => C(...pr.mm(k), .95, '#d7dadd', 'class="ol"')).join('')}<path d="${d}" class="hit"/></g>`; }).join('');
  const posts = shown.filter(o => o.f.corner).map(o => put(o.id, active.spec.posts.map(p => C(p[0], p[1], 1.9, '#c8a248', 'class="ol"')).join(''))).join('');
  return `<g transform="translate(${n2(2 * pr.box[0] + pr.box[2])} 0) scale(-1 1)"><g class="${half}">${base}</g>${wires}${posts}</g>`;
}
