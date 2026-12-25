// The parts that are copied from photos. The numbers of the makers are compared here, and each printed name with the place of its pin. browser.mjs looks at the models themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const js = await load(), get = x => JSON.parse(js(`JSON.stringify(${x})`));
const near = (a, b, d = .01) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
// The middle of a row of marks that belong to one word. 4 × 6 units is one letter.
const middle = l => { const p = l.flatMap(o => [[0, 0], [4, 6]].map(([u, v]) => { const a = (o.r || 0) * Math.PI / 180, x = u * o.s, y = v * (o.sy || o.s); return [o.x + x * Math.cos(a) - y * Math.sin(a), o.y + x * Math.sin(a) + y * Math.cos(a)]; })), m = i => (Math.min(...p.map(q => q[i])) + Math.max(...p.map(q => q[i]))) / 2; return [m(0), m(1)]; };

test('the letters of a board: middle, foot, height and turn are where the caller says', () => {
  const box = l => { const p = l.flatMap(o => [[0, 0], [4, 6]].map(([u, v]) => { const a = (o.r || 0) * Math.PI / 180, x = u * o.s, y = v * (o.sy || o.s); return [o.x + x * Math.cos(a) - y * Math.sin(a), o.y + x * Math.sin(a) + y * Math.cos(a)]; })); return [0, 1].flatMap(i => [Math.min(...p.map(q => q[i])), Math.max(...p.map(q => q[i]))]); };
  const [x0, x1, y0, y1] = box(get(`silk('GND', 10, 20, 1.2)`)); near((x0 + x1) / 2, 10); near(y1, 20); near(y0, 18.8);
  const [a, b, c, d] = box(get(`silk('GND', 10, 20, 1.2, 90)`)); near(a, 10); near(b, 11.2); near((c + d) / 2, 20); // It reads from top to bottom, and its foot is at the left
  const w = box(get(`silk('GND', 10, 20, 1.2, 0, { l: 5 })`)); near(w[1] - w[0], 5);
  assert.equal(js(`silk('RoHS', 0, 0)[1].d`), js('SILK.o')); assert.equal(js(`silk('vcc', 0, 0)[0].d`), js('SILK.V'));
});

test('every letter that a board prints exists', () => {
  for (const l of ['UNO.silk.map(s => s[2])', 'LCD.back.silk.map(s => s[2])', 'LCD.back.low.map(s => s[2])']) for (const t of get(l)) for (const c of t) assert.ok(c == ' ' || js(`!!(SILK[${JSON.stringify(c)}] || SILK[${JSON.stringify(c.toUpperCase())}])`), `${c} in ${t}`);
});

test('XIAO: size and pins of the maker, and each name on the back stands next to its own pin', () => {
  assert.deepEqual(get('[XIAO.w, XIAO.h]'), [17.8, 21]); // wiki.seeedstudio.com: 21 × 17.8 mm
  const pins = get('PINS.xiao'), row = pins.slice(0, 14);
  assert.deepEqual(row.map(p => p.name), ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'VUSB', 'GND', '3V3', 'D10', 'D9', 'D8', 'D7']); // The photo of the back. The maker's page calls VUSB 5V.
  near(row[7].x - row[0].x, 15.24); for (let i = 1; i < 7; i++) { near(row[i].y - row[i - 1].y, 2.54); near(row[i + 7].y, row[i].y); }
  const marks = get('XIAO.back'), at = (i, n) => middle(marks.slice(i, i + n)); let i = 0;
  for (const n of ['VUSB', 'GND', 'D10', 'D9', 'D8', 'D7', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', '3V3']) { // Seen from the back, so left and right change places
    const [x, y] = at(i, n.length), near2 = row.map(p => [Math.hypot(17.8 - p.x - x, p.y - 2 - y), p.name]).sort((a, b) => a[0] - b[0]); i += n.length; assert.equal(near2[0][1], n, `${n} is next to ${near2[0][1]}`); assert.ok(near2[0][0] < 3.2, `${n}: ${near2[0][0]}`);
  }
  const [minus, plus] = pins.slice(14); assert.deepEqual([minus.name, plus.name, minus.under, plus.under], ['BAT−', 'BAT+', 1, 1]); assert.ok(minus.y < plus.y); // The maker's page: the minus side is the one closest to the USB socket
  assert.ok(plus.y - minus.y > 1.12 + .3); // The two pads do not touch
});

test('XIAO: nothing on the board covers a pin, and the words stay on the white label', () => {
  const [sx, , sw] = get('XIAO.shield'), [ux, uy, uw, ul] = get('XIAO.usb'), [a, b] = get('XIAO.pinX');
  assert.ok(sx > a + .8 && sx + sw < b - .8); assert.ok(ux > a + .8 && ux + uw < b - .8); assert.ok(uy < -1 && uy + ul < get('XIAO.shield')[1]); // The socket looks over the edge and ends before the cover
  const [lx, ly, lw, lh] = get('XIAO.label'); for (const o of get('XIAO.words')) if (o.x) assert.ok(o.x >= lx && o.x + (o.t ? o.l : 0) <= lx + lw && o.y >= ly && o.y <= ly + lh, JSON.stringify(o));
});

test('Arduino: each name in small print stands next to its own socket', () => {
  const at = get('UNO.pin'), name = k => k.replace(/^(GND)\d$/, '$1'), rows = [...get('Object.keys(UNO.top)'), ...get('Object.keys(UNO.low)')].filter(k => k != 'NC');
  for (const k of rows) { const mark = get('UNO.silk').filter(s => s[2].replace('~', '') == name(k) && Math.abs(s[1] - (k in get('UNO.top') ? 8 : 44)) < 2.2); assert.ok(mark.some(s => Math.abs(s[0] - at[k][0]) < 1.5), k); }
  assert.equal(get('UNO.codes').length, 10); assert.equal(get('UNO.sot').length, 2); // Counted on the photo
  for (const [u, v] of get('UNO.back.rings')) { const x = js(`UNO.back.x(${u})`), y = js(`UNO.back.y(${v})`); assert.ok(x > 0 && x < 68.58 && y > 0 && y < 53.34); }
});

test('the battery, the switch and the socket have the size of their number or sheet', () => {
  const c = get('CELL'), m = /PX(\d\d)(\d\d)(\d\d)/.exec('PX612537'); near(c.t, m[1] / 10); near(c.h, +m[2], .5); near(c.w, +m[3], .6); // Thickness, width and length
  assert.ok(get('CELL.words').some(o => o.t == 'PX612537'));
  assert.deepEqual(get('[SLIDE.l, SLIDE.w, SLIDE.h]'), [8.7, 4.4, 4.7]); // LCSC C22383479
  assert.deepEqual(get('[ROLL.w, 2 * ROLL.in]'), [20, 76]);
});

test('a word mark is as wide as it was measured', () => {
  const G = `{ a: ['M0 0', 1], b: ['M0 0', 2], ' ': ['', 1] }`, l = get(`wordmark(${G}, 'ab a', 10, 5, 10, '#000', .2)`); assert.deepEqual(l.map(o => o.x), [5, 7, 13]); assert.ok(l.every(o => o.y == 3 && o.s == 2));
});

test('each model says what it was made from', () => {
  const kinds = get('[PHOTO3, SHEET3, SIZE3, SHAPE3, GUIDE3].map(k => k[0])'), all = get('Object.fromEntries(Object.entries(SHAPES).filter(e => e[1].m3).map(([k, v]) => [k, v.m3d]))'); assert.ok(Object.keys(all).length > 50);
  for (const [k, d] of Object.entries(all)) assert.ok(d && d[1].length > 20 && (kinds.includes(d[0]) || /photo|sheet|size|shape|guide/i.test(d.join(' '))), k);
  assert.deepEqual(get(`Object.entries(SHAPES).filter(e => e[1].undrawn).map(e => e[0])`), ['round', 'aht']); // Sides that nobody has a photo of. A new one needs a good reason.
});

const NEW = ['pico2', 'seg4', 'seg1', 'switch-ss12', 'switch-slide', 'kcap-black', 'kcap-gold', 'kcap-silver', 'kcap', 'aa6', 'pot10k', 'servo', 'stepper', 'keypad', 'ir-remote', 'tilt', 'coin', 'perf-5x5', 'perf-4x6', 'perf-5x10'];
test('each part from pico2.js and modules.js has a flat drawing, and each pin is on it', () => {
  for (const k of NEW) {
    const d = js(`draw('${k}')`); assert.ok(d.length > 200 && !/NaN|undefined/.test(d), k); const [w, h] = get(`ART['${k}'].slice(0, 2)`);
    for (const p of get(`PINS['${k}'] || []`)) { assert.ok(p.x >= -.01 && p.x <= w && p.y >= 0 && p.y <= h, `${k} ${p.name}`); assert.ok(p.say.length > 20 && p.role, `${k} ${p.name}`); }
  }
});

test('Pico 2: the size and the pins of the datasheet, and each name on the back next to its own pin', () => {
  assert.deepEqual(get('[PICO2.w, PICO2.h]'), [21, 51]); // Pico 2 datasheet, mechanical drawing
  const pins = get('PINS.pico2'), left = 'GP0 GP1 GND GP2 GP3 GP4 GP5 GND GP6 GP7 GP8 GP9 GND GP10 GP11 GP12 GP13 GND GP14 GP15'.split(' '), right = 'GP16 GP17 GND GP18 GP19 GP20 GP21 GND GP22 RUN GP26_A0 GP27_A1 AGND GP28_A2 ADC_VREF 3V3 3V3_EN GND VSYS VBUS'.split(' ');
  const by = n => pins.find(p => p.n == n); for (let n = 1; n <= 40; n++) { const p = by(n), row = n <= 20 ? n - 1 : 40 - n; assert.equal(p.name, n <= 20 ? left[n - 1] : right[n - 21], `pin ${n}`); near(p.x, n <= 20 ? 1.61 : 19.39); near(p.y - by(1).y, row * 2.54); }
  assert.deepEqual([41, 42, 43].map(n => [by(n).name, by(n).under]), [['SWCLK', 1], ['GND', 1], ['SWDIO', 1]]); near(by(42).x, 10.5); near(by(43).x - by(41).x, 5.08);
  assert.deepEqual(get('PICO2.holes').map(p => p.map(v => +v.toFixed(2))).sort((a, b) => a[1] - b[1] || a[0] - b[0]), [[4.8, 2], [16.2, 2], [4.8, 49], [16.2, 49]]);
  const at = get('PINS.pico2').slice(0, 40), a = Math.min(...at.map(p => p.x)) + .5, b = 21 - a; for (const k of ['chip', 'memory', 'power', 'diode', 'sot', 'clock', 'key', 'usb']) { const [x, , w] = get(`PICO2.${k}`); assert.ok(x > a && x + w < b, k); } // Nothing lies over a hole
});

test('number displays: the sheets of the 5461AS and the 5611AH', () => {
  const four = get('PINS.seg4'), one = get('PINS.seg1'), of = (l, n) => l.filter(p => p.name == n).map(p => p.n);
  for (const [n, k] of Object.entries({ A: 11, B: 7, C: 4, D: 2, E: 1, F: 10, G: 5, DP: 3, 1: 12, 2: 9, 3: 8, 4: 6 })) assert.deepEqual(of(four, n), [k], n); // XLITX 5461AS
  for (const [n, k] of Object.entries({ A: [7], B: [6], C: [4], D: [2], E: [1], F: [9], G: [10], DP: [5], All: [3, 8] })) assert.deepEqual(of(one, n), k, n); // XLITX 5611AH
  assert.deepEqual(get('[ART.seg4[0], ART.seg4[1], ART.seg1[0], ART.seg1[1], SEG.t]'), [50.3, 19, 12.6, 19, 8]);
  for (const l of [four, one]) { const n = l.length / 2; near(l[0].y - l[n].y, 15.24); near(l[1].x - l[0].x, 2.54); near(l[n].x, l[n - 1].x); assert.ok(l[0].x < l[n - 1].x); } // Leg 1 is at the left below, and the last leg is above it
  for (const p of [...get('SEG.four.bars').flat(), ...get('SEG.four.dots').map(d => [d[0] + .78, d[1]])]) assert.ok(p[0] > .35 && p[0] < 49.95 && p[1] > .35 && p[1] < 18.65); // The digits stay on the face
  for (const p of [four.find(p => p.name == '1'), one.find(p => p.name == 'All')]) { assert.equal(p.g, 'gnd'); assert.match(p.say, /test it first/); }
});

test('switches: legs 3 mm apart do not fit a breadboard, and the middle leg is the shared one', () => {
  assert.deepEqual(get('[SLIDER.pitch, SLIDER.ears.full, SLIDER.ears.holes, SLIDER.ears.l, SLIDER.ears.w]'), [3, 19.7, 15, 10.5, 5.6]); // Suntan SS12F15
  for (const k of ['switch-ss12', 'switch-slide']) { const l = get(`PINS['${k}']`); assert.deepEqual(l.map(p => p.name), ['Outer', 'Middle', 'Outer']); near(l[1].x - l[0].x, 3); near(l[2].x - l[1].x, 3); }
});

test('motors, knob, keypad, remote control and holders have the size of their sheet', () => {
  assert.deepEqual(get('[SG.w, SG.d, SG.top, SG.ears, SG.ear]'), [22.8, 12.4, 26.7, 32, 15.6]); assert.deepEqual(get('PINS.servo.map(p => [p.name, p.g])'), [['Brown', 'gnd'], ['Red', 'pow'], ['Orange', 'sig']]); // Luxorparts SG90
  assert.deepEqual(get('[2 * BYJ.r, BYJ.h, BYJ.shaft, BYJ.holes, 2 * BYJ.hole, BYJ.box, BYJ.out]'), [28, 19, 8, 35, 4.2, 14.6, 17]); assert.deepEqual(get('PINS.stepper.map(p => p.name)'), ['Blue', 'Pink', 'Yellow', 'Orange', 'Red']); // 28BYJ-48 sheet
  assert.deepEqual(get('[2 * POT.r, POT.front, POT.thread, POT.l, POT.legs, POT.leg]'), [17, 9.2, 6.2, 15, 5, 16.5]); // KLS4-WH148
  assert.deepEqual(get('[KEYS.w, KEYS.h, KEYS.cable, KEYS.l]'), [69, 76, 20, 88]); assert.equal(js('KEYS.all.length'), 16); // Parallax 27899
  assert.deepEqual(get('[REMOTE.w, REMOTE.h, REMOTE.t]'), [40, 86, 7]); assert.equal(js('REMOTE.keys.length'), 21); // Adafruit 389
  assert.deepEqual(get('[TILT.d, TILT.l, TILT.legs, TILT.leg, TILT.wire]'), [5.2, 12.5, 2.4, 12, .6]); // XKB SW-520DS
  assert.deepEqual(get('[2 * COIN.r, COIN.l, COIN.h, COIN.legs]'), [23, 27.6, 7.6, 20]); near(...get('[PINS.coin[1].x - PINS.coin[0].x, 20]')); assert.deepEqual(get('PINS.coin.map(p => p.g)'), ['pow', 'gnd']);
  assert.deepEqual(get('[HOLD6.w, HOLD6.h, HOLD6.t]'), [92, 57, 16]); // ProtoSupplies
  assert.deepEqual(get(`['black', 'gold', 'silver'].map(k => [KNOBCAP[k].d, KNOBCAP[k].h])`), [[17, 17], [10, 15], [15, 17]]); // The shop gives width × height
});

test('solder boards: the number of holes, and all of them are on the board and apart from the screw holes', () => {
  for (const [k, w, h, n] of [['5x5', 50, 50, 288], ['4x6', 60, 40, 280], ['5x10', 100, 50, 684]]) { // 4 × 6 and 5 × 10 were counted on the shop photos
    const b = get(`HOLED['${k}']`); assert.deepEqual([b.w, b.h, b.at.length], [w, h, n]); near(b.at[1][0] - b.at[0][0], 2.54);
    for (const [x, y] of b.at) { assert.ok(x > .9 && x < w - .9 && y > .9 && y < h - .9, `${k} ${x} ${y}`); for (const [u, v] of b.bolts) assert.ok(Math.hypot(u - x, v - y) > 1.4, `${k} ${x} ${y} ${u} ${v}`); }
  }
});

test('grooves go around evenly, and the cap with a screw has none in its hole', () => {
  const l = get('gearLine(10, 8, .6, .4, .5)'), low = l.filter(p => Math.hypot(...p) < 7.9); assert.equal(low.length, 20); assert.ok(low.every(([x]) => Math.abs(x) > 1.5)); // The hole is at x 0
  for (const p of l) near(Math.min(...l.map(q => Math.hypot(q[0] + p[0], q[1] - p[1]))), 0, .001); // Left and right are the same
});

test('every resistor has a picture: its size gives the stripes', () => {
  const look = r => get(`(p => [p.look, SHAPES[p.look]?.m3])(partOf(${JSON.stringify({ owned: 1, ...r })}))`);
  assert.deepEqual(look({ id: 'r470', fit: { ohm: 470 } }), ['ohm-470', ['res', [4, 7, 0, 0, 1]]]); // Yellow, purple, black, black, brown
  assert.deepEqual(look({ id: 'any', fit: { ohm: 1e6 } }), ['ohm-1000000', ['res', [1, 0, 0, 4, 1]]]); assert.ok(js(`draw('ohm-470')`).includes('#79aecb'));
  assert.deepEqual(look({ id: 'r820', fit: { ohm: 820 } }), ['r820', ['res', [8, 2, 1, 10]]], 'a drawing of its own comes first'); assert.ok(!js(`draw('r820')`).includes('#79aecb'), 'four stripes: not a blue one');
  assert.equal(look({ id: 'ledx', fit: {} })[0], ''); assert.equal(look({ id: 'odd', fit: { ohm: 471.23 } })[0], '', 'stripes cannot say this size');
  assert.equal(js(`(draw('r0').match(/<rect/g) || []).length`), 2); // The body and one black stripe
});
