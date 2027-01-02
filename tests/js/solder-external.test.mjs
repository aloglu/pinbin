// Solder projects with external (beside) parts, standalone headers with cut loss, internal batteries, firmware pin checks, and multiple identical components.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P, PLAN, slug } from '../../pinbin/static/js/engine/core.js';
import { ST } from '../../pinbin/static/js/state.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { offPadsOf } from '../../pinbin/static/js/engine/solder-fit.js';
import { make } from '../../pinbin/static/js/engine/project.js';
import { solderElectric } from '../../pinbin/static/js/engine/solder-electric.js';
import { makeSolder, stripsNeeded, wireFault, planCables, solderCast } from '../../pinbin/static/js/engine/solder-project.js';
import { take } from '../../pinbin/static/js/records.js';
import { checkOne } from '../../pinbin/node/agent.js';
import { planSolder } from '../../pinbin/node/solder-planner.js';
import { wrongSolder } from '../../pinbin/node/solder-data.js';
import { load, sample } from './load.mjs';

const INVENTED_PARTS = [
  { id: 'r10k', rev: 1, owned: 10, name: 'Resistor, 10 kΩ', type: 'Small parts', fit: { ohm: 10000, watt: 0.25 } },
  // Smaller second perfboard for multi-board solder tests
  { id: 'pcb-s', rev: 1, owned: 2, name: 'Small solder board', type: 'Boards', fit: { solder: { board: { cols: 10, rows: 8, size: [34, 28], most: 3, posts: [[-13, -10, 2], [13, -10, 2], [-13, 10, 2], [13, 10, 2]] } } } },
  // Standalone male pin header strip (0 cut loss) and female socket strip (1 hole lost per cut)
  { id: 'pin-row', rev: 1, owned: 4, name: 'Pin header strip, 40-pin', type: 'Wires and sockets', fit: { solder: { me: 'the pin header', row: 40, cutLoss: 0, contact: 'pin' } } },
  { id: 'sock-cut', rev: 1, owned: 4, name: 'Socket strip, 40-pin', type: 'Wires and sockets', fit: { solder: { me: 'the socket strip', row: 40, cutLoss: 1, contact: 'socket' } } },
  { id: 'ff', rev: 1, owned: 20, name: 'Jumper wire, socket to socket', type: 'Wires and sockets', fit: { amps: 1 } },
  // Identical push button with a pre-test on both breadboard and solder board
  { id: 'pbtn', rev: 1, owned: 6, name: 'Push button, small', type: 'Buttons and knobs', fit: {
    job: 'Button', me: 'the button', legs: [['a', 0, 0], ['b', 2, 0]], body: [{ x: 2.54, y: 0, w: 6, h: 6 }],
    ways: [{ from: 'a', to: 'b', press: 1, ohm: 0 }],
    test: { t: 'Test the button', legs: ['a', 'b'], b: 'Touch {1} and {2} and press.', res: [['No beep', '', 'Press it.'], ['When pressed', 'ok', 'Works.']] },
    solder: {
      me: 'the button', plain: true, legs: [['a', 0, 0], ['b', 2, 0]], ways: [{ from: 'a', to: 'b', press: 1, ohm: 0 }],
      test: { t: 'Test the button', b: 'Touch both legs of {me} and press.', res: [['No beep', '', 'Press it.'], ['When pressed', 'ok', 'Works.']] },
    },
  } },
  // Button with {me} placeholder in test.t
  { id: 'pbtn-me', rev: 1, owned: 4, name: 'Momentary button', type: 'Buttons and knobs', fit: {
    solder: {
      me: 'the button', plain: true, legs: [['a', 0, 0], ['b', 2, 0]], ways: [{ from: 'a', to: 'b', press: 1, ohm: 0 }],
      test: { t: 'Test {me}', b: 'Touch both legs of {me}.', res: [['When pressed', 'ok', 'Works.']] },
    },
  } },
  // Simple LED on solder board
  { id: 'sled', rev: 1, owned: 6, name: 'Red LED, 5 mm', type: 'Lights and sound', shape: { ready: 'led', color: 'red' }, fit: {
    solder: { me: 'the red LED', legs: [['plus', 0, 0], ['minus', 1, 0]], put: 'Long leg into {at plus}, short into {next plus minus}.', ways: [{ from: 'plus', to: 'minus', one: 1, v: 2, max: 20 }] },
  } },
  // External clock module with a non-charging battery holder, a charging battery holder, and an unknown holder
  { id: 'clk-safe', rev: 1, owned: 2, name: 'Clock module, safe', type: 'Sensors', src: [{ name: 'Sheet', url: 'https://maker.example/clk', say: 'Holder' }], fit: {
    job: 'Clock', me: 'the clock module', volts: [2.5, 5.5], io: 5.5, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }],
    holder: { volts: [2, 3.6], charge: false, src: 0 },
    beside: { size: [22, 18], pins: { GND: [4, 18], VCC: [6.54, 18], SDA: [9.08, 18], SCL: [11.62, 18] }, high: [1.6, 0], wire: 'mf' },
  } },
  { id: 'clk-chg', rev: 1, owned: 2, name: 'Clock module, charging', type: 'Sensors', src: [{ name: 'Sheet', url: 'https://maker.example/clk-c', say: 'Charger' }], fit: {
    job: 'Clock', me: 'the charging clock', volts: [3.3, 5.5], io: 5.5, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }],
    holder: { volts: [3, 4.2], charge: 4.2, chargeMa: 20, src: 0 },
    beside: { size: [22, 18], pins: { GND: [4, 18], VCC: [6.54, 18], SDA: [9.08, 18], SCL: [11.62, 18] }, high: [1.6, 0], wire: 'mf' },
  } },
  { id: 'clk-chg-noma', rev: 1, owned: 2, name: 'Clock module, charging unknown mA', type: 'Sensors', fit: {
    job: 'Clock', me: 'the unmeasured clock', volts: [3.3, 5.5], io: 5.5, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }],
    holder: { volts: [3, 4.2], charge: 4.2 },
    beside: { size: [22, 18], pins: { GND: [4, 18], VCC: [6.54, 18], SDA: [9.08, 18], SCL: [11.62, 18] }, high: [1.6, 0], wire: 'mf' },
  } },
  { id: 'clk-volts-only', rev: 1, owned: 2, name: 'Clock module, volts only', type: 'Sensors', fit: {
    job: 'Clock', me: 'the partial clock', volts: [3.3, 5.5], io: 5.5, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }],
    holder: { volts: [2, 3.6] },
    beside: { size: [22, 18], pins: { GND: [4, 18], VCC: [6.54, 18], SDA: [9.08, 18], SCL: [11.62, 18] }, high: [1.6, 0], wire: 'mf' },
  } },
  { id: 'clk-unk', rev: 1, owned: 2, name: 'Clock module, unknown', type: 'Sensors', fit: {
    job: 'Clock', me: 'the unknown clock', volts: [3.3, 5.5], io: 5.5, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }],
    beside: { size: [22, 18], pins: { GND: [4, 18], VCC: [6.54, 18], SDA: [9.08, 18], SCL: [11.62, 18] }, high: [1.6, 0], wire: 'mf' },
  } },
  // Dual-rail external main board (5 V logic + 3.3 V rail named "3.3V")
  { id: 'ctrl-dual', rev: 1, owned: 2, name: 'Dual-rail board', type: 'Boards', fit: {
    job: 'Board', me: 'the dual board', board: {
      at: [-70, 0], size: [60, 50], high: [5, 8], room: [10, 4, 4, 4], slide: [-10, 0, -20, 20],
      pins: { GND: [20, 48], '5V': [22.54, 48], '3.3V': [25.08, 48], A0: [30, 48], 2: [40, 2], 3: [42.54, 2], SDA: [45.08, 2], SCL: [47.62, 2] },
      hubs: { GND: ['GND'], '5V': ['5V'], '3V3': ['3.3V'] }, spare: { '3V3': 50 }, volts: 5, pinMax: 20, all: 200,
      can: { any: ['2', '3', 'A0'], notice: ['2', '3'], dim: ['3'], measure: ['A0'] },
      usb: [0, 15, 5], again: 'Press reset.', start: [{ t: 'Send', b: 'Upload.', copy: true }],
    },
  } },
  // 3.3 V external sensor (to catch 5 V supply or 5 V signal faults across external wiring)
  { id: 'sens33', rev: 1, owned: 2, name: 'Low-volt sensor', type: 'Sensors', fit: {
    job: 'Sensor', me: 'the low-volt sensor', volts: [2.5, 3.6], io: 3.6, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }],
    beside: { size: [16, 12], pins: { GND: [4, 12], VCC: [6.54, 12], OUT: [9.08, 12] }, high: [1.6, 0], wire: 'mf' },
  } },
  // External panel-mount button with bare wire leads
  { id: 'panel-btn', rev: 1, owned: 2, name: 'Panel button', type: 'Buttons and knobs', fit: {
    solder: { me: 'the panel button', plain: true, contact: 'lead', legs: [['a', 0, 0], ['b', 2, 0]], ways: [{ from: 'a', to: 'b', press: 1, ohm: 0 }] },
  } },
  // Coin cells: non-rechargeable, rechargeable, unknown, boundary, and out-of-range
  { id: 'coin-nr', rev: 1, owned: 4, name: 'Coin cell, 3 V', type: 'Power', fit: { solder: { me: 'the coin cell', power: [2, 3], recharge: false } } },
  { id: 'coin-edge-hi', rev: 1, owned: 4, name: 'Edge high cell, 3.6 V', type: 'Power', fit: { solder: { me: 'the edge high cell', power: [2.5, 3.6], recharge: false } } },
  { id: 'coin-edge-lo', rev: 1, owned: 4, name: 'Edge low cell, 2 V', type: 'Power', fit: { solder: { me: 'the edge low cell', power: [1.5, 2], recharge: false } } },
  { id: 'coin-rc', rev: 1, owned: 4, name: 'Rechargeable cell, 4.2 V', type: 'Power', fit: { solder: { me: 'the rechargeable cell', power: [3, 4.2], recharge: true, chargeMax: 20 } } },
  { id: 'coin-rc-noma', rev: 1, owned: 4, name: 'Rechargeable cell, no max mA', type: 'Power', fit: { solder: { me: 'the unrated cell', power: [3, 4.2], recharge: true } } },
  { id: 'coin-slow', rev: 1, owned: 4, name: 'Small cell, 4.2 V', type: 'Power', fit: { solder: { me: 'the small cell', power: [3, 4.2], recharge: true, chargeMax: 5 } } },
  { id: 'coin-unk', rev: 1, owned: 4, name: 'Mystery cell, 3 V', type: 'Power', fit: { solder: { me: 'the mystery cell', power: [2, 3] } } },
  { id: 'coin-unk42', rev: 1, owned: 4, name: 'Mystery cell, 4.2 V', type: 'Power', fit: { solder: { me: 'the mystery 4.2 V cell', power: [3, 4.2] } } },
  { id: 'coin-hi', rev: 1, owned: 4, name: 'High cell, 6 V', type: 'Power', fit: { solder: { me: 'the high cell', power: [4.5, 6], recharge: false } } },
  { id: 'coin-lo', rev: 1, owned: 4, name: 'Low cell, 1.5 V', type: 'Power', fit: { solder: { me: 'the low cell', power: [1, 1.5], recharge: false } } },
];

const baseParts = () => [...sample().part, ...INVENTED_PARTS];
function setup(more = []) {
  const rec = sample();
  take({ draft: [], ...rec, part: [...rec.part, ...INVENTED_PARTS, ...more] });
  takeFits();
  return rec;
}

test('multiple identical buttons get unique step and test titles on both breadboards and solder boards', () => {
  const rec = setup(), night = structuredClone(rec.project.find(p => p.id == 'night'));
  // Breadboard: two named instances of the same button (no trailing digits)
  const bb = structuredClone(night);
  delete bb.plan;
  bb.with.btn = { part: 'pbtn', name: 'Mode button', legs: { a: 'BUTTON', b: 'GND' } };
  bb.with.btn2 = { part: 'pbtn', name: 'Dim button', legs: { a: 'BUTTON2', b: 'GND' } };
  bb.code = bb.code.replace('const byte BUTTON =', 'const byte BUTTON2 = 4;\nconst byte BUTTON =').replace('INPUT_PULLUP);', 'INPUT_PULLUP); pinMode(BUTTON2, INPUT_PULLUP);');
  const bbRes = checkOne(bb, false);
  assert.equal(bbRes.wrong, undefined, JSON.stringify(bbRes.wrong));
  const bbPr = make(bb, bbRes.plan, bb.code), bbSteps = bbPr.steps().flatMap(g => g[1]).map(s => s.t);
  assert.ok(bbSteps.includes('Test the button: Mode button'), bbSteps.join(', '));
  assert.ok(bbSteps.includes('Test the button: Dim button'), bbSteps.join(', '));
  assert.equal(new Set(bbSteps.map(slug)).size, bbSteps.length, 'no duplicate breadboard step slugs');
  // Auto-numbered buttons still keep the legacy "Test the button 1 / 2" titles
  const bbNum = structuredClone(bb); delete bbNum.with.btn.name; delete bbNum.with.btn2.name;
  const numSteps = make(bbNum, bbRes.plan, bbNum.code).steps().flatMap(g => g[1]).map(s => s.t);
  assert.ok(numSteps.includes('Test the button 1') && numSteps.includes('Test the button 2'), numSteps.join(', '));
  // Identical custom names also fall back to numbered test titles
  const bbSame = structuredClone(bb); bbSame.with.btn.name = 'Button'; bbSame.with.btn2.name = 'Button';
  const sameSteps = make(bbSame, bbRes.plan, bbSame.code).steps().flatMap(g => g[1]).map(s => s.t);
  assert.ok(sameSteps.includes('Test the button 1') && sameSteps.includes('Test the button 2'), sameSteps.join(', '));

  const long = 'Test ' + 'the switch '.repeat(7) + '{me}';
  const btn = P.pbtn.fit, old = btn.test.t;
  btn.test.t = long; takeFits();
  for (const d of [bb, bbSame]) {
    const steps = make(d, bbRes.plan, d.code).steps().flatMap(g => g[1]).filter(s => s.t.startsWith('Test the switch'));
    assert.equal(new Set(steps.map(s => slug(s.t))).size, 2);
    assert.ok(steps.every(s => slug(s.t).length <= 80));
  }
  btn.test.t = old; takeFits();

  // Solder board: two identical buttons (with custom names, without custom names, and with {me} in test.t)
  const sp = {
    id: 'twobtn', name: 'Two buttons', goal: 'Two identical buttons.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3', P1: 'B1', P2: 'B2' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      r1: { part: 'r100000', legs: { 1: '3V3', 2: 'B1' } },
      b1: { part: 'pbtn', name: 'Mode button', legs: { a: 'B1', b: 'GND' } },
      b2: { part: 'pbtn', name: 'Dim button', legs: { a: 'B2', b: 'GND' } },
    },
    nets: { '3V3': { job: 'power' } },
    solder: [{ on: ['r1'] }, { on: ['b1'] }, { on: ['b2'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [{ name: 'Try', try: [{ t: 'Press buttons', b: 'Try both buttons.' }] }],
  };
  const r = checkOne(sp, false);
  assert.equal(r.wrong, undefined, JSON.stringify(r.wrong));
  const pr = makeSolder(sp, r.plan), titles = pr.steps().flatMap(g => g[1]).map(s => s.t);
  assert.match(pr.legSay('b1.a', 1), /Mode button/);
  assert.match(pr.legSay('b2.a', 1), /Dim button/);
  assert.ok(titles.includes('Test the button: Mode button') && titles.includes('Test the button: Dim button'), titles.join(', '));
  assert.equal(new Set(titles.map(slug)).size, titles.length);

  // The same words on two different records must also identify each end.
  P.twin = { ...P.pbtn, id: 'twin' }; takeFits();
  const mixed = structuredClone(sp); mixed.with.b2.part = 'twin';
  const both = makeSolder(mixed, r.plan);
  assert.match(both.legSay('b1.a', 1), /Mode button/);
  assert.match(both.legSay('b2.a', 1), /Dim button/);
  delete P.twin; takeFits();

  // Without custom names, both pre-tests and solder steps auto-number cleanly
  const spPlain = structuredClone(sp); delete spPlain.with.b1.name; delete spPlain.with.b2.name;
  const rPlain = checkOne(spPlain, false);
  assert.equal(rPlain.wrong, undefined, JSON.stringify(rPlain.wrong));
  const plain = makeSolder(spPlain, rPlain.plan);
  assert.match(plain.legSay('b1.b', 1), /Push button 1/);
  assert.match(plain.legSay('b2.b', 1), /Push button 2/);
  const tPlain = plain.steps().flatMap(g => g[1]).map(s => s.t);
  assert.ok(tPlain.includes('Test the button 1') && tPlain.includes('Test the button 2'), tPlain.join(', '));
  assert.ok(tPlain.includes('Push button 1') && tPlain.includes('Push button 2'), tPlain.join(', '));

  // {me} placeholder in test.t expands instead of producing "test-me"
  const spMe = structuredClone(sp);
  spMe.with.b1 = { part: 'pbtn-me', me: 'the start button', legs: { a: 'B1', b: 'GND' } };
  spMe.with.b2 = { part: 'pbtn-me', me: 'the stop button', legs: { a: 'B2', b: 'GND' } };
  const rMe = checkOne(spMe, false);
  assert.equal(rMe.wrong, undefined, JSON.stringify(rMe.wrong));
  const tMe = makeSolder(spMe, rMe.plan).steps().flatMap(g => g[1]).map(s => s.t);
  assert.ok(tMe.includes('Test the start button') && tMe.includes('Test the stop button'), tMe.join(', '));
  const test = P['pbtn-me'].fit.solder.test, original = test.t;
  test.t = long; takeFits();
  for (const me of ['the stop button', 'the start button']) {
    spMe.with.b2.me = me;
    const steps = makeSolder(spMe, rMe.plan).steps().flatMap(g => g[1]).filter(s => s.t.startsWith('Test the switch'));
    assert.equal(new Set(steps.map(s => slug(s.t))).size, 2);
    assert.ok(steps.every(s => slug(s.t).length <= 80));
  }
  test.t = original; takeFits();
});

test('solder firmware exposes Program tab, copy button, and validates pin assignments', () => {
  setup();
  const base = {
    id: 'fw1', name: 'Firmware check', goal: 'Checks solder firmware.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V', 2: 'BTN', 3: 'LAMP' } },
      hdr: { part: 'pin-row', n: 4, edge: 'left', me: 'the control header', legs: { 1: 'GND', 2: '5V', 3: 'BTN', 4: 'LAMP' } },
      b1: { part: 'pbtn', name: 'Mode button', legs: { a: 'BTN', b: 'GND' } },
      r1: { part: 'r220', legs: { 1: 'LAMP', 2: 'ANODE' } },
      led: { part: 'sled', legs: { plus: 'ANODE', minus: 'GND' } },
    },
    nets: { '5V': { job: 'power' } },
    solder: [{ on: ['r1'] }, { on: ['led'] }, { on: ['b1'] }, { on: ['hdr'] }],
    code: 'const byte BTN = 2;\nconst byte LAMP = 3;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); pinMode(LAMP, OUTPUT); }\nvoid loop() {}',
    stages: [{ name: 'USB', try: [{ t: 'Send program', b: 'Copy and upload.', copy: true, url: ['https://maker.example/ide', 'Open IDE'] }] }],
  };
  assert.deepEqual(wrongSolder(base), []);
  const r = checkOne(base, false);
  assert.equal(r.wrong, undefined, JSON.stringify(r.wrong));
  const pr = makeSolder(base, r.plan);
  assert.equal(pr.program, base.code);
  const uploadStep = pr.steps().flatMap(g => g[1]).find(s => s.t == 'Send program');
  assert.equal(uploadStep.copy, true);
  assert.deepEqual(uploadStep.url, ['https://maker.example/ide', 'Open IDE']);

  assert.deepEqual(wrongSolder({ ...base, code: base.code.replace('pinMode(BTN', 'pinMode(2') }), []);
  assert.match(wrongSolder({ ...base, code: base.code.replace('pinMode(BTN', 'pinMode(9') }).join(), /no leg/);
  assert.ok(checkOne({ ...base, plan: r.plan, code: base.code.replace('pinMode(BTN', 'pinMode(findPin()') }).check.includes('Check the program pins'));
  assert.match(wrongSolder({ ...base, code: base.code.replace('pinMode(BTN, INPUT_PULLUP)', 'analogRead(BTN)') }).join(), /cannot do the job measure/);
  // Wrong pin number in const byte or #define is rejected
  const badPin = { ...base, code: base.code.replace('BTN = 2', 'BTN = 9') };
  assert.match(wrongSolder(badPin).join('\n'), /code sets BTN to 9, but ctrl\.2 is 2/);
  const badDef = { ...base, code: '#define LAMP 8\nvoid setup() {}\nvoid loop() {}' };
  assert.match(wrongSolder(badDef).join('\n'), /code sets LAMP to 8, but ctrl\.3 is 3/);
  // pinMode on an unconnected declared pin is rejected
  const extraPin = { ...base, code: base.code.replace('void setup() {', 'const byte GHOST = 7;\nvoid setup() { pinMode(GHOST, OUTPUT);') };
  assert.match(wrongSolder(extraPin).join('\n'), /code uses the pin GHOST, but no leg of ctrl goes to GHOST/);
  for (const call of ['pinMode(LAMP, OUTPUT)', 'digitalRead(LAMP)', 'digitalWrite(LAMP, HIGH)', 'analogRead(LAMP)', 'analogWrite(LAMP, 1)', 'attachInterrupt(digitalPinToInterrupt(LAMP), f, RISING)', 'tone(LAMP, 440)', 'noTone(LAMP)', 'pulseIn(LAMP, HIGH)', 'shiftOut(LAMP, BTN, 0, 0)', 'shiftOut(BTN, LAMP, 0, 0)']) {
    const variant = { id: 'off', name: 'Off', about: 'Disconnect the lamp.', legs: { 'ctrl.3': null } };
    const code = 'const byte LAMP = 3;\nvoid setup() { ' + call + '; }\nvoid loop() {}';
    assert.match(wrongSolder({ ...base, code, variants: [variant] }).join(), /code uses the pin LAMP/, call);
    assert.doesNotMatch(wrongSolder({ ...base, code }).join(), /code uses the pin LAMP/, call);
  }
  // copy: true without code is rejected
  const noCode = structuredClone(base); delete noCode.code;
  assert.match(wrongSolder(noCode).join('\n'), /copy needs a program in code/);
  // Variant pin override is checked against code too
  const varBad = { ...base, variants: [{ id: 'alt', name: 'Alt', about: 'Alt pin.', legs: { 'ctrl.3': 'ALT' } }], code: base.code + '\nconst byte ALT = 9;\n' };
  assert.match(wrongSolder(varBad).join('\n'), /code sets ALT to 9, but ctrl\.3 is 3/);
});

test('standalone header rows plan, route, render, and account for cut loss', () => {
  setup();
  const makeCutProj = (part, n1, n2) => ({
    id: 'cutp', name: 'Cut test', goal: 'Tests strip cut loss.', board: 'pcb-a', wire: 'wire-a',
    with: {
      h1: { part, n: n1, edge: 'left', me: 'the first strip', legs: { 1: 'GND', 2: 'SIG' } },
      h2: { part, n: n2, edge: 'right', me: 'the second strip', legs: { 1: 'GND', 2: 'SIG' } },
    },
    solder: [{ on: ['h1'] }, { on: ['h2'] }],
    stages: [{ name: 'Look', try: [{ t: 'Check', b: 'Check continuity.' }] }],
  });
  // Two pieces of 20 from a 40-pin strip: cutLoss=1 needs 2 strips (20+1+20 > 40); cutLoss=0 needs 1 strip; two of 19 with cutLoss=1 fit in 1 strip (19+1+19 <= 40)
  const fakePlan = { place: { h1: { x: 1, y: 1, turn: 1 }, h2: { x: 14, y: 1, turn: 1 } }, wires: { all: [] } };
  assert.equal(makeSolder(makeCutProj('sock-cut', 20, 20), fakePlan).needs.find(x => x[0] == 'sock-cut')[1], 2);
  assert.equal(makeSolder(makeCutProj('sock-cut', 19, 19), fakePlan).needs.find(x => x[0] == 'sock-cut')[1], 1);
  assert.equal(makeSolder(makeCutProj('pin-row', 20, 20), fakePlan).needs.find(x => x[0] == 'pin-row')[1], 1);

  // Full planning with a standalone header row on left edge
  const p = makeCutProj('pin-row', 4, 4);
  p.with.h1.legs = { 1: 'GND', 2: 'S1', 3: 'S2', 4: 'S3' };
  p.with.h2.legs = { 1: 'GND', 2: 'S1', 3: 'S2', 4: 'S3' };
  const r = planSolder(p, { ms: 8000 });
  assert.equal(r.bad, undefined, r.bad);
  const pr = makeSolder(p, r.plan);
  assert.deepEqual(pr.wrong(), []);
  assert.equal(pr.checks().filter(c => c[0] == 'stop').length, 0);
  assert.ok(pr.flat([], []).includes('#d5a849'), 'pin header gold pins drawn in flat view');
  // under + legs together is refused
  const badUnder = structuredClone(p); badUnder.with.h1.under = 'h2';
  assert.match(wrongSolder(badUnder).join('\n'), /under is only for a row of sockets/);
});

test('external components (beside: true) plan, wire with contact types, check electrically, count parts, and render in 3D and flat', async () => {
  setup();
  const proj = {
    id: 'ext1', name: 'Desk sign', goal: 'External controller, display, clock, and perfboard LEDs.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V', 2: 'BTN', 3: 'LAMP', SDA: 'SDA', SCL: 'SCL' } },
      disp: { part: 'lcd', beside: true, legs: { GND: 'GND', VCC: '5V', SDA: 'SDA', SCL: 'SCL' } },
      clk: { part: 'clk-safe', beside: true, legs: { GND: 'GND', VCC: '5V', SDA: 'SDA', SCL: 'SCL' } },
      coin: { part: 'coin-nr', in: 'clk' },
      hdr: { part: 'pin-row', n: 6, edge: 'left', me: 'the main header', legs: { 1: 'GND', 2: '5V', 3: 'BTN', 4: 'LAMP', 5: 'SDA', 6: 'SCL' } },
      hdr2: { part: 'pin-row', n: 4, edge: 'top', me: 'the display header', legs: { 1: 'GND', 2: '5V', 3: 'SDA', 4: 'SCL' } },
      hdr3: { part: 'pin-row', n: 4, edge: 'right', me: 'the clock header', legs: { 1: 'GND', 2: '5V', 3: 'SDA', 4: 'SCL' } },
      b1: { part: 'pbtn', name: 'Mode button', legs: { a: 'BTN', b: 'GND' } },
      r1: { part: 'r220', legs: { 1: 'LAMP', 2: 'ANODE' } },
      led: { part: 'sled', legs: { plus: 'ANODE', minus: 'GND' } },
    },
    nets: { '5V': { job: 'power' } },
    solder: [{ on: ['r1'] }, { on: ['led'] }, { on: ['b1'] }, { on: ['hdr'] }, { on: ['hdr2'] }, { on: ['hdr3'] }],
    code: 'const byte BTN = 2;\nconst byte LAMP = 3;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); pinMode(LAMP, OUTPUT); }\nvoid loop() {}',
    stages: [
      { name: 'Try on USB', try: [{ t: 'Send program', b: 'Copy and upload.', copy: true }] },
      { name: 'Install coin cell', try: [{ t: 'Insert coin cell', b: 'Put the coin cell into the clock module.', on: ['coin'] }] },
    ],
  };
  assert.deepEqual(wrongSolder(proj), []);
  const r = checkOne(proj, false);
  assert.equal(r.wrong, undefined, JSON.stringify(r.wrong));
  const pr = makeSolder(proj, r.plan);
  assert.deepEqual(pr.wrong(), []);
  assert.equal(pr.checks().filter(c => c[0] == 'stop').length, 0);
  // Safe order of groups: board soldering & checks come before external parts & wires, and USB/coin cell come last
  const groups = pr.steps().map(g => g[0]);
  assert.ok(groups.indexOf('Check before you add power') < groups.indexOf('External parts'), groups.join(' -> '));
  assert.ok(groups.indexOf('External ground wires') < groups.indexOf('External signal wires'), groups.join(' -> '));
  assert.ok(groups.indexOf('External signal wires') < groups.indexOf('External power wires'), groups.join(' -> '));
  assert.ok(groups.indexOf('External power wires') < groups.indexOf('Check the whole assembly'), groups.join(' -> '));
  assert.ok(groups.indexOf('Check the whole assembly') < groups.indexOf('Try on USB'), groups.join(' -> '));
  assert.ok(groups.indexOf('Try on USB') < groups.indexOf('Install coin cell'), groups.join(' -> '));
  // Contact-based wire kinds: uno (socket) <-> pin-row (pin) = mf; lcd/clk (pin) <-> pin-row (pin) = ff
  const extW = pr.wires().filter(w => w.off);
  assert.ok(extW.some(w => w.k == 'mf'), 'socket-to-pin uses mf');
  assert.ok(extW.some(w => w.k == 'ff'), 'pin-to-pin uses ff');
  // Parts accounting includes all external parts, coin cell, headers, and jumper wires
  const needs = Object.fromEntries(pr.needs);
  assert.equal(needs.uno, 1); assert.equal(needs.lcd, 1); assert.equal(needs['clk-safe'], 1); assert.equal(needs['coin-nr'], 1);
  assert.ok(needs.mf > 0 && needs.ff > 0, JSON.stringify(needs));
  // Safe non-charging holder produces No problem found
  assert.ok(pr.checks().some(c => c[0] == 'none' && /coin cell fits the clock module/i.test(c[1])));
  // Flat SVG (front and back) and 3D scene both render cleanly with external parts and off-board wires
  const svg = pr.flat([], []);
  assert.ok(svg.includes('data-i="ctrl"') && svg.includes('data-i="disp"') && svg.includes('data-w="xg-'));
  ST.side = 1;
  try {
    const backSvg = pr.flat([], []);
    assert.ok(backSvg.includes('scale(-1 1)') && !backSvg.includes('data-w="xg-'));
  } finally { ST.side = 0; }
  // offPadsOf derives fallback dimensions from body shapes or defaults when no size/legs exist
  assert.deepEqual(offPadsOf('pbtn').size, [8, 8]);
  assert.deepEqual(offPadsOf('coin-nr').size, [18, 12]);
  assert.ok(offPadsOf('ledr').size[0] >= 8 && offPadsOf('ledr').size[1] >= 8);
  const { Path2D, createCanvas } = await import('@napi-rs/canvas'), wasDoc = globalThis.document, wasPath = globalThis.Path2D;
  globalThis.document = { createElement: () => createCanvas(1, 1) }; globalThis.Path2D = Path2D;
  try {
    const T = await import('../../pinbin/static/vendor/three.module.min.js'), { models } = await import('../../pinbin/static/js/engine/models/index.js');
    PLAN[pr.id] = pr;
    const m = models(T).make(pr.id);
    assert.ok(m?.g && m.it.some(o => o.userData.id == 'ctrl') && m.it.some(o => o.userData.k == 'wire' && o.userData.id.startsWith('x')));
  } finally {
    delete PLAN[pr.id];
    if (wasDoc === undefined) delete globalThis.document; else globalThis.document = wasDoc;
    if (wasPath === undefined) delete globalThis.Path2D; else globalThis.Path2D = wasPath;
  }

  // Electrical faults spanning off-board controller <-> perfboard are caught!
  // 1. LED without a resistor driven by external Uno -> Stop
  const bareLed = structuredClone(proj);
  bareLed.with.led.legs.plus = 'LAMP'; delete bareLed.with.r1; bareLed.solder = bareLed.solder.filter(s => !s.on.includes('r1'));
  assert.match(checkOne(bareLed, false).wrong.join('\n'), /Stop\. The red LED has no resistor/);
  // 2. 3.3 V external sensor powered from external Uno's 5 V -> Stop
  const overV = structuredClone(proj);
  delete overV.with.disp; // Use its free supply and ground contacts for the sensor.
  overV.with.s33 = { part: 'sens33', beside: true, legs: { GND: 'GND', VCC: '5V', OUT: 'BTN' } };
  assert.match(checkOne(overV, false).wrong.join('\n'), /Stop\. The low-volt sensor does not fit 5 V/);
  // 3. 3.3 V external sensor powered from a 3.3V pin but receiving 5 V signal from 5 V board -> Stop
  const overIo = structuredClone(proj);
  delete overIo.with.disp;
  overIo.with.ctrl.part = 'ctrl-dual';
  overIo.with.ctrl.legs['3.3V'] = '3V3'; overIo.nets['3V3'] = { job: 'power' };
  overIo.with.s33 = { part: 'sens33', beside: true, legs: { GND: 'GND', VCC: '3V3', OUT: 'LAMP' } };
  assert.match(checkOne(overIo, false).wrong.join('\n'), /Stop\. The low-volt sensor gets too much at OUT/);
  // 4. Missing beside: true on uno gives a clear hint
  const noBeside = structuredClone(proj); delete noBeside.with.ctrl.beside;
  assert.match(wrongSolder(noBeside).join('\n'), /Add beside: true if it sits off the board/);
  // 5. beside combined with edge or placed in solder is rejected
  const badEdge = structuredClone(proj); badEdge.with.disp.edge = 'top';
  assert.match(wrongSolder(badEdge).join('\n'), /beside parts sit off the board/);
  const inSolder = structuredClone(proj); inSolder.solder.push({ on: ['disp'] });
  assert.match(wrongSolder(inSolder).join('\n'), /sit off the board/);
});

test('off-board physical checks flag mixed plug/bare wires and shared jumper contacts', () => {
  setup();
  const mix = {
    id: 'mix1', name: 'Mixed wire', goal: 'Tests mixed and shared off-board contacts.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V', 2: 'BTN' } },
      pbtn: { part: 'panel-btn', beside: true, legs: { a: 'BTN', b: 'GND' } },
      disp: { part: 'lcd', beside: true, legs: { GND: 'GND', VCC: '5V', SDA: 'SDA', SCL: 'SCL' } },
      clk: { part: 'clk-safe', beside: true, legs: { GND: 'GND', VCC: '5V', SDA: 'SDA', SCL: 'SCL' } },
      r1: { part: 'r220', legs: { 1: '5V', 2: 'ANODE' } },
      led: { part: 'sled', legs: { plus: 'ANODE', minus: 'GND' } },
    },
    nets: { '5V': { job: 'power' } },
    solder: [{ on: ['r1'] }, { on: ['led'] }],
    stages: [{ name: 'USB', try: [{ t: 'Test', b: 'Plug in USB.' }] }],
  };
  const refusal = checkOne(mix, false).wrong.join();
  assert.match(refusal, /too many wires.*Split the wires/);
  assert.doesNotMatch(refusal, /larger board/);
  P['pcb-a'].fit.solder.board.most = 4; takeFits();
  const r = checkOne(mix, false);
  assert.equal(r.wrong, undefined, JSON.stringify(r.wrong));
  assert.ok(r.check.includes('Wire mixes a plug and a bare end'), r.check.join(', '));
  // Three external contacts need a branch on each of the two bus lines.
  const shared = structuredClone(mix);
  shared.with.ctrl.legs.SDA = 'SDA'; shared.with.ctrl.legs.SCL = 'SCL';
  const r2 = checkOne(shared, false);
  assert.equal(r2.plan, undefined);
  for (const net of ['SDA', 'SCL']) assert.match(r2.wrong.join(), new RegExp('on ' + net + ' has room for only one plug.*header row'));
  shared.with.bus = { part: 'pin-row', n: 6, legs: { 1: 'SDA', 2: 'SDA', 3: 'SDA', 4: 'SCL', 5: 'SCL', 6: 'SCL' } };
  shared.solder.push({ on: ['bus'] });
  const fixed = checkOne(shared, false);
  assert.equal(fixed.wrong, undefined, JSON.stringify(fixed.wrong));
  const ends = fixed.plan.cables.all.flatMap(w => [w.a, w.b]).filter(k => k.startsWith('bus.'));
  assert.deepEqual(ends.sort(), ['bus.1', 'bus.2', 'bus.3', 'bus.4', 'bus.5', 'bus.6']);
});

test('batteries inside holders catch charging hazards, voltage limits, unknown holders, and multi-battery builds', () => {
  setup();
  const base = (clkPart, coinPart) => ({
    id: 'coin1', name: 'Coin test', goal: 'Tests internal battery holder checks.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V', SDA: 'SDA', SCL: 'SCL' } },
      clk: { part: clkPart, beside: true, legs: { GND: 'GND', VCC: '5V', SDA: 'SDA', SCL: 'SCL' } },
      coin: { part: coinPart, in: 'clk' },
      hdr: { part: 'pin-row', n: 6, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: '5V', 3: 'SDA', 4: 'SCL', 5: 'SDA', 6: 'SCL' } },
      r1: { part: 'r100000', legs: { 1: '5V', 2: 'GND' } },
    },
    nets: { '5V': { job: 'power' } },
    solder: [{ on: ['r1'] }, { on: ['hdr'] }],
    stages: [
      { name: 'USB', try: [{ t: 'Check USB', b: 'Plug in USB.' }] },
      { name: 'Battery', try: [{ t: 'Insert cell', b: 'Put the cell in.', on: ['coin'] }] },
    ],
  });
  // 1. Non-rechargeable coin cell in a charging clock module -> STOP
  assert.match(checkOne(base('clk-chg', 'coin-nr'), false).wrong.join('\n'), /Stop\. The coin cell cannot be charged/);
  // 2. Rechargeable cell charged too fast (20 mA > 5 mA max) -> STOP
  assert.match(checkOne(base('clk-chg', 'coin-slow'), false).wrong.join('\n'), /Stop\. The charging clock charges the small cell too fast/);
  // 3. Rechargeable cell with matching 4.2 V & exact 20 mA == 20 mA max -> clean
  const okRc = checkOne(base('clk-chg', 'coin-rc'), false);
  assert.equal(okRc.wrong, undefined, JSON.stringify(okRc.wrong));
  // 3b. Missing charge current limits -> Check first (charger missing, cell missing, and both missing)
  assert.ok(checkOne(base('clk-chg-noma', 'coin-rc'), false).check.some(c => /does not know how fast the unmeasured clock charges/.test(c)));
  assert.ok(checkOne(base('clk-chg', 'coin-rc-noma'), false).check.some(c => /does not know how fast the unrated cell can charge/.test(c)));
  assert.ok(checkOne(base('clk-chg-noma', 'coin-rc-noma'), false).check.some(c => /does not know the charge current/.test(c)));
  // 4. Unknown holder (both missing holder and holder missing charge) -> Check first
  const unkH = checkOne(base('clk-unk', 'coin-nr'), false);
  assert.equal(unkH.wrong, undefined, JSON.stringify(unkH.wrong));
  assert.ok(unkH.check.some(c => /does not know if the unknown clock charges the coin cell/.test(c)), unkH.check.join(', '));
  assert.ok(checkOne(base('clk-volts-only', 'coin-nr'), false).check.some(c => /does not know if the partial clock charges the coin cell/.test(c)));
  // 5. Unknown cell rechargeability in charging holder -> Stop on voltage mismatch, Check first on matching 4.2 V
  const unkC = checkOne(base('clk-chg', 'coin-unk'), false);
  assert.match(unkC.wrong.join('\n'), /does not fit the charging clock/); // 3 V != 4.2 V
  assert.ok(checkOne(base('clk-chg', 'coin-unk42'), false).check.some(c => /does not know if the mystery 4\.2 V cell can be charged/.test(c)));
  // 6. Voltage too high / too low for holder -> STOP; exact holder limits (2 V, 3.6 V) -> clean with "fits" confirmation
  const hiR = checkOne(base('clk-safe', 'coin-hi'), false);
  assert.match(hiR.wrong.join('\n'), /Stop\. The high cell gives too much for the clock module/);
  assert.equal(makeSolder(base('clk-safe', 'coin-hi'), okRc.plan).checks().some(c => c[0] == 'none' && /fits/.test(c[1])), false);
  assert.match(checkOne(base('clk-safe', 'coin-lo'), false).wrong.join('\n'), /Stop\. The low cell gives too little for the clock module/);
  for (const edgeCell of ['coin-edge-hi', 'coin-edge-lo']) {
    const rEdge = checkOne(base('clk-safe', edgeCell), false);
    assert.equal(rEdge.wrong, undefined, JSON.stringify(rEdge.wrong));
    const goodCheck = makeSolder(base('clk-safe', edgeCell), rEdge.plan).checks().find(c => c[0] == 'none' && /fits the clock module/.test(c[1]));
    assert.ok(goodCheck && goodCheck[4], `expected sourced fits check for ${edgeCell}`);
  }
  // 7. Validation rules: coin cell in stage 0 refused; two cells in same host refused; plug + in refused; in on non-battery refused
  const early = base('clk-safe', 'coin-nr'); early.stages[0].try[0].on = ['coin'];
  assert.match(wrongSolder(early).join('\n'), /battery comes in the last stage/);
  const dupHost = base('clk-safe', 'coin-nr'); dupHost.with.coin2 = { part: 'coin-nr', in: 'clk' };
  assert.match(wrongSolder(dupHost).join('\n'), /two batteries cannot sit inside the same part/);
  const bothInPlug = base('clk-safe', 'coin-nr'); bothInPlug.with.coin.plug = 'hdr';
  assert.match(wrongSolder(bothInPlug).join('\n'), /use plug for a battery socket, or in for a part that holds the battery, not both/);
  const nonBatIn = base('clk-safe', 'coin-nr'); nonBatIn.with.r1.in = 'clk';
  assert.match(wrongSolder(nonBatIn).join('\n'), /in is only for a battery/);

  // 8. Two batteries in one project: main Li-Po on plug + coin cell in clock module
  const twoBat = {
    id: 'twobat', name: 'Dual battery', goal: 'Main Li-Po plus coin cell.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', plug: 'msock', legs: { GND: 'GND', '3V3': '3V3', P1: 'SDA', P2: 'SCL' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      bsock: { part: 'socket-a', me: 'the battery socket', legs: { plus: 'BATP', minus: 'BATN' } },
      msock: { part: 'socket-a', me: 'the board socket', legs: { plus: 'BATP', minus: 'BATN' } },
      hdr: { part: 'pin-row', n: 4, edge: 'right', me: 'the clock header', legs: { 1: 'GND', 2: '3V3', 3: 'SDA', 4: 'SCL' } },
      clk: { part: 'clk-safe', beside: true, legs: { GND: 'GND', VCC: '3V3', SDA: 'SDA', SCL: 'SCL' } },
      bat: { part: 'battery-a', plug: 'bsock' },
      coin: { part: 'coin-nr', in: 'clk' },
    },
    nets: { BATN: { job: 'ground' }, BATP: { job: 'power' }, '3V3': { job: 'power' } },
    solder: [{ on: ['bsock'] }, { on: ['msock'] }, { on: ['hdr'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [
      { name: 'USB', try: [{ t: 'Check USB', b: 'Plug in USB.' }] },
      { name: 'Batteries', try: [{ t: 'Install batteries', b: 'Put in both batteries.', on: ['bat', 'coin'] }] },
    ],
  };
  assert.deepEqual(wrongSolder(twoBat), []);
  const r2b = checkOne(twoBat, false);
  assert.equal(r2b.wrong, undefined, JSON.stringify(r2b.wrong));
});

test('multi-board solder projects plan each board, link them, check cross-board electricity, count parts, and scope flat and 3D views', async () => {
  setup();
  const multi = {
    id: 'sign2', name: 'Two-board sign', goal: 'Front button board and back LED board with one shared controller.',
    board: 'pcb-a',
    boards: {
      front: { part: 'pcb-s', name: 'Front board' },
      back: { part: 'pcb-a', name: 'Back board' },
    },
    wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V', 2: 'BTN', 3: 'LAMP' } },
      fbtn: { part: 'pbtn', board: 'front', name: 'Mode button', legs: { a: 'BTN', b: 'GND' } },
      fhdr: { part: 'pin-row', board: 'front', n: 2, edge: 'right', me: 'the front cable header', legs: { 1: 'GND', 2: 'BTN' } },
      bhdr: { part: 'pin-row', board: 'back', n: 2, edge: 'left', me: 'the back cable header', legs: { 1: 'GND', 2: 'BTN' } },
      chdr: { part: 'pin-row', board: 'back', n: 4, edge: 'bottom', me: 'the control header', legs: { 1: 'GND', 2: '5V', 3: 'BTN', 4: 'LAMP' } },
      r1: { part: 'r220', board: 'back', legs: { 1: 'LAMP', 2: 'ANODE' } },
      led: { part: 'sled', board: 'back', legs: { plus: 'ANODE', minus: 'GND' } },
    },
    nets: { '5V': { job: 'power' } },
    solder: [{ on: ['fbtn'] }, { on: ['fhdr'] }, { on: ['r1'] }, { on: ['led'] }, { on: ['bhdr'] }, { on: ['chdr'] }],
    code: 'const byte BTN = 2;\nconst byte LAMP = 3;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); pinMode(LAMP, OUTPUT); }\nvoid loop() {}',
    stages: [{ name: 'Try on USB', try: [{ t: 'Send program', b: 'Copy and upload.', copy: true }] }],
  };
  assert.deepEqual(wrongSolder(multi), []);
  const r = checkOne(multi, false);
  assert.equal(r.wrong, undefined, JSON.stringify(r.wrong));
  assert.ok(r.plan.boards.front?.at && r.plan.boards.back?.at && r.plan.boards.front.at[0] < r.plan.boards.back.at[0]);

  const pr = makeSolder(multi, r.plan);
  assert.deepEqual(pr.wrong(), []);
  assert.equal(pr.checks().filter(c => c[0] == 'stop').length, 0);
  assert.equal(r.plan.place.fbtn.board, 'front');
  const moved = structuredClone(r.plan);
  moved.place.fbtn.board = 'back';
  assert.match(makeSolder(multi, moved).wrong().join(), /another board/);
  const spread = structuredClone(r.plan);
  spread.place.r1.span = 3;
  assert.match(makeSolder(multi, spread).wrong().join(), /invalid leg spacing/);
  assert.equal(checkOne({ ...multi, plan: spread }, true).moved, 1);
  const fixed = checkOne({ ...multi, plan: spread }, false).plan;
  assert.deepEqual(makeSolder(multi, fixed).wrong(), []);
  assert.deepEqual(fixed.boards, r.plan.boards);
  assert.deepEqual(fixed.place, { ...r.plan.place, r1: fixed.place.r1 });
  assert.deepEqual(fixed.cables, r.plan.cables);
  const front = plan => plan.wires.all.filter(w => w.a.startsWith('f'));
  assert.deepEqual(front(fixed), front(r.plan));
  const clash = structuredClone(r.plan);
  Object.assign(clash.place.led, clash.place.r1);
  assert.match(makeSolder(multi, clash).wrong().join(), /overlaps/);
  // Safe order: Get ready -> Front board -> Back board -> External parts & assembly wires -> Check whole assembly -> USB
  const groups = pr.steps().map(g => g[0]);
  assert.ok(groups.includes('Front board: solder the parts') && groups.includes('Back board: solder the parts'), groups.join(' -> '));
  assert.ok(groups.indexOf('Front board: ground wires, on the back') < groups.indexOf('Back board: solder the parts'), groups.join(' -> '));
  assert.ok(groups.indexOf('Back board: signal wires') < groups.indexOf('Assembly ground wires'), groups.join(' -> '));
  assert.ok(groups.indexOf('Assembly ground wires') < groups.indexOf('Assembly signal wires'), groups.join(' -> '));
  assert.ok(groups.indexOf('Assembly signal wires') < groups.indexOf('Assembly power wires'), groups.join(' -> '));
  assert.ok(groups.indexOf('Assembly power wires') < groups.indexOf('Check the whole assembly'), groups.join(' -> '));
  assert.ok(groups.indexOf('Check the whole assembly') < groups.indexOf('Try on USB'), groups.join(' -> '));
  // Inter-board cables use ff (pin header to pin header) and controller cables use mf (Uno socket to pin header)
  const interW = pr.wires().filter(w => w.inter), extW = pr.wires().filter(w => w.off && !w.inter);
  assert.equal(interW.length, 2, 'GND and BTN cross between Front board and Back board');
  assert.ok(interW.every(w => w.k == 'ff' && w.board == 'all'));
  assert.ok(extW.some(w => w.k == 'mf' && w.board == 'all'));
  // Parts accounting: both perfboards counted once each, shared controller counted once, strip rows combined, jumper wires counted
  const needs = Object.fromEntries(pr.needs);
  assert.equal(needs['pcb-s'], 1); assert.equal(needs['pcb-a'], 1); assert.equal(needs.uno, 1); assert.equal(needs['pin-row'], 1);
  assert.ok(needs.ff == 2 && needs.mf == 4, JSON.stringify(needs));
  // Same perfboard part used on both boards counts as 2
  const sameB = structuredClone(multi); sameB.boards.front.part = 'pcb-a';
  const rSame = checkOne(sameB, false);
  assert.equal(rSame.wrong, undefined, JSON.stringify(rSame.wrong));
  assert.equal(Object.fromEntries(makeSolder(sameB, rSame.plan).needs)['pcb-a'], 2);

  // Scope switching: 'all' shows both boards + labels + cables (two == false); 'front' zooms to Front board only (two == true)
  ST.board[pr.id] = 'all';
  assert.equal(pr.scope(), 'all'); assert.equal(pr.two, false); assert.equal(pr.seenFromBack(), false);
  const allBox = pr.box, svgAll = pr.flat([], []);
  assert.ok(svgAll.includes('data-i="front"') && svgAll.includes('data-i="back"') && svgAll.includes('Front board') && svgAll.includes('data-w="xg-'));
  ST.board[pr.id] = 'front';
  assert.equal(pr.scope(), 'front'); assert.equal(pr.two, true);
  assert.ok(pr.box[2] < allBox[2], 'single board box is narrower than all-boards box');
  const svgFront = pr.flat([], []);
  assert.ok(svgFront.includes('data-i="front"') && !svgFront.includes('data-i="back"') && svgFront.includes('data-i="fbtn"') && !svgFront.includes('data-i="led"'));
  ST.side = 1;
  assert.equal(pr.seenFromBack(), true);
  const svgFrontBack = pr.flat([], []);
  assert.ok(svgFrontBack.includes('scale(-1 1)') && !svgFrontBack.includes('data-w="xg-'));
  ST.side = 0;

  // 3D scene builds cleanly in both 'all' and single-board scopes
  const { Path2D, createCanvas } = await import('@napi-rs/canvas'), wasDoc = globalThis.document, wasPath = globalThis.Path2D;
  globalThis.document = { createElement: () => createCanvas(1, 1) }; globalThis.Path2D = Path2D;
  try {
    const T = await import('../../pinbin/static/vendor/three.module.min.js'), { models } = await import('../../pinbin/static/js/engine/models/index.js');
    PLAN[pr.id] = pr;
    ST.board[pr.id] = 'all';
    const mAll = models(T).make(pr.id);
    assert.ok(mAll.it.some(o => o.userData.id == 'front') && mAll.it.some(o => o.userData.id == 'back') && mAll.it.some(o => o.userData.id == 'ctrl'));
    ST.board[pr.id] = 'front';
    const mFront = models(T).make(pr.id);
    assert.ok(mFront.it.some(o => o.userData.id == 'front') && !mFront.it.some(o => o.userData.id == 'back') && !mFront.it.some(o => o.userData.id == 'ctrl'));
  } finally {
    delete PLAN[pr.id]; delete ST.board[pr.id];
    if (wasDoc === undefined) delete globalThis.document; else globalThis.document = wasDoc;
    if (wasPath === undefined) delete globalThis.Path2D; else globalThis.Path2D = wasPath;
  }

  // Cross-board electrical fault detection: LED on Front board without a resistor driven from Back board / controller -> STOP
  const crossBad = structuredClone(multi);
  crossBad.with.fled = { part: 'sled', board: 'front', legs: { plus: 'LAMP', minus: 'GND' } };
  crossBad.with.fhdr.n = 3; crossBad.with.fhdr.legs['3'] = 'LAMP';
  crossBad.with.bhdr.n = 3; crossBad.with.bhdr.legs['3'] = 'LAMP';
  crossBad.solder.push({ on: ['fled'] });
  assert.match(checkOne(crossBad, false).wrong.join('\n'), /Stop\. The red LED has no resistor/);

  // Validation errors for malformed boards and with.<id>.board
  const oneBoard = structuredClone(multi); delete oneBoard.boards.back;
  assert.match(wrongSolder(oneBoard).join('\n'), /boards must name 2 to 4 boards/);
  const dupName = structuredClone(multi); dupName.boards.back.name = 'Front board';
  assert.match(wrongSolder(dupName).join('\n'), /two boards have the same name/);
  const badPart = structuredClone(multi); badPart.boards.front.part = 'r220';
  assert.match(wrongSolder(badPart).join('\n'), /part must be a board for solder/);
  const mismatchTop = structuredClone(multi); mismatchTop.board = 'pcb-s'; mismatchTop.boards.front.part = 'pcb-a';
  assert.match(wrongSolder(mismatchTop).join('\n'), /board must match the part of one of the boards/);
  const noPartBoard = structuredClone(multi); delete noPartBoard.with.fbtn.board;
  assert.match(wrongSolder(noPartBoard).join('\n'), /with\.fbtn: board must name one of: front, back/);
  const besideBoard = structuredClone(multi); besideBoard.with.ctrl.board = 'back';
  assert.match(wrongSolder(besideBoard).join('\n'), /beside parts sit off the boards/);
  const mixedSolder = structuredClone(multi); mixedSolder.solder = [{ on: ['fbtn', 'r1'] }, { on: ['fhdr'] }, { on: ['led'] }, { on: ['bhdr'] }, { on: ['chdr'] }];
  assert.match(wrongSolder(mixedSolder).join('\n'), /every thing in one solder step must sit on the same board/);
  const emptyBoard = structuredClone(multi); emptyBoard.boards.extra = { part: 'pcb-s', name: 'Extra board' };
  assert.match(wrongSolder(emptyBoard).join('\n'), /boards\.extra: put at least one part on this board/);
  const singleWithBoard = { ...multi }; delete singleWithBoard.boards;
  assert.match(wrongSolder(singleWithBoard).join('\n'), /board is only used when the project has boards/);
});

test('audit fixes: external electrical limits, same-pin shorts, jumper ampacity, and button release state (C1, C2, C3, H6)', () => {
  setup();
  // Add an external 5 V sensor that drives a 5 V signal (gives/sends), an external load with volts but no ma, and a 5 V-threshold input
  const addPart = p => { take({ version: 1, part: [...baseParts(), ...extraParts(), p], project: [], buy: [], build: [] }); takeFits(); };
  const extraParts = () => [
    { id: 'sens5', rev: 1, owned: 1, name: '5 V sensor', type: 'Sensors', fit: {
      solder: { me: 'the 5 V sensor', put: 'GND goes into {at GND}.', legs: [['GND', 0, 0], ['VCC', 1, 0], ['OUT', 2, 0]] },
      job: 'Sensor', me: 'the 5 V sensor', volts: [4.5, 5.5], gives: ['OUT'], sends: 5, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 5 }],
      beside: { size: [20, 14], pins: { GND: [4, 12], VCC: [7, 12], OUT: [10, 12] }, high: [1.6, 0], wire: 'mf' },
    } },
    { id: 'load-noma', rev: 1, owned: 1, name: 'Mystery module', type: 'Sensors', fit: {
      job: 'Module', me: 'the mystery module', volts: [4.5, 5.5], ways: [],
      beside: { size: [20, 14], pins: { GND: [4, 12], VCC: [7, 12] }, high: [1.6, 0], wire: 'mf' },
    } },
    { id: 'in5', rev: 1, owned: 1, name: '5 V input module', type: 'Sensors', fit: {
      job: 'Input', me: 'the 5 V input', volts: [3, 5.5], hears: 3.8, ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }],
      beside: { size: [20, 14], pins: { GND: [4, 12], VCC: [7, 12], IN: [10, 12] }, high: [1.6, 0], wire: 'mf' },
    } },
  ];
  addPart({ id: 'dummy-p', rev: 1, owned: 1, name: 'Dummy', type: 'Small parts', fit: { ohm: 1000, watt: 0.25 } });

  // C1: 5 V external sensor driving 3.3 V on-board controller (board-a has pin.most 3.6 V) -> Stop
  const overIo = {
    id: 'over-io', name: 'Over IO', goal: '5 V sensor into 3.3 V pin.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3', '5V': '5V', P1: 'SIG' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      hdr: { part: 'pin-row', n: 3, edge: 'left', me: 'the sensor header', legs: { 1: 'GND', 2: '5V', 3: 'SIG' } },
      s5: { part: 'sens5', beside: true, legs: { GND: 'GND', VCC: '5V', OUT: 'SIG' } },
      r3: { part: 'r10k', legs: { 1: '3V3', 2: 'GND' } },
    },
    nets: { '5V': { job: 'power' }, '3V3': { job: 'power' } },
    solder: [{ on: ['r3'] }, { on: ['hdr'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [{ name: 'Try', try: [{ t: 'Check', b: 'Power on.' }] }],
  };
  assert.match(checkOne(overIo, false).wrong.join('\n'), /Stop\. Pin P1 of the main board gets too much/);

  // C1: external part with volts [4.5, 5.5] and ways: [] gets under-voltage Stop at 3.3 V and missing-ma Check first at 5 V
  const underV = {
    id: 'under-v', name: 'Under V', goal: 'Under-powered mystery module.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3', '5V': '5V' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      hdr: { part: 'pin-row', n: 2, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: '3V3' } },
      mod: { part: 'load-noma', beside: true, legs: { GND: 'GND', VCC: '3V3' } },
      r5: { part: 'r10k', legs: { 1: '5V', 2: 'GND' } },
    },
    nets: { '3V3': { job: 'power' }, '5V': { job: 'power' } },
    solder: [{ on: ['r5'] }, { on: ['hdr'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [{ name: 'Try', try: [{ t: 'Check', b: 'Power on.' }] }],
  };
  assert.match(checkOne(underV, false).wrong.join('\n'), /Stop\. The mystery module gets too little/);
  const okV = structuredClone(underV);
  okV.with.hdr.legs['2'] = '5V'; okV.with.mod.legs.VCC = '5V'; okV.with.r5.legs['1'] = '3V3';
  const okVr = checkOne(okV, false);
  assert.equal(okVr.wrong, undefined, JSON.stringify(okVr.wrong));
  assert.ok(okVr.check.some(c => /Pinbin has no numbers for the mystery module/i.test(c)), okVr.check.join(', '));

  // C1: 3.3 V controller driving 5 V-threshold external input (hears: 3.8) -> Stop: does not notice 3.3 V
  const lowSig = structuredClone(overIo);
  lowSig.with.s5 = { part: 'in5', beside: true, legs: { GND: 'GND', VCC: '5V', IN: 'SIG' } };
  assert.match(checkOne(lowSig, false).wrong.join('\n'), /Stop\. The 5 V input does not notice 3\.3 V/);

  // C2: external controller internal `same` pins (uno ties SDA and A4 together) shorted to 5V and GND -> Stop
  const sameShort = {
    id: 'same-short', name: 'Same short', goal: 'Short via same pin group.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V', SDA: '5V', A4: 'GND' } },
      hdr: { part: 'pin-row', n: 4, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: '5V', 3: 'GND', 4: '5V' } },
    },
    nets: { '5V': { job: 'power' } },
    solder: [{ on: ['hdr'] }],
    stages: [{ name: 'Try', try: [{ t: 'Check', b: 'Power on.' }] }],
  };
  assert.match(checkOne(sameShort, false).wrong.join('\n'), /Stop\. Plus can touch minus/);

  // C3: Jumper cable ampacity check + no undocumented 400 mA 5V spare fallback
  const ledProj = {
    id: 'cable-amps', name: 'Cable amps', goal: 'LED powered via jumper cable.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V' } },
      hdr: { part: 'pin-row', n: 2, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: '5V' } },
      r1: { part: 'r220', legs: { 1: '5V', 2: 'A' } },
      led: { part: 'sled', legs: { plus: 'A', minus: 'GND' } },
    },
    nets: { '5V': { job: 'power' } },
    solder: [{ on: ['r1'] }, { on: ['led'] }, { on: ['hdr'] }],
    stages: [{ name: 'Try', try: [{ t: 'Check', b: 'Power on.' }] }],
  };
  const noSpareR = checkOne(ledProj, false);
  assert.equal(noSpareR.wrong, undefined, JSON.stringify(noSpareR.wrong));
  assert.ok(noSpareR.check.some(c => /does not know what the 5 V pin can give/i.test(c)), noSpareR.check.join(', '));
  // Drop mf amps below ~13.6 mA LED current -> Stop: A wire is too thin
  const thinMf = baseParts().map(p => p.id == 'mf' ? { ...p, fit: { amps: 0.005 } } : p);
  take({ version: 1, part: thinMf, project: [], buy: [], build: [] }); takeFits();
  assert.match(checkOne(ledProj, false).wrong.join('\n'), /Stop\. A wire is too thin/);
  setup();

  // H6: Released button ({ press: 1, ohm: 0 }) on signal pin is NOT permanently shorted to ground
  const btnProj = {
    id: 'btn-rel', name: 'Button release', goal: 'Button on pin 2.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', 2: 'BTN' } },
      hdr: { part: 'pin-row', n: 2, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: 'BTN' } },
      b1: { part: 'pbtn', name: 'Mode button', legs: { a: 'BTN', b: 'GND' } },
    },
    solder: [{ on: ['b1'] }, { on: ['hdr'] }],
    code: 'const byte BTN = 2;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); }\nvoid loop() {}',
    stages: [{ name: 'Try', try: [{ t: 'Check', b: 'Press the button.' }] }],
  };
  const btnR = checkOne(btnProj, false);
  assert.equal(btnR.wrong, undefined, JSON.stringify(btnR.wrong));
  assert.equal(btnR.check.some(c => /is on ground/i.test(c)), false, `released button should not be flagged as permanently on ground: ${btnR.check}`);
});

test('audit fixes: holder without volts, pre-power test ordering, safe defaultPut, cables persistence & stay (C4, C5, C6, C7)', () => {
  setup();
  const extra = [
    { id: 'clk-novolts', rev: 1, owned: 1, name: 'No-volts clock', type: 'Sensors', fit: {
      job: 'Clock', me: 'the no-volts clock', volts: [2.5, 5.5], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 2 }],
      holder: { charge: false },
      beside: { size: [22, 18], pins: { GND: [4, 18], VCC: [7, 18] }, high: [1.6, 0], wire: 'mf' },
    } },
    { id: 'dir4', rev: 1, owned: 1, name: 'Four-pin sensor', type: 'Sensors', fit: {
      solder: { me: 'the sensor', put: 'VCC into {at VCC}.', legs: [['VCC', 0, 0], ['GND', 1, 0], ['SDA', 2, 0], ['SCL', 3, 0]], gets: [['VCC', 3, 5.5]], ma: 2 },
    } },
  ];
  take({ version: 1, part: [...baseParts(), ...extra], project: [], buy: [], build: [] }); takeFits();

  // C4: holder: { charge: false } without volts -> Check first, and NEVER "fits"
  const noVolts = {
    id: 'nv-clk', name: 'No volts', goal: 'Holder without volts.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      hdr: { part: 'pin-row', n: 2, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: '3V3' } },
      clk: { part: 'clk-novolts', beside: true, legs: { GND: 'GND', VCC: '3V3' } },
      coin: { part: 'coin-nr', in: 'clk' },
    },
    nets: { '3V3': { job: 'power' } },
    solder: [{ on: ['hdr'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [
      { name: 'USB', try: [{ t: 'Check USB', b: 'Plug in USB.' }] },
      { name: 'Coin', try: [{ t: 'Insert coin', b: 'Put in coin.', on: ['coin'] }] },
    ],
  };
  const nvR = checkOne(noVolts, false);
  assert.equal(nvR.wrong, undefined, JSON.stringify(nvR.wrong));
  assert.ok(nvR.check.some(c => /does not know what voltage the no-volts clock takes/i.test(c)), nvR.check.join(', '));
  const nvPr = makeSolder(noVolts, nvR.plan);
  assert.equal(nvPr.checks().some(c => c[0] == 'none' && /fits/i.test(c[1])), false, 'must not emit fits when holder volts is missing');

  // C4: host.f.charge (main board's Li-Po charger 4.2 V) does not leak into empty holder: {} on the same board
  const leakP = structuredClone(noVolts);
  delete leakP.with.clk; delete leakP.with.hdr;
  leakP.with.r3 = { part: 'r10k', legs: { 1: '3V3', 2: 'GND' } };
  leakP.solder = [{ on: ['r3'] }, { on: ['rtop'] }, { on: ['rbot'] }];
  leakP.with.coin = { part: 'coin-nr', in: 'main' };
  const leakR = checkOne(leakP, false);
  assert.equal(leakR.wrong, undefined, JSON.stringify(leakR.wrong));
  assert.ok(leakR.check.some(c => /does not know if the main board charges/i.test(c)), leakR.check.join(', '));

  // C5: single-board on-board controller + external power wires gets Check the whole assembly, and external data.tests run after external wires
  const c5P = structuredClone(noVolts);
  c5P.tests = [{ t: 'Check clock power', a: 'clk.VCC', b: 'clk.GND', say: 'Touch clock power pins.', res: 'apart' }];
  const c5R = checkOne(c5P, false);
  assert.equal(c5R.wrong, undefined, JSON.stringify(c5R.wrong));
  const c5Steps = makeSolder(c5P, c5R.plan).steps();
  const c5Groups = c5Steps.map(g => g[0]);
  assert.ok(c5Groups.includes('Check the whole assembly'), c5Groups.join(' -> '));
  assert.ok(c5Groups.indexOf('External power wires') < c5Groups.indexOf('Check the whole assembly'));
  const wholeTitles = c5Steps.find(g => g[0] == 'Check the whole assembly')[1].map(s => s.t);
  assert.ok(wholeTitles.some(t => /Assembly: 3\.3 V and ground/.test(t)) && wholeTitles.includes('Check clock power'), wholeTitles.join(', '));

  // C5: Dual battery where `in` coin cell precedes `plug` battery in `with` STILL emits `Battery plus and minus`
  const twoBatOrder = {
    id: 'bat-ord', name: 'Battery order', goal: 'Coin listed before plug battery.', board: 'pcb-a', wire: 'wire-a',
    with: {
      coin: { part: 'coin-nr', in: 'clk' },
      clk: { part: 'clk-novolts', beside: true, legs: { GND: 'GND', VCC: '3V3' } },
      main: { part: 'board-a', plug: 'msock', legs: { GND: 'GND', '3V3': '3V3' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      bsock: { part: 'socket-a', me: 'the battery socket', legs: { plus: 'BATP', minus: 'BATN' } },
      msock: { part: 'socket-a', me: 'the board socket', legs: { plus: 'BATP', minus: 'BATN' } },
      hdr: { part: 'pin-row', n: 2, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: '3V3' } },
      bat: { part: 'battery-a', plug: 'bsock' },
    },
    nets: { BATN: { job: 'ground' }, BATP: { job: 'power' }, '3V3': { job: 'power' } },
    solder: [{ on: ['bsock'] }, { on: ['msock'] }, { on: ['hdr'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [
      { name: 'USB', try: [{ t: 'Check USB', b: 'Plug in USB.' }] },
      { name: 'Batteries', try: [{ t: 'Install batteries', b: 'Put in both.', on: ['bat', 'coin'] }] },
    ],
  };
  const tboR = checkOne(twoBatOrder, false);
  assert.equal(tboR.wrong, undefined, JSON.stringify(tboR.wrong));
  const tboAllSteps = makeSolder(twoBatOrder, tboR.plan).steps().flatMap(g => g[1]).map(s => s.t);
  assert.ok(tboAllSteps.includes('Battery plus and minus'), tboAllSteps.join(', '));

  const split = structuredClone(twoBatOrder);
  split.boards = { front: { part: 'pcb-a', name: 'Main board' }, back: { part: 'pcb-a', name: 'Battery board' } };
  for (const [id, o] of Object.entries(split.with)) if (!o.beside && !o.in && !o.plug || id == 'main') o.board = id == 'bsock' ? 'back' : 'front';
  assert.match(wrongSolder({ ...split, worn: true }).join(), /exactly one battery/);
  const batPlan = checkOne(split, false);
  assert.equal(batPlan.wrong, undefined, JSON.stringify(batPlan.wrong));
  const wrist = structuredClone(split);
  delete wrist.with.coin;
  wrist.worn = true;
  wrist.stages[1].try = [{ t: "Test on battery power", b: "Check the battery.", on: ["bat"] }];
  assert.deepEqual(wrongSolder(wrist), []);
  const worn = makeSolder(wrist, batPlan.plan);
  assert.equal(worn.checks().filter(c => c[1] == "Battery protection").length, 1);
  assert.deepEqual(worn.steps().flatMap(g => g[1]).slice(-2).map(s => s.t), ["Test on battery power", "Test on the desk before you wear it"]);
  const tests = makeSolder(split, batPlan.plan).steps().find(([name]) => name == 'Check the whole assembly')[1];
  assert.ok(tests.some(s => s.t == 'Assembly: battery plus and minus' && s.board == 'all' && s.pts.join() == 'bsock.plus,bsock.minus'));

  // C6: 4-pin directional part without `put` lists legs explicitly, NEVER "Either way around works."
  const dirP = {
    id: 'dir-put', name: 'Directional put', goal: 'Safe default placement text.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3', P1: 'SDA', P2: 'SCL' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      s4: { part: 'dir4', legs: { VCC: '3V3', GND: 'GND', SDA: 'SDA', SCL: 'SCL' } },
    },
    nets: { '3V3': { job: 'power' } },
    solder: [{ on: ['s4'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [{ name: 'Try', try: [{ t: 'Test', b: 'Power on.' }] }],
  };
  const dirR = checkOne(dirP, false);
  assert.equal(dirR.wrong, undefined, JSON.stringify(dirR.wrong));
  // Strip put from the part record to verify defaultPut fallback never claims "Either way around works."
  delete P.dir4.fit.solder.put; takeFits();
  const s4Step = makeSolder(dirP, dirR.plan).steps().flatMap(g => g[1]).find(s => s.on.includes('s4'));
  assert.ok(s4Step && !/Either way around works/i.test(s4Step.b), s4Step?.b);
  assert.match(s4Step.b, /VCC goes into.*GND goes into.*SDA goes into.*SCL goes into/);

  // C7: plan.cables is persisted; tampering fails wrong(); changing external wire net triggers moved under stay: true
  assert.ok(Array.isArray(nvR.plan.cables?.all) && nvR.plan.cables.all.length == 2);
  const badCables = structuredClone(nvR.plan); badCables.cables.all.pop();
  assert.ok(makeSolder(noVolts, badCables).wrong().length > 0, 'missing cable must fail wrong()');
  const rewired = structuredClone(noVolts);
  rewired.with.hdr.legs['2'] = '5V'; rewired.with.main.legs['5V'] = '5V'; rewired.with.clk.legs.VCC = '5V';
  rewired.nets['5V'] = { job: 'power' }; delete rewired.with.main.legs['3V3']; delete rewired.nets['3V3'];
  rewired.plan = nvR.plan;
  assert.equal(checkOne(rewired, true).moved, 1, 'external cable net change must be blocked when stay is true');
});

test('audit fixes: multi-leg external groups, variants, edge/socket checks, off-board geometry, bin-packing, and ordinals (H1, H4, H5, H7, H8, H9, M1-M3, M5, M7)', async () => {
  setup();
  const extra = [
    { id: 'dual-gnd', rev: 1, owned: 1, name: 'Dual ground module', type: 'Sensors', fit: {
      solder: { me: 'the dual ground module', put: 'GND goes into {at GND}.', contact: 'pin', legs: [['GND', 0, 0], ['GND2', 1, 0], ['VCC', 2, 0]], gets: [['VCC', 3, 5.5]], ma: 2 },
    } },
    { id: 'sock-row', rev: 1, owned: 4, name: 'Socket header, 40-pin', type: 'Wires and sockets', fit: {
      solder: { me: 'the socket header', row: 40, cutLoss: 0, contact: 'socket' },
    } },
    { id: 'bb-btn', rev: 1, owned: 4, name: 'Breadboard button', type: 'Buttons and knobs', fit: {
      job: 'Button', me: 'the breadboard button', contact: 'lead', put: 'Push into {1} and {2} on the breadboard.',
      legs: [['1', 0, 0], ['2', 2, 0]], body: [{ x: 2.54, y: 0, w: 6, h: 6 }], ways: [{ from: '1', to: '2', press: 1, ohm: 0 }],
      test: { t: 'Test breadboard button', legs: ['1', '2'], b: 'Touch {1} and {2}.', res: [['No beep', '', 'Press {me}. Touch {1} and {2}.'], ['When pressed', 'ok', 'Works.']] },
    } },
    { id: 'long-btn', rev: 1, owned: 4, name: 'Long tactile push button', type: 'Buttons and knobs', fit: {
      solder: { me: 'the very long tactile momentary button', plain: true, legs: [['a', 0, 0], ['b', 2, 0]], ways: [{ from: 'a', to: 'b', press: 1, ohm: 0 }],
        test: { t: 'Test {me} before you solder', b: 'Touch both legs of {me}.', res: [['No beep', '', 'Press it.'], ['When pressed', 'ok', 'Works.']] } },
    } },
  ];
  take({ version: 1, part: [...baseParts(), ...extra], project: [], buy: [], build: [] }); takeFits();

  // H1: two independent GND legs on an external part BOTH get wired (and dropping one fails wrong())
  const h1P = {
    id: 'h1-two-gnd', name: 'Dual GND', goal: 'Two independent GND pins.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      hdr: { part: 'pin-row', n: 3, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: 'GND', 3: '3V3' } },
      mod: { part: 'dual-gnd', beside: true, legs: { GND: 'GND', GND2: 'GND', VCC: '3V3' } },
    },
    nets: { '3V3': { job: 'power' } },
    solder: [{ on: ['hdr'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [{ name: 'Try', try: [{ t: 'Test', b: 'Power on.' }] }],
  };
  const h1R = checkOne(h1P, false);
  assert.equal(h1R.wrong, undefined, JSON.stringify(h1R.wrong));
  const gndCables = h1R.plan.cables.all.filter(c => c.net == 'GND');
  assert.equal(gndCables.length, 2, 'both independent GND legs must be wired');
  assert.ok(gndCables.some(c => c.a == 'mod.GND' || c.b == 'mod.GND') && gndCables.some(c => c.a == 'mod.GND2' || c.b == 'mod.GND2'));

  // H4: count the active variant, but require records for both.
  const h4P = {
    id: 'h4-vars', name: 'Variant jumpers', goal: 'Different jumper kind per variant.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      phdr: { part: 'pin-row', n: 2, edge: 'left', me: 'the pin header', legs: { 1: 'GND', 2: '3V3' } },
      shdr: { part: 'sock-row', n: 2, edge: 'right', me: 'the socket header', legs: { 1: 'GND', 2: '3V3' } },
      extp: { part: 'pin-row', beside: true, n: 2, me: 'the external pins', legs: { 1: 'GND', 2: '3V3' } },
      exts: { part: 'sock-row', beside: true, n: 2, me: 'the external sockets', legs: { 1: 'GND', 2: '3V3' } },
    },
    nets: { '3V3': { job: 'power' } },
    variants: [
      { id: 'vpin', name: 'Pin path', title: 'Pin path', about: 'Uses ff.', say: 'Uses pin headers.', on: ['phdr', 'extp'], legs: { 'shdr.1': null, 'shdr.2': null, 'exts.1': null, 'exts.2': null } },
      { id: 'vsock', name: 'Socket path', title: 'Socket path', about: 'Uses mm.', say: 'Uses socket headers.', on: ['shdr', 'exts'], legs: { 'phdr.1': null, 'phdr.2': null, 'extp.1': null, 'extp.2': null } },
    ],
    solder: [{ on: ['phdr'] }, { on: ['shdr'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    stages: [{ name: 'Try', try: [{ t: 'Test', b: 'Power on.' }] }],
  };
  const h4R = checkOne(h4P, false);
  assert.equal(h4R.wrong, undefined, JSON.stringify(h4R.wrong));
  const sameTitle = structuredClone(h4P);
  for (const v of sameTitle.variants) {
    const cable = h4R.plan.cables[v.id].find(w => w.net == 'GND');
    v.wiring = { [cable.b]: ['Ground cable', 'Connect the two headers.'] };
  }
  const both = makeSolder(sameTitle, h4R.plan), marks = new Set();
  for (const v of sameTitle.variants) {
    ST.v[h4P.id] = v.id;
    marks.add(slug(both.wires().find(w => w.off && w.net == 'GND').t));
  }
  assert.equal(marks.size, 2, 'two different cables need separate build marks');
  const selected = makeSolder(h4P, h4R.plan);
  for (const [variant, used, unused] of [['vpin', 'ff', 'mm'], ['vsock', 'mm', 'ff']]) {
    ST.v[h4P.id] = variant;
    const needs = Object.fromEntries(selected.needs);
    assert.equal(needs[used], 2);
    assert.equal(needs[unused], undefined);
  }
  delete ST.v[h4P.id];
  const mm = P.mm; delete P.mm;
  try { assert.match(checkOne({ ...h4P, plan: h4R.plan }, true).wrong.join(), /id mm/); }
  finally { P.mm = mm; }

  // H5: variant moving GND or disconnecting firmware pin rejected; non-numeric pin without pin.num rejected
  const h5BadGnd = structuredClone(h4P);
  h5BadGnd.variants[0].legs['main.GND'] = null;
  assert.match(wrongSolder(h5BadGnd).join('\n'), /GND must go to GND/);
  const h5NoNum = {
    id: 'h5-num', name: 'No pin num', goal: 'Non-numeric pin in code.', board: 'pcb-a', wire: 'wire-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', P1: 'SIG' } },
      rtop: { part: 'row-a', n: 6, under: 'main', me: 'the upper row' },
      rbot: { part: 'row-a', n: 6, under: 'main', me: 'the lower row' },
      b1: { part: 'pbtn', legs: { a: 'SIG', b: 'GND' } },
    },
    solder: [{ on: ['b1'] }, { on: ['rtop'] }, { on: ['rbot'] }],
    code: 'const byte SIG = 1;\nvoid setup() { pinMode(SIG, INPUT_PULLUP); }\nvoid loop() {}',
    stages: [{ name: 'Try', try: [{ t: 'Test', b: 'Press.' }] }],
  };
  assert.match(wrongSolder(h5NoNum).join('\n'), /pin\.num/);

  // H7: changing o.edge invalidates saved layout in wrong()
  const h7P = structuredClone(h1P); h7P.with.hdr.edge = 'right';
  assert.ok(makeSolder(h7P, h1R.plan).wrong().some(e => /edge/.test(e)), 'changed edge must invalidate saved layout');

  // H8: contact: "pin" row cannot act as a socket row (under)
  const h8P = structuredClone(h1P); h8P.with.rtop.part = 'pin-row';
  assert.match(wrongSolder(h8P).join('\n'), /only a socket row/);

  for (const contact of ['lead', 'pad']) {
    P['pin-row'].fit.solder.contact = contact;
    takeFits();
    assert.match(wrongSolder(h8P).join(), /only a socket row/);
  }
  P['pin-row'].fit.solder.contact = 'pin'; takeFits();

  // H9: off-board custom 3D model with stand has distinct stand-transformed pins; off-board row has distinct pin coords
  const offBoardA = offPadsOf('board-a');
  assert.ok(offBoardA.pins.GND[0] != offBoardA.pins['3V3'][0] || offBoardA.pins.GND[1] != offBoardA.pins['3V3'][1], `board-a pins should not collapse: ${JSON.stringify(offBoardA.pins)}`);
  const h4Pr = makeSolder(h4P, h4R.plan);
  assert.notDeepEqual(h4Pr.OFF_PT['extp.1'], h4Pr.OFF_PT['extp.2'], 'off-board row pins must have distinct coordinates');
  assert.ok(h4Pr.flat([], []).includes('data-i="extp"'));

  const { Path2D, createCanvas } = await import('@napi-rs/canvas'), doc = globalThis.document, path = globalThis.Path2D;
  globalThis.document = { createElement: () => createCanvas(1, 1) }; globalThis.Path2D = Path2D;
  try {
    const T = await import('../../pinbin/static/vendor/three.module.min.js'), { models } = await import('../../pinbin/static/js/engine/models/index.js');
    PLAN[h4Pr.id] = h4Pr;
    for (const [variant, pin, y] of [['vpin', 'extp.1', 2.5], ['vsock', 'exts.1', 8.7]]) { // On a pin, the plug slides down to the black plastic, 2.5 mm high. On a socket, it stands on top
      ST.v[h4Pr.id] = variant;
      const scene = models(T).make(h4Pr.id), w = h4Pr.wires().find(w => [w.a, w.b].includes(pin));
      scene.g.updateMatrixWorld(true);
      const sleeve = scene.it.find(o => o.userData.id == w.id).children[+(w.b == pin)];
      const box = new T.Box3().setFromObject(sleeve.children[0]), center = box.getCenter(new T.Vector3()), [x, z] = h4Pr.mm(pin);
      assert.ok(Math.hypot(center.x - x, center.z - z, box.min.y - y) < .01, JSON.stringify({ center, min: box.min, x, y, z }));
    }
  } finally {
    delete ST.v[h4Pr.id]; delete PLAN[h4Pr.id];
    if (doc === undefined) delete globalThis.document; else globalThis.document = doc;
    if (path === undefined) delete globalThis.Path2D; else globalThis.Path2D = path;
  }
  assert.ok(Math.hypot(...offBoardA.pins.P1.slice(0, 2)) < .001);
  assert.equal(offBoardA.pins.P1[2], 3.54);
  const model = P['board-a'].m3[1], stand = model.stand.items;
  model.stand.items = [{ is: 'self', at: [1, 2, 20], roll: 90, tilt: 90 }];
  try { assert.deepEqual(offPadsOf('board-a').pins.P1, [1.04, -12.85, 18]); }
  finally { model.stand.items = stand; }

  // M1: bin-packing stripsNeeded when cutLoss: 0 (three 21-pin rows from 40-pin stock need 3 strips, not 2)
  assert.equal(stripsNeeded([6, 5, 3, 2, 2, 2], 10), 2);
  assert.equal(stripsNeeded([6, 5, 3, 2, 2, 2], 10, 1), 3);
  const m1P = {
    id: 'm1-pack', name: 'Strip pack', goal: 'Three 21-pin headers.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', 2: 'S1' } },
      h1: { part: 'pin-row', beside: true, n: 21, me: 'header 1', legs: { 1: 'GND', 2: 'S1' } },
      h2: { part: 'pin-row', beside: true, n: 21, me: 'header 2', legs: { 1: 'GND', 2: 'S1' } },
      h3: { part: 'pin-row', beside: true, n: 21, me: 'header 3', legs: { 1: 'GND', 2: 'S1' } },
      r1: { part: 'r10k', legs: { 1: 'S1', 2: 'GND' } },
    },
    solder: [{ on: ['r1'] }],
    stages: [{ name: 'Try', try: [{ t: 'Test', b: 'Power on.' }] }],
  };
  P['pcb-a'].fit.solder.board.most = 4; takeFits(); // Four external wires on each resistor leg.
  const m1R = checkOne(m1P, false);
  assert.equal(m1R.wrong, undefined, JSON.stringify(m1R.wrong));
  assert.equal(Object.fromEntries(makeSolder(m1P, m1R.plan).needs)['pin-row'], 3, 'three 21-pin cuts from 40-pin strips need 3 strips');

  // M2: vertical header uses top/bottom and ordinals > 10 work cleanly
  const bigBoard = { id: 'pcb-tall', rev: 1, owned: 1, name: 'Tall solder board', type: 'Boards', fit: { solder: { board: { cols: 10, rows: 26, most: 2, size: [34, 74], posts: [[-13, -33, 2], [13, -33, 2], [-13, 33, 2], [13, 33, 2]] } } } };
  take({ version: 1, part: [...baseParts(), ...extra, bigBoard], project: [], buy: [], build: [] }); takeFits();
  const m2P = {
    id: 'm2-vert', name: 'Vertical header', goal: '24-pin vertical header.', board: 'pcb-tall', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', 2: 'S1' } },
      vh: { part: 'pin-row', n: 24, edge: 'left', me: 'the vertical header', legs: { 1: 'GND', 12: 'S1' } },
      b1: { part: 'pbtn', legs: { a: 'S1', b: 'GND' } },
    },
    solder: [{ on: ['b1'] }, { on: ['vh'] }],
    stages: [{ name: 'Try', try: [{ t: 'Test', b: 'Power on.' }] }],
  };
  const m2R = checkOne(m2P, false);
  assert.equal(m2R.wrong, undefined, JSON.stringify(m2R.wrong));
  const m2Pr = makeSolder(m2P, m2R.plan);
  assert.match(m2Pr.from('vh.12', false, ['vh']).say, /12th hole from the (top|bottom)/);

  // M3: breadboard button with {1}/{2} test placeholders works as beside: true without breadboard put crash
  const m3P = {
    id: 'm3-bb', name: 'External bb btn', goal: 'Breadboard button beside perfboard.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', 2: 'BTN' } },
      btn: { part: 'bb-btn', beside: true, legs: { 1: 'BTN', 2: 'GND' } },
      r1: { part: 'r10k', legs: { 1: 'BTN', 2: 'GND' } },
    },
    solder: [{ on: ['r1'] }],
    stages: [{ name: 'Try', try: [{ t: 'Test', b: 'Press.' }] }],
  };
  const m3R = checkOne(m3P, false);
  assert.equal(m3R.wrong, undefined, JSON.stringify(m3R.wrong));
  const m3Pr = makeSolder(m3P, m3R.plan);
  const m3Step = m3Pr.steps().flatMap(g => g[1]).find(s => s.t == 'Test breadboard button');
  assert.ok(m3Step && !/\{[12]\}/.test(m3Step.b), m3Step?.b);
  assert.match(m3Step.res[0][2], /Press the breadboard button/);
  assert.doesNotMatch(JSON.stringify(m3Step.res), /[{}]/);
  assert.match(makeSolder(h1P, h1R.plan).steps().flatMap(g => g[1]).find(s => s.on.includes('mod')).b, /beside the board/);
  // M7: bare-lead external button uses hookup wire with undefined k (never 'wire')
  const leadW = m3Pr.wires().find(w => w.off && (w.a.startsWith('btn.') || w.b.startsWith('btn.')));
  assert.ok(leadW && leadW.k === undefined, `expected undefined k for bare-lead wire, got ${leadW?.k}`);

  // M5: circular `in` pointing to a battery is rejected
  const m5P = structuredClone(h1P);
  m5P.with.bat1 = { part: 'battery-a', in: 'bat2' };
  m5P.with.bat2 = { part: 'battery-a', in: 'bat1' };
  assert.match(wrongSolder(m5P).join('\n'), /in is only for a battery that sits inside a non-battery part/);

  // 80-char step mark guard for long repeated part names
  const slugP = {
    id: 'slug80', name: 'Long marks', goal: 'Repeated parts with long names.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', 2: 'B1', 3: 'B2' } },
      hdr: { part: 'pin-row', n: 3, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: 'B1', 3: 'B2' } },
      b1: { part: 'long-btn', name: 'Upper panel momentary switch', legs: { a: 'B1', b: 'GND' } },
      b2: { part: 'long-btn', name: 'Lower panel momentary switch', legs: { a: 'B2', b: 'GND' } },
    },
    solder: [{ on: ['b1'] }, { on: ['b2'] }, { on: ['hdr'] }],
    stages: [{ name: 'Try', try: [{ t: 'Test', b: 'Press.' }] }],
  };
  const slugR = checkOne(slugP, false);
  assert.equal(slugR.wrong, undefined, JSON.stringify(slugR.wrong));
  assert.ok(slugR.steps.every(s => s.length <= 80), `all step marks must fit 80 chars: ${slugR.steps.filter(s => s.length > 80)}`);
});

test('external outputs through closed contacts, with and without resistance', () => {
  const part = (id, legs, f) => ({ id, me: 'the ' + id, legs, f: { legs: Object.keys(legs).map(n => [n]), ...f } });
  const a = part('sender', { OUT: 'SIG', GND: 'GND' }, { gives: ['OUT'], sends: 5 });
  const b = part('other', { OUT: 'SIG2', GND: 'GND' }, { gives: ['OUT'], sends: 5 });
  const supply = part('main', { GND: 'GND', V: 'V' }, { supply: { V: { volts: 5, spare: 500 } } });
  const read = (to, ohm = 0, from = 'SIG', extra = []) => {
    const button = part('button', { a: from, b: to }, { ways: [{ from: 'a', to: 'b', press: 1, ohm, watt: .1 }] });
    const all = [a, b, button, supply, ...extra], cast = Object.fromEntries(all.map(o => [o.id, o]));
    return solderElectric({ all, cast, legSay: k => k, netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]],
      wires: [{ id: 'lead', off: 1, k: 'ff', net: 'SIG' }], wireParts: { ff: { name: 'Test wire', fit: { amps: .04 } } } });
  };
  const short = read('GND', 0, 'V').find(c => c[1] == 'Plus can touch minus');
  assert.match(short[2], /When you use the button/);
  assert.ok(short[3].includes('button'));
  const load = part('load', { a: 'SIG', b: 'GND' }, { ways: [{ from: 'a', to: 'b', ohm: 100, watt: .1 }] });
  assert.ok(read('GND', 1000, 'SIG', [load]).some(c => c[1] == 'The load gets too hot'));
  for (const end of ['GND', 'V']) assert.ok(read(end).some(([k, t]) => k == 'stop' && t.includes('pushes against')));
  assert.ok(read('SIG2').some(c => c[1] == 'Two parts send on the same wire'));
  // 5 V across 100 ohms gives 50 mA and 0.25 W while the button is down.
  const hot = read('GND', 100);
  assert.ok(hot.some(c => c[0] == 'stop' && c[1] == 'The button gets too hot'), JSON.stringify(hot));
  assert.ok(hot.some(c => c[1] == 'A wire is too thin' && c[2].includes('50 mA') && c[3].includes('lead')));
  assert.ok(!hot.some(c => c[1].includes('pushes against')));
  assert.ok(!read('GND', 1000).some(c => c[0] == 'stop'));
  // At 5 V, a 2 V light and a closed 160-ohm contact pass 18.75 mA.
  // At 5.25 volts and 152 ohms, they pass 21.38 mA, above the 20 mA limit.
  const light = part('light', { a: 'MID', b: 'GND' }, { ways: [{ from: 'a', to: 'b', one: 1, v: 2, max: 20 }] });
  const near = read('MID', 160, 'SIG', [light]);
  assert.ok(near.some(c => c[1] == 'The light is close to its limit'), JSON.stringify(near));
  assert.ok(!read('MID', 220, 'SIG', [light]).some(c => c[1].includes('close to its limit')));
});

test('the solder planner connects the same parts after a change of names and order', () => {
  setup();
  for (const [a, b, flip] of [['one', 'two', false], ['zz', 'aa', true], ['ll', 'rr', true]]) {
    const left = { part: 'pin-row', n: 2, legs: { 1: 'GND', 2: 'KEY' } };
    const right = { part: 'pbtn', legs: { a: 'KEY', b: 'GND' } };
    const data = { id: 'order', name: 'Order', board: 'pcb-s', with: flip ? { [b]: right, [a]: left } : { [a]: left, [b]: right },
      solder: [{ on: [a] }, { on: [b] }], stages: [{ name: 'Try', try: [{ t: 'Press', b: 'Test the button.' }] }] };
    const { plan, wrong } = checkOne(data);
    assert.equal(wrong, undefined, String(wrong));
    for (const [n, ends] of [['KEY', [a + '.2', b + '.a']], ['GND', [a + '.1', b + '.b']]]) {
      const wire = plan.wires.all.find(w => w.net == n);
      assert.deepEqual(new Set([wire.a, wire.b]), new Set(ends));
    }
  }
});

test('a crowded ground names only unused ground pins in this variant', () => {
  const cast = { unit: { id: 'unit', legs: { G: 'GND', B: 'GND' }, f: { supply: {}, gndPins: ['G', 'A', 'B', 'C'] } } };
  const advice = (legs, wire = '') => wireFault(['too many wires', 'unit.G', wire], cast, { legs });
  assert.match(advice({}), /unit.G.*Add unit.A and unit.C to GND/);
  assert.match(advice({ 'unit.A': 'GND' }), /Add unit.C to GND/);
  assert.doesNotMatch(advice({ 'unit.A': 'GND', 'unit.C': 'GND' }), /Add unit/);
  assert.doesNotMatch(advice({}, 'unit.G-unit.B'), /Add unit/);
});

test('a cable uses a free pad when the nearest one already has three soldered wires', () => {
  setup();
  const data = { board: 'pcb-s', with: {
    near: { part: 'sled', legs: { minus: 'GND' } }, far: { part: 'sled', legs: { minus: 'GND' } },
    tip: { part: 'panel-btn', beside: true, legs: { b: 'GND' } }
  } };
  const cast = solderCast(data), place = { near: { x: 2, y: 4 }, far: { x: 7, y: 4 }, tip: { off: [-30, 0] } };
  const pick = wires => planCables(data, cast, place, null, { id: 'all' }, wires)[0].a;
  const wires = ['far.minus', 'left.minus', 'right.minus'].map(b => ({ a: 'near.minus', b }));
  assert.equal(pick(wires.slice(0, 2)), 'near.minus');
  assert.equal(pick(wires), 'far.minus');
});

test('solder wire reasons use this design and never copy a breadboard reason', () => {
  setup();
  P.pbtn.fit.why = { a: 'This feeds a lamp.', b: 'This connects the long line.' };
  takeFits();
  const data = { id: 'reason', board: 'pcb-s', with: {
    pins: { part: 'pin-row', n: 2, legs: { 1: 'GND', 2: 'KEY' } },
    key: { part: 'pbtn', legs: { a: 'KEY', b: 'GND' } }
  }, solder: [{ on: ['pins'] }, { on: ['key'] }], nets: { KEY: { why: 'This carries the button signal.' } } };
  const { plan } = planSolder(data);
  const wires = makeSolder(data, plan).wires();
  assert.equal(wires.find(w => w.net == 'KEY').why, 'This carries the button signal.');
  assert.match(wires.find(w => w.net == 'GND').why, /^It joins /);
  for (const w of wires) assert.doesNotMatch(w.why, /lamp|long line/);
});
