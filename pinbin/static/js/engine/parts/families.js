// Parts that come in families: rows of pins, breadboards, capacitors and so on. In shapes.js, m3 names the family and its sizes, so a new part of a family needs one line there.
// This file has the drawing from above of each family. ../models/families.js has the 3D models. Both show the part in the same position.
import { ART, BREADS, C, L, PITCH, R, T, jumper, n2, pinDown, seq, sh, shc } from '../drawing.js';
import { BLUE, GREEN, ORANGE, PINS, RED, YEL } from '../core.js';
import { SHAPES } from '../shapes.js';

const BODY = '#1d1f21', LEAD = '#a9aeb3', SHINE = '#d9dcde';

// ---- Breadboards. BREADS in drawing.js has their sizes.
function breadTop(k, colour = '#f3f1ea') {
  const b = BREADS[k], half = b.wide || .5, railAt = z => b.rails.some(r => r[0] == z); let h = '';
  for (const z of b.rows) for (let c = 1; c <= b.n; c++) if (!railAt(z) || b.has(c)) h += `M${n2(b.x0 + c * PITCH - half)} ${n2(z - half)}h${half * 2}v${half * 2}h${-half * 2}z`;
  let s = sh(0, 0, b.W, b.D, 1.2, 1.2) + R(0, 0, b.W, b.D, colour, 1, 'class="ol"');
  if (b.slot) s += R(b.slot[0], 16.4, b.slot[1] - b.slot[0], 2.8, '#000', .2, 'opacity=".32"') + (b.screws || []).map(x => C(x, 17.8, 1.9, '#000', 'opacity=".3"') + C(x, 17.8, 1.1, '#000', 'opacity=".45"')).join('');
  else s += R(2, 25.9, b.W - 4, 2.6, '#dcd9cf', .4) + [9.6, 44.4].map(y => R(0, y - .2, b.W, .3, '#d5d2c8')).join('');
  s += b.rails.map(([z, d, plus]) => R(5, z + d - .15, b.W - 10, .3, plus ? '#d42a22' : '#2a5fc4') + T(2.4, z + .8, 2.6, plus ? '+' : '−', plus ? '#d42a22' : '#2a5fc4')).join('');
  return s + `<path d="${h}" fill="${b.slot ? '#000' : '#45484a'}" ${b.slot ? `opacity="${k == 'mini' ? .3 : .6}"` : ''}/>` + (b.marks || []).map(c => T(b.x0 + c * PITCH, 11.6, 1.4, c, '#8f8c83') + T(b.x0 + c * PITCH, 43.4, 1.4, c, '#8f8c83')).join('');
}

// ---- Each family gives [width, height, drawing, the piece that the list shows]. o has what is special about one part.
const rowOf = (n, f) => seq(n, i => f(PITCH / 2 + i * PITCH));
export const wide = n => n * PITCH;
export const FAMILY = {
  bread: (k, colour) => [BREADS[k].W, BREADS[k].D, () => breadTop(k, colour), [0, 0, 36, 24]],
  pins(n, { c = BODY, long = 6.1, short = 3, bent } = {}) {
    const a = bent ? 2.1 : long, b = bent ? 6 : short, h = a + 2.5 + b; // The long ends look to the back, and the bent row looks to the person
    return [wide(n), h, () => rowOf(n, x => pinDown(x, 0, h)) + sh(0, a, wide(n), 2.5, .2) + rowOf(n, x => R(x - 1.27, a, 2.54, 2.5, c, .5, 'class="ol"')), [0, 0, 11, h]];
  },
  sockets(n, { bent, round } = {}) {
    if (round) return [wide(n), 2.54, () => sh(0, 0, wide(n), 2.54, .1) + R(0, 0, wide(n), 2.54, BODY, .1, 'class="ol"') + rowOf(n, x => C(x, 1.27, .85, '#d9ae4a') + C(x, 1.27, .42, '#111')), [0, -4, 11, 11]];
    if (bent) return [wide(n), 11, () => rowOf(n, x => pinDown(x, 0, 3)) + sh(0, 2.4, wide(n), 8.5, .2) + R(0, 2.4, wide(n), 8.5, BODY, .1, 'class="ol"') + rowOf(n, x => R(x - .5, 7.6, 1, 3.3, '#3a3e42')), [0, 0, 11, 11]];
    return [wide(n), 2.54, () => sh(0, 0, wide(n), 2.54, .1) + R(0, 0, wide(n), 2.54, BODY, .1, 'class="ol"') + rowOf(n, x => R(x - .55, .72, 1.1, 1.1, '#050506') + R(x - .5, .77, 1, .22, '#b9954a')), [0, -4, 11, 11]];
  },
  ely: (name, d, h) => [d, h + 16, () => L(`M${d * .3} ${h}V${h + 16}M${d * .7} ${h}V${h + 13.5}`, LEAD, .5) + sh(0, 0, d, h, .6) + R(0, 0, d, h, '#1d2c55', .6, 'class="ol"') + R(d * .82, .3, d * .18, h - .6, '#cdd4e4', .3) + `<g transform="translate(${d * .52} ${h / 2}) rotate(-90)">${T(0, 0, n2(Math.min(1.6, (h - 1) / name.length / .6)), name, '#e8ebf2')}</g>`, [-1, 0, d + 2, h + 3]],
  diode: ({ d, l, lead, c = BODY, band = SHINE, name = '' }) => [30, d, () => L(`M0 ${d / 2}H30`, LEAD, lead) + sh(15 - l / 2, 0, l, d, .3) + R(15 - l / 2, 0, l, d, c, d * .16, 'class="ol"') + R(15 + l / 2 - l * .24, 0, l * .13, d, band) + (name ? T(14.5, d / 2 + .3, .9, name, '#c5c9cc') : ''), [9, d / 2 - 3, 12, 6]],
  to92: (a, b) => [5.6, 21.7, () => L('M2.8 4V21.4M1.53 4V6.6L.27 8.4V21.4M4.07 4V6.6L5.33 8.4V21.4', LEAD, .48) + sh(.45, .1, 4.7, 4.7, .3) + R(.45, .1, 4.7, 4.7, '#2b2e31', .3, 'class="ol"') + T(2.8, 2.2, 1.2, a, '#c5c9cc') + T(2.8, 3.8, 1.2, b, '#c5c9cc'), [0, 0, 5.6, 7]],
  to220: name => [10.2, 29, () => rowOf(3, x => R(x + 1.29 - .7, 15, 1.4, 4, SHINE) + R(x + 1.29 - .4, 18.8, .8, 10, SHINE)) + sh(0, 0, 10.2, 15.5, .3) + R(0, 0, 10.2, 8, 'url(#mt)', .3, 'class="ol"') + C(5.1, 2.8, 1.85, 'var(--floor,#ccc)', 'class="ol"') + R(0, 6.4, 10.2, 9.1, '#26292c', .2, 'class="ol"') + T(5.1, 11.4, 1.7, name, '#c5c9cc'), [0, 0, 10.2, 17]],
  screw: (d, l) => [8.9, l + 1.9, () => { const y = n => n2(l + 1.9 - n); return '<g transform="translate(-2 0)">' + R(3.9 - d / 2, .4, d, l, 'url(#mt)', .2, 'class="ol"') + seq(Math.floor(l / .4), i => L(`M${3.9 - d / 2} ${n2(.6 + i * .4)}L${3.9 + d / 2} ${n2(.8 + i * .4)}`, '#6f757a', .1)) + `<path d="M2 ${y(1.5)}Q2 ${y(0)} 3.9 ${y(0)}T5.8 ${y(1.5)}Z" fill="url(#mt)" class="ol"/>` + C(9, 2, 1.9, 'url(#can)', 'class="ol"') + C(9, 2, d / 2, 'url(#mt)', 'class="ol"') + '</g>'; }],
  post: h => [h + 6.5, 7.96, () => `<path d="M4 1.73L3 3.46H1L0 1.73L1 0H3Z" fill="#cda94c" class="ol"/>` + C(2, 1.73, .95, '#3a2f12') + R(6.5, 4.5, h, 3.46, '#cda94c', .2, 'class="ol"') + L(`M6.6 5.36H${h + 6.4}M6.6 7.1H${h + 6.4}`, '#8a6c2c', .1)],
  cap: c => [12.9, 12.9, () => shc(6.45, 6.45, 6.4, 1) + C(6.45, 6.45, 6.45, c, 'class="ol"') + C(6.45, 6.45, 5.75, c, 'class="ol"')],
  magnet: d => [d, d, () => shc(d / 2, d / 2, d / 2, .8) + C(d / 2, d / 2, d / 2, 'url(#can)', 'class="ol"')],
  lipo: (name, w, h) => [w + 12, h + 9, () => `<g transform="translate(12 0)">` + ['#c4201a', '#1b1d1f'].map((c, i) => L(`M2 ${h * (.3 + i * .14)}H-4C-14 ${h * .5} -14 ${h + 5 + i * 1.7} 4 ${h + 6 + i * 1.7}H24`, c, 1.3)).join('') + sh(0, 0, w, h, 1) + R(0, 0, w, h, '#c9ccce', 1, 'class="ol"') + R(0, 0, 4.6, h, '#d98a1c', .8) + T(w / 2 + 2, h / 2 - .4, 3, name, '#2a2c2e') + T(w / 2 + 2, h / 2 + 3.6, 2.4, '3.7 V 500 mAh', '#2a2c2e') + '</g>'],
  tact: () => [6.8, 6, () => `<g transform="translate(-.3 0)">` + [.75, 5.25].map(y => R(.3, y - .35, 6.8, .7, SHINE)).join('') + sh(.7, 0, 6, 6, .3) + R(.7, 0, 6, 6, BODY, .3, 'class="ol"') + R(.95, .25, 5.5, 5.5, 'url(#mt)', .3) + [[1.6, .9], [5.8, .9], [1.6, 5.1], [5.8, 5.1]].map(p => C(...p, .4, '#22262a')).join('') + C(3.7, 3, 1.75, '#24282b', 'class="ol"') + '</g>'],
  dip: (n, name) => { const l = n / 2 * PITCH - .5; return [8.75, l, () => seq(n / 2, i => R(0, .77 + i * PITCH - .25, 8.75, .5, SHINE)) + sh(1.2, 0, 6.35, l, .3) + R(1.2, 0, 6.35, l, '#26292c', .3, 'class="ol"') + '<path d="M3.4 0A1 1 0 0 0 5.4 0Z" fill="#0d0e0f"/>' + C(2.3, 1.3, .4, '#0d0e0f') + `<g transform="translate(4.4 ${l / 2 + .6}) rotate(-90)">${T(0, .5, 1.7, name, '#b4b7b9')}</g>`]; },
};
for (const id in SHAPES) { const [k, ...a] = SHAPES[id].m3 || []; if (FAMILY[k]) ART[id] = FAMILY[k](...a); }
ART.ff = [40, 16, () => jumper([BLUE, GREEN, RED, YEL, ORANGE], 2)];

// ---- The distance sensor. Its maker's sheet gives the size of the board and the order of the pins.
PINS.sonar = [
  ['Vcc', 'Power in', 'pow', 'Power for the sensor. It needs 5 V.'],
  ['Trig', 'Start', 'sig', 'Your program sends a very short signal here. Then the sensor sends its sound.'],
  ['Echo', 'Answer', 'sig', 'It is on for as long as the sound is on its way. It gives 5 V, which can break a board that works with 3.3 V.'],
  ['Gnd', 'Ground', 'gnd', 'The way back for the electricity, called [[ground]]. Connect this pin first.'],
].map(([name, role, g, say], i) => ({ n: i + 1, name, role, g, say, x: 18.69 + i * PITCH, y: 25.6, side: 'b' }));
