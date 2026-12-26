// The electricity of a project on a board for solder. The expected numbers are worked out by hand, from the invented limits in tests/parts.json: a pin gives 20 mA and measures up to 2.8 V, the 3.3 V pin has 200 mA left, the screen needs 30 mA and takes 2.5 to 3.5 V, and the sensor needs 2 mA and takes 2 to 3.6 V.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { P } from '../../pinbin/static/js/engine/core.js';
import { PADS, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { solderElectric, waysOf } from '../../pinbin/static/js/engine/solder-electric.js';
import { padsOf } from '../../pinbin/static/js/engine/solder-fit.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
import { SRC } from '../../pinbin/static/js/engine/sources.js';
import { take } from '../../pinbin/static/js/records.js';
import { ST } from '../../pinbin/static/js/state.js';
import { sample } from './load.mjs';

const records = sample(); take({ draft: [], ...records });
const DATA = records.project.find(p => p.id == 'meter'), COPY = structuredClone;
for (const ohm of [47, 75, 100, 120, 150, 180, 1000, 10000, 47000, 75000]) P['t' + ohm] = { id: 't' + ohm, name: `Resistor ${ohm}`, fit: { ohm } };
takeFits();
const res = (ohm, a, b) => ({ part: ohm == 100000 ? 'r100000' : 't' + ohm, legs: { 1: a, 2: b } });
const SAID = new Set(); // Every Stop and every Check first of this file, for the last test
// Only the connections count here, so no layout is necessary
function look(things) {
  const cast = Object.fromEntries(Object.entries(things).map(([id, o]) => [id, { legs: {}, ...o, id, f: padsOf(o.part), me: o.me || padsOf(o.part).me }]));
  const l = solderElectric({ all: Object.values(cast), cast, netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]], legSay: k => `${k.split('.')[1]} of ${cast[k.split('.')[0]].me}` });
  for (const c of l) { assert.ok(c[3].length, `${c[1]}: it marks nothing`); for (const i of c[3]) { const [id, leg] = i.split('.'); assert.ok(cast[id] && (!leg || cast[id].legs[leg]), `${c[1]}: ${i}`); } for (const s of (c[4] || '').split(' ').filter(Boolean)) assert.ok(SRC[s], s); } // Each check marks real things, and names real sources
  for (const c of l) if (c[0] != 'none') SAID.add(`${c[0]}: ${c[1]}. ${c[2]}`.replaceAll('\u00a0', ' ')); return l;
}
const meter = f => { const t = COPY(DATA.with); f?.(t); return look(t); }, of = (l, k) => l.filter(c => c[0] == k), line = c => `${c[1]}. ${c[2]}`;
const main = legs => ({ part: 'board-a', legs: { GND: 'GND', '3V3': '3V3', ...legs } }), small = things => look({ main: main(things.pins), ...Object.fromEntries(Object.entries(things).filter(([k]) => k != 'pins')) });
const only = (l, k, re, n = 1) => { const got = of(l, k).map(line); assert.equal(got.length, n, got.join('\n') || `no ${k}: ${l.map(line).join('\n')}`); assert.match(got[0], re); return of(l, k)[0]; };
const quiet = l => assert.deepEqual(l.filter(c => c[0] != 'none').map(line), []);

test('The project has no Stop, and the numbers are right', () => {
  const l = meter(), t = l.map(line).join('\n'); quiet(l);
  assert.match(t, /The screen and the sensor get 3\.3 V\. Each of them can take that/);
  assert.match(t, /Pin P2 of the main board gets 2\.1 V at most/); // 4.2 V through two equal resistors
  assert.match(t, /Plus goes to plus of the big capacitor\. .*It gets 3\.3 V, and it can take 16 V/); assert.match(t, /need about 32 mA\. The main board has about 200 mA left/); // 30 + 2
  assert.match(t, /comes from a similar one\. Nobody has measured yours/); assert.equal(l.length, 4);
  assert.deepEqual(l.map(c => c[4]), ['screen-a/0 sensor-a/0', undefined, 'board-a/2', 'board-a/1 screen-a/1']); assert.match(t, /more than 3\.6 V can break it/);
});
test('the page shows these checks, for every variant, and marks the wires', () => {
  const K = makeSolder(DATA, DATA.plan); for (const v of ['a', 'b']) { ST.v.meter = v; const C = K.checks(), W = K.wires(); assert.deepEqual(C.filter(c => c[0] == 'stop'), []); assert.match(C.map(c => c[0]).join(), /^(check,)+none(,none)+$/); const half = C.find(c => /^Pin P2/.test(c[1])); assert.equal(half[3].filter(i => W.some(w => w.id == i && [w.a, w.b].includes('main.P2'))).length, W.filter(w => [w.a, w.b].includes('main.P2')).length); for (const c of C) for (const i of c[3] || []) assert.ok(!i.includes('.') || W.some(w => w.id == i), i); }
  ST.v.meter = 'a'; const d = COPY(DATA); d.with.caphalf.legs = { 1: 'ON', 2: 'GND' }; d.with.r1.legs = { 1: 'ON', 2: 'ON' }; const C = makeSolder(d, d.plan).checks(); assert.equal(C[0][0], 'stop'); assert.ok(C.some(c => /^The resistor does nothing/.test(c[1]))); assert.ok(!C.some(c => /do not touch|too much voltage|strong enough/.test(c[1])), 'no comfort next to a Stop');
});

// ---- The battery
test('plus and minus of the battery swapped', () => {
  only(meter(t => { t.batsock.legs = { plus: 'BATN', minus: 'BATP' }; }), 'stop', /^The battery is the wrong way around\. .*start a fire/); only(meter(t => { t.mainsock.legs = { plus: 'BATN', minus: 'ON' }; }), 'stop', /^The battery is the wrong way around/);
});
test('the battery goes nowhere', () => {
  only(meter(t => { t.batsock.legs.minus = 'OTHER'; }), 'stop', /^The battery has no way back/); only(meter(t => { t.batsock.legs.plus = 'OTHER'; }), 'stop', /^The battery does not reach the main board/);
  only(meter(t => { delete t.main.plug; }), 'stop', /^The battery needs a battery input/); only(meter(t => { t.switch.legs = { 2: 'BATP', 3: 'HALF', 1: 'X' }; }), 'stop', /^The battery does not reach/);
});
test('the switch can make a shortcut, also in only one position', () => {
  const c = only(meter(t => { t.switch.legs[1] = 'GND'; }), 'stop', /^Plus can touch minus\. When you use the switch, plus goes straight to minus/); assert.ok(c[3].includes('switch'));
  quiet(meter(t => { t.switch.legs = { 1: 'ON', 2: 'BATP' }; })); // The other end is just as good
  only(meter(t => { t.switch.legs[1] = '3V3'; }), 'stop', /^Two sources of power touch\. When you use the switch, .*3\.3 V pin/);
  quiet(meter(t => { t.switch.legs = { 1: 'GND', 2: 'ON2', 3: 'ON' }; t.link = { part: 'switch-a', legs: { 2: 'BATP', 3: 'ON' } }; })); // A switch has one position at a time, so ground and plus never meet
});
test('two switches together make a shortcut', () => { // Each one alone does nothing wrong
  const c = only(meter(t => { t.s2 = { part: 'switch-a', me: 'the second switch', legs: { 2: 'MID', 3: 'BATP' } }; t.s3 = { part: 'switch-a', me: 'the third switch', legs: { 2: 'MID', 1: 'GND' } }; }), 'stop', /^Plus can touch minus\. When you use the second switch and the third switch/); assert.ok(c[3].includes('s2') && c[3].includes('s3') && !c[3].includes('switch'));
});
test('plus goes straight to minus or to another plus', () => {
  only(meter(t => { t.mainsock.legs = { plus: '3V3', minus: 'BATN' }; t.switch.legs[3] = '3V3'; t.r1.legs[1] = '3V3'; }), 'stop', /^Two sources of power touch\. The 3\.3 V pin of the main board touches the battery input/);
  only(small({ pins: { P1: 'KEY' }, knob: { part: 'knob-a', legs: { A: 'KEY', GND: 'GND', B: '3V3' } } }), 'stop', /^Plus can touch minus\. When you use the knob, plus goes straight to minus, from the 3\.3 V pin/);
  only(small({ pins: { P1: 'A', P2: 'B', '5V': '5V' }, knob: { part: 'knob-a', legs: { A: 'A', GND: 'GND', B: 'B', SW: '5V', GND2: '3V3' } } }), 'stop', /^Two sources of power touch\. When you use the knob, /);
});

test('two buttons together make a shortcut', () => {
  const knob = (me, a, b) => ({ part: 'knob-a', me, legs: { A: 'K1', B: 'K2', GND: 'GND', SW: a, GND2: b } }), pins = { P1: 'K1', P2: 'K2', P3: 'MID' };
  const c = only(small({ pins, a: knob('the first knob', '3V3', 'MID'), b: knob('the second knob', 'MID', 'GND') }), 'stop', /^Plus can touch minus\. When you use the first knob and the second knob/); assert.ok(c[3].includes('a') && c[3].includes('b'));
  only(small({ pins, a: knob('the knob', '3V3', 'MID'), s: { part: 'switch-a', legs: { 2: 'MID', 3: 'GND' } } }), 'stop', /^Plus can touch minus\. When you use the switch and the knob/); // A switch and a button
});
test('two different mistakes give two messages', () => {
  assert.deepEqual(of(meter(t => { t.switch.legs[1] = 'GND'; t.s2 = { part: 'switch-a', legs: { 2: 'BATP', 3: '3V3' } }; }), 'stop').map(c => c[1]).sort(), ['Plus can touch minus', 'Two sources of power touch']);
  const l = of(meter(t => { t.switch.legs[1] = 'GND'; t.s2 = { part: 'switch-a', me: 'the second switch', legs: { 2: 'BATP', 3: 'GND' } }; }), 'stop'); assert.deepEqual(l.map(c => /When you use ([^,]*)/.exec(c[2])[1]).sort(), ['the second switch', 'the switch']); // The same mistake at two places
});
test('a switch in the minus wire of the battery', () => quiet(meter(t => { t.batsock.legs.minus = 'BN'; t.s2 = { part: 'switch-a', legs: { 2: 'BN', 3: 'BATN' } }; })));

// ---- What a part can take
const SCREEN = { RST: 'RST', DATA: 'DATA', CLK: 'CLK' }, SPINS = { P1: 'RST', P2: 'DATA', P3: 'CLK' }, screen = legs => ({ part: 'screen-a', legs: { ...SCREEN, GND: 'GND', VCC: '3V3', ...legs } }), air = legs => ({ part: 'sensor-a', legs: { VIN: '3V3', GND: 'GND', OUT: 'A', ...legs } }), APINS = { P4: 'A' };
test('a part gets the voltage of its sheet', () => {
  quiet(small({ pins: { ...SPINS }, screen: screen() })); only(small({ pins: { ...SPINS, '5V': '5V' }, screen: screen({ VCC: '5V' }) }), 'stop', /^The screen gets too much\. It can get 5 V, and it can take 3\.5 V/); only(small({ pins: { ...APINS, '5V': '5V' }, air: air({ VIN: '5V' }) }), 'stop', /^The sensor gets too much\. It can get 5 V, and it can take 3\.6 V/);
  const l = meter(t => { t.screen.legs.VCC = 'ON'; t.capscreen.legs[1] = 'ON'; }); assert.ok(of(l, 'stop').some(c => /^The screen gets too much\. It can get 4\.2 V, and it can take 3\.5 V/.test(line(c)))); assert.equal(of(l, 'none').length, 0);
  only(small({ pins: SPINS, screen: screen({ GND: '3V3', VCC: 'GND' }) }), 'stop', /^The screen is the wrong way around/); only(small({ pins: SPINS, screen: screen({ GND: 'X' }) }), 'stop', /^The screen has no ground/); only(small({ pins: SPINS, screen: screen({ VCC: 'X' }) }), 'stop', /^The screen gets no power/);
  only(small({ pins: APINS, air: air({ VIN: 'X' }), r: res(47, '3V3', 'X') }), 'stop', /^The sensor gets its power through a resistor/);
});
test('a part behind a switch', () => { // With the switch open, nothing holds its voltage. Only the other position counts
  const s = { s: { part: 'switch-a', legs: { 2: '3V3', 3: 'SW' } } }, five = { s: { part: 'switch-a', legs: { 2: '5V', 3: 'SW' } } }, pins = { ...SPINS, '5V': '5V' }, cap = legs => ({ c: { part: 'cap-big', legs } });
  const l = small({ pins: SPINS, ...s, screen: screen({ VCC: 'SW' }), ...cap({ plus: 'SW', minus: 'GND' }) }); quiet(l); assert.match(l.map(line).join(), /The screen gets 3\.3 V\. It can take that.*Plus goes to plus of the big capacitor/);
  only(small({ pins, ...five, screen: screen({ VCC: 'SW' }) }), 'stop', /^The screen gets too much\. It can get 5 V/); only(small({ pins: SPINS, ...s, screen: screen(), ...cap({ plus: 'GND', minus: 'SW' }) }), 'stop', /^The big capacitor is the wrong way around/);
  only(small({ pins, ...five, screen: screen(), r: res(75, 'SW', 'GND') }), 'stop', /^The resistor gets too hot/); quiet(small({ pins: SPINS, s: { part: 'switch-a', legs: { 2: 'G', 3: 'GND' } }, screen: screen({ GND: 'G' }) })); // Also in the ground wire
  only(small({ pins: { ...pins, ...APINS }, air: air(), five: { part: 'switch-a', legs: { 2: '5V', 3: 'P' } }, r: res(10000, 'P', 'A') }), 'stop', /^(The sensor gets too much at OUT|Pin P4)/, 2);
});
test('a signal leg does not get more than the part itself', () => only(small({ pins: APINS, air: air({ OUT: 'A' }), bat: { part: 'battery-a', plug: 'b' }, b: { part: 'socket-a', legs: { plus: 'BAT', minus: 'N' } }, x: { part: 'socket-a', legs: { plus: 'BAT', minus: 'N' } }, main: { ...main({}), plug: 'x' }, r: res(1000, 'BAT', 'A') }), 'stop', /^The sensor gets too much at OUT\. This leg can get 4\.2 V/));
test('a part on the 5 V pin has no power from the battery', () => { // The sensor cannot take 5 V, so its limit is higher in this test
  const was = PADS['sensor-a'].gets; PADS['sensor-a'].gets = [['VIN', 2.2, 5.5]]; try { const l = meter(t => { t.main.legs['5V'] = '5V'; t.sensor.legs.VIN = '5V'; t.capsensor.legs[1] = '5V'; }); assert.match(line(only(l, 'check', /^The sensor works only with USB/)), /It gets its power from the 5 V pin of the main board\. When only the battery gives power, there is nothing on that pin\.$/); quiet(small({ pins: { ...APINS, '5V': '5V' }, air: air({ VIN: '5V' }) })); } finally { PADS['sensor-a'].gets = was; }
  const old = PADS['sensor-a'].gets; PADS['sensor-a'].gets = [['VIN', 3.1, 5.5]]; try { only(meter(t => { t.sensor.legs.VIN = 'ON'; t.capsensor.legs[1] = 'ON'; }), 'stop', /^The sensor gets too little\. It can get only 3 V, and it needs 3\.1 V/); } finally { PADS['sensor-a'].gets = old; }
  PADS['sensor-a'].gets = [['VIN', 2.2, 5.5]]; try { const t = of(meter(t => { t.sensor.legs.VIN = 'ON'; t.capsensor.legs[1] = 'ON'; }), 'none').map(line).join('\n'); assert.match(t, /The screen gets 3\.3 V\. The sensor gets 3 to 4\.2 V\./); assert.match(t, /The screen needs about 30 mA/, 'the sensor is not on the 3.3 V pin'); } finally { PADS['sensor-a'].gets = old; }
});
test('a capacitor with a plus leg', () => {
  const c = legs => ({ part: 'cap-big', legs }); only(small({ c: c({ plus: 'GND', minus: '3V3' }) }), 'stop', /^The big capacitor is the wrong way around\. .*burst/); quiet(small({ c: c({ plus: '3V3', minus: 'GND' }) })); quiet(small({ c: { part: 'c104', legs: { 1: 'GND', 2: '3V3' } } }));
  const w = PADS['cap-big'].ways[0]; w.cap = 4; try { only(small({ pins: { '5V': '5V' }, c: c({ plus: '5V', minus: 'GND' }) }), 'stop', /^The big capacitor gets too much\. It can get 5 V, and it can take 4 V/); quiet(small({ c: c({ plus: '3V3', minus: 'GND' }) })); } finally { w.cap = 16; }
});
test('a small resistor gets hot', () => { // 3.3 V: 0.25 W at 43.6 Ω. 5 V: 0.25 W at 100 Ω
  only(small({ pins: { '5V': '5V' }, r: res(75, '5V', 'GND') }), 'stop', /^The resistor gets too hot\. It must take 0\.33 W/); quiet(small({ pins: { '5V': '5V' }, r: res(120, '5V', 'GND') })); quiet(small({ r: res(47, '3V3', 'GND') }));
  only(small({ pins: { '5V': '5V' }, r: res(75, 'P', 'M'), a: { part: 'switch-a', legs: { 2: '5V', 3: 'P' } }, b: { part: 'switch-a', legs: { 2: 'GND', 3: 'M' } } }), 'stop', /^The resistor gets too hot/); // Between two switches, it can have no voltage at all
});

// ---- The pins
test('a pin gets too much', () => {
  assert.ok(of(meter(t => { t.main.legs.P2 = 'ON'; }), 'stop').some(c => /^Pin P2 of the main board gets too much\. It can get 4\.2 V, and it can take 3\.6 V/.test(line(c))));
  const l = meter(t => { t.r2.legs = { 1: 'HALF', 2: 'FAR' }; }); assert.ok(of(l, 'stop').some(c => /^Pin P2 of the main board gets too much\. It can get 4\.2 V/.test(line(c))), 'without the second resistor, nothing lowers the voltage');
  only(small({ pins: { '5V': '5V', P1: 'S' }, r: res(10000, '5V', 'S') }), 'stop', /^Pin P1 of the main board gets too much\. It can get 5 V/);
});
test('a pin that measures', () => { // Two equal resistors halve the voltage: 5 V becomes 2.5 V
  const d = (pin, a, b, from = '5V') => small({ pins: { '5V': '5V', [pin]: 'S' }, a: res(a, from, 'S'), b: res(b, 'S', 'GND') });
  only(d('P1', 47000, 75000), 'check', /^Pin P1 of the main board cannot measure all of it\. It can get 3\.1 V\. Above 2\.8 V/); // 5 × 75 / 122 = 3.07
  quiet(d('P1', 100000, 100000)); assert.match(d('P1', 100000, 100000).map(line).join(), /Pin P1 of the main board gets 2\.5 V at most/);
  only(d('P6', 100000, 100000, '3V3'), 'check', /^Pin P6 of the main board cannot measure\. .*Use P1, P2 and P3/); quiet(d('P6', 10000, 100000, '3V3')); only(d('P1', 10000, 100000, '3V3'), 'check', /cannot measure all of it\. It can get 3 V/); // 1.65 V is nothing, and 3 V is on
  const l = d('P1', 47000, 75000); assert.deepEqual(of(l, 'check')[0][3], ['main.P1']); assert.deepEqual(d('P1', 100000, 100000)[0][3], ['main.P1', 'a', 'b'], 'it marks the two resistors');
});
test('a pin that measures exactly up to what it gets, and an end of the scale', () => { // 5 V through two equal resistors: 2.5 V
  const { pin } = PADS['board-a'], was = pin.reads, two = () => small({ pins: { '5V': '5V', P1: 'S' }, a: res(100000, '5V', 'S'), b: res(100000, 'S', 'GND') });
  try { pin.reads = 2.5; quiet(two()); pin.reads = 2.4; only(two(), 'check', /cannot measure all of it\. It can get 2\.5 V\. Above 2\.4 V/); } finally { pin.reads = was; }
});
test('what the 3.3 V pin gives, in words: which number comes from a similar part, and from which source', () => {
  const said = (...l) => of(small({ pins: { ...SPINS, ...APINS }, ...Object.assign({}, ...l) }), 'none').find(c => c[1] == 'The 3.3 V pin is strong enough'), s = { s: screen() }, a = { a: air() };
  assert.deepEqual(said(a), ['none', 'The 3.3 V pin is strong enough', 'The sensor needs about 2 mA. The main board has about 200 mA left for them.', ['main', 'a'], 'board-a/1']);
  assert.deepEqual(said(s, a), ['none', 'The 3.3 V pin is strong enough', 'The screen and the sensor need about 32 mA. The main board has about 200 mA left for them. The number for the screen comes from a similar one. Nobody has measured yours.', ['main', 's', 'a'], 'board-a/1 screen-a/1']);
});
test('a chain of three resistors', () => { // 5 V over 1 k, 1 k and 1 k: 3.33 V and 1.67 V. Its first point goes to no pin
  const l = small({ pins: { '5V': '5V', P1: 'B' }, a: res(1000, '5V', 'A'), b: res(1000, 'A', 'B'), c: res(1000, 'B', 'GND') }); quiet(l); assert.match(l.map(line).join(), /P1 of the main board gets 1\.7 V at most/);
});
test('what a pin gives', () => { // 3.3 V: 20 mA at 165 Ω
  only(small({ pins: { P1: 'S' }, r: res(150, 'S', 'GND') }), 'stop', /^Pin P1 of the main board must give too much\. It can be about 22 mA, and a pin of the main board can give about 20 mA/); quiet(small({ pins: { P1: 'S' }, r: res(180, 'S', 'GND') }));
  only(small({ pins: { P1: 'S' }, r: res(150, '3V3', 'S') }), 'stop', /must give too much\. It can be about 22 mA/); // As minus, with the resistor at plus
  const two = small({ pins: { P1: 'S' }, r: res(180, 'S', 'GND'), q: res(1000, '3V3', 'S') }); quiet(two); assert.ok(!of(two, 'stop').length); only(small({ pins: { P1: 'S' }, r: res(180, 'S', 'GND'), q: res(180, 'S', 'GND') }), 'stop', /about 37 mA/); // Both at the same time
});
test('pins that touch something', () => {
  only(small({ pins: { P1: 'S', P2: 'S' } }), 'check', /^P1 and P2 touch each other/); only(small({ pins: { P1: 'GND' } }), 'check', /^Pin P1 of the main board is on ground/); only(small({ pins: { P1: '3V3' } }), 'check', /^Pin P1 of the main board is on plus/);
  quiet(small({ pins: { P1: 'S' }, k: { part: 'knob-a', legs: { A: 'S', GND: 'GND', B: 'T' } }, r: res(10000, '3V3', 'S') })); // A button to ground is normal
});
test('all parts on the 3.3 V pin together', () => { // 7 screens need 210 mA, and 6 need 180 mA
  const n = k => small({ pins: SPINS, ...Object.fromEntries(Array.from({ length: k }, (_, i) => ['s' + i, screen()])) }); quiet(n(6)); assert.match(only(n(7), 'stop', /^The 3\.3 V pin must give too much\. The parts need about 210 mA/)[3].join(), /main,s0/);
  assert.match(of(small({ pins: SPINS, s: screen(), a: res(100, '3V3', 'M'), b: res(100, 'M', 'GND') }), 'none').map(line).join(), /needs about 47 mA/); const l = small({ pins: { ...SPINS, P4: 'GND' }, s: screen() }); assert.ok(of(l, 'check').length == 1 && of(l, 'none').length == 2, 'a check does not hide the rest');
  assert.match(of(small({ pins: SPINS, s: screen(), a: res(100, '3V3', 'GND') }), 'none').map(line).join(), /need?s about 63 mA/); // A resistor from plus to minus takes 33 mA too
});

// ---- Legs
test('a leg goes nowhere', () => {
  only(small({ pins: SPINS, s: screen({ DATA: undefined }) }), 'stop', /^The screen has a leg without a wire\. The plan does not say where DATA of the screen goes/); only(small({ r: res(100, '3V3') }), 'stop', /^The resistor has a leg without a wire/);
  only(small({ pins: { P1: 'A', P2: 'B', P3: 'C' }, k: { part: 'knob-a', legs: { A: 'A', B: 'B', GND: 'GND', SW: 'C' } } }), 'stop', /leg without a wire\. .*where GND2/); quiet(small({ pins: { P1: 'A', P2: 'B' }, k: { part: 'knob-a', legs: { A: 'A', B: 'B', GND: 'GND' } } }));
  only(small({ pins: { P1: 'A' }, s: { part: 'switch-a', legs: { 2: 'A' } } }), 'stop', /^The switch does nothing here\. Only one of its legs/); only(small({ pins: { P1: 'A' }, r: res(100, 'A', 'A') }), 'stop', /^The resistor does nothing here\. 1 of the resistor and 2 of the resistor go to the same/);
});
test('Pinbin knows what every part does with electricity, or says that it does not', () => {
  for (const [k, f] of Object.entries(PADS)) if (f.legs) assert.ok(f.ways || f.gets || f.supply, k); assert.deepEqual(waysOf({ part: 'r100000', f: padsOf('r100000') }), [{ from: '1', to: '2', ohm: 100000 }]);
  const { ways } = PADS.c104; delete PADS.c104.ways; try { only(small({ c: { part: 'c104', legs: { 1: '3V3', 2: 'GND' } } }), 'check', /^Pinbin has no numbers for the capacitor/); assert.ok(of(small({ pins: { P1: '3V3' }, c: { part: 'c104', legs: { 1: '3V3', 2: 'GND' } } }), 'check').length == 2, 'the other checks go on'); } finally { PADS.c104.ways = ways; }
});
test('a project without a main board', () => assert.deepEqual(look({ r: res(1000, 'A', 'GND'), j: { part: 'socket-a', legs: { plus: 'A', minus: 'GND' } } }), []));

test('small things: a battery alone, a pin with other things around it, and a button that takes a pin to ground', () => {
  only(meter(t => { delete t.bat.plug; }), 'stop', /^The battery does not reach|^The battery has no way back/); const c = of(meter(t => { t.more = res(10000, '3V3', 'GND'); }), 'none').find(c => /^Pin P2/.test(c[1])); assert.deepEqual(c[3], ['main.P2', 'r1', 'r2'], 'only the resistors at this pin');
  quiet(small({ pins: { P7: 'B', P8: 'S' }, k: { part: 'knob-a', legs: { A: 'S', GND: 'GND', B: 'T', SW: 'B', GND2: 'GND' } }, r: res(150, '3V3', 'GND') })); // 22 mA go from plus to minus, and not through the pin
  assert.ok(!of(small({ pins: { P2: 'S' }, a: res(47000, '3V3', 'S'), b: res(10000, 'S', 'GND') }), 'none').some(c => /^Pin P2/.test(c[1])), '0.6 V counts as off');
  const K = PADS['knob-a'], was = K.ways; K.ways = [{ from: 'SW', to: 'GND2', press: 1 }]; try { only(small({ pins: { P1: 'A', P2: 'B' }, s: { part: 'switch-a', legs: { 2: '3V3', 3: 'M' } }, k: { part: 'knob-a', legs: { A: 'A', B: 'B', GND: 'GND', SW: 'M', GND2: 'GND' } } }), 'stop', /^Plus can touch minus\. When you use the switch and the knob, /); } finally { K.ways = was; }
});
test('exactly at a limit is still allowed', () => {
  const at = (o, more, f) => { const was = { ...o }; Object.assign(o, more); try { return f(); } finally { Object.assign(o, was); } }, sensor = v => small({ pins: { ...APINS, '5V': '5V' }, air: air({ VIN: v }) }), five = (id, more, f) => at(PADS[id], more, f), cap = PADS['cap-big'].ways[0], { pin } = PADS['board-a'];
  quiet(five('sensor-a', { gets: [['VIN', 3.3, 3.3]] }, () => sensor('3V3'))); quiet(five('sensor-a', { gets: [['VIN', 2, 5]] }, () => sensor('5V'))); quiet(at(cap, { cap: 5 }, () => small({ pins: { '5V': '5V' }, c: { part: 'cap-big', legs: { plus: '5V', minus: 'GND' } } })));
  quiet(at(pin, { ma: 3.3 / 1000 * 1000 }, () => small({ pins: { P1: 'S' }, r: res(1000, 'S', 'GND') }))); const l = five('board-a', { spare: 32 }, () => meter()); quiet(l); only(five('board-a', { spare: 31 }, () => meter()), 'stop', /^The 3\.3 V pin must give too much\. The parts need about 32 mA/);
});
test('every Stop and every Check first of this file, word by word', () => { // A person read each line of solder-checks.json. If a text changes on purpose, change it there too
  const end = ' Do not solder. Your agent must correct the plan first.'; for (const s of SAID) assert.equal(s.startsWith('stop'), s.endsWith(end), s); assert.deepEqual([...SAID].map(s => s.replace(end, '')).sort(), JSON.parse(readFileSync(new URL('solder-checks.json', import.meta.url))));
});
