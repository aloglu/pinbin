// The electricity of a project on a board for solder. The expected numbers are worked out by hand, from the sheets that sources.js names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../../pinbin/static/js/engine/core.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { bandsFor } from '../../pinbin/static/js/engine/resistors.js';
import { solderElectric, waysOf } from '../../pinbin/static/js/engine/solder-electric.js';
import { PADS, padsOf } from '../../pinbin/static/js/engine/solder-fit.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
import { SRC } from '../../pinbin/static/js/engine/sources.js';
import { take } from '../../pinbin/static/js/records.js';
import { ST } from '../../pinbin/static/js/state.js';
import { sample } from './load.mjs';

const records = sample(); take({ draft: [], ...records }); takeFits();
const DATA = records.project.find(p => p.id == 'kadran'), COPY = structuredClone;
for (const ohm of [47, 75, 100, 120, 1000, 10000, 47000, 75000, 100000]) P['t' + ohm] = { id: 't' + ohm, name: `Resistor ${ohm}`, m3: ['res', bandsFor(ohm, 5)] };
const res = (ohm, a, b) => ({ part: ohm == 220000 ? 'r220000' : 't' + ohm, legs: { 1: a, 2: b } });
// Only the connections count here, so no layout is necessary
function look(things) {
  const cast = Object.fromEntries(Object.entries(things).map(([id, o]) => [id, { legs: {}, ...o, id, f: padsOf(o.part), me: o.me || padsOf(o.part).me }]));
  const l = solderElectric({ all: Object.values(cast), cast, netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]], legSay: k => `${k.split('.')[1]} of ${cast[k.split('.')[0]].me}` });
  for (const c of l) { assert.ok(c[3].length, `${c[1]}: it marks nothing`); for (const i of c[3]) { const [id, leg] = i.split('.'); assert.ok(cast[id] && (!leg || cast[id].legs[leg]), `${c[1]}: ${i}`); } for (const s of (c[4] || '').split(' ').filter(Boolean)) assert.ok(SRC[s], s); } // Each check marks real things, and names real sources
  return l;
}
const kadran = f => { const t = COPY(DATA.with); f?.(t); return look(t); }, of = (l, k) => l.filter(c => c[0] == k), line = c => `${c[1]}. ${c[2]}`;
const xiao = legs => ({ part: 'xiao', legs: { GND: 'GND', '3V3': '3V3', ...legs } }), small = things => look({ xiao: xiao(things.pins), ...Object.fromEntries(Object.entries(things).filter(([k]) => k != 'pins')) });
const only = (l, k, re, n = 1) => { const got = of(l, k).map(line); assert.equal(got.length, n, got.join('\n') || `no ${k}: ${l.map(line).join('\n')}`); assert.match(got[0], re); return of(l, k)[0]; };
const quiet = l => assert.deepEqual(l.filter(c => c[0] != 'none').map(line), []);

test('Kadran has no Stop, and the numbers are right', () => {
  const l = kadran(), t = l.map(line).join('\n'); quiet(l);
  assert.match(t, /The sensor and the screen get 3\.3 V\. Each of them can take that/);
  assert.match(t, /Pin D5 of the XIAO gets 2\.1 V at most/); // 4.2 V through two equal resistors
  assert.match(t, /Plus goes to plus of the big capacitor\. .*It gets 3\.3 V, and it can take 25 V/); assert.match(t, /need about 34 mA\. The XIAO has about 260 mA left/); // 31.2 + 0.98 + 1.12 is 33.3. 600 - 340 is 260
  assert.match(t, /comes from a similar one\. Nobody has measured yours/); assert.equal(l.length, 4);
  assert.deepEqual(l.map(c => c[4]), ['aht20 bmp280 gc9', undefined, 'esp', 'xiaoc round']); assert.match(t, /more than 3\.6 V can break it/);
});
test('the page shows these checks, for every variant, and marks the wires', () => {
  const K = makeSolder(DATA, DATA.plan); for (const v of ['v2', 'd0']) { ST.v.kadran = v; const C = K.checks(), W = K.wires(); assert.deepEqual(C.filter(c => c[0] == 'stop'), []); assert.match(C.map(c => c[0]).join(), /^(check,)+none(,none)+$/); const d5 = C.find(c => /^Pin D5/.test(c[1])); assert.equal(d5[3].filter(i => W.some(w => w.id == i && [w.a, w.b].includes('xiao.D5'))).length, W.filter(w => [w.a, w.b].includes('xiao.D5')).length); for (const c of C) for (const i of c[3] || []) assert.ok(!i.includes('.') || W.some(w => w.id == i), i); }
  ST.v.kadran = 'v2'; const d = COPY(DATA); d.with.capbat.legs = { 1: 'ON', 2: 'GND' }; d.with.r1.legs = { 1: 'ON', 2: 'ON' }; const C = makeSolder(d, d.plan).checks(); assert.equal(C[0][0], 'stop'); assert.ok(C.some(c => /^The resistor does nothing/.test(c[1]))); assert.ok(!C.some(c => /do not touch|too much voltage|strong enough/.test(c[1])), 'no comfort next to a Stop');
});

// ---- The battery
test('plus and minus of the battery swapped', () => {
  only(kadran(t => { t.batsock.legs = { plus: 'BATN', minus: 'BATP' }; }), 'stop', /^The battery is the wrong way around\. .*start a fire/); only(kadran(t => { t.xiaosock.legs = { plus: 'BATN', minus: 'ON' }; }), 'stop', /^The battery is the wrong way around/);
});
test('the battery goes nowhere', () => {
  only(kadran(t => { t.batsock.legs.minus = 'OTHER'; }), 'stop', /^The battery has no way back/); only(kadran(t => { t.batsock.legs.plus = 'OTHER'; }), 'stop', /^The battery does not reach the XIAO/);
  only(kadran(t => { delete t.xiao.plug; }), 'stop', /^The battery needs a battery input/); only(kadran(t => { t.slide.legs = { 2: 'BATP', 3: 'HALF', 1: 'X' }; }), 'stop', /^The battery does not reach/);
});
test('the switch can make a shortcut, also in only one position', () => {
  const c = only(kadran(t => { t.slide.legs[1] = 'GND'; }), 'stop', /^Plus can touch minus\. When you use the switch, plus goes straight to minus/); assert.ok(c[3].includes('slide'));
  quiet(kadran(t => { t.slide.legs = { 1: 'ON', 2: 'BATP' }; })); // The other end is just as good
  only(kadran(t => { t.slide.legs[1] = '3V3'; }), 'stop', /^Two sources of power touch\. When you use the switch, .*3\.3 V pin/);
  quiet(kadran(t => { t.slide.legs = { 1: 'GND', 2: 'ON2', 3: 'ON' }; t.link = { part: 'slide', legs: { 2: 'BATP', 3: 'ON' } }; })); // A switch has one position at a time, so ground and plus never meet
});
test('two switches together make a shortcut', () => { // Each one alone does nothing wrong
  const c = only(kadran(t => { t.s2 = { part: 'slide', me: 'the second switch', legs: { 2: 'MID', 3: 'BATP' } }; t.s3 = { part: 'slide', me: 'the third switch', legs: { 2: 'MID', 1: 'GND' } }; }), 'stop', /^Plus can touch minus\. When you use the second switch and the third switch/); assert.ok(c[3].includes('s2') && c[3].includes('s3') && !c[3].includes('slide'));
});
test('plus goes straight to minus or to another plus', () => {
  only(kadran(t => { t.xiaosock.legs = { plus: '3V3', minus: 'BATN' }; t.slide.legs[3] = '3V3'; t.r1.legs[1] = '3V3'; }), 'stop', /^Two sources of power touch\. The 3\.3 V pin of the XIAO touches the battery input/);
  only(small({ pins: { D0: 'KEY' }, knob: { part: 'enc2', legs: { CLK: 'KEY', GND: 'GND', DT: '3V3' } } }), 'stop', /^Plus can touch minus\. When you use the knob, plus goes straight to minus, from the 3\.3 V pin/);
  only(small({ pins: { D0: 'A', D1: 'B', '5V': '5V' }, knob: { part: 'enc2', legs: { CLK: 'A', GND: 'GND', DT: 'B', SW: '5V', GND2: '3V3' } } }), 'stop', /^Two sources of power touch\. When you use the knob, /);
});

test('two buttons together make a shortcut', () => {
  const knob = (me, a, b) => ({ part: 'enc2', me, legs: { CLK: 'K1', DT: 'K2', GND: 'GND', SW: a, GND2: b } }), pins = { D0: 'K1', D1: 'K2', D2: 'MID' };
  const c = only(small({ pins, a: knob('the first knob', '3V3', 'MID'), b: knob('the second knob', 'MID', 'GND') }), 'stop', /^Plus can touch minus\. When you use the first knob and the second knob/); assert.ok(c[3].includes('a') && c[3].includes('b'));
  only(small({ pins, a: knob('the knob', '3V3', 'MID'), s: { part: 'slide', legs: { 2: 'MID', 3: 'GND' } } }), 'stop', /^Plus can touch minus\. When you use the switch and the knob/); // A switch and a button
});
test('two different mistakes give two messages', () => {
  assert.deepEqual(of(kadran(t => { t.slide.legs[1] = 'GND'; t.s2 = { part: 'slide', legs: { 2: 'BATP', 3: '3V3' } }; }), 'stop').map(c => c[1]).sort(), ['Plus can touch minus', 'Two sources of power touch']);
  const l = of(kadran(t => { t.slide.legs[1] = 'GND'; t.s2 = { part: 'slide', me: 'the second switch', legs: { 2: 'BATP', 3: 'GND' } }; }), 'stop'); assert.deepEqual(l.map(c => /When you use ([^,]*)/.exec(c[2])[1]).sort(), ['the second switch', 'the switch']); // The same mistake at two places
});
test('a switch in the minus wire of the battery', () => quiet(kadran(t => { t.batsock.legs.minus = 'BN'; t.s2 = { part: 'slide', legs: { 2: 'BN', 3: 'BATN' } }; })));

// ---- What a part can take
const SCREEN = { RST: 'RST', CS: 'CS', DC: 'DC', SDA: 'SDA', SCL: 'SCL' }, SPINS = { D0: 'RST', D1: 'DC', D3: 'CS', D8: 'SCL', D10: 'SDA' }, screen = legs => ({ part: 'round', legs: { ...SCREEN, GND: 'GND', VCC: '3V3', ...legs } }), air = legs => ({ part: 'aht', legs: { VIN: '3V3', GND: 'GND', SCL: 'L', SDA: 'A', ...legs } }), APINS = { D2: 'A', D6: 'L' };
test('a part gets the voltage of its sheet', () => {
  quiet(small({ pins: { ...SPINS }, screen: screen() })); only(small({ pins: { ...SPINS, '5V': '5V' }, screen: screen({ VCC: '5V' }) }), 'stop', /^The screen gets too much\. It can get 5 V, and it can take 3\.3 V/); only(small({ pins: { ...APINS, '5V': '5V' }, air: air({ VIN: '5V' }) }), 'stop', /^The sensor gets too much\. It can get 5 V, and it can take 3\.6 V/);
  const l = kadran(t => { t.screen.legs.VCC = 'ON'; t.capscreen.legs[1] = 'ON'; }); assert.ok(of(l, 'stop').some(c => /^The screen gets too much\. It can get 4\.2 V, and it can take 3\.3 V/.test(line(c)))); assert.equal(of(l, 'none').length, 0);
  only(small({ pins: SPINS, screen: screen({ GND: '3V3', VCC: 'GND' }) }), 'stop', /^The screen is the wrong way around/); only(small({ pins: SPINS, screen: screen({ GND: 'X' }) }), 'stop', /^The screen has no ground/); only(small({ pins: SPINS, screen: screen({ VCC: 'X' }) }), 'stop', /^The screen gets no power/);
  only(small({ pins: APINS, air: air({ VIN: 'X' }), r: res(47, '3V3', 'X') }), 'stop', /^The sensor gets its power through a resistor/);
});
test('a part behind a switch', () => { // With the switch open, nothing holds its voltage. Only the other position counts
  const s = { s: { part: 'slide', legs: { 2: '3V3', 3: 'SW' } } }, five = { s: { part: 'slide', legs: { 2: '5V', 3: 'SW' } } }, pins = { ...SPINS, '5V': '5V' }, cap = legs => ({ c: { part: 'c47', legs } });
  const l = small({ pins: SPINS, ...s, screen: screen({ VCC: 'SW' }), ...cap({ plus: 'SW', minus: 'GND' }) }); quiet(l); assert.match(l.map(line).join(), /The screen gets 3\.3 V\. It can take that.*Plus goes to plus of the big capacitor/);
  only(small({ pins, ...five, screen: screen({ VCC: 'SW' }) }), 'stop', /^The screen gets too much\. It can get 5 V/); only(small({ pins: SPINS, ...s, screen: screen(), ...cap({ plus: 'GND', minus: 'SW' }) }), 'stop', /^The big capacitor is the wrong way around/);
  only(small({ pins, ...five, screen: screen(), r: res(75, 'SW', 'GND') }), 'stop', /^The resistor gets too hot/); quiet(small({ pins: SPINS, s: { part: 'slide', legs: { 2: 'G', 3: 'GND' } }, screen: screen({ GND: 'G' }) })); // Also in the ground wire
  only(small({ pins: { ...pins, ...APINS }, air: air(), five: { part: 'slide', legs: { 2: '5V', 3: 'P' } }, r: res(10000, 'P', 'A') }), 'stop', /^(The sensor gets too much at SDA|Pin D2)/, 2);
});
test('a signal leg does not get more than the part itself', () => only(small({ pins: APINS, air: air({ SDA: 'A' }), bat: { part: 'lipo', plug: 'b' }, b: { part: 'jst', legs: { plus: 'BAT', minus: 'N' } }, x: { part: 'jst', legs: { plus: 'BAT', minus: 'N' } }, xiao: { ...xiao({ D6: 'L' }), plug: 'x' }, r: res(1000, 'BAT', 'A') }), 'stop', /^The sensor gets too much at SDA\. This leg can get 4\.2 V/));
test('a part on the 5 V pin has no power from the battery', () => { // The sensor cannot take 5 V, so its limit is higher in this test
  const was = PADS.aht.gets; PADS.aht.gets = [['VIN', 2.2, 5.5]]; try { const l = kadran(t => { t.xiao.legs['5V'] = '5V'; t.air.legs.VIN = '5V'; t.capair.legs[1] = '5V'; }); only(l, 'check', /^The sensor works only with USB/); quiet(small({ pins: { ...APINS, '5V': '5V' }, air: air({ VIN: '5V' }) })); } finally { PADS.aht.gets = was; }
  const old = PADS.aht.gets; PADS.aht.gets = [['VIN', 3.1, 5.5]]; try { only(kadran(t => { t.air.legs.VIN = 'ON'; t.capair.legs[1] = 'ON'; }), 'stop', /^The sensor gets too little\. It can get only 3 V, and it needs 3\.1 V/); } finally { PADS.aht.gets = old; }
  PADS.aht.gets = [['VIN', 2.2, 5.5]]; try { const t = of(kadran(t => { t.air.legs.VIN = 'ON'; t.capair.legs[1] = 'ON'; }), 'none').map(line).join('\n'); assert.match(t, /The sensor gets 3 to 4\.2 V\. The screen gets 3\.3 V\./); assert.match(t, /The screen needs about 32 mA/, 'the sensor is not on the 3.3 V pin'); } finally { PADS.aht.gets = old; }
});
test('a capacitor with a plus leg', () => {
  const c = legs => ({ part: 'c47', legs }); only(small({ c: c({ plus: 'GND', minus: '3V3' }) }), 'stop', /^The big capacitor is the wrong way around\. .*burst/); quiet(small({ c: c({ plus: '3V3', minus: 'GND' }) })); quiet(small({ c: { part: 'c104', legs: { 1: 'GND', 2: '3V3' } } }));
  const w = PADS.c47.ways[0]; w.cap = 4; try { only(small({ pins: { '5V': '5V' }, c: c({ plus: '5V', minus: 'GND' }) }), 'stop', /^The big capacitor gets too much\. It can get 5 V, and it can take 4 V/); quiet(small({ c: c({ plus: '3V3', minus: 'GND' }) })); } finally { w.cap = 25; }
});
test('a small resistor gets hot', () => { // 3.3 V: 0.25 W at 43.6 Ω. 5 V: 0.25 W at 100 Ω
  only(small({ pins: { '5V': '5V' }, r: res(75, '5V', 'GND') }), 'stop', /^The resistor gets too hot\. It must take 0\.33 W/); quiet(small({ pins: { '5V': '5V' }, r: res(120, '5V', 'GND') })); quiet(small({ r: res(47, '3V3', 'GND') }));
  only(small({ pins: { '5V': '5V' }, r: res(75, 'P', 'M'), a: { part: 'slide', legs: { 2: '5V', 3: 'P' } }, b: { part: 'slide', legs: { 2: 'GND', 3: 'M' } } }), 'stop', /^The resistor gets too hot/); // Between two switches, it can have no voltage at all
});

// ---- The pins
test('a pin gets too much', () => {
  assert.ok(of(kadran(t => { t.xiao.legs.D5 = 'ON'; }), 'stop').some(c => /^Pin D5 of the XIAO gets too much\. It can get 4\.2 V, and it can take 3\.6 V/.test(line(c))));
  const l = kadran(t => { t.r2.legs = { 1: 'HALF', 2: 'FAR' }; }); assert.ok(of(l, 'stop').some(c => /^Pin D5 of the XIAO gets too much\. It can get 4\.2 V/.test(line(c))), 'without the second resistor, nothing lowers the voltage');
  only(small({ pins: { '5V': '5V', D0: 'S' }, r: res(10000, '5V', 'S') }), 'stop', /^Pin D0 of the XIAO gets too much\. It can get 5 V/);
});
test('a pin that measures', () => { // Two equal resistors halve the voltage: 5 V becomes 2.5 V
  const d = (pin, a, b, from = '5V') => small({ pins: { '5V': '5V', [pin]: 'S' }, a: res(a, from, 'S'), b: res(b, 'S', 'GND') });
  only(d('D0', 47000, 75000), 'check', /^Pin D0 of the XIAO cannot measure all of it\. It can get 3\.1 V\. Above 2\.9 V/); // 5 × 75 / 122 = 3.07
  quiet(d('D0', 100000, 100000)); assert.match(d('D0', 100000, 100000).map(line).join(), /Pin D0 of the XIAO gets 2\.5 V at most/);
  only(d('D6', 100000, 100000, '3V3'), 'check', /^Pin D6 of the XIAO cannot measure\. .*Use D0, D1 and D2/); quiet(d('D6', 10000, 100000, '3V3')); only(d('D0', 10000, 100000, '3V3'), 'check', /cannot measure all of it\. It can get 3 V/); // 1.65 V is nothing, and 3 V is on
  const l = d('D0', 47000, 75000); assert.deepEqual(of(l, 'check')[0][3], ['xiao.D0']); assert.deepEqual(d('D0', 100000, 100000)[0][3], ['xiao.D0', 'a', 'b'], 'it marks the two resistors');
});
test('a chain of three resistors', () => { // 5 V over 1 k, 1 k and 1 k: 3.33 V and 1.67 V. Its first point goes to no pin
  const l = small({ pins: { '5V': '5V', D0: 'B' }, a: res(1000, '5V', 'A'), b: res(1000, 'A', 'B'), c: res(1000, 'B', 'GND') }); quiet(l); assert.match(l.map(line).join(), /D0 of the XIAO gets 1\.7 V at most/);
});
test('what a pin gives', () => { // 3.3 V: 28 mA at 118 Ω. The sheet says 40 mA for plus and 28 mA for minus, and the lower one counts
  only(small({ pins: { D0: 'S' }, r: res(100, 'S', 'GND') }), 'stop', /^Pin D0 of the XIAO must give too much\. It can be about 33 mA, and a pin of the XIAO can give about 28 mA/); quiet(small({ pins: { D0: 'S' }, r: res(120, 'S', 'GND') }));
  only(small({ pins: { D0: 'S' }, r: res(100, '3V3', 'S') }), 'stop', /must give too much\. It can be about 33 mA/); // As minus, with the resistor at plus
  const two = small({ pins: { D0: 'S' }, r: res(120, 'S', 'GND'), q: res(1000, '3V3', 'S') }); quiet(two); assert.ok(!of(two, 'stop').length); only(small({ pins: { D0: 'S' }, r: res(120, 'S', 'GND'), q: res(120, 'S', 'GND') }), 'stop', /about 55 mA/); // Both at the same time
});
test('pins that touch something', () => {
  only(small({ pins: { D0: 'S', D1: 'S' } }), 'check', /^D0 and D1 touch each other/); only(small({ pins: { D0: 'GND' } }), 'check', /^Pin D0 of the XIAO is on ground/); only(small({ pins: { D0: '3V3' } }), 'check', /^Pin D0 of the XIAO is on plus/);
  quiet(small({ pins: { D0: 'S' }, k: { part: 'enc2', legs: { CLK: 'S', GND: 'GND', DT: 'T' } }, r: res(10000, '3V3', 'S') })); // A button to ground is normal
});
test('all parts on the 3.3 V pin together', () => { // 9 screens need 281 mA, and 8 need 250 mA
  const n = k => small({ pins: SPINS, ...Object.fromEntries(Array.from({ length: k }, (_, i) => ['s' + i, screen()])) }); quiet(n(8)); assert.match(only(n(9), 'stop', /^The 3\.3 V pin must give too much\. The parts need about 281 mA/)[3].join(), /xiao,s0/);
  assert.match(of(small({ pins: SPINS, s: screen(), a: res(100, '3V3', 'M'), b: res(100, 'M', 'GND') }), 'none').map(line).join(), /needs about 48 mA/); const l = small({ pins: { ...SPINS, D2: 'GND' }, s: screen() }); assert.ok(of(l, 'check').length == 1 && of(l, 'none').length == 2, 'a check does not hide the rest');
  assert.match(of(small({ pins: SPINS, s: screen(), a: res(100, '3V3', 'GND') }), 'none').map(line).join(), /need?s about 65 mA/); // A resistor from plus to minus takes 33 mA too
});

// ---- Legs
test('a leg goes nowhere', () => {
  only(small({ pins: SPINS, s: screen({ DC: undefined }) }), 'stop', /^The screen has a leg without a wire\. The plan does not say where DC of the screen goes/); only(small({ r: res(100, '3V3') }), 'stop', /^The resistor has a leg without a wire/);
  only(small({ pins: { D0: 'A', D1: 'B', D2: 'C' }, k: { part: 'enc2', legs: { CLK: 'A', DT: 'B', GND: 'GND', SW: 'C' } } }), 'stop', /leg without a wire\. .*where GND2/); quiet(small({ pins: { D0: 'A', D1: 'B' }, k: { part: 'enc2', legs: { CLK: 'A', DT: 'B', GND: 'GND' } } }));
  only(small({ pins: { D0: 'A' }, s: { part: 'slide', legs: { 2: 'A' } } }), 'stop', /^The switch does nothing here\. Only one of its legs/); only(small({ pins: { D0: 'A' }, r: res(100, 'A', 'A') }), 'stop', /^The resistor does nothing here\. 1 of the resistor and 2 of the resistor go to the same/);
});
test('Pinbin knows what every part does with electricity, or says that it does not', () => {
  for (const [k, f] of Object.entries(PADS)) if (f.legs) assert.ok(f.ways || f.gets || f.supply, k); assert.deepEqual(waysOf({ part: 'r220000', f: padsOf('r220000') }), [{ from: '1', to: '2', ohm: 220000 }]);
  const { ways } = PADS.c104; delete PADS.c104.ways; try { only(small({ c: { part: 'c104', legs: { 1: '3V3', 2: 'GND' } } }), 'check', /^Pinbin has no numbers for the capacitor/); assert.ok(of(small({ pins: { D0: '3V3' }, c: { part: 'c104', legs: { 1: '3V3', 2: 'GND' } } }), 'check').length == 2, 'the other checks go on'); } finally { PADS.c104.ways = ways; }
});
test('a project without a main board', () => assert.deepEqual(look({ r: res(1000, 'A', 'GND'), j: { part: 'jst', legs: { plus: 'A', minus: 'GND' } } }), []));
