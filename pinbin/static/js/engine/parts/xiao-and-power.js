// Parts that are copied from photos of the real thing. Every place is measured on a photo and is in millimetres.
// The flat drawings are here. The 3D models in ../models/xiao-and-power.js use the same numbers. Before a part comes here, read "How a model is made" in docs/DESIGN.md.
import { ART, C, L, R, area, boxed, marksF, n2, seq, silk, trace, typed, wordmark } from '../drawing.js';
import { PINS } from '../core.js';

// ---- XIAO ESP32-S3, with the USB socket at the top. Two photos of the owner's own board: 38.1 pixels are 1 mm. The board is 17.8 × 21 mm on the maker's page.
export const XIAO = { w: 17.8, h: 21, up: 2, pinX: [1.28, 16.52], pinY: i => 2.88 + i * 2.54, x: p => (p - 90) / 38.1, y: p => (p - 157) / 38.1, bx: p => (p - 73) / 38.1, by: p => (p - 163) / 38.1 };
{
  const { x, y, bx, by } = XIAO, gilt = '#dcb877';
  // The name of the maker is made of round lines
  const G = { s: ['M.74 .2C.64 -.02 .1 -.04 .1 .27C.1 .56 .76 .42 .76 .73C.76 1.05 .18 1.03 .06 .8', .98], e: ['M.09 .52H.93A.43 .47 0 1 0 .78 .87', 1.14], d: ['M.92 .5A.42 .48 0 1 0 .08 .5A.42 .48 0 1 0 .92 .5M.93 -.45V1', 1.22], t: ['M.26 -.3V.7Q.26 1 .58 1M.02 .03H.58', .76], u: ['M.1 0V.55Q.1 1 .5 1Q.9 1 .9 .55V0M.9 .5V1', 1.18], i: ['M.1 0V1M.1 -.38V-.36', .4], o: ['M.92 .5A.42 .48 0 1 0 .08 .5A.42 .48 0 1 0 .92 .5', .98], ' ': ['', .42] };
  const logo = (...a) => wordmark(G, 'seeed studio', ...a);
  const J = '#17181a';
  XIAO.shield = [x(176), y(408), 13.1, 10.95]; XIAO.label = [x(196), y(421), 12.25, 10.2];
  XIAO.words = [ // On the white label
    ...logo(x(425), y(500), 10.9, J, .23), typed('Model:XIAO-ESP32-S3', x(220), y(551), .8, 9), typed('FCC ID:Z4T-XIAOESP32S3', x(220), y(590), .8, 10.8),
    trace(`M${x(334)} ${y(622)}A1.12 1.12 0 1 0 ${x(338)} ${y(664)}`, J, .19), trace(`M${x(268)} ${y(645)}L${x(300)} ${y(630)}L${x(292)} ${y(646)}L${x(334)} ${y(630)}M${x(276)} ${y(658)}H${x(320)}M${x(284)} ${y(668)}H${x(312)}M${x(298)} ${y(660)}V${y(684)}`, J, .17),
    boxed(x(352), y(637), .8, .8, J, .08), typed('R', x(357), y(662), .75, .55, { wt: 700 }), typed('217-230892', x(386), y(662), .82, 4.5),
    trace(`M${x(265)} ${y(787)}V${y(715)}H${x(300)}M${x(265)} ${y(750)}H${x(292)}`, J, .24), trace(`M${x(354)} ${y(720)}A.98 .98 0 1 0 ${x(354)} ${y(780)}M${x(345)} ${y(734)}A.55 .55 0 1 0 ${x(345)} ${y(766)}`, J, .24),
    trace(`M${x(498)} ${y(713)}A.97 .97 0 0 0 ${x(498)} ${y(785)}M${x(553)} ${y(713)}A.97 .97 0 0 0 ${x(553)} ${y(785)}M${x(518)} ${y(749)}H${x(546)}`, J, .24),
  ];
  XIAO.front = [ // On the black board
    ...silk('R', x(128), y(212), .82, 0, { w: .13 }), ...silk('B', x(711), y(212), .82, 0, { w: .13 }), boxed(x(170), y(279), 1.65, .95, '#c9d3dc', .08), boxed(x(620), y(279), 1.65, .95, '#c9d3dc', .08),
    trace(`M${x(366)} ${y(862)}V${y(920)}M${x(653)} ${y(862)}V${y(920)}`, '#9fb4c4', .08), area('M.22 0A.22 .22 0 1 1 -.22 0A.22 .22 0 1 1 .22 0Z', '#e6ebee', x(352), y(932)), trace(`M${x(113)} ${y(790)}V${y(803)}`, '#9fb4c4', .1),
  ];
  XIAO.camera = [y(847), y(936)].flatMap(v => Array.from({ length: 15 }, (_, i) => [x(384) + i * .478, v])); // Thirty empty places for a second board
  // What the eye sees on the board: x, y, width, depth, height, kind
  XIAO.usb = [x(256), -XIAO.up, 8.94, 7.55]; XIAO.antenna = [x(248), y(890)];
  XIAO.keys = [[x(200), y(212)], [x(649), y(212)]]; XIAO.lamps = [[x(200), y(297)], [x(651), y(297)]];
  // The back, seen from the back
  const sideways = [['VUSB', 178, 232, 109], ['GND', 178, 362, 80], ['D10', 178, 548, 81], ['D9', 180, 651, 54], ['D8', 204, 748, 53], ['D7', 181, 851, 53], ['D0', 650, 263, 54], ['D1', 650, 360, 54], ['D2', 650, 463, 55], ['D3', 650, 556, 53], ['D4', 650, 657, 53], ['D5', 617, 751, 53], ['D6', 650, 849, 54]];
  const flatly = [['3V3', 204, 474, 78], ['MTDO', 384, 288, 104], ['MTDI', 540, 284, 94], ['GND', 370, 388, 78], ['EN', 518, 388, 50], ['MTMS', 543, 440, 103], ['MTCK', 383, 484, 104], ['D+', 371, 581, 48], ['D-', 467, 581, 48], ['-', 513, 492, 32], ['+', 513, 576, 32], ['BAT', 590, 610, 74], ['XIAO', 296, 832, 110], ['ESP32S3', 495, 832, 214]];
  XIAO.back = [...sideways.flatMap(([t, a, b, l]) => silk(t, bx(a) - .33, by(b), .68, 90, { w: .12, l: l / 38.1 })), ...flatly.flatMap(([t, a, b, l]) => silk(t, bx(a), by(b), t == 'XIAO' || t == 'ESP32S3' ? .9 : .78, 0, { w: .12, l: l / 38.1 })), ...logo(bx(418), by(779), 8.5, '#eef1f2', .22)];
  XIAO.dots = [366, 463].flatMap(a => [229, 327, 424, 522].map(b => [bx(a), by(b)])); XIAO.bat = [['-', bx(587), by(473)], ['+', bx(587), by(546)]]; XIAO.heat = [bx(320), by(590), 2.8, 2.55];
  XIAO.posts = [[bx(249), by(200), 1.8], [bx(581), by(200), 1.8], [bx(249), by(360), 1.95], [bx(581), by(358), 1.9], [bx(172), by(768), 1.45], [bx(660), by(766), 1.6]]; XIAO.vias = [[bx(304), by(339)], [bx(526), by(339)]];
  XIAO.gilt = gilt;
}
// The edge of the board has a small round bite at each pin
XIAO.edge = (() => { const { w, h, pinY } = XIAO, r = 2, b = .3, side = Array.from({ length: 7 }, (_, i) => pinY(i)); return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}${side.map(y => `V${n2(y - b)}A${b} ${b} 0 0 0 ${w} ${n2(y + b)}`).join('')}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}${side.reverse().map(y => `V${n2(y + b)}A${b} ${b} 0 0 0 0 ${n2(y - b)}`).join('')}V${r}A${r} ${r} 0 0 1 ${r} 0Z`; })();
export const xiaoTop = () => { // Its middle is at 0, 0
  const { w, h, pinY, usb: [ux, uy, uw, uh], shield, label, gilt } = XIAO, box = ([x, y, w, h], f, r) => R(x, y, w, h, f, r, 'class="ol"');
  let s = `<path d="${XIAO.edge}" fill="#15171a" class="ol"/>`;
  s += seq(7, i => { const y = n2(pinY(i)); return `<path d="M.32 ${n2(y - .8)}H1.15A.8 .8 0 0 1 1.15 ${n2(y + .8)}H.05V${n2(y + .3)}A.3 .3 0 0 0 .05 ${n2(y - .3)}V${n2(y - .8)}Z" fill="${gilt}"/><path d="M${w - .32} ${n2(y - .8)}H${w - 1.15}A.8 .8 0 0 0 ${w - 1.15} ${n2(y + .8)}H${w - .05}V${n2(y + .3)}A.3 .3 0 0 1 ${w - .05} ${n2(y - .3)}V${n2(y - .8)}Z" fill="${gilt}"/>` + XIAO.pinX.map(x => C(x, y, .46, '#22282a')).join(''); });
  s += marksF(XIAO.front) + XIAO.camera.map(([x, y]) => R(x - .13, y - .33, .26, .66, '#c9ccce', .05)).join('');
  s += XIAO.keys.map(([x, y]) => R(x - .85, y - 1.15, 1.7, 2.3, '#33373b', .45, 'class="ol"') + C(x, y, .66, '#b9bdc0', 'class="ol"')).join('') + XIAO.lamps.map(([x, y]) => R(x - .5, y - .28, 1, .56, '#e9ecdf', .05)).join('');
  s += seq(12, i => R(5.4 + i * .58, uy + uh - .1, .3, .75, '#c9ccce', .05)) + box([ux, uy, uw, uh], 'url(#mt)', .7) + marksF([trace(`M${ux + 1.7} ${uy + uh}v-1.05h1.15l.35 .7h2.5l.35 -.7h1.15v1.05`, '#6d7276', .12)]) + [6.6, 11.15].map(x => R(x - .7, 2.75, 1.4, .55, '#5d6266', .15)).join('');
  s += box(shield, 'url(#mt)', .3) + R(...label, '#f6f6f8', .35) + marksF(XIAO.words);
  { const [x, y] = XIAO.antenna; s += R(x - 1.3, y - 1.3, 2.6, 2.6, '#e4dcc8', .15, 'class="ol"') + C(x, y, 1, '#d9b368', 'class="ol"') + C(x, y, .72, '#f1ead9') + C(x, y, .2, '#b98a3c'); }
  return `<g transform="translate(${-w / 2} ${-h / 2})">${s}</g>`;
};
ART.xiao = [17.8, 23, () => `<g transform="translate(8.9 12.5)">${xiaoTop()}</g>`];
// The maker's page names what each pin can do. The names are the ones on the back of the board.
PINS.xiao = [['D0', 'Can measure', 'sig'], ['D1', 'Can measure', 'sig'], ['D2', 'Can measure', 'sig'], ['D3', 'Can measure', 'sig'], ['D4', 'Messages', 'sig'], ['D5', 'Beat', 'sig'], ['D6', 'On or off', 'sig'], ['VUSB', '5 V from USB', 'pow'], ['GND', 'Ground', 'gnd'], ['3V3', '3.3 V out', 'pow'], ['D10', 'Can measure', 'sig'], ['D9', 'Can measure', 'sig'], ['D8', 'Can measure', 'sig'], ['D7', 'On or off', 'sig'], ['BAT−', 'Battery minus', 'gnd'], ['BAT+', 'Battery plus', 'pow']].map(([name, role, g], i) => {
  const say = { VUSB: 'It gives 5 V while the USB cable is in. With only a battery, it gives nothing. The maker calls it 5V.', GND: 'The way back for the electricity, called [[ground]].', '3V3': 'It gives 3.3 V to a screen or a sensor. All of them together can use 700 mA.', D4: 'It carries messages to a screen or a sensor. The maker calls this SDA.', D5: 'It keeps the messages in step, like a drum. The maker calls this SCL.', D6: 'Your program can turn something on here, or notice a button. It also sends text to another computer.', D7: 'Your program can turn something on here, or notice a button. It also gets text from another computer.', 'BAT−': 'It is on the back, the pad closer to the USB socket. The black wire of a 3.7 V battery goes here.', 'BAT+': 'It is on the back, the pad with the plus sign. The red wire of a 3.7 V battery goes here. No solder may touch both pads.' }[name] || 'Your program can measure here, for example how bright a room is. It can also turn something on or notice a button.';
  const [, bx, by] = i > 13 ? XIAO.bat[i - 14] : []; return i > 13 ? { n: i + 1, name, role, g, say, x: 17.8 - bx, y: by + 2, side: 'l', under: 1 } : { n: i + 1, name, role, g, say, x: XIAO.pinX[+(i > 6)], y: XIAO.pinY(i % 7) + 2, side: i > 6 ? 'r' : 'l' };
});

// ---- Battery PX612537, with its wires to the left. One photo of the owner's own battery. Its number says 6.1 × 25 × 37 mm.
export const CELL = { w: 37.5, h: 25.4, t: 6.1, x: p => (p - 48) / 28.2, y: p => (p - 30) / 26.6 };
{
  const { x, y } = CELL, J = '#1c1d1f', b = { wt: 700, c: J }, O = 'M0 .4Q0 0 .4 0H.6Q1 0 1 .4V.6Q1 1 .6 1H.4Q0 1 0 .6Z';
  const G = { p: [O + 'M0 .3V1.42', 1.3], o: [O, 1.28], w: ['M0 0L.38 1L.8 .1L1.22 1L1.6 0', 1.88], e: ['M.98 1H.4Q0 1 0 .6V.4Q0 0 .4 0H.6Q1 0 1 .4V.52H0', 1.28], r: ['M0 1V.4Q0 0 .4 0H.55', .8], '-': ['M0 .5H.6', .86], x: ['M0 0L1 1M1 0L0 1', 1.26], t: ['M.1 -.36V.62Q.1 1 .46 1H.6M-.1 0H.6', .84], a: ['M.1 0H.62Q1 0 1 .36V1H.3Q0 1 0 .74Q0 .47 .3 .47H1', 1] };
  CELL.body = [x(232), y(62), x(1062) - x(232), y(678) - y(62)]; CELL.tape = [x(48), y(72), x(306) - x(48), y(690) - y(72)]; CELL.board = [x(84), y(92), x(186) - x(84), y(672) - y(92)]; CELL.folds = [[x(85), 0, x(1105) - x(85), .95], [x(100), CELL.h - 1.1, x(1102) - x(100), 1.1]];
  CELL.words = [
    boxed(x(312), y(92), x(1050) - x(312), y(650) - y(92), '#8f949a', .06), ...wordmark(G, 'power-xtra', x(686), y(203), x(1020) - x(352), J, .5),
    trace(`M${x(364)} ${y(260)}H${x(680)}Q${x(695)} ${y(260)} ${x(695)} ${y(276)}V${y(320)}Q${x(695)} ${y(336)} ${x(680)} ${y(336)}H${x(364)}Q${x(349)} ${y(336)} ${x(349)} ${y(320)}V${y(276)}Q${x(349)} ${y(260)} ${x(364)} ${y(260)}Z`, J, .24), typed('PX612537', x(368), y(321), 2.4, x(680) - x(368), b), typed('3.7V 500mAh', x(712), y(315), 2, x(1020) - x(712), b),
    typed('Rechargeable Li-Polymer Battery', x(348), y(378), 1.25, x(860) - x(348), { it: 1, c: J }), typed('with PCM', x(868), y(376), 1.25, x(1020) - x(868), b),
    ...[['Caution:', 448, 442], ['Do not short-circuit', 572, 473], ['Do not disassemble', 576, 504], ['May explode if disposed of in fire', 685, 535]].map(([t, e, f]) => typed(t, x(354), y(f), .92, x(e) - x(354), b)), typed('Made in China', x(357), y(580), 1.25, x(585) - x(357), b), typed('Y26D050', x(357), y(616), 1.15, x(508) - x(357), b), typed('900.869.503.342', x(673), y(617), 1.5, x(1020) - x(673), { c: J }),
    trace(`M${x(706)} ${y(482)}H${x(766)}M${x(712)} ${y(482)}L${x(718)} ${y(552)}H${x(754)}L${x(760)} ${y(482)}M${x(724)} ${y(475)}H${x(748)}M${x(690)} ${y(470)}L${x(782)} ${y(560)}M${x(782)} ${y(470)}L${x(690)} ${y(560)}`, J, .13), // Not in the normal bin
    ...[0, 120, 240].map(r => ({ d: 'M-.75 -1.05L-.25 -1.85H.35L.85 -1.05L1.15 -1.22L.92 -.3L0 -.55L.3 -.72L.05 -1.15L-.2 -.72Z', x: x(841), y: y(522), s: .95, r, c: J, w: 0 })),
    area(Array.from({ length: 100 }, (_, i) => { const c = i % 10, r = i / 10 | 0; return c == 0 || r == 9 || (r == 0 && c % 2 == 0) || (c == 9 && r % 2) || (c > 0 && c < 9 && r > 0 && (c * 7 + r * 11 + c * r * 3) % 5 < 2) ? `M${c} ${r}h1.02v1.02h-1.02Z` : ''; }).join(''), J, x(915), y(459), (x(1016) - x(915)) / 10),
  ];
  // The way of each wire on the table, from the solder to its bare end
  const way = l => l.map(([a, b]) => [(a / .643 - 298) / 28.2, (b / .643 - 70) / 26.6]);
  CELL.wires = [['#c4201a', way([[232, 297], [182, 299], [162, 350], [190, 450], [300, 545], [450, 602], [640, 664], [790, 716], [815, 704], [770, 678], [600, 612], [400, 575], [250, 553], [30, 536]])], ['#1b1d1f', way([[232, 243], [152, 262], [122, 330], [150, 430], [240, 520], [400, 612], [600, 682], [760, 746], [812, 742], [800, 722], [650, 690], [430, 642], [250, 602], [95, 583]])]];
}
export const cellTop = (wires = 1) => {
  const { body, tape, board, folds, words, h } = CELL, soft = l => `M${l[0].map(n2).join(' ')}` + l.slice(1, -1).map((p, i) => `Q${p.map(n2).join(' ')} ${(i < l.length - 3 ? [(p[0] + l[i + 2][0]) / 2, (p[1] + l[i + 2][1]) / 2] : l.at(-1)).map(n2).join(' ')}`).join('');
  let s = wires ? CELL.wires.map(([c, l]) => { const [a, b] = l.at(-1); return L(`M${n2(a)} ${n2(b)}h-1.8`, '#c9ccce', .6) + L(soft(l), '#0004', 1.5) + L(soft(l), c, 1.25); }).join('') : '';
  s += R(...body, '#c3c6c9', 1.2, 'class="ol"') + folds.map(f => R(...f, '#dfe1e3', .3, 'class="ol"')).join('') + R(...board, '#2c6e3f', .2) + R(board[0] + .5, board[1] + 1.2, 2.4, 4.6, '#26292c', .2) + R(board[0] + .5, board[1] + 14.4, 2.2, 4.4, '#26292c', .2) + [9, 11.9].map(v => R(board[0] - .5, v - .6, 3, 1.2, '#d3d6d8', .5)).join('');
  return s + R(...tape, '#d9960f', .5, 'opacity=".62" class="ol"') + marksF(words);
};
ART.lipo = [48.5, 41, () => `<g transform="translate(10.4 .3)">${cellTop()}</g>`];

// ---- Yellow heat tape: a thin layer of tape on a white ring of card. The shop photo gave the shape. 20 mm is its width, and the ring has the usual opening of 76 mm.
export const ROLL = { out: 46, tape: 43.4, in: 38, w: 20 };
ART.tape = [94, 94, () => C(47, 47, ROLL.out, '#b8650f', 'class="ol"') + C(47, 47, ROLL.tape, '#ebe9e4', 'class="ol"') + C(47, 47, ROLL.in, 'var(--floor,#ccc)', 'class="ol"')];

// ---- Slide switch SK-12D07, lying as it stands on a board, with its lever to the left. A maker's page gives 8.7 × 4.4 × 4.7 mm, and its photos on a millimetre grid gave the rest.
export const SLIDE = { l: 8.7, w: 4.4, h: 4.7, pitch: 2.54, strip: 5.2, gap: 4.2 }; // strip, gap: the openings in the metal at the front, from the owner's photo
ART.slide = [9, 10, () => R(1, 5.3, 3.6, 2, '#1c1e20', .2, 'class="ol"') + L('M1.3 5.7V6.9M1.3 6.3H3.6', '#4a4e52', .12) + R(4, .6, SLIDE.w, SLIDE.l, 'url(#mt)', .25, 'class="ol"') + R(4.9, 2.7, 2.6, 4.4, '#0000', .1, 'stroke="#8d9296" stroke-width=".1"') + R(8, 4.2, .5, 1.5, '#8d9296', .2)];
// ---- Battery socket and plug, JST-PH with 2 pins. The maker's sheet: 5.9 × 4.5 × 6 mm for the socket, and 2 mm from pin to pin.
ART.jst = [22, 8, () => { const ol = 'class="ol"'; return R(.5, 1, 4.5, 5.9, '#f2f1ec', .3, ol) + R(1.1, 1.6, 3.3, 4.7, '#cfcdc6', .2) + R(.5, 2.2, .8, .7, '#cfcdc6') + R(.5, 5, .8, .7, '#cfcdc6') + [2.95, 4.95].map(y => R(2.5, y - .25, .5, .5, '#8e949e', .1)).join('') + R(8, 1.05, 7, 5.8, '#f2f1ec', .3, ol) + [2.95, 4.95].map(y => R(9, y - .45, 2.6, .9, '#c9ccce', .15)).join('') + [['#c4201a', 2.95], ['#1b1d1f', 4.95]].map(([c, y]) => L(`M15 ${y}H21`, c, 1.1)).join(''); }];
