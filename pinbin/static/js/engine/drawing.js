import { lineOf, styleOf } from './letters.js';

export const n2 = v => +v.toFixed(3);
export const R = (x, y, w, h, f, r = 0, a = '') => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${r}" fill="${f}" ${a}/>`;
export const C = (x, y, r, f, a = '') => `<circle cx="${n2(x)}" cy="${n2(y)}" r="${r}" fill="${f}" ${a}/>`;
export const L = (d, s, w, a = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${a}/>`;
export const T = (x, y, s, t, f = '#fff', a = '') => `<text class="silk" x="${n2(x)}" y="${n2(y)}" font-size="${s}" fill="${f}" text-anchor="middle" ${a}>${String(t).replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`)}</text>`; // The text can come from the file of another person
export const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
export const sh = (x, y, w, h, r = 0, d = .8) => `<rect class="sh" x="${n2(x + d * .7)}" y="${n2(y + d)}" width="${w}" height="${h}" rx="${r}"/>`;
export const shc = (x, y, r, d = .8) => `<circle class="sh" cx="${x + d * .7}" cy="${y + d}" r="${r}"/>`;
export const pinDown = (x, y, l = 6) => R(x - .32, y, .64, l, '#a4aab0', .15, 'class="ol"') + R(x - .2, y, .18, l, '#eef0f1');
export const BAND = ['#16110f', '#7a4021', '#d42a22', '#f07f1b', '#f5cf23', '#2f9a44', '#2a5fc4', '#7d43a8', '#83878b', '#f3f3f0'];

export const ledHead = (c, d) => shc(3, 3, 2.9) + `<path d="M.3 3A2.9 2.9 0 0 1 5.9 2.2V3.9A2.9 2.9 0 0 1 .3 3Z" fill="${d}" class="ol"/>` + C(3, 3, 2.45, c) + R(1.9, 2.2, .9, 1.7, '#fff', .2, 'opacity=".45"') + R(3.2, 2.5, .6, 1.1, '#fff', .2, 'opacity=".35"') +
  `<path d="M1.2 2.4A2 2 0 0 1 3 1" fill="none" stroke="#fff" stroke-width=".5" stroke-linecap="round" opacity=".85"/>`;
export const led = (c, d) => L('M1.73 5V17.6M4.27 5V15', '#a9aeb3', .55) + ledHead(c, d);
export const ART = {}; // The flat drawing of each model: [width, depth, what draws it, the piece that a list shows, and its own drawing if the list shows another side]. records.js fills it
export function jumper(cs, f) {
  return cs.map((c, i) => { const y = 2 + i * 3; return L(`M7 ${y}C16 ${y + (i % 2 ? 1.4 : -1.2)} 24 ${y + (i % 2 ? -1.4 : 1.2)} 33 ${y}`, c, 1.25) + L(`M8 ${y - .3}C16 ${y + (i % 2 ? 1.1 : -1.5)} 24 ${y + (i % 2 ? -1.7 : .9)} 32 ${y - .3}`, '#fff', .25, 'opacity=".4"') + (f == 2 ? '' : L(`M.4 ${y}H3`, '#b7bcc1', .6)) + R(f == 2 ? .4 : 2.4, y - 1.1, f == 2 ? 8 : 6, 2.2, '#1d2022', .3, 'class="ol"') + (f ? '' : L(`M37 ${y}H39.6`, '#b7bcc1', .6)) + R(31.6, y - 1.1, f ? 8 : 6, 2.2, '#1d2022', .3, 'class="ol"') + (f ? R(38.4, y - .5, 1.2, 1, '#7d8388') : ''); }).join('');
}

// Breadboard in holes: 30 columns, rows j to a, with one pair of rails on each side.
export const PITCH = 2.54, ROWY = { tn: 0, tp: 1, j: 3, i: 4, h: 5, g: 6, f: 7, e: 10, d: 11, c: 12, b: 13, a: 14, bn: 16, bp: 17 }; // On both sides − is at the back and + at the front, and the two sides are not mirrored.
const RAILS = [['tn', -1.35], ['tp', 1.35], ['bn', -1.35], ['bp', 1.35]]; // The long lines from back to front, and where the colored stripe of each one is
export const railHas = c => c % 6; // A breadboard with 400 holes: each long line has 25, in groups of five. Their exact place is an estimate.
// b: which breadboard. Column 1 is always at the same place, so a longer one only goes on to the right
// Two half-size breadboards can lie side by side. The columns of the right one are 101 to 130 here, and the page always shows the printed number and the side.
export const RIGHT = 100, onRight = k => +/^(?:[a-j]|[tb][np])(\d+)$/.exec(k)?.[1] > RIGHT, colMm = c => c > RIGHT ? BREADS.half.W + 2.63 + (c - RIGHT) * PITCH : 2.63 + c * PITCH;
export const hole = (k, b = BREADS.half) => { const m = /^(tn|tp|bn|bp|[a-j])(\d+)$/.exec(k), c = m && (b.two && m[2] > RIGHT ? m[2] - RIGHT : +m[2]); if (!m || c < 1 || c > b.n || m[1][1] && !b.has(c)) throw Error('No such hole ' + k); return [colMm(+m[2]), 5.41 + (b.rowY || ROWY)[m[1]] * PITCH]; };
// ---- Breadboards. left: where its left edge is, if column 1 is at the place of hole(). rows: where each row is, in millimeters from the back. has: which columns of the long lines have a hole. wide, deep: the funnel of each hole.
const rowsFrom = (z, n) => Array.from({ length: n }, (_, i) => z + i * PITCH), MINI = { W: 45.7, D: 35.6, top: 9.4, n: 17, x0: -.01, rows: [...rowsFrom(3.83, 5), ...rowsFrom(21.61, 5)], rails: [] };
export const BREADS = {
  half: { left: 0, W: 84, D: 54, top: 8.5, n: 30, x0: 2.63, rows: Object.values(ROWY).map(r => 5.41 + r * PITCH), rails: RAILS.map(([r, d]) => [5.41 + ROWY[r] * PITCH, d, r[1] == 'p']), has: c => railHas(c), marks: [1, 5, 10, 15, 20, 25, 30] },
  // BB830 sheet: 63 columns, and 50 holes in each long line, in groups of five.
  full: { left: 1.36, W: 165.1, D: 54, top: 8.5, n: 63, x0: 1.27, rows: Object.values(ROWY).map(r => 5.41 + r * PITCH), rails: RAILS.map(([r, d]) => [5.41 + ROWY[r] * PITCH, d, r[1] == 'p']), has: c => c > 2 && c < 62 && (c - 2) % 6 != 0, marks: [1, ...Array.from({ length: 12 }, (_, i) => 5 + i * 5)] },
  // BB170 sheet: 45.7 × 35.6 × 9.4 mm. slot: the closed groove in the middle, from left to right. screws: two holes for screws.
  mini: { ...MINI, wide: .98, deep: 1.7, slot: [9.6, 36.1] },
  screw: { ...MINI, wide: .62, deep: .4, slot: [8.6, 37.1], screws: [4.6, 41.1] },
};
export const TWO = { ...BREADS.half, W: 2 * BREADS.half.W, two: 1 }; // Two of them, side by side. It is no model of its own
const WITH = new WeakMap();
// A breadboard with its own order of + and − long lines, reading from back to front (default '-+-+')
export function breadWith(base, rails = '-+-+') {
  if (!base.rails.length || !rails || rails == '-+-+') return base;
  let by = WITH.get(base); if (!by) WITH.set(base, by = {});
  if (by[rails]) return by[rails];
  const rowY = { ...ROWY, tn: rails[0] == '-' ? 0 : 1, tp: rails[0] == '+' ? 0 : 1, bn: rails[2] == '-' ? 16 : 17, bp: rails[2] == '+' ? 16 : 17 };
  const rs = [['tn', rowY.tn == 0 ? -1.35 : 1.35], ['tp', rowY.tp == 0 ? -1.35 : 1.35], ['bn', rowY.bn == 16 ? -1.35 : 1.35], ['bp', rowY.bp == 16 ? -1.35 : 1.35]];
  return (by[rails] = { ...base, railOrder: rails, rowY, rails: rs.map(([r, d]) => [5.41 + rowY[r] * PITCH, d, r[1] == 'p']) });
}
export const colsOf = b => Array.from({ length: b.n * (b.two ? 2 : 1) }, (_, i) => i < b.n ? i + 1 : RIGHT + 1 + i - b.n);
export function breadboard(b = BREADS.half) {
  let s = sh(0, 0, 84, 54, 1.4, 1.2) + R(0, 0, 84, 54, '#f3f1ea', 1.4, 'class="ol"') + R(.3, .3, 83.4, 53.4, 'none', 1.2, 'stroke="#fff" stroke-width=".5"');
  s += [9.6, 44.4].map(y => R(0, y - .2, 84, .3, '#d5d2c8')).join('') + R(2, 25.9, 80, 2.6, '#dcd9cf', .4);
  s += b.rails.map(([z, d, plus]) => [z, d, plus ? '#d42a22' : '#2a5fc4', plus]).map(([z, d, c, plus]) => R(4, z + d - .15, 76, .3, c) + T(2, z + .8, 2.6, plus ? '+' : '−', c)).join('');
  let h = ''; for (const r in ROWY) for (let c = 1; c <= 30; c++) { if (r[1] && !railHas(c)) continue; const [x, y] = hole(r + c, b); h += `M${n2(x - .5)} ${n2(y - .5)}h1v1h-1z`; }
  s += `<path d="${h}" fill="#45484a"/><path d="${h}" fill="none" stroke="#c9c6bc" stroke-width=".18"/>`;
  s += 'jihgfedcba'.split('').map(r => [2.6, 81.4].map(x => T(x, hole(r + 1, b)[1] + .5, 1.5, r, '#8f8c83')).join('')).join('');
  s += [1, 5, 10, 15, 20, 25, 30].map(c => T(hole('j' + c, b)[0], 11.6, 1.4, c, '#8f8c83') + T(hole('j' + c, b)[0], 43.4, 1.4, c, '#8f8c83')).join('');
  return s;
}
export const draw = id => ART[id][2]();
export const svgOf = (id, p = 1.4, cls = '') => { const [w, h] = ART[id]; return `<svg class="art ${cls}" viewBox="${-p} ${-p} ${w + 2 * p} ${h + 2 * p}" aria-hidden="true">${draw(id)}</svg>`; };

// ---- What is printed on a part. Each mark is one object, and the flat drawing and the 3D model both draw it, so they cannot differ.
// d: a line in its own small units, or t: words. x, y: where it starts, in mm. s, sy: size. r: turned, in degrees. c: color. w: width of the line in mm, or 0 for a filled shape.
// Words in these letters. x is the middle and y the foot of the words. h: height of a capital. r: turned, in degrees to the right. l: total width, when it is measured.
export const silk = (t, x, y, h = .95, r = 0, { c = '#eef1f2', w = h * .15, l = 0 } = {}) => {
  const n = t.length, s = h / 6, sx = l ? l / (n * 5.4 - 1.4) : s, a = r * Math.PI / 180;
  return [...t].flatMap((c1, i) => { const d = lineOf(c1), u = (i * 5.4 - (n * 5.4 - 1.4) / 2) * sx; return d ? [{ d, x: x + u * Math.cos(a) + h * Math.sin(a), y: y + u * Math.sin(a) - h * Math.cos(a), s: sx, sy: s, r, c, w }] : []; });
};
export const typed = (t, x, y, s, l, o = {}) => ({ t, x, y, s, l, c: '#17181a', wt: 400, f: 'sans', ...o }); // Words in one of the four fonts. x is their left side, and l their width.
export const fontsOf = l => [...new Set(l.filter(o => o.t).map(o => { const { family, weight } = styleOf(o.f, o.wt, o.it); return `${weight} 40px "${family}"`; }))]; // What a canvas needs before it draws them
export const marksF = l => l.map(o => {
  const at = `translate(${n2(o.x)} ${n2(o.y)})${o.r ? ` rotate(${o.r})` : ''}`;
  if (o.t) { const { family, weight, lean } = styleOf(o.f, o.wt, o.it); return `<text transform="${at}${lean ? ` matrix(1 0 ${lean} 1 0 0)` : ''}" font-size="${o.s}" fill="${o.c}" font-weight="${weight}" textLength="${n2(o.l)}" lengthAdjust="spacingAndGlyphs" style="font-family: '${family}', sans-serif">${o.t}</text>`; }
  const k = Math.sqrt(o.s * (o.sy || o.s));
  return `<path transform="${at}${o.s != 1 || o.sy ? ` scale(${n2(o.s)} ${n2(o.sy || o.s)})` : ''}" d="${o.d}" ${o.w ? `fill="none" stroke="${o.c}" stroke-width="${n2(o.w / k)}" stroke-linecap="round" stroke-linejoin="round"` : `fill="${o.c}"`}/>`;
}).join('');
export const marksC = (k, l) => { // The same on a canvas. k already draws in millimeters.
  for (const o of l) {
    k.save(); k.translate(o.x, o.y); if (o.r) k.rotate(o.r * Math.PI / 180);
    if (o.t) { const { lean } = styleOf(o.f, o.wt, o.it); if (lean) k.transform(1, 0, lean, 1, 0, 0); k.scale(o.s / 40, o.s / 40); k.textAlign = 'left'; k.font = `${fontsOf([o])[0]}, sans-serif`; k.scale(o.l / o.s * 40 / k.measureText(o.t).width, 1); k.fillStyle = o.c; k.fillText(o.t, 0, 0); }
    else { const s = o.sy || o.s, p = new Path2D(o.d); k.scale(o.s, s); if (o.w) { k.strokeStyle = o.c; k.lineWidth = o.w / Math.sqrt(o.s * s); k.lineCap = k.lineJoin = 'round'; k.stroke(p); } else { k.fillStyle = o.c; k.fill(p); } }
    k.restore();
  }
};
