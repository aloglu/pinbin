// The small functions behind the checks of the electricity: which contacts can close together, what belongs together, and if the diode beside a coil leads its push around. Each number is worked out by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { guardOf } from '../../pinbin/static/js/engine/limits.js';
import { choices, lit, solve, splitWays } from '../../pinbin/static/js/engine/solve.js';

const button = (id, a = 'x', b = 'y') => ({ id, o: { id }, press: 1, a, b }), named = l => l.map(c => c.map(w => w.id).join('+')).sort(), buttons = n => Array.from({ length: n }, (_, i) => button('b' + i));

test('up to 8 buttons: every combination. More: alone, in pairs and all together, and Pinbin says so', () => {
  const three = choices(buttons(3)); assert.equal(three.partial, false); assert.deepEqual(named(three), ['', 'b0', 'b0+b1', 'b0+b1+b2', 'b0+b2', 'b1', 'b1+b2', 'b2']);
  const eight = choices(buttons(8)); assert.equal(eight.partial, false); assert.equal(new Set(named(eight)).size, 256);
  const nine = choices(buttons(9)), l = named(nine); assert.equal(nine.partial, true); assert.equal(l.length, 47); assert.equal(new Set(l).size, 47); // 1 + 9 + 36 + 1
  assert.deepEqual([0, 1, 2, 9].map(n => nine.filter(c => c.length == n).length), [1, 9, 36, 1]); for (const k of ['b0', 'b8', 'b0+b8', 'b7+b8', 'b0+b1+b2+b3+b4+b5+b6+b7+b8']) assert.ok(l.includes(k), k);
  assert.deepEqual(nine.map(c => c.length), nine.map(c => c.length).sort((a, b) => a - b), 'the fewest contacts first, so that a message names only what is necessary');
});
test('a switch stands in one position at a time, or between them, and other contacts have nothing to do with it', () => {
  const o = { id: 's' }, two = { id: 't' }, at = (o, id, at) => ({ id, o, at, a: 'x', b: 'y' }), wire = { id: 'r', o: { id: 'r' }, ohm: 5 };
  assert.deepEqual(named(choices([at(o, 'left1', 'left'), at(o, 'left2', 'left'), at(o, 'right', 'right')])), ['', 'left1+left2', 'right']);
  assert.deepEqual(named(choices([at(o, 'left', 'left'), at(o, 'right', 'right'), at(two, 'on', 'on'), button('b'), wire])).length, 12); // 3 positions × 2 × 2
});
test('what shares a connection stays together, and so does one switch', () => {
  const way = (id, a, b, more = {}) => ({ id, o: { id }, a, b, ...more }), ids = l => l.map(g => g.map(w => w.id).join('')).sort();
  assert.deepEqual(ids(splitWays([way('a', '5V', 'x'), way('b', 'x', 'GND'), way('c', '5V', 'y'), way('d', 'y', 'GND'), way('e', '5V', 'GND')], ['5V', 'GND'])), ['ab', 'cd', 'e']);
  const s = { id: 's' }; assert.deepEqual(ids(splitWays([way('a', '5V', 'x', { o: s, at: 'left' }), way('b', '5V', 'y', { o: s, at: 'right' }), way('c', '5V', 'z')], ['5V', 'GND'])), ['ab', 'c'], 'its two positions are never closed together, so nobody may look at them alone');
  assert.deepEqual(ids(splitWays([way('a', '5V', 'x', { o: s }), way('b', '5V', 'y', { o: s })], ['5V', 'GND'])), ['a', 'b'], 'two ways of one part without positions are separate');
});
test('a resistor with both ends on the same connection changes nothing', () => {
  const r = (a, b, ohm) => ({ o: {}, a, b, ohm }), fixed = () => [{ net: 'P', v: 5, kind: 'p' }, { net: 'GND', v: 0, kind: 'minus' }], s = solve([], [['x', 'same']], fixed, [r('P', 'x', 100), r('x', 'GND', 100), r('x', 'same', 10)]); assert.ok(Math.abs(s.of('x') - 2.5) < 1e-9); assert.ok(Math.abs(s.out('P') - .025) < 1e-9);
  const one = u => lit([], [], () => [{ net: 'P', v: 5, kind: 'p' }, { net: 'GND', v: 0, kind: 'minus' }], [], [{ o: {}, a: 'P', b: 'GND', ma: 10, ...u }]); for (const u of [{}, { one: 1 }]) { const w = { o: {}, a: 'P', b: 'GND', ma: 10, ...u }, q = lit([], [], fixed, [], [w]); assert.ok(Math.abs(q.through(w) - 10) < 1e-6); } assert.ok(one({}));
  const back = { o: {}, a: 'GND', b: 'P', ma: 10, one: 1 }; assert.equal(lit([], [], fixed, [], [back]).through(back), 0, 'it lets nothing through the wrong way');
});

// ---- The diode beside a coil. The coil needs 100 mA, so all that is on the way around must stay below 5 V / 0.1 A = 50 Ω
const coil = { o: { id: 'coil' }, a: 'top', b: 'low', ma: 100, coil: 1 }, diode = (id, a, b, max = 1000) => ({ id, o: { id }, a, b, diode: 1, v: .7, max }), ohm = (a, b, ohm, more = {}) => ({ o: { id: 'r' + a + b }, a, b, ohm, ...more });
const guard = (ways, supplies = [], c = coil, ends = ['top', 'low']) => { const g = guardOf([c, ...ways], c, ...ends, supplies); return [g.status, ...(g.diodes || []).map(d => d.id)]; };
test('one diode beside the coil', () => {
  assert.deepEqual(guard([diode('d', 'low', 'top')]), ['ok']); assert.deepEqual(guard([diode('d', 'top', 'low')]), ['none']); assert.deepEqual(guard([]), ['none']);
  assert.deepEqual(guard([diode('d', 'low', 'top', 100)]), ['ok']); assert.deepEqual(guard([diode('d', 'low', 'top', 99)]), ['small', 'd']); assert.deepEqual(guard([{ ...diode('d', 'low', 'top'), max: undefined }]), ['missing', 'd']);
  assert.deepEqual(guard([diode('bad', 'low', 'top', 10), { ...diode('ask', 'low', 'top'), max: undefined }]), ['missing', 'ask']); assert.deepEqual(guard([diode('bad', 'low', 'top', 10), diode('good', 'low', 'top')]), ['ok'], 'one good diode is enough');
  assert.deepEqual(guard([diode('a', 'low', 'm', 10), diode('b', 'm', 'top')]), ['small', 'a'], 'of two in a row, only the weak one'); assert.deepEqual(guard([{ ...diode('a', 'low', 'm'), max: undefined }, diode('b', 'm', 'top')]), ['missing', 'a']);
  assert.deepEqual(guard([{ ...diode('own', 'low', 'top'), o: coil.o }]), ['none'], 'a way inside the coil itself is not beside it');
});
test('resistors on the way around, in both directions and on the shortest way', () => {
  assert.deepEqual(guard([ohm('low', 'm', 50), diode('d', 'm', 'top')]), ['ok']); assert.deepEqual(guard([ohm('m', 'low', 50), diode('d', 'm', 'top')]), ['ok']); assert.deepEqual(guard([ohm('low', 'm', 51), diode('d', 'm', 'top')]), ['none']);
  assert.deepEqual(guard([diode('d', 'low', 'm'), ohm('m', 'n', 30), ohm('n', 'top', 30)]), ['none'], 'two resistors add up'); assert.deepEqual(guard([diode('d', 'low', 'm'), ohm('m', 'n', 30), ohm('n', 'top', 30), ohm('m', 'top', 20)]), ['ok']);
  assert.deepEqual(guard([ohm('low', 'a', 40), ohm('low', 'b', 5), ohm('b', 'a', 5), ohm('a', 'm', 30), diode('d', 'm', 'top')]), ['ok'], 'the first way is too long, and another one is not: 5 + 5 + 30');
  assert.deepEqual(guard([ohm('low', 'm', 0, { sense: 1 }), diode('d', 'm', 'top')]), ['none'], 'a sensor holds back more in the dark'); assert.deepEqual(guard([{ o: {}, a: 'low', b: 'm', ma: 5 }, diode('d', 'm', 'top')]), ['none'], 'a motor is no way around');
});
test('a coil between two pins: the way around goes over plus and ground', () => {
  const pins = { ...coil, a: 'A', b: 'B' }, four = [diode('d1', 'B', '5V'), diode('d2', 'GND', 'A'), diode('d3', 'A', '5V'), diode('d4', 'GND', 'B')], go = (ways, s = ['5V'], ends = ['A', 'B']) => guard(ways, s, pins, ends);
  assert.deepEqual(go(four), ['ok']); assert.deepEqual(go(four, ['5V'], ['B', 'A']), ['ok']); assert.deepEqual(go(four, []), ['none'], 'without a supply, plus leads nowhere');
  for (const n of [0, 1]) assert.deepEqual(go(four.filter((_, i) => i != n)), ['none'], `d${n + 1} is missing`); assert.deepEqual(go(four.map(d => d.id == 'd1' ? diode('d1', 'B', '5V', 50) : d)), ['small', 'd1']); assert.deepEqual(go(four.map(d => d.id == 'd2' ? { ...d, max: undefined } : d)), ['missing', 'd2']);
  const with2 = (a, b) => [ohm('B', 'm', a), diode('d1', 'm', '5V'), ohm('GND', 'n', b), diode('d2', 'n', 'A')]; assert.deepEqual(go(with2(25, 25)), ['ok']); assert.deepEqual(go(with2(26, 25)), ['none'], 'both resistors are on one way');
  assert.deepEqual(guard([diode('d', 'low', '5V'), diode('e', 'GND', 'top')], ['5V'], coil, ['5V', 'low']), ['ok'], 'one end on plus: the diode beside it does it'); assert.deepEqual(guard([diode('e', 'GND', 'B')], ['5V'], coil, ['5V', 'B']), ['none']); assert.deepEqual(guard([diode('e', 'A', '5V')], ['5V'], coil, ['A', 'GND']), ['none'], 'plus does not lead to the pin');
});
