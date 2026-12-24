// More parts of the owner. Photos of the real part, or a photo that the owner confirmed, gave the shape. A maker's drawing gave the sizes. This file has the numbers and the flat drawings, and ../models/modules.js has the models.
import { ART, C, L, PITCH, R, area, marksF, n2, seq, silk, trace, typed } from '../drawing.js';
import { PINS } from '../core.js';

const OL = 'class="ol"';
export const dot = (x, y, r, c) => area(`M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0Z`, c, x, y);

// ---- Number displays. XLITX sheets of the 5461AS and the 5611AH: digits 14.2 mm high and 8.1 mm wide that lean 8°, one digit every 12.7 mm, 8 mm thick, and two rows of legs 15.24 mm apart.
// The photo of the display with 4 digits gave the shape of the bars, the lines on its back and the words on its side.
export const SEG = { h: 19, t: 8, high: 14.2, wide: 8.1, top: 2.3, step: 12.7, rows: [1.88, 17.12], face: '#17181a', bar: '#b9b4b3', body: '#f1f0ee', low: 1.1,
  four: { w: 50.3, x: [1.15, 13.85, 26.55, 39.25], pins: 6 }, one: { w: 12.6, x: [1.3], pins: 5 } };
{
  const S = SEG, lean = Math.tan(8 * Math.PI / 180), W = S.wide, H = S.high, m = H / 2;
  const at = (x0, [u, v]) => [x0 + u + (H - v) * lean, S.top + v], b = 1.35, e = 1.45, g = .17;
  const left = [[b, 0], [b, m - .85], [.55, m - .12], [0, m - .12], [0, 1.1], [.28, .3], [.95, 0]], turn = l => l.map(([u, v]) => [W - u, v]), low = l => l.map(([u, v]) => [u, H - v]);
  const bars = { A: [[b + g, 0], [W - b - g, 0], [W - b - g, e], [b + g, e]], F: left, B: turn(left), E: low(left), C: low(turn(left)), D: [[b + g, H - e], [W - b - g, H - e], [W - b - g, H], [b + g, H]], G: [[.75, m], [b + .2, m - .72], [W - b - .2, m - .72], [W - .75, m], [W - b - .2, m + .72], [b + .2, m + .72]] };
  for (const k of [S.four, S.one]) {
    k.bars = k.x.flatMap(x0 => Object.values(bars).map(l => l.map(p => at(x0, p)))); k.dots = k.x.map(x0 => [x0 + W + 1.65, S.top + H - .78]);
    k.legs = [1, 0].flatMap(r => Array.from({ length: k.pins }, (_, i) => [k.w / 2 + ((r ? i : k.pins - 1 - i) - (k.pins - 1) / 2) * 2.54, S.rows[r]])); // Leg 1 is at the left below, and they go around
    k.face = [...k.bars.map(l => area(`M${l.map(p => p.map(n2).join(' ')).join('L')}Z`, S.bar)), ...k.dots.map(p => dot(...p, .78, S.bar))];
  }
  // The back of the display with 4 digits, seen from the back. Each line ends in round pads. p: a point of the photo, set straight.
  const p = (x, y) => { const v = (y - 838 - (x - 75) * .0245) / 33.2, u = (x - 60 + (y - 838) * .05) / 33.2; return [n2(S.four.w - u), n2(S.h - v)]; }, line = l => trace('M' + l.map(q => p(...q).join(' ')).join('L'), '#8d8583', .3);
  const lines = [[[190, 962], [300, 962], [330, 988], [632, 992], [900, 1000], [925, 1018], [1445, 1031]], [[372, 944], [830, 960], [850, 978], [1198, 987], [1565, 998]], [[332, 1024], [735, 1037], [960, 1043], [980, 1056], [1548, 1072]], [[205, 1037], [260, 1067], [513, 1083], [930, 1096], [1322, 1106]], [[220, 1126], [530, 1132], [560, 1112], [590, 1115], [620, 1135], [1048, 1145], [1345, 1155], [1370, 1137], [1420, 1140], [1450, 1163], [1590, 1163], [1625, 1130], [1625, 960]], [[180, 1190], [597, 1199], [845, 1196], [1000, 1212], [1437, 1226]], [[343, 1236], [758, 1245], [1165, 1258], [1582, 1260]], [[711, 1295], [927, 1298]], [[237, 1331], [661, 1338], [1067, 1351], [1475, 1365]]];
  const pads = [[190, 962], [632, 992], [768, 990], [1040, 1018], [1445, 1031], [372, 944], [1198, 987], [1565, 998], [332, 1024], [735, 1037], [890, 1041], [1147, 1060], [1548, 1072], [205, 1037], [513, 1083], [930, 1096], [1322, 1106], [220, 1126], [645, 1133], [1048, 1145], [1450, 1163], [180, 1190], [597, 1199], [845, 1196], [1000, 1212], [1437, 1226], [343, 1236], [758, 1245], [1165, 1258], [1582, 1260], [711, 1295], [927, 1298], [237, 1331], [661, 1338], [1067, 1351], [1475, 1365]];
  S.four.back = [...lines.map(line), ...pads.flatMap(q => [dot(...p(...q), .62, '#8d8583'), dot(...p(...q), .3, '#5f5a5a')]), ...[[565, 1157], [1403, 1178]].map(q => dot(...p(...q), .55, '#eceae8')), ...silk('5461BL02-N', 41.7, 3.6, .8, 0, { c: '#77706e', w: .12 }), ...silk('FK', 45, 6.9, .8, 0, { c: '#77706e', w: .12 })];
  S.four.side = [typed('5461AS-1', 15.2, 5.6, 2.8, 13.4, { c: '#1b1c1e' }), typed('616', 31.6, 5.6, 2.2, 4, { c: '#1b1c1e' })];
}
const segTop = k => R(0, 0, k.w, SEG.h, SEG.body, .3, OL) + R(.35, .35, k.w - .7, SEG.h - .7, SEG.face, .15) + marksF(k.face);
ART.seg4 = [50.3, 19, () => segTop(SEG.four)]; ART.seg1 = [12.6, 19, () => segTop(SEG.one)];
const segPins = (k, names, one) => names.map((name, i) => {
  const shared = /^\d|^All/.test(name), [x, y] = k.legs[i], dotly = name == 'DP';
  return { n: i + 1, name, role: shared ? one ? 'Shared leg' : `Digit ${name[0]}` : dotly ? 'The dot' : `Bar ${name}`, g: shared ? 'gnd' : 'sig', x, y, side: y > 10 ? 'b' : 't',
    say: shared ? `${one ? 'All bars end here.' : `All bars of digit ${name[0]} end here, counted from the left.`} On the maker’s sheet this leg goes to minus. Shops mix up the types, so test it first.` : `${dotly ? 'It lights the dot' : `It lights ${{ A: 'the bar at the top', B: 'the bar at the right, above', C: 'the bar at the right, below', D: 'the bar at the bottom', E: 'the bar at the left, below', F: 'the bar at the left, above', G: 'the bar in the middle' }[name]}`}${one ? '' : ' of each digit that is on'}. It needs a [[resistor]].` };
});
PINS.seg4 = segPins(SEG.four, ['E', 'D', 'DP', 'C', 'G', '4', 'B', '3', '2', 'F', 'A', '1'], 0);
PINS.seg1 = segPins(SEG.one, ['E', 'D', 'All', 'C', 'DP', 'B', 'A', 'All', 'F', 'G'], 1);

// ---- Slide switches. Suntan sheet of the SS12F15: 19.7 mm long, holes 15 mm apart, legs 3 mm apart. The IC205 has the same case without the ears. The photos show five ridges on the lever and a brown plate below.
export const SLIDER = { pitch: 3, legs: .8,
  ears: { l: 10.5, w: 5.6, h: 5.1, ear: 4.5, full: 19.7, holes: 15, hole: 1.25, lever: 4, metal: '#c3c7ca' }, bare: { l: 10.5, w: 5.4, h: 4.4, lever: 5, metal: '#232527' } };
const sliderTop = k => { // Seen from above, with the lever at the left end of its way
  const s = SLIDER[k], x = n2(-s.l / 2), y = n2(-s.w / 2), dark = k == 'bare';
  return (s.full ? `<path fill-rule="evenodd" d="M${-s.full / 2 + .8} ${-s.ear / 2}H${s.full / 2 - .8}Q${s.full / 2} ${-s.ear / 2} ${s.full / 2} ${-s.ear / 2 + .8}V${s.ear / 2 - .8}Q${s.full / 2} ${s.ear / 2} ${s.full / 2 - .8} ${s.ear / 2}H${-s.full / 2 + .8}Q${-s.full / 2} ${s.ear / 2} ${-s.full / 2} ${s.ear / 2 - .8}V${-s.ear / 2 + .8}Q${-s.full / 2} ${-s.ear / 2} ${-s.full / 2 + .8} ${-s.ear / 2}Z${[-1, 1].map(q => `M${q * s.holes / 2 - s.hole} 0a${s.hole} ${s.hole} 0 1 0 ${2 * s.hole} 0a${s.hole} ${s.hole} 0 1 0 ${-2 * s.hole} 0Z`).join('')}" fill="url(#mt)" class="ol"/>` : '')
    + R(x, y, s.l, s.w, dark ? '#2c2f32' : 'url(#mt)', .3, OL) + R(-3.2, -1.55, 6.4, 3.1, '#6b3a22', .3, OL) + R(-3.1, -1.45, 5, 2.9, '#17181a', .2) + R(-3.1, -1.5, 3, 3, '#26282b', .25, OL) + seq(5, i => R(-2.85 + i * .55, -1.4, .28, 2.8, '#4a4e53', .1));
};
ART['switch-ss12'] = [19.7, 6, () => `<g transform="translate(9.85 3)">${sliderTop('ears')}</g>`]; ART['switch-slide'] = [10.5, 6, () => `<g transform="translate(5.25 3)">${sliderTop('bare')}</g>`];
for (const [id, x, y] of [['switch-ss12', 9.85, 3], ['switch-slide', 5.25, 3]]) PINS[id] = [['Outer', 'One end'], ['Middle', 'Always used'], ['Outer', 'Other end']].map(([name, role], i) => ({ n: i + 1, name, role, g: i == 1 ? 'pow' : 'sig', x: x + (i - 1) * SLIDER.pitch, y, side: 'b', say: i == 1 ? 'It connects to one of the two outer legs. The lever decides which one.' : 'It touches the middle leg only when the lever is at one of the two ends. Test with your meter which end that is. You need only one of the two outer legs.' }));

// ---- Caps for knobs. The shop gives width × height, and a calculation from the photos agrees. n: grooves around the side. side, top: colours.
export const KNOBCAP = {
  black: { d: 17, h: 17, n: 18, rim: 1, side: '#1d1f22', top: '#1b1c1f', ring: '#565a5e', line: '#d9dcde', shine: '#d9dcde', foot: 0 }, gold: { d: 10, h: 15, n: 0, rim: .45, side: '#c98a2b', top: '#d99b35', ring: '#a5691a', line: '#ffe2a0', shine: '#f3c25c', foot: 0 },
  silver: { d: 15, h: 17, n: 18, rim: .75, side: '#c9cccf', top: '#c6c9cc', ring: '#7b8084', line: '#54585c', shine: '#eef0f1', foot: 1.4 },
  screw: { d: 16.5, h: 16, n: 10, side: '#55595e', top: '#2f9a49', line: '#f1f3f1' },
};
export const knobMarks = k => { // The top, with its middle at 0, 0: fine round lines, and light that falls in two wide rays
  const o = KNOBCAP[k], r = o.d / 2 - o.rim, a = Math.PI / 180, fan = (from, to, c) => area(`M0 0L${n2(r * Math.cos(from * a))} ${n2(r * Math.sin(from * a))}A${n2(r)} ${n2(r)} 0 0 1 ${n2(r * Math.cos(to * a))} ${n2(r * Math.sin(to * a))}Z`, c), light = { black: '#ffffff12', gold: '#fff2', silver: '#ffffff3d' }[k];
  return [dot(0, 0, n2(r), o.top), ...[0, 180].flatMap(q => [fan(q - 30, q + 30, light), fan(q - 20, q + 20, light), fan(q - 10, q + 10, light)]), ...Array.from({ length: Math.floor(r / .31) }, (_, i) => { const q = n2(.3 + i * .31); return trace(`M${-q} 0A${q} ${q} 0 1 0 ${q} 0A${q} ${q} 0 1 0 ${-q} 0`, o.ring, .07); }), trace(`M0 ${n2(-r * .48)}V${n2(-r + .1)}`, o.line, .42), trace(`M.27 ${n2(-r * .48)}V${n2(-r + .1)}`, '#0006', .12)];
};
export const gearLine = (n, r, cut, wide, off = 0) => Array.from({ length: n }, (_, i) => { const a = (i + off) * 2 * Math.PI / n, w = wide / r, p = (q, t) => [q * Math.sin(t), -q * Math.cos(t)]; return [...[6, 5, 4, 3, 2, 1, 0].map(k => p(r, a - w - (2 * Math.PI / n - 2 * w) * k / 6)), p(r - cut, a - w * .6), p(r - cut, a + w * .6)]; }).flat(); // A round shape with n grooves. off .5: the first groove is half a step farther
export const knobTop = (k, mid) => { const o = KNOBCAP[k], r = o.d / 2, out = k == 'screw' ? `M${gearLine(o.n, r, .55, .42, .5).map(p => p.map(n2).join(' ')).join('L')}Z` : '';
  return `<g transform="translate(${mid ? 0 : r} ${mid ? 0 : r})">${out ? `<path d="${out}" fill="${o.side}" ${OL}/>` : C(0, 0, r, o.side, OL)}${k == 'screw' ? C(0, 0, 7.15, '#6a6f75') + C(0, 0, 6.7, o.top, OL) + L('M0 -.8V-5.6', o.line, .95, 'style="stroke-linecap:butt"') : C(0, 0, r - .15, o.shine) + marksF(knobMarks(k))}</g>`; };
for (const [id, k] of [['kcap-black', 'black'], ['kcap-gold', 'gold'], ['kcap-silver', 'silver'], ['kcap', 'screw']]) ART[id] = [KNOBCAP[k].d, KNOBCAP[k].d, () => knobTop(k)];

// ---- Holder for six AA batteries. A shop gives 92 × 57 × 16 mm. The photo gave the springs, the brass contacts, the marks and the wires.
export const HOLD6 = { w: 92, h: 57, t: 16, wall: 1.6, floor: 1.6, slot: 14.7, x: i => 1.9 + (i + .5) * 14.7, spring: i => i % 2 == 0, holes: [0, 5], // In the first space, the spring is at the back. Then they change places.
  wires: [['#c4201a', 'Red', [[85.6, 1], [84, -7], [76, -17], [62, -23], [47, -21], [33, -19], [20, -23], [10, -31]]], ['#1b1d1f', 'Black', [[82.8, 1], [80, -6], [70, -14], [57, -17], [42, -14], [28, -13], [14, -17], [3, -22]]]] };
{
  const c = '#4a4e52', w = .22, H6 = HOLD6, l = []; for (let i = 0; i < 6; i++) { const x = H6.x(i), up = H6.spring(i), py = up ? 45 : 12, bat = up ? 32 : 25;
    l.push(trace(`M${n2(x - 1.7)} ${py}a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0M${n2(x - .9)} ${py}h1.8M${n2(x)} ${py - .9}v1.8`, c, w));
    if (i % 5) l.push(trace(`M${n2(x - 3.6)} ${bat - 8}h7.2v16h-7.2Z${up ? `M${n2(x - 1.4)} ${bat + 8}v1.6h2.8v-1.6` : `M${n2(x - 1.4)} ${bat - 8}v-1.6h2.8v1.6`}`, c, w), ...(i == 2 || i == 3 ? [trace(`M${n2(x)} ${bat - 5}L${n2(x + 2.4)} ${bat}L${n2(x)} ${bat + 5}L${n2(x - 2.4)} ${bat}Z`, c, w)] : silk('1.5V', x + .7, bat, 1.7, -90, { c, w }))); }
  l.push(...silk('SIZE AA', H6.x(3) + 5.2, 28.5, 1.4, -90, { c, w: .2 })); H6.marks = l;
}
ART.aa6 = [92, 90, () => {
  const H6 = HOLD6, soft = l => `M${l[0].join(' ')}` + l.slice(1, -1).map((p, i) => `Q${p.join(' ')} ${(i < l.length - 3 ? [(p[0] + l[i + 2][0]) / 2, (p[1] + l[i + 2][1]) / 2] : l.at(-1)).map(n2).join(' ')}`).join(''), black = '#26282b';
  let s = H6.wires.map(([c, , l]) => { const [a, b] = l.at(-1); return L(`M${a} ${b}l-3 -2`, '#c9ccce', .7) + L(soft(l), '#0004', 1.9) + L(soft(l), c, 1.6); }).join('') + R(0, 0, 92, 57, black, 1, OL) + R(1.6, 1.6, 88.8, 53.8, '#1b1c1e', .5);
  s += marksF(H6.marks) + H6.holes.map(i => C(H6.x(i), 28.5, 1.6, 'var(--floor,#ccc)', OL)).join('') + seq(5, i => `<path d="M${n2(H6.x(i) + 6.8)} 1.6h1.1V55.4h-1.1Z" fill="#34373b" class="ol"/>`) + R(0, 0, 1.9, 57, '#34373b', .5, OL) + R(90.1, 0, 1.9, 57, '#34373b', .5, OL);
  s += seq(6, i => { const x = H6.x(i), up = H6.spring(i), zig = y => L(`M${n2(x - 4)} ${y}` + seq(5, k => `L${n2(x + (k % 2 ? -1 : 1) * (4 - k * .35))} ${n2(y + (up ? 1 : -1) * (1 + k * 1.7))}`), '#b9bdc0', .65); const brass = y => R(x - 2.5, y - .45, 5, .9, '#c99a35', .4, OL) + R(x - 1.2, y - (up ? 1.1 : -.1), 2.4, 1, '#e0b85c', .4); return up ? zig(2) + brass(54.8) : zig(55) + brass(2.2); });
  return `<g transform="translate(0 33)">${s}</g>`;
}];
PINS.aa6 = [['Red', 'Usually plus', 'pow', 'It comes from the plus end of the last battery. Measure it with your meter before you connect it: with six new batteries, it shows about 9 V.'], ['Black', 'Usually minus', 'gnd', 'It comes from the minus end of the first battery. It goes to [[ground]].']].map(([name, role, g, say], i) => { const [x, y] = HOLD6.wires[i][2].at(-1); return { n: i + 1, name, role, g, say, x: x - 2, y: y + 32, side: 'l' }; });

// ---- Boards for solder with holes. The size is in the name, and the holes are 2.54 mm apart. The shop photos gave the number of holes, the colour and the long pads at the short ends.
export const HOLED = {
  '5x5': { w: 50, h: 50, c: 16, r: 18, corner: 1.8, both: 1, ends: 1 }, '4x6': { w: 60, h: 40, c: 20, r: 14, corner: 1.9, both: 1, ends: 1 }, '5x10': { w: 100, h: 50, c: 38, r: 18, brown: 1 },
};
for (const k in HOLED) { const b = HOLED[k]; b.x = c => b.w / 2 + (c - (b.c - 1) / 2) * PITCH; b.y = r => b.h / 2 + (r - (b.r - 1) / 2) * PITCH; b.at = Array.from({ length: b.c * b.r }, (_, i) => [b.x(i % b.c), b.y(i / b.c | 0), i % b.c, i / b.c | 0]); b.bolts = b.brown ? [[2, b.h - 1.7], [b.w - 1.7, 1.7]] : [[b.corner, b.corner], [b.w - b.corner, b.corner], [b.corner, b.h - b.corner], [b.w - b.corner, b.h - b.corner]]; }

// ---- Turning knob, 10 kΩ. KLS sheet of the WH148: 17 mm wide, 9.2 mm behind the thread, thread M7, shaft 6 mm, legs 5 mm apart. It lies on its back here, with the shaft up.
export const POT = { r: 8.5, plate: 15, back: 7.3, front: 9.2, thread: 6.2, l: 15, cut: 7, legs: 5, leg: 16.5, base: 11.6, side: 7.8 };
ART.pot10k = [17, 25, () => `<g transform="translate(8.5 8.5)">` + seq(3, i => R(-.5 + (i - 1) * 5, 11, 1, 5.5, 'url(#mh)', .3, OL) + R(-1.15 + (i - 1) * 5, 10.6, 2.3, 1.7, '#c9ccce', .1)) + `<path d="M-7.5 11.6V3.9A8.5 8.5 0 1 1 7.5 3.9V11.6Z" fill="#d98a2b" class="ol"/>` + seq(3, i => C((i - 1) * 5, 8.5, 1.5, 'url(#can)', OL) + C((i - 1) * 5, 8.5, .6, '#6b7075')) + `<path d="M-5.5 -5.6H5.5L7.6 -2.4V2.4L5.5 5.6H-5.5L-7.6 2.4V-2.4Z" fill="url(#mt)" class="ol"/>` + R(-8.2, -1.4, 1.2, 2.8, '#c9ccce', .2, OL) + C(0, 0, 3.5, '#b9bdc0', OL) + C(0, 0, 3, 'url(#can)', OL) + `<g transform="rotate(-60)">${R(-3, -.5, 6, 1, '#565c61')}</g>` + marksF(silk('B10K', 0, -6.6, 1.1, 0, { c: '#f3e3c8' })) + '</g>'];
PINS.pot10k = [['1', 'One end', 'gnd', 'One end of the path inside. Connect it to [[ground]].'], ['2', 'The answer', 'sig', 'It gives a value between the two ends. Connect it to a pin that can measure.'], ['3', 'Other end', 'pow', 'The other end of the path inside. Connect it to the plus of your board. If the knob counts the wrong way, change places with leg 1.']].map(([name, role, g, say], i) => ({ n: i + 1, name, role, g, say, x: 8.5 + (i - 1) * 5, y: 24.4, side: 'b' }));

// ---- Small arm motor SG90. Luxorparts sheet: 22.8 × 12.4 × 26.7 mm with the round top, and 32 mm over the two ears. x 0 is the left side of the body, and y 0 the bottom.
export const SG = { w: 22.8, d: 12.4, body: 22.7, top: 26.7, ears: 32, ear: 15.6, earT: 2.5, shaft: 6.2, blue: '#1c3fc4', cable: ['#6b3a1e', '#c4201a', '#e38a17'] };
ART.servo = [50, 13, () => `<g transform="translate(22.4 .3)">` + SG.cable.map((c, i) => L(`M0 ${n2(4.4 + i * 1.3)}C-8 ${n2(4.4 + i * 1.3)} -10 ${n2(5.4 + i * 1.3)} -20 ${n2(5.4 + i * 1.3)}`, c, 1.25)).join('') + `<path fill-rule="evenodd" d="M-4.6 0H27.4V12.4H-4.6V7.2H-3.9A1.2 1.2 0 1 0 -3.9 5.2H-4.6Z" fill="#2b50d6" class="ol"/>` + C(24.9, 6.2, 1.2, 'var(--floor,#ccc)', OL) + C(24.9, 2.2, .45, '#1a2f8c') + C(-2.1, 2.2, .45, '#1a2f8c') + R(0, 0, 22.8, 12.4, '#2f58e0', .4, OL) + C(6.2, 6.2, 6.1, '#3f68ee', OL) + C(12.4, 6.2, 2.7, '#3f68ee', OL) + C(12.4, 6.2, .8, '#23399b') + C(6.2, 6.2, 2.3, '#f3f3f0', OL) + C(6.2, 6.2, .9, '#8d9398') + marksF(silk('TOWER PRO', 18.6, 6.7, .8, -90, { c: '#7f9bff', l: 7, w: .12 })) + '</g>'];
PINS.servo = [['Brown', 'Ground', 'gnd', 'It goes to minus, called [[ground]]. Connect it first.'], ['Red', 'Power in', 'pow', 'It needs about 5 V. When the motor starts, it takes more electricity than a pin can give.'], ['Orange', 'Your program', 'sig', 'Your program tells the motor here where to go. On some motors, this wire is yellow.']].map(([name, role, g, say], i) => ({ n: i + 1, name, role, g, say, x: 2.6, y: 5.7 + i * 1.3, side: 'l' }));

// ---- Step motor 28BYJ-48. Its sheet: 28 mm wide, 19 mm high, the shaft 8 mm from the middle, and two holes 35 mm apart. It lies on its back here, with the shaft up.
export const BYJ = { r: 14, h: 19, shaft: 8, holes: 35, hole: 2.1, ear: 3.5, box: 14.6, out: 17, boss: 4.5, cable: [['#2a5fc4', 'Blue'], ['#e58fb0', 'Pink'], ['#edbd1c', 'Yellow'], ['#e2701c', 'Orange'], ['#c4201a', 'Red']] };
ART.stepper = [42, 52, () => `<g transform="translate(21 14.5)">` + BYJ.cable.map(([c], i) => L(`M${n2((i - 2) * 1.7)} 15C${n2((i - 2) * 1.7)} 22 ${n2(3 + (i - 2) * 1.5)} 24 ${n2(2 + (i - 2) * 1.45)} 32`, c, 1.35)).join('') + R(-4.6, 31, 12.8, 5.8, '#f2f1ec', .3, OL) + seq(5, i => R(-1.4 + i * 2.5 - 2.2, 32.6, 1.2, 2, '#b9b7ae', .1)) + R(-7.3, 6, 14.6, 11, '#2f7fd0', .6, OL) + `<path fill-rule="evenodd" d="M-17.5 -3.5H17.5A3.5 3.5 0 0 1 17.5 3.5H-17.5A3.5 3.5 0 0 1 -17.5 -3.5ZM-19.6 0a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0ZM15.4 0a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0Z" fill="url(#mt)" class="ol"/>` + C(0, 0, 14, 'url(#can)', OL) + C(0, -8, 4.5, '#c3c7ca', OL) + `<path d="M-2 -6.5A2.5 2.5 0 0 0 2 -6.5V-9.5A2.5 2.5 0 0 0 -2 -9.5Z" transform="rotate(90 0 -8)" fill="#c99a45" class="ol"/>` + [[4.5, 1], [-5, 3.4], [0, 0]].map(p => C(...p, .5, '#8f959a')).join('') + '</g>'];
PINS.stepper = BYJ.cable.map(([, name], i) => ({ n: i + 1, name, role: i == 4 ? 'Shared, 5 V' : 'One magnet', g: i == 4 ? 'pow' : 'sig', x: 21 + [-3.6, -1.1, 1.4, 3.9, 6.4][i], y: 49.6, side: 'b', say: i == 4 ? 'All four magnets inside share this wire. It gets 5 V from the driver board. Push the white plug into the driver board, and all five wires are right.' : 'It turns on one of the four magnets inside. The driver board does this for you. Push the white plug into the driver board, and all five wires are right.' }));

// ---- Flat keypad with 16 keys. Parallax sheet: 69 × 76 mm, and a flat cable that is 20 mm wide and 88 mm long, with 8 contacts.
export const KEYS = { w: 69, h: 76, cable: 20, l: 88, pitch: 2.54, step: 15.2, size: [11.6, 10.6], all: '123A456B789C*0#D', blue: '#2f8f98', red: '#cf4a42', at: i => [11.7 + (i % 4) * 15.2, 13.6 + (i / 4 | 0) * 16.3] };
KEYS.marks = [trace('M5 2.6H64Q66.4 2.6 66.4 5V71Q66.4 73.4 64 73.4H5Q2.6 73.4 2.6 71V5Q2.6 2.6 5 2.6Z', '#e9ebe9', .5), ...[...KEYS.all].flatMap((t, i) => { const [x, y] = KEYS.at(i), [a, b] = KEYS.size, wide = { '*': 2.6, '#': 3.4 }[t] || 3.4; return [area(`M${-a / 2 + 1} ${-b / 2}H${a / 2 - 1}Q${a / 2} ${-b / 2} ${a / 2} ${-b / 2 + 1}V${b / 2 - 1}Q${a / 2} ${b / 2} ${a / 2 - 1} ${b / 2}H${-a / 2 + 1}Q${-a / 2} ${b / 2} ${-a / 2} ${b / 2 - 1}V${-b / 2 + 1}Q${-a / 2} ${-b / 2} ${-a / 2 + 1} ${-b / 2}Z`, /\d/.test(t) ? KEYS.blue : KEYS.red, x, y), trace(`M${-a / 2 + 1} ${-b / 2}H${a / 2 - 1}Q${a / 2} ${-b / 2} ${a / 2} ${-b / 2 + 1}V${b / 2 - 1}Q${a / 2} ${b / 2} ${a / 2 - 1} ${b / 2}H${-a / 2 + 1}Q${-a / 2} ${b / 2} ${-a / 2} ${b / 2 - 1}V${-b / 2 + 1}Q${-a / 2} ${-b / 2} ${-a / 2 + 1} ${-b / 2}Z`, '#e9ebe9', .4)].map((o, j) => j ? { ...o, x, y } : o).concat(typed(t, x - wide / 2, t == '*' ? y + 3.6 : y + 2.1, t == '*' ? 7.5 : 6, wide, { c: '#f7f9f8' })); })];
ART.keypad = [69, 176, () => R(24.5, 70, 20, 92, '#e6e6e1', .2, OL) + seq(8, i => L(`M${n2(34.5 + (i - 3.5) * 2.4)} 76V162`, '#b9bcb8', .9)) + R(23.6, 160, 21.8, 15, '#1d1f21', .4, OL) + seq(8, i => C(34.5 + (i - 3.5) * 2.54, 170.5, .75, '#c9ccce')) + R(0, 0, 69, 76, '#26292b', 3, OL) + marksF(KEYS.marks), [0, 0, 69, 76]];

// ---- Small remote control. The Adafruit page of the same remote gives 40 × 86 × 7 mm. The photo that the owner confirmed gave the 21 buttons and their order.
export const REMOTE = { w: 40, h: 86, t: 7, face: [2, 2, 36, 82], x: [9.6, 20, 30.4], y: [10.2, 20.2, 30.2, 40.2, 50.4, 61.2, 72] };
{
  const Q = REMOTE, [a, b, c] = Q.x, W = '#f4f5f4', K = '#1b1c1e', red = '#d8402a', blue = '#3f6fd6', r = 4.15, ring = (x, y, col, line) => [dot(x, y, r, col), trace(`M${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}`, line, .25)], t = (s, x, y, h, l, col) => typed(s, x - l / 2, y + h * .36, h, l, { c: col, wt: 700 });
  const tri = (x, y, turn) => ({ d: 'M0 -1.9L1.9 1.3H-1.9Z', x, y, s: 1, r: turn, c: W, w: 0 }), [y1, y2, y3, y4, y5, y6, y7] = Q.y;
  Q.keys = [[a, y1], [b, y1], [c, y1], [a, y2], [b, y2], [c, y2], [a, y3], [b, y3], [c, y3], [a, y4], [b, y4], [c, y4], [a, y5], [b, y5], [c, y5], [a, y6], [b, y6], [c, y6], [a, y7], [b, y7], [c, y7]];
  Q.marks = [area(`M${b - 5.1} ${y2 - 5}H${b + 5.1}V${y3 - 5.1}H${c + 5}V${y3 + 5.1}H${b + 5.1}V${y4 + 5}H${b - 5.1}V${y3 + 5.1}H${a - 5}V${y3 - 5.1}H${b - 5.1}Z`, W),
    ...ring(a, y1, red, '#f0b6ab'), ...ring(b, y1, red, '#f0b6ab'), ...ring(c, y1, red, '#f0b6ab'), t('VOL−', a, y1, 2, 5.4, W), area('M-1.9 -1.4L.4 0L-1.9 1.4ZM.8 -1.4H1.4V1.4H.8ZM1.9 -1.4H2.5V1.4H1.9Z', W, b, y1), t('VOL+', c, y1, 2, 5.4, W),
    ...ring(a, y2, K, '#c9ccce'), t('SETUP', a, y2, 1.9, 6, W), ...ring(b, y2, blue, '#c9d6f4'), tri(b, y2, 0), ...ring(c, y2, K, '#c9ccce'), t('STOP/', c, y2 - 1, 1.8, 5, W), t('MODE', c, y2 + 1.1, 1.8, 5, W),
    ...ring(a, y3, blue, '#c9d6f4'), tri(a, y3, -90), ...ring(b, y3, K, '#c9ccce'), t('ENTER', b, y3 - 1, 1.6, 5.2, W), t('SAVE', b, y3 + 1, 1.6, 4.2, W), ...ring(c, y3, blue, '#c9d6f4'), tri(c, y3, 90),
    ...ring(a, y4, W, '#c9ccce'), t('0', a, y4 - 1.1, 2.6, 1.4, K), t('10+', a, y4 + 1.4, 2.4, 3.9, K), ...ring(b, y4, blue, '#c9d6f4'), tri(b, y4, 180), ...ring(c, y4, K, '#c9ccce'), trace(`M${c - 1.6} ${y4 + .5}H${c + 1.2}Q${c + 2.1} ${y4 + .5} ${c + 2.1} ${y4 - .4}Q${c + 2.1} ${y4 - 1.3} ${c + 1.2} ${y4 - 1.3}H${c}M${c - .7} ${y4 - .4}L${c - 1.7} ${y4 + .5}L${c - .7} ${y4 + 1.4}`, W, .5),
    ...Array.from({ length: 9 }, (_, i) => [Q.x[i % 3], Q.y[4 + (i / 3 | 0)]]).flatMap(([x, y], i) => [...ring(x, y, W, '#c9ccce'), t(String(i + 1), x, y, 4.2, 2.2, K)])];
}
ART['ir-remote'] = [40, 86, () => R(0, 0, 40, 86, '#2e3135', 5, OL) + R(...REMOTE.face, '#141517', 3.6, 'stroke="#5a5e63" stroke-width=".25"') + marksF(REMOTE.marks)];

// ---- Tilt switch SW-520D. XKB sheet of the same type: 5.2 mm thick, 12.5 mm long, with two gold legs of 0.6 mm that are 2.4 mm apart and 12 mm long.
export const TILT = { d: 5.2, l: 12.5, legs: 2.4, leg: 12, wire: .6 }; TILT.words = [typed('SW-520D', 1.2, 3.15, 1.75, 8.2, { c: '#dfe1e0', wt: 700 })];
ART.tilt = [24.5, 5.2, () => L('M12 1.4H24.2M12 3.8H24.2', '#a8802e', .8) + L('M12 1.4H24.2M12 3.8H24.2', '#e0b85c', .55) + R(0, 0, 12.5, 5.2, '#1c1d1f', .5, OL) + R(0, .25, .5, 4.7, '#c9a24c', .2) + marksF(TILT.words) + R(.6, .5, 11.4, .7, '#fff', .3, 'opacity=".14"')];
PINS.tilt = [['Leg', 'Either way'], ['Leg', 'Either way']].map(([name, role], i) => ({ n: i + 1, name, role, g: 'sig', x: 23.4, y: 1.4 + i * 2.4, side: 'r', say: 'The two legs are the same, so you can turn the part around. While the legs point down, the small balls connect them.' }));

// ---- Holder for a CR2032 battery. A shop page of the same type: 23 mm wide, 27.6 mm with the end piece, 7.6 mm high, and two legs that are 20 mm apart. The photo that the owner confirmed gave the inside.
export const COIN = { r: 11.5, l: 27.6, h: 7.6, legs: 20, inner: 10.1, x: 16.1, lead: .7 }; // x: the middle of the round part. The end piece is at the left.
ART.coin = [27.6, 23, () => `<g transform="translate(0 11.5)">` + `<path d="M0 -4.6H5L6.4 -6.1A11.5 11.5 0 1 1 6.4 6.1L5 4.6H0Z" fill="#26282b" class="ol"/>` + C(16.1, 0, 10.1, '#1a1b1d', OL) + R(1.4, -3.2, 6.6, 6.4, '#1a1b1d', .3) + R(3.6, -2.4, 1.1, 4.8, '#d9dcde', .2, OL) + R(4.6, -2.1, 2.6, 1.3, '#c3c7ca', .2) + R(4.6, .8, 2.6, 1.3, '#c3c7ca', .2) + R(10.6, -3.4, 13.4, 6.8, '#101112', .3) + `<path d="M23.4 -1.9H20.6C17 -1.9 14.6 -1.6 11.6 -2.1L11.4 -.7C14.6 -.3 17.6 -.5 20.2 -.5V.5C17.6 .5 14.6 .3 11.4 .7L11.6 2.1C14.6 1.6 17 1.9 20.6 1.9H23.4Z" fill="url(#mt)" class="ol"/>` + [[12.2, -7.4], [20.6, -6.6], [18.9, 7.4], [10, 6]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="1.25" fill="none" stroke="#3a3d40" stroke-width=".2"/>`).join('') + '</g>'];
PINS.coin = [['+', 'Plus', 'pow', 'The clip at the side touches the plus side of the battery. The side with the plus sign must be up.'], ['−', 'Minus', 'gnd', 'The spring at the bottom touches the minus side of the battery. It goes to [[ground]].']].map(([name, role, g, say], i) => ({ n: i + 1, name, role, g, say, x: 3.6 + i * 20, y: 11.5, side: i ? 'r' : 'l' }));

// The boards with holes, from above
for (const k in HOLED) ART['perf-' + k] = [HOLED[k].w, HOLED[k].h, () => {
  const b = HOLED[k], base = b.brown ? '#b8702a' : '#1c7a58', metal = b.brown ? '#c98a45' : '#cdd0d1', disc = (r, l) => l.map(([x, y]) => `M${n2(x - r)} ${n2(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join('');
  return R(0, 0, b.w, b.h, base, .6, OL) + (b.brown ? '' : `<path d="${disc(.88, b.at)}" fill="${metal}"/>`) + (b.ends ? [0, 1].flatMap(e => Array.from({ length: b.r - 2 }, (_, r) => R(e ? b.w - 2.9 : .9, b.y(r + 1) - .75, 2, 1.5, metal, .72))).join('') : '') + `<path d="${disc(b.brown ? .5 : .46, b.at)}" fill="${b.brown ? '#3b2210' : '#1c2b26'}"/>` + b.bolts.map(p => C(...p, b.brown ? .9 : 1.05, 'var(--floor,#ccc)', OL)).join('') + (b.brown ? marksF(typedBoard) : '');
}];
export const typedBoard = silk('MADE IN CHINA MARXLOW MX510', 48, 2, .95, 0, { c: '#4a2a12', w: .11, l: 25.6 });
