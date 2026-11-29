// Breadboard layout engine (app/static/js/breadboard.js). Expected holes are worked out by hand from the
// standard breadboard geometry: a..e and f..j are separate strips; the gap puts f three holes after e.
import assert from 'node:assert/strict';
import { layoutBreadboard, straddleColumns, stripOf, endText, verifyLayout, OFF_REASON } from '../app/static/js/breadboard.js';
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

const board = (extra = {}) => ({ ref: 'U1', name: 'XIAO', facts: { ...xiaoEsp32c3Facts(), kind: 'mcu', header_spacing: 6, ...extra } });
const led = { ref: 'D1', name: 'LED', facts: { kind: 'led', pins: [{ label: 'A', kind: 'io' }, { label: 'K', kind: 'gnd' }] } };
const res = { ref: 'R1', name: 'R', facts: { kind: 'resistor' } };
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
  assert.deepEqual(lay.parts.map((p) => [p.ref, p.type, p.rows]), [['U1', 'dual', [1, 7]], ['R1', 'two_leg', [9, 13]], ['D1', 'two_leg', [15, 16]]]);
  assert.deepEqual(lay.parts[0].cols, { left: 'c', right: 'g' });
  // D1 is the 2nd left pin (row 2, column c); its nearest free hole is b (d is under the board).
  // GND is the 2nd right pin (row 2, column g); f is under the board, so the wire uses h.
  assert.deepEqual(lay.wires, [
    { net: 's', name: 'Signal', kind: 'sig', from: { row: 2, col: 'b' }, to: { row: 9, col: 'b' } },
    { net: 'l', name: 'LED', kind: 'sig', from: { row: 13, col: 'b' }, to: { row: 15, col: 'b' } },
    { net: 'g', name: 'GND', kind: 'gnd', from: { row: 16, col: 'b' }, to: { rail: 'top-' } },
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
      assert.ok(!strips.has(stripOf(r, 'a')));
      strips.add(stripOf(r, 'a'));
    }
  }
});

test('board without header spacing stays off the board', () => {
  const lay = layoutBreadboard([board({ header_spacing: undefined }), res, led], BLINK);
  assert.deepEqual(lay.parts[0], { ref: 'U1', name: 'XIAO', type: 'off', reason: 'no_spacing' });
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
  const lay = layoutBreadboard([board(), res, led, { ref: 'Z', name: 'Unused', facts: { kind: 'led' } }], BLINK, { size: 'half' });
  assert.equal(lay.ok, true);
  assert.ok(!lay.parts.some((p) => p.ref === 'Z'));
  const big = { ref: 'M', name: 'Big', facts: { kind: 'module', pins: Array.from({ length: 31 }, (_, i) => ({ label: `P${i}`, kind: 'io' })) } };
  const l2 = layoutBreadboard([big], [{ id: 'n', name: 'N', kind: 'sig', conns: [['M', 'P0'], ['Q', '1']] }], { size: 'half' });
  assert.deepEqual(l2.problems, [{ code: 'too_big', detail: 'Big' }]);
});

test('safety check finds each fault in a layout', () => {
  const ok = layoutBreadboard([board(), res, led], BLINK);
  assert.deepEqual(verifyLayout(ok), []);
  const codes = (lay) => verifyLayout(lay).map((p) => p.code);
  assert.deepEqual(codes({ size: 'full', holes: [{ ref: 'A', pin: '1', row: 5, col: 'a' }, { ref: 'B', pin: '1', row: 5, col: 'e' }] }), ['shared_strip']);
  assert.deepEqual(codes({ size: 'full', holes: [{ ref: 'A', pin: '1', row: 5, col: 'e' }, { ref: 'B', pin: '1', row: 5, col: 'f' }] }), []); // e and f: two strips
  assert.deepEqual(codes({ size: 'full', holes: [{ ref: 'A', pin: '1', row: 5, col: 'a' }], wires: [{ from: { row: 5, col: 'a' }, to: { rail: 'top-' } }] }), ['hole_twice']);
  assert.deepEqual(codes({ size: 'full', covered: [{ row: 2, col: 'd' }], wires: [{ from: { row: 2, col: 'd' }, to: { rail: 'top-' } }] }), ['under_board']);
  assert.deepEqual(codes({ size: 'half', holes: [{ ref: 'A', pin: '1', row: 31, col: 'a' }, { ref: 'A', pin: '2', row: 0, col: 'b' }, { ref: 'A', pin: '3', row: 3, col: 'z' }] }), ['off_board', 'off_board', 'off_board']);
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
  assert.deepEqual(layoutBreadboard([mod(30)], net, { size: 'half' }).problems, []);
  assert.equal(layoutBreadboard([mod(30)], net, { size: 'half' }).rows, 30);
  const dual = (n) => ({ ref: 'B', name: 'B', facts: { kind: 'mcu', header_spacing: 6, pins: Array.from({ length: 2 * n }, (_, i) => ({ label: `P${i}`, kind: 'io', side: i < n ? 'L' : 'R' })) } });
  const dn = [{ id: 'n', name: 'N', kind: 'sig', conns: [['B', 'P0'], ['Q', '1']] }];
  assert.deepEqual(layoutBreadboard([dual(30)], dn, { size: 'half' }).problems, []);
  assert.deepEqual(layoutBreadboard([dual(31)], dn, { size: 'half' }).problems, [{ code: 'too_big', detail: 'B' }]);
  const r = { ref: 'R', name: 'R', facts: { kind: 'resistor' } };
  const rn = [{ id: 'n', name: 'N', kind: 'sig', conns: [['R', '1'], ['B', 'P0']] }];
  // Board rows 1-25, gap row 26, resistor needs rows 27-31: row 31 is past the 30 rows of a half-size board.
  assert.deepEqual(layoutBreadboard([dual(25), r], [...dn, ...rn], { size: 'half' }).problems, [{ code: 'too_big', detail: 'R' }]);
  assert.deepEqual(layoutBreadboard([dual(24), r], [...dn, ...rn], { size: 'half' }).problems, []); // resistor in rows 26-30
  assert.equal(layoutBreadboard([dual(24), r], [...dn, ...rn], { size: 'half' }).rows, 30);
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

if (failures) {
  console.error(`✗ ${failures} breadboard test(s) failed`);
  process.exit(1);
}
console.log('✓ breadboard tests passed');
