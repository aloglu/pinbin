// Solder projects with external (beside) parts, standalone headers with cut loss, internal batteries, firmware pin checks, and multiple identical components.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P, PLAN, slug } from '../../pinbin/static/js/engine/core.js';
import { ST } from '../../pinbin/static/js/state.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { offPadsOf } from '../../pinbin/static/js/engine/solder-fit.js';
import { make } from '../../pinbin/static/js/engine/project.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
import { take } from '../../pinbin/static/js/records.js';
import { checkOne } from '../../pinbin/node/agent.js';
import { planSolder } from '../../pinbin/node/solder-planner.js';
import { wrongSolder } from '../../pinbin/node/solder-data.js';
import { load, sample } from './load.mjs';

const INVENTED_PARTS = [
  // Smaller second perfboard for multi-board solder tests
  { id: 'pcb-s', rev: 1, owned: 2, name: 'Small solder board', type: 'Boards', fit: { solder: { board: { cols: 10, rows: 8, size: [34, 28], most: 3, posts: [[-13, -10, 2], [13, -10, 2], [-13, 10, 2], [13, 10, 2]] } } } },
  // Standalone male pin header strip (0 cut loss) and female socket strip (1 hole lost per cut)
  { id: 'pin-row', rev: 1, owned: 4, name: 'Pin header strip, 40-pin', type: 'Wires and sockets', fit: { solder: { me: 'the pin header', row: 40, cutLoss: 0, contact: 'pin' } } },
  { id: 'sock-cut', rev: 1, owned: 4, name: 'Socket strip, 40-pin', type: 'Wires and sockets', fit: { solder: { me: 'the socket strip', row: 40, cutLoss: 1, contact: 'socket' } } },
  { id: 'ff', rev: 1, owned: 20, name: 'Jumper wire, socket to socket', type: 'Wires and sockets', fit: { amps: 1 } },
  // Identical push button with a pre-test on both breadboard and solder board
  { id: 'pbtn', rev: 1, owned: 6, name: 'Push button, 6 mm', type: 'Buttons and knobs', fit: {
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

function setup() {
  const rec = sample();
  take({ draft: [], ...rec, part: [...rec.part, ...INVENTED_PARTS] });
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
  assert.ok(titles.includes('Test the button: Mode button') && titles.includes('Test the button: Dim button'), titles.join(', '));
  assert.equal(new Set(titles.map(slug)).size, titles.length);

  // Without custom names, both pre-tests and solder steps auto-number cleanly
  const spPlain = structuredClone(sp); delete spPlain.with.b1.name; delete spPlain.with.b2.name;
  const rPlain = checkOne(spPlain, false);
  assert.equal(rPlain.wrong, undefined, JSON.stringify(rPlain.wrong));
  const tPlain = makeSolder(spPlain, rPlain.plan).steps().flatMap(g => g[1]).map(s => s.t);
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

  // Wrong pin number in const byte or #define is rejected
  const badPin = { ...base, code: base.code.replace('BTN = 2', 'BTN = 9') };
  assert.match(wrongSolder(badPin).join('\n'), /code sets BTN to 9, but ctrl\.2 is 2/);
  const badDef = { ...base, code: '#define LAMP 8\nvoid setup() {}\nvoid loop() {}' };
  assert.match(wrongSolder(badDef).join('\n'), /code sets LAMP to 8, but ctrl\.3 is 3/);
  // pinMode on an unconnected declared pin is rejected
  const extraPin = { ...base, code: base.code.replace('void setup() {', 'const byte GHOST = 7;\nvoid setup() { pinMode(GHOST, OUTPUT);') };
  assert.match(wrongSolder(extraPin).join('\n'), /code uses the pin GHOST, but no leg of ctrl goes to GHOST/);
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
      hdr: { part: 'pin-row', n: 5, edge: 'left', me: 'the main header', legs: { 1: 'GND', 2: '5V', 3: 'BTN', 4: 'LAMP', 5: 'GND' } },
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
  overV.with.s33 = { part: 'sens33', beside: true, legs: { GND: 'GND', VCC: '5V', OUT: 'BTN' } };
  assert.match(checkOne(overV, false).wrong.join('\n'), /Stop\. The low-volt sensor gets too much/);
  // 3. 3.3 V external sensor powered from a 3.3V pin but receiving 5 V signal from 5 V board -> Stop
  const overIo = structuredClone(proj);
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
  const r = checkOne(mix, false);
  assert.equal(r.wrong, undefined, JSON.stringify(r.wrong));
  assert.ok(r.check.includes('Wire mixes a plug and a bare end'), r.check.join(', '));
  // Shared jumper contact: ctrl.5V feeds both disp.VCC and clk.VCC? Actually on-board r1.1 has 5V, so check two off-board pin-to-pin on SDA/SCL without on-board header:
  // Put a 3rd off-board device on SDA so disp.SDA gets 2 jumper wires!
  const shared = structuredClone(mix);
  shared.with.ctrl.legs.SDA = 'SDA'; shared.with.ctrl.legs.SCL = 'SCL';
  const r2 = checkOne(shared, false);
  assert.equal(r2.wrong, undefined, JSON.stringify(r2.wrong));
  assert.ok(r2.check.includes('Two jumper wires share one contact'), r2.check.join(', '));
});

test('batteries inside holders catch charging hazards, voltage limits, unknown holders, and multi-battery builds', () => {
  setup();
  const base = (clkPart, coinPart) => ({
    id: 'coin1', name: 'Coin test', goal: 'Tests internal battery holder checks.', board: 'pcb-a', wire: 'wire-a',
    with: {
      ctrl: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V', SDA: 'SDA', SCL: 'SCL' } },
      clk: { part: clkPart, beside: true, legs: { GND: 'GND', VCC: '5V', SDA: 'SDA', SCL: 'SCL' } },
      coin: { part: coinPart, in: 'clk' },
      hdr: { part: 'pin-row', n: 4, edge: 'left', me: 'the header', legs: { 1: 'GND', 2: '5V', 3: 'SDA', 4: 'SCL' } },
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
