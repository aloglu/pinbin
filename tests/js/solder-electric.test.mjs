// The electricity of a project on a board for solder. The expected numbers are worked out by hand, from the invented limits in tests/parts.json: a pin gives 20 mA and measures up to 2.8 V, the 3.3 V pin has 200 mA left, the screen needs 30 mA and takes 2.5 to 3.5 V, and the sensor needs 2 mA and takes 2 to 3.6 V.
import test, { beforeEach } from 'node:test';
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
for (const ohm of [47, 68, 75, 100, 120, 150, 180, 1000, 10000, 47000, 75000]) P['t' + ohm] = { id: 't' + ohm, name: `Resistor ${ohm}`, fit: { ohm, watt: .25 } };
takeFits();
const res = (ohm, a, b) => ({ part: ohm == 100000 ? 'r100000' : 't' + ohm, legs: { 1: a, 2: b } });
const SAID = new Set(); // Every Stop and every Check first of this file, for the last test
// Only the connections count here, so no layout is necessary
function look(things, wire) {
  const cast = Object.fromEntries(Object.entries(things).map(([id, o]) => [id, { legs: {}, ...o, id, f: padsOf(o.part), me: o.me || padsOf(o.part).me }]));
  const l = solderElectric({ all: Object.values(cast), cast, netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]], legSay: k => `${k.split('.')[1]} of ${cast[k.split('.')[0]].me}`, wire });
  for (const c of l) { assert.ok(c[3].length, `${c[1]}: it marks nothing`); for (const i of c[3]) { const [id, leg] = i.split('.'); assert.ok(cast[id] && (!leg || cast[id].legs[leg]), `${c[1]}: ${i}`); } for (const s of (c[4] || '').split(' ').filter(Boolean)) assert.ok(SRC[s], s); } // Each check marks real things, and names real sources
  for (const c of l) if (c[0] != 'none') SAID.add(`${c[0]}: ${c[1]}. ${c[2]}`.replaceAll('\u00a0', ' ')); return l;
}
const meter = f => { const t = COPY(DATA.with); f?.(t); return look(t); }, of = (l, k) => l.filter(c => c[0] == k), line = c => `${c[1]}. ${c[2]}`;
const main = legs => ({ part: 'board-a', legs: { GND: 'GND', '3V3': '3V3', ...legs } }), small = things => look({ main: main(things.pins), ...Object.fromEntries(Object.entries(things).filter(([k]) => k != 'pins')) });
const only = (l, k, re, n = 1) => { const got = of(l, k).map(line); assert.equal(got.length, n, got.join('\n') || `no ${k}: ${l.map(line).join('\n')}`); assert.match(got[0], re); return of(l, k)[0]; };
const quiet = l => assert.deepEqual(l.filter(c => c[0] != 'none').map(line), []);

test('The project has no Stop, and the numbers are right', () => {
  const l = meter(), t = l.map(line).join('\n'); quiet(l);
  assert.match(t, /The screen and the sensor get 3 to 3\.3 V\. Each of them can take that/);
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
test('a switch in the minus wire of the battery', () => {
  quiet(meter(t => { t.batsock.legs.minus = 'BN'; t.s2 = { part: 'switch-a', legs: { 2: 'BN', 3: 'BATN' } }; }));
  // SPDT on BAT-: connects to GND in pos 3, shorts to BAT+ in pos 1 (S1)
  only(meter(t => { t.batsock.legs.minus = 'BN'; t.s2 = { part: 'switch-a', me: 'the second switch', legs: { 2: 'BN', 3: 'BATN', 1: 'BATP' } }; }), 'stop', /^Plus can touch minus\. When you use the second switch, plus goes straight to minus, from the battery/);
  // DPDT switch: normal in one position, reversed in the other (S1c)
  PADS.dpdt = { me: 'the flip switch', legs: [['a', 0, 0], ['b', 1, 0], ['c', 2, 0], ['d', 3, 0], ['e', 4, 0], ['f', 5, 0]], ways: [{ from: 'a', to: 'c', at: 'norm' }, { from: 'b', to: 'd', at: 'norm' }, { from: 'a', to: 'e', at: 'rev' }, { from: 'b', to: 'f', at: 'rev' }] };
  try {
    only(meter(t => { delete t.switch; t.batsock.legs = { plus: 'BP', minus: 'BM' }; t.dp = { part: 'dpdt', legs: { a: 'BP', b: 'BM', c: 'ON', d: 'BATN', e: 'BATN', f: 'ON' } }; }), 'stop', /^The battery is the wrong way around\. When you use the flip switch, plus and minus of the battery are swapped/);
    // Only plus to GND in rev (minus disconnected from GND)
    only(meter(t => { delete t.switch; t.batsock.legs = { plus: 'BP', minus: 'BM' }; t.dp = { part: 'dpdt', legs: { a: 'BP', b: 'BM', c: 'ON', d: 'BATN', e: 'BATN', f: 'IDLE' } }; }), 'stop', /^The battery is the wrong way around\. When you use the flip switch, plus of the battery goes to minus of the main board/);
    // Only minus to inPlus in rev (plus disconnected)
    only(meter(t => { delete t.switch; t.batsock.legs = { plus: 'BP', minus: 'BM' }; t.dp = { part: 'dpdt', legs: { a: 'BP', b: 'BM', c: 'ON', d: 'BATN', e: 'IDLE', f: 'ON' } }; }), 'stop', /^The battery is the wrong way around\. When you use the flip switch, minus of the battery goes to plus of the main board/);
  } finally { delete PADS.dpdt; }
  // Permanently wired minus to inPlus while plus floats
  only(meter(t => { t.batsock.legs = { plus: 'OTHER', minus: 'ON' }; }), 'stop', /^The battery is the wrong way around\. Its minus goes to plus of the main board/);
});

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
test('a signal leg does not get more than the part itself', () => {
  only(small({ pins: APINS, air: air({ OUT: 'A' }), bat: { part: 'battery-a', plug: 'b' }, b: { part: 'socket-a', legs: { plus: 'BAT', minus: 'N' } }, x: { part: 'socket-a', legs: { plus: 'BAT', minus: 'N' } }, main: { ...main({}), plug: 'x' }, r: res(1000, 'BAT', 'A') }), 'stop', /^The sensor gets too much at OUT\. This leg can get 4\.2 V/);
  // S2: 5 V main board driving a 3.3 V screen on signal pins
  const stops = pinIs({ volts: 5, most: 5.5, high: 3.5, reads: 5 }, () => of(small({ pins: SPINS, s: screen() }), 'stop'));
  assert.ok(stops.some(c => /^The screen gets too much at RST\. This leg can get 5 V/.test(line(c))), stops.map(line).join('\n'));
});
test('a part on the 5 V pin has no power from the battery', () => { // The sensor cannot take 5 V, so its limit is higher in this test
  const was = PADS['sensor-a'].gets; PADS['sensor-a'].gets = [['VIN', 2.2, 5.5]]; try { const l = meter(t => { t.main.legs['5V'] = '5V'; t.sensor.legs.VIN = '5V'; t.capsensor.legs[1] = '5V'; }); assert.match(line(only(l, 'check', /^The sensor works only with USB/)), /It gets its power from the 5 V pin of the main board\. When only the battery gives power, there is nothing on that pin\.$/); quiet(small({ pins: { ...APINS, '5V': '5V' }, air: air({ VIN: '5V' }) })); } finally { PADS['sensor-a'].gets = was; }
  const old = PADS['sensor-a'].gets; PADS['sensor-a'].gets = [['VIN', 3.1, 5.5]]; try { only(meter(t => { t.sensor.legs.VIN = 'ON'; t.capsensor.legs[1] = 'ON'; }), 'stop', /^The sensor gets too little\. It can get only 3 V, and it needs 3\.1 V/); } finally { PADS['sensor-a'].gets = old; }
  PADS['sensor-a'].gets = [['VIN', 2.2, 5.5]]; try { const t = of(meter(t => { t.sensor.legs.VIN = 'ON'; t.capsensor.legs[1] = 'ON'; }), 'none').map(line).join('\n'); assert.match(t, /The screen gets 3 to 3\.3 V\. The sensor gets 3 to 4\.2 V\./); assert.match(t, /The screen needs about 30 mA/, 'the sensor is not on the 3.3 V pin'); } finally { PADS['sensor-a'].gets = old; }
});
test('a capacitor with a plus leg', () => {
  const c = legs => ({ part: 'cap-big', legs }); only(small({ c: c({ plus: 'GND', minus: '3V3' }) }), 'stop', /^The big capacitor is the wrong way around\. .*burst/); quiet(small({ c: c({ plus: '3V3', minus: 'GND' }) })); quiet(small({ c: { part: 'c104', legs: { 1: 'GND', 2: '3V3' } } }));
  const w = PADS['cap-big'].ways[0]; w.cap = 4; try { only(small({ pins: { '5V': '5V' }, c: c({ plus: '5V', minus: 'GND' }) }), 'stop', /^The big capacitor gets too much\. It can get 5 V, and it can take 4 V/); quiet(small({ c: c({ plus: '3V3', minus: 'GND' }) })); } finally { w.cap = 16; }
});
test('a small resistor gets hot', () => { // 3.3 V: 0.25 W at 43.6 Ω, 0.125 W at 87.1 Ω. 5 V: 0.25 W at 100 Ω, 0.125 W at 200 Ω
  only(small({ pins: { '5V': '5V' }, r: res(75, '5V', 'GND') }), 'stop', /^The resistor gets too hot\. It must take 0\.33 W/); only(small({ pins: { '5V': '5V' }, r: res(120, '5V', 'GND') }), 'check', /^The resistor gets hot\. .*It gets hot, do not touch it\./); only(small({ r: res(47, '3V3', 'GND') }), 'check', /^The resistor gets hot\. .*It gets hot, do not touch it\./); quiet(small({ r: res(100, '3V3', 'GND') }));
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
  for (const [k, f] of Object.entries(PADS)) if (f.legs) assert.ok(f.ways || f.gets || f.supply, k); assert.deepEqual(waysOf({ part: 'r100000', f: padsOf('r100000') }), [{ from: '1', to: '2', ohm: 100000, watt: .25 }]);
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
  only(small({ pins: { '5V': '5V' }, r: res(100, '5V', 'GND') }), 'check', /^The resistor gets hot\./); quiet(at(pin, { most: 5 }, () => small({ pins: { '5V': '5V', P1: 'S' }, r: res(10000, '5V', 'S') }))); quiet(at(pin, { high: 2.5 }, () => small({ pins: { '5V': '5V', P6: 'S' }, a: res(100000, '5V', 'S'), b: res(100000, 'S', 'GND') }))); // 0.25 W, 5 V and 2.5 V
  quiet(at(pin, { ma: 3.3 / 1000 * 1000 }, () => small({ pins: { P1: 'S' }, r: res(1000, 'S', 'GND') }))); const l = gives('3V3', { spare: 32 }, () => meter()); quiet(l); only(gives('3V3', { spare: 31 }, () => meter()), 'stop', /^The 3\.3 V pin must give too much\. The parts need about 32 mA/);
});
// ---- Each number comes from a record. These tests change one record, and the answer must change too
const using = (id, more, f) => { const was = PADS[id]; PADS[id] = { ...was, ...COPY(more) }; try { return f(); } finally { PADS[id] = was; } }, BOARD = COPY({ supply: PADS['board-a'].supply, pin: PADS['board-a'].pin }), pinIs = (more, f) => using('board-a', { pin: { ...BOARD.pin, ...more } }, f), gives = (n, more, f) => using('board-a', { supply: { ...BOARD.supply, [n]: { ...BOARD.supply[n], ...more } } }, f);
test('a board with other voltages', () => { // Its pins work with 1.8 V, and its first pin for power gives 2 V
  const low = { supply: { '3V3': { volts: 2, spare: 40 }, '5V': { volts: 6, spare: 100 } }, pin: { ...BOARD.pin, volts: 1.8, most: 2, low: .5, high: 1.2, reads: 1 } }, go = (things, more) => using('board-a', { ...low, ...more }, () => small(things));
  only(go({ pins: SPINS, s: screen() }), 'stop', /^The screen gets too little\. It can get only 2 V, and it needs 2\.5 V/); const l = go({ pins: APINS, a: air() }); quiet(l); assert.match(l.map(line).join(), /The sensor gets 2 V\..*The 2 V pin is strong enough\. The sensor needs about 2 mA\. The main board has about 40 mA left/);
  only(go({ pins: { '5V': '5V', P1: 'S' }, r: res(10000, '5V', 'S') }), 'stop', /^Pin P1 of the main board gets too much\. It can get 6 V, and it can take 2 V/);
  quiet(go({ pins: { P1: 'S' }, r: res(100, 'S', 'GND') })); only(go({ pins: { P1: 'S' }, r: res(75, 'S', 'GND') }), 'stop', /can be about 24 mA/); // 1.8 V: 18 mA at 100 Ω, and 24 mA at 75 Ω
  const half = (pin, a, b) => go({ pins: { [pin]: 'S' }, a: res(a, '3V3', 'S'), b: res(b, 'S', 'GND') }); // From 2 V
  only(half('P6', 100000, 100000), 'check', /^Pin P6 of the main board cannot measure\./); quiet(half('P6', 10000, 100000)); quiet(half('P6', 100000, 10000)); assert.match(half('P1', 100000, 100000).map(line).join(), /P1 of the main board gets 1 V at most\. .*up to 1 V, and more than 2 V can break it/); // 1 V, 1.8 V and 0.2 V
  only(half('P1', 47000, 75000), 'check', /cannot measure all of it\. It can get 1\.2 V\. Above 1 V/); assert.ok(!half('P1', 10000, 100000).some(c => /^Pin P1/.test(c[1])), '1.82 V is almost all of 1.8 V, so it is on');
});
test('a battery that does not fit the charger', () => {
  const l = only(using('battery-a', { power: [2.5, 3.6] }, () => meter()), 'stop', /^The battery does not fit the battery input\. The main board charges a battery up to 4\.2 V, and this one is full at 3\.6 V\. Too much can start a fire\./); assert.deepEqual(l[3], ['bat', 'main']);
  only(using('battery-a', { power: [3, 4.4] }, () => meter()).filter(c => /battery input$/.test(c[1])), 'stop', /^The battery does not fit the battery input\. A full one has 4\.4 V, and the battery input of the main board can take 4\.2 V\. More can break it/);
  const c = using('board-a', { charge: undefined }, () => meter()); assert.deepEqual(only(c, 'check', /^Pinbin does not know how the main board charges\./)[3], ['main', 'bat']); assert.equal(of(c, 'none').length, 4, 'the other checks go on');
  const both = using('board-a', { charge: 3.6 }, () => using('battery-a', { power: [2.5, 3.6] }, () => meter())); quiet(both); assert.match(both.map(line).join(), /Pin P2 of the main board gets 1\.8 V at most/); // Half of 3.6 V
  // Charge current and non-rechargeable battery (1b)
  only(using('board-a', { chargeMa: 500 }, () => using('battery-a', { chargeMax: 250, recharge: true }, () => meter())), 'stop', /^The main board charges the battery too fast\. The main board charges with 500 mA, and the battery can take 250 mA at most\. Too much can start a fire\./);
  quiet(using('board-a', { chargeMa: 250 }, () => using('battery-a', { chargeMax: 250, recharge: true }, () => meter()))); // Exactly at limit
  only(using('battery-a', { recharge: false, chargeMax: undefined }, () => meter()), 'stop', /^The battery cannot be charged\. The main board charges any battery on its battery input\. A charger can make the battery leak, burst or start a fire\./);
  only(using('board-a', { chargeMa: undefined }, () => meter()), 'check', /^Pinbin does not know how fast the main board charges\./);
  only(using('battery-a', { chargeMax: undefined }, () => meter()), 'check', /^Pinbin does not know how fast the battery can charge\./);
  only(using('battery-a', { recharge: undefined }, () => meter()), 'check', /^Pinbin does not know if the battery can be charged\./);
  only(using('battery-a', { recharge: undefined, chargeMax: undefined }, () => meter()), 'check', /^Pinbin does not know how the battery charges\./);
  only(using('board-a', { chargeMa: undefined }, () => using('battery-a', { chargeMax: undefined }, () => meter())), 'check', /^Pinbin does not know the charge current\./);
});
test('the least volts of a battery come from its record', () => {
  const on = power => using('battery-a', { power }, () => using('sensor-a', { gets: [['VIN', 3.1, 5.5]] }, () => meter(t => { t.sensor.legs.VIN = 'ON'; t.capsensor.legs[1] = 'ON'; }))); only(on([3, 4.2]), 'stop', /can get only 3 V/); assert.match(on([3.2, 4.2]).map(line).join(), /The sensor gets 3\.2 to 4\.2 V/);
});
test('a voltage that no record gives: Pinbin says so, and says nothing good', () => {
  const none = (l, re, ids) => { const c = only(l, 'check', re); assert.deepEqual(c[3], ids); assert.deepEqual(of(l, 'none'), []); assert.deepEqual(of(l, 'stop'), []); };
  none(using('battery-a', { power: true }, () => meter()), /^Pinbin does not know the voltage of the battery\. Its record does not say how many volts it gives\./, ['bat']); none(gives('3V3', { volts: undefined }, () => meter()), /^Pinbin does not know the voltage of the main board\./, ['main']);
  none(using('battery-a', { power: true }, () => gives('3V3', { volts: undefined }, () => meter())), /^Pinbin does not know the voltage of the main board and the battery\. Their records do not say how many volts they give\./, ['main', 'bat']);
  quiet(gives('5V', { volts: undefined }, () => meter())); // Nothing uses that pin
  only(using('battery-a', { power: true }, () => meter(t => { t.switch.legs[1] = 'GND'; })), 'stop', /^Plus can touch minus/); only(gives('3V3', { volts: undefined }, () => small({ pins: { P1: 'KEY' }, knob: { part: 'knob-a', legs: { A: 'KEY', GND: 'GND', B: '3V3' } } })), 'stop', /minus, from the 3V3 pin of the main board/); // A shortcut needs no voltage
  const alone = t => { delete t.bat; }; quiet(meter(alone)); assert.match(meter(alone).map(line).join(), /Pin P2 of the main board gets 2\.1 V at most/); none(using('board-a', { charge: undefined }, () => meter(alone)), /^Pinbin does not know the voltage of the main board\./, ['main']); // Its input gives the voltage at which it charges
});
test('a record from before, with only the names of the pins', () => {
  const p = P['board-a'], was = p.fit, old = COPY(was); Object.assign(old.solder, { supply: ['3V3', '5V'], pin: { ma: 20, reads: 2.8, measure: ['P1'], src: 2 } }); delete old.solder.charge; p.fit = old; takeFits();
  try { const l = meter(); assert.deepEqual(l.map(c => [c[0], c[1]]), [['check', 'Pinbin does not know how the main board charges'], ['check', 'Pinbin does not know the voltage of the main board']]); assert.ok(makeSolder(DATA, DATA.plan).steps().flatMap(g => g[1]).some(s => s.t == '3V3 and ground')); } finally { p.fit = was; takeFits(); }
});
test('the numbers of the pins are missing', () => {
  const pins = { P1: 'S' }, r = res(150, 'S', 'GND'); for (const k of ['ma', 'reads', 'volts', 'most', 'low', 'high', 'measure']) assert.deepEqual(only(pinIs({ [k]: undefined }, () => small({ pins, r })), 'check', /^Pinbin has no numbers for the pins of the main board\. /)[3], ['main'], k);
  only(using('board-a', { pin: undefined }, () => small({ pins, r })), 'check', /^Pinbin has no numbers for the pins/); quiet(using('board-a', { pin: undefined }, () => small({ r: res(1000, '3V3', 'GND') }))); // No pin has a wire
  assert.equal(of(pinIs({ ma: undefined }, () => small({ pins: { P1: 'GND', P2: '3V3' } })), 'check').length, 3, 'a pin on ground or on plus needs no number'); only(pinIs({ ma: undefined }, () => small({ pins: { '5V': '5V', P1: 'S' }, r: res(10000, '5V', 'S') })), 'stop', /^Pin P1 of the main board gets too much/);
});
test('how much more a signal leg can take', () => { // The signal has 3.3 V, and the sensor gets 3 V
  const go = over => using('sensor-a', { over }, () => gives('5V', { volts: 3 }, () => small({ pins: { '5V': '5V' }, air: air({ VIN: '5V' }), r: res(1000, '3V3', 'A') }))); quiet(go(.3)); only(go(.2), 'stop', /^The sensor gets too much at OUT\. This leg can get 3\.3 V\. It can take only 0\.2 V more than the sensor gets\./);
  for (const v of [undefined, 0]) only(go(v), 'stop', /^The sensor gets too much at OUT\. This leg can get 3\.3 V\. That is more than the sensor gets, and its record does not say that it can take more\./); quiet(using('sensor-a', { over: undefined }, () => small({ pins: APINS, air: air() })));
});
test('how much heat a resistor can take', () => {
  const go = (watt, things) => { const l = Object.keys(PADS).filter(k => /^t\d/.test(k)); for (const k of l) PADS[k].ways[0].watt = watt; try { return small(things); } finally { for (const k of l) PADS[k].ways[0].watt = .25; } };
  const r = { r: res(100, '3V3', 'GND') }; quiet(go(.22, r)); only(go(.11, r), 'check', /^The resistor gets hot\./); only(go(.1, r), 'stop', /^The resistor gets too hot\. It must take 0\.11 W, and it can take 0\.1 W\. It needs more Ω\./); // 3.3² / 100 = 0.109
  only(go(.05, { pins: { P1: 'S' }, r: res(180, 'S', 'GND') }), 'stop', /^The resistor gets too hot\. It must take 0\.06 W/); only(go(.05, { pins: { P1: 'S' }, r: res(180, '3V3', 'S') }), 'stop', /too hot\. It must take 0\.06 W/); // A pin gives the power: 3.3² / 180 = 0.0605
  const c = only(go(undefined, { ...r, q: { ...res(1000, '3V3', 'GND'), me: 'the other resistor' } }), 'check', /^Pinbin does not know how hot the resistor and the other resistor can get\. No record says how many W they can take\. Here it is up to 0\.11 W\./); assert.deepEqual(c[3], ['r', 'q']);
  only(go(undefined, r), 'check', /^Pinbin does not know how hot the resistor can get\. No record says how many W it can take\. Here it is up to 0\.11 W\./); quiet(go(undefined, { r: res(1000, 'A', 'GND') })); // Nothing goes through it
});
test('each pin that gives power counts what it gives', () => {
  const five = (more, things) => using('sensor-a', { gets: [['VIN', 2, 5.5]] }, () => gives('5V', more, () => small({ pins: { ...APINS, '5V': '5V' }, air: air({ VIN: '5V' }), ...things })));
  assert.deepEqual(of(five({}), 'none').at(-1), ['none', 'The 5 V pin is strong enough', 'The sensor needs about 2 mA. The main board has about 400 mA left for them.', ['main', 'air'], 'board-a/1']); only(five({ spare: 1 }), 'stop', /^The 5 V pin must give too much\. The parts need about 2 mA\. The main board has about 1 mA left for them/);
  assert.deepEqual(only(five({ spare: undefined }), 'check', /^Pinbin does not know what the 5 V pin can give\. The parts need about 2 mA from it\. The record of the main board does not say how much it has left\./)[3], ['main', 'air']); only(gives('5V', { spare: undefined }, () => small({ pins: { '5V': '5V' }, r: res(1000, '5V', 'GND') })), 'check', /^Pinbin does not know what the 5 V pin can give\. The parts need about 5 mA/);
  quiet(gives('5V', { spare: undefined }, () => small({ pins: { '5V': '5V', P1: 'S' }, a: { part: 'switch-a', legs: { 2: '5V', 3: 'S2' } } }))); // Nothing takes anything
  assert.deepEqual(of(five({}, { s: screen(), main: main({ ...APINS, ...SPINS, P4: 'A', P5: 'DATA', P6: 'CLK', P1: 'RST', P2: undefined, P3: undefined, '5V': '5V' }) }), 'none').map(c => c[1]).slice(-2), ['The 3.3 V pin is strong enough', 'The 5 V pin is strong enough']);
  assert.equal(gives('3V3', { src: undefined }, () => meter()).at(-1)[4], 'screen-a/1', 'only the sources that there are'); const usb = (n, on) => using('sensor-a', { gets: [['VIN', 2, 5.5]] }, () => gives(n, { usb: on }, () => meter(t => { if (n == '5V') { t.main.legs['5V'] = '5V'; t.sensor.legs.VIN = '5V'; t.capsensor.legs[1] = '5V'; } }))); quiet(usb('5V', undefined)); assert.deepEqual(of(usb('3V3', 1), 'check').map(c => c[1]), ['The screen works only with USB', 'The sensor works only with USB']);
});
// ---- Lights, motors and diodes. The invented parts: a lamp takes 2 V and survives 20 mA, a drum is a motor with 100 mA, a bell needs only 10 mA, an arrow is a diode that takes 0.7 V, and a valve is a transistor
const MORE = {}, two = (id, me, a, b, way) => { MORE[id] = { me, legs: [[a, 0, 0], [b, 1, 0]], ways: [{ from: a, to: b, ...way }] }; };
two('lamp', 'the lamp', 'plus', 'minus', { one: 1, v: 2, max: 20 }); two('drum', 'the drum', 'a', 'b', { ma: 100, coil: 1 }); two('bell', 'the bell', 'a', 'b', { ma: 10, coil: 0 }); two('arrow', 'the arrow', 'in', 'out', { one: 1, v: .7, diode: 1, max: 1000 }); two('horn', 'the horn', 'plus', 'minus', { one: 1, ma: 5, coil: 0 });
MORE.rgb = { me: 'the light', legs: [['A', 0, 0], ['R', 1, 0], ['G', 2, 0]], ways: ['R', 'G'].map(n => ({ from: 'A', to: n, one: 1, v: 2, max: 20 })) };
MORE.valve = { me: 'the valve', legs: [['C', 0, 0], ['B', 1, 0], ['E', 2, 0]], ways: [{ from: 'B', to: 'E', one: 1, gate: 1, v: .7 }, { from: 'C', to: 'E', one: 1, press: 1, max: 500 }] };
const on2 = (part, a, b) => ({ part, legs: { [MORE[part].legs[0][0]]: a, [MORE[part].legs[1][0]]: b } }), has = (id, change, f) => { const was = MORE[id]; PADS[id] = { ...was, ways: was.ways.map(w => ({ ...w, ...change })) }; try { return f(); } finally { PADS[id] = was; } };
beforeEach(() => Object.assign(PADS, MORE)); // Another test reads the records again
const says = l => l.filter(c => c[0] != 'none').map(c => c[1]);
test('a light needs a resistor, with enough Ω', () => {
  for (const pins of [{}, { P1: 'A' }]) { const from = pins.P1 || '3V3';
    assert.deepEqual(only(small({ pins, led: on2('lamp', from, 'GND') }), 'stop', /^The lamp has no resistor\. Nothing holds the electricity back, so far too much goes through the lamp\./)[3], ['led']);
    const l = small({ pins, led: on2('lamp', 'x', 'GND'), r: res(100, from, 'x') }); quiet(l); assert.match(l.map(line).join(), /The lamp has a resistor\. At most 13 mA goes through the lamp\. It can take 20 mA\./); // (3.3 − 2) / 100 = 13 mA
  }
  only(small({ led: on2('lamp', 'x', 'GND'), r: res(47, '3V3', 'x') }), 'stop', /^Too much goes through the lamp\. About 28 mA goes through the lamp\. It can take 20 mA\. It needs a resistor with more Ω\./); // 1.3 / 47 = 27.7 mA
  only(has('lamp', { v: 3.3 }, () => small({ led: on2('lamp', '3V3', 'GND') })), 'stop', /^The lamp has no resistor/); // It takes all volts away. The number of its maker is only the usual one
  has('lamp', { max: 13 }, () => only(small({ led: on2('lamp', 'x', 'GND'), r: res(100, '3V3', 'x') }), 'check', /^The lamp is close to its limit\./)); has('lamp', { max: 14 }, () => quiet(small({ led: on2('lamp', 'x', 'GND'), r: res(100, '3V3', 'x') }))); only(has('lamp', { max: 12.9 }, () => small({ led: on2('lamp', 'x', 'GND'), r: res(100, '3V3', 'x') })), 'stop', /^Too much goes through the lamp/);
  // 5 V LED with 150 Ω: 20 mA nominal, 22.8 mA at high USB volts and -5 % -> Check first; 180 Ω -> quiet
  only(small({ pins: { '5V': '5V' }, led: on2('lamp', 'x', 'GND'), r: res(150, '5V', 'x') }), 'check', /^The lamp is close to its limit\. .*about 23 mA/);
  quiet(small({ pins: { '5V': '5V' }, led: on2('lamp', 'x', 'GND'), r: res(180, '5V', 'x') }));
});
test('lights in a row and side by side', () => {
  const usb = things => small({ pins: { '5V': '5V' }, ...things });
  only(usb({ a: on2('lamp', '5V', 'x'), b: on2('lamp', 'x', 'y'), r: res(47, 'y', 'GND') }), 'stop', /^Too much goes through the lamp\. About 21 mA/, 1 + 1); // (5 − 4) / 47 = 21 mA goes through both
  quiet(usb({ a: on2('lamp', '5V', 'x'), b: on2('lamp', 'x', 'y'), c: on2('lamp', 'y', 'z'), r: res(47, 'z', 'GND') })); // Three take 6 V, so nothing goes through them. That breaks nothing
  const l = usb({ r: res(100, '3V3', 'x'), a: on2('lamp', 'x', 'GND'), b: { ...on2('lamp', 'x', 'GND'), me: 'the second lamp' } }); quiet(l); // Together 13 mA. How they share it is not certain, but none gets more than all of it
});
test('lights that need different volts, and a light behind a bell', () => {
  has('drum', { v: 2.5, max: 20, one: 1, ma: undefined, coil: undefined }, () => { for (const k of [['a', 'b'], ['b', 'a']]) { const o = { a: on2('lamp', 'x', 'GND'), b: on2('drum', 'x', 'GND') }, l = small({ r: res(100, '3V3', 'x'), ...Object.fromEntries(k.map(i => [i, o[i]])) }); quiet(l); assert.deepEqual(l.map(line).filter(t => /has a resistor/.test(t)), ['The lamp has a resistor. At most 13 mA goes through the lamp. It can take 20 mA.'], 'the lamp with 2 V leaves too little for the other one'); } });
  const t = small({ a: on2('lamp', '3V3', 'x'), b: on2('bell', 'x', 'GND') }); quiet(t); assert.match(t.map(line).join(), /At most 8 mA goes through the lamp/); // The bell is like 1.65 V / 10 mA = 165 Ω, so (3.3 − 2) / 165 = 7.9 mA
  assert.match(small({ pins: { '5V': '5V' }, a: on2('lamp', '5V', 'x'), b: on2('bell', 'x', 'GND') }).map(line).join(), /At most 10 mA goes through the lamp/); // The bell gets 3 V here, and it needs 10 mA
  assert.ok(!small({ pins: { '5V': '5V' }, a: on2('lamp', '5V', 'x'), b: on2('lamp', 'x', 'y'), c: on2('lamp', 'y', 'z'), r: res(47, 'z', 'GND') }).some(c => /has a resistor/.test(c[1])), 'nothing goes through them');
  assert.deepEqual(says(small({ pins: { '5V': '5V' }, a: on2('lamp', '5V', 'x'), b: on2('lamp', 'x', 'GND') })), ['The lamp has no resistor', 'The lamp has no resistor'], 'two in a row are no resistor'); has('lamp', { one: undefined }, () => { for (const w of [['x', 'GND'], ['GND', 'x']]) { const l = small({ led: on2('lamp', ...w), r: res(100, '3V3', 'x') }); quiet(l); assert.equal(l.filter(c => /has a resistor/.test(c[1])).length, 1, 'a light for both directions'); } only(small({ led: on2('lamp', 'GND', 'x'), r: res(47, '3V3', 'x') }), 'stop', /^Too much goes through the lamp/); });
  const c = small({ rgb: { part: 'rgb', legs: { A: 'x', R: '3V3', G: '3V3' } }, r: res(100, 'x', 'GND') }); only(c, 'stop', /^The light is the wrong way around/); // It has two colors, and Pinbin says it once
});
test('a light between two pins', () => {
  const at = ohm => small({ pins: { P1: 'A', P2: 'B' }, led: on2('lamp', 'x', 'B'), r: res(ohm, 'A', 'x') }); assert.match(at(100).map(line).join(), /At most 13 mA goes through the lamp/); assert.deepEqual(says(at(47)), ['Pin P1 of the main board must give too much', 'Pin P2 of the main board must give too much', 'Too much goes through the lamp']);
});
test('a light, a sensor or a motor the wrong way around', () => {
  assert.deepEqual(only(small({ led: on2('lamp', 'GND', 'x'), r: res(100, '3V3', 'x') }), 'stop', /^The lamp is the wrong way around\. Nothing can go through the lamp like this, so it stays dark\./)[3], ['led']); only(small({ pins: { P1: 'A' }, led: on2('lamp', 'GND', 'x'), r: res(100, 'A', 'x') }), 'stop', /^The lamp is the wrong way around/);
  only(small({ h: on2('horn', 'GND', '3V3') }), 'stop', /^The horn is the wrong way around\. Plus and minus are swapped at the horn\. This can break it\./); quiet(small({ h: on2('horn', '3V3', 'GND') }));
  quiet(small({ pins: { P1: 'A', P2: 'B' }, led: on2('lamp', 'x', 'B'), r: res(100, 'A', 'x') })); quiet(small({ pins: { P1: 'A', P2: 'B' }, led: on2('lamp', 'x', 'B'), other: on2('lamp', 'B', 'x'), r: res(100, 'A', 'x') })); // Between two pins, both directions work
});
test('a pin gives too little for a motor, and two pins count too', () => {
  const words = /^The drum needs more than a pin can give\. It needs about 100 mA, and a pin of the main board can give about 20 mA\. It needs a transistor in between\./, guard = { d1: on2('arrow', 'GND', 'A') };
  assert.deepEqual(only(small({ pins: { P1: 'A' }, m: on2('drum', 'A', 'GND'), ...guard }), 'stop', words)[3], ['m', 'main.P1']); quiet(small({ pins: { P1: 'A' }, m: on2('bell', 'A', 'GND') })); assert.ok(says(small({ pins: { P1: 'A', P2: 'B' }, m: on2('drum', 'A', 'B') })).includes('The drum needs more than a pin can give'));
  only(has('horn', { ma: 30 }, () => small({ pins: { P1: 'A' }, h: on2('horn', 'A', 'GND') })), 'stop', /^The horn needs more than a pin can give\. It needs about 30 mA/);
  quiet(small({ pins: { P1: 'A', P2: 'B' }, r: res(100, 'A', 'B') })); const l = small({ pins: { P1: 'A', P2: 'B' }, r: res(100, 'A', 'B'), m: on2('bell', '3V3', 'GND') }); quiet(l); // Pinbin does not know if one of these pins only listens
  only(small({ pins: { P1: 'A' }, r: res(100, 'A', 'GND'), m: on2('bell', 'A', 'GND') }), 'stop', /^Pin P1 of the main board must give too much\. It can be about 43 mA/); // The resistor takes 33 mA of it, so the bell is not the cause
  only(small({ pins: { P1: 'A' }, r: res(100, 'A', 'GND'), led: on2('lamp', 'y', 'GND'), q: res(1000, 'A', 'y') }), 'stop', /^Pin P1 of the main board must give too much\. It can be about 34 mA/); // 33 + 1.3 mA
});
test('a motor needs a diode beside it', () => {
  const via = (...more) => small({ pins: { P1: 'A' }, m: on2('drum', '3V3', 'c'), t: { part: 'valve', legs: { C: 'c', B: 'b', E: 'GND' } }, r: res(180, 'A', 'b'), ...Object.fromEntries(more.map((o, i) => ['d' + i, o])) }), no = l => only(l, 'stop', /^The drum has no diode\. When the drum stops, it pushes back for a moment with many volts\. This can break the part that switches it\. It needs a diode beside it that takes this push\./);
  assert.deepEqual(no(via())[3], ['m']); quiet(via(on2('arrow', 'c', '3V3'))); no(via(on2('arrow', 'c', 'other'), on2('arrow', 'other', 'GND')));
  quiet(via(on2('arrow', 'c', 'y'), res(47, 'y', '3V3'))); quiet(via(on2('arrow', 'c', 'y'), res(47, '3V3', 'y'))); no(via(on2('arrow', 'c', 'y'), res(75, 'y', '3V3'))); // 100 mA through 47 Ω is 4.7 V, and through 75 Ω it is 7.5 V
  no(via(res(1000, 'c', 'GND'), on2('arrow', 'GND', '3V3'))); // A large resistor does not lead it around
  const back = via(on2('arrow', '3V3', 'c')); assert.deepEqual(says(back), ['The drum has no diode', 'The arrow is the wrong way around']); assert.match(line(back[1]), /It leads plus straight to minus\. Wires can get very hot\./);
  const turned = d => small({ pins: { P1: 'A' }, m: on2('drum', 'c', '3V3'), t: { part: 'valve', legs: { C: 'c', B: 'b', E: 'GND' } }, r: res(180, 'A', 'b'), d: on2('arrow', ...d) }); quiet(turned(['c', '3V3'])); assert.ok(says(turned(['GND', 'c'])).includes('The drum has no diode')); // The legs of a motor can change places
  has('bell', { coil: 1 }, () => { for (const d of [{}, { d: on2('arrow', 'B', 'A') }]) assert.ok(says(small({ pins: { P1: 'A', P2: 'B' }, m: on2('bell', 'A', 'B'), ...d })).includes('The bell has no diode'), 'two pins turn it both ways'); });
  only(has('drum', { coil: undefined }, () => via()), 'check', /^Does the drum need a diode\?\. A motor or a relay pushes back with many volts when it stops, and then it needs a diode beside it\. The record of the drum does not say if it does this\./); quiet(has('drum', { coil: 0 }, () => via())); only(has('drum', { coil: undefined, one: 1 }, () => via()), 'check', /^Does the drum need a diode\?/);
  // Summed Ω on diode loop, diode max, and 4-diode H-bridge clamp (1i, gap 2b)
  no(via(on2('arrow', 'c', 'm1'), res(47, 'm1', 'm2'), res(47, 'm2', '3V3'))); // 94 Ω * 0.1 A = 9.4 V > 5 V
  only(has('arrow', { max: 50 }, () => via(on2('arrow', 'c', '3V3'))), 'stop', /^The arrow is too small for the drum\. When the drum stops, about 100 mA goes through the arrow\. It can take 50 mA at most/);
  only(has('arrow', { max: undefined }, () => via(on2('arrow', 'c', '3V3'))), 'check', /^Pinbin does not know what the arrow can take\. When the drum stops, about 100 mA goes through the arrow\./);
  has('bell', { coil: 1 }, () => {
    const h4 = { pins: { P1: 'A', P2: 'B' }, m: on2('bell', 'A', 'B'), d1: on2('arrow', 'A', '3V3'), d2: on2('arrow', 'GND', 'A'), d3: on2('arrow', 'B', '3V3'), d4: on2('arrow', 'GND', 'B') };
    quiet(small(h4));
    for (const drop of ['d1', 'd2', 'd3', 'd4']) { const less = { ...h4 }; delete less[drop]; assert.ok(says(small(less)).includes('The bell has no diode'), `missing ${drop}`); }
    for (const flip of ['d1', 'd2', 'd3', 'd4']) { const bad = { ...h4, [flip]: on2('arrow', h4[flip].legs.out, h4[flip].legs.in) }; assert.ok(of(small(bad), 'stop').length > 0, `reversed ${flip}`); }
  });
});
test('a transistor needs a resistor before its middle leg', () => {
  const via = r => small({ pins: { P1: 'A' }, m: on2('bell', '3V3', 'c'), t: { part: 'valve', legs: { C: 'c', B: r ? 'b' : 'A', E: 'GND' } }, ...r ? { r } : {} }); only(via(), 'stop', /^The valve has no resistor\. Far too much can go from the pin into the valve\. Both can break\./); quiet(via(res(1000, 'A', 'b')));
});
test('a diode between two supplies', () => {
  assert.deepEqual(says(small({ a: on2('arrow', '3V3', 'x'), b: on2('arrow', 'x', 'GND') })), ['The arrow is the wrong way around', 'The arrow is the wrong way around'], 'two in a row');
  has('arrow', { max: 10 }, () => { only(small({ d: on2('arrow', 'x', 'GND'), r: res(180, '3V3', 'x') }), 'stop', /^Too much goes through the arrow\. About 14 mA/); assert.ok(!small({ d: on2('arrow', 'x', 'GND'), r: res(1000, '3V3', 'x') }).some(c => /resistor/.test(c[1])), 'a diode is no light'); });
  only(small({ pins: { '5V': '5V' }, d: on2('arrow', '5V', '3V3') }), 'stop', /^Two sources of power touch\. Electricity goes through the arrow from one to the other, and nothing holds it back\. One of them can break the other\./); quiet(small({ pins: { '5V': '5V' }, d: on2('arrow', '3V3', '5V') }));
});
test('lights and motors count for the pin that gives power', () => {
  const l = has('drum', { ma: 250, coil: 0 }, () => small({ m: on2('drum', '3V3', 'GND') })); only(l, 'stop', /^The 3\.3 V pin must give too much\. The parts need about 250 mA\. The main board has about 200 mA left for them/);
  only(small({ led: on2('lamp', '3V3', 'GND'), r: res(1000, '3V3', 'GND') }), 'stop', /^The lamp has no resistor/); // It says this once, and not again for the pin that gives the power
  // Loads above 5000 mA are never dropped (S6a, S6b)
  has('drum', { ma: 6000, coil: 0 }, () => {
    const p = of(small({ pins: { P1: 'A' }, m: on2('drum', 'A', 'GND') }), 'stop').map(line);
    assert.ok(p.some(t => /^The drum needs more than a pin can give\. It needs about 6000 mA/.test(t)), p.join('\n'));
    assert.ok(p.some(t => /^The 3\.3 V pin must give too much\. The parts need about 6000 mA/.test(t)), p.join('\n'));
    only(small({ m: on2('drum', '3V3', 'GND') }), 'stop', /^The 3\.3 V pin must give too much\. The parts need about 6000 mA/);
  });
});
test('solver edge cases: ohm 0, 2-of-3 buttons, >8 buttons, one-position reversal, back-feeding (1c)', () => {
  // ohm: 0 acts as a direct wire (S5a, S5b)
  PADS.zero = { me: 'the eye', legs: [['1', 0, 0], ['2', 1, 0]], ways: [{ from: '1', to: '2', ohm: 0 }] };
  PADS.btn1 = { me: 'the button', legs: [['a', 0, 0], ['b', 1, 0]], ways: [{ from: 'a', to: 'b', press: 1 }] };
  PADS.dpdt = { me: 'the flip switch', legs: [['a', 0, 0], ['b', 1, 0], ['c', 2, 0], ['d', 3, 0], ['e', 4, 0], ['f', 5, 0]], ways: [{ from: 'a', to: 'c', at: 'norm' }, { from: 'b', to: 'd', at: 'norm' }, { from: 'a', to: 'e', at: 'rev' }, { from: 'b', to: 'f', at: 'rev' }] };
  try {
    only(small({ z: { part: 'zero', legs: { 1: '3V3', 2: 'GND' } } }), 'stop', /^Plus can touch minus\./);
    only(small({ pins: { '5V': '5V', P1: 'S' }, z: { part: 'zero', legs: { 1: '5V', 2: 'S' } } }), 'stop', /^Pin P1 of the main board gets too much\. It can get 5 V/);
    // 2 of 3 buttons closed puts 5 V on P1, while all 3 closed divides to 2.5 V (S4)
    only(small({ pins: { '5V': '5V', P1: 'P' }, b1: { part: 'btn1', legs: { a: '5V', b: 'M' } }, b2: { part: 'btn1', legs: { a: 'M', b: 'P' } }, b3: { part: 'btn1', legs: { a: 'P', b: 'Q' } }, r1: res(1000, '5V', 'M'), r2: res(1000, 'Q', 'GND') }), 'stop', /^Pin P1 of the main board gets too much\. It can get 5 V/);
    // More than 8 press contacts gives a Check first, and pairs still work
    const nine = Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['k' + i, { part: 'btn1', legs: { a: 'A', b: 'GND' } }]));
    only(small({ pins: { P1: 'A' }, ...nine, r: res(10000, '3V3', 'A') }), 'check', /^Pinbin did not check every button combination\./);
    // Reversed in only one switch position, normal in the other (S3)
    only(small({ pins: APINS, dp: { part: 'dpdt', legs: { a: 'V', b: 'G', c: '3V3', d: 'GND', e: 'GND', f: '3V3' } }, air: air({ VIN: 'V', GND: 'G' }) }), 'stop', /^The sensor is the wrong way around\./);
    // Back-feeding 3V3 from 5V through a resistor (S11)
    only(small({ pins: { '5V': '5V', ...SPINS }, s: screen(), r: res(100, '5V', '3V3') }), 'stop', /^Electricity goes backward into the 3\.3 V pin\./);
  } finally { delete PADS.zero; delete PADS.btn1; delete PADS.dpdt; }
});
test('all pins together, pin groups, and pin power on supply on a board for solder (1g)', () => {
  // 4 pins each driving a 13 mA lamp (52 mA total) -> with all: 40 Stop; without all (>50 mA) Check first; with all: 60 quiet
  const four = (to = 'GND') => ({
    pins: { P1: 'A1', P2: 'A2', P3: 'A3', P4: 'A4' },
    ...Object.fromEntries([1, 2, 3, 4].flatMap(i => to == 'GND'
      ? [['r' + i, res(100, 'A' + i, 'x' + i)], ['l' + i, on2('lamp', 'x' + i, 'GND')]]
      : [['r' + i, res(100, '3V3', 'x' + i)], ['l' + i, on2('lamp', 'x' + i, 'A' + i)]])),
  });
  only(pinIs({ all: 40 }, () => small(four('GND'))), 'stop', /^The pins together give too much\. It is about 52 mA, and all pins of the main board together can give 40 mA\./);
  only(pinIs({ all: 40 }, () => small(four('3V3'))), 'stop', /^The pins together take too much\. It is about 52 mA, and all pins of the main board together can take 40 mA\./);
  only(pinIs({ all: undefined }, () => small(four('GND'))), 'check', /^Pinbin does not know what all pins of the main board can give\. The pins use about 52 mA together/);
  quiet(pinIs({ all: 60 }, () => small(four('GND'))));
  // Out and in counted separately: 3 sourcing (39 mA) + 3 sinking (39 mA) with all: 40 -> quiet!
  const mix = {
    pins: { P1: 'A1', P2: 'A2', P3: 'A3', P4: 'B1', P5: 'B2', P6: 'B3' },
    ...Object.fromEntries([1, 2, 3].flatMap(i => [['ro' + i, res(100, 'A' + i, 'xo' + i)], ['lo' + i, on2('lamp', 'xo' + i, 'GND')], ['ri' + i, res(100, '3V3', 'xi' + i)], ['li' + i, on2('lamp', 'xi' + i, 'B' + i)]])),
  };
  quiet(pinIs({ all: 40 }, () => small(mix)));
  // Pin groups
  only(pinIs({ all: 100, groups: [{ pins: ['P1', 'P2'], out: 20, in: 20 }] }, () => small(four('GND'))), 'stop', /^One group of pins gives too much\. These pins together give about 26 mA, and that group on the main board can give 20 mA\./);
  only(pinIs({ all: 100, groups: [{ pins: ['P1', 'P2'], out: 20, in: 20 }] }, () => small(four('3V3'))), 'stop', /^One group of pins takes too much\. These pins together take about 26 mA, and that group on the main board can take 20 mA\./);
  // Pin power counts on 3V3 supply EVEN when no wire touches the 3V3 pin (gap 2a)
  const free3v3 = [...PADS['board-a'].free, '3V3'];
  const fourNo3v3 = () => look({
    main: { part: 'board-a', legs: { GND: 'GND', P1: 'A1', P2: 'A2', P3: 'A3', P4: 'A4' } },
    ...Object.fromEntries([1, 2, 3, 4].flatMap(i => [['r' + i, res(100, 'A' + i, 'x' + i)], ['l' + i, on2('lamp', 'x' + i, 'GND')]])),
  });
  only(using('board-a', { free: free3v3, pin: { ...BOARD.pin, all: undefined } }, fourNo3v3), 'check', /^Pinbin does not know what all pins of the main board can give\. The pins use about 52 mA together/);
  only(using('board-a', { free: free3v3, supply: { ...BOARD.supply, '3V3': { ...BOARD.supply['3V3'], spare: 40 } } }, fourNo3v3), 'stop', /^The 3\.3 V pin must give too much\. The parts need about 52 mA\. The main board has about 40 mA left for them\./);
  // Sinking pins from 3V3 also count against 3V3 spare
  only(pinIs({ all: 100 }, () => gives('3V3', { spare: 40 }, () => small(four('3V3')))), 'stop', /^The 3\.3 V pin must give too much\. The parts need about 52 mA\. The main board has about 40 mA left for them\./);
});
test('transistors on a board for solder: max, swapped C/E, base drive, MOSFET vgs (1h)', () => {
  const drive = (rOhm, more = {}) => small({ pins: { P1: 'A' }, m: on2('drum', '3V3', 'c'), d: on2('arrow', 'c', '3V3'), t: { part: 'valve', legs: { C: 'c', B: 'b', E: 'GND' } }, r: res(rOhm, 'A', 'b'), ...more });
  // Collector max Stop and missing max Check first
  only(using('valve', { ways: [{ from: 'B', to: 'E', one: 1, gate: 1, v: .7 }, { from: 'C', to: 'E', one: 1, press: 1, max: 50 }] }, () => drive(180)), 'stop', /^Too much goes through the valve\. It must switch about 100 mA, and the valve can take 50 mA at most\./);
  only(using('valve', { ways: [{ from: 'B', to: 'E', one: 1, gate: 1, v: .7 }, { from: 'C', to: 'E', one: 1, press: 1 }] }, () => drive(180)), 'check', /^Pinbin does not know what the valve can switch\. It must switch about 100 mA/);
  // Swapped C and E -> Stop, and missing diode still caught!
  const sw = small({ pins: { P1: 'A' }, m: on2('drum', '3V3', 'e'), t: { part: 'valve', legs: { C: 'GND', B: 'b', E: 'e' } }, r: res(180, 'A', 'b') });
  assert.ok(says(sw).includes('The valve is the wrong way around'));
  assert.ok(says(sw).includes('The drum has no diode'));
  // Base drive < 1/10 -> Check first; with gain not enough -> Stop
  only(drive(1000), 'check', /^The valve can get hot\. Its base gets only about 2\.6 mA, and the load needs about 10 mA/);
  only(using('valve', { ways: [{ from: 'B', to: 'E', one: 1, gate: 1, v: .7, gain: 20 }, { from: 'C', to: 'E', one: 1, press: 1, max: 500 }] }, () => drive(1000)), 'stop', /^The valve does not turn all the way on\. Its base gets about 2\.6 mA, and with a gain of 20 it cannot switch 100 mA\./);
  // MOSFET: vgs 10 V on 3.3 V pin -> Stop; vgs 2.5 V -> quiet; missing vgs -> Check first
  PADS.mos = { me: 'the MOSFET', legs: [['G', 0, 0], ['D', 1, 0], ['S', 2, 0]], ways: [{ from: 'G', to: 'S', gate: 1, vgs: 10 }, { from: 'D', to: 'S', one: 1, press: 1, max: 5000 }] };
  try {
    const mRun = () => small({ pins: { P1: 'A' }, m: on2('drum', '3V3', 'd'), d: on2('arrow', 'd', '3V3'), t: { part: 'mos', legs: { G: 'A', D: 'd', S: 'GND' } } });
    only(mRun(), 'stop', /^The MOSFET does not turn all the way on\. Its gate gets 3\.3 V, and the MOSFET needs 10 V there to turn all the way on\./);
    quiet(using('mos', { ways: [{ from: 'G', to: 'S', gate: 1, vgs: 2.5 }, { from: 'D', to: 'S', one: 1, press: 1, max: 5000 }] }, mRun));
    only(using('mos', { ways: [{ from: 'G', to: 'S', gate: 1 }, { from: 'D', to: 'S', one: 1, press: 1, max: 5000 }] }, mRun), 'check', /^Pinbin does not know what voltage turns the MOSFET on\./);
  } finally { delete PADS.mos; }
});
test('low battery dropout, boost supply, and all capacitors on rails and pins (1k)', () => {
  // With battery [3, 4.2] and drop 0.6 V, 3V3 drops to 2.4 V (< screen 2.5 V) -> Stop; with boost: true it stays 3.3 V -> quiet!
  only(gives('3V3', { drop: .6 }, () => meter()), 'stop', /^The screen gets too little\. It can get only 2\.4 V, and it needs 2\.5 V\./);
  quiet(gives('3V3', { drop: .6, boost: true }, () => meter()));
  assert.match(of(gives('3V3', { boost: true }, () => meter()), 'none').map(line).join('\n'), /The screen and the sensor get 3\.3 V\./);
  // Non-polarized capacitor over cap (S8a) -> Stop
  const cw = PADS.c104.ways[0], wasCap = cw.cap;
  cw.cap = 4;
  try {
    only(small({ pins: { '5V': '5V' }, c: { part: 'c104', legs: { 1: '5V', 2: 'GND' } } }), 'stop', /^The capacitor gets too much\. It can get 5 V, and it can take 4 V\. It can burst\./);
    only(small({ pins: { '5V': '5V' }, c: { part: 'c104', legs: { 1: 'GND', 2: '5V' } } }), 'stop', /^The capacitor gets too much\. It can get 5 V, and it can take 4 V\. It can burst\./);
    quiet(small({ c: { part: 'c104', legs: { 1: '3V3', 2: 'GND' } } }));
  } finally { cw.cap = wasCap; }
  // Polarized capacitor reversed or overvolted on a driven GPIO pin (S8b) -> Stop
  only(small({ pins: { P1: 'A' }, c: { part: 'cap-big', legs: { plus: 'GND', minus: 'A' } } }), 'stop', /^The big capacitor is the wrong way around\. Its plus leg goes to minus\. It can get hot and burst\./);
  const bw = PADS['cap-big'].ways[0]; bw.cap = 3;
  try {
    only(small({ pins: { P1: 'A' }, c: { part: 'cap-big', legs: { plus: 'A', minus: 'GND' } } }), 'stop', /^The big capacitor gets too much\. It can get 3\.3 V, and it can take 3 V\. It can burst\./);
  } finally { bw.cap = 16; }
  quiet(small({ pins: { P1: 'A' }, c: { part: 'cap-big', legs: { plus: 'A', minus: 'GND' } } }));
});

test('a wire that is too thin for what goes through it', () => { // The screen and the sensor need 30 + 2 mA, and the board charges the battery with chargeMa
  const all = wire => look(COPY(DATA.with), wire), thin = amps => all({ name: 'Thin wire', fit: { amps } }), charge = PADS['board-a'].chargeMa; assert.ok(charge > 0);
  quiet(thin((charge + 40) / 1000)); const l = only(thin((charge + 20) / 1000), 'stop', new RegExp(`^A wire is too thin\\. Up to about ${charge + 32} mA can go through one wire\\. “Thin wire” can take ${charge + 20} mA at most\\. It can get very hot\\. Use a thicker wire\\.`)); assert.deepEqual(l[3], ['main']);
  using('battery-a', { chargeMax: 2000 }, () => using('board-a', { chargeMa: 467 }, () => { quiet(all()); quiet(all({ name: 'Thin wire' })); })); // 499 mA together
  using('battery-a', { chargeMax: 2000 }, () => using('board-a', { chargeMa: 470 }, () => { only(all({ name: 'Thin wire' }), 'check', /^Pinbin does not know what the wires can take\. .*The plan does not say how much “Thin wire” can take/); only(all(), 'check', /how much its wire can take/); quiet(thin(.6)); }));
});

test('more at the edges: a light on a pin close to its limit, one weak diode of four, and what a transistor switches from a pin', () => {
  // 3.3 V from a pin. (3.3 − 2) / 68 Ω = 19.1 mA, and with 5 % less Ω 20.1 mA
  only(small({ pins: { P1: 'A' }, led: on2('lamp', 'x', 'GND'), r: res(68, 'A', 'x') }), 'check', /^The lamp is close to its limit\. .*about 20 mA/); only(small({ pins: { P1: 'A' }, led: on2('lamp', 'x', 'A'), r: res(68, '3V3', 'x') }), 'check', /^The lamp is close to its limit/); only(small({ pins: { P1: 'A', P2: 'B' }, led: on2('lamp', 'x', 'B'), r: res(68, 'A', 'x') }), 'check', /^The lamp is close to its limit/);
  has('bell', { coil: 1 }, () => { PADS.weak = { ...MORE.arrow, me: 'the weak arrow', ways: [{ ...MORE.arrow.ways[0], max: 5 }] }; PADS.open = { ...MORE.arrow, me: 'the open arrow', ways: [{ ...MORE.arrow.ways[0], max: undefined }] };
    const h4 = (one, part) => { const l = { d1: ['A', '3V3'], d2: ['GND', 'A'], d3: ['B', '3V3'], d4: ['GND', 'B'] }; return small({ pins: { P1: 'A', P2: 'B' }, m: on2('bell', 'A', 'B'), ...Object.fromEntries(Object.entries(l).map(([id, [a, b]]) => [id, { ...on2('arrow', a, b), ...id == one ? { part } : {} }])) }); };
    try { for (const id of ['d1', 'd2', 'd3', 'd4']) { assert.deepEqual(only(h4(id, 'weak'), 'stop', /^The weak arrow is too small for the bell\./)[3], ['m', id]); assert.deepEqual(only(h4(id, 'open'), 'check', /^Pinbin does not know what the open arrow can take\./)[3], ['m', id]); } } finally { delete PADS.weak; delete PADS.open; } });
  // The pin gives the power of the light, and the transistor switches it to ground: (3.3 − 2) / 47 Ω = 28 mA
  const from = max => using('valve', { ways: [MORE.valve.ways[0], { ...MORE.valve.ways[1], max }] }, () => small({ pins: { P1: 'A', P2: 'L' }, r2: res(100, 'L', 'x'), led: on2('lamp', 'x', 'c'), t: { part: 'valve', legs: { C: 'c', B: 'b', E: 'GND' } }, r: res(1000, 'A', 'b') })); quiet(from(14)); only(from(12), 'stop', /^Too much goes through the valve\. It must switch about 13 mA, and the valve can take 12 mA at most/);
});

test('every Stop and every Check first of this file, word by word', () => { // A person read each line of solder-checks.json. If a text changes on purpose, change it there too
  const end = ' Do not solder. Your agent must correct the plan first.'; for (const s of SAID) assert.equal(s.startsWith('stop'), s.endsWith(end), s); assert.deepEqual([...SAID].map(s => s.replace(end, '')).sort(), JSON.parse(readFileSync(new URL('solder-checks.json', import.meta.url))));
});

// After the list of words, because its numbers are only edges
test('exactly at a limit, and one step over it: all pins, a group, a transistor and the charger', () => {
  const two = (n, to) => ({ pins: { P1: 'A1', P2: 'A2' }, ...Object.fromEntries([1, 2].flatMap(i => [['r' + i, res(n, to == 'GND' ? 'A' + i : '3V3', to == 'GND' ? 'GND' : 'A' + i)]])) }), T = l => says(l); // 3.3 V / 180 Ω = 18.33 mA for each pin, and 36.67 mA for both
  for (const to of ['GND', '3V3']) { const w = to == 'GND' ? 'give' : 'take', k = to == 'GND' ? 'out' : 'in', all = n => T(pinIs({ all: n }, () => small(two(180, to)))), group = (n, pins = ['P1', 'P2']) => T(pinIs({ all: 100, groups: [{ pins, [k]: n }] }, () => small(two(180, to)))), no = l => l.filter(t => /pins/.test(t));
    assert.deepEqual(no(all(36.67)), []); assert.deepEqual(no(all(36.6)), [`The pins together ${w} too much`]); assert.deepEqual(no(group(36.67)), []); assert.deepEqual(no(group(36.6)), [`One group of pins ${w}s too much`]);
    assert.deepEqual(no(group(18.34, ['P1', 'P9'])), [], 'only its own pin counts'); assert.deepEqual(no(group(18.3, ['P1', 'P9'])), [`One group of pins ${w}s too much`]); assert.deepEqual(no(group(5, ['P8', 'P9'])), [], 'nothing uses this group'); }
  // The drum takes 100 mA. (3.3 − .7) / 180 Ω = 14.4 mA into the base, and with 1 kΩ 2.6 mA
  const drive = (ohm, way, base = {}) => T(using('valve', { ways: [{ ...MORE.valve.ways[0], gain: undefined, ...base }, { ...MORE.valve.ways[1], ...way }] }, () => small({ pins: { P1: 'A' }, m: on2('drum', '3V3', 'c'), d: on2('arrow', 'c', '3V3'), t: { part: 'valve', legs: { C: 'c', B: 'b', E: 'GND' } }, r: res(ohm, 'A', 'b') })));
  assert.deepEqual(drive(180, { max: 100 }), []); assert.deepEqual(drive(180, { max: 99 }), ['Too much goes through the valve']);
  assert.deepEqual(drive(1000, { max: 500 }, { gain: 38 }), ['The valve does not turn all the way on'], '2.6 mA × 38 = 98.8 mA'); assert.deepEqual(drive(1000, { max: 500 }, { gain: 39 }), ['The valve can get hot'], '101.4 mA are enough, but the base gets less than a tenth'); assert.deepEqual(drive(180, { max: 500 }, { gain: 7 }), [], '14.4 mA × 7 = 101 mA');
  // Only one of the two numbers of the charger: Pinbin asks, and does not stop
  using('board-a', { chargeMa: undefined }, () => using('battery-a', { chargeMax: 50, recharge: true }, () => assert.deepEqual(of(meter(), 'stop'), []))); using('board-a', { chargeMa: 900 }, () => using('battery-a', { chargeMax: undefined, recharge: true }, () => assert.deepEqual(of(meter(), 'stop'), [])));
});
test('what the battery gives straight to the parts goes through the wires too', () => { // Neon found this gap on 27 December 2026
  const watch = (f, wire) => { const t = COPY(DATA.with); f(t); return look(t, wire); }, heat = { me: 'the heater', legs: [['VIN', 0, 0], ['GND', 1, 0]], gets: [['VIN', 2.8, 4.5]], ma: 1200 }, T = l => says(l).filter(t => /wire/.test(t));
  PADS.heat = heat; try {
    for (const side of ['batsock', 'mainsock']) { const l = wire => watch(t => { t.heat = { part: 'heat', legs: { VIN: t[side].legs.plus, GND: 'GND' } }; }, wire); // Before and behind the switch
    assert.deepEqual(T(l({ name: 'Thin wire', fit: { amps: .25 } })), ['A wire is too thin']); assert.deepEqual(T(l({ name: 'Some wire' })), ['Pinbin does not know what the wires can take']); assert.deepEqual(T(l({ name: 'Thick wire', fit: { amps: 5 } })), []); }
  } finally { delete PADS.heat; }
});
