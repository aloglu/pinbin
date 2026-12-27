// The edges of the electric checks for a breadboard: one step below a limit is quiet, and one step above it is not. Each number is worked out by hand from the invented records.
// The board has 5 V, a pin gives 10 mA and all pins together 30 mA (every-piece.mjs). A lamp takes 2 V and up to 20 mA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../../pinbin/static/js/engine/core.js';
import { FIT, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { castOf, electric } from '../../pinbin/static/js/engine/project.js';
import { take } from '../../pinbin/static/js/records.js';
import { parts } from './every-piece.mjs';

take({ version: 1, part: parts, buy: [], project: [], build: [], draft: [] }); takeFits();
const other = (id, change, f) => { const was = FIT[id]; FIT[id] = { ...was, ...change }; try { return f(); } finally { FIT[id] = was; } }, out = (...n) => n.map((n, i) => `const byte ${n} = ${i + 2}; pinMode(${n}, OUTPUT);`).join('\n');
const made = (list, f) => { for (const [id, fit] of Object.entries(list)) { FIT[id] = { me: `the ${id}`, legs: [...new Set(fit.ways?.flatMap(w => [w.from, w.to]))].map((n, i) => [n, i, 0]), ...fit }; P[id] = { id, name: id, fit: FIT[id] }; } try { return f(); } finally { for (const id of Object.keys(list)) { delete FIT[id]; delete P[id]; } } };
const el = (things, program = '', more = {}) => { const data = { board: 'main', with: Object.fromEntries(Object.entries(things).map(([id, legs]) => [id, { part: id.split('_')[0], legs }])) }, pins = [...new Set([...program.matchAll(/(\w+) = /g)].map(m => m[1]))];
  return JSON.parse(JSON.stringify(electric({ data, cast: castOf(data), program, plan: { pin: Object.fromEntries(pins.map((n, i) => [n, `U.${i + 2}`])) }, wires: () => [], wiresOf: id => ['w-' + id], LEG: {}, loose: {}, ...more })).replaceAll('\u00a0', ' ')); };
const loud = l => l.filter(c => c[0] != 'none').map(c => [c[0], c[1], [...c[3]].sort()]), quiet = l => l.filter(c => c[0] == 'none').map(c => c[1]), text = (l, title) => l.find(c => c[1] == title)?.[2].replace(' Do not build this. Tell your agent.', '');
const res = (ohm, a = '1', b = '2') => ({ ways: [{ from: a, to: b, ohm, watt: 50 }] }), use = ma => ({ ways: [{ from: 'plus', to: 'minus', ma, coil: 0 }] }), npn = (max = 500, more = {}) => ({ ways: [{ from: 'B', to: 'E', v: .7, gate: 1, one: 1, ...more }, { from: 'C', to: 'E', press: 1, one: 1, max }] });
const strong = f => other('main', { pinMax: 40, all: 200 }, f);

test('only the transistor that is swapped gets the message, and an unused one gets none', () => strong(() => made({ base: res(300) }, () => { // (5 − .7) / 300 = 14 mA into the base, and a horn needs 100 mA
  const one = (n, C, E) => ({ [`horn_${n}`]: { plus: '5V', minus: C == 'GND' ? E : C }, [`valve_${n}`]: { C, B: 'b' + n, E }, [`base_${n}`]: { 1: 'A', 2: 'b' + n } });
  assert.deepEqual(loud(el({ ...one(1, 'c1', 'GND'), ...one(2, 'c2', 'GND') }, out('A'))), []);
  assert.deepEqual(loud(el({ ...one(1, 'c1', 'GND'), ...one(2, 'GND', 'e2') }, out('A'))), [['stop', 'Valve 2 is the wrong way around', ['valve_2']]]);
  assert.deepEqual(loud(el({ ...one(1, 'GND', 'e1'), ...one(2, 'c2', 'GND') }, out('A'))), [['stop', 'Valve 1 is the wrong way around', ['valve_1']]]);
  assert.deepEqual(loud(el({ valve: { C: 'GND', B: 'b1', E: 'GND' }, base: { 1: 'A', 2: 'b1' } }, out('A'))), [], 'both sides on ground: nothing is swapped');
  // The part behind the swapped transistor counts too: 101 mA is more than this valve takes
  assert.deepEqual(other('valve', npn(100), () => other('horn', use(101), () => loud(el(one(2, 'GND', 'e2'), out('A'))))).map(c => c[1]), ['The valve is the wrong way around', 'Too much goes through the valve']);
})));

test('pins that work against each other through resistors', () => {
  const between = ohm => made({ r: res(ohm) }, () => loud(el({ r: { 1: 'A', 2: 'B' } }, out('A', 'B'))));
  assert.deepEqual(between(500), [], '5 V / 500 Ω = 10 mA, which a pin gives');
  assert.deepEqual(between(490).map(c => c[1]), ['The r needs more than a pin can give'], '10.2 mA, when one pin is high and the other is low');
  const three = ohm => made({ r: res(ohm) }, () => loud(el({ r_1: { 1: 'A', 2: 'x' }, r_2: { 1: 'B', 2: 'x' }, r_3: { 1: 'C', 2: 'x' } }, out('A', 'B', 'C'))));
  assert.deepEqual(three(334), [], 'one against two: 5 V / (334 + 167) Ω = 9.98 mA'); assert.ok(three(330).some(c => c[0] == 'stop' && /more than a pin can give/.test(c[1])), '10.1 mA');
});

test('more buttons than Pinbin can try together', () => {
  const l = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [`push_${i}`, { x: 'IN', y: i ? 'm' : 'GND' }])), more = n => loud(el({ ...l(n), r10000: { 1: 'm', 2: 'GND' } }, 'const byte IN = 2; pinMode(IN, INPUT_PULLUP);'));
  assert.deepEqual(more(8), []); assert.deepEqual(more(9), [['check', 'Pinbin did not check every button combination', Array.from({ length: 9 }, (_, i) => `push_${i}`)]]);
});

test('a light close to its limit: 5 % more volts from USB, and 5 % less Ω', () => {
  const light = (ohm, legs, code = '') => made({ r: res(ohm) }, () => strong(() => loud(el({ r: legs[0], lamp: legs[1] }, code)))), near = [['check', 'The lamp is close to its limit', ['lamp', 'r']]];
  const up = [{ 1: '5V', 2: 'x' }, { plus: 'x', minus: 'GND' }], pin = [{ 1: 'A', 2: 'x' }, { plus: 'x', minus: 'GND' }], down = [{ 1: '5V', 2: 'x' }, { plus: 'x', minus: 'A' }], two = [{ 1: 'A', 2: 'x' }, { plus: 'x', minus: 'B' }];
  for (const [w, code] of [[up, ''], [pin, out('A')], [down, out('A')], [two, out('A', 'B')]]) { // (5 × 1.05 − 2) V / (.95 × 172 Ω) = 19.9 mA, and with 170 Ω 20.1 mA. 3 V / 170 Ω alone is 17.6 mA
    assert.deepEqual(light(172, w, code), []); assert.deepEqual(light(170, w, code), near);
  }
  const low = ohm => other('main', { volts: 3.3, most: 3.6 }, () => light(ohm, [{ 1: '3V3', 2: 'x' }, { plus: 'x', minus: 'GND' }])); // 3.3 V comes from a part that holds it, so only the resistor counts: 1.3 V / (.95 × 69 Ω) = 19.8 mA
  assert.deepEqual(low(69), []); assert.deepEqual(low(68), near);
});

test('exactly at a limit is quiet, and a little more is not', () => {
  const titles = l => l.map(c => c[1]);
  // All of USB: 500 mA, and the board needs 100 mA for itself
  const horn = ma => other('horn', use(ma), () => loud(el({ horn: { plus: '5V', minus: 'GND' } }))); assert.deepEqual(horn(400), []); assert.deepEqual(horn(401), [['stop', 'Everything together needs too much', ['horn']]]);
  // One supply of the board
  const rail = ma => other('main', { spare: { '5V': 50 } }, () => other('horn', use(ma), () => loud(el({ horn: { plus: '5V', minus: 'GND' } })))); assert.deepEqual(rail(50), []); assert.deepEqual(rail(51), [['stop', 'The 5 V of the tiny board is not enough', ['horn']]]);
  // One pin, and all pins
  const pin = (n, ma) => other('horn', use(ma), () => loud(el(Object.fromEntries(Array.from({ length: n }, (_, i) => [`horn_${i}`, { plus: 'ABCD'[i], minus: 'GND' }])), out(...'ABCD'.slice(0, n)))));
  assert.deepEqual(pin(1, 10), []); assert.deepEqual(titles(pin(1, 10.1)), ['The horn needs more than a pin can give']); assert.deepEqual(pin(3, 10), []); assert.deepEqual(pin(4, 7.6), [['stop', 'The pins together give too much', ['horn_0', 'horn_1', 'horn_2', 'horn_3']]]);
  const into = ma => other('horn', use(ma), () => loud(el(Object.fromEntries([0, 1, 2, 3].map(i => [`horn_${i}`, { plus: '5V', minus: 'ABCD'[i] }])), out('A', 'B', 'C', 'D')))); assert.deepEqual(into(7.5), []); assert.deepEqual(titles(into(7.6)), ['The pins together take too much']);
  // A group of pins: only its own pins count
  const group = (ma, g) => other('main', { groups: [{ pins: ['2', '3'], ...g }] }, () => pin(3, ma)); assert.deepEqual(group(7.5, { out: 15 }), []); assert.deepEqual(group(7.6, { out: 15 }), [['stop', 'One group of pins gives too much', ['horn_0', 'horn_1']]]); assert.deepEqual(group(7.6, { in: 15 }), [], 'they give, and the limit is for what comes in');
  const groupIn = (ma, g) => other('main', { groups: [{ pins: ['2', '3'], ...g }] }, () => into(ma)); assert.deepEqual(groupIn(7.5, { in: 15 }), []); assert.deepEqual(groupIn(7.5, { in: 14 }), [['stop', 'One group of pins takes too much', ['horn_0', 'horn_1']]]); assert.deepEqual(groupIn(7.5, { out: 14 }), []);
  // The transistor: what it switches, and its base. 4.3 V / 430 Ω = 10 mA into the base
  const valve = (fit, ma, ohm = 430) => strong(() => made({ base: res(ohm) }, () => other('valve', fit, () => other('horn', use(ma), () => loud(el({ horn: { plus: '5V', minus: 'c' }, valve: { C: 'c', B: 'b', E: 'GND' }, base: { 1: 'A', 2: 'b' } }, out('A')))))));
  assert.deepEqual(valve(npn(100), 100), []); assert.deepEqual(titles(valve(npn(100), 101, 300)), ['Too much goes through the valve']);
  assert.deepEqual(valve(npn(500), 100), [], 'the base gets a tenth'); assert.deepEqual(valve(npn(500), 102), [['check', 'The valve can get hot', ['base', 'valve']]]);
  assert.deepEqual(titles(valve(npn(500, { gain: 10 }), 102)), ['The valve does not turn all the way on']); assert.deepEqual(titles(valve(npn(500, { gain: 11 }), 102)), ['The valve can get hot'], '110 mA are enough, but the base gets less than a tenth');
  // The heat of a resistor: 5 V × 5 V / 100 Ω = .25 W
  const hot = watt => made({ warm: { ways: [{ from: '1', to: '2', ohm: 100, watt }] } }, () => loud(el({ warm: { 1: '5V', 2: 'GND' } }))); assert.deepEqual(hot(.5), []); assert.deepEqual(titles(hot(.49)), ['The warm gets hot']); assert.deepEqual(titles(hot(.25)), ['The warm gets hot']); assert.deepEqual(titles(hot(.24)), ['The warm gets too hot']);
  // A capacitor: its own volts are allowed
  const cap = (v, one) => made({ can: { ways: [{ from: 'plus', to: 'minus', cap: v, one }] } }, () => loud(el({ can: { plus: '5V', minus: 'GND' } }))); for (const one of [0, 1]) { assert.deepEqual(cap(5, one), []); assert.deepEqual(cap(4.9, one), [['stop', 'The can gets too much', ['can']]]); }
});

test('the gate of a MOSFET gets what is left behind its resistors', () => made({ mos: { ways: [{ from: 'G', to: 'S', gate: 1, vgs: 4.5 }, { from: 'D', to: 'S', press: 1, one: 1, max: 5000 }] }, up: res(1000), down: res(9000) }, () => {
  const l = ohm => other('down', res(ohm), () => loud(el({ horn: { plus: '5V', minus: 'd' }, mos: { G: 'g', D: 'd', S: 'GND' }, up: { 1: 'A', 2: 'g' }, down: { 1: 'g', 2: 'GND' } }, out('A'))));
  assert.deepEqual(l(9000), [], '5 V × 9 / 10 = 4.5 V'); assert.deepEqual(l(8000), [['stop', 'The mos does not turn all the way on', ['mos']]], '4.4 V');
  assert.deepEqual(loud(el({ horn: { plus: '5V', minus: 'd' }, mos: { G: 'IN', D: 'd', S: 'GND' }, down: { 1: 'IN', 2: 'GND' } }, 'const byte IN = 2; pinMode(IN, INPUT);')), [], 'nothing turns it on');
}));

test('too many volts at a pin: who sends them, and what the resistors leave', () => {
  const sensor = { volts: [4.5, 5.5], gives: ['OUT'], legs: [['VCC', 0, 0], ['GND', 1, 0], ['OUT', 2, 0]], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }] }, low = f => other('main', { volts: 3.3, most: 3.6 }, f), read = 'const byte IN = 2; pinMode(IN, INPUT);';
  made({ sonar: sensor, up: res(1000), down: res(1000), rest: res(9000) }, () => low(() => {
    const ok = el({ sonar: { VCC: '5V', GND: 'GND', OUT: 'o' }, up: { 1: 'o', 2: 'IN' }, down: { 1: 'IN', 2: 'GND' } }, read); assert.deepEqual(loud(ok), []);
    assert.equal(text(ok, 'Pin 2 does not get too many volts'), 'The sonar sends 5 V. The resistors lower this to about 2.5 V, and the tiny board can take 3.6 V there.');
    const plus = el({ up: { 1: '5V', 2: 'IN' }, down: { 1: 'IN', 2: 'GND' } }, read); assert.equal(text(plus, 'Pin 2 does not get too many volts'), 'The + line gives 5 V. The resistors lower this to about 2.5 V, and the tiny board can take 3.6 V there.');
    const bad = el({ sonar: { VCC: '5V', GND: 'GND', OUT: 'o' }, up: { 1: 'o', 2: 'IN' }, rest: { 1: 'IN', 2: 'GND' } }, read); assert.deepEqual(loud(bad), [['stop', 'Too many volts for pin 2', ['rest', 'sonar', 'up']]]); assert.match(text(bad, 'Too many volts for pin 2'), /^The sonar can send 5 V to this pin, and the tiny board can take 3\.6 V there\./);
    assert.deepEqual(loud(other('sonar', { sends: 3.3 }, () => el({ sonar: { VCC: '5V', GND: 'GND', OUT: 'IN' } }, read))), [], 'its record says that it sends 3.3 V');
    assert.deepEqual(loud(el({ sonar: { VCC: '5V', GND: 'GND', OUT: 'IN' } }, read)).map(c => c[1]), ['Too many volts for pin 2']);
  }));
  // A part that hears: 3.3 V is enough for one that needs 3 V, and too little for one that needs 3.5 V
  const strip = hears => made({ strip: { volts: [4.5, 5.5], hears, legs: [['VCC', 0, 0], ['GND', 1, 0], ['IN', 2, 0]], gives: [], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }] } }, () => low(() => loud(el({ strip: { VCC: '5V', GND: 'GND', IN: 'A' } }, out('A')))));
  assert.deepEqual(strip(3.3), []); assert.deepEqual(strip(3.5), [['stop', 'The strip does not notice 3.3 V', ['strip']]]); assert.deepEqual(strip(undefined), [['check', 'Does the strip notice 3.3 V?', ['strip']]]);
  // A part that does not say what it sends, on a pin that takes less than its power
  assert.deepEqual(made({ box: { volts: [4.5, 5.5], legs: [['VCC', 0, 0], ['GND', 1, 0], ['X', 2, 0]], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }] } }, () => low(() => loud(el({ box: { VCC: '5V', GND: 'GND', X: 'IN' } }, read))).map(c => c[1])).includes('Which pins of the box send?'), true);
});

test('the power leg has another name, and a part gets the wrong volts', () => {
  const chip = (name, volts) => ({ volts, legs: [[name, 0, 0], ['GND', 1, 0], ['S', 2, 0]], gives: ['S'], ways: [{ from: name, to: 'GND', one: 1, ma: 5 }] }), read = 'const byte IN = 2; pinMode(IN, INPUT);';
  for (const name of ['VCC', 'VDD', '+', 'PLUS']) { const l = v => made({ chip: chip(name, v) }, () => loud(el({ chip: { [name]: '5V', GND: 'GND', S: 'IN' } }, read))); assert.deepEqual(l([3, 5]), [], name); assert.deepEqual(l([3, 4.9]), [['stop', 'The chip does not fit 5 V', ['chip']]], name); assert.deepEqual(l([5, 6]), [], name); assert.deepEqual(l([5.1, 6]), [['stop', 'The chip does not fit 5 V', ['chip']]], name); }
  // A part with its own names for all legs, on a board whose pins give 3.3 V: the signal leg is no power leg
  const arm = { volts: [4.5, 5.5], hears: 3, gives: [], legs: [['P', 0, 0], ['M', 1, 0], ['T', 2, 0]], ways: [{ from: 'P', to: 'M', one: 1, ma: 5, coil: 0 }] }, on = (fit, legs) => other('main', { volts: 3.3, most: 3.6 }, () => made({ arm: fit }, () => loud(el({ arm: legs }, out('A')))));
  assert.deepEqual(on(arm, { P: '5V', M: 'GND', T: 'A' }), []); assert.deepEqual(on(arm, { P: '3V3', M: 'GND', T: 'A' }), [['stop', 'The arm does not fit 3.3 V', ['arm']]]); assert.deepEqual(on({ ...arm, ways: [{ from: 'P', to: 'M', ma: 5, coil: 0 }] }, { P: '5V', M: 'GND', T: 'A' }), [], 'a part that works both ways around');
  assert.deepEqual(on({ ...arm, io: 3.3 }, { P: '5V', M: 'GND', T: '5V' }).map(c => c[1]), ['The arm gets too much at T']);
  assert.deepEqual(made({ chip: chip('VCC', [3, 5]) }, () => loud(el({ chip: { VCC: 'A', GND: 'GND', S: 'IN' } }, `${out('A')} const byte IN = 3; pinMode(IN, INPUT);`))), [], 'a pin gives its power');
});

test('a pin that reads: what keeps it still', () => {
  const l = (things, code) => made({ r: res(10000) }, () => loud(el(things, `const byte IN = 2; ${code}`))), IN = 'pinMode(IN, INPUT);', UP = 'pinMode(IN, INPUT_PULLUP);', DOWN = 'pinMode(IN, INPUT_PULLDOWN);', rest = [['stop', 'Pin 2 has nothing to rest on', ['push']]], never = [['stop', 'Pin 2 never changes', ['push']]];
  assert.deepEqual(l({ push: { x: 'IN', y: 'GND' } }, IN), rest); assert.deepEqual(l({ push: { x: 'IN', y: '5V' } }, IN), rest); assert.deepEqual(l({ push: { x: 'IN', y: 'GND' } }, UP), []); assert.deepEqual(l({ push: { x: 'IN', y: '5V' } }, DOWN), []); assert.deepEqual(l({ push: { x: 'IN', y: '5V' } }, UP), never); assert.deepEqual(l({ push: { x: 'IN', y: 'GND' } }, DOWN), never);
  for (const [a, b] of [['GND', '5V'], ['5V', 'GND']]) { assert.deepEqual(l({ push: { x: 'IN', y: a }, r: { 1: 'IN', 2: b } }, IN), [], 'a resistor to the other side'); assert.deepEqual(l({ push: { x: 'IN', y: a }, r_1: { 1: 'IN', 2: 'm' }, r_2: { 1: 'm', 2: b } }, IN), [], 'two resistors in a row'); }
  assert.deepEqual(l({ push: { x: 'IN', y: 'm' }, r: { 1: 'm', 2: 'GND' } }, IN), rest, 'the resistor is behind the button');
  const hint = y => made({}, () => el({ push: { x: 'IN', y } }, `const byte IN = 2; ${IN}`))[0][2]; assert.match(hint('GND'), /must use INPUT_PULLUP\. Tell your agent\.$/); assert.match(hint('5V'), /must use INPUT_PULLDOWN, or add a resistor to ground/);
  const both = l({ push_1: { x: 'IN', y: 'GND' }, push_2: { x: 'IN', y: '5V' } }, UP); assert.ok(!both.some(c => c[1] == 'Pin 2 never changes'), 'one of the two buttons changes it');
  // A sensor that sends holds the pin, also behind a resistor
  made({ chip: { volts: [3, 5.5], gives: ['S'], legs: [['VCC', 0, 0], ['GND', 1, 0], ['S', 2, 0]], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }] } }, () => { assert.deepEqual(l({ chip: { VCC: '5V', GND: 'GND', S: 'IN' } }, IN), []); assert.deepEqual(l({ chip: { VCC: '5V', GND: 'GND', S: 'm' }, r: { 1: 'm', 2: 'IN' } }, IN), []); assert.deepEqual(l({ chip: { VCC: '5V', GND: 'GND', S: 'm' }, push: { x: 'm', y: 'IN' } }, IN).map(c => c[1]), ['Pin 2 has nothing to rest on'], 'only while somebody presses'); });
});

test('pins that Pinbin cannot read from the program: alone, and only together', () => {
  const code = 'const byte A = 2; const byte B = 3; Thing t(A, B);', lamps = n => made({ r: res(500) }, () => loud(el(Object.fromEntries(['A', 'B', 'C', 'D', 'E', 'F'].slice(0, n).flatMap((p, i) => [[`r_${i}`, { 1: p, 2: 'x' + i }], [`lamp_${i}`, { plus: 'x' + i, minus: 'GND' }]])), 'A B C D E F'.split(' ').slice(0, n).map((p, i) => `const byte ${p} = ${i + 2};`).join(' ') + ` Thing t(${'A B C D E F'.split(' ').slice(0, n)});`))); // 3 V / 500 Ω = 6 mA each
  assert.deepEqual(lamps(5), [], '30 mA, and all pins give 30 mA'); assert.deepEqual(lamps(6).map(c => [c[0], c[1]]), [['check', 'Pinbin cannot read from the program what these pins do']]);
  const l = loud(el({ lamp_1: { plus: 'A', minus: 'GND' }, lamp_2: { plus: 'B', minus: 'GND' } }, code)); assert.deepEqual(l.map(c => c[1]), ['Pinbin cannot read from the program what pin 2 does', 'Pinbin cannot read from the program what pin 3 does'], 'what is said for one pin is not said again for both');
  assert.deepEqual(l.map(c => c[2]), [['lamp_1'], ['lamp_2']]);
});

test('what is in order: the full words for a pin, a transistor and buttons', () => {
  const one = made({ r: res(500) }, () => el({ r: { 1: 'A', 2: 'x' }, lamp: { plus: 'x', minus: 'GND' } }, out('A'))), at = one.find(c => c[1] == 'The lamp has a resistor'); assert.deepEqual(at.slice(2), ['With 500 Ω, about 6 mA goes through the lamp. It can take 20 mA, and a pin of the tiny board can give 10 mA.', ['r', 'lamp'], 'lamp/0 main']);
  const two = made({ r: res(500) }, () => el({ r_1: { 1: '5V', 2: 'x' }, r_2: { 1: '5V', 2: 'x' }, lamp: { plus: 'x', minus: 'GND' } })).find(c => c[1] == 'The lamp has a resistor'); assert.equal(two[2], 'At most 12 mA goes through the lamp. It can take 20 mA.');
  const horn = strong(() => made({ base: res(300) }, () => el({ horn: { plus: '5V', minus: 'c' }, valve: { C: 'c', B: 'b', E: 'GND' }, base: { 1: 'A', 2: 'b' } }, out('A')))).find(c => c[1] == 'The horn does not load the pin'); assert.deepEqual(horn.slice(2, 4), ['The pin sends only about 14 mA into the valve. The horn gets its power from the + line. Nobody has measured it.', ['horn', 'base', 'valve']]);
  const reads = n => `const byte ${n} = 2; pinMode(${n}, INPUT_PULLUP);`, hands = el({ push_1: { x: 'P', y: 'GND' }, push_2: { x: 'Q', y: 'GND' } }, reads('P') + reads('Q')).find(c => /no power wire/.test(c[1])); assert.deepEqual(hands.slice(1, 4), ['Button 1 and button 2 get no power wire', 'They only connect a signal wire to ground when you use them. No wire brings them power, so a wrong turn cannot break them.', ['push_1', 'w-push_1', 'push_2', 'w-push_2']]);
  assert.deepEqual(quiet(made({ r: res(10000) }, () => el({ push: { x: 'P', y: '5V' }, r: { 1: 'P', 2: 'GND' } }, 'const byte P = 2; pinMode(P, INPUT);'))), ['Plus and minus do not touch'], 'this button gets a power wire');
});
