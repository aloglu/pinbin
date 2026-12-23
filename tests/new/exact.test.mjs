// The parts that are copied from photos. The numbers of the makers are compared here, and each printed name with the place of its pin. browser.mjs looks at the models themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, WORDS_ONLY } from './page.mjs';

const js = load(WORDS_ONLY.slice(0, WORDS_ONLY.indexOf('engine/kadran.js')).concat('engine/exact.js'), {}, { document: { addEventListener() {} } }), get = x => JSON.parse(js(`JSON.stringify(${x})`));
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
