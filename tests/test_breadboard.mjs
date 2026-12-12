// Breadboard layout engine (app/static/js/breadboard.js). Expected holes are worked out by hand from the
// standard breadboard geometry: a..e and f..j are separate strips; the gap puts f three holes after e.
import assert from 'node:assert/strict';
import { conductors, physicalNets } from '../app/static/js/circuit.js';
import { layoutBreadboard, straddleColumns, stripOf, endText, verifyLayout, OFF_REASON, DEFAULT_BOARD, breadboardOf, BB_TEXT } from '../app/static/js/breadboard.js';
import { xiaoEsp32c3Facts } from './board_fixtures.mjs';

let failures = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ok   ${name}`);
  } catch (e) {
    failures++;
    console.log(`  FAIL ${name}\n       ${e.message.split('\n').slice(0, 6).join(' ')}`);
  }
}
console.log('breadboard.js');

test('only consecutive pins on one part split a chain into numbered wire groups', () => {
  const first = [['A', '+'], ['T', 'tap'], ['S', 'in']];
  const middle = [['S', 'out'], ['R', '1']];
  const last = [['R', '2'], ['L', 'V']];
  const net = { id: 'line', kind: 'sig', conns: [...first, ...middle, ...last] };
  assert.deepEqual(conductors({}), [[]]);
  assert.deepEqual(conductors(net), [net.conns]);
  const chain = { ...net, chain: true };
  assert.deepEqual(conductors(chain), [first, middle, last]);
  assert.deepEqual(physicalNets([net, chain]), [
    net, { ...chain, section: 1, conns: first }, { ...chain, section: 2, conns: middle },
    { ...chain, section: 3, conns: last },
  ]);
});

const board = (extra = {}) => ({ ref: 'U1', name: 'XIAO', facts: { ...xiaoEsp32c3Facts(), kind: 'mcu', header_spacing: 6, ...extra } });
const led = { ref: 'D1', name: 'LED', facts: { kind: 'led', pins: [{ label: 'A', kind: 'io' }, { label: 'K', kind: 'gnd' }] } };
const res = { ref: 'R1', name: 'R', facts: { kind: 'resistor' } };
// Breadboard sizes from the makers' pages (rows = circuit-area tie points / 10 holes per row):
// - BusBoard BB400 (busboard.com/BB400): "300 tie-point IC-circuit area plus ... 4 power rails" -> 30 rows, 4 rails.
// - BusBoard BB830 datasheet: "630 tie-point IC-circuit area plus ... 4 power rails" -> 63 rows, 4 rails.
// - Pololu 1491 (pololu.com/product/1491): "170-Point Breadboard", "17 rows of tie points" -> 17 x 10 = 170, no rails.
const HALF = { rows: 30, rails: 4 };
const FULL = { rows: 63, rails: 4 };
const MINI = { rows: 17, rails: 0 };
const BLINK = [
  { id: 's', name: 'Signal', kind: 'sig', conns: [['U1', 'D1'], ['R1', '1']] },
  { id: 'l', name: 'LED', kind: 'sig', conns: [['R1', '2'], ['D1', 'A']] },
  { id: 'g', name: 'GND', kind: 'gnd', conns: [['D1', 'K'], ['U1', 'GND']] },
];

test('straddle columns keep a free hole on each side', () => {
  assert.deepEqual(straddleColumns(6), { left: 'c', right: 'g' });
  assert.deepEqual(straddleColumns(3), { left: 'e', right: 'f' });
  assert.deepEqual(straddleColumns(9), { left: 'b', right: 'i' });
  assert.equal(straddleColumns(10), null); // no free hole would be left on one side
  assert.equal(straddleColumns(2), null); // cannot cross the gap
  assert.equal(stripOf(12, 'c'), '12L');
  assert.equal(stripOf(12, 'h'), '12R');
});

test('blink project: every hole and wire', () => {
  const lay = layoutBreadboard([board(), res, led], BLINK);
  assert.equal(lay.ok, true);
  assert.deepEqual(lay.problems, []);
  // The resistor and the LED both have 2 wire ends; the resistor needs more rows (5), so it goes first, at the left
  // edge (column a). The LED goes to the right edge (column j), in the first free rows.
  assert.deepEqual(lay.parts.map((p) => [p.ref, p.type, p.rows, p.col]), [['U1', 'dual', [1, 7], undefined], ['R1', 'two_leg', [9, 13], 'a'], ['D1', 'two_leg', [9, 10], 'j']]);
  assert.deepEqual(lay.parts[0].cols, { left: 'c', right: 'g' });
  // D1 is the 2nd left pin (row 2, column c); its nearest free hole is b (d is under the board).
  // GND is the 2nd right pin (row 2, column g); f is under the board, so the wire uses h.
  // LED pins in column j: the nearest free hole in their strip is i.
  assert.deepEqual(lay.wires, [
    { net: 's', name: 'Signal', kind: 'sig', from: { row: 2, col: 'b' }, to: { row: 9, col: 'b' } },
    { net: 'l', name: 'LED', kind: 'sig', from: { row: 13, col: 'b' }, to: { row: 9, col: 'i' } },
    { net: 'g', name: 'GND', kind: 'gnd', from: { row: 10, col: 'i' }, to: { rail: 'top-' } },
    { net: 'g', name: 'GND', kind: 'gnd', from: { row: 2, col: 'h' }, to: { rail: 'top-' } },
  ]);
});

test('no two part pins share a strip, and no wire goes under the board', () => {
  const lay = layoutBreadboard([board(), res, led], BLINK);
  const holes = lay.wires.flatMap((w) => [w.from, w.to]).filter((h) => h.row);
  for (const h of holes.filter((x) => x.row <= 7)) assert.ok(!['d', 'e', 'f'].includes(h.col), `hole ${h.row}${h.col} is under the board`);
  const strips = new Set();
  for (const p of lay.parts.filter((x) => x.type === 'two_leg')) {
    for (const r of [p.rows[0], p.rows[1]]) {
      assert.ok(!strips.has(stripOf(r, p.col)));
      strips.add(stripOf(r, p.col));
    }
  }
});

test('board without header spacing stays off the board', () => {
  const lay = layoutBreadboard([board({ header_spacing: undefined }), res, led], BLINK);
  assert.deepEqual(lay.parts.find((p) => p.ref === 'U1'), { ref: 'U1', name: 'XIAO', type: 'off', reason: 'no_spacing' });
  assert.deepEqual(lay.wires[0].from, { off: 'U1', pin: 'D1' });
  assert.equal(endText(lay.wires[0].from, { U1: 'XIAO' }), 'pin D1 of XIAO');
  assert.equal(layoutBreadboard([board({ header_spacing: 11 })], BLINK).parts[0].reason, 'spacing');
  // A wide board (rows 10 holes apart, like a 30-pin ESP32 DevKit: left pins in a, right pins in i) crosses the gap
  // but leaves no free hole on one side: the note says so and does not claim that it cannot cross the gap.
  assert.equal(layoutBreadboard([board({ header_spacing: 10 })], BLINK).parts[0].reason, 'spacing');
  assert.ok(OFF_REASON.spacing.includes('covers the free holes on one side'));
  for (const r of ['no_spacing', 'spacing', 'shape', 'no_pins']) assert.ok(OFF_REASON[r], r);
});

test('pads without a side are reached with a wire to the pad', () => {
  const lay = layoutBreadboard([board()], [{ id: 'b', name: 'BAT', kind: 'bat', conns: [['U1', 'BAT+'], ['X', '+']] }]);
  assert.deepEqual(lay.wires, [{ net: 'b', name: 'BAT', kind: 'bat', from: { off: 'U1', pin: 'BAT+' }, to: { off: 'X', pin: '+' } }]);
});

test('single-row module stands along column a, one strip per pin', () => {
  const oled = { ref: 'O1', name: 'OLED', facts: { kind: 'display', pins: ['GND', 'VCC', 'SCL', 'SDA'].map((l) => ({ label: l, kind: 'io' })) } };
  const lay = layoutBreadboard([oled], [{ id: 'x', name: 'SDA', kind: 'i2c', conns: [['O1', 'SDA'], ['U9', 'D4']] }]);
  assert.deepEqual(lay.parts[0], { ref: 'O1', name: 'OLED', type: 'single', rows: [1, 4], col: 'a', legs: ['GND', 'VCC', 'SCL', 'SDA'] });
  assert.deepEqual(lay.wires[0].from, { row: 4, col: 'b' });
});

test('two supply voltages use the top and bottom + rails, and the GND rails are joined', () => {
  const nets = [
    { id: 'p3', name: '3V3', kind: 'v33', conns: [['U1', '3V3'], ['D1', 'A']] },
    { id: 'p5', name: '5V', kind: 'sig', rail: 5, conns: [['U1', '5V'], ['R1', '1']] },
    { id: 'g', name: 'GND', kind: 'gnd', conns: [['U1', 'GND'], ['D1', 'K']] },
  ];
  const lay = layoutBreadboard([board(), res, led], nets);
  assert.deepEqual(lay.wires.filter((w) => w.net === 'p3').map((w) => w.to), [{ rail: 'top+' }, { rail: 'top+' }]);
  assert.deepEqual(lay.wires.filter((w) => w.net === 'p5').map((w) => w.to), [{ rail: 'bottom+' }, { rail: 'bottom+' }]);
  assert.deepEqual(lay.wires.at(-1), { net: 'gnd-rails', name: 'Join the GND rails', kind: 'gnd', from: { rail: 'top-' }, to: { rail: 'bottom-' } });
  assert.equal(endText({ rail: 'bottom+' }), 'the bottom + rail');
  assert.equal(endText({ row: 4, col: 'b' }), 'hole 4b');
});

test('parts that do not fit are reported; unused parts are left out', () => {
  const lay = layoutBreadboard([board(), res, led, { ref: 'Z', name: 'Unused', facts: { kind: 'led' } }], BLINK, HALF);
  assert.equal(lay.ok, true);
  assert.ok(!lay.parts.some((p) => p.ref === 'Z'));
  const big = { ref: 'M', name: 'Big', facts: { kind: 'module', pins: Array.from({ length: 31 }, (_, i) => ({ label: `P${i}`, kind: 'io' })) } };
  const l2 = layoutBreadboard([big], [{ id: 'n', name: 'N', kind: 'sig', conns: [['M', 'P0'], ['Q', '1']] }], HALF);
  assert.deepEqual(l2.problems, [{ code: 'too_big', detail: 'Big' }]);
});

test('safety check finds each fault in a layout', () => {
  const ok = layoutBreadboard([board(), res, led], BLINK);
  assert.deepEqual(verifyLayout(ok), []);
  const codes = (lay) => verifyLayout(lay).map((p) => p.code);
  assert.deepEqual(codes({ holes: [{ ref: 'A', pin: '1', row: 5, col: 'a' }, { ref: 'B', pin: '1', row: 5, col: 'e' }] }), ['shared_strip']);
  assert.deepEqual(codes({ holes: [{ ref: 'A', pin: '1', row: 5, col: 'e' }, { ref: 'B', pin: '1', row: 5, col: 'f' }] }), []); // e and f: two strips
  assert.deepEqual(codes({ holes: [{ ref: 'A', pin: '1', row: 5, col: 'a' }], netPins: { g: ['A|1'] }, wires: [{ net: 'g', from: { row: 5, col: 'a' }, to: { rail: 'top-' } }] }), ['hole_twice']);
  assert.deepEqual(codes({ covered: [{ row: 2, col: 'd' }], wires: [{ from: { row: 2, col: 'd' }, to: { rail: 'top-' } }] }), ['under_board']);
  assert.deepEqual(codes({ maxRow: 30, holes: [{ ref: 'A', pin: '1', row: 31, col: 'a' }, { ref: 'A', pin: '2', row: 0, col: 'b' }, { ref: 'A', pin: '3', row: 3, col: 'z' }] }), ['off_board', 'off_board', 'off_board']);
  assert.deepEqual(codes({ holes: [{ ref: 'A', pin: '1', row: 63, col: 'j' }] }), []);
});

test('a full strip blocks the whole layout', () => {
  const oled = { ref: 'O1', name: 'OLED', facts: { kind: 'display', pins: ['GND', 'SDA'].map((l) => ({ label: l, kind: 'io' })) } };
  const nets = [1, 2, 3, 4, 5].map((i) => ({ id: `n${i}`, name: `N${i}`, kind: 'gnd', conns: [['O1', 'SDA']] }));
  const lay = layoutBreadboard([oled], nets);
  assert.equal(lay.ok, false);
  assert.deepEqual(lay.wires, []);
  assert.deepEqual(lay.problems.map((p) => p.code), ['strip_full']);
});

test('exact size limits', () => {
  const mod = (n) => ({ ref: 'M', name: 'Mod', facts: { kind: 'module', pins: Array.from({ length: n }, (_, i) => ({ label: `P${i}`, kind: 'io' })) } });
  const net = [{ id: 'n', name: 'N', kind: 'sig', conns: [['M', 'P0'], ['Q', '1']] }];
  assert.deepEqual(layoutBreadboard([mod(30)], net, HALF).problems, []);
  assert.equal(layoutBreadboard([mod(30)], net, HALF).rows, 30);
  const dual = (n) => ({ ref: 'B', name: 'B', facts: { kind: 'mcu', header_spacing: 6, pins: Array.from({ length: 2 * n }, (_, i) => ({ label: `P${i}`, kind: 'io', side: i < n ? 'L' : 'R' })) } });
  const dn = [{ id: 'n', name: 'N', kind: 'sig', conns: [['B', 'P0'], ['Q', '1']] }];
  assert.deepEqual(layoutBreadboard([dual(30)], dn, HALF).problems, []);
  assert.deepEqual(layoutBreadboard([dual(31)], dn, HALF).problems, [{ code: 'too_big', detail: 'B' }]);
  const r = { ref: 'R', name: 'R', facts: { kind: 'resistor' } };
  const rn = [{ id: 'n', name: 'N', kind: 'sig', conns: [['R', '1'], ['B', 'P0']] }];
  // Board rows 1-25, gap row 26, resistor needs rows 27-31: row 31 is past the 30 rows of a half-size board.
  assert.deepEqual(layoutBreadboard([dual(25), r], [...dn, ...rn], HALF).problems, [{ code: 'too_big', detail: 'R' }]);
  assert.deepEqual(layoutBreadboard([dual(24), r], [...dn, ...rn], HALF).problems, []); // resistor in rows 26-30
  assert.equal(layoutBreadboard([dual(24), r], [...dn, ...rn], HALF).rows, 30);
});

test('the board body covers every hole between its pin rows, on every row', () => {
  const lay = layoutBreadboard([board()], [{ id: 's', name: 'S', kind: 'sig', conns: [['U1', 'D6'], ['X', '1']] }]);
  assert.deepEqual(lay.covered.filter((h) => h.row === 7).map((h) => h.col), ['d', 'e', 'f']);
  assert.equal(lay.covered.length, 21);
  assert.deepEqual(lay.wires[0].from, { row: 7, col: 'b' }); // D6 is the 7th left pin
  const narrow = layoutBreadboard([board({ header_spacing: 3 })], [{ id: 's', name: 'S', kind: 'sig', conns: [['U1', 'D1'], ['X', '1']] }]);
  assert.deepEqual(narrow.parts[0].cols, { left: 'e', right: 'f' });
  assert.deepEqual(narrow.wires[0].from, { row: 2, col: 'd' }); // e is on the left half, so the wire stays on the left
  assert.deepEqual(narrow.covered, []);
});

test('rails: a third voltage, battery wires, nets without GND, empty pins', () => {
  const nets = [
    { id: 'a', name: 'A', kind: 'v33', conns: [['U1', '3V3'], ['X', '1']] },
    { id: 'b', name: 'B', kind: 'v5', conns: [['U1', '5V'], ['Y', '1']] },
    { id: 'c', name: 'C', kind: 'sig', rail: 12, conns: [['Z', '1'], ['W', '1']] },
    { id: 'd', name: 'D', kind: 'bat', rail: 4, conns: [['V', '+'], ['T', '+']] },
    { id: 'e', name: 'E', kind: 'sig', conns: [['U1', ''], ['Q', '1'], ['R', '2']] },
  ];
  const lay = layoutBreadboard([board()], nets);
  assert.deepEqual(lay.wires.filter((w) => w.net === 'c'), [{ net: 'c', name: 'C', kind: 'sig', from: { off: 'Z', pin: '1' }, to: { off: 'W', pin: '1' } }]);
  assert.deepEqual(lay.wires.filter((w) => w.net === 'd').map((w) => w.to), [{ off: 'T', pin: '+' }]);
  assert.deepEqual(lay.wires.filter((w) => w.net === 'e').map((w) => [w.from, w.to]), [[{ off: 'Q', pin: '1' }, { off: 'R', pin: '2' }]]);
  assert.ok(!lay.wires.some((w) => w.net === 'gnd-rails')); // no GND net: no join wire
  assert.equal(lay.ok, true);
});

test('part shapes and leg labels from data', () => {
  const shape = (pins, kind = 'module') => layoutBreadboard([{ ref: 'P', name: 'P', facts: { kind, pins } }], [{ id: 'n', name: 'N', kind: 'sig', conns: [['P', 'X'], ['Q', '1']] }]).parts[0];
  assert.equal(shape([{ label: 'A', side: 'L' }, { label: 'B', side: 'L' }]).type, 'single');
  assert.equal(shape([{ label: 'A', side: 'R' }, { label: 'B', side: 'R' }]).type, 'single');
  assert.deepEqual(shape([{ label: 'A', side: 'L' }, { label: 'B' }]), { ref: 'P', name: 'P', type: 'off', reason: 'shape' });
  assert.deepEqual(shape([{ label: 'A' }]), { ref: 'P', name: 'P', type: 'off', reason: 'shape' });
  assert.deepEqual(shape([]), { ref: 'P', name: 'P', type: 'off', reason: 'no_pins' });
  assert.deepEqual(shape([{ label: '' }, { side: 'L' }, null]), { ref: 'P', name: 'P', type: 'off', reason: 'no_pins' });
  // Two-leg parts without pin data take their leg labels from the wiring, in wiring order.
  const r = { ref: 'R', name: 'R', facts: { kind: 'resistor' } };
  const lay = layoutBreadboard([r], [{ id: 'a', name: 'A', kind: 'sig', conns: [['R', 'B'], ['Q', '1']] }, { id: 'b', name: 'B', kind: 'sig', conns: [['R', 'A'], ['Q', '2']] }]);
  assert.deepEqual(lay.parts[0].legs, ['B', 'A']);
  const one = layoutBreadboard([r], [{ id: 'a', name: 'A', kind: 'sig', conns: [['R', 'X'], ['R', 'X'], ['Q', '1']] }]);
  assert.deepEqual(one.parts[0].legs, ['X', '2']);
  assert.equal(endText(null), '?');
  assert.equal(endText({ rail: 'top+' }), 'the top + rail');
  assert.equal(endText({ rail: 'top-' }), 'the top − rail');
  assert.equal(endText({ rail: 'bottom-' }), 'the bottom − rail');
  assert.equal(endText({ off: 'Q', pin: '3' }), 'pin 3 of Q');
  assert.equal(stripOf(3, 'e'), '3L');
  assert.equal(stripOf(3, 'f'), '3R');
  assert.deepEqual(layoutBreadboard([{ ref: 'S', name: 'S', src: { electrical_facts: { kind: 'led' } } }], [{ id: 'n', conns: [['S', '1'], ['S', '2']] }]).parts[0].type, 'two_leg');
  assert.deepEqual(layoutBreadboard([{ ref: 'S', name: 'S', facts: 'bad' }], [{ id: 'n', conns: [['S', '1'], ['Q', '2']] }]).parts[0].type, 'off');
  assert.equal(layoutBreadboard([], null).rows, 1);
});

test('gaps found by the mutation test', () => {
  // A board with 2 pins on the left and 3 on the right needs 3 rows.
  const odd = { ref: 'B', name: 'B', facts: { kind: 'mcu', header_spacing: 6, pins: [['L1', 'L'], ['L2', 'L'], ['R1', 'R'], ['R2', 'R'], ['R3', 'R']].map(([label, side]) => ({ label, side, kind: 'io' })) } };
  assert.deepEqual(layoutBreadboard([odd], [{ id: 'n', conns: [['B', 'R3'], ['Q', '1']] }]).parts[0].rows, [1, 3]);
  // A ground wire with a voltage value is still a ground wire, on the - rail.
  const g = layoutBreadboard([board()], [{ id: 'g', name: 'G', kind: 'gnd', rail: 5, conns: [['U1', 'GND']] }]);
  assert.deepEqual(g.wires.map((w) => w.to), [{ rail: 'top-' }]);
  // LED legs come from its pin data, not from the order of the wiring.
  const lay = layoutBreadboard([led], [{ id: 'k', conns: [['D1', 'K'], ['Q', '1']] }, { id: 'a', conns: [['D1', 'A'], ['Q', '2']] }]);
  assert.deepEqual(lay.parts[0].legs, ['A', 'K']);
});

test('repeated GND pins keep every pin at its own header position', () => {
  // A board like the Raspberry Pi Pico repeats GND along each header. Each copy holds a hole, so the pins after it
  // stay at their real rows (row = position in the list).
  const pins = [
    { label: 'GP0', kind: 'io', side: 'L' }, { label: 'GND', kind: 'gnd', side: 'L' }, { label: 'GP1', kind: 'io', side: 'L' },
    { label: 'GND', kind: 'gnd', side: 'L' }, { label: 'GP2', kind: 'io', side: 'L' },
    { label: 'VBUS', kind: 'pwr', side: 'R' }, { label: 'GND', kind: 'gnd', side: 'R' }, { label: '3V3_EN', kind: 'ctrl', side: 'R' },
    { label: 'GP3', kind: 'io', side: 'R' }, { label: 'GP4', kind: 'io', side: 'R' },
  ];
  const pico = { ref: 'U1', name: 'Pico', facts: { kind: 'mcu', header_spacing: 7, pins } };
  const nets = [
    { id: 's', name: 'Signal', kind: 'sig', conns: [['U1', 'GP2'], ['R1', '1']] },
    { id: 'e', name: 'Enable', kind: 'sig', conns: [['U1', '3V3_EN'], ['R1', '2']] },
  ];
  const lay = layoutBreadboard([pico, res], nets);
  assert.equal(lay.ok, true, JSON.stringify(lay.problems));
  assert.deepEqual(lay.parts[0].rows, [1, 5]);
  const fromRows = lay.wires.map((w) => w.from.row);
  assert.ok(fromRows.includes(5), `GP2 is the 5th left pin (row 5), got ${JSON.stringify(lay.wires)}`);
  assert.ok(fromRows.includes(3), `3V3_EN is the 3rd right pin (row 3), got ${JSON.stringify(lay.wires)}`);
  assert.deepEqual(verifyLayout(lay), []);
});

test('mini breadboard (17 rows, no rails): power and ground with 3 or more ends go to bus strips', () => {
  const oled = { ref: 'O1', name: 'OLED', facts: { kind: 'display', pins: ['GND', 'VCC', 'SCL', 'SDA'].map((l) => ({ label: l, kind: 'io' })) } };
  const rtc = { ref: 'C1', name: 'Clock', facts: { kind: 'rtc', pins: ['VCC', 'GND', 'CLK', 'DAT', 'RST'].map((l) => ({ label: l, kind: 'io' })) } };
  const nets = [
    { id: 'g', name: 'GND', kind: 'gnd', conns: [['U1', 'GND'], ['O1', 'GND'], ['C1', 'GND']] },
    { id: 'p', name: '3V3', kind: 'v33', conns: [['U1', '3V3'], ['O1', 'VCC'], ['C1', 'VCC']] },
    { id: 's', name: 'SDA', kind: 'i2c', conns: [['U1', 'D4'], ['O1', 'SDA']] },
    { id: 'c', name: 'CLK', kind: 'sig', conns: [['U1', 'D2'], ['C1', 'CLK']] },
  ];
  const lay = layoutBreadboard([board(), oled, rtc], nets, MINI);
  assert.equal(lay.ok, true, JSON.stringify(lay.problems));
  assert.deepEqual(lay.problems, []);
  // Board rows 1-7. Clock and screen both have 3 wire ends; the clock has more pins, so it goes first: left edge,
  // rows 9-13. The screen goes to the right edge, rows 9-12. The first rows after all parts: 14 left and 14 right.
  assert.deepEqual(lay.parts.map((p) => [p.ref, p.rows, p.col]), [['U1', [1, 7], undefined], ['C1', [9, 13], 'a'], ['O1', [9, 12], 'j']]);
  assert.deepEqual(lay.buses, [{ net: 'g', row: 14, half: 'L' }, { net: 'p', row: 14, half: 'R' }]);
  assert.deepEqual(lay.wires.map((w) => [w.net, w.from.row + w.from.col, w.to.row + w.to.col]), [
    ['g', '2h', '14a'], ['g', '9i', '14b'], ['g', '10b', '14c'], // screen GND is its 1st pin (row 9)
    ['p', '3h', '14f'], ['p', '10i', '14g'], ['p', '9b', '14h'], // clock VCC is its 1st pin (row 9)
    ['s', '5b', '12i'],
    ['c', '3b', '11b'],
  ]);
  assert.ok(lay.wires.filter((w) => w.net === 'g' || w.net === 'p').every((w) => w.to.bus === true));
  assert.ok(!lay.wires.some((w) => w.from.rail || w.to.rail), 'no wire goes to a rail');
  assert.equal(lay.rows, 14);
  assert.equal(lay.maxRow, 17);
  assert.deepEqual(verifyLayout(lay), []);
  // An empty pin name is not a wire end: 2 real ends, so no bus strip.
  const blank = layoutBreadboard([board(), oled], [{ id: 'g', name: 'GND', kind: 'gnd', conns: [['U1', 'GND'], ['O1', 'GND'], ['X', '']] }], MINI);
  assert.deepEqual(blank.buses, []);
  // A breadboard with rails never gets a bus strip, also not for a second ground connection with 3 ends.
  const railed = layoutBreadboard([board(), oled], [
    { id: 'g', name: 'GND', kind: 'gnd', conns: [['U1', 'GND'], ['O1', 'GND'], ['U1', 'BAT-'], ['X', '1']] },
    { id: 'g2', name: 'GND 2', kind: 'gnd', conns: [['O1', 'SCL'], ['O1', 'SDA'], ['Y', '1']] },
  ], FULL);
  assert.deepEqual(railed.buses, []);
  assert.deepEqual(railed.wires.filter((w) => w.net === 'g2').map((w) => [w.from.row + w.from.col, w.to.row ? w.to.row + w.to.col : w.to.off]), [['11b', '12b'], ['12c', 'Y']]);
  assert.equal(railed.ok, true, JSON.stringify(railed.problems)); // before the fix, 12b took two wires (hole_twice)
  // Two ends only: one direct wire, no bus strip.
  const two = layoutBreadboard([board(), oled], [{ id: 'g', name: 'GND', kind: 'gnd', conns: [['U1', 'GND'], ['O1', 'GND']] }], MINI);
  assert.deepEqual(two.buses, []);
  assert.deepEqual(two.wires.map((w) => [w.from.row + w.from.col, w.to.row + w.to.col]), [['2h', '9b']]);
});

test('a bus strip holds 5 holes; more ends use a link wire to the next strip', () => {
  const mod = { ref: 'M', name: 'M', facts: { kind: 'module', pins: [1, 2, 3, 4, 5, 6].map((i) => ({ label: `G${i}`, kind: 'gnd' })) } };
  const net = [{ id: 'g', name: 'GND', kind: 'gnd', conns: [1, 2, 3, 4, 5, 6].map((i) => ['M', `G${i}`]) }];
  const lay = layoutBreadboard([mod], net, MINI);
  assert.equal(lay.ok, true, JSON.stringify(lay.problems));
  // Module rows 1-6 in column a; the first strip after it is row 7 left, then row 7 right.
  assert.deepEqual(lay.wires.map((w) => [w.from.row + w.from.col, w.to.row + w.to.col]), [
    ['1b', '7a'], ['2b', '7b'], ['3b', '7c'], ['4b', '7d'], ['5b', '7g'], ['6b', '7h'], ['7e', '7f'],
  ]);
  assert.deepEqual(lay.wires.at(-1), { net: 'g', name: 'GND', kind: 'gnd', from: { row: 7, col: 'e', bus: true }, to: { row: 7, col: 'f', bus: true } });
  assert.deepEqual(verifyLayout(lay), []);
  // Exactly 5 ends fit in one strip, with no link wire.
  const five = layoutBreadboard([mod], [{ ...net[0], conns: net[0].conns.slice(0, 5) }], MINI);
  assert.deepEqual(five.wires.map((w) => w.to.row + w.to.col), ['7a', '7b', '7c', '7d', '7e']);
});

test('bus strips use empty strips beside parts; no empty strip blocks the layout', () => {
  const mod = (ref, n) => ({ ref, name: ref, facts: { kind: 'module', pins: Array.from({ length: n }, (_, i) => ({ label: `P${i}`, kind: 'io' })) } });
  const net = [{ id: 'g', name: 'GND', kind: 'gnd', conns: [['A', 'P0'], ['A', 'P1'], ['B', 'P0']] }];
  // Both edges full (17 + 17 rows): no strip is empty.
  const full = layoutBreadboard([mod('A', 17), mod('B', 17)], net, MINI);
  assert.equal(full.ok, false);
  assert.deepEqual(full.problems, [{ code: 'no_bus_room', detail: 'g' }]);
  assert.deepEqual(full.wires, []);
  // Right edge 16 rows: row 17 right is empty.
  const fits = layoutBreadboard([mod('A', 17), mod('B', 16)], net, MINI);
  assert.equal(fits.ok, true, JSON.stringify(fits.problems));
  assert.deepEqual(fits.buses, [{ net: 'g', row: 17, half: 'R' }]);
  // No rows after the parts: the bus takes the first empty strip beside them (row 1, right half).
  const beside = layoutBreadboard([mod('A', 17)], [{ id: 'g', name: 'G', kind: 'gnd', conns: [['A', 'P0'], ['A', 'P1'], ['A', 'P2']] }], MINI);
  assert.deepEqual(beside.buses, [{ net: 'g', row: 1, half: 'R' }]);
  assert.deepEqual(verifyLayout(beside), []);
  // Parts end at row 16: the last row (17) is the first choice, before the empty strips beside the parts.
  const last = layoutBreadboard([mod('A', 16)], [{ id: 'g', name: 'G', kind: 'gnd', conns: [['A', 'P0'], ['A', 'P1'], ['A', 'P2']] }], MINI);
  assert.deepEqual(last.buses, [{ net: 'g', row: 17, half: 'L' }]);
  // A part that stays off the breadboard (here a battery) does not stop the search for a free strip.
  const bat = { ref: 'B', name: 'Battery', facts: { kind: 'battery', pins: [{ label: '-', kind: 'gnd' }] } };
  const off = layoutBreadboard([bat, mod('A', 4)], [{ id: 'g', name: 'G', kind: 'gnd', conns: [['A', 'P0'], ['A', 'P1'], ['B', '-']] }], MINI);
  assert.deepEqual(off.buses, [{ net: 'g', row: 5, half: 'L' }]);
  // A strip with one pin and no wire is not empty: the narrow board (pins in e and f, no body over the holes)
  // fills rows 1-7, so the bus goes to row 8.
  const narrow = layoutBreadboard([board({ header_spacing: 3 })], [{ id: 'g', name: 'G', kind: 'gnd', conns: [['U1', 'GND'], ['U1', 'D0'], ['U1', 'D1']] }], MINI);
  assert.deepEqual(narrow.buses, [{ net: 'g', row: 8, half: 'L' }]);
  assert.deepEqual(verifyLayout(narrow), []);
});

test('a wire to a pin that the part does not have is reported', () => {
  // DS1302 module pins (VCC, GND, CLK, DAT, RST): a wire to "SDA" uses a pin that is not there.
  const rtc = { ref: 'rtc', name: 'RTC', facts: { kind: 'rtc', pins: ['VCC', 'GND', 'CLK', 'DAT', 'RST'].map((l) => ({ label: l, kind: 'io' })) } };
  const lay = layoutBreadboard([board(), rtc], [{ id: 's', name: 'SDA', kind: 'i2c', conns: [['U1', 'D4'], ['rtc', 'SDA']] }]);
  assert.deepEqual(lay.problems, [{ code: 'unknown_pin', ref: 'rtc', pin: 'SDA' }]);
  assert.deepEqual(lay.wires[0].to, { off: 'rtc', pin: 'SDA', unknown: true });
  assert.equal(lay.ok, true); // shown, with a warning in the view
  // A part that is not on the breadboard, but has a pin list, is checked too.
  const offRtc = { ...rtc, facts: { ...rtc.facts, pins: rtc.facts.pins.map((p, i) => ({ ...p, side: i ? 'L' : undefined })) } };
  assert.deepEqual(layoutBreadboard([offRtc], [{ id: 's', conns: [['rtc', 'SDA'], ['Q', '1']] }]).problems, [{ code: 'unknown_pin', ref: 'rtc', pin: 'SDA' }]);
  // Pin names are not case-sensitive; chip names (gpio) and pads without a side are real pins.
  const ok = layoutBreadboard([board()], [{ id: 'a', conns: [['U1', 'gpio6'], ['U1', 'BAT+'], ['U1', 'd5']] }]);
  assert.deepEqual(ok.problems, []);
  assert.deepEqual(ok.wires.map((w) => [w.from, w.to]), [[{ row: 5, col: 'b' }, { off: 'U1', pin: 'BAT+' }], [{ off: 'U1', pin: 'BAT+' }, { row: 6, col: 'b' }]]);
  // A part without a pin list cannot be checked: no warning.
  assert.deepEqual(layoutBreadboard([res], [{ id: 'a', conns: [['R1', 'X'], ['Q', '1']] }]).problems, []);
  assert.equal(endText({ off: 'rtc', pin: 'SDA', unknown: true }, { rtc: 'RTC' }), 'pin SDA of RTC');
});

test('only one ground net goes to the - rail; a separate ground stays apart', () => {
  // A protected charger: B- (battery side) must stay apart from OUT- (load side). The wiring keeps them as two nets.
  const chg = { ref: 'C1', name: 'Charger', facts: { kind: 'charger', pins: ['B+', 'B-', 'OUT+', 'OUT-'].map((l) => ({ label: l, kind: l.endsWith('-') ? 'gnd' : 'pwr' })) } };
  const bat = { ref: 'B1', name: 'Battery', facts: { kind: 'battery', pins: [{ label: '+', kind: 'pwr' }, { label: '-', kind: 'gnd' }] } };
  const nets = [
    { id: 'bneg', name: 'Battery -', kind: 'gnd', conns: [['B1', '-'], ['C1', 'B-']] },
    { id: 'gnd', name: 'GND', kind: 'gnd', conns: [['C1', 'OUT-'], ['U1', 'GND'], ['D1', 'K']] },
  ];
  const lay = layoutBreadboard([board(), chg, bat, led], nets, FULL);
  assert.equal(lay.ok, true, JSON.stringify(lay.problems));
  assert.deepEqual(lay.wires.filter((w) => w.net === 'gnd').map((w) => w.to), [{ rail: 'top-' }, { rail: 'top-' }, { rail: 'top-' }]);
  const bneg = lay.wires.filter((w) => w.net === 'bneg');
  assert.equal(bneg.length, 1);
  assert.ok(!bneg.some((w) => w.from.rail || w.to.rail), 'battery - never touches the GND rail');
  assert.deepEqual(verifyLayout(lay), []);
  // The battery never plugs into the breadboard: its wires go straight to the charger.
  assert.deepEqual(lay.parts.find((p) => p.ref === 'B1'), { ref: 'B1', name: 'Battery', type: 'off', reason: 'leads' });
  assert.deepEqual(bneg[0].from, { off: 'B1', pin: '-' });
  assert.ok(OFF_REASON.leads.includes('keep it off the breadboard'));
});

test('two ground nets that share a pin are joined by the data: the layout is allowed', () => {
  const rtc = { ref: 'rtc', name: 'RTC', facts: { kind: 'rtc', pins: ['VCC', 'GND'].map((l) => ({ label: l, kind: l === 'GND' ? 'gnd' : 'pwr' })) } };
  const nets = [
    { id: 'g1', name: 'GND', kind: 'gnd', conns: [['U1', 'GND'], ['rtc', 'GND'], ['D1', 'K']] },
    { id: 'g2', name: 'Coin GND', kind: 'gnd', conns: [['rtc', 'GND'], ['X', '-']] },
  ];
  const lay = layoutBreadboard([board(), rtc, led], nets);
  assert.equal(lay.ok, true, JSON.stringify(lay.problems));
  assert.deepEqual(verifyLayout(lay), []);
});

test('two rail lines: one + and one - line; a second voltage gets its own wires', () => {
  const nets = [
    { id: 'p3', name: '3V3', kind: 'v33', conns: [['U1', '3V3'], ['D1', 'A']] },
    { id: 'p5', name: '5V', kind: 'v5', conns: [['U1', '5V'], ['R1', '1']] },
    { id: 'g', name: 'GND', kind: 'gnd', conns: [['U1', 'GND'], ['D1', 'K']] },
  ];
  const lay = layoutBreadboard([board(), res, led], nets, { rows: 30, rails: 2 });
  assert.equal(lay.ok, true, JSON.stringify(lay.problems));
  assert.deepEqual(lay.wires.filter((w) => w.net === 'p3').map((w) => w.to), [{ rail: 'top+' }, { rail: 'top+' }]);
  assert.ok(!lay.wires.some((w) => w.net === 'p5' && (w.to.rail || w.from.rail)));
  assert.ok(!lay.wires.some((w) => w.net === 'gnd-rails'), 'no bottom - rail to join');
});

test('safety check: nets mixed in a strip or on a rail, and rails that the board does not have', () => {
  const codes = (lay) => verifyLayout(lay).map((p) => p.code);
  // Two nets in one bus strip (no part pin there).
  assert.deepEqual(codes({ wires: [{ net: 'a', from: { row: 20, col: 'a' }, to: { rail: 'top+' } }, { net: 'b', from: { row: 20, col: 'c' }, to: { rail: 'top-' } }] }), ['mixed_strip']);
  // A net that does not have the part pin of the strip.
  const pinHole = [{ ref: 'A', pin: '1', names: ['1'], row: 5, col: 'a' }];
  assert.deepEqual(codes({ holes: pinHole, netPins: { n: ['B|2'] }, wires: [{ net: 'n', from: { row: 5, col: 'b' }, to: { row: 9, col: 'b' } }] }), ['mixed_strip']);
  assert.deepEqual(codes({ holes: pinHole, netPins: { n: ['A|1'] }, wires: [{ net: 'n', from: { row: 5, col: 'b' }, to: { row: 9, col: 'b' } }] }), []);
  // Two nets on one rail.
  assert.deepEqual(codes({ wires: [{ net: 'a', from: { row: 20, col: 'a' }, to: { rail: 'top-' } }, { net: 'b', from: { row: 21, col: 'a' }, to: { rail: 'top-' } }] }), ['mixed_strip']);
  // A rail on a breadboard without rails, and the bottom rails on a board with two rail lines.
  assert.deepEqual(codes({ rails: 0, wires: [{ net: 'a', from: { row: 2, col: 'a' }, to: { rail: 'top-' } }] }), ['no_rail']);
  assert.deepEqual(codes({ rails: 2, wires: [{ net: 'a', from: { row: 2, col: 'a' }, to: { rail: 'bottom+' } }] }), ['no_rail']);
  // The join wire between the - rails is allowed.
  assert.deepEqual(codes({ wires: [{ net: 'g', from: { row: 2, col: 'a' }, to: { rail: 'top-' } }, { net: 'gnd-rails', from: { rail: 'top-' }, to: { rail: 'bottom-' } }] }), []);
  // Mini breadboard: row 18 is off the board.
  assert.deepEqual(codes({ maxRow: 17, holes: [{ ref: 'A', pin: '1', row: 18, col: 'a' }] }), ['off_board']);
  assert.deepEqual(codes({ maxRow: 17, holes: [{ ref: 'A', pin: '1', row: 17, col: 'a' }] }), []);
});

test('breadboard size comes only from the project breadboard data', () => {
  const bb = (facts, extra = {}) => ({ ref: 'bb', name: 'Mini', displayName: 'Mini Breadboard', facts: { kind: 'breadboard', ...facts }, ...extra });
  assert.deepEqual(breadboardOf([board(), bb({ bb_rows: 17, bb_rails: 0 })]), { rows: 17, rails: 0, ref: 'bb', name: 'Mini Breadboard' });
  assert.equal(breadboardOf([bb({ bb_rows: 17 })]), null); // rails not known
  assert.equal(breadboardOf([bb({ bb_rails: 0 })]), null); // rows not known
  assert.equal(breadboardOf([bb({ bb_rows: 17, bb_rails: 3 })]), null); // not a rail count Pinbin knows
  assert.equal(breadboardOf([bb({ bb_rows: 17.5, bb_rails: 0 })]), null);
  assert.equal(breadboardOf([{ ref: 'x', facts: { kind: 'module', bb_rows: 17, bb_rails: 0 } }]), null);
  assert.equal(breadboardOf([]), null);
  assert.equal(breadboardOf(null), null);
  assert.deepEqual(breadboardOf([bb({ bb_rows: 30, bb_rails: 4 }, { displayName: '' })]).name, 'Mini');
  // Without data, the layout uses the full-size default (BusBoard BB830: 63 rows, 4 rails).
  assert.deepEqual(DEFAULT_BOARD, FULL);
  assert.equal(layoutBreadboard([], []).maxRow, 63);
  assert.equal(layoutBreadboard([], []).rails, 4);
});

test('long bus: three strips for 12 ends, each link wire in the last hole of its strip', () => {
  const pins = Array.from({ length: 12 }, (_, i) => ({ label: `G${i}`, kind: 'gnd' }));
  const mod = { ref: 'M', name: 'M', facts: { kind: 'module', pins } };
  const lay = layoutBreadboard([mod], [{ id: 'g', name: 'GND', kind: 'gnd', conns: pins.map((p) => ['M', p.label]) }], { rows: 30, rails: 0 });
  assert.equal(lay.ok, true, JSON.stringify(lay.problems));
  // Module rows 1-12. 13L: 4 ends (a-d), link e->13f. 13R: 3 ends (g-i), link j->14a.
  // 14L: 3 ends (b-d), link e->14f. 14R: the last 2 ends (g, h). 4 + 3 + 3 + 2 = 12.
  assert.deepEqual(lay.buses, [{ net: 'g', row: 13, half: 'L' }, { net: 'g', row: 13, half: 'R' }, { net: 'g', row: 14, half: 'L' }, { net: 'g', row: 14, half: 'R' }]);
  const to = lay.wires.filter((w) => w.from.row <= 12).map((w) => w.to.row + w.to.col);
  assert.deepEqual(to, ['13a', '13b', '13c', '13d', '13g', '13h', '13i', '14b', '14c', '14d', '14g', '14h']);
  assert.deepEqual(lay.wires.filter((w) => w.from.row > 12), [
    { net: 'g', name: 'GND', kind: 'gnd', from: { row: 13, col: 'e', bus: true }, to: { row: 13, col: 'f', bus: true } },
    { net: 'g', name: 'GND', kind: 'gnd', from: { row: 13, col: 'j', bus: true }, to: { row: 14, col: 'a', bus: true } },
    { net: 'g', name: 'GND', kind: 'gnd', from: { row: 14, col: 'e', bus: true }, to: { row: 14, col: 'f', bus: true } },
  ]);
  assert.ok(to.every((h) => /^\d+[a-j]$/.test(h)), 'every hole has a column');
  assert.deepEqual(verifyLayout(lay), []);
});

test('three bus nets: row 10 left and right, then row 11 left', () => {
  const mod = { ref: 'M', name: 'M', facts: { kind: 'module', pins: 'ABCDEFGHI'.split('').map((label) => ({ label, kind: 'io' })) } };
  const nets = [
    { id: 'g1', name: 'G1', kind: 'gnd', conns: [['M', 'A'], ['M', 'B'], ['M', 'C']] },
    { id: 'g2', name: 'G2', kind: 'gnd', conns: [['M', 'D'], ['M', 'E'], ['M', 'F']] },
    { id: 'p', name: 'P', kind: 'v33', conns: [['M', 'G'], ['M', 'H'], ['M', 'I']] },
  ];
  const lay = layoutBreadboard([mod], nets, MINI);
  assert.deepEqual(lay.buses, [{ net: 'g1', row: 10, half: 'L' }, { net: 'g2', row: 10, half: 'R' }, { net: 'p', row: 11, half: 'L' }]);
  assert.deepEqual(lay.wires.map((w) => w.to.row + w.to.col), ['10a', '10b', '10c', '10f', '10g', '10h', '11a', '11b', '11c']);
  assert.equal(lay.rows, 11);
  assert.deepEqual(verifyLayout(lay), []);
});

test('placement order: board first, then most wire ends, then most pins; the other edge when one is full', () => {
  const mod = (ref, n) => ({ ref, name: ref, facts: { kind: 'module', pins: Array.from({ length: n }, (_, i) => ({ label: `P${i}`, kind: 'io' })) } });
  const wire = (ref, k) => Array.from({ length: k }, (_, i) => ({ id: `${ref}${i}`, conns: [[ref, `P${i}`], ['X', `${i}`]] }));
  // B has more wire ends than A, so B goes first even though A is first in the list. The board always goes first.
  const lay = layoutBreadboard([mod('A', 3), mod('B', 3), board()], [...wire('A', 1), ...wire('B', 2), { id: 'u', conns: [['U1', 'D1'], ['X', '9']] }], MINI);
  assert.deepEqual(lay.parts.map((p) => [p.ref, p.rows, p.col]), [['U1', [1, 7], undefined], ['B', [9, 11], 'a'], ['A', [9, 11], 'j']]);
  // Same ends: more pins first (C with 4 pins before D with 2).
  const tie = layoutBreadboard([mod('D', 2), mod('C', 4)], [...wire('D', 1), ...wire('C', 1)], MINI);
  assert.deepEqual(tie.parts.map((p) => [p.ref, p.rows, p.col]), [['C', [1, 4], 'a'], ['D', [1, 2], 'j']]);
  // Same ends and pins: project order.
  const same = layoutBreadboard([mod('E', 2), mod('F', 2), mod('G', 2), mod('H', 2)], [...wire('E', 1), ...wire('F', 1), ...wire('G', 1), ...wire('H', 1)], MINI);
  assert.deepEqual(same.parts.map((p) => p.ref), ['E', 'F', 'G', 'H']);
  const rev = layoutBreadboard([mod('H', 2), mod('G', 2), mod('F', 2), mod('E', 2)], [...wire('E', 1), ...wire('F', 1), ...wire('G', 1), ...wire('H', 1)], MINI);
  assert.deepEqual(rev.parts.map((p) => p.ref), ['H', 'G', 'F', 'E']);
  // Each part goes to the edge with the most free rows: R1 (most ends) left rows 1-14; then L1, L2 and Z at the
  // right edge (rows 1-10, 12-13, 15-17). Z ends exactly at row 17, the last row.
  const fill = layoutBreadboard([mod('L1', 10), mod('R1', 14), mod('L2', 2), mod('Z', 3)], [...wire('R1', 4), ...wire('L1', 3), ...wire('L2', 2), ...wire('Z', 1)], MINI);
  assert.deepEqual(fill.parts.map((p) => [p.ref, p.rows, p.col]), [['R1', [1, 14], 'a'], ['L1', [1, 10], 'j'], ['L2', [12, 13], 'j'], ['Z', [15, 17], 'j']]);
  assert.deepEqual(fill.problems, []);
  // One row more and Z does not fit at either edge.
  const over = layoutBreadboard([mod('L1', 11), mod('R1', 14), mod('L2', 2), mod('Z', 3)], [...wire('R1', 4), ...wire('L1', 3), ...wire('L2', 2), ...wire('Z', 1)], MINI);
  assert.deepEqual(over.problems, [{ code: 'too_big', detail: 'Z' }]);
});

test('rail choices: equal ground nets, a voltage of 0, and a printed label before another name', () => {
  // Two ground nets with the same number of ends: the first one in the wiring goes to the rail.
  const nets = [
    { id: 'g1', name: 'G1', kind: 'gnd', conns: [['U1', 'GND'], ['D1', 'K']] },
    { id: 'g2', name: 'G2', kind: 'gnd', conns: [['R1', '1'], ['R1', '2']] },
  ];
  const lay = layoutBreadboard([board(), res, led], nets);
  assert.deepEqual(lay.wires.filter((w) => w.to.rail).map((w) => w.net), ['g1', 'g1']);
  // A signal with rail 0 is not a supply voltage.
  const zero = layoutBreadboard([board(), led], [{ id: 's', name: 'S', kind: 'sig', rail: 0, conns: [['U1', 'D1'], ['D1', 'A']] }]);
  assert.ok(!zero.wires.some((w) => w.to.rail));
  // The printed label of a pin wins over another pin's other name.
  const mod = { ref: 'M', name: 'M', facts: { kind: 'module', pins: [{ label: 'Y', kind: 'io' }, { label: 'X', kind: 'io', also: ['Y'] }] } };
  const lay2 = layoutBreadboard([mod], [{ id: 'n', conns: [['M', 'Y'], ['Q', '1']] }]);
  assert.deepEqual(lay2.wires[0].from, { row: 1, col: 'b' });
});

test('breadboard view texts', () => {
  assert.equal(BB_TEXT.size({ name: 'Mini', rows: 17, rails: 0 }), 'A layout for Mini: 17 rows, no power rails.');
  assert.equal(BB_TEXT.size({ name: 'Half', rows: 30, rails: 4 }), 'A layout for Half: 30 rows, 4 power rail lines.');
  assert.equal(
    BB_TEXT.noSize(DEFAULT_BOARD),
    'This project has no breadboard with a known size (bb_rows and bb_rails in its data). This layout is for a full-size breadboard with 63 rows and 4 power rail lines. Count the rows on your breadboard before you start.'
  );
  assert.equal(BB_TEXT.stopWire('Clock', 'SDA'), 'Do not connect this wire. Clock has no pin SDA.');
  assert.deepEqual(BB_TEXT.unknown, 'Some wires go to a pin that the part does not have.');
  assert.deepEqual(BB_TEXT.unknownDo, 'Do not connect these wires. Correct the wiring first:');
  assert.equal(BB_TEXT.blocked, 'Pinbin cannot show a safe breadboard layout for this project.');
  assert.equal(BB_TEXT.shared, 'Two connections would share one strip of holes, and that can cause a short circuit.');
  assert.equal(BB_TEXT.noRoom, 'The breadboard has no free row for the power and ground wires.');
  assert.equal(BB_TEXT.followMap, 'Follow the Map and the Build guide.');
  assert.equal(BB_TEXT.bus, 'This breadboard has no power rails. Each power connection and each ground connection has its own free strip of 5 holes. Pinbin calls it a bus strip.');
  assert.equal(BB_TEXT.apart, 'These ground connections do not go to the − rail, because the wiring keeps them apart from the main ground:');
  assert.equal(BB_TEXT.apartDo, 'Do not connect them to the − rail.');
  assert.equal(BB_TEXT.tooBig, 'These parts do not fit on this breadboard:');
  assert.equal(BB_TEXT.tooBigDo, 'Use a larger breadboard, or connect them with jumper wires.');
});

test('which connections go to a + rail: supply voltages only, never battery or ground', () => {
  const plus = (net) => layoutBreadboard([board()], [net]).wires.filter((w) => w.to.rail).map((w) => w.to.rail);
  assert.deepEqual(plus({ id: 'b', name: 'B', kind: 'bat', rail: 4, conns: [['U1', '5V'], ['U1', '3V3']] }), []);
  assert.deepEqual(plus({ id: 's', name: 'S', kind: 'sig', rail: 5, conns: [['U1', '5V'], ['U1', 'D1']] }), ['top+', 'top+']);
  assert.deepEqual(plus({ id: 'x', name: 'X', kind: 'sig', conns: [['U1', '5V'], ['U1', 'D1']] }), []);
  assert.deepEqual(plus({ id: 'v', name: 'V', kind: 'v5', conns: [['U1', '5V'], ['U1', 'D1']] }), ['top+', 'top+']);
  assert.deepEqual(plus({ id: 'g', name: 'G', kind: 'gnd', rail: 3, conns: [['U1', 'GND'], ['U1', 'D1']] }), ['top-', 'top-']);
  // Without rails, a battery connection is not a power bus: it keeps its own wires.
  const mini = layoutBreadboard([board()], [{ id: 'b', name: 'B', kind: 'bat', rail: 4, conns: [['U1', '5V'], ['U1', 'D1']] }], MINI);
  assert.deepEqual(mini.buses, []);
});

test('a switch or resistor in a chain has two independent wires, even on a board with rails', () => {
  for (const kind of ['switch', 'resistor']) {
    const part = { ref: 'X', facts: { kind, pins: ['A', 'B'].map(label => ({ label, kind: 'io' })) } };
    const net = { id: 's', kind: 'bat', chain: true, conns: [['cell', '+'], ['X', 'A'], ['X', 'B'], ['load', 'in']] };
    for (const size of [MINI, FULL]) {
      const lay = layoutBreadboard([part], [net], size);
      assert.equal(lay.ok, true);
      assert.equal(lay.wires.length, 2);
      const [a, b] = lay.wires;
      assert.deepEqual(a.from, { off: 'cell', pin: '+' });
      assert.deepEqual(b.to, { off: 'load', pin: 'in' });
      assert.notEqual(a.net, b.net);
      assert.equal(a.to.row, lay.holes[0].row);
      assert.equal(b.from.row, lay.holes[1].row);
      assert.notEqual(a.to.row, b.from.row);
      const bridge = { net: a.net, from: a.to, to: b.from };
      assert.ok(verifyLayout({ ...lay, wires: [bridge] }).some(p => p.code === 'mixed_strip'));
      const broken = layoutBreadboard([part], [{ ...net, conns: net.conns.slice(1) }], size);
      assert.equal(broken.ok, false);
      assert.deepEqual(broken.wires, []);
      const rail = layoutBreadboard([part], [{ ...net, kind: 'v33' }], size);
      assert.equal(rail.wires.length, 2);
      assert.ok(rail.wires.every(w => !w.to.rail && !w.from.rail));
    }
  }
});

test('uncertain physical pin order stops placement for wired parts only', () => {
  for (const suspect of [board({ unverified: ['pins'] }), board({ unverified: ['header_spacing'] }),
    { ...board(), source_check: { facts: { pins: 'not_found' } } }, { ...board(), src: { source_check: { stale: true } } }]) {
    const lay = layoutBreadboard([suspect], [{ id: 'a', conns: [['U1', 'D1'], ['X', 'a']] }]);
    assert.equal(lay.ok, false);
    assert.deepEqual(lay.wires, []);
    assert.deepEqual(lay.problems, [{ code: 'pin_order', detail: 'U1' }]);
    assert.equal(layoutBreadboard([suspect], []).ok, true);
  }
  assert.ok(BB_TEXT.pinOrder.includes('cannot assign holes'));
});

if (failures) {
  console.error(`✗ ${failures} breadboard test(s) failed`);
  process.exit(1);
}
console.log('✓ breadboard tests passed');
