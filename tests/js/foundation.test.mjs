// A pin can supply 20 mA. The lamp drops 2 V, so at 3.3 V a 300 Ω
// resistor passes 4.33 mA and dissipates less than 6 mW.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from '../../pinbin/static/js/engine/facts.js';
import { wrongSolder } from '../../pinbin/node/solder-data.js';
import { checkOne, wrongData } from '../../pinbin/node/agent.js';
import { feasibility } from '../../pinbin/node/feasibility.js';
import { DESK } from '../../pinbin/static/js/engine/core.js';
import { readFileSync } from 'node:fs';
import { LIGHT, parts, slim } from './more-boards.mjs';
import { take } from '../../pinbin/static/js/records.js';
import { FIT, PADS, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { castOf, electric, make } from '../../pinbin/static/js/engine/project.js';
import { applies, busFaults, projectWarnings, supplyFaults } from '../../pinbin/static/js/engine/limits.js';
import { offPadsOf } from '../../pinbin/static/js/engine/solder-fit.js';
import { solderElectric } from '../../pinbin/static/js/engine/solder-electric.js';
import { wrongFit } from '../../pinbin/node/fit-data.js';
import { programError } from '../../pinbin/node/program.js';

const board = slim();
delete board.checks;
board.solder = { legs: board.legs, supply: { '3V3': { volts: 3.3 }, '5V': { volts: 5 } },
  pin: { volts: 3.3, most: 3.6, ma: 20, low: .8, high: 2, reads: 3.3, measure: ['A1', 'A0'] },
  free: board.legs.map(l => l[0]).filter(n => !['GND', 'GND2', '3V3', '5V'].includes(n)) };
const sensor = structuredClone(parts.find(p => p.id == 'warm').fit);
sensor.solder = { legs: sensor.legs, gets: [['VCC', 3, 3.6]], ma: 2, put: 'Read the names.' };
const item = (id, fit) => ({ id, rev: 1, type: 'Sensors', owned: 4, name: id, src: parts[0].src, fit });
const eye = { ...parts.find(p => p.id == 'push').fit, ways: [{ from: 'x', to: 'y', ohm: 0, sense: 1 }] };
const workshop = { version: 1, part: [...parts, item('slim', board), item('warm', sensor), item('eye', eye)], buy: [], project: [], build: [] };
take(workshop); takeFits();

test('two drawings must agree after inheritance, including limits and positions', () => {
  const wrong = (id, f, changes) => wrongFit(id, { ...f, solder: { ...f.solder, ...changes } }).join();
  assert.equal(wrong('warm', sensor, { legs: [...sensor.legs].reverse() }), '');
  assert.equal(wrong('slim', board, {}), '');
  assert.deepEqual(PADS.slim.gndPins, ['GND', 'GND2']);
  assert.equal(PADS.slim.pin.all, 200);
  assert.equal(PADS.slim.supply['3V3'].spare, 300);
  assert.deepEqual(PADS.slim.pin.num, board.board.num);
  assert.deepEqual(PADS.warm.gives, ['OUT']);
  assert.equal(PADS.warm.io, 3.6);
  assert.deepEqual(PADS.warm.ways, sensor.ways);
  for (const [change, reason] of [
    [{ gets: [['VCC', 2, 3.6]] }, /volts at VCC/], [{ gets: [['OUT', 3, 3.6]] }, /power leg/],
    [{ legs: [['VCC', 0, 0], ['GND', 1, 0], ['OUT', 2, 0]] }, /place of OUT/],
    [{ legs: [['VCC', 0, 0], ['Q', 1, 0], ['GND', 2, 0]] }, /leg names/],
    [{ ways: [{ ...sensor.ways[0], from: 'OUT' }] }, /ways/],
  ]) assert.match(wrong('warm', sensor, change), reason);
  assert.match(wrong('slim', board, { gndPins: ['GND'] }), /ground pins/);
  assert.match(wrong('slim', board, { gndPins: ['GND', '5V'] }), /gndPins/);
  for (const [k, v] of Object.entries({ volts: 3.4, num: { D1: 5 }, measure: ['A0'] }))
    assert.match(wrong('slim', board, { pin: { ...board.solder.pin, [k]: v } }), /disagree/, k);
  assert.match(wrong('slim', board, { supply: { '5V': { volts: 5 } } }), /power pins/);
  assert.equal(wrong('slim', board, { supply: { ...board.solder.supply, '3V3': { volts: 3.3, spare: 90 } } }), '');
  assert.equal(wrongFit('copy', { like: 'warm', ways: [{ ...sensor.ways[0], ma: 4 }] }).join(), '');
  const changed = structuredClone(workshop);
  changed.part.findLast(p => p.id == 'warm').fit.solder.ma = 4;
  const raw = changed.part.findLast(p => p.id == 'slim').fit.solder;
  Object.assign(raw.pin, { ma: 12, all: 220, most: 3.5 });
  raw.supply['3V3'].spare = 90;
  changed.part.push(item('high', { ...sensor, solder: { ...sensor.solder, ways: [{ ...sensor.ways[0], ma: 6 }] } }),
    item('low', { ...sensor, solder: { ...sensor.solder, ma: 1 } }));
  take(changed); takeFits();
  assert.deepEqual([FIT.slim.pinMax, FIT.slim.all, FIT.slim.most, FIT.slim.spare['3V3']], [12, 200, 3.5, 90]);
  const { pin, supply } = PADS.slim;
  assert.deepEqual([pin.ma, pin.all, pin.most, supply['3V3'].spare], [12, 200, 3.5, 90]);
  assert.equal(raw.pin.all, 220);
  assert.equal(sensor.ways[0].ma, 2);
  assert.match(FIT.slim.limitCheck, /300 mA.*90 mA.*20 mA.*12 mA.*3.6 V.*3.5 V.*200 mA.*220 mA/);
  for (const [id, ma] of [['high', 6], ['low', 2]]) {
    assert.equal(FIT[id].ways[0].ma, ma);
    assert.equal(PADS[id].ma, ma);
  }
  for (const f of [FIT.warm, PADS.warm, offPadsOf('warm')]) {
    const warning = projectWarnings([{ id: 'w', me: f.me, f }], '', 'main');
    assert.equal(f.ways[0].ma, 4);
    assert.deepEqual(warning[0][3], ['w']); assert.equal(warning[0][0], 'check'); assert.match(warning[0][2], /2 mA.*4 mA.*used 4 mA/);
  }
  take(workshop); takeFits();
});

const code = body => 'const byte SIG = 1;\nvoid setup() { ' + body + ' }\nvoid loop() {}';
test('read C++ before planning and show that compilation is still open', () => {
  for (const body of ['int x = ;', 'this is broken(((', 'pinMode(SIG, OUTPUT)', 'if (true { }']) assert.match(programError(code(body)), /line [23]/);
  for (const text of ['// void setup() {}\nvoid loop() {}', 'void loop(); void setup(){}', 'void setup(){} void loop(){} void loop(){}']) assert.match(programError(text), /setup and loop/);
  const text = code('/* } */ Serial.print(")");');
  assert.equal(programError(text), '');
  assert.match(projectWarnings([], text, 'board')[0][2], /did not compile/);
  assert.ok(applies('switch', [{ f: eye }], 'INPUT_PULLDOWN'));
  assert.ok(applies('switch', [{ f: FIT.push }], ''));
  assert.ok(!applies('switch', [{ f: eye }], ''));
  assert.ok(applies(undefined, [], ''));
});

function compare(things, body, expected, pin = 'D1', checks = [], second = false) {
  const program = (second ? 'const byte SECOND = 2;\n' : '') + code(body), data = { board: 'slim', with: things };
  const bread = electric({ data, cast: castOf(data), program, plan: { pin: { SIG: 'U.' + pin, ...second && { SECOND: 'U.D2' } } }, wires: () => [], wiresOf: () => [], LEG: {}, loose: {} });
  const legs = { GND2: 'GND', [pin]: 'SIG', ...second && { D2: 'SECOND' } };
  for (const v of ['3V3', '5V']) if (Object.values(things).some(o => Object.values(o.legs).includes(v))) legs[v] = v;
  const cast = Object.fromEntries(Object.entries({ ctrl: { part: 'slim', legs }, ...things }).map(([id, o]) => {
    const f = PADS[o.part] || offPadsOf(o.part);
    return [id, { ...o, id, f, me: f.me }];
  }));
  const solder = solderElectric({ all: Object.values(cast), cast, program, netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]], legSay: k => k });
  for (const rows of [bread, solder]) {
    const errors = rows.filter(r => r[0] != 'none');
    for (const text of checks) assert.ok(errors.some(([level, title]) => level == 'check' && text.test(title)), JSON.stringify(rows));
    if (['does not fit 5 V', 'touch minus'].includes(expected?.source)) assert.equal(errors.filter(c => c[0] == 'stop').length, 1, JSON.stringify(errors));
    if (['no ground', 'no resistor', 'Too many volts for pin'].includes(expected?.source)) assert.equal(errors.filter(c => expected.test(c[1])).length, 1);
    if (expected) assert.ok(errors.some(([level, title]) => level == 'stop' && expected.test(title)), JSON.stringify(rows));
    else assert.deepEqual(errors.filter(([level, title]) => level == 'stop' || !checks.some(re => re.test(title))), []);
  }
}

test('the same circuits have the same verdict with fixed and chosen pins', () => {
  const press = { part: 'push', legs: { x: 'SIG', y: 'GND' } }, lamp = { part: 'lamp', legs: { plus: 'L', minus: 'GND' } };
  const out = 'pinMode(SIG, OUTPUT);', input = 'pinMode(SIG, INPUT);';
  compare({ press }, out, /touch minus/);
  compare({ press }, input, /nothing to rest/);
  compare({ press }, 'pinMode(SIG, INPUT_PULLDOWN);', /never changes/);
  compare({ press }, 'pinMode(SIG, INPUT_PULLUP); // pinMode(SIG, OUTPUT);\n');
  compare({ lamp, r: { part: 'r300', legs: { 1: 'SIG', 2: 'L' } } }, out);
  compare({ lamp: { ...lamp, legs: { plus: 'SIG', minus: 'GND' } } }, out, /no resistor/);
  compare({ eye: { part: 'eye', legs: { x: 'SIG', y: '3V3' } }, r: { part: 'r1000', legs: { 1: 'SIG', 2: 'GND' } } }, 'analogRead(SIG);', null, 'A0');
  const warm = { part: 'warm', legs: { VCC: '3V3', OUT: 'SIG', GND: 'GND' } };
  compare({ warm }, input);
  compare({ warm }, out, /push against/);
  compare({ warm: { ...warm, legs: { ...warm.legs, VCC: '5V' } } }, input, /does not fit 5 V/);
  compare({ warm: { ...warm, legs: { ...warm.legs, GND: 'missing' } } }, input, /no ground/);
});

test('a blank path list and an unknown supply rating need checks on either board', () => {
  const w = structuredClone(workshop);
  w.part.push(item('blank', { ...eye, ways: [] }));
  take(w);
  compare({ probe: { part: 'blank', legs: { x: 'SIG', y: 'GND' } },
    r: { part: 'r1000', legs: { 1: 'SIG', 2: '5V' } }, base: { part: 'r1800', legs: { 1: 'SIG', 2: 'GND' } } }, 'analogRead(SIG);', null, 'A0', [/no numbers/, /pin can give/]);
  take(workshop);
});

test('an idea can use only free pieces and a compatible main board', () => {
  const w = structuredClone(workshop);
  w.part.push(item('hot', { ...sensor, needs: 5, volts: [5, 5], solder: undefined }),
    { ...item('brush'), type: 'Tools' }, { ...item('screw'), type: 'Screws and covers' },
    { ...item('spool'), type: 'Wires and sockets' }, item('ratings', { ...sensor, solder: { ...sensor.solder, ma: 4 } }),
    item('nothing', undefined), item('cell', { solder: { me: 'the cell', power: [3, 4.2] } }),
    item('blank', { ...eye, ways: [] }), { ...item('stock', undefined), count: true, unsure: true },
    { ...item('conflict', sensor), fit: { ...sensor, solder: { ...sensor.solder, gets: [['VCC', 5, 5]] } } });
  w.part.findLast(p => p.id == 'slim').check = [{ title: 'Check pins', say: 'Read the names.' }];
  take(w);
  DESK.push({ of: 'first', name: 'First build', has: [['warm', 3]] });
  const report = (ids = [], method = 'both') => feasibility('Measure heat', ids, method);
  const all = report();
  for (const s of ['Goal: Measure heat', 'Inventory only', 'No circuit data:', 'nothing', 'stock?', 'spool', 'drawings disagree about volts', 'compile']) assert.ok(all.includes(s), s);
  assert.doesNotMatch(all, /hot needs a 5 V main board|Check pins|brush|screw|has no circuit data/);
  const details = report(['slim', 'stock', 'nothing', 'blank', 'cell', 'ratings']);
  for (const s of ['Check pins. Read the names.', 'needs a count', 'details to verify', 'has no circuit data', 'no electrical limits', 'needs a solder plan', '2 mA in one drawing and 4 mA']) assert.ok(details.includes(s), s);
  const wires = report(['spool'], 'solder');
  assert.match(wires, /No known shortage/);
  assert.match(wires, /hookup wire.*current rating is unknown/);
  assert.match(report(['spool'], 'breadboard'), /no breadboard fit/);
  const chosen = report(['slim', 'hot', 'warm', 'warm', 'missing'], 'breadboard');
  for (const s of ['hot needs a 5 V main board', 'needs a higher supply', 'missing has no record', 'warm is short by 1',
    'warm | warm | need 2 | 1 free of 4 (in First build)', 'usbm', 'Choose a breadboard', 'Resolve these gaps']) assert.ok(chosen.includes(s), s);
  assert.doesNotMatch(chosen, /Solder, permanent|nothing has no circuit|needs a count/);
  assert.match(report(['warm'], 'breadboard'), /Choose a main board/);
  assert.match(report(['slim', 'bread', 'warm'], 'breadboard'), /No known shortage/);
  assert.match(report(['bread'], 'solder'), /bread has no solder fit/);
  assert.match(report(['slim'], 'solder'), /No free board for solder/);
  assert.doesNotMatch(report(['slim'], 'solder'), /Breadboard, USB/);
  assert.match(checkOne({ id: 'test', name: 'Test', board: 'slim', stages: [{ name: 'Try' }], code: code('pinMode(SIG, INPUT);'),
    with: { x: { part: 'hot', legs: { OUT: 'SIG', VCC: '5V', GND: 'GND' } } } }).wrong.join(), /requires a 5 V main board/);
  take(workshop);
});

test('one supply fact works in either drawing and a solder-only part uses the same signal limits', () => {
  const fresh = structuredClone(workshop);
  const { legs, ways } = sensor;
  const single = { solder: { ...sensor.solder, me: 'the probe' }, io: 3.6, gives: ['OUT'], needs: 3.3, hears: 2, sends: 3.2, both: [] };
  assert.deepEqual(wrongFit('single', single), []);
  fresh.part.push(item('single', single), item('supply', { ...sensor, solder: { legs } }), item('load', { ...sensor, volts: undefined, ways: undefined }),
    item('alias', { like: 'warm' }), item('mixed', { ...sensor, ways: [{ ...ways[0], to: 'Gnd' }], legs: legs.map(l => l[0] == 'GND' ? ['Gnd', 2, 0] : l), solder: undefined }));
  take(fresh);
  for (const k of ['io', 'gives', 'needs', 'hears', 'sends', 'both']) assert.deepEqual(PADS.single[k], single[k]);
  assert.equal(FIT.single, undefined);
  assert.deepEqual(PADS.supply.gets, [['VCC', 3, 3.6]]);
  assert.equal(PADS.supply.ma, 2);
  assert.deepEqual(FIT.load.volts, [3, 3.6]);
  assert.deepEqual(FIT.load.ways, ways);
  assert.deepEqual(PADS.alias.gets, PADS.warm.gets);
  assert.equal(offPadsOf('mixed').returnLeg, 'Gnd');
  assert.equal(offPadsOf('mixed').ma, 2);
  take(workshop);
});

test('record conflicts are specific to the part and stay visible next to the program', () => {
  const f = structuredClone(board);
  f.board.groups = [{ pins: ['D1', 'D2'], out: 25 }];
  f.solder.pin.groups = [{ out: 25, pins: ['D2', 'D1'] }];
  assert.deepEqual(wrongFit('slim', f), []);
  f.solder.pin.groups[0].out = 30;
  assert.match(wrongFit('slim', f).join(), /pin groups/);
  const changed = { ...sensor, free: ['OUT'], solder: { ...sensor.solder, free: ['VCC'] } };
  assert.match(wrongFit('warm', changed).join(), /free/);
  const rows = projectWarnings([{ id: 'first', me: 'the probe', f: { conflict: 'Check its pins.' } },
    { id: 'second', f: sensor }], 'void setup(){}', 'main');
  assert.deepEqual(rows[0], ['stop', 'Check the record of the probe', 'Check its pins.', ['first']]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1][3], ['main']);
  assert.deepEqual(projectWarnings([{ id: 'second', f: sensor }], '', 'main'), []);
  for (const paths of [[{ press: 1 }, { gate: 1 }], [{ ma: 1 }], []]) assert.equal(applies('switch', [{ f: { ways: paths } }], ''), false);
  for (const paths of [[{ ma: 2 }, { press: 1 }], [{ at: 'left' }]]) assert.equal(applies('switch', [{ f: {} }, { f: { ways: paths } }], ''), true);
  assert.deepEqual(wrongFit('warm', { ...sensor, checks: [['check', 'A switch', 'Check its wires.', 0, 'switch']] }), []);
  assert.match(wrongFit('warm', { ...sensor, checks: [['check', 'A switch', 'Check its wires.', 0, 'unknown']] }).join(), /checks must/);
  take(workshop);
});

test('the same limits apply to old drawings, holders, unused legs and multiple power inputs', () => {
  const volts = n => n == '3V3' ? 3.3 : 5;
  const f = structuredClone(FIT.slim), s = { legs: board.legs, supply: { '3V3': {}, '5V': {} } };
  reconcile(f, s, volts);
  assert.equal(s.conflict, undefined);
  assert.equal(s.supply['3V3'].volts, 3.3);
  assert.equal(s.supply['5V'].volts, 5);
  assert.equal(s.supply['5V'].spare, undefined);
  assert.equal(s.pin.volts, 3.3);
  assert.equal(s.pin.all, 200);
  assert.equal(s.pin.most, 3.6);
  assert.equal(s.pin.ma, 20);
  assert.deepEqual(s.pin.measure, f.can.measure);
  assert.equal(s.pin.reads, undefined);
  assert.deepEqual(s.pin.num, board.board.num);
  s.supply['3V3'].volts = 5;
  reconcile(f, s, volts);
  assert.match(s.conflict, /3V3 volts/);
  const holder = { volts: [2, 3], charge: 3, chargeMa: 20 }, legs = sensor.legs;
  for (const [k, v] of Object.entries({ volts: [2, 4], charge: 4, chargeMa: 25 })) {
    const a = { legs, holder }, b = { legs, holder: { ...holder, [k]: v } };
    reconcile(a, b, volts);
    assert.ok(a.conflict.includes('holder.' + k));
    assert.equal(a.conflict, b.conflict);
  }
  const paths = [{ from: 'VCC', to: 'GND', ma: 2 }, { from: 'OUT', to: 'GND', ma: 3 }];
  for (const flip of [true, false]) {
    const a = { legs, holder, free: ['OUT'], ways: paths }, b = { legs };
    reconcile(flip ? a : b, flip ? b : a, volts);
    assert.deepEqual(b.ways, paths);
    assert.deepEqual(b.free, ['OUT']);
    assert.deepEqual(b.holder, holder);
    assert.equal(a.conflict, undefined);
    assert.equal(a.limitCheck, undefined);
  }
  const gets = [['OUT', 3, 3.6], ['VCC', 3, 3.6]];
  for (const [changes, fault] of [[{}, null], [{ ma: 4 }, /current/], [{ gets: gets.slice(0, 1) }, /power legs/],
    [{ ways: [paths[0], paths[0]] }, /ways/], [{ ways: [{ from: 'VCC', to: 'GND' }, paths[1]] }, /ways/]]) {
    const a = { legs, ways: paths }, b = { legs, ways: [...paths].reverse(), gets, ma: 5, ...changes };
    reconcile(a, b, volts);
    if (fault) assert.match(a.conflict, fault);
    else assert.equal(a.conflict, undefined);
    if (!fault) assert.equal(a.volts, undefined);
    assert.equal(a.limitCheck, undefined);
    assert.deepEqual(a.ways, paths);
  }
  const a = { legs, ways: [paths[0], { from: 'OUT', to: 'GND', ohm: 10 }] }, b = { legs, gets: gets.slice(1), ma: 4 };
  reconcile(a, b, volts);
  assert.equal(a.ways[1].ma, undefined);
  assert.equal(a.ways[1].ohm, 10);
  assert.equal(a.ways[0].ma, 4);
  assert.equal(a.conflict, undefined);
  assert.equal(b.limitCheck, a.limitCheck);
  const flex = { legs: [['L', 0, 0], ['R', 'n', 0]] };
  reconcile(flex, { legs: [['L', 0, 0], ['R', 4, 0]] }, volts);
  assert.equal(flex.conflict, undefined);
});

test('an explicit signal limit still applies when the supply is wrong', () => {
  const input = 'pinMode(SIG, INPUT);';
  const far = { part: 'far', legs: { VCC: '5V', GND: 'GND', Trig: 'GND', Echo: 'SIG' } };
  compare({ far }, input, /Too many volts for pin/, 'D1', [/pin can give/]);
  const w = structuredClone(workshop);
  w.part.push(item('explicit', { ...sensor, sends: 5 }));
  take(w);
  const over = { part: 'explicit', legs: { VCC: '5V', OUT: 'SIG', GND: 'GND' } };
  const all = [{ id: 'ctrl', part: 'slim', f: PADS.slim, legs: { GND: 'GND', '5V': '5V', D1: 'SIG' } },
    { ...over, id: 'o', me: 'the probe', f: PADS.explicit }];
  const cast = { ctrl: all[0], o: all[1] };
  const rows = solderElectric({ all, cast, program: code(input), netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]], legSay: k => k });
  assert.equal(rows.filter(r => r[0] == 'stop').length, 2);
  assert.ok(rows.some(r => r[1].includes('does not fit 5 V')));
  assert.ok(rows.some(r => r[1].includes('D1') && r[3].includes('ctrl.D1')));
  take(workshop);
});

test('pin declarations, comments and measuring pins are checked before layout', () => {
  const fresh = structuredClone(workshop);
  fresh.part.push(item('plate', { solder: { board: { cols: 18, rows: 14, size: [52, 42], posts: [], most: 3 } } }));
  take(fresh);
  const probe = { part: 'warm', legs: { VCC: '3V3', GND: 'GND', OUT: 'SIG' } };
  const bread = body => wrongData({ board: 'slim', name: 'Probe', stages: [{ name: 'Read' }], with: { probe }, code: code(body) });
  const solder = (body, pin = 'D1', program = code(body)) => wrongSolder({ board: 'plate', name: 'Probe',
    with: { probe, main: { part: 'slim', legs: { GND: 'GND', '3V3': '3V3', [pin]: 'SIG' } } },
    nets: { '3V3': { job: 'power' } }, stages: [{ name: 'Read', try: [{ t: 'Try', b: 'Read it.' }] }],
    solder: [{ on: ['main'] }, { on: ['probe'] }], code: program });
  for (const check of [bread, solder]) {
    assert.deepEqual(check('pinMode(SIG, INPUT); /* analogRead(2); */'), []);
    assert.deepEqual(check('pinMode(LED_BUILTIN, OUTPUT);'), []);
    assert.match(check('const byte LOST = 3; pinMode(LOST, INPUT);').join(), /no leg/);
  }
  for (const op of ['analogRead', 'digitalRead', 'noTone', 'tone', 'pulseIn', 'shiftOut', 'attach', 'analogWrite', 'digitalWrite', 'pinMode', 'attachInterrupt'])
    assert.match(bread(op + ' ( 2 );').join(), /pin number/);
  assert.match(bread('analogRead(A1);').join(), /pin number/);
  for (const literal of ['15', 'A12', '5']) {
    const list = 'const byte pins[] = {' + literal + '}; digitalRead(pins[0]);';
    assert.match(bread(list).join(), /pin number/);
    assert.match(solder(list).join(), /no leg/);
  }
  for (const name of ['X12', 'A12B']) for (const check of [bread, solder])
    assert.match(check('const byte ' + name + ' = 3; digitalRead(' + name + ');').join(), /no leg/);
  assert.deepEqual(solder('', 'D1', 'void setup() { digitalRead(1); } void loop() {}'), []);
  assert.match(solder('analogRead(SIG);').join(), /D1 cannot do the job measure/);
  assert.deepEqual(solder('', 'A0', code('analogRead(SIG);').replace('= 1;', '= A0;')), []);
  assert.match(solder('pinMode(SIG, INPUT);', 'D3').join(), /code sets SIG to 1/);
  assert.deepEqual(solder('digitalRead(findPin());'), []);
  for (const check of [bread, solder]) {
    assert.match(check('const byte EXTRA{7}; const byte list[] = {SIG, EXTRA}; for (byte p : list) digitalRead(p);').join(), /no leg.*EXTRA/);
    assert.deepEqual(check('const int list[] = {SIG}; for (int i = 0; i < 1; ++i) digitalRead(list[i]);'), []);
    const grid = 'const byte LOST = 8; const byte GRID[][2] = {{LOST, SIG}, {SIG, SIG}};';
    assert.deepEqual(check(grid + ' digitalRead(GRID[0][1]);'), []);
    assert.match(check(grid + ' digitalRead(GRID[0][0]);').join(), /no leg.*LOST/);
    assert.match(check(grid + ' for (byte i = 0; i < 2; i++) digitalRead(GRID[i][0]);').join(), /no leg.*LOST/);
  }
  for (const decl of ['enum Pins { SIG = 8 };', 'constexpr byte SIG{8};', 'const byte SIG = 0x08;'])
    assert.match(solder('', 'D1', decl + ' void setup() { digitalRead(SIG); } void loop() {}').join(), /code sets SIG to 8/);
  take(workshop);
});

test('bus checks use the physical endpoints, variant and program, not a label alone', () => {
  const check = (legs, program) => busFaults([{ id: 'unit', legs }], undefined, {}, program);
  for (const [leg, net] of [['SDA', 'SCL'], ['SCK', 'MOSI'], ['MOSI', 'MISO'], ['CS', 'SCLK'], ['CIPO', 'SDA']]) {
    assert.equal(check({ [leg]: net })[0][0], 'check');
    assert.equal(busFaults([{ id: 'a', legs: { [leg]: 'JOIN' } }, { id: 'b', legs: { [net]: 'JOIN' } }])[0][0], 'stop');
  }
  assert.deepEqual(check({ SCK: 'SCLK', SDI: 'MOSI', SDO: 'MISO' }), []);
  assert.deepEqual(check({ SDA: 'MOSI', SCL: 'SCK', CS: 'SELECT' }), []);
  const sw = { SDA: 'SCK', SCL: 'MOSI', CS: 'SELECT' };
  assert.deepEqual(check(sw).map(r => r[0]), ['check', 'check']);
  assert.deepEqual(check(sw, 'const int MOSI = 1, SCK = 2; pinMode(MOSI, OUTPUT); pinMode(SCK, OUTPUT);').map(r => r[0]), ['stop', 'stop']);
  const parts = [{ id: 'main', legs: { D1: 'SDA', D2: 'SCL' } }, { id: 'unit', legs: { SCL: 'SCL', SDA: 'SDA', CS: 'KEY' } }];
  const board = { id: 'main', bus: { MOSI: 'D1', SCK: 'D2' } };
  assert.deepEqual(busFaults(parts, undefined, board), []);
  assert.equal(busFaults(parts, (o, k) => k == 'D1' ? 'SCL' : k == 'D2' ? 'SDA' : o.legs[k], board)[0][0], 'stop');
  for (const data of ['MOSI', 'DIN', 'SDI']) for (const name of ['CS', 'SS', 'SDA', 'GO']) {
    const [row] = check({ SDA: name, [data]: 'MOSI', SCK: 'SCK', MISO: 'MISO' });
    assert.equal(row[0], 'check');
    assert.doesNotMatch(row[2], /Connect SDA/);
  }
  for (const n of ['GND', '3V3', '5V']) assert.deepEqual(check({ SCK: n, CS: n }), []);
  assert.equal(check({ SDA: 'BUS', SCL: 'BUS' })[0][0], 'stop');
});

test('a ground leg on power and an internal failure give different refusals', () => {
  const d = { id: 'test', board: 'slim', name: 'Probe', stages: [{ name: 'Read' }],
    with: { probe: { part: 'warm', legs: { VCC: '3V3', GND: '3V3', OUT: 'SIG' } } }, code: code('pinMode(SIG, INPUT);') };
  assert.match(checkOne(d).wrong.join(), /Stop.*No part connects to ground.*probe.GND goes to 3V3/);
  const fault = checkOne({ ...d, get board() { throw Error('private detail'); } }).wrong.join();
  assert.match(fault, /internal error.*no verdict.*Do not build/);
  assert.doesNotMatch(fault, /private detail|Stop|layout/);
});

test('one drawing cannot lose a group limit, change board type or hide ambiguous current paths', () => {
  const groups = [{ pins: ['D1', 'D2'], out: 12 }];
  for (const fromBoard of [false, true]) {
    const f = structuredClone(FIT.slim), s = structuredClone(board.solder);
    delete f.groups;
    (fromBoard ? f : s.pin).groups = groups;
    reconcile(f, s, n => n == '3V3' ? 3.3 : 5);
    assert.deepEqual(f.groups, groups);
    assert.deepEqual(s.pin.groups, groups);
    assert.equal(f.conflict, undefined);
  }
  const legs = sensor.legs, v = { from: 'VCC', to: 'GND', ma: 2 }, other = { from: 'OUT', to: 'GND', ma: 3 };
  const conflict = (a, b) => {
    const f = { legs, ...a }, s = { legs, ...b };
    reconcile(f, s);
    assert.equal(f.conflict, s.conflict);
    return f.conflict;
  };
  assert.match(conflict({ mark: 'U' }, {}), /main board/);
  assert.match(conflict({}, { supply: { VCC: {} } }), /main board/);
  assert.match(conflict({ ways: [v, v] }, { ways: [v, { ...v, ma: 3 }] }), /ways/);
  assert.match(conflict({ ways: [v, other] }, { ways: [v, { from: 'OUT', to: 'GND' }] }), /ways/);
  assert.match(conflict({ ways: [v] }, { gets: [['VCC', 3, 4], ['OUT', 3, 4]], ma: 2 }), /power legs/);
  const f = { legs, ways: [v, other] }, s = { legs, ways: [{ ...other, ma: 7 }, { ...v, ma: 4 }] };
  reconcile(f, s);
  assert.equal(f.conflict, undefined);
  assert.deepEqual(f.ways.map(w => w.ma), [4, 7]);
  assert.deepEqual(s.ways, f.ways);
  assert.equal(s.gets, undefined);
});

test('a signal can be below its absolute limit but too high for the actual supply', () => {
  const w = structuredClone(workshop);
  // With 3.3 V on VCC and 0.2 V headroom, 3.5 V is the limit even though the input can take 5 V.
  w.part.push(item('receive', { ...sensor, io: 5, gives: [], solder: { ...sensor.solder, over: .2 } }));
  take(w);
  try {
    const probe = n => ({ part: 'receive', legs: { VCC: '3V3', OUT: n, GND: 'GND' } });
    compare({ probe: probe('5V') }, '', /gets too much at OUT/);
    compare({ probe: probe('SIG') }, 'pinMode(SIG, OUTPUT);');
  } finally { take(workshop); }
});

test('the names and directions of current paths must agree even with missing limits', () => {
  const legs = sensor.legs, path = { from: 'VCC', to: 'GND', ma: 2 };
  const f = { pin: { VCC: [], GND: [] } };
  reconcile(f, { legs });
  assert.match(f.conflict, /leg names/);
  for (const to of ['GND2', 'AGND']) {
    const s = { legs };
    reconcile({ legs, volts: [3, 4], ways: [{ ...path, to }] }, s);
    assert.equal(s.gets, undefined);
  }
  const mixed = { legs, volts: [3, 4], ways: [path, { ...path, from: 'OUT' }] }, s = { legs };
  reconcile(mixed, s);
  assert.equal(s.gets, undefined);
  const a = { legs, ways: [path, { from: 'OUT', to: 'GND', ohm: 330 }] };
  reconcile(a, { legs, ways: [{ ...path, ma: 4 }, a.ways[1]] });
  assert.equal(a.conflict, undefined);
  assert.equal(a.ways[0].ma, 4);
  const b = { legs, ways: [path, { from: 'OUT', to: 'GND' }] };
  reconcile(b, { legs, ways: [path, { from: 'OUT', to: 'GND', ma: 3 }] });
  assert.match(b.conflict, /ways/);
  const main = structuredClone(FIT.slim), second = structuredClone(board.solder);
  delete main.pinMax;
  reconcile(main, second, n => n == '3V3' ? 3.3 : 5);
  assert.equal(main.pinMax, 20);
});

test('a solder-only load counts toward USB and supply limits without counting its current twice', () => {
  const main = { id: 'ctrl', part: 'slim', me: 'the board', f: PADS.slim, legs: { GND: 'GND', '3V3': 'POWER' } };
  const run = (ma, ways) => {
    const load = { id: 'load', me: 'the load', f: { legs: [['VCC'], ['GND']], gets: [['VCC', 3, 3.6]], ma, ways },
      legs: { VCC: 'POWER', GND: 'GND' } };
    const cast = { ctrl: main, load };
    return solderElectric({ all: Object.values(cast), cast, program: code(''), netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]], legSay: k => k })
      .filter(c => c[0] == 'stop').map(c => c[1]);
  };
  // The board takes 100 mA of 500 mA USB and can give 300 mA at 3.3 V.
  assert.ok(run(401).includes('Everything together needs too much'));
  assert.ok(run(301).some(t => t.includes('is not enough')));
  assert.deepEqual(run(250, [{ from: 'VCC', to: 'GND', one: 1, ma: 250 }]), []);
});

test('a device that needs a higher input level stops even at its rated supply', () => {
  const w = structuredClone(workshop);
  w.part.push(item('deaf', { ...sensor, hears: 3.5, gives: [] }));
  take(w);
  try {
    compare({ probe: { part: 'deaf', legs: { VCC: '3V3', OUT: 'SIG', GND: 'GND' } } }, 'pinMode(SIG, OUTPUT);', /does not notice 3.3 V/);
  } finally { take(workshop); }
});

test('saved plans retain both the project Stop and a new record conflict before ordinary checks', () => {
  const plan = JSON.parse(readFileSync(new URL('./more-boards.plans.json', import.meta.url)))['LIGHT slim'];
  const data = { ...LIGHT, checks: [['stop', 'Check the plug', 'This plug has the wrong contacts.', ['push']]] };
  const w = structuredClone(workshop);
  const main = w.part.findLast(p => p.id == 'slim');
  main.fit.solder.pin.volts = 5;
  take(w);
  try {
    const rows = make(data, plan, data.code).checks();
    assert.deepEqual(rows.slice(0, 2).map(c => c[0]), ['stop', 'stop']);
    assert.ok(rows.some(c => c[0] == 'stop' && c[2].includes('pin volts')));
    assert.ok(rows.some(c => c[0] == 'stop' && c[1] == 'Check the plug'));
    assert.ok(rows.some(c => c[0] == 'check' && c[1] == 'Check the program'));
  } finally { take(workshop); }
});

test('a holder that charges a disposable cell always stops, including without a program', () => {
  const host = { id: 'host', me: 'the holder', f: { holder: { charge: 3 } } };
  const cell = { id: 'cell', in: 'host', me: 'the cell', f: { power: [2.5, 3], recharge: false } };
  const rows = solderElectric({ all: [host, cell], cast: { host, cell } });
  assert.ok(rows.some(c => c[0] == 'stop' && c[1] == 'The cell cannot be charged'));
});

test('the solder check uses the actual bus pin, ground and required legs, even on an old board', () => {
  const read = (legs, extra = {}, program = '', f = PADS.slim) => {
    const ctrl = { id: 'ctrl', part: 'slim', me: 'the board', f, legs };
    const cast = { ctrl, ...extra };
    return solderElectric({ all: Object.values(cast), cast, program, netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]], legSay: k => k })
      .filter(c => c[0] == 'stop').map(c => c[1] + ' ' + c[2]).join(' ');
  };
  const reader = { id: 'reader', me: 'the reader', f: { legs: [['SCL'], ['GND']] }, legs: { SCL: 'BUS', GND: 'GND' } };
  assert.match(read({ D20: 'BUS', GND: 'GND' }, { reader }), /reader.SCL is on BUS/);
  assert.match(read({ D20: 'SDA' }), /leg without a wire.*ctrl.GND/);
  assert.match(read({ GND2: 'GND' }, {}, '', { ...PADS.slim, free: [] }), /leg without a wire.*ctrl.D1/);
  const press = { id: 'key', f: offPadsOf('push'), me: 'the key', legs: { x: 'SIG', y: 'GND' } };
  assert.match(read({ D1: 'SIG', GND2: 'GND' }, { key: press }, code('pinMode(SIG, OUTPUT);'), { ...PADS.slim, pin: undefined }), /sends into a power wire/);
  const load = { id: 'unit', me: 'the reader', f: { ...PADS.warm, io: 5, over: .2, gives: [] }, legs: { VCC: 'SUPPLY', GND: 'GND', OUT: 'HIGH' } };
  assert.match(read({ '3V3': 'SUPPLY', '5V': 'HIGH', GND: 'GND' }, { unit: load }), /gets too much at OUT/);
});

test('a supply on a signal needs a known current within the pin limit', () => {
  const w = structuredClone(workshop), legs = [['VCC', 0, 0], ['GND', 1, 0]], volts = [3, 3.6];
  for (const ma of [undefined, 2, 25]) {
    const ways = ma ? [{ from: 'VCC', to: 'GND', one: 1, ma }] : [];
    w.part.push(item('load' + ma, { me: 'the load', legs, volts, ways, solder: { me: 'the load', legs, gets: [['VCC', ...volts]], ma } }));
  }
  const reader = structuredClone(sensor);
  reader.volts = [3, 5];
  reader.solder.gets = [['VCC', 3, 5]];
  w.part.push(item('reader', reader));
  w.part.push(item('plain', { me: 'the probe', legs: [['a', 0, 0], ['b', 1, 0]], volts, ways: [] }));
  take(w);
  try {
    const drive = 'pinMode(SIG, OUTPUT); digitalWrite(SIG, HIGH);';
    const load = (ma, VCC = 'SIG') => ({ part: 'load' + ma, legs: { GND: 'GND', VCC } });
    compare({ load: load() }, drive, /needs a power pin/);
    compare({ load: { part: 'plain', legs: { a: 'SIG', b: 'GND' } } }, drive, /needs a power pin/);
    compare({ load: load(2) }, drive);
    compare({ load: { part: 'reader', legs: { VCC: 'SIG', GND: 'GND', OUT: 'SECOND' } } },
      drive + ' pinMode(SECOND, INPUT);', null, 'D1', [], true);
    compare({ load: load(25) }, drive, /more than a pin/);
    compare({ load: load(undefined, '3V3') }, drive, null, 'D1', [/no numbers/]);
  } finally { take(workshop); }
});

test('10 Ω passes 130 mA through a 2 V light on 3.3 V, even through a list or unknown call', () => {
  const w = structuredClone(workshop);
  w.part.push(item('ten', { ohm: 10 }));
  take(w);
  try {
    const circuit = part => ({ lamp: { part: 'lamp', legs: { plus: 'L', minus: 'GND' } },
      r: { part, legs: { 1: 'SIG', 2: 'L' } } });
    for (const body of ['pinMode(SIG, OUTPUT);', 'const byte P[] = { SIG }; for (auto p : P) pinMode(p, OUTPUT);'])
      compare(circuit('ten'), body, /Too much goes through/);
    compare(circuit('ten'), 'library.use(SIG);', /cannot read from the program/);
    compare(circuit('ten'), 'digitalWrite(pickPin(), HIGH);', /cannot read from the program/);
    compare(circuit('r300'), 'library.use(SIG);');
  } finally { take(workshop); }
});

test('use the current path to the supply and exclude unused legs and data outputs', () => {
  const probe = (nets, extra) => supplyFaults([{ id: 'x', me: 'the load', f: { legs: Object.keys(nets).map(l => [l]), volts: [2, 4], ...extra } }],
    (_, l) => nets[l], n => n == 'pin');
  const named = { VDD: 'pin', VCC: 'rail', G: 'GND' };
  const cases = [
    [named, {}], [named, { gets: [['VDD', 2, 4], ['VCC', 2, 4]] }],
    [named, { ways: [{ from: 'VCC', to: 'G', ma: 3 }, { from: 'VDD', to: 'G', ohm: 1000 }] }],
    [{ a: 'pin', b: 'GND', c: undefined }, {}],
    [{ a: 'pin', b: 'GND', c: 'other' }, { gives: ['c'] }],
  ];
  for (const [legs, facts] of cases) {
    const [row] = probe(legs, facts);
    assert.equal(row[0], 'stop');
    assert.deepEqual(row[3], ['x']);
    assert.match(row[2], /maximum current in mA/);
  }
  assert.deepEqual(probe(named, { ma: 2 }), []);
  assert.deepEqual(probe(named, { gives: ['VDD'] }), []);
  assert.deepEqual(probe({ a: 'pin', b: 'GND', c: 'rail' }, {}), []);
  assert.deepEqual(probe({ a: 'pin', b: 'GND' }, { ways: [{ from: 'a', to: 'b', ma: 5 }] }), []);
  assert.deepEqual(probe({ a: 'pin', b: 'GND' }, { volts: undefined }), []);
});

test('bus roles ignore fixed pins with arbitrary names and require both program uses for a swap', () => {
  const part = legs => ({ id: 'panel', legs });
  const main = { id: 'base', f: { supply: { P: {} }, gndPins: ['G'] }, legs: { P: 'HIGH', G: 'LOW' } };
  for (const n of ['HIGH', 'LOW', '12V', '12V5']) assert.deepEqual(busFaults([main, part({ SCK: n, CS: n })], undefined, { id: 'base' }), []);
  for (const n of ['X12V', '12VX', 'bus']) assert.equal(busFaults([part({ SCK: n, CS: n })])[0][0], 'stop');
  const code = 'const int MOSI = 1, SCK = 2; pinMode(MOSI, OUTPUT);';
  const read = (legs, program = code) => busFaults([part(legs)], undefined, {}, program);
  const pair = { SDA: 'SCK', SCL: 'MOSI' };
  for (const legs of [pair, { SDA: 'SCK', CS: 'MOSI' }, { SDA: 'SCK', SCL: 'CS' }]) {
    const rows = read(legs);
    assert.deepEqual(rows.map(r => r[0]), ['check', 'check']);
    for (const r of rows) assert.deepEqual(r[3], ['panel']);
  }
  const both = code + ' pinMode(SCK, OUTPUT);';
  for (const legs of [{ SDA: 'SCK', CS: 'MOSI' }, { SDA: 'SCK', SCL: 'CS' }]) assert.equal(read(legs, both).some(r => r[0] == 'stop'), false);
  for (const leg of ['SDI', 'DIN']) assert.equal(read({ SCK: 'CLOCK', [leg]: 'X', CS: 'X' })[0][0], 'stop');
  for (const leg of ['XDIN', 'DINX']) assert.equal(read({ SDA: 'X', [leg]: 'Y', SCK: 'X' })[0][0], 'stop');
  for (const leg of ['XSDA', 'SDAX']) assert.deepEqual(read({ [leg]: 'X', DIN: 'Y', SCK: 'X' }), []);
});

test('a switched supply must have an output, a voltage and a return path', () => {
  const run = (mode, source, ma, ways, voltage = 3.3) => {
    const f = { ...PADS.slim, pin: { ...PADS.slim.pin, volts: voltage } };
    const ctrl = { id: 'ctrl', part: 'slim', me: 'the board', f, legs: { GND: 'GND', D1: 'SIG', '5V': 'HOT' } };
    const load = { id: 'load', me: 'the load', f: { legs: [['VCC'], ['GND']], gets: [['VCC', 3, 3.6]], ma, ways },
      legs: { VCC: source, GND: 'GND' } };
    const cast = { ctrl, load };
    return solderElectric({ all: Object.values(cast), cast, program: code(mode), netOf: k => cast[k.split('.')[0]].legs[k.split('.')[1]], legSay: k => k })
      .filter(c => c[0] == 'stop').map(c => c[1]).join();
  };
  const out = 'pinMode(SIG, OUTPUT);';
  assert.match(run('pinMode(SIG, INPUT);', 'SIG', 2), /no power/);
  assert.match(run(out, 'SIG', 2, [], 0), /no power/);
  assert.match(run(out, 'HOT', 2), /does not fit|too much/);
  assert.match(run(out, 'SIG', 0), /needs a power pin/);
  assert.match(run(out, 'SIG', 21, [{ from: 'VCC', to: 'GND', ohm: 10000 }]), /more than a pin/);
  assert.equal(run(out, 'SIG', 10, [{ from: 'VCC', to: 'GND', ma: 10 }, { from: 'VCC', to: 'GND', ohm: 10000 }]), '');
});

test('a power rail, a shared wire and a signal are different sources', () => {
  const board = { ...FIT.slim, bus: { BUS: 'D2' } };
  const f = { me: 'the sensor', volts: [3, 3.6], legs: [['VCC'], ['GND']] };
  const check = (VCC, pin = {}, program = '') => {
    const load = { id: 'load', me: f.me, f, legs: { VCC, GND: 'GND' } };
    const rows = electric({ data: { board: 'slim' }, main: { f: board }, cast: { load }, plan: { pin }, program, wires: () => [], loose: {}, LEG: {}, wiresOf: () => [] });
    return rows.some(r => r[1].includes('needs a power pin'));
  };
  assert.equal(check('SIG', { SIG: 'U.D1' }), true);
  assert.equal(check('SIG', {}, code('')), true);
  assert.equal(check('BUS'), true);
  assert.equal(check('3V3', { '3V3': 'U.3V3' }), false);
  assert.equal(check('LINK'), false);
});
