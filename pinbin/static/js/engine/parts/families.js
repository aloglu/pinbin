// Ready-made models: common things that look the same in every workshop, such as a resistor or a row of pins. No part is named here.
// A record picks one with its sizes: { "ready": "pins", "n": 40, "long": 9.5 }. READY says which fields each one has.
// This file has the drawing from above. ../models/families.js has the 3D models. Both show the thing in the same position.
import { BREADS, C, L, PITCH, R, T, breadWith, breadboard, jumper, led, n2, pinDown, seq, sh, shc } from '../drawing.js';
import { BLUE, GREEN, ORANGE, RED, YEL } from '../core.js';
import { BANDX, HUEC, bandsFor } from '../resistors.js';

const BODY = '#1d1f21', LEAD = '#a9aeb3', SHINE = '#d9dcde';

// ---- Breadboards. BREADS in drawing.js has their sizes.
export function breadTop(k, color = '#f3f1ea', rails) {
  const b = typeof k == 'string' ? breadWith(BREADS[k], rails) : k, half = b.wide || .5, railAt = z => b.rails.some(r => r[0] == z); let h = '';
  for (const z of b.rows) for (let c = 1; c <= b.n; c++) if (!railAt(z) || b.has(c)) h += `M${n2(b.x0 + c * PITCH - half)} ${n2(z - half)}h${half * 2}v${half * 2}h${-half * 2}z`;
  let s = sh(0, 0, b.W, b.D, 1.2, 1.2) + R(0, 0, b.W, b.D, color, 1, 'class="ol"');
  if (b.slot) s += R(b.slot[0], 16.4, b.slot[1] - b.slot[0], 2.8, '#000', .2, 'opacity=".32"') + (b.screws || []).map(x => C(x, 17.8, 1.9, '#000', 'opacity=".3"') + C(x, 17.8, 1.1, '#000', 'opacity=".45"')).join('');
  else s += R(2, 25.9, b.W - 4, 2.6, '#dcd9cf', .4) + [9.6, 44.4].map(y => R(0, y - .2, b.W, .3, '#d5d2c8')).join('');
  s += b.rails.map(([z, d, plus]) => R(5, z + d - .15, b.W - 10, .3, plus ? '#d42a22' : '#2a5fc4') + T(2.4, z + .8, 2.6, plus ? '+' : '−', plus ? '#d42a22' : '#2a5fc4')).join('');
  return s + `<path d="${h}" fill="${b.slot ? '#000' : '#45484a'}" ${b.slot ? `opacity="${b.screws ? .6 : .3}"` : ''}/>` + (b.marks || []).map(c => T(b.x0 + c * PITCH, 11.6, 1.4, c, '#8f8c83') + T(b.x0 + c * PITCH, 43.4, 1.4, c, '#8f8c83')).join('');
}

// ---- Each family gives [width, height, drawing, the piece that the list shows]. o has what is special about one part.
const rowOf = (n, f) => seq(n, i => f(PITCH / 2 + i * PITCH));
export const wide = n => n * PITCH;
export const res5 = v => R(-3.25, -1.12, 6.5, 2.24, v.length == 5 ? '#79aecb' : '#dcc091', .8, 'class="ol"') + BANDX[v.length].map((b, i) => R(b[0], -1.12, b[1] - b[0], 2.24, HUEC[v[i]])).join('');
export const LIGHTS = { red: ['r', '#ef3b2f', '#c4201a'], yellow: ['y', '#f7c931', '#d49f10'], green: ['g', '#35b757', '#1c8f3d'], blue: ['b', '#2f6be8', '#1b48ae'], white: ['w', '#f1f4f5', '#c3cacf'], orange: ['o', '#ef7a2a', '#bf5410'] };
export const FAMILY = {
  res: v => [20, 2.8, () => L('M.4 1.4H19.6', LEAD, .55) + `<g transform="translate(10 1.4)">${res5(v)}</g>`, [5, -.3, 10, 3.4]],
  led: c => [6.2, 18, () => led(...LIGHTS[c].slice(1)), [0, 0, 6.2, 6.4]],
  wires: k => k == 'bent' ? [22, 12, () => [[1, '#d8322b', 20], [5, '#22262a', 14], [9, '#f0b81c', 8]].map(([y, c, w]) => L(`M1 ${y}H${w}`, '#b7bcc1', .6) + L(`M2.4 ${y}H${w - 1.4}`, c, 1.4)).join(''), [0, 0, 22, 12]]
    : [40, 16, () => k == 'pin to pin' ? jumper(['#d8322b', '#1d2022', '#2a6fd0', '#f0b81c', '#2f9a4c'], 0) : k == 'pin to socket' ? jumper(['#8b4a22', '#d8322b', '#ef8b22', '#7d43a8', '#e9ebea'], 1) : jumper([BLUE, GREEN, RED, YEL, ORANGE], 2)],
  usb: kind => [48, 22, () => L('M14 6C26 6 18 16 30 16H36', '#1b1d1f', 4) + (kind ? R(...{ mini: [1.2, 2.6, 7, 6.8], micro: [2.6, 2.6, 5.6, 6.8], C: [1.5, 1.9, 6.7, 8.2] }[kind], 'url(#mt)', kind == 'C' ? 1 : .4, 'class="ol"') + R(8, kind == 'C' ? 0 : .7, 13, kind == 'C' ? 12 : 10.6, 'url(#blk)', 1.4, 'class="ol"') : R(.4, 1, 8, 10, 'url(#mt)', .8, 'class="ol"') + R(7, 0, 13, 12, 'url(#blk)', 1.4, 'class="ol"')) + R(33, 12, 7, 8, 'url(#blk)', 1, 'class="ol"') + R(40, 13.4, 6, 5.2, 'url(#mt)', .4, 'class="ol"')],
  bread: (k, color, rails) => { const b = breadWith(BREADS[k], rails); return k == 'half' && (!color || color == '#f3f1ea') ? [b.W, b.D, () => breadboard(b)] : [b.W, b.D, () => breadTop(b, color || '#f3f1ea'), [0, 0, 36, 24]]; },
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
  lipo: (name, w, h, _thick, low) => [w + 12, h + 9, () => `<g transform="translate(12 0)">` + ['#c4201a', '#1b1d1f'].map((c, i) => L(`M2 ${h * (.3 + i * .14)}H-4C-14 ${h * .5} -14 ${h + 5 + i * 1.7} 4 ${h + 6 + i * 1.7}H24`, c, 1.3)).join('') + sh(0, 0, w, h, 1) + R(0, 0, w, h, '#c9ccce', 1, 'class="ol"') + R(0, 0, 4.6, h, '#d98a1c', .8) + T(w / 2 + 2, h / 2 - .4, 3, name, '#2a2c2e') + T(w / 2 + 2, h / 2 + 3.6, 2.4, low, '#2a2c2e') + '</g>'],
  tact: () => [6.8, 6, () => `<g transform="translate(-.3 0)">` + [.75, 5.25].map(y => R(.3, y - .35, 6.8, .7, SHINE)).join('') + sh(.7, 0, 6, 6, .3) + R(.7, 0, 6, 6, BODY, .3, 'class="ol"') + R(.95, .25, 5.5, 5.5, 'url(#mt)', .3) + [[1.6, .9], [5.8, .9], [1.6, 5.1], [5.8, 5.1]].map(p => C(...p, .4, '#22262a')).join('') + C(3.7, 3, 1.75, '#24282b', 'class="ol"') + '</g>'],
  dip: (n, name) => { const l = n / 2 * PITCH - .5; return [8.75, l, () => seq(n / 2, i => R(0, .77 + i * PITCH - .76, 8.75, 1.52, SHINE)) + sh(1.2, 0, 6.35, l, .3) + R(1.2, 0, 6.35, l, '#26292c', .3, 'class="ol"') + '<path d="M3.4 0A1 1 0 0 0 5.4 0Z" fill="#0d0e0f"/>' + C(2.3, 1.3, .4, '#0d0e0f') + `<g transform="translate(4.4 ${l / 2 + .6}) rotate(-90)">${T(0, .5, 1.7, name, '#b4b7b9')}</g>`]; },
};

// ---- What a record can say. Each field: [what it must be, does it have to be there]. m3: the family and its sizes, as FAMILY and the 3D models want them
const mm = (a, b) => ({ mm: [a, b] }), whole = (a, b) => ({ whole: [a, b] }), text = n => ({ text: n }), one = (...l) => ({ one: l }), COLOR = { color: 1 }, YES = { yes: 1 }, some = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== false));
export const READY = {
  resistor: { needs: { ohm: { ohm: 1 } }, can: { stripes: one(1, 4, 5) }, m3: d => ['res', d.stripes == 1 || !d.ohm ? [0] : bandsFor(d.ohm, d.stripes || 5)] }, // One black stripe: 0 ohms
  led: { needs: { color: one(...Object.keys(LIGHTS)) }, m3: d => ['led', d.color] },
  breadboard: { needs: { size: one('half', 'full', 'mini', 'mini with screws') }, can: { color: COLOR, rails: one('-+-+', '+-+-', '-++-', '+--+') }, m3: d => ['bread', d.size == 'mini with screws' ? 'screw' : d.size, ...d.color || d.rails ? [d.color || '#f3f1ea', ...d.rails ? [d.rails] : []] : []] },
  pins: { needs: { n: whole(1, 80) }, can: { long: mm(2, 40), bent: YES, color: COLOR }, m3: d => ['pins', d.n, some({ long: d.long, bent: d.bent, c: d.color })] },
  sockets: { needs: { n: whole(1, 80) }, can: { bent: YES, round: YES }, m3: d => ['sockets', d.n, some({ bent: d.bent, round: d.round })] },
  capacitor: { needs: { text: text(20), wide: mm(3, 30), high: mm(4, 60) }, m3: d => ['ely', d.text, d.wide, d.high] }, // A round one, with a stripe at minus
  diode: { needs: { wide: mm(1, 10), long: mm(2, 20), wire: mm(.3, 2) }, can: { text: text(12), color: COLOR, band: COLOR, glass: YES }, m3: d => ['diode', some({ d: d.wide, l: d.long, lead: d.wire, name: d.text, c: d.color, band: d.band, glass: d.glass })] },
  'to-92': { needs: { text: text(8), below: text(8) }, m3: d => ['to92', d.text, d.below] },
  'to-220': { needs: { text: text(12) }, m3: d => ['to220', d.text] },
  dip: { needs: { n: one(8, 14, 16, 18, 20, 24, 28), text: text(16) }, m3: d => ['dip', d.n, d.text] },
  button: { needs: {}, m3: () => ['tact'] }, // 6 × 6 mm
  screw: { needs: { wide: mm(1, 8), long: mm(2, 60) }, m3: d => ['screw', d.wide, d.long] },
  post: { needs: { high: mm(3, 60) }, m3: d => ['post', d.high] },
  cap: { needs: { color: COLOR }, m3: d => ['cap', d.color] },
  magnet: { needs: { wide: mm(2, 60), high: mm(.5, 40) }, m3: d => ['magnet', d.wide, d.high] },
  battery: { needs: { text: text(16), size: { size: 1 } }, can: { below: text(24) }, m3: d => ['lipo', d.text, ...d.size, d.below || ''] }, // A flat one with two wires
  wires: { needs: { ends: one('pin to pin', 'pin to socket', 'socket to socket', 'bent') }, m3: d => ['wires', d.ends] },
  'usb cable': { needs: {}, can: { plug: one('B', 'mini', 'micro', 'C') }, m3: d => ['usb', ...d.plug && d.plug != 'B' ? [d.plug] : []] }, // The plug for the board. Without it: the square one, type B
};
// Where the names of its pins stand, when the record has as many: [x, y, kind, side]
export const PLACES = { led: [[1.73, 17, 'pow', 'b'], [4.27, 14.6, 'gnd', 'b']] };
