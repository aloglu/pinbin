// The electricity of a project on a breadboard: what Pinbin stops, with its full words, and what it lets through. Each number is worked out by hand from the invented records in every-piece.mjs:
// the board has 5 V, a pin gives 10 mA and all pins together 30 mA. A lamp takes 2 V and up to 20 mA. A horn takes 100 mA. So a lamp with 300 Ω gets (5 − 2) / 300 = 10 mA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../../pinbin/static/js/engine/core.js';
import { FIT, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { castOf, electric } from '../../pinbin/static/js/engine/project.js';
import { take } from '../../pinbin/static/js/records.js';
import { parts } from './every-piece.mjs';

take({ version: 1, part: parts, buy: [], project: [], build: [], draft: [] }); takeFits();
const other = (id, change, f) => { const was = FIT[id]; FIT[id] = { ...was, ...change }; try { return f(); } finally { FIT[id] = was; } }, ohm = (n, f) => other('r300', { ways: [{ from: '1', to: '2', ohm: n }] }, f);
const LEFT = 'Plus and minus do not touch', END = ' Do not build this. Tell your agent.', out = (...n) => n.map(n => `const byte ${n} = 2; pinMode(${n}, OUTPUT);`).join('\n'), reads = 'const byte IN = 2; pinMode(IN, INPUT);'; // Pins that give, and one that reads
// The parts, by id and legs. lamp_1 and lamp_2 are two lamps. The result is without the last line, which is always the same
const el = (things, program = '', more = {}) => { const data = { board: 'main', with: Object.fromEntries(Object.entries(things).map(([id, legs]) => [id, { part: id.split('_')[0], legs }])) }, pins = [...program.matchAll(/(\w+) = /g)].map(m => m[1]);
  return JSON.parse(JSON.stringify(electric({ data, cast: castOf(data), program, plan: { pin: Object.fromEntries(pins.map(n => [n, 'U.2'])) }, wires: () => [], wiresOf: id => ['w-' + id], LEG: {}, loose: {}, ...more })).replaceAll('\u00a0', ' ')).filter(c => c[1] != LEFT); };
const stops = (l, ...want) => assert.deepEqual(l, want.map(([t, b, on]) => ['stop', t, b + END, on])), lamp = (n = '', from = 'A', to = 'GND') => ({ [`r300${n}`]: { 1: from, 2: 'x' + n }, [`lamp${n}`]: { plus: 'x' + n, minus: to } });

test('a light needs a resistor, with enough Ω', () => {
  stops(el({ lamp: { plus: 'A', minus: 'GND' } }, out('A')), ['The lamp has no resistor', 'Nothing holds the electricity back, so far too much goes through the lamp.', ['lamp']]);
  for (const n of [2, 3]) { const l = Array.from({ length: n }, (_, i) => `lamp_${i + 1}`); stops(other('lamp', { ways: [{ from: 'plus', to: 'minus', v: 2.5, max: 20, one: 1 }] }, () => el(Object.fromEntries(l.map((id, i) => [id, { plus: i ? 'x' + i : '5V', minus: i == n - 1 ? 'GND' : 'x' + (i + 1) }])))), ['Lamp 1 has no resistor', 'Nothing holds the electricity back, so far too much goes through lamp 1.', l]); } // Two or three in a row are no resistor
  stops(ohm(100, () => el(lamp('', '5V'))), ['Too much goes through the lamp', 'About 30 mA goes through the lamp. It can take 20 mA. It needs a resistor with more Ω.', ['r300', 'lamp']]);
  assert.deepEqual(ohm(150, () => el(lamp('', '5V'))), [['none', 'The lamp has a resistor', 'With 150 Ω, about 20 mA goes through the lamp. It can take 20 mA.', ['r300', 'lamp'], 'lamp/0 main']], 'exactly its limit');
  const low = el({ lamp_1: { plus: '5V', minus: 'x' }, lamp_2: { plus: 'x', minus: 'y' }, lamp_3: { plus: 'y', minus: 'z' }, r300: { 1: 'z', 2: 'GND' } }); assert.deepEqual(low.map(c => [c[1], c[2]]), [1, 2, 3].map(n => [`Lamp ${n} has a resistor`, `With 300 Ω, about 0 mA goes through lamp ${n}. It can take 20 mA.`])); // 6 V is more than 5 V
});
test('two ways into one light add up', () => {
  const two = n => ohm(n, () => el({ r300_1: { 1: '5V', 2: 'x' }, r300_2: { 1: '5V', 2: 'x' }, lamp: { plus: 'x', minus: 'GND' } }));
  stops(two(160), ['Too much goes through the lamp', 'About 38 mA goes through the lamp. It can take 20 mA. It needs a resistor with more Ω.', ['r300_1', 'lamp', 'r300_2']]); // 18.75 mA each, so one alone looks right
  assert.deepEqual(two(300), [['none', 'The lamp has a resistor', 'At most 20 mA goes through the lamp. It can take 20 mA.', ['r300_1', 'lamp', 'r300_2'], 'lamp/0 main']]);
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
  stops(other('push', { ways: [{ from: 'x', to: 'y', ma: 5 }] }, () => el({ horn: { plus: 'A', minus: 'm' }, push: { x: 'm', y: 'GND' } }, out('A'))), more('The horn', 100, ['horn', 'push']), all(100, ['horn', 'push'])); // The larger of the two
  stops(el({ horn: { plus: 'A', minus: 'GND' }, ...lamp() }, out('A')), more('The horn', 100, ['horn']), all(110, ['horn', 'r300', 'lamp'])); // It says this once, and not again for the pin
});
test('a servo makes its pin give power, if the program has one', () => {
  const servo = t => el({ horn: { plus: 'A', minus: 'GND' } }, 'const byte A = 2;\n' + t).length; assert.equal(servo('Servo s; s.attach(A);'), 2); assert.equal(servo('Servo s; s.attach(A, 500, 2400);'), 2); assert.equal(servo('tool.attach(A);'), 0); assert.equal(servo('Servo s; s.write(A);'), 0); assert.equal(servo('Servo s; s.attach(A); pinMode(A, INPUT);'), 0);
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
  assert.match(other('main', { pinMax: 12 }, () => el({ r300: { 1: 'A', 2: 'x' }, lamp: { plus: 'x', minus: 'GND' }, r1000: { 1: 'x', 2: 'GND' } }, out('A')))[0][2], /Together they need about 14 mA/); // 10 and 3.85. The resistor alone holds back only at 5 V / 300 Ω = 16.7
});
test('ways that go around: back to the same pin, through plus, or twice through one switch', () => {
  stops(ohm(100, () => el({ r300_1: { 1: 'A', 2: 'x' }, r300_2: { 1: 'A', 2: 'x' }, r10000: { 1: 'x', 2: 'GND' } }, out('A')))); stops(el({ r1000: { 1: 'A', 2: '5V' }, horn: { plus: '5V', minus: 'GND' } }, out('A')));
  assert.ok(!other('valve', { ways: [{ from: 'C', to: 'B', press: 1 }, { from: 'B', to: 'E', press: 1 }] }, () => el({ valve: { C: '5V', B: 'IN', E: 'GND' } }, reads)).some(c => /touch/.test(c[1])), 'a switch closes one side at a time');
});
test('many things behind one button count together, and one thing behind two buttons counts once', () => {
  const l = [1, 2, 3, 4, 5].map(i => 'horn_' + i); stops(el({ push: { x: '5V', y: 'm' }, ...Object.fromEntries(l.map(id => [id, { plus: 'm', minus: 'GND' }])) }), ['Everything together needs too much', 'It is about 500 mA, and the USB cable gives 400 mA safely. It needs its own power, and Pinbin cannot plan that yet.', ['push', ...l]]);
  stops(other('horn', { ways: [{ from: 'plus', to: 'minus', ma: 300, one: 1 }] }, () => el({ push_1: { x: '5V', y: 'm' }, push_2: { x: '5V', y: 'm' }, horn: { plus: 'm', minus: 'GND' } })));
  assert.match(other('horn', { ways: [{ from: 'plus', to: 'minus', ma: 210, one: 1 }] }, () => el({ push_1: { x: '5V', y: 'm' }, push_2: { x: '5V', y: 'm' }, horn_1: { plus: 'm', minus: 'GND' }, horn_2: { plus: 'm', minus: 'GND' } }))[0][2], /^It is about 420 mA/);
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
