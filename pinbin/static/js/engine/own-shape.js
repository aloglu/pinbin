// The model that a part record brings itself: { size, thick, view, pins, items }. This file knows shapes, and it knows no part.
// Everything is in mm. x goes to the right, y toward the person, and z up. The corner at the back left is 0, 0, and the top of the board is z 0. A turn is in degrees to the right, seen from above.
// The flat drawing is here, and the 3D model is in models/own-shape.js. Both read the same places from laid(), so they cannot differ.
import { ART, C, R, marksF, n2, silk, typed } from './drawing.js';
import { PINS } from './core.js';
import { bodyRings, curved, endLine } from './curves.js';
import { FONTS, lineOf, wide } from './letters.js';
import { SHAPE3, SHAPES } from './shapes.js';
import { FAMILY, PLACES, READY } from './parts/families.js';

export const MADE_OF = ['board', 'satin', 'gold', 'tin', 'steel', 'alu', 'metal', 'solder', 'black', 'chip', 'plastic', 'glossy', 'glass', 'matte'];
const FLAT = { board: '#1f5f3a', gold: '#d9ae4a', tin: '#c9cdd1', steel: 'url(#mt)', alu: 'url(#mt)', solder: '#c9cdd1', black: '#17191b', chip: 'url(#blk)', metal: '#c9cbcc', satin: '#101117', plastic: '#e9ebec', glossy: '#17191b', glass: '#e9ebe6' }, WHITE = '#eef1f2';
// One rule for each material that a model brings itself, in its field stuff
export const STUFF = { color: 0, rough: [0, 1], metal: [0, 1], coat: [0, 1], gloss: [0, 1], shine: [0, 1], light: [0, 2], see: [.05, 1], both: 0 };
const no = v => Number.isFinite(+v) ? +v : 0, xyz = p => [no(p?.[0]), no(p?.[1]), no(p?.[2])], hex = (c, d) => /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(c) ? c : d; // The last two of eight digits: how much of what is below stays visible
const hash = text => { let a = 5381, b = 52711; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const words = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const colorOf3 = i => hex(i.color, undefined);
export const spots = i => i.every || (i.grid ? Array.from({ length: no(i.grid[0]) * no(i.grid[1]) }, (_, k) => { const [x, y, z] = xyz(i.at), [n, , dx, dy] = i.grid; return [x + k % n * no(dx), y + (k / n | 0) * no(dy), z]; }) : [i.at || [0, 0, 0]]), isUp = i => !i.to || i.to == 'up';

// How a thing is turned, as nine numbers. First roll (its top goes to the right), then tilt (its top goes toward the person), then turn (to the right, seen from above)
const RAD = Math.PI / 180, turned = (a, t, r) => { const [ca, sa, ct, st, cr, sr] = [a, t, r].flatMap(v => [Math.cos(v * RAD), Math.sin(v * RAD)]); return times([ca, -sa, 0, sa, ca, 0, 0, 0, 1], times([1, 0, 0, 0, ct, st, 0, -st, ct], [cr, 0, sr, 0, 1, 0, -sr, 0, cr])); };
const times = (a, b) => [0, 3, 6].flatMap(r => [0, 1, 2].map(c => a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]));
export const moved = (o, [x, y, z]) => { if (o.m) return [0, 3, 6].map((r, k) => [o.x, o.y, o.z][k] + o.m[r] * x + o.m[r + 1] * y + o.m[r + 2] * z); const c = Math.cos(o.a * RAD), s = Math.sin(o.a * RAD); return [o.x + x * c - y * s, o.y + x * s + y * c, o.z + z]; };

// Each thing once for each place: { i: the thing, at: [{ x, y, z, a }], back }. m: its nine numbers, only if it is not upright. A group puts its own things around its place
export function laid(d, items = d.items, m, both) { // items: other things that use the same materials, such as the part as it stands in a project. m: the whole part is turned. both: also the back of a part that stands in a project, which nobody sees from above
  const out = [], under = [], put = (i, base, back) => {
    const lean = i.tilt || i.roll, at = base.flatMap(b => spots(i).map(p => { const [x, y, z] = moved(b, xyz(p)), a = b.a + no(i.turn); return { x, y, z, a, ...b.m || lean ? { m: times(b.m || turned(b.a, 0, 0), turned(no(i.turn), no(i.tilt), no(i.roll))) } : {} }; }));
    if (i.is == 'group') for (const x of i.items || []) put(x, at, back); else if (i.is == 'self') { const W = no(d.size?.[0]), t = no(d.thick); for (const x of d.items) if (x.side != 'back') put(x, at, back); else if (both) for (const o of at) { const [p, q, r] = moved(o, [W, 0, -t]); under.push([x, { x: p, y: q, z: r, a: 0, m: times(o.m || turned(o.a, 0, 0), turned(0, 0, 180)) }]); } } else out.push({ i, at, back });
  };
  for (const i of items || []) put(i, [{ x: 0, y: 0, z: 0, a: 0, ...m ? { m } : {} }], i.side == 'back');
  for (const [i, o] of under) put(i, [o], false); return out;
}

// Where the corner of the part itself goes, if it stands as these items say. null: they do not show the part itself. A marker follows the same groups and turns as the body
export function cornerOf(d, items) { const marker = {}; return laid({ ...d, items: [marker] }, items).find(x => x.i === marker)?.at[0] || null; }

// The room that a thing takes around its own place: [x1, y1, z1, x2, y2, z2]
const span = l => [Math.min(...l), Math.max(...l)];
// Print around something round. The round thing goes along x, or along y. across: the side of the print that bends
const across = i => i.along == 'y' ? 0 : 1, around3 = i => { const r = no(i.bent), half = no(i.size[across(i)]) / 2, a = Math.min(half / r, Math.PI), seen = Math.min(a, Math.PI / 2); return [r * Math.sin(seen), r - r * Math.cos(a), Math.min(half, r * seen)]; }; // How far to each side, how far down, and how much of each half somebody sees from above
export function bentAt(i, x, y, lift = 0) { // Where a point of the print is, and where its surface looks. lift: a little above the round thing
  const r = no(i.bent), n = across(i), half = no(i.size[n]) / 2, a = ([x, y][n] - half) / r, u = half + (r + lift) * Math.sin(a), z = (r + lift) * Math.cos(a) - r; return n ? [[x, u, z], [0, Math.sin(a), Math.cos(a)]] : [[u, y, z], [Math.sin(a), 0, Math.cos(a)]];
}
export function bounds(i) {
  const [w, h, t] = xyz(i.size), of = (l, k) => span(l.map(p => no(p[k])));
  if (i.is == 'plate') { const [a, b] = i.line ? of(i.line, 0) : [0, w], [c, e] = i.line ? of(i.line, 1) : [0, h]; return [a, c, 0, b, e, no(i.high)]; }
  if (i.is == 'round') { const r = of(i.line, 0)[1], [a, b] = of(i.line, 1); return { back: [-r, -b, -r, r, -a, r], front: [-r, a, -r, r, b, r], left: [-b, -r, -r, -a, r, r], right: [a, -r, -r, b, r, r] }[i.to] || [-r, -r, a, r, r, b]; }
  if (i.is == 'rail') { const [a, b] = of(i.line, 0), [c, e] = of(i.line, 1); return i.along == 'x' ? [0, a, c, no(i.long), b, e] : [a, 0, c, b, no(i.long), e]; }
  if (i.is == 'pad' || i.is == 'joint') { const r = no(i.r); return [-r, -r, 0, r, r, i.is == 'pad' ? .04 : 1.1]; }
  if (i.is == 'pin') { const r = i.base ? 1.25 : .32, l = no(i.long); return i.to == 'down' ? [-r, -r, -l, r, r, i.base ? 2.5 : 0] : [-r, -r, 0, r, r, Math.max(l, i.base ? 2.5 : 0)]; }
  if (i.is == 'socket') return [-1.27, -1.27, 0, (no(i.n) - 1) * 2.54 + 1.27, 1.27, no(i.high)];
  if (i.is == 'rod') { const r = Math.max(no(i.r), no(i.r2)); return [-r, -r, 0, r, r, no(i.high)]; }
  if (i.is == 'sheet') { const r = no(i.r); return i.size ? [0, 0, 0, w, h, 0] : [-r, -r, 0, r, r, 0]; }
  if (i.is == 'ball') return [-w / 2, -h / 2, i.half ? 0 : -t / 2, w / 2, h / 2, t / 2];
  if (i.is == 'ring') { const e = no(i.thick) / 2, r = no(i.r) + e; return [-r, -r, -e, r, r, e]; }
  if (i.is == 'faces') { const l = [0, 1, 2].map(k => of(i.points, k)); return [...l.map(q => q[0]), ...l.map(q => q[1])]; }
  if (i.is == 'tube') { const r = no(i.r), l = [0, 1, 2].map(k => of(i.line, k)); return [...l.map(q => q[0] - r), ...l.map(q => q[1] + r)]; }
  if (i.is == 'body') { const l = bodyRings(i).flat(), s = [0, 1, 2].map(k => span(l.map(p => p[k]))); return [...s.map(q => q[0]), ...s.map(q => q[1])]; }
  if (i.is == 'coil') { const r = no(i.r), e = (no(i.wide) || no(i.thick)) / 2, l = i.end ? endLine(i) : [], s = [0, 1, 2].map(k => span([...l.flatMap(p => [p[k] - e, p[k] + e]), ...k == 2 ? [0, no(i.high)] : [-r, r]])); return [...s.map(q => q[0]), ...s.map(q => q[1])]; }
  if (i.is == 'chip') return [-.85, 0, 0, w + .85, h, t + .12];
  if (i.bent) { const [u, v] = around3(i); return across(i) ? [0, h / 2 - u, -v, w, h / 2 + u, .02] : [w / 2 - u, 0, -v, w / 2 + u, h, .02]; }
  return [0, 0, 0, w, h, i.is == 'print' ? .02 : t];
}
export const heights = (d, items) => { const l = laid(d, items, undefined, 1).flatMap(({ i, at }) => { const r = bounds(i); return at.flatMap(o => corners(o, r).map(q => q[2])); }); return l.length ? span(l) : [0, 0]; }; // The lowest and the highest point of a part as it stands in a project. The holes are at 0
export const footprint = (d, items) => { const l = laid(d, items, undefined, 1).flatMap(({ i, at }) => { const r = bounds(i); return at.flatMap(o => corners(o, r)); }); return l.length ? [...span(l.map(q => q[0])), ...span(l.map(q => q[1]))] : null; }; // [x1, x2, y1, y2] in mm around the first leg
// All of that on the part itself, seen from the front, also for a thing on the back
export function outer(d) {
  const W = no(d.size[0]), under = no(d.thick), all = [1 / 0, 1 / 0, 1 / 0, -1 / 0, -1 / 0, -1 / 0];
  for (const { i, at, back } of laid(d)) { const [x1, y1, z1, x2, y2, z2] = bounds(i); for (const o of at) { for (const u of [x1, x2]) for (const v of [y1, y2]) for (const q of [z1, z2]) { const [x, y, z] = moved(o, [u, v, q]), p = [back ? W - x : x, y, back ? -under - z : z]; p.forEach((n, k) => { all[k] = Math.min(all[k], n); all[k + 3] = Math.max(all[k + 3], n); }); } } }
  return all;
}

// ---- What is printed on it
export const canPrint = t => [...t].every(c => c == ' ' || lineOf(c));
export const inPath = t => /^[MLHVCSQTAZmlhvcsqtaz\d\s.,+-]+$/.test(t) ? t : 'M0 0'; // The letters of a line in SVG, and numbers. Nothing else can come into the page
const fontOf = f => FONTS.includes(f) ? f : 'sans', lettersOf = (t, f, wt, it) => [String(t), fontOf(f), no(wt) || 400, it ? 1 : 0];
function ringOf([t, x, y, r, h, mid, c, feet, f, wt, it, spread]) { // Words around a middle. Each letter stands alone. feet: they look in, as at the top of a coin, or out, as at its foot
  const out = feet == 'out', letters = [...String(t)], w = letters.map(q => no(h) * wide(...lettersOf(q, f, wt, it))), all = w.reduce((s, v) => s + v, 0), k = spread ? no(spread) * RAD * no(r) / all : 1; let at = -all * k / 2;
  return letters.flatMap((q, n) => { const a = no(mid) * RAD + (at + w[n] * k / 2) / no(r) * (out ? -1 : 1), e = a + (out ? Math.PI : 0); at += w[n] * k; return q == ' ' ? [] : [typed(q, no(x) + no(r) * Math.sin(a) - w[n] / 2 * Math.cos(e), no(y) - no(r) * Math.cos(a) - w[n] / 2 * Math.sin(e), no(h), w[n], { c: hex(c, WHITE), r: e / RAD, wt: no(wt) || 400, it: it ? 1 : 0, f: fontOf(f) })]; });
}
const trail = (l, end = '') => 'M' + l.map(p => `${n2(no(p[0]))} ${n2(no(p[1]))}`).join('L') + end, one = (d, c, w) => [{ d, x: 0, y: 0, s: 1, c, w }];
export const marksOf = (l, safe = words) => (l || []).flatMap(([k, ...a]) => k == 'text' ? silk(String(a[0]), no(a[1]), no(a[2]), no(a[3]), no(a[4]), { c: hex(a[5], WHITE), ...a[6] ? { w: no(a[6]) } : {}, l: no(a[7]) }) : k == 'words' ? [typed(safe(a[0]), no(a[1]), no(a[2]), no(a[3]), a[4] ? no(a[4]) : no(a[3]) * wide(...lettersOf(a[0], a[9], a[7], a[8])), { c: hex(a[5], WHITE), r: no(a[6]), wt: no(a[7]) || 400, it: a[8] ? 1 : 0, f: fontOf(a[9]) })]
  : k == 'around' ? ringOf(a).map(o => ({ ...o, t: safe(o.t) }))
  : k == 'path' ? [{ d: inPath(a[0]), c: hex(a[1], WHITE), w: no(a[2]), x: no(a[3]), y: no(a[4]), s: no(a[5]) || 1, r: no(a[6]) }]
  : k == 'line' ? one(trail(a[0]), hex(a[2], WHITE), no(a[1])) : k == 'area' ? one(trail(a[0], 'Z'), hex(a[1], WHITE), 0) : k == 'frame' ? one(`M${no(a[0])} ${no(a[1])}h${no(a[2])}v${no(a[3])}h${-no(a[2])}Z`, hex(a[5], WHITE), no(a[4]))
  : k == 'dot' ? one(`M${no(a[0]) - no(a[2])} ${no(a[1])}a${no(a[2])} ${no(a[2])} 0 1 0 ${2 * no(a[2])} 0a${no(a[2])} ${no(a[2])} 0 1 0 ${-2 * no(a[2])} 0Z`, hex(a[3], WHITE), 0) : []);

// ---- Flat, from above. What is higher covers what is lower
const OL = 'class="ol"', isLine = q => Array.isArray(q[0]), hole = q => isLine(q) ? trail(curved(q), 'Z') : q.length == 3 ? `M${no(q[0]) - no(q[2])} ${no(q[1])}a${no(q[2])} ${no(q[2])} 0 1 0 ${2 * no(q[2])} 0a${no(q[2])} ${no(q[2])} 0 1 0 ${-2 * no(q[2])} 0Z` : `M${no(q[0])} ${no(q[1])}h${no(q[2])}v${no(q[3])}h${-no(q[2])}Z`;
const rounded = (w, h, r) => { const a = `a${r} ${r} 0 0 1 `; return `M${r} 0H${n2(w - r)}${a}${r} ${r}V${n2(h - r)}${a}${-r} ${r}H${r}${a}${-r} ${-r}V${r}${a}${r} ${-r}Z`; };
const tubeTop = (r, i, c) => `<path fill-rule="evenodd" d="${hole([0, 0, r])}${hole([0, 0, i])}" fill="${c}" ${r > 1.2 ? OL : ''}/>`; // Something round that is open in the middle. An outline makes a small one too dark
const DRAW = {
  plate: (i, c, [, , , w, h]) => `<path fill-rule="evenodd" d="${i.line ? trail(curved(i.line), 'Z') : rounded(w, h, no(i.r))}${(i.holes || []).map(hole).join('')}" fill="${c}" ${OL}/>`,
  box: (i, c, [, , , w, h]) => R(0, 0, w, h, c, no(i.r ?? .1), OL),
  round: (i, c, [x1, y1, , x2, y2]) => isUp(i) ? (i.line[0][0] > 0 && i.line.at(-1)[0] > 0 ? tubeTop(x2, Math.min(...i.line.map(p => no(p[0]))), c) : C(0, 0, x2, c, OL)) : R(x1, y1, x2 - x1, y2 - y1, c, .2, OL),
  rail: (i, c, [x1, y1, , x2, y2]) => R(x1, y1, x2 - x1, y2 - y1, c, .3, OL),
  pad: i => C(0, 0, no(i.r), '#d9ae4a') + (i.hole ? C(0, 0, no(i.hole), '#22282a') : ''),
  joint: i => C(0, 0, no(i.r) * .92, '#b9bdc1') + C(-.12, -.12, no(i.r) * .55, '#dfe2e4'),
  pin: (i, c) => (i.base ? R(-1.25, -1.25, 2.5, 2.5, '#17191b', .3) : '') + (isUp(i) || !i.base ? C(0, 0, .4, c) : ''),
  socket: (i, c, [x1, y1, , x2, y2]) => R(x1, y1, x2 - x1, y2 - y1, '#17191b', .2, OL) + Array.from({ length: no(i.n) }, (_, n) => R(n * 2.54 - .45, -.45, .9, .9, '#5b6064')).join(''),
  chip: (i, c, [, , , , h]) => { const w = no(i.size[0]), n = no(i.legs); return Array.from({ length: n }, (_, k) => R(-.7, (k + .5) * h / n - .2, w + 1.4, .4, '#c9cdd1')).join('') + R(0, 0, w, h, 'url(#blk)', .2); },
  small: (i, c, [, , , w, h]) => R(0, 0, w, h, '#c9cdd1', .12) + (w > h ? R(w * .29, .03, w * .42, h - .06, c, .04) : R(.03, h * .29, w - .06, h * .42, c, .04)),
  rod: (i, c, [, , , r]) => i.hole ? tubeTop(r, no(i.hole), c) : i.open ? `<circle r="${n2(r)}" fill="none" stroke="${c}" stroke-width=".12"/>` : C(0, 0, r, c, OL),
  sheet: (i, c, [, , , w, h]) => i.size ? R(0, 0, w, h, c) : C(0, 0, w, c),
  ball: (i, c, [, , , w, h]) => `<ellipse rx="${n2(w)}" ry="${n2(h)}" fill="${c}" ${OL}/>`,
  ring: (i, c) => `<circle r="${n2(no(i.r))}" fill="none" stroke="${c}" stroke-width="${n2(no(i.thick))}"/>`,
  coil: (i, c) => {
    const e = i.end ? trail(endLine(i).slice(80).map(p => p.slice(0, 2))) : '', w = i.wide ? no(i.thick) : no(i.thick) * .92; return (e ? `<path d="${e}" fill="none" stroke="${c}" stroke-width="${n2(w)}" stroke-linejoin="round" stroke-linecap="${i.wide ? 'butt' : 'round'}"/>` : '') + (i.hole ? tubeTop(no(i.r), no(i.hole), c) : C(0, 0, no(i.r), c, OL));
  },
  print: i => {
    const [w, h] = xyz(i.size), [u, , seen] = i.bent ? around3(i) : [], k = i.bent ? u / seen : 1, cut = i.bent && seen < no(i.size[across(i)]) / 2 - .001, m = marksF(marksOf(i.marks)); // Around something round, the print looks narrower, and its far side is not there
    const room = !cut ? `M0 0H${w}V${h}H0Z` : across(i) ? `M0 ${n2(h / 2 - seen)}H${w}V${n2(h / 2 + seen)}H0Z` : `M${n2(w / 2 - seen)} 0H${n2(w / 2 + seen)}V${h}H${n2(w / 2 - seen)}Z`, d = room + (i.holes || []).map(hole).join(''), name = 'cut_' + hash(d), s = i.holes || cut ? `<clipPath id="${name}"><path clip-rule="evenodd" d="${d}"/></clipPath><g clip-path="url(#${name})">${m}</g>` : m; // The same name always stands for the same outline
    return k == 1 ? s : across(i) ? `<g transform="translate(0 ${n2(h / 2 * (1 - k))}) scale(1 ${n2(k)})">${s}</g>` : `<g transform="translate(${n2(w / 2 * (1 - k))} 0) scale(${n2(k)} 1)">${s}</g>`;
  },
};
// The outline of a thing that is not upright: points on it, seen from above, and the line around them
const round16 = (r, z) => Array.from({ length: 16 }, (_, k) => [r * Math.cos(k * Math.PI / 8), r * Math.sin(k * Math.PI / 8), z]), both = (l, a, b) => l.flatMap(([x, y]) => [[x, y, a], [x, y, b]]);
function pointsOf(i, [x1, y1, z1, x2, y2, z2]) {
  if (i.is == 'plate' && i.line) return both(i.line, z1, z2);
  if (i.is == 'rod') return [...round16(no(i.r), 0), ...round16(no(i.r2 ?? i.r), no(i.high))];
  if (i.is == 'sheet' && !i.size) return round16(no(i.r), 0);
  if (i.is == 'round' && isUp(i)) return i.line.flatMap(([r, z]) => round16(no(r), no(z)));
  if (i.is == 'ball') return [-60, -30, 0, 30, 60, 90].filter(v => !i.half || v >= 0).flatMap(v => round16(Math.cos(v * RAD), Math.sin(v * RAD) * z2).map(([x, y, z]) => [x * x2, y * y2, z]));
  if (i.is == 'ring') return round16(x2, 0);
  if (i.is == 'faces') return i.points.map(xyz); if (i.is == 'coil') return [...round16(no(i.r), 0), ...round16(no(i.r), no(i.high))];
  return both([[x1, y1], [x2, y1], [x2, y2], [x1, y2]], z1, z2);
}
export function around(l) { // The shortest line around points
  const p = [...l].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = l => l.reduce((o, q) => { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 1e-9) o.pop(); o.push(q); return o; }, []);
  return [...half(p).slice(0, -1), ...half(p.reverse()).slice(0, -1)];
}
const soft = p => `M${p[0].map(n2).join(' ')}` + (p.length < 3 ? `L${p.at(-1).map(n2).join(' ')}` : p.slice(1, -1).map((q, k) => `Q${q.map(n2).join(' ')} ${(k < p.length - 3 ? [(q[0] + p[k + 2][0]) / 2, (q[1] + p[k + 2][1]) / 2] : p.at(-1)).map(n2).join(' ')}`).join(''));
function flatOne(i, o, r, c) {
  if (i.is == 'tube') { const l = i.line.map(p => moved(o, xyz(p)).slice(0, 2)), d = i.soft ? soft(l) : trail(l), w = 2 * no(i.r); return `<path d="${d}" fill="none" stroke="#0005" stroke-width="${n2(w + .25)}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${n2(w)}" stroke-linejoin="round"/>`; }
  if (i.is == 'body') { const l = bodyRings(i).map(q => q.map(p => moved(o, p))), n = Math.ceil(l.length / 40); return `<path d="${l.filter((_, k) => k % n == 0 || k == l.length - 1).slice(1).map((q, k, all) => trail(around([...(k ? all[k - 1] : l[0]), ...q]), 'Z')).join('')}" fill="${c}"/>`; }
  if (i.is == 'faces') return i.faces.map(f => `<path d="${trail(f.map(k => moved(o, xyz(i.points[k]))), 'Z')}" fill="${c}"/>`).join('');
  if (!o.m) return `<g transform="translate(${n2(o.x)} ${n2(o.y)})${o.a ? ` rotate(${n2(o.a)})` : ''}">${DRAW[i.is](i, c, r)}</g>`;
  const [a, b, , d, e, , , , up] = o.m, thin = ['print', 'sheet', 'pad'].includes(i.is), upright = up > .999;
  if (thin && up < .05) return ''; // It looks to the side or down
  if (thin || upright) return `<g transform="matrix(${[a, d, b, e, o.x, o.y].map(v => +v.toFixed(4)).join(' ')})">${DRAW[i.is](i, c, r)}</g>`;
  if (i.is == 'plate' && up < -.999) return `<g transform="matrix(${[a, d, b, e, o.x, o.y].map(v => +v.toFixed(4)).join(' ')})">${DRAW.plate(i, c, r)}</g>`;
  if (i.is == 'ring' && !(Math.abs(up) > .7)) { const l = around(pointsOf(i, r).map(p => moved(o, p))); return `<path d="${trail(l, 'Z')}" fill="${c}" ${OL}/>`; }
  return `<path d="${trail(around(pointsOf(i, r).map(p => moved(o, p))), 'Z')}" fill="${c}" ${OL}/>`;
}
const topOf = (o, r) => o.m ? Math.max(...corners(o, r).map(q => q[2])) : o.z + r[5];
// Seen from a side: that side looks up, and the top of the part is at the back
const FROM = { front: [1, 0, 0, 0, 0, -1, 0, 1, 0], back: [-1, 0, 0, 0, 0, -1, 0, -1, 0], right: [0, -1, 0, 0, 0, -1, 1, 0, 0], left: [0, 1, 0, 0, 0, -1, -1, 0, 0] };
const corners = (o, r) => [r[0], r[3]].flatMap(x => [r[1], r[4]].flatMap(y => [r[2], r[5]].map(z => moved(o, [x, y, z]))));
let clipSeq = 0;
const ownClips = s => s.includes('cut_') ? s.replaceAll('cut_', `cut${++clipSeq}_`) : s; // Each copy in the page gets its own clipPath id so a hidden thumbnail never breaks the big drawing
function sideShape(d) { // The small picture in a list, from the side that shows the most: [its box, its drawing]
  const p = laid(d, d.items, FROM[d.face]).filter(o => !o.back).flatMap(({ i, at }) => { const r = bounds(i); return at.flatMap(o => corners(o, r)); }), [[a, c], [b, e]] = [0, 1].map(k => span(p.map(q => q[k])));
  return [[a - .6, b - .6, c - a + 1.2, e - b + 1.2], ownClips(flatShape(d, d.items, FROM[d.face]))];
}
// Something round with a rim: a label can lie deeper than the rim. So the wide surface and what stands above it are two pieces: [height, inner radius, outer radius]. null: it has no such place
function rimOf(i) {
  if (i.is != 'round' || !isUp(i) || i.sweep) return null; const l = i.line.map(p => p.map(no)), radii = [...new Set(l.map(p => p[0]))].sort((a, b) => a - b);
  const bands = radii.slice(1).map((b, k) => { const a = radii[k], r = (a + b) / 2, z = l.flatMap(([u, p], n) => { const [v, q] = l[n + 1] || [u, p]; return u != v && (u - r) * (v - r) <= 0 ? [Math.max(p, q)] : []; }); return z.length ? [Math.max(...z), a, b] : null; }).filter(Boolean);
  const wide = bands.reduce((a, b) => !a || b[2] ** 2 - b[1] ** 2 > a[2] ** 2 - a[1] ** 2 ? b : a, null); if (!wide || !bands.some(b => b[1] >= wide[2] && b[0] > wide[0] + .05)) return null;
  return [wide[0], bands.filter(b => b[0] > wide[0] + .05).reduce((o, b) => { const a = o.at(-1); if (a && a[2] == b[1]) { a[0] = Math.max(a[0], b[0]); a[2] = b[2]; } else o.push([...b]); return o; }, [])];
}
export function flatShape(d, items = d.items, m) {
  const color = i => { const s = d.stuff?.[i.as]; return colorOf3(i) || hex(s?.color) || FLAT[i.as] || '#8a8d90'; };
  const l = laid(d, items, m).filter(o => !o.back && (DRAW[o.i.is] || ['tube', 'faces', 'body'].includes(o.i.is))).flatMap(({ i, at }) => { const r = bounds(i); return at.flatMap(o => { const rim = o.m && o.m[8] < .999 ? null : rimOf(i); return rim ? [{ i, o, r, top: o.z + rim[0] }, ...rim[1].map(([z, a, b]) => ({ i: { is: 'rod', r: b, hole: a, high: z, as: i.as, color: i.color }, o, r: [-b, -b, 0, b, b, z], top: o.z + z }))] : [{ i, o, r, top: topOf(o, r) }]; }); });
  return l.map((x, n) => [x, n]).sort((a, b) => a[0].top - b[0].top || a[1] - b[1]).map(([{ i, o, r }]) => { const out = flatOne(i, o, r, color(i)), see = d.stuff?.[i.as]?.see; return see && out ? `<g opacity="${no(see)}">${out}</g>` : out; }).join('');
}

// ---- A record brings its model, and the drawing gets a name for exactly these numbers. So a new model is never mixed up with the one before
const named = (id, text) => `own-${id}-${hash(text)}`;
const KEYS = new WeakMap();
const hasBack = (items, back = false) => (items || []).some(i => {
  if (!i || typeof i != 'object') return false;
  const b = back || i.side == 'back';
  return i.is == 'group' ? hasBack(i.items, b) : i.is == 'self' ? false : b && spots(i).length > 0;
});
export const saysReady = d => typeof d?.ready == 'string';
const madeOf = d => saysReady(d) ? READY[d.ready].m3(d) : ['data', d];
export function learn(id, d, pins) { // The name of the drawing, or '' if these numbers give none
  try {
    let byId = KEYS.get(d); if (!byId) KEYS.set(d, byId = {});
    const k = byId[id] ||= named(id, JSON.stringify(d)), ready = saysReady(d);
    if (!SHAPES[k]) {
      const m3 = madeOf(d), from = d.from ? [String(d.from.title), String(d.from.text)] : ready ? SHAPE3 : ['From your agent', 'Your agent made this model.'];
      if (ready) { ART[k] = FAMILY[m3[0]](...m3.slice(1)); SHAPES[k] = { m3, m3d: from, ...m3[0] == 'usb' ? { bends: 1 } : {} }; } else {
        if (!Array.isArray(d.size) || !Array.isArray(d.items)) return '';
        const [w, h] = d.size; let top;
        const art = [no(w), no(h), () => ownClips(top ??= flatShape(d))];
        if (FROM[d.face]) {
          let side;
          const got = () => side ??= sideShape(d);
          Object.defineProperties(art, { 3: { enumerable: true, get: () => got()[0] }, 4: { enumerable: true, get: () => got()[1] } });
        }
        ART[k] = art;
        SHAPES[k] = { m3, m3d: from, undrawn: d.unseen || [], ...(d.two || hasBack(d.items)) && !d.unseen?.includes('bottom') ? { two: 1 } : {}, ...d.face ? { face: d.face } : {} };
      }
    }
    const at = ready ? (PLACES[SHAPES[k].m3[0]] || []).map(([x, y, kind, side]) => ({ at: [x, y, 0], kind, side })) : d.pins || [];
    if (at.length && at.length == pins?.length && at.every((q, i) => ready || q.name == pins[i].name)) { // Only then does each name stand at its own pin
      const l = at.map((q, i) => { const [x, y, z] = xyz(q.at), p = pins[i], th = no(d.thick); return { n: i + 1, name: p.name, role: p.role || '', say: p.say || '', g: q.kind, side: q.side, x, y, z, ...!ready && z <= -th ? z >= -th - 1 ? { under: 1 } : { through: 1 } : {} }; }); // A pad on the back surface is under the board; long downward header pins go through to the top too
      const edge = q => q.side == 'l' ? q.x : no(d.size?.[0]) - q.x, close = (q, o) => !o.under && o.side == q.side && 'lr'.includes(q.side) && Math.abs(o.y - q.y) < 1.25 && edge(o) + .5 < edge(q);
      PINS[k] = l.map(q => !q.under && l.some(o => close(q, o)) ? { ...q, inner: 1 } : q); // Its name would cover the name of a pin that is nearer to the edge
    } else delete PINS[k];
    return k;
  } catch { return ''; }
}
export const lookOfOhm = ohm => Math.abs(+ohm.toPrecision(3) - ohm) > 1e-9 * ohm ? '' : learn('ohm', { ready: 'resistor', ohm }); // Every resistor has the picture of its size
