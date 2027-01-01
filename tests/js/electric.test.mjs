// The electricity of a project on a breadboard: what Pinbin stops, with its full words, and what it lets through. Each number is worked out by hand from the invented records in every-piece.mjs:
// the board has 5 V, a pin gives 10 mA and all pins together 30 mA. A lamp takes 2 V and up to 20 mA. A horn takes 100 mA. So a lamp with 300 Ω gets (5 − 2) / 300 = 10 mA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../../pinbin/static/js/engine/core.js';
import { FIT, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { castOf, electric } from '../../pinbin/static/js/engine/project.js';
import { choices, lit, solve, splitWays } from '../../pinbin/static/js/engine/solve.js';
import { take } from '../../pinbin/static/js/records.js';
import { parts } from './every-piece.mjs';

take({ version: 1, part: parts, buy: [], project: [], build: [], draft: [] }); takeFits();
FIT.main.spare['3V3'] = 500; // The extra supply in these circuits can give 500 mA.
const other = (id, change, f) => { const was = FIT[id]; FIT[id] = { ...was, ...change }; try { return f(); } finally { FIT[id] = was; } }, ohm = (n, f, watt = 5) => other('r300', { ways: [{ from: '1', to: '2', ohm: n, watt }] }, f);
const LEFT = 'Plus and minus do not touch', END = ' Do not build this. Tell your agent.', out = (...n) => n.map(n => `const byte ${n} = 2; pinMode(${n}, OUTPUT);`).join('\n'), reads = 'const byte IN = 2; pinMode(IN, INPUT);'; // Pins that give, and one that reads
// The parts, by id and legs. lamp_1 and lamp_2 are two lamps. The result is without the last line, which is always the same
const el = (things, program = '', more = {}) => { const data = { board: 'main', with: Object.fromEntries(Object.entries(things).map(([id, legs]) => [id, { part: id.split('_')[0], legs }])) }, pins = [...program.matchAll(/(\w+) = /g)].map(m => m[1]);
  return JSON.parse(JSON.stringify(electric({ data, cast: castOf(data), program, plan: { pin: Object.fromEntries(pins.map(n => [n, 'U.2'])) }, wires: () => [], wiresOf: id => ['w-' + id], LEG: {}, loose: {}, ...more })).replaceAll('\u00a0', ' ')).filter(c => c[1] != LEFT); };
const stops = (l, ...want) => assert.deepEqual(l, want.map(([t, b, on]) => ['stop', t, b + END, on])), lamp = (n = '', from = 'A', to = 'GND') => ({ [`r300${n}`]: { 1: from, 2: 'x' + n }, [`lamp${n}`]: { plus: 'x' + n, minus: to } });

test('a light needs a resistor, with enough Ω', () => {
  stops(el({ lamp: { plus: 'A', minus: 'GND' } }, out('A')), ['The lamp has no resistor', 'Nothing holds the electricity back, so far too much goes through the lamp.', ['lamp']]);
  for (const n of [2, 3]) { const l = Array.from({ length: n }, (_, i) => `lamp_${i + 1}`); stops(other('lamp', { ways: [{ from: 'plus', to: 'minus', v: 2.5, max: 20, one: 1 }] }, () => el(Object.fromEntries(l.map((id, i) => [id, { plus: i ? 'x' + i : '5V', minus: i == n - 1 ? 'GND' : 'x' + (i + 1) }])))), ['Lamp 1 has no resistor', 'Nothing holds the electricity back, so far too much goes through lamp 1.', l]); } // Two or three in a row are no resistor
  stops(ohm(100, () => el(lamp('', '5V'))), ['Too much goes through the lamp', 'About 30 mA goes through the lamp. It can take 20 mA. It needs a resistor with more Ω.', ['r300', 'lamp']]);
  assert.deepEqual(ohm(150, () => el(lamp('', '5V'))).map(c => [c[0], c[1]]), [['check', 'The lamp is close to its limit']], 'at 20 mA nominal, high USB volts and -5 % gives Check first');
  assert.deepEqual(ohm(180, () => el(lamp('', '5V'))), [['none', 'The lamp has a resistor', 'With 180 Ω, about 17 mA goes through the lamp. It can take 20 mA.', ['r300', 'lamp'], 'lamp/0 main']], 'safe margin keeps normal text');
  const low = el({ lamp_1: { plus: '5V', minus: 'x' }, lamp_2: { plus: 'x', minus: 'y' }, lamp_3: { plus: 'y', minus: 'z' }, r300: { 1: 'z', 2: 'GND' } }); assert.deepEqual(low.map(c => [c[1], c[2]]), [1, 2, 3].map(n => [`Lamp ${n} has a resistor`, `With 300 Ω, about 0 mA goes through lamp ${n}. It can take 20 mA.`])); // 6 V is more than 5 V
});
test('two ways into one light add up', () => {
  const two = n => ohm(n, () => el({ r300_1: { 1: '5V', 2: 'x' }, r300_2: { 1: '5V', 2: 'x' }, lamp: { plus: 'x', minus: 'GND' } }));
  stops(two(160), ['Too much goes through the lamp', 'About 38 mA goes through the lamp. It can take 20 mA. It needs a resistor with more Ω.', ['r300_1', 'lamp', 'r300_2']]); // 18.75 mA each, so one alone looks right
  assert.deepEqual(two(300).map(c => [c[0], c[1]]), [['check', 'The lamp is close to its limit']]);
  assert.deepEqual(two(360), [['none', 'The lamp has a resistor', 'At most 17 mA goes through the lamp. It can take 20 mA.', ['r300_1', 'lamp', 'r300_2'], 'lamp/0 main']]);
});
test('plus goes straight to minus', () => {
  const short = (b, on) => ['Plus can touch minus', b + ' goes straight to minus. Wires can get very hot.', on]; stops(el({ push: { x: '5V', y: 'GND' } }), short('When you use the button, plus', ['push'])); stops(el({ eye: { 1: '5V', 2: 'GND' } }), short('Plus', ['eye']));
  stops(el({ eye: { 1: '5V', 2: 'x' }, push: { x: 'x', y: 'GND' } }), short('When you use the button, plus', ['eye', 'push']));
  stops(el({ valve: { C: 'z', B: 'A', E: 'GND' }, r300: { 1: '5V', 2: 'z' } }, out('A')), ['The valve has no resistor', 'Far too much can go from the pin into the valve. Both can break.', ['valve']]);
});
test('one thing on a pin needs more than the pin gives', () => {
  const more = (who, n, on) => [`${who} needs more than a pin can give`, `It needs about ${n} mA, and a pin of the tiny board can give 10 mA. It needs a transistor in between.`, on], all = (n, on) => ['The pins together give too much', `It is about ${n} mA, and all pins of the tiny board together can give 30 mA.`, on];
  stops(el({ horn: { plus: 'A', minus: 'GND' } }, out('A')), more('The horn', 100, ['horn']), all(100, ['horn'])); stops(el({ r1000: { 1: 'A', 2: 'x' }, horn: { plus: 'x', minus: 'GND' } }, out('A')), more('The horn', 100, ['r1000', 'horn']), all(100, ['r1000', 'horn']));
  stops(ohm(200, () => el({ r300: { 1: 'A', 2: 'GND' } }, out('A'))), more('The 300 Ω resistor', 25, ['r300'])); stops(ohm(250, () => el({ lamp: { plus: '5V', minus: 'x' }, r300: { 1: 'x', 2: 'A' } }, out('A'))), more('The lamp', 12, ['lamp', 'r300'])); // This pin takes the electricity
  stops(other('push', { ways: [{ from: 'x', to: 'y', ma: 5, coil: 0 }] }, () => el({ horn: { plus: 'A', minus: 'm' }, push: { x: 'm', y: 'GND' } }, out('A'))), more('The horn', 100, ['horn', 'push']), all(100, ['horn', 'push'])); // The larger of the two
  stops(el({ horn: { plus: 'A', minus: 'GND' }, ...lamp() }, out('A')), more('The horn', 100, ['horn']), all(110, ['horn', 'r300', 'lamp'])); // It says this once, and not again for the pin
});
test('a servo makes its pin give power, if the program has one', () => {
  const servo = t => el({ horn: { plus: 'A', minus: 'GND' } }, 'const byte A = 2;\n' + t);
  assert.equal(servo('Servo s; s.attach(A);').filter(c => c[0] == 'stop').length, 2);
  assert.equal(servo('Servo s; s.attach(A, 500, 2400);').filter(c => c[0] == 'stop').length, 2);
  for (const t of ['tool.attach(A);', 'Servo s; s.write(A);', 'Servo s; s.attach(A); pinMode(A, INPUT);']) {
    const l = servo(t); assert.equal(l.filter(c => c[0] == 'stop').length, 0, t); assert.ok(l.some(c => c[0] == 'check' && /cannot read from the program/.test(c[1])), t);
  }
});
test('several things on one pin add up, also behind a button or inside one part', () => {
  const more = (who, n, on, how = 'They are on', max = 10) => [`${who} need${/ and /.test(who) ? '' : 's'} more than a pin can give`, `${how} the same pin. Together they need about ${n} mA, and a pin of the tiny board can give ${max} mA. Each needs its own pin, or a transistor in between.`, on];
  stops(el({ ...lamp('_1'), ...lamp('_2') }, out('A')), more('Lamp 1 and lamp 2', 20, ['r300_1', 'lamp_1', 'r300_2', 'lamp_2'])); stops(el({ lamp_1: { plus: '5V', minus: 'x' }, r300_1: { 1: 'A', 2: 'x' }, lamp_2: { plus: '5V', minus: 'y' }, r300_2: { 1: 'A', 2: 'y' } }, out('A')), more('Lamp 1 and lamp 2', 20, ['lamp_1', 'r300_1', 'lamp_2', 'r300_2']));
  stops(el({ push: { x: 'A', y: 'm' }, ...lamp('_1', 'm'), ...lamp('_2', 'm') }, out('A')), more('Lamp 1 and lamp 2', 20, ['push', 'r300_1', 'lamp_1', 'r300_2', 'lamp_2']));
  assert.match(other('lamp', { ways: [...FIT.lamp.ways, { from: 'minus', to: 'plus', ohm: 1e7 }] }, () => el({ ...lamp('_1'), ...lamp('_2') }, out('A')))[0][1], /^Lamp 1 and lamp 2 need/, 'the names of what uses it, and not of the resistors');
  const colors = { ways: [{ from: 'C', to: 'B', v: 2, max: 20, one: 1 }, { from: 'C', to: 'E', v: 2, max: 20, one: 1 }] }; stops(other('valve', colors, () => el({ valve: { C: 'A', B: 'x', E: 'y' }, r300_1: { 1: 'x', 2: 'GND' }, r300_2: { 1: 'y', 2: 'GND' } }, out('A'))), more('The valve, 300 Ω resistor 1 and 300 Ω resistor 2', 20, ['valve', 'r300_1', 'r300_2']));
  stops(other('valve', { ways: [{ from: 'C', to: 'B', ohm: 800 }, { from: 'C', to: 'E', ohm: 800 }] }, () => el({ valve: { C: 'A', B: 'GND', E: 'GND' } }, out('A'))), more('The valve', 13, ['valve'], 'Two or more of its legs use')); // 6.25 mA each
  stops(el({ ...lamp(), r1000: { 1: 'A', 2: 'GND' } }, out('A')), more('The 300 Ω resistor, the lamp and the 1 kΩ resistor', 15, ['r300', 'lamp', 'r1000'])); const l = ['r10000_1', 'r10000_2', 'r10000_3']; stops(other('main', { pinMax: 1 }, () => el(Object.fromEntries(l.map(id => [id, { 1: 'A', 2: 'GND' }])), out('A'))), more('10 kΩ resistor 1, 10 kΩ resistor 2 and 10 kΩ resistor 3', 1.5, l, undefined, 1));
  stops(el({ r1000_1: { 1: 'A', 2: 'GND' }, r1000_2: { 1: 'A', 2: 'GND' } }, out('A'))); // 5 and 5 is exactly the limit
});
test('one resistor before or behind two lights holds both back', () => {
  for (const legs of [{ plus: 'x', minus: 'GND' }, { plus: '5V', minus: 'x' }]) assert.deepEqual(el({ r300: { 1: 'A', 2: 'x' }, lamp_1: legs, lamp_2: legs }, out('A')).map(c => c[0]), ['none', 'none']); // Together 10 mA, not 20
  stops(ohm(200, () => other('main', { pinMax: 14 }, () => el({ r300: { 1: 'A', 2: 'm' }, ...Object.fromEntries([1, 2].flatMap(i => [[`r1000_${i}`, { 1: 'm', 2: 'y' + i }], [`push_${i}`, { x: 'y' + i, y: 'GND' }]])) }, out('A'))))); // 4.2 mA each, and 200 Ω alone would let 25 mA through
  assert.deepEqual(other('main', { pinMax: 12 }, () => el({ r300: { 1: 'A', 2: 'x' }, lamp: { plus: 'x', minus: 'GND' }, r1000: { 1: 'x', 2: 'GND' } }, out('A'))).map(c => c[0]), ['none'], 'real current out of pin A is (5 − 2) / 300 = 10 mA <= 12 mA');
  assert.match(ohm(200, () => other('main', { pinMax: 12 }, () => el({ r300: { 1: 'A', 2: 'x' }, lamp: { plus: 'x', minus: 'GND' }, r1000: { 1: 'x', 2: 'GND' } }, out('A'))))[0][2], /about 15 mA/); // (5 − 2) / 200 = 15 mA > 12 mA
});
test('ways that go around: back to the same pin, through plus, or twice through one switch', () => {
  stops(ohm(100, () => el({ r300_1: { 1: 'A', 2: 'x' }, r300_2: { 1: 'A', 2: 'x' }, r10000: { 1: 'x', 2: 'GND' } }, out('A')))); stops(el({ r1000: { 1: 'A', 2: '5V' }, horn: { plus: '5V', minus: 'GND' } }, out('A')));
  assert.ok(!other('valve', { ways: [{ from: 'C', to: 'B', press: 1 }, { from: 'B', to: 'E', press: 1 }] }, () => el({ valve: { C: '5V', B: 'IN', E: 'GND' } }, reads)).some(c => /touch/.test(c[1])), 'a switch closes one side at a time');
});
test('many things behind one button count together, and one thing behind two buttons counts once', () => {
  const l = [1, 2, 3, 4, 5].map(i => 'horn_' + i); stops(el({ push: { x: '5V', y: 'm' }, ...Object.fromEntries(l.map(id => [id, { plus: 'm', minus: 'GND' }])) }), ['Everything together needs too much', 'It is about 500 mA, and the USB cable gives 400 mA safely. It needs its own power, and Pinbin cannot plan that yet.', ['push', ...l]]);
  stops(other('horn', { ways: [{ from: 'plus', to: 'minus', ma: 300, one: 1, coil: 0 }] }, () => el({ push_1: { x: '5V', y: 'm' }, push_2: { x: '5V', y: 'm' }, horn: { plus: 'm', minus: 'GND' } })));
  assert.match(other('horn', { ways: [{ from: 'plus', to: 'minus', ma: 210, one: 1, coil: 0 }] }, () => el({ push_1: { x: '5V', y: 'm' }, push_2: { x: '5V', y: 'm' }, horn_1: { plus: 'm', minus: 'GND' }, horn_2: { plus: 'm', minus: 'GND' } }))[0][2], /^It is about 420 mA/);
});
test('a part that does not fit the volts of the board', () => {
  const screen = { pane: { GND: 'GND', VCC: '5V', SDA: 'SDA' } }, own = volts => other('push', { volts }, () => el({ push: { x: '5V', y: 'EYE' }, r10000: { 1: 'EYE', 2: 'GND' } })), at = t => ['The button does not fit 5 V', `It gets 5 V from the tiny board, and it is made for ${t} V.`, ['push']];
  stops(other('main', { volts: 3.3 }, () => el(screen)), ['The pane does not fit 3.3 V', 'The tiny board works with 3.3 V, and the pane is made for 5 V.', ['pane']]); stops(own([3, 3.6]), at('3 to 3.6')); stops(own([3.3, 3.3]), at('3.3')); stops(own([5, 6])); stops(own([2, 5])); stops(own([5.5, 6]), at('5.5 to 6'));
  stops(other('pane', { io: 3.3 }, () => el(screen)), ['The tiny board sends too much to the pane', 'Its signal pins can take 3.3 V, and the tiny board sends 5 V. It needs a part in between that lowers this.', ['pane']]); stops(other('pane', { io: 5 }, () => el(screen))); assert.equal(other('pane', { io: 4.9 }, () => el(screen)).length, 1); // The record says how much it takes, and nothing more is allowed
});
test('a leg without a wire, a wire to nowhere, and a part without numbers', () => {
  stops(el({ valve: { C: 'z', E: 'GND' }, r300: { 1: '5V', 2: 'z' } }), ['The valve has a leg without a wire', 'The plan does not say where leg B goes.', ['valve']]); stops(el({ push: { x: 'GND', y: 'lost' } }), ['The button has a wire that goes nowhere', 'Nothing else uses the connection lost, and the program does not name it.', ['push']]);
  assert.deepEqual(other('eye', { ways: undefined }, () => el({ eye: { 1: '5V', 2: 'GND' } })), [['check', 'Pinbin has no numbers for the eye', 'Nobody has entered how much electricity it needs, so no check covers it. Ask your agent for the maker’s sheet before you add power.', ['eye']]]);
});
test('a pin that reads needs something to rest on', () => {
  const push = { push: { x: 'GND', y: 'IN' } }, rest = [['stop', 'Pin 2 has nothing to rest on', 'The program reads this pin, but nothing keeps it at plus or minus while the switch is open. It would jump. The program must use INPUT_PULLUP. Tell your agent.', ['push']]]; assert.deepEqual(el({ ...push, r300: { 1: '5V', 2: 'GND' } }, reads), rest); assert.deepEqual(el(push, reads.replace('INPUT', 'INPUT_PULLUP')).map(c => c[0]), ['none']);
  for (const to of ['5V', 'GND']) stops(el({ push: { x: to == 'GND' ? '5V' : 'GND', y: 'IN' }, r10000: { 1: to, 2: 'IN' } }, reads)); assert.deepEqual(other('eye', { gives: ['2'], ways: [] }, () => el({ eye: { 1: '5V', 2: 'IN' }, ...push }, reads)).map(c => c[1]), ['Pinbin has no numbers for the eye', 'The button gets no power wire'], 'the part itself gives this signal');
});
test('what is right: a button without power, a transistor with nothing on it, and at most two sources', () => {
  const in2 = 'const byte IN = 2; pinMode(IN, INPUT_PULLUP);'; assert.deepEqual(el({ push_1: { x: 'GND', y: 'IN' }, push_2: { x: 'GND', y: 'IN' } }, in2), [['none', 'Button 1 and button 2 get no power wire', 'They only connect a signal wire to ground when you use them. No wire brings them power, so a wrong turn cannot break them.', ['push_1', 'w-push_1', 'push_2', 'w-push_2'], 'push/0']]);
  assert.deepEqual(el({ valve: { C: 'z', B: 'x', E: 'GND' }, r300: { 1: '5V', 2: 'z' }, r1000: { 1: 'A', 2: 'x' } }, out('A')), [], 'only a resistor hangs on it'); assert.deepEqual(el({ valve: { C: 'IN', B: 'x', E: 'GND' }, r1000: { 1: 'A', 2: 'x' } }, out('A') + in2), [], 'only a pin hangs on it'); const src = [1, 2, 3].map(n => ({ name: `${n}`, url: `https://maker.example/${n}`, say: '' })), sources = (id, f) => { const was = P[id]; P[id] = { ...was, src }; try { return f()[0][4]; } finally { P[id] = was; } };
  assert.equal(sources('lamp', () => el(lamp('', '5V'))), 'lamp/0 lamp/1 main'); assert.equal(sources('push', () => el({ push: { x: 'GND', y: 'IN' } }, in2)), 'push/0');
});
test('the wires of a layout must make the connections of the project, and no others', () => {
  const things = { r300: { 1: '5V', 2: 'x' }, lamp: { plus: 'x', minus: 'GND' } }, LEG = { 'r300.1': 'a1', 'r300.2': 'a5', 'lamp.plus': 'b5', 'lamp.minus': 'b9' }, W = (...l) => ({ LEG, wires: () => l.map(([a, b]) => ({ a, b, slot: '', net: '' })) }), good = [['U.5V', 'tp1'], ['U.GND', 'tn1'], ['U.GND2', 'tn3'], ['tp5', 'c1'], ['tn5', 'c9']]; // GND comes from two pins, and they are one connection
  assert.deepEqual(el(things, '', W(...good)).map(c => c[1]), ['The lamp has a resistor']);
  const missing = (who, on) => ['stop', `${who} has a missing wire`, 'Two points that belong together are not connected in this plan. Do not build it. Tell your agent.', on], touch = on => ['stop', 'Two connections touch', 'This plan joins two points that must stay apart. Do not build it. Tell your agent.', on];
  assert.deepEqual(el(things, '', W(...good.slice(0, 4))), [missing('The lamp', ['lamp', 'main'])]); assert.deepEqual(el(things, '', W(...good.slice(1))), [missing('The 300 Ω resistor', ['r300', 'main'])]);
  assert.deepEqual(el(things, '', W(...good, ['d9', 'd5'])), [touch(['lamp', 'main', 'r300'])]); assert.deepEqual(el(things, '', { ...W(...good), LEG: { ...LEG, 'lamp.plus': 'b6' } }), [missing('The 300 Ω resistor', ['r300', 'lamp'])]);
  const pane = { pane: { GND: 'GND', VCC: '5V', SDA: 'SDA' } }, P5 = [['U.5V', 'L.VCC'], ['U.GND', 'L.GND']], at = (...l) => ({ ...W(...l), LEG: {}, loose: { U: 'main', L: 'pane' } }); assert.deepEqual(el(pane, '', at(...P5, ['L.SDA', 'U.A1'])), []); // A screen, with its wires from one socket to another. A1 and SDA are the same
  assert.deepEqual(el(pane, '', at(P5[0], ['U.GND', 'U.GND2'], ['L.SDA', 'U.A1'])), [missing('The pane', ['pane', 'main'])]); assert.deepEqual(el(pane, '', at(...P5, ['L.SDA', 'L.VCC'])), [touch(['pane', 'main'])]);
  assert.deepEqual(el({ push: { x: 'GND', y: 'IN' } }, 'const byte IN = 2; pinMode(IN, INPUT_PULLUP);', { ...W(['a1', 'U.GND'], ['a2', 'U.3']), LEG: { 'push.x': 'b1', 'push.y': 'b2' } }), [missing('The button', ['push', 'main'])], 'the wire goes to pin 3, and the program says 2');
});

test('how much heat a resistor can take comes from its record', () => {
  P.warm = { id: 'warm', name: 'Warm one', fit: { ohm: 62, watt: .25 } }; takeFits(); const go = () => el({ warm: { 1: '5V', 2: 'GND' } });
  try { stops(go(), ['The 62 Ω resistor gets too hot', 'It must take 0.4 W, and it can take 0.25 W. It needs more Ω.', ['warm']]); P.warm.fit.watt = 1; takeFits(); assert.deepEqual(go(), []); delete P.warm.fit.watt; takeFits(); assert.deepEqual(name(go()), ['Pinbin does not know how hot the 62 Ω resistor can get']); } finally { delete P.warm; takeFits(); } // 5² / 62 = 0.403 W
});
// ---- Swapped parts, motors, diodes and heat. The invented parts: a drum is a motor, an arrow is a diode, and a box is a sensor with 10 mA
const more = { drum: { me: 'the drum', legs: [['a', 0, 0], ['b', 1, 0]], ways: [{ from: 'a', to: 'b', ma: 9, coil: 1 }] }, arrow: { me: 'the arrow', legs: [['in', 0, 0], ['out', 1, 0]], ways: [{ from: 'in', to: 'out', one: 1, v: .7, diode: 1, max: 1000 }] }, box: { me: 'the box', legs: [['VCC', 0, 0], ['GND', 2, 0]], volts: [4.5, 5.5], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 10 }] } };
const plus = (f, change = {}) => { for (const [id, v] of Object.entries(more)) { FIT[id] = { ...v, ...change[id] }; P[id] = { id, name: id, fit: v }; } try { return f(); } finally { for (const id of Object.keys(more)) { delete FIT[id]; delete P[id]; } } }, name = l => l.filter(c => c[0] != 'none').map(c => c[1]);
test('plus and minus swapped at a part', () => {
  const bad = ['The box is the wrong way around', 'Plus and minus are swapped at the box. This can break it.', ['box']], way = (change, legs, p) => plus(() => el({ box: legs }, p), change);
  stops(way({}, { VCC: 'GND', GND: '5V' }), bad); stops(way({ box: { ways: undefined } }, { VCC: 'GND', GND: '5V' }).slice(0, 1), bad); assert.deepEqual(way({}, { VCC: '5V', GND: 'GND' }), []); // Also when the record has no ways
  assert.deepEqual(name(way({ box: { legs: [['VCC', 0, 0], ['GND2', 2, 0]], ways: [] } }, { VCC: 'GND', GND2: '5V' })).slice(0, 1), [bad[0]], 'a second GND');
  stops(plus(() => el({ r300: { 1: '5V', 2: 'x' }, box: { VCC: 'GND', GND: 'x' } })), bad); stops(way({}, { VCC: 'GND', GND: 'A' }, out('A')), bad); // Behind a resistor, and from a pin
  assert.ok(!name(way({}, { VCC: 'GND', GND: 'A' })).some(t => /way around/.test(t)), 'a pin that gives no power'); stops(el({ horn: { plus: 'GND', minus: '5V' } }), ['The horn is the wrong way around', 'Plus and minus are swapped at the horn. This can break it.', ['horn']]);
});
test('a light the wrong way around', () => {
  const bad = on => ['The lamp is the wrong way around', 'Nothing can go through the lamp like this, so it stays dark.', on]; stops(el({ r300: { 1: '5V', 2: 'x' }, lamp: { plus: 'GND', minus: 'x' } }), bad(['lamp'])); stops(el({ r300: { 1: 'A', 2: 'x' }, lamp: { plus: 'GND', minus: 'x' } }, out('A')), bad(['lamp']));
  assert.deepEqual(name(el({ r300: { 1: 'A', 2: 'x' }, lamp: { plus: 'x', minus: 'B' } }, out('A', 'B'))), [], 'between two pins'); stops(el({ ...lamp('_1'), r300_2: { 1: '5V', 2: 'y' }, lamp_2: { plus: 'GND', minus: 'y' } }, out('A')), ['Lamp 2 is the wrong way around', 'Nothing can go through lamp 2 like this, so it stays dark.', ['lamp_2']]);
  assert.ok(name(el({ valve: { C: 'GND', B: 'b', E: 'z' }, r1000: { 1: 'A', 2: 'b' }, r300: { 1: '5V', 2: 'z' } }, out('A'))).some(t => /way around/.test(t)), 'swapped C and E is caught'); assert.ok(!name(el({ lamp: { plus: 'x', minus: 'y' } })).some(t => /way around/.test(t)), 'it is not on any way');
});
test('a motor needs a diode beside it on a breadboard', () => {
  const bad = ['The drum has no diode', 'When the drum stops, it pushes back for a moment with many volts. This can break the part that switches it. It needs a diode beside it that takes this push.', ['drum']], no = l => stops(l.filter(c => c[0] != 'none'), bad), ok = l => assert.deepEqual(name(l), []);
  const via = (d, change) => plus(() => el({ drum: { a: '5V', b: 'c' }, push: { x: 'c', y: 'GND' }, ...d }), change); no(via()); ok(via({ arrow: { in: 'c', out: '5V' } })); ok(via({}, { drum: { ways: [{ ...more.drum.ways[0], coil: 0 }] } })); no(via({ arrow: { in: 'c', out: 'z' }, push_2: { x: 'z', y: 'GND' } }));
  no(via({ r300: { 1: 'c', 2: '5V' } })); // A resistor alone is no diode
  const row = n => ohm(n, () => via({ arrow: { in: 'c', out: 'y' }, r300: { 1: 'y', 2: '5V' } })); ok(row(555)); no(row(556)); ok(ohm(100, () => via({ arrow: { in: 'c', out: 'y' }, r300: { 2: 'y', 1: '5V' } }))); // 9 mA through 555 Ω is 4.995 V, and through 556 Ω it is 5.004 V
  ok(plus(() => el({ drum: { a: 'c', b: 'GND' }, push: { x: '5V', y: 'c' }, arrow: { in: 'GND', out: 'c' } }))); ok(plus(() => el({ drum: { a: 'c', b: 'GND' }, push: { x: '5V', y: 'c' }, arrow_1: { in: 'GND', out: 'm' }, arrow_2: { in: 'm', out: 'c' } })));
  assert.deepEqual(via({}, { drum: { ways: [{ from: 'a', to: 'b', ma: 9 }] } }), [['check', 'Does the drum need a diode?', 'A motor or a relay pushes back with many volts when it stops, and then it needs a diode beside it. The record of the drum does not say if it does this. Ask your agent for the maker’s sheet before you add power.', ['drum']]]);
  assert.deepEqual(name(plus(() => el({ drum: { a: 'A', b: 'B' } }, out('A', 'B')))), ['The drum has no diode'], 'between two pins');
});
test('a diode from plus to minus, or between two supplies', () => {
  stops(plus(() => el({ arrow: { in: '5V', out: 'GND' } })), ['The arrow is the wrong way around', 'It leads plus straight to minus. Wires can get very hot.', ['arrow']]); assert.deepEqual(plus(() => el({ arrow: { in: 'GND', out: '5V' } })), []);
  const max = n => name(plus(() => el({ r300: { 1: '5V', 2: 'x' }, arrow: { in: 'x', out: 'GND' } }), { arrow: { ways: [{ ...more.arrow.ways[0], max: n }] } })); assert.deepEqual([max(14), max(15)], [['Too much goes through the arrow'], []]); // (5 − 0.7) / 300 = 14.3 mA
  assert.deepEqual(plus(() => el({ r300: { 1: '5V', 2: 'x' }, arrow: { in: 'x', out: 'GND' } })), [], 'a diode is no light, so no text says that it has a resistor');
});
test('how hot a resistor gets on a breadboard', () => {
  const go = (n, watt) => ohm(n, () => el({ r300: { 1: '5V', 2: 'GND' } }), watt), hot = (w, max) => ['The 300 Ω resistor gets too hot', `It must take ${w} W, and it can take ${max} W. It needs more Ω.`, ['r300']];
  stops(go(80, .25), hot(.31, .25)); assert.deepEqual(go(100, .25).map(c => [c[0], c[1]]), [['check', 'The 300 Ω resistor gets hot']], 'exactly its limit (0.25 W > 0.125 W) gets Check first, not Stop'); assert.deepEqual(go(200, .25), [], 'exactly half (0.125 W) stays quiet'); assert.deepEqual(go(250, null), [], '0.1 W. Every usual resistor takes that');
  assert.deepEqual(go(240, null), [['check', 'Pinbin does not know how hot the 300 Ω resistor can get', 'No record says how many W it can take. Here it is up to 0.1 W. Ask your agent for the maker’s sheet before you add power.', ['r300']]]); // 0.104 W
  const pair = ohm(100, () => el({ r300_1: { 1: '5V', 2: 'GND' }, r300_2: { 1: '5V', 2: 'GND' } }), null); assert.match(pair[0][2], /^No record says how many W they can take\. Here it is up to 0\.25 W\./); assert.equal(pair.length, 1); assert.deepEqual(pair[0][3], ['r300_1', 'r300_2']);
  assert.match(other('r1000', { ways: [{ from: '1', to: '2', ohm: 200 }] }, () => ohm(100, () => el({ r300: { 1: '5V', 2: 'GND' }, r1000: { 1: '5V', 2: 'GND' } }), 0))[0][2], /up to 0\.25 W/); stops(ohm(600, () => el({ r300: { 1: 'A', 2: 'GND' } }, out('A')), .04), hot(.042, .04)); // From a pin: 5² / 600
  assert.deepEqual(ohm(100, () => el({ r300_1: { 1: '5V', 2: 'x' }, r300_2: { 1: 'x', 2: 'GND' } }), .07).map(c => [c[0], c[1]]), [['check', '300 Ω resistor 1 gets hot'], ['check', '300 Ω resistor 2 gets hot']], 'two in a row share it: 0.0625 W each (> 0.035 W half limit, no Stop)');
  assert.deepEqual(ohm(100, () => el({ r300_1: { 1: '5V', 2: 'x' }, r300_2: { 1: 'x', 2: 'GND' } }), .125), [], 'two in a row at 0.0625 W each <= half of 0.125 W stay quiet');
});
test('breadboard solver: parallel dividers, T-network, series-parallel resistors, 4-pin button, series LEDs, back-feeding (1c)', () => {
  // B4a: two 1 kΩ in parallel from 5V to IN (500 Ω) + 2 kΩ to GND -> 4.0 V > 3.6 V
  other('main', { volts: 3.3, most: 3.6, hubs: { GND: ['GND'], '3V3': ['3V3'], '5V': ['5V'] } }, () => {
    const d1 = ohm(2000, () => el({ r1000_1: { 1: '5V', 2: 'IN' }, r1000_2: { 1: '5V', 2: 'IN' }, r300: { 1: 'IN', 2: 'GND' } }, reads));
    assert.ok(d1.some(c => c[0] == 'stop' && /^Too many volts for pin/.test(c[1])), d1.map(c => c[1]).join());
    // B4b: T-network 5V->1k->IN->1k->X->1k->GND and 5V->100Ω->X -> 4.77 V > 3.6 V
    const d2 = ohm(100, () => el({ r1000_1: { 1: '5V', 2: 'IN' }, r1000_2: { 1: 'IN', 2: 'X' }, r1000_3: { 1: 'X', 2: 'GND' }, r300: { 1: '5V', 2: 'X' } }, reads));
    assert.ok(d2.some(c => c[0] == 'stop' && /^Too many volts for pin/.test(c[1])), d2.map(c => c[1]).join());
    // Right divider: 1.8 kΩ + 3.3 kΩ from 5V -> 3.24 V <= 3.6 V
    const okDiv = other('r1000', { ways: [{ from: '1', to: '2', ohm: 1800, watt: 5 }] }, () => other('r300', { ways: [{ from: '1', to: '2', ohm: 3300, watt: 5 }] }, () => el({ r1000: { 1: '5V', 2: 'IN' }, r300: { 1: 'IN', 2: 'GND' } }, reads)));
    assert.deepEqual(okDiv.filter(c => c[0] == 'stop'), []);
    // Back-feeding 3V3 from 5V through 100 Ω
    const bf = ohm(100, () => el({ r300: { 1: '5V', 2: '3V3' } }));
    assert.ok(bf.some(c => c[0] == 'stop' && /backward/.test(c[1])), bf.map(c => c[1]).join());
  });
  // B13: 220 Ω in series with 220 Ω || 220 Ω = 330 Ω -> 15.15 mA < 20 mA pinMax (no false Stop)
  other('main', { pinMax: 20 }, () => {
    const sp = ohm(220, () => el({ r300_1: { 1: 'A', 2: 'm' }, r300_2: { 1: 'm', 2: 'GND' }, r300_3: { 1: 'm', 2: 'GND' } }, out('A')));
    assert.deepEqual(sp.filter(c => c[0] == 'stop'), []);
  });
  // B6b: 4-pin tactile button with internal bridges (ohm: 0) + press: 1
  FIT.btn4 = { me: 'the 4-pin button', legs: [['a1', 0, 0], ['a2', 1, 0], ['b1', 0, 1], ['b2', 1, 1]], ways: [{ from: 'a1', to: 'a2', ohm: 0 }, { from: 'b1', to: 'b2', ohm: 0 }, { from: 'a1', to: 'b1', press: 1 }] }; P.btn4 = { id: 'btn4', name: 'btn4', fit: FIT.btn4 };
  FIT.bigled = { me: 'the big lamp', legs: [['plus', 0, 0], ['minus', 1, 0]], ways: [{ from: 'plus', to: 'minus', one: 1, v: 1.5, max: 50 }] }; P.bigled = { id: 'bigled', name: 'bigled', fit: FIT.bigled };
  FIT.smallled = { me: 'the small lamp', legs: [['plus', 0, 0], ['minus', 1, 0]], ways: [{ from: 'plus', to: 'minus', one: 1, v: 1.5, max: 20 }] }; P.smallled = { id: 'smallled', name: 'smallled', fit: FIT.smallled };
  try {
    stops(el({ btn4: { a2: '5V', b2: 'GND', a1: 'u1', b1: 'u2' } }).filter(c => c[1] == 'Plus can touch minus'), ['Plus can touch minus', 'When you use the 4-pin button, plus goes straight to minus. Wires can get very hot.', ['btn4']]);
    // B7: 50 mA LED in series with 20 mA LED + 66 Ω -> (5 - 3) / 66 = 30.3 mA > 20 mA on second LED
    const s2 = ohm(66, () => el({ bigled: { plus: '5V', minus: 'x' }, smallled: { plus: 'x', minus: 'y' }, r300: { 1: 'y', 2: 'GND' } }));
    assert.ok(s2.some(c => c[0] == 'stop' && /^Too much goes through the small lamp/.test(c[1])), s2.map(c => c[1]).join());
  } finally { delete FIT.btn4; delete P.btn4; delete FIT.bigled; delete P.bigled; delete FIT.smallled; delete P.smallled; }
});
test('which pins give power, read for sure, or are not known (1d)', () => {
  const bare = { lamp: { plus: 'A', minus: 'GND' } };
  // Gives for sure: every output form stops on a bare LED
  for (const p of [
    'const byte A = 2; pinMode(A, 1);',
    'const byte A = 2; digitalWrite(A, HIGH);',
    'const byte A = 2, B = 3; shiftOut(A, B, MSBFIRST, 1);',
    'const byte D = 2, A = 3; shiftOut(D, A, MSBFIRST, 1);',
    'const byte A = 2; ledcAttach(A, 5000, 8);',
    'const byte A = 2; ledcAttachPin(A, 0);',
    'const byte A = 2; ledcAttachChannel(A, 5000, 8, 0);',
    'const byte A = 2; gpio_set_direction(A, GPIO_MODE_OUTPUT);',
    'const byte X = 1, A = 2; pinMode(A, OUTPUT);',
  ]) assert.ok(el(bare, p).some(c => c[0] == 'stop' && /has no resistor/.test(c[1])), p);
  // Lists and helper parameters resolve to the same output.
  for (const p of [
    'const byte A = 2; const byte ALL[] = { A }; for (byte p : ALL) pinMode(p, OUTPUT);',
    'const byte A = 2; void on(byte p) { pinMode(p, OUTPUT); } void setup() { on(A); }',
  ]) assert.ok(el(bare, p).some(c => c[0] == 'stop' && /has no resistor/.test(c[1])), p);
  for (const p of ['const byte A = 2; Light x(A);',
  ]) {
    const bad = el(bare, p); assert.equal(bad.filter(c => c[0] == 'stop').length, 0, p);
    assert.ok(bad.some(c => c[0] == 'check' && /cannot read from the program what pin 2 does/.test(c[1]) && /has no resistor/.test(c[2])), p);
    const safe = el(lamp('', 'A'), p); assert.deepEqual(safe.filter(c => c[0] != 'none'), [], 'safe either way: ' + p);
  }
  // Right circuit: button with a library gets no Stop (no false "nothing to rest on")
  const btnLib = el({ push: { x: 'A', y: 'GND' } }, 'const byte A = 2; Bounce b(A, 10);');
  assert.equal(btnLib.filter(c => c[0] == 'stop').length, 0);
  // B1b & B1c: NeoPixel / SoftwareSerial -> no false "nothing to rest on", Check first for hears / io
  FIT.strip = { me: 'the strip', legs: [['VCC', 0, 0], ['GND', 1, 0], ['IN', 2, 0]], volts: [4.5, 5.5], hears: 3.5, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 20 }] }; P.strip = { id: 'strip', name: 'strip', fit: FIT.strip };
  FIT.mod33 = { me: 'the module', legs: [['VCC', 0, 0], ['GND', 1, 0], ['RX', 2, 0]], volts: [3, 3.6], io: 3.3, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }] }; P.mod33 = { id: 'mod33', name: 'mod33', fit: FIT.mod33 };
  try {
    other('main', { volts: 3.3, most: 3.6, hubs: { GND: ['GND'], '3V3': ['3V3'], '5V': ['5V'] } }, () => {
      const neo = el({ strip: { VCC: '5V', GND: 'GND', IN: 'A' } }, 'const byte A = 2; Adafruit_NeoPixel s(10, A, NEO_GRB);');
      assert.equal(neo.filter(c => c[0] == 'stop').length, 0);
      assert.ok(neo.some(c => c[0] == 'check' && /does not notice 3\.3 V/.test(c[2])));
    });
    const ser = el({ mod33: { VCC: '3V3', GND: 'GND', RX: 'A' } }, 'const byte A = 2; SoftwareSerial ss(3, A);');
    assert.equal(ser.filter(c => c[0] == 'stop').length, 0);
    assert.ok(ser.some(c => c[0] == 'check' && /sends too much/.test(c[2])));
  } finally { delete FIT.strip; delete P.strip; delete FIT.mod33; delete P.mod33; }
  // INPUT_PULLDOWN / INPUT_PULLUP rules and LED is not a pull resistor
  assert.deepEqual(el({ push: { x: '5V', y: 'IN' } }, 'const byte IN = 2; pinMode(IN, INPUT_PULLDOWN);').filter(c => c[0] == 'stop'), []);
  assert.ok(el({ push: { x: '5V', y: 'IN' } }, 'const byte IN = 2; pinMode(IN, INPUT_PULLUP);').some(c => c[0] == 'stop' && /never changes/.test(c[1])));
  assert.ok(el({ push: { x: 'GND', y: 'IN' } }, 'const byte IN = 2; pinMode(IN, INPUT_PULLDOWN);').some(c => c[0] == 'stop' && /never changes/.test(c[1])));
  assert.deepEqual(el({ push: { x: 'GND', y: 'IN' } }, 'const byte IN = 2; pinMode(IN, INPUT); digitalWrite(IN, HIGH);').filter(c => c[0] == 'stop'), [], 'legacy AVR pull-up');
  assert.ok(el({ push: { x: 'GND', y: 'IN' }, lamp: { plus: 'IN', minus: 'GND' } }, reads).some(c => c[0] == 'stop' && /has nothing to rest on/.test(c[1])), 'an LED is not a pull resistor');
  // Unknown pin: one Check first row per pin (worst 2 reasons), and no calming "gets no power wire" or "Plus and minus do not touch" beside a Check first
  const libBtn = electric({ data: { board: 'main', with: { push: { part: 'push', legs: { x: 'BTN', y: 'GND' } } } }, cast: castOf({ board: 'main', with: { push: { part: 'push', legs: { x: 'BTN', y: 'GND' } } } }), program: 'const byte BTN = 2; Bounce b; b.attach(BTN);', plan: { pin: { BTN: 'U.2' } }, wires: () => [], wiresOf: () => [], LEG: {}, loose: {} });
  assert.equal(libBtn.filter(c => c[0] == 'stop').length, 0);
  assert.equal(libBtn.filter(c => c[0] == 'check').length, 1);
  assert.equal(libBtn.filter(c => c[0] == 'none').length, 0, 'no calming row beside a Check first about the same subject');
  other('horn', { hand: true, ways: [{ from: 'plus', to: 'minus', ma: 100, coil: 1 }] }, () => {
    const arr = el({ horn: { plus: 'M', minus: 'GND' } }, 'const byte M = 2; const byte P[] = { M };');
    const ch = arr.filter(c => c[0] == 'check');
    assert.equal(ch.length, 1, 'one Check first row per unknown pin, not three');
    assert.match(ch[0][1], /^Pinbin cannot read from the program what pin 2 does$/);
    assert.match(ch[0][2], /needs more than a pin can give/);
    assert.match(ch[0][2], /has no diode/);
    assert.ok(!/The pins together give too much/.test(ch[0][2]), 'at most two worst reasons');
    assert.equal(arr.filter(c => c[0] == 'none').length, 0, 'a motor never gets a calming "no power wire" row');
  });
});
test('splitting independent circuit parts matches full solve and stays fast (1c speed)', () => {
  // Compare quick (splitWays) vs full (all choices together) on three circuits:
  const compare = (ways, fixed, probes) => {
    const fixedList = Object.entries(fixed).map(([net, v]) => ({ net, v, kind: net }));
    const ohms = ways.filter(w => w.ohm !== undefined), soft = ways.filter(w => (w.v || w.ma) && w.ohm === undefined), sw = ways.filter(w => w.press || w.at);
    const full = choices(sw).map(c => lit(c, [], () => fixedList, ohms, soft));
    const groups = splitWays(ways, Object.keys(fixed)).map(g => ({
      g, nets: new Set(g.flatMap(w => [w.a, w.b])),
      runs: choices(g.filter(w => w.press || w.at)).map(c => lit(c, [], () => fixedList, g.filter(w => w.ohm !== undefined), g.filter(w => (w.v || w.ma) && w.ohm === undefined))),
    }));
    for (const n of probes) {
      const fMax = Math.max(-1, ...full.map(s => s.of(n) ?? -1));
      const g = groups.find(x => x.nets.has(n)), qMax = g ? Math.max(-1, ...g.runs.map(s => s.of(n) ?? -1)) : -1;
      assert.ok(Math.abs(fMax - qMax) < 1e-6, `node ${n}: full=${fMax} quick=${qMax}`);
    }
    for (const f of Object.keys(fixed)) {
      const fOut = Math.max(...full.map(s => s.out(f))), qOut = groups.filter(x => x.nets.has(f)).reduce((a, x) => a + Math.max(...x.runs.map(s => s.out(f))), 0);
      assert.ok(Math.abs(fOut - qOut) < 1e-6, `out ${f}: full=${fOut} quick=${qOut}`);
    }
  };
  const o = id => ({ id });
  // (1) 2 of 3 buttons in one chain
  compare([
    { o: o('b1'), a: '5V', b: 'M', press: 1 }, { o: o('b2'), a: 'M', b: 'P', press: 1 }, { o: o('b3'), a: 'P', b: 'Q', press: 1 },
    { o: o('r1'), a: '5V', b: 'M', ohm: 1000 }, { o: o('r2'), a: 'Q', b: 'GND', ohm: 1000 },
  ], { GND: 0, '5V': 5 }, ['M', 'P', 'Q']);
  // (2) Two separate chains sharing only 5V and GND
  compare([
    { o: o('b1'), a: '5V', b: 'M1', press: 1 }, { o: o('r1'), a: 'M1', b: 'GND', ohm: 500 },
    { o: o('b2'), a: '5V', b: 'M2', press: 1 }, { o: o('r2'), a: 'M2', b: 'GND', ohm: 1000 },
  ], { GND: 0, '5V': 5 }, ['M1', 'M2']);
  // (3) A switch and a button in one chain
  compare([
    { o: o('sw'), a: '5V', b: 'M', at: 'a' }, { o: o('sw'), a: '3V3', b: 'M', at: 'b' },
    { o: o('b1'), a: 'M', b: 'P', press: 1 }, { o: o('r1'), a: 'P', b: 'GND', ohm: 1000 },
  ], { GND: 0, '5V': 5, '3V3': 3.3 }, ['M', 'P']);
  // Benchmark: 8 buttons to input pins + 10 lights with resistors on output pins (< 60 ms)
  const big = {}, code = [];
  for (let i = 0; i < 8; i++) { big['push_' + i] = { x: 'B' + i, y: 'GND' }; code.push(`const byte B${i} = ${i}; pinMode(B${i}, INPUT_PULLUP);`); }
  for (let i = 0; i < 10; i++) { big['r300_' + i] = { 1: 'L' + i, 2: 'x' + i }; big['lamp_' + i] = { plus: 'x' + i, minus: 'GND' }; code.push(`const byte L${i} = ${10 + i}; pinMode(L${i}, OUTPUT);`); }
  const t0 = performance.now();
  const res = other('main', { all: 200 }, () => el(big, code.join('\n')));
  const dt = performance.now() - t0;
  assert.deepEqual(res.filter(c => c[0] == 'stop'), []);
  assert.ok(dt < 60, `8 buttons + 10 lights took ${dt.toFixed(1)} ms (target < 60 ms)`);
});
test('too many volts at a signal leg, with and without io, and behind a switch (1e)', () => {
  FIT.sens33 = { me: 'the 3.3 V sensor', legs: [['VCC', 0, 0], ['GND', 1, 0], ['IN', 2, 0]], volts: [3, 3.6], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }], gives: [] }; P.sens33 = { id: 'sens33', name: 'sens33', fit: FIT.sens33 };
  FIT.sens33io = { ...FIT.sens33, me: 'the 3.3 V module', io: 3.6 }; P.sens33io = { id: 'sens33io', name: 'sens33io', fit: FIT.sens33io };
  FIT.sens5 = { me: 'the 5 V sensor', legs: [['VCC', 0, 0], ['GND', 1, 0], ['OUT', 2, 0]], volts: [4.5, 5.5], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }], gives: ['OUT'] }; P.sens5 = { id: 'sens5', name: 'sens5', fit: FIT.sens5 };
  try {
    // B5a: 5 V pin -> 1 kΩ -> 3.3 V module (io: 3.6) -> Stop
    const b5a = el({ sens33io: { VCC: '3V3', GND: 'GND', IN: 'x' }, r1000: { 1: 'A', 2: 'x' } }, out('A'));
    assert.ok(b5a.some(c => c[0] == 'stop' && /^The 3\.3 V module gets too much at IN/.test(c[1])), b5a.map(c => c[1]).join());
    // A3: 5 V pin -> 3.3 V sensor WITHOUT io -> Check first
    const a3 = el({ sens33: { VCC: '3V3', GND: 'GND', IN: 'A' } }, out('A'));
    assert.ok(a3.some(c => c[0] == 'check' && /does not know what the 3\.3 V sensor takes at IN/.test(c[1])), a3.map(c => c[1]).join());
    // A4: 5 V sensor directly to 3.3 V module (no pin in between) -> Stop
    const a4 = el({ sens33io: { VCC: '3V3', GND: 'GND', IN: 'm' }, sens5: { VCC: '5V', GND: 'GND', OUT: 'm' } });
    assert.ok(a4.some(c => c[0] == 'stop' && /^The 3\.3 V module gets too much at IN/.test(c[1])), a4.map(c => c[1]).join());
    // Signal leg wired to 5V rail: with io -> Stop; without io -> Check first
    assert.ok(el({ sens33io: { VCC: '3V3', GND: 'GND', IN: '5V' } }).some(c => c[0] == 'stop' && /gets too much at IN/.test(c[1])));
    assert.ok(el({ sens33: { VCC: '3V3', GND: 'GND', IN: '5V' } }).some(c => c[0] == 'check' && /takes at IN/.test(c[1])));
    // Right divider from project.md: 1.8 kΩ + 3.3 kΩ from 5 V (3.24 V) and from 5.25 volts (3.40 V) -> quiet
    const div = v => other('main', { volts: v, hubs: { GND: ['GND'], '5V': ['5V'], '3V3': ['3V3'] } }, () =>
      other('r1000', { ways: [{ from: '1', to: '2', ohm: 1800, watt: 5 }] }, () =>
        other('r300', { ways: [{ from: '1', to: '2', ohm: 3300, watt: 5 }] }, () =>
          el({ sens33io: { VCC: '3V3', GND: 'GND', IN: 'x' }, r1000: { 1: 'A', 2: 'x' }, r300: { 1: 'x', 2: 'GND' } }, out('A')))));
    assert.deepEqual(div(5).filter(c => c[0] != 'none'), []);
    assert.deepEqual(div(5.25).filter(c => c[0] != 'none'), []);
    // B5b & B5c on a 3.3 V board
    other('main', { volts: 3.3, most: 3.6, hubs: { GND: ['GND'], '3V3': ['3V3'], '5V': ['5V'] } }, () => {
      // B5b: 5V rail -> 1 kΩ -> 3.3 V module
      assert.ok(el({ sens33io: { VCC: '3V3', GND: 'GND', IN: 'x' }, r1000: { 1: '5V', 2: 'x' } }).some(c => c[0] == 'stop' && /gets too much at IN/.test(c[1])));
      // B5c: 5 V sensor powered through a button -> 3.3 V pin
      assert.ok(el({ push: { x: '5V', y: 'sw5' }, sens5: { VCC: 'sw5', GND: 'GND', OUT: 'IN' } }, reads).some(c => c[0] == 'stop' && /^Too many volts for pin 2/.test(c[1])));
      // Right circuit: 3.3 V sensor on 3.3 V pin without io -> quiet
      assert.deepEqual(el({ sens33: { VCC: '3V3', GND: 'GND', IN: 'A' } }, out('A')).filter(c => c[0] != 'none'), []);
    });
  } finally { for (const k of ['sens33', 'sens33io', 'sens5']) { delete FIT[k]; delete P[k]; } }
});
test('two things that push against each other (1f)', () => {
  FIT.sens5 = { me: 'the 5 V sensor', legs: [['VCC', 0, 0], ['GND', 1, 0], ['OUT', 2, 0]], volts: [4.5, 5.5], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }], gives: ['OUT'] }; P.sens5 = { id: 'sens5', name: 'sens5', fit: FIT.sens5 };
  FIT.onewire = { me: 'the climate sensor', legs: [['VCC', 0, 0], ['GND', 1, 0], ['DATA', 2, 0]], volts: [3, 5.5], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }], gives: ['DATA'], both: ['DATA'] }; P.onewire = { id: 'onewire', name: 'onewire', fit: FIT.onewire };
  FIT.i2c = { me: 'the clock', legs: [['VCC', 0, 0], ['GND', 1, 0], ['SDA', 2, 0]], volts: [3, 5.5], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }], gives: ['SDA'] }; P.i2c = { id: 'i2c', name: 'i2c', fit: FIT.i2c };
  try {
    // gives leg straight on GND or power -> Stop
    assert.ok(el({ sens5: { VCC: '5V', GND: 'GND', OUT: 'GND' } }).some(c => c[0] == 'stop' && /pushes against ground/.test(c[1])));
    assert.ok(el({ sens5: { VCC: '5V', GND: 'GND', OUT: '5V' } }).some(c => c[0] == 'stop' && /pushes against 5 V/.test(c[1])));
    // gives leg on output-only pin -> Stop
    assert.ok(el({ sens5: { VCC: '5V', GND: 'GND', OUT: 'A' } }, out('A')).some(c => c[0] == 'stop' && /push against each other/.test(c[1])));
    // Pin that both writes and reads: with `both` -> quiet; without `both` -> Check first
    const rw = 'const byte A = 2; pinMode(A, OUTPUT); digitalWrite(A, LOW); pinMode(A, INPUT_PULLUP); digitalRead(A);';
    assert.deepEqual(el({ onewire: { VCC: '5V', GND: 'GND', DATA: 'A' } }, rw).filter(c => c[0] != 'none'), [], 'one-wire sensor with both stays quiet');
    assert.deepEqual(el({ onewire: { VCC: '5V', GND: 'GND', DATA: 'A' } }, 'const byte A = 2; OneWire d(A);').filter(c => c[0] != 'none'), [], 'one-wire sensor with library stays quiet');
    const noBoth = el({ sens5: { VCC: '5V', GND: 'GND', OUT: 'A' } }, rw);
    assert.equal(noBoth.filter(c => c[0] == 'stop').length, 0);
    assert.ok(noBoth.some(c => c[0] == 'check' && /share a wire/.test(c[1])));
    // Two gives legs together: without `both` -> Check first; with `both` -> quiet; on bus line (SDA) -> quiet
    const twoBad = el({ sens5_1: { VCC: '5V', GND: 'GND', OUT: 'IN' }, sens5_2: { VCC: '5V', GND: 'GND', OUT: 'IN' } }, reads);
    assert.ok(twoBad.some(c => c[0] == 'check' && /Two parts send on the same wire/.test(c[1])));
    assert.deepEqual(el({ onewire_1: { VCC: '5V', GND: 'GND', DATA: 'IN' }, onewire_2: { VCC: '5V', GND: 'GND', DATA: 'IN' } }, reads).filter(c => c[0] != 'none'), []);
    assert.deepEqual(el({ i2c_1: { VCC: '5V', GND: 'GND', SDA: 'SDA' }, i2c_2: { VCC: '5V', GND: 'GND', SDA: 'SDA' } }).filter(c => c[0] != 'none'), [], 'I2C bus lines are always shared');
  } finally { for (const k of ['sens5', 'onewire', 'i2c']) { delete FIT[k]; delete P[k]; } }
});
test('all pins together, pin groups, supply spare without direct wire, and missing all/self (1g)', () => {
  // 4 lamps of 10 mA each sinking into 4 pins (5V -> r300 -> lamp -> pin): total in = 40 mA > all (30 mA)
  const sink4 = Object.fromEntries(['A', 'B', 'C', 'D'].flatMap((p, i) => [[`r300_${i}`, { 1: '5V', 2: 'm' + i }], [`lamp_${i}`, { plus: 'm' + i, minus: p }]]));
  assert.ok(el(sink4, out('A', 'B', 'C', 'D')).some(c => c[0] == 'stop' && /^The pins together take too much/.test(c[1]) && /about 40 mA/.test(c[2])));
  // Right circuit: 3 lamps sourcing (30 mA out) + 3 lamps sinking (30 mA in) -> each <= all (30 mA), quiet!
  const mix = {
    ...Object.fromEntries(['A', 'B', 'C'].flatMap((p, i) => [[`r300_o${i}`, { 1: p, 2: 'mo' + i }], [`lamp_o${i}`, { plus: 'mo' + i, minus: 'GND' }]])),
    ...Object.fromEntries(['D', 'E', 'F'].flatMap((p, i) => [[`r300_i${i}`, { 1: '5V', 2: 'mi' + i }], [`lamp_i${i}`, { plus: 'mi' + i, minus: p }]])),
  };
  assert.deepEqual(el(mix, out('A', 'B', 'C', 'D', 'E', 'F')).filter(c => c[0] != 'none'), [], 'out (30 mA) and in (30 mA) are counted separately');
  // Pin groups: group [2, 3] has out: 15, in: 15; two 10 mA lamps on 2 and 3 -> Stop; split across 2 and 4 -> quiet
  other('main', { groups: [{ pins: ['2', '3'], out: 15, in: 15 }] }, () => {
    const src2 = { ...lamp('_1', 'A'), ...lamp('_2', 'B') };
    assert.ok(el(src2, out('A', 'B'), { plan: { pin: { A: 'U.2', B: 'U.3' } } }).some(c => c[0] == 'stop' && /^One group of pins gives too much/.test(c[1]) && /about 20 mA/.test(c[2])));
    assert.deepEqual(el(src2, out('A', 'B'), { plan: { pin: { A: 'U.2', B: 'U.4' } } }).filter(c => c[0] != 'none'), []);
    const snk2 = { r300_1: { 1: '5V', 2: 'x1' }, lamp_1: { plus: 'x1', minus: 'A' }, r300_2: { 1: '5V', 2: 'x2' }, lamp_2: { plus: 'x2', minus: 'B' } };
    assert.ok(el(snk2, out('A', 'B'), { plan: { pin: { A: 'U.2', B: 'U.3' } } }).some(c => c[0] == 'stop' && /^One group of pins takes too much/.test(c[1]) && /about 20 mA/.test(c[2])));
  });
  // Supply spare counted even when no part is wired directly to that rail (B3)
  other('main', { volts: 3.3, most: 3.6, pinMax: 20, all: 200, hubs: { GND: ['GND'], '3V3': ['3V3'], '5V': ['5V'] }, spare: { '3V3': 25 } }, () => {
    const three = ohm(100, () => el({ ...lamp('_1', 'A'), ...lamp('_2', 'B'), ...lamp('_3', 'C') }, out('A', 'B', 'C'))); // 3 * (3.3-2)/100 = 39 mA > 25 mA
    assert.ok(three.some(c => c[0] == 'stop' && /^The 3\.3 V of the tiny board is not enough/.test(c[1]) && /about 39 mA/.test(c[2])));
    const one = ohm(100, () => el(lamp('_1', 'A'), out('A'))); // 13 mA <= 25 mA
    assert.deepEqual(one.filter(c => c[0] != 'none'), []);
  });
  // Missing all (>50 mA from pins -> Check first; <=50 mA -> quiet) and missing self (>100 mA total -> Check first; <=100 mA -> quiet)
  other('main', { all: undefined, pinMax: 20 }, () => {
    const six = Object.fromEntries(['A', 'B', 'C', 'D', 'E', 'F'].flatMap((p, i) => [[`r300_${i}`, { 1: p, 2: 'm' + i }], [`lamp_${i}`, { plus: 'm' + i, minus: 'GND' }]]));
    assert.ok(el(six, out('A', 'B', 'C', 'D', 'E', 'F')).some(c => c[0] == 'check' && /what all pins of the tiny board can give/.test(c[1])));
    const five = Object.fromEntries(['A', 'B', 'C', 'D', 'E'].flatMap((p, i) => [[`r300_${i}`, { 1: p, 2: 'm' + i }], [`lamp_${i}`, { plus: 'm' + i, minus: 'GND' }]]));
    assert.deepEqual(el(five, out('A', 'B', 'C', 'D', 'E')).filter(c => c[0] != 'none'), [], '50 mA from pins gets no question');
  });
  other('main', { self: undefined }, () => {
    assert.ok(el({ horn_1: { plus: '5V', minus: 'GND' }, ...lamp('_1', 'A') }, out('A')).some(c => c[0] == 'check' && /needs for itself/.test(c[1])), '110 mA total asks about self');
    assert.deepEqual(el({ horn: { plus: '5V', minus: 'GND' } }).filter(c => c[0] != 'none'), [], '100 mA total gets no question');
  });
});
test('transistors: collector max, swapped C/E, BJT base current and gain, MOSFET vgs (1h)', () => {
  FIT.mos = { me: 'the MOSFET', legs: [['G', 0, 0], ['D', 1, 0], ['S', 2, 0]], ways: [{ from: 'G', to: 'S', gate: 1, vgs: 10 }, { from: 'D', to: 'S', press: 1, one: 1, max: 5000 }] }; P.mos = { id: 'mos', name: 'mos', fit: FIT.mos };
  FIT.di = { me: 'the diode', legs: [['in', 0, 0], ['out', 1, 0]], ways: [{ from: 'in', to: 'out', one: 1, v: .7, diode: 1, max: 1000 }] }; P.di = { id: 'di', name: 'di', fit: FIT.di };
  try {
    // Collector-emitter max: > max -> Stop (never "needs a resistor"), missing -> Check first once
    other('valve', { ways: [{ from: 'B', to: 'E', v: .7, gate: 1, one: 1 }, { from: 'C', to: 'E', press: 1, one: 1, max: 50 }] }, () => {
      const l = ohm(300, () => other('main', { pinMax: 20 }, () => el({ horn: { plus: '5V', minus: 'c' }, valve: { C: 'c', B: 'b', E: 'GND' }, r300: { 1: 'A', 2: 'b' } }, out('A'))));
      const s = l.find(c => c[0] == 'stop' && /^Too much goes through the valve/.test(c[1]));
      assert.ok(s, JSON.stringify(l));
      assert.match(s[2], /stronger transistor/);
      assert.ok(!/resistor/.test(s[2]), 'never says needs a resistor');
    });
    other('valve', { ways: [{ from: 'B', to: 'E', v: .7, gate: 1, one: 1 }, { from: 'C', to: 'E', press: 1, one: 1 }] }, () => {
      const l = ohm(300, () => other('main', { pinMax: 20 }, () => el({ horn: { plus: '5V', minus: 'c' }, valve: { C: 'c', B: 'b', E: 'GND' }, r300: { 1: 'A', 2: 'b' } }, out('A'))));
      assert.equal(l.filter(c => c[0] == 'check' && /what the valve can switch/.test(c[1])).length, 1);
    });
    // Swapped C and E -> Stop, and must NOT hide motor missing diode, USB overload, or collector max (B9)
    other('horn', { ways: [{ from: 'plus', to: 'minus', ma: 600, one: 1, coil: 1 }] }, () => {
      const l = el({ horn: { plus: '5V', minus: 'e' }, valve: { C: 'GND', B: 'b', E: 'e' }, r1000: { 1: 'A', 2: 'b' } }, out('A'));
      const titles = l.filter(c => c[0] == 'stop').map(c => c[1]);
      assert.ok(titles.includes('The valve is the wrong way around'), titles.join('; '));
      assert.ok(titles.includes('The horn has no diode'), titles.join('; '));
      assert.ok(titles.includes('Everything together needs too much'), titles.join('; '));
      assert.ok(titles.includes('Too much goes through the valve'), titles.join('; '));
    });
    // BJT base current: < 1/10 load -> Check first ("can get hot"); with least gain and I_B * gain < I_C -> Stop
    const weak = el({ horn: { plus: '5V', minus: 'c' }, valve: { C: 'c', B: 'b', E: 'GND' }, r1000: { 1: 'A', 2: 'b' } }, out('A')); // I_B = 4.3 mA < 10 mA
    assert.ok(weak.some(c => c[0] == 'check' && /^The valve can get hot/.test(c[1]) && /It can get hot/.test(c[2])));
    other('valve', { ways: [{ from: 'B', to: 'E', v: .7, gate: 1, one: 1, gain: 20 }, { from: 'C', to: 'E', press: 1, one: 1, max: 500 }] }, () => {
      // I_B = 4.3 mA, 4.3 * 20 = 86 mA < 100 mA -> Stop
      assert.ok(el({ horn: { plus: '5V', minus: 'c' }, valve: { C: 'c', B: 'b', E: 'GND' }, r1000: { 1: 'A', 2: 'b' } }, out('A')).some(c => c[0] == 'stop' && /does not turn all the way on/.test(c[1])));
    });
    // Right circuit: BJT with >= 1/10 base drive (4.3 V / 300 Ω = 14.3 mA >= 10 mA) and flyback diode -> quiet!
    other('main', { pinMax: 20 }, () => other('horn', { ways: [{ from: 'plus', to: 'minus', ma: 100, one: 1, coil: 1 }] }, () => {
      const ok = el({ horn: { plus: '5V', minus: 'c' }, di: { in: 'c', out: '5V' }, valve: { C: 'c', B: 'b', E: 'GND' }, r300: { 1: 'A', 2: 'b' } }, out('A'));
      assert.deepEqual(ok.filter(c => c[0] != 'none'), [], JSON.stringify(ok));
    }));
    // MOSFET: vgs 10 V on 5 V pin -> Stop; vgs 4.5 V on 5 V pin (even with no gate resistor) -> quiet (no base current check!); missing vgs -> Check first
    assert.ok(el({ horn: { plus: '5V', minus: 'd' }, mos: { G: 'A', D: 'd', S: 'GND' } }, out('A')).some(c => c[0] == 'stop' && /^The MOSFET does not turn all the way on/.test(c[1]) && /needs 10 V/.test(c[2])));
    other('mos', { ways: [{ from: 'G', to: 'S', gate: 1, vgs: 4.5 }, { from: 'D', to: 'S', press: 1, one: 1, max: 5000 }] }, () => {
      assert.deepEqual(el({ horn: { plus: '5V', minus: 'd' }, mos: { G: 'A', D: 'd', S: 'GND' } }, out('A')).filter(c => c[0] != 'none'), [], 'logic-level MOSFET on 5 V pin stays quiet with no base current check');
    });
    other('mos', { ways: [{ from: 'G', to: 'S', gate: 1 }, { from: 'D', to: 'S', press: 1, one: 1, max: 5000 }] }, () => {
      assert.ok(el({ horn: { plus: '5V', minus: 'd' }, mos: { G: 'A', D: 'd', S: 'GND' } }, out('A')).some(c => c[0] == 'check' && /what voltage turns the MOSFET on/.test(c[1])));
    });
  } finally { for (const k of ['mos', 'di']) { delete FIT[k]; delete P[k]; } }
});
test('diode beside a coil: summed Ω, diode max, polarized whichCoil, and 4-diode H-bridge (1i)', () => {
  FIT.di = { me: 'the diode', legs: [['in', 0, 0], ['out', 1, 0]], ways: [{ from: 'in', to: 'out', one: 1, v: .7, diode: 1, max: 1000 }] }; P.di = { id: 'di', name: 'di', fit: FIT.di };
  FIT.coil = { me: 'the motor', legs: [['a', 0, 0], ['b', 1, 0]], ways: [{ from: 'a', to: 'b', ma: 100, coil: 1 }] }; P.coil = { id: 'coil', name: 'coil', fit: FIT.coil };
  FIT.r30 = { me: 'the 30 Ω resistor', legs: [['1', 0, 0], ['2', 1, 0]], ways: [{ from: '1', to: '2', ohm: 30, watt: 1 }] }; P.r30 = { id: 'r30', name: 'r30', fit: FIT.r30 };
  FIT.sens5 = { me: 'the 5 V sensor', legs: [['VCC', 0, 0], ['GND', 1, 0]], volts: [4.5, 5.5], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 15 }] }; P.sens5 = { id: 'sens5', name: 'sens5', fit: FIT.sens5 };
  FIT.relay = { me: 'the relay module', job: 'Relay', legs: [['VCC', 0, 0], ['GND', 1, 0]], volts: [4.5, 5.5], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 70 }] }; P.relay = { id: 'relay', name: 'Relay module', type: 'Relay', fit: FIT.relay };
  try {
    // Summed Ω along diode loop (B10a): 30 Ω -> ok (3 V <= 5 V); two 30 Ω in series (60 Ω -> 6 V > 5 V) -> Stop
    other('main', { pinMax: 20 }, () => {
      const base = { coil: { a: '5V', b: 'c' }, valve: { C: 'c', B: 'b', E: 'GND' }, r300: { 1: 'A', 2: 'b' } };
      assert.deepEqual(el({ ...base, di: { in: 'c', out: 'm' }, r30: { 1: 'm', 2: '5V' } }, out('A')).filter(c => c[0] != 'none'), []);
      assert.ok(el({ ...base, di: { in: 'c', out: 'm1' }, r30_1: { 1: 'm1', 2: 'm2' }, r30_2: { 1: 'm2', 2: '5V' } }, out('A')).some(c => c[0] == 'stop' && /^The motor has no diode/.test(c[1])));
      // Diode max: < coil.ma -> Stop; missing max -> Check first
      other('di', { ways: [{ from: 'in', to: 'out', one: 1, v: .7, diode: 1, max: 50 }] }, () => {
        assert.ok(el({ ...base, di: { in: 'c', out: '5V' } }, out('A')).some(c => c[0] == 'stop' && /^The diode is too small for the motor/.test(c[1])));
      });
      other('di', { ways: [{ from: 'in', to: 'out', one: 1, v: .7, diode: 1 }] }, () => {
        assert.ok(el({ ...base, di: { in: 'c', out: '5V' } }, out('A')).some(c => c[0] == 'check' && /^Pinbin does not know what the diode can take/.test(c[1])));
      });
    });
    // Polarized load without coil field gets whichCoil, EXCEPT sensor modules with volts; motor/relay/pump modules DO get it
    other('horn', { ways: [{ from: 'plus', to: 'minus', ma: 100, one: 1 }] }, () => {
      assert.ok(el({ horn: { plus: '5V', minus: 'GND' } }).some(c => c[0] == 'check' && /^Does the horn need a diode\?/.test(c[1])));
    });
    assert.deepEqual(el({ sens5: { VCC: '5V', GND: 'GND' } }).filter(c => c[0] != 'none'), [], 'sensor module with volts gets no coil question');
    assert.ok(el({ relay: { VCC: '5V', GND: 'GND' } }).some(c => c[0] == 'check' && /^Does the relay module need a diode\?/.test(c[1])));
    // 4-diode H-bridge clamp around a coil between two pins (gap 2b): all 4 -> quiet; any 1 missing or reversed -> Stop
    other('coil', { ways: [{ from: 'a', to: 'b', ma: 10, coil: 1 }] }, () => {
      const h4 = { coil: { a: 'A', b: 'B' }, di_1: { in: 'A', out: '5V' }, di_2: { in: 'GND', out: 'A' }, di_3: { in: 'B', out: '5V' }, di_4: { in: 'GND', out: 'B' } };
      assert.deepEqual(el(h4, out('A', 'B')).filter(c => c[0] != 'none'), [], 'all 4 clamp diodes pass');
      for (const drop of ['di_1', 'di_2', 'di_3', 'di_4']) {
        const less = { ...h4 }; delete less[drop];
        assert.ok(el(less, out('A', 'B')).some(c => c[0] == 'stop' && /^The motor has no diode/.test(c[1])), `missing ${drop} must Stop`);
      }
      for (const flip of ['di_1', 'di_2', 'di_3', 'di_4']) {
        const bad = { ...h4, [flip]: { in: h4[flip].out, out: h4[flip].in } };
        assert.ok(el(bad, out('A', 'B')).some(c => c[0] == 'stop'), `reversed ${flip} must Stop`);
      }
    });
  } finally { for (const k of ['di', 'coil', 'r30', 'sens5', 'relay']) { delete FIT[k]; delete P[k]; } }
});
test('resistor above half watt and LED close to limit at high USB volts / -5 % (1j)', () => {
  // 5 V across 180 Ω = 0.139 W (> 0.125 W half of 0.25 W) -> Check first "gets hot, do not touch it"
  const warm = ohm(180, () => el({ r300: { 1: '5V', 2: 'GND' } }), .25);
  assert.equal(warm.length, 1); assert.equal(warm[0][0], 'check'); assert.match(warm[0][2], /It gets hot, do not touch it/);
  // 5 V across 200 Ω = 0.125 W (<= half of 0.25 W) -> quiet
  assert.deepEqual(ohm(200, () => el({ r300: { 1: '5V', 2: 'GND' } }), .25), []);
  // LED with 160 Ω at 5 V: nominal (5 - 2) / 160 = 18.75 mA <= 20 mA, but (5.25 - 2) / (160 * 0.95) = 21.4 mA > 20 mA -> Check first
  const close = ohm(160, () => el(lamp('', '5V')));
  assert.equal(close.length, 1); assert.equal(close[0][0], 'check'); assert.match(close[0][1], /is close to its limit$/); assert.match(close[0][2], /about 21 mA/);
  // LED with 180 Ω at 5 V: nominal 16.7 mA, worst-case 19.0 mA <= 20 mA -> quiet with normal number (17 mA)
  const ok = ohm(180, () => el(lamp('', '5V')));
  assert.equal(ok.length, 1); assert.equal(ok[0][0], 'none'); assert.match(ok[0][2], /With 180 Ω, about 17 mA/);
});
test('capacitors on a breadboard: reversed, over voltage, non-polarized, and on pins (1k)', () => {
  FIT.ecap = { me: 'the big capacitor', legs: [['plus', 0, 0], ['minus', 1, 0]], ways: [{ from: 'plus', to: 'minus', one: 1, cap: 4 }] }; P.ecap = { id: 'ecap', name: 'ecap', fit: FIT.ecap };
  FIT.ccap = { me: 'the small capacitor', legs: [['1', 0, 0], ['2', 1, 0]], ways: [{ from: '1', to: '2', cap: 4 }] }; P.ccap = { id: 'ccap', name: 'ccap', fit: FIT.ccap };
  try {
    // Polarized reversed on 5V and on pin -> Stop
    assert.ok(el({ ecap: { plus: 'GND', minus: '5V' } }).some(c => c[0] == 'stop' && /^The big capacitor is the wrong way around/.test(c[1])));
    assert.ok(el({ ecap: { plus: 'GND', minus: 'A' } }, out('A')).some(c => c[0] == 'stop' && /^The big capacitor is the wrong way around/.test(c[1])));
    // Polarized and non-polarized over cap -> Stop
    assert.ok(el({ ecap: { plus: '5V', minus: 'GND' } }).some(c => c[0] == 'stop' && /^The big capacitor gets too much/.test(c[1]) && /5 V.*4 V/.test(c[2])));
    assert.ok(el({ ccap: { 1: 'GND', 2: '5V' } }).some(c => c[0] == 'stop' && /^The small capacitor gets too much/.test(c[1])));
    assert.ok(el({ ccap: { 1: 'A', 2: 'GND' } }, out('A')).some(c => c[0] == 'stop' && /^The small capacitor gets too much/.test(c[1])));
    // Valid capacitors with cap >= 5 V -> quiet (and never flagged as a DC short!)
    other('ecap', { ways: [{ from: 'plus', to: 'minus', one: 1, cap: 16 }] }, () => {
      assert.deepEqual(el({ ecap: { plus: '5V', minus: 'GND' } }).filter(c => c[0] != 'none'), []);
      assert.deepEqual(el({ ecap: { plus: 'A', minus: 'GND' } }, out('A')).filter(c => c[0] != 'none'), []);
    });
    other('ccap', { ways: [{ from: '1', to: '2', cap: 16 }] }, () => {
      assert.deepEqual(el({ ccap: { 1: 'GND', 2: '5V' } }).filter(c => c[0] != 'none'), []);
    });
  } finally { for (const k of ['ecap', 'ccap']) { delete FIT[k]; delete P[k]; } }
});
test('a wire that is too thin for what goes through it', () => {
  const was = P.mm, W = [{ id: 'w1', slot: 'x', k: 'mm', net: 'GND', a: 'a1', b: 'a9' }, { id: 'w2', slot: 'x', k: 'mm', net: '5V', a: 'a3', b: 'a12' }, { id: 'w3', slot: 'x', k: 'mf', net: 'A', a: 'a5', b: 'a15' }], horn = (ma, plus = '5V') => other('horn', { ways: [{ from: 'plus', to: 'minus', ma, coil: 0 }] }, () => el({ horn: { plus, minus: 'GND' } }, out('A'), { wires: () => W })).filter(c => /wire/.test(c[1]));
  try {
    assert.deepEqual(horn(300), []); P.mm = { ...was, fit: { amps: .3 } }; // The record of the wire says .3 A
    assert.deepEqual(horn(300), []); stops(horn(301), ['A wire is too thin', 'Up to about 301 mA can go through one wire. “Wires, pin to pin” can take 300 mA at most. It can get very hot. Use a thicker wire.', ['w1', 'w2']]);
    P.mm = was; P.mf = { ...P.mf, fit: { amps: .02 } }; assert.deepEqual(horn(301), [], 'the thin wire goes to pin A, and nothing uses pin A');
    stops(horn(30, 'A'), ['A wire is too thin', 'Up to about 30 mA can go through one wire. “Wires, pin to socket” can take 20 mA at most. It can get very hot. Use a thicker wire.', ['w3']]);
  } finally { P.mm = was; delete P.mf.fit; }
});
