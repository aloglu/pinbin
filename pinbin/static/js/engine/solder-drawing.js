// Flat drawings of a board that you solder, from the plan of a project. Each part is drawn around its first leg, seen from above, and then turned to its place.
import { ART, C, L, PITCH, R, T, marksF, mount, n2, seq, silk } from './drawing.js';
import { BLACK } from './core.js';
import { EC, encTop, res5 } from './parts/boards.js';
import { knobTop } from './parts/modules.js';
import { cellTop, xiaoTop } from './parts/xiao-and-power.js';
import { PADS, padsOf } from './solder-fit.js';

const LEGS = '#a9aeb3', WHITE_BOX = '#f2f1ec', centre = o => (o.span || 0) * PITCH / 2;
export const SCREEN = { x: 3 * PITCH, y: 1.45 - 26 }; // The middle of the round screen, from its first pin
const grid = (b, r) => `<path d="${seq(b.cols, c => seq(b.rows, i => `M${n2((c + 1 - (b.cols + 1) / 2) * PITCH - r)} ${n2((i + 1 - (b.rows + 1) / 2) * PITCH)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0`))}"`;
export const boardTop = b => R(-b.size[0] / 2, -b.size[1] / 2, ...b.size, '#116247', .5, 'class="ol"') + b.posts.map(p => C(p[0], p[1], .95, 'var(--floor,#ccc)')).join('') + `${grid(b, .85)} fill="#c9cbcc"/>${grid(b, .4)} fill="#1c2b26"/>`;
const resistorTop = (bands, l) => L(`M0 0H${n2(l)}`, LEGS, .55) + `<g transform="translate(${n2(l / 2)} 0)">${res5(bands)}</g>`;
const roundTop = () => `<path d="M-11.5 15.12V26H11.5V15.12A19 19 0 1 0 -11.5 15.12Z" fill="#0f4a86" class="ol"/>` + C(0, 0, 17.9, '#0a0b0d', 'class="ol"') + C(0, 0, 16.2, '#101725') + T(0, 2.6, 8, '10:09', '#f4f4f0', 'font-weight="600"') + [-10.1, 10.1].map(x => mount(x, 20.6, 1.1)).join('') + `<path d="M-8.5 17.2H8.5L7.4 20.6H-7.4Z" fill="#15110e" class="ol"/>`
  + marksF(PADS.round.legs.flatMap(([p], i) => silk(p, (i - 3) * PITCH + .45, 22.1, .9, -90))) + PADS.round.legs.map((p, i) => C((i - 3) * PITCH, 24.55, .8, '#d7dadd')).join('');

export const SOLDER_TOPS = {
  res: (o, at) => resistorTop(o.p.m3[1], at.span * PITCH),
  c104: (o, at) => R(centre(at) - 1.7, -.9, 3.4, 1.8, '#eab628', .7, 'class="ol"'),
  c47: () => `<g transform="translate(${PITCH / 2} 0)">${C(0, 0, 2.5, '#232836', 'class="ol"')}${R(1.43, -1.4, .7, 2.8, '#d8dce2', .2)}</g>`,
  slide: () => R(-2.15, -1.8, 4.3, 8.6, 'url(#mt)', .3, 'class="ol"') + R(-5.6, PITCH, 3.6, 2.2, '#1c1e20', .2, 'class="ol"'),
  jst: () => R(-2.25, PITCH / 2 - 3.1, 4.5, 6.2, WHITE_BOX, .3, 'class="ol"') + [0, 1].map(i => C(0, i * PITCH, .4, '#8e949e')).join(''),
  sockets: o => R(-PITCH / 2, -PITCH / 2, o.n * PITCH, PITCH, '#17191b', .2, 'class="ol"') + seq(o.n, i => R(i * PITCH - .45, -.45, .9, .9, '#5b6064')),
  aht: () => R(-.8, -3.9, 1.6, 15.4, '#55277a', .2, 'class="ol"') + R(.8, -.8, .9, 3.2, '#f0efe9') + R(.8, 5.4, .9, 2.6, '#c3c7cb'),
  enc2: () => `<g transform="translate(0 ${EC.back})">${encTop()}</g>`, kcap: () => knobTop('screw', 1),
  xiao: () => `<g transform="translate(${n2(-3 * PITCH)} ${n2(3 * PITCH)}) rotate(90)">${xiaoTop()}</g>`,
  round: () => `<g transform="translate(${n2(SCREEN.x)} ${SCREEN.y})">${roundTop()}</g>`,
  tape: () => R(-19.5, -13.5, 39, 27, '#d98a1c', .2, 'opacity=".75" class="ol"'), lipo: () => `<g transform="translate(-18.5 -12.7)">${cellTop(0)}</g>`, spacer: () => R(-9, -1.9, 18, 3.8, '#e6e4dc', .4, 'class="ol"'),
};
export const drawingOf = (o, l) => l[o.part] || l[o.p.m3?.[0]]; // By the part, or by its family, such as every resistor
// Where a part stands: [x, y] in millimetres and its quarter turns. A part without legs has its place in millimetres, or it sits on another part.
export function standsAt(pr, o) {
  if (o.on) { const k = pr.cast[o.on], [x, y] = pr.mm([pr.plan.place[k.id].x, pr.plan.place[k.id].y]), t = pr.plan.place[k.id].turn || 0, [u, v] = [[0, 1], [-1, 0], [0, -1], [1, 0]][t]; return [x + u * EC.back, y + v * EC.back, 0]; } // The cap sits on the middle of its knob
  const at = pr.plan.place[o.id]; return at?.mm ? [...at.mm, 0] : at ? [...pr.mm([at.x, at.y]), at.turn || 0] : [0, 0, 0];
}

export function flatBoard(pr, on, gone) {
  const lit = on ? new Set(on) : null, cl = id => gone.includes(id) ? 'gone' : lit && !lit.has(id) ? 'dim' : '', put = (id, s) => `<g class="${cl(id)}" data-k="obj" data-i="${id}">${s}</g>`, half = lit ? 'half' : '', base = boardTop(pr.board), all = Object.values(pr.cast);
  if (!pr.seenFromBack()) return `<g class="${half}" data-k="obj" data-i="${pr.base[0]}">${base}</g>` + all.filter(o => drawingOf(o, SOLDER_TOPS)).sort((a, b) => (padsOf(a.part).z || 0) - (padsOf(b.part).z || 0)).map(o => { const [x, y, t] = standsAt(pr, o); return put(o.id, `<g transform="translate(${n2(x)} ${n2(y)})${t ? ` rotate(${t * 90})` : ''}">${drawingOf(o, SOLDER_TOPS)(o, pr.plan.place[o.id] || {})}</g>`); }).join('');
  const wires = pr.wires().map(w => { const d = 'M' + pr.path(w).map(p => p.map(n2).join(' ')).join('L'); return `<g class="wire ${cl(w.id)}" data-w="${w.id}">${w.bare ? '' : L(d, w.c == BLACK ? '#000' : '#0006', 1.4)}${L(d, w.c, w.bare ? .6 : 1.05)}${[w.a, w.b].map(k => C(...pr.mm(k), .95, '#d7dadd', 'class="ol"')).join('')}<path d="${d}" class="hit"/></g>`; }).join('');
  const posts = all.filter(o => o.part == 'post-8').map(o => put(o.id, pr.board.posts.map(p => C(p[0], p[1], 1.9, '#c8a248', 'class="ol"')).join(''))).join('');
  return `<g transform="translate(${n2(2 * pr.box[0] + pr.box[2])} 0) scale(-1 1)"><g class="${half}">${base}</g>${wires}${posts}</g>`;
}

Object.assign(ART, {
  round: [38, 45, () => `<g transform="translate(19 19)">${roundTop()}</g>`],
  aht: [15.4, 13, () => R(0, 0, 15.4, 11.6, '#55277a', .3, 'class="ol"') + R(2.6, 2.6, 3.2, 3.2, '#f0efe9', .2) + R(9.4, 2.8, 2.6, 2.2, '#c3c7cb', .2) + seq(4, i => C(3.9 + i * 2.54, 10, .8, '#d9ae4a')) + T(7.7, 8.2, 1.2, 'VIN GND SCL SDA')],
  r220000: [20, 2.8, () => L('M.4 1.4H19.6', LEGS, .55) + `<g transform="translate(10 1.4)">${res5([2, 2, 0, 3, 1])}</g>`],
  c104: [6, 10, () => L('M1.7 5V9.6M4.3 5V9.6', LEGS, .5) + R(.6, .4, 4.8, 5, '#eab628', 1.4, 'class="ol"') + T(3, 3.6, 1.9, '104', '#241c08')],
  pb: [50, 70, () => `<g transform="translate(25 35)">${boardTop(PADS.pb.board)}</g>`], spacer: [20, 5, () => R(.5, .5, 18, 3.8, '#e6e4dc', .4, 'class="ol"')],
});
