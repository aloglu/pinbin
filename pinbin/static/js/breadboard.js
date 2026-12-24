// The holes of a breadboard: which ones the metal inside joins. BREADS in engine/drawing.js has the size of each board. All numbers are in millimetres from the corner at the back on the left.
import { BREADS, PITCH, n2 } from './engine/drawing.js';
import { lab, txt } from './text.js';
import { row } from './rows.js';

export const boardOf = p => p && (p.look == 'bread' ? BREADS.half : p.look && p.m3?.[0] == 'bread' ? BREADS[p.m3[1]] : null);
const STRIPS = new Map();
export function stripsOf(b) { // The columns above the gap from left to right, those below it, the long lines, and the gap
  if (STRIPS.has(b)) return STRIPS.get(b);
  const X = c => b.x0 + c * PITCH, lines = b.rails.map(r => r[0]), rows = b.rows.filter(z => !lines.includes(z)), cols = Array.from({ length: b.n }, (_, i) => i + 1), h = PITCH / 2, l = [];
  [rows.slice(0, 5), rows.slice(5)].forEach((r, low) => cols.forEach(c => l.push({ k: 'five', c, low, at: r.map(z => [X(c), z]), hit: [X(c) - h, r[0] - h, X(c) + h, r[4] + h] })));
  for (const [z, , plus] of b.rails) { const at = cols.filter(b.has).map(c => [X(c), z]); l.push({ k: plus ? 'plus' : 'minus', at, front: z > b.D / 2, hit: [0, z - h, b.W, z + h] }); }
  l.push({ k: 'gap', at: [], hit: [0, rows[4] + h, b.W, rows[5] - h] });
  for (const s of l) { const p = s.at[0], q = s.at.at(-1), w = .95; s.box = p ? [p[0] - w, p[1] - w, q[0] + w, q[1] + w] : [2, rows[4] + 1.6, b.W - 2, rows[5] - 1.6]; }
  STRIPS.set(b, l);
  return l;
}
export const stripStart = b => b.n + Math.min(9, b.n >> 1); // Column 10 below the gap
export const stripNear = (b, x, y) => { const l = stripsOf(b), far = ([a, t, c, e]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(t - y, 0, y - e)), d = l.map(s => far(s.hit)), m = Math.min(...d); return m < 4 ? d.indexOf(m) : -1; };

const KINDS4 = [['five', 'Five holes', 'joined'], ['minus', 'Line with −', 'all joined'], ['plus', 'Line with +', 'all joined'], ['gap', 'Middle gap', 'not joined']];
const HOLE4 = l => l.map(([x, y]) => `<rect x="${x - 2}" y="${y - 2}" width="4" height="4" fill="#2a2a2a"/>`).join(''), LONG4 = `<rect x="1" y="11" width="42" height="10" rx="3" fill="#e0a52c"/>${HOLE4([5, 12, 19, 25, 32, 39].map(x => [x, 16]))}`;
const KPIC = {
  five: `<rect x="17" y="1" width="10" height="30" rx="3" fill="#e0a52c"/>${HOLE4([4, 10, 16, 22, 28].map(y => [22, y]))}`, minus: LONG4, plus: LONG4,
  gap: `<rect x="1" y="1" width="42" height="30" rx="2" fill="#efece2"/><rect x="1" y="12" width="42" height="8" fill="#cbc6b4"/>${HOLE4([8, 17, 27, 36].flatMap(x => [[x, 6], [x, 26]]))}`,
};
export function holesBody(p, i) { // The rows. An open row keeps the place that the person chose on the board
  const l = stripsOf(boardOf(p)), now = l[i]?.k;
  return KINDS4.filter(([k]) => l.some(s => s.k == k)).map(([k, n, v]) => row('strip', k == now ? i : k == 'five' ? stripStart(boardOf(p)) : l.findIndex(s => s.k == k), n, v, `<span class="l"><svg viewBox="0 0 44 32" aria-hidden="true">${KPIC[k]}</svg></span>`)).join('');
}

export function readStrip(p, i) {
  const b = boardOf(p), l = stripsOf(b), s = l[i], n = l.length, name = r => r + s.c;
  if (s.k == 'five') return { title: b.marks ? `Holes ${s.low ? `${name('a')} to ${name('e')}` : `${name('f')} to ${name('j')}`} are joined` : 'These five holes are joined', text: '<p>A strip of metal inside the board connects these five holes. To connect two parts, put one leg of each into the same five. Never put both legs of one part there.</p>', n, i };
  if (s.k == 'gap') return { title: 'Nothing is joined across the gap', text: '<p>The holes on one side of the gap have no connection to the other side. A chip stands across the gap, so its two rows of legs stay apart.</p>', n, i };
  const use = s.k == 'plus' ? 'Use it to bring power to many parts. It has no power of its own, so a wire must bring it.' : 'Use it for [[ground]], so that many parts can share it.';
  return { title: `The ${s.k == 'plus' ? '+' : '−'} line at the ${s.front ? 'front' : 'back'} is joined`, text: `<p>${txt(`Metal connects all ${s.at.length} holes. ${use}`)}</p><p>${lab('check')}Some boards cut the line in the middle. Put a wire in each end and test with your meter. A beep: one line. Silence: two lines. The ${s.front ? 'back' : 'front'} line is separate.</p>`, n, i };
}

// ---- The metal in the picture. The holes stay visible on it.
export const stripsFlat = (b, i) => {
  const l = stripsOf(b), one = (s, on) => { const [x, y, c, e] = s.box; return `<rect class="${on ? 'mt1' : 'mt0'}${s.k == 'gap' ? ' no' : ''}" x="${n2(x)}" y="${n2(y)}" width="${n2(c - x)}" height="${n2(e - y)}" rx=".5"/>`; };
  const h = l.flatMap(s => s.at).map(([x, y]) => `M${n2(x - .5)} ${n2(y - .5)}h1v1h-1z`).join('');
  return l.map((s, j) => j == i || s.k == 'gap' ? '' : one(s)).join('') + (l[i] ? one(l[i], true) : '') + `<path d="${h}" fill="#2a2a2a"/>` + l.map((s, j) => `<rect class="hz" data-k="strip" data-i="${j}" x="${n2(s.hit[0])}" y="${n2(s.hit[1])}" width="${n2(s.hit[2] - s.hit[0])}" height="${n2(s.hit[3] - s.hit[1])}"/>`).join('');
};
export const stripsOver = (b, i, at) => { // The same on the 3D model. at turns a place on the board into pixels.
  const l = stripsOf(b), area1 = ([x, y, c, e]) => 'M' + [[x, y], [c, y], [c, e], [x, e]].map(p => at(...p).slice(0, 2).map(n2).join(' ')).join('L') + 'Z';
  return `<path class="mt0" d="${l.filter((s, j) => j != i && s.k != 'gap').map(s => area1(s.box)).join('')}"/>` + (l[i] ? `<path class="mt1${l[i].k == 'gap' ? ' no' : ''}" d="${area1(l[i].box)}"/><path d="${l[i].at.map(([x, y]) => area1([x - .5, y - .5, x + .5, y + .5])).join('')}" fill="#2a2a2a"/>` : '');
};
