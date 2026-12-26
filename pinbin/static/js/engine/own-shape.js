// The model that a part record brings itself: { size, thick, view, pins, items }. This file knows shapes, and it knows no part.
// Everything is in mm. x goes to the right, y toward the person, and z up. The corner at the back left is 0, 0, and the top of the board is z 0. A turn is in degrees to the right, seen from above.
// The flat drawing is here, and the 3D model is in models/own-shape.js. Both read the same places from laid(), so they cannot differ.
import { ART, C, R, SILK, marksF, n2, silk, typed } from './drawing.js';
import { PINS } from './core.js';
import { SHAPES } from './shapes.js';

export const MADE_OF = ['board', 'satin', 'gold', 'tin', 'steel', 'alu', 'metal', 'solder', 'black', 'chip', 'plastic', 'glossy', 'glass', 'matte'];
const FLAT = { board: '#1f5f3a', gold: '#d9ae4a', tin: '#c9cdd1', steel: 'url(#mt)', alu: 'url(#mt)', solder: '#c9cdd1', black: '#17191b', chip: 'url(#blk)', metal: '#c9cbcc', satin: '#101117', plastic: '#e9ebec', glossy: '#17191b', glass: '#e9ebe6' }, WHITE = '#eef1f2';
const no = v => Number.isFinite(+v) ? +v : 0, xyz = p => [no(p?.[0]), no(p?.[1]), no(p?.[2])], hex = (c, d) => /^#[0-9a-f]{6}$/i.test(c) ? c : d;
const words = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const colorOf3 = i => hex(i.color, undefined);
export const spots = i => i.every || [i.at || [0, 0, 0]], isUp = i => !i.to || i.to == 'up';

// Each thing once for each place: { i: the thing, at: [{ x, y, z, a }], back }. A group puts its own things around its place
export function laid(d) {
  const out = [], put = (i, base, back) => {
    const at = base.flatMap(b => spots(i).map(p => { const [x, y, z] = xyz(p), t = b.a * Math.PI / 180; return { x: b.x + x * Math.cos(t) - y * Math.sin(t), y: b.y + x * Math.sin(t) + y * Math.cos(t), z: b.z + z, a: b.a + no(i.turn) }; }));
    if (i.is == 'group') for (const x of i.items || []) put(x, at, back); else out.push({ i, at, back });
  };
  for (const i of d.items || []) put(i, [{ x: 0, y: 0, z: 0, a: 0 }], i.side == 'back');
  return out;
}

// The room that a thing takes around its own place: [x1, y1, z1, x2, y2, z2]
const span = l => [Math.min(...l), Math.max(...l)];
export function bounds(i) {
  const [w, h, t] = xyz(i.size), of = (l, k) => span(l.map(p => no(p[k])));
  if (i.is == 'plate') { const [a, b] = i.line ? of(i.line, 0) : [0, w], [c, e] = i.line ? of(i.line, 1) : [0, h]; return [a, c, 0, b, e, no(i.high)]; }
  if (i.is == 'round') { const r = of(i.line, 0)[1], [a, b] = of(i.line, 1); return { back: [-r, -b, -r, r, -a, r], front: [-r, a, -r, r, b, r], left: [-b, -r, -r, -a, r, r], right: [a, -r, -r, b, r, r] }[i.to] || [-r, -r, a, r, r, b]; }
  if (i.is == 'rail') { const [a, b] = of(i.line, 0), [c, e] = of(i.line, 1); return i.along == 'x' ? [0, a, c, no(i.long), b, e] : [a, 0, c, b, no(i.long), e]; }
  if (i.is == 'pad' || i.is == 'joint') { const r = no(i.r); return [-r, -r, 0, r, r, i.is == 'pad' ? .04 : 1.1]; }
  if (i.is == 'pin') { const r = i.base ? 1.25 : .32, l = no(i.long); return i.to == 'down' ? [-r, -r, -l, r, r, i.base ? 2.5 : 0] : [-r, -r, 0, r, r, Math.max(l, i.base ? 2.5 : 0)]; }
  if (i.is == 'socket') return [-1.27, -1.27, 0, (no(i.n) - 1) * 2.54 + 1.27, 1.27, no(i.high)];
  if (i.is == 'chip') return [-.85, 0, 0, w + .85, h, t + .12];
  return [0, 0, 0, w, h, i.is == 'print' ? .02 : t];
}
// All of that on the part itself, seen from the front, also for a thing on the back
export function outer(d) {
  const W = no(d.size[0]), under = no(d.thick), all = [1 / 0, 1 / 0, 1 / 0, -1 / 0, -1 / 0, -1 / 0];
  for (const { i, at, back } of laid(d)) { const [x1, y1, z1, x2, y2, z2] = bounds(i); for (const o of at) { const t = o.a * Math.PI / 180; for (const u of [x1, x2]) for (const v of [y1, y2]) for (const q of [z1, z2]) { const x = o.x + u * Math.cos(t) - v * Math.sin(t), p = [back ? W - x : x, o.y + u * Math.sin(t) + v * Math.cos(t), back ? -under - o.z - q : o.z + q]; p.forEach((n, k) => { all[k] = Math.min(all[k], n); all[k + 3] = Math.max(all[k + 3], n); }); } } }
  return all;
}

// ---- What is printed on it
export const canPrint = t => [...t].every(c => c == ' ' || SILK[c] || SILK[c.toUpperCase()]);
const trail = (l, end = '') => 'M' + l.map(p => `${n2(no(p[0]))} ${n2(no(p[1]))}`).join('L') + end, one = (d, c, w) => [{ d, x: 0, y: 0, s: 1, c, w }];
export const marksOf = (l, safe = words) => (l || []).flatMap(([k, ...a]) => k == 'text' ? silk(String(a[0]), no(a[1]), no(a[2]), no(a[3]), no(a[4]), { c: hex(a[5], WHITE), ...a[6] ? { w: no(a[6]) } : {} }) : k == 'words' ? [typed(safe(a[0]), no(a[1]), no(a[2]), no(a[3]), no(a[4]), { c: hex(a[5], WHITE) })]
  : k == 'line' ? one(trail(a[0]), hex(a[2], WHITE), no(a[1])) : k == 'area' ? one(trail(a[0], 'Z'), hex(a[1], WHITE), 0) : k == 'frame' ? one(`M${no(a[0])} ${no(a[1])}h${no(a[2])}v${no(a[3])}h${-no(a[2])}Z`, hex(a[5], WHITE), no(a[4]))
  : k == 'dot' ? one(`M${no(a[0]) - no(a[2])} ${no(a[1])}a${no(a[2])} ${no(a[2])} 0 1 0 ${2 * no(a[2])} 0a${no(a[2])} ${no(a[2])} 0 1 0 ${-2 * no(a[2])} 0Z`, hex(a[3], WHITE), 0) : []);

// ---- Flat, from above. What is higher covers what is lower
const OL = 'class="ol"', hole = q => q.length == 3 ? `M${no(q[0]) - no(q[2])} ${no(q[1])}a${no(q[2])} ${no(q[2])} 0 1 0 ${2 * no(q[2])} 0a${no(q[2])} ${no(q[2])} 0 1 0 ${-2 * no(q[2])} 0Z` : `M${no(q[0])} ${no(q[1])}h${no(q[2])}v${no(q[3])}h${-no(q[2])}Z`;
const rounded = (w, h, r) => { const a = `a${r} ${r} 0 0 1 `; return `M${r} 0H${n2(w - r)}${a}${r} ${r}V${n2(h - r)}${a}${-r} ${r}H${r}${a}${-r} ${-r}V${r}${a}${r} ${-r}Z`; };
const DRAW = {
  plate: (i, c, [, , , w, h]) => `<path fill-rule="evenodd" d="${i.line ? trail(i.line, 'Z') : rounded(w, h, no(i.r))}${(i.holes || []).map(hole).join('')}" fill="${c}" ${OL}/>`,
  box: (i, c, [, , , w, h]) => R(0, 0, w, h, c, no(i.r ?? .1), OL),
  round: (i, c, [x1, y1, , x2, y2]) => isUp(i) ? C(0, 0, x2, c, OL) : R(x1, y1, x2 - x1, y2 - y1, c, .2, OL),
  rail: (i, c, [x1, y1, , x2, y2]) => R(x1, y1, x2 - x1, y2 - y1, c, .3, OL),
  pad: i => C(0, 0, no(i.r), '#d9ae4a') + (i.hole ? C(0, 0, no(i.hole), '#22282a') : ''),
  joint: i => C(0, 0, no(i.r) * .92, '#b9bdc1') + C(-.12, -.12, no(i.r) * .55, '#dfe2e4'),
  pin: (i, c) => (i.base ? R(-1.25, -1.25, 2.5, 2.5, '#17191b', .3) : '') + (isUp(i) || !i.base ? C(0, 0, .4, c) : ''),
  socket: (i, c, [x1, y1, , x2, y2]) => R(x1, y1, x2 - x1, y2 - y1, '#17191b', .2, OL) + Array.from({ length: no(i.n) }, (_, n) => R(n * 2.54 - .45, -.45, .9, .9, '#5b6064')).join(''),
  chip: (i, c, [, , , , h]) => { const w = no(i.size[0]), n = no(i.legs); return Array.from({ length: n }, (_, k) => R(-.7, (k + .5) * h / n - .2, w + 1.4, .4, '#c9cdd1')).join('') + R(0, 0, w, h, 'url(#blk)', .2); },
  small: (i, c, [, , , w, h]) => R(0, 0, w, h, '#c9cdd1', .12) + (w > h ? R(w * .29, .03, w * .42, h - .06, c, .04) : R(.03, h * .29, w - .06, h * .42, c, .04)),
  print: i => marksF(marksOf(i.marks)),
};
export function flatShape(d) {
  const l = laid(d).filter(o => !o.back && DRAW[o.i.is]).flatMap(({ i, at }) => { const r = bounds(i); return at.map(o => ({ i, o, r, top: o.z + r[5] })); });
  return l.map((x, n) => [x, n]).sort((a, b) => a[0].top - b[0].top || a[1] - b[1]).map(([{ i, o, r }]) => `<g transform="translate(${n2(o.x)} ${n2(o.y)})${o.a ? ` rotate(${n2(o.a)})` : ''}">${DRAW[i.is](i, colorOf3(i) || FLAT[i.as] || '#8a8d90', r)}</g>`).join('');
}

// ---- A record brings its model, and the drawing gets a name for exactly these numbers. So a new model is never mixed up with the one before
const named = (id, text) => { let a = 5381, b = 52711; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) ^ c; } return `own-${id}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`; };
export const samePins = (d, pins = []) => (d.pins || []).length == pins.length && pins.every((p, i) => d.pins[i].name == p.name); // Only then does each name stand at its own pin
export function learn(id, d, pins) { // The name of the drawing, or '' if these numbers give none
  try {
    const k = named(id, JSON.stringify(d)), [w, h] = d.size;
    if (!SHAPES[k]) { const s = flatShape(d); ART[k] = [no(w), no(h), () => s]; SHAPES[k] = { m3: ['data', d], m3d: [String(d.from?.title || 'From your agent'), String(d.from?.text || 'Your agent made this model.')], undrawn: d.unseen || [], ...laid(d).some(o => o.back) && !d.unseen?.includes('bottom') ? { two: 1 } : {} }; }
    if (samePins(d, pins)) {
      const l = d.pins.map((q, i) => { const [x, y, z] = xyz(q.at), p = pins[i]; return { n: i + 1, name: p.name, role: p.role || '', say: p.say || '', g: q.kind, side: q.side, x, y, z, ...z <= -no(d.thick) ? { under: 1 } : {} }; }); // A pin at the height of the back is under the board
      const edge = q => q.side == 'l' ? q.x : no(d.size[0]) - q.x, close = (q, o) => !o.under && o.side == q.side && 'lr'.includes(q.side) && Math.abs(o.y - q.y) < 1.25 && edge(o) + .5 < edge(q);
      PINS[k] = l.map(q => !q.under && l.some(o => close(q, o)) ? { ...q, inner: 1 } : q); // Its name would cover the name of a pin that is nearer to the edge
    } else delete PINS[k];
    return k;
  } catch { return ''; }
}
