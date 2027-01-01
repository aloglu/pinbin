// Test the instructions apart from the search. Each drawing below is made by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { take } from '../../pinbin/static/js/records.js';
import { takeFits } from '../../pinbin/static/js/engine/fit.js';
import { makeSolder, planCables, solderCast } from '../../pinbin/static/js/engine/solder-project.js';
import { make } from '../../pinbin/static/js/engine/project.js';
import { feedNets, projectStep, withExtraSteps } from '../../pinbin/static/js/engine/steps.js';
import { parts, HEAT } from './more-boards.mjs';

const steps = pr => pr.steps().flatMap(([, list]) => list);
const part = (id, solder) => ({ id, rev: 1, name: id, type: 'Boards', owned: 4, fit: { solder } });
const legs = (...names) => names.map((n, i) => [n, i, 0]);
const at = (x, y) => ({ x, y, turn: 0, span: 0 });
const create = (contact = 'socket', reverse = false, extra = false, seat = false, ground = ['RT']) => {
  take({ version: 1, part: [
    part('base', { board: { cols: 12, rows: 9, size: [36, 28], most: 3, posts: [] } }),
    part('control', { contact, me: 'the control', legs: legs('D1', 'RT', 'D2', 'V', 'GND', 'IN'), gets: [['IN', 4, 5]], ...(ground && { gndPins: ground }),
      supply: { V: { volts: 3 } }, pin: { volts: 3, ma: 20 } }),
    part('reader', { contact: 'pad', me: 'the reader', legs: legs('P', 'OUT', 'GND'), gets: [['P', 2, 4]], ma: 2, seat }),
    part('pins', { contact: 'pin', me: 'the sensor', legs: legs('P', 'OUT', 'GND'), gets: [['P', 2, 4]], ma: 2 }),
    { id: 'mf', rev: 1, name: 'Pin and socket', type: 'Wires and sockets', owned: 4, fit: { amps: 1 } },
    { id: 'ff', rev: 1, name: 'Two sockets', type: 'Wires and sockets', owned: 4, fit: { amps: 1 } },
    part('row', { me: 'the short row', row: 6, contact: 'socket' }),
  ], buy: [], project: [], build: [], draft: [] });
  takeFits();
  const data = { id: 'sample', name: 'Read on demand', board: 'base', with: {
    input: { part: 'reader', legs: { P: 'RUN', OUT: 'DATA', GND: 'GND' } },
    main: { part: 'control', beside: true, legs: { RT: 'GND', D1: 'RUN', D2: 'DATA' } },
  }, solder: [{ on: ['input'] }], stages: [{ name: 'First try', try: [{ t: 'Power on', b: 'Plug in USB.' }] }] };
  const place = { input: at(3, 4), main: { off: [-52, 2] } };
  if (seat) {
    data.with.strip = { part: 'row', n: 3, under: 'input' };
    data.solder = [{ on: ['strip'] }];
    place.strip = at(3, 4);
  }
  const cable = (net, x, y) => {
    const a = 'main.' + x, b = 'input.' + y;
    return { net, a: reverse ? b : a, b: reverse ? a : b };
  };
  const cables = [cable('RUN', 'D1', 'P'), cable('DATA', 'D2', 'OUT'), cable('GND', 'RT', 'GND')];
  if (extra) {
    data.with.second = { part: 'reader', legs: { GND: 'GND' } };
    data.solder.push({ on: ['second'] });
    place.second = at(2, 7);
    cables.push({ net: 'GND', a: 'main.RT', b: 'second.GND' });
  }
  return makeSolder(data, { place, wires: { all: [] }, cables: { all: cables } });
};

for (const [contact, end, prep] of [['pin', 'socket', 'onto'], ['socket', 'pin', 'into the socket for']]) for (const reverse of [false, true])
  test(`the bare end comes first, with a ${contact} on the ${reverse ? 'second' : 'first'} part`, () => {
    const pr = create(contact, reverse), list = steps(pr);
    const cables = list.filter(s => s.wire);
    assert.equal(cables.length, 3);
    assert.ok(cables.every(s => s.under === false && !('board' in s) && s.on.length == 1 && s.on[0] == s.wire));
    assert.ok(pr.wires().every(w => w.plugEnd == end && w.plug == (reverse ? w.b : w.a)));
    for (const [i, leg, pin] of [[0, 'GND', 'RT'], [1, 'OUT', 'D2'], [2, 'P', 'D1']]) {
      const s = cables[i];
      // The agent receives b. Steps on the page use why.
      for (const text of [s.b, s.why]) {
        assert.ok(text.startsWith(`Keep all power unplugged. Take a wire with a ${end} at one end and a bare end. Solder the bare end to the joint behind ${leg} of the reader as seen from the front. Let the joint cool. Push the ${end} end ${prep} ${pin} of the control.`), text);
      }
    }
    const checks = pr.checks().filter(c => c[1] == 'Wire mixes a plug and a bare end');
    assert.equal(checks.length, 3);
    assert.ok(checks.every(c => c[0] == 'check' && c[3].length == 1 && list.some(s => s.wire == c[3][0])));
    assert.ok(checks.every(c => c[2].includes(`a ${end} end`) && c[2].includes('Parts does not count')));
    const test = list.find(s => s.t == 'Switched power at D1 and ground');
    assert.deepEqual(test.pts, ['main.D1', 'main.RT']);
    assert.ok(test.b.includes('D1 of the control') && test.b.includes('RT of the control'));
    assert.ok(test.b.startsWith('Keep power off. Leave the plugs in place.') && !test.under);
    assert.deepEqual(list.filter(s => s.t.endsWith('and ground')).map(s => s.t), [test.t]);
    assert.deepEqual(test.res.map(r => r[1]), ['ok', 'ok', 'stop', 'stop']);
    assert.ok(list.indexOf(test) > list.indexOf(cables[2]) && list.indexOf(test) < list.findIndex(s => s.t == 'Power on'));
    assert.equal(cables[2].wire, reverse ? 'xs-main.D1' : 'xs-input.P');
    assert.equal(cables[2].t, reverse ? 'Control, D1' : 'Reader, P');
  });

test('one plug cannot hold two wires and two bare ends both need solder', () => {
  const saved = create('pin', false, true), list = steps(saved).filter(s => s.wire);
  assert.match(saved.wrong().join(), /main.RT on GND.*one plug.*header row/);
  const shared = saved.checks().filter(c => c[1] == 'Two jumper wires share one contact');
  assert.equal(shared.length, 1);
  assert.equal(shared[0][0], 'stop');
  assert.match(shared[0][2], /RT of the control on GND has room for only one plug.*Join those pins on the board\.$/);
  assert.equal(list.filter(s => s.b.startsWith('Keep power off. See Checks') && s.why == s.b && /RT of the control/.test(s.b)).length, 2);
  for (const s of steps(create('lead')).filter(s => s.wire)) {
    assert.match(s.b, /Solder one bare end to .*control\. Solder the other to .*reader/);
    assert.doesNotMatch(s.b, /Push/);
  }
});

test('insert a module after the socket test, before power, unless a stage already does this', () => {
  const pr = create('socket', false, false, true), list = steps(pr);
  const s = list.find(s => s.lift?.includes('input'));
  assert.ok(list.indexOf(s) > list.findIndex(x => x.t == 'Pins next to each other'));
  assert.ok(list.indexOf(s) < list.findIndex(x => x.t == 'Power on'));
  assert.match(s.b, /P of the reader with the first hole from the left.*GND of the reader with the first hole from the right/);
  assert.match(s.b, /\. Line up GND/);
  assert.deepEqual(s.pts, ['input.P', 'input.GND']);
  assert.equal(s.t, 'Insert the reader');
  assert.deepEqual(s.on, ['input']);
  assert.equal(s.under, false);
  assert.equal(s.dip, 7.4);
  assert.ok(!('board' in s));
  pr.data.stages.push({ name: 'Later', try: [{ t: 'Other mounting', b: 'Skip.', only: 'other', lift: ['input'] }] });
  assert.ok(steps(pr).some(s => s.t == 'Insert the reader'));
  pr.data.stages[0].try.unshift({ t: 'Fit the reader', b: 'Insert it.', lift: ['input'], on: ['input'] });
  assert.deepEqual(steps(pr).filter(s => s.lift?.includes('input')).map(s => s.t), ['Fit the reader']);
});

test('only a supply input counts, including a named path to ground without a voltage drawing', () => {
  const o = { f: { ways: [{ from: 'plus', to: 'minus', ma: 2 }, { from: 'read', to: 'minus', ma: 1 },
    { from: 'in', to: 'out', ma: 1 }, { from: 'button', to: 'minus', press: 1 }, { from: 'zero', to: 'minus', ma: 0 }], gives: ['read'] } };
  assert.deepEqual([...feedNets([o], (_, leg) => leg == 'minus' ? 'GND' : leg)], ['plus']);
  o.f.gets = [['v', 2, 3], ['minus', 2, 3]];
  assert.deepEqual([...feedNets([o], (_, leg) => leg == 'minus' ? 'GND' : leg)], ['v']);
});

test('a new step cannot take an old mark even if the new step comes first', () => {
  const s = { t: 'Insert the reader' }, old = [{ t: 'Insert the reader' }, { t: 'Insert the reader 2' }];
  const other = { ...s };
  const groups = withExtraSteps([['Steps', [s, ...old, other]]], [s, other]);
  assert.deepEqual(groups[0][1].map(t => t.t), ['Insert the reader 3', 'Insert the reader', 'Insert the reader 2', 'Insert the reader 4']);
});

test('a breadboard checks the switched pin separately from the rail and uses free holes', () => {
  take({ version: 1, part: parts, buy: [], project: [], build: [], draft: [] });
  takeFits();
  const data = structuredClone(HEAT), plan = JSON.parse(readFileSync(new URL('more-boards.plans.json', import.meta.url)))['HEAT slim'];
  data.with.warm.legs.VCC = 'RUN';
  data.code = 'const byte RUN = 6;\n' + data.code.replace('void setup() {', 'void setup() { pinMode(RUN, OUTPUT);');
  plan.pin.RUN = 'U.D6';
  Object.assign(plan.wires.find(w => w.slot == 'warm.VCC'), { net: 'RUN', slot: 'RUN', b: 'j8', pin: 'U.D6' });
  plan.order.unshift('RUN');
  const pr = make(data, plan, data.code), list = steps(pr), used = pr.wires().flatMap(w => [w.a, w.b]);
  const test = list.find(s => s.t == 'Beep test at D6 and ground');
  assert.ok(list.findIndex(s => s.wire == 's-RUN') > list.findIndex(s => s.wire == 's-HEAT'));
  assert.match(test.pts[0], /^[f-j](8|13)$/);
  assert.ok(test.pts.every(k => !used.includes(k) && !Object.values(pr.LEG).includes(k)));
  assert.match(test.b, /Pin D6 supplies power.*Push a test wire into hole .*one meter tip.*the other meter tip.*Remove both test wires/);
  assert.deepEqual(test.on, ['slim']);
  assert.equal(list.filter(s => s.t.includes('and ground')).length, 1);
  const rail = list.find(s => s.t == 'Beep test from + to −');
  assert.deepEqual(rail.on, ['bread']);
  assert.ok(rail.pts[0].startsWith('tp') && rail.pts[1].startsWith('tn'));
  assert.ok(list.indexOf(test) > list.indexOf(rail));
  assert.ok(list.indexOf(test) < list.findIndex(s => s.t == 'Plug in the USB cable'));
});

test('a part can get power through the strip with no jumper wire in its stage', () => {
  // D3 and GND2 are at e4 and e10. The two leads share their strips at c4 and c10.
  const load = { ...part('load'), fit: { me: 'the load', job: 'Load', volts: [3, 3.6],
    legs: [['P', 0, 0], ['M', 6, 0]], body: [{ x: 7.62, y: 0, w: 16, h: 2 }], ways: [{ from: 'P', to: 'M', ma: 6, one: 1 }] } };
  take({ version: 1, part: [...parts, load], buy: [], project: [], build: [], draft: [] });
  takeFits();
  const data = { id: 'bare', board: 'slim', with: { unit: { part: 'load', legs: { P: 'RUN', M: 'GND' } } },
    code: 'const byte RUN = 3; void setup() { pinMode(RUN, OUTPUT); } void loop() {}', stages: [{ name: 'First try' }] };
  const plan = { pin: { RUN: 'U.D3' }, place: { slim: at(1, 4), unit: at(4, 12) }, order: [], wires: [] };
  // Ground has a wire to a rail. Only the switched line has no wire.
  plan.wires.push({ a: 'j2', b: 'tn2', k: 'link', pin: 'U.GND', slot: 'in tn', net: 'GND' });
  const pr = make(data, plan, data.code);
  assert.deepEqual([pr.LEG['slim.D3'], pr.LEG['unit.P'], pr.LEG['slim.GND2'], pr.LEG['unit.M']], ['e4', 'c4', 'e10', 'c10']);
  const direct = steps(pr).find(s => s.t == 'Beep test at D3 and ground');
  assert.equal(direct.pts[0], 'a4');
  data.stages.push({ name: 'Read later', last: 'Check the reading.' });
  data.with.unit.stage = 1;
  const later = steps(make(data, plan, data.code));
  assert.deepEqual(later.filter(s => s.t.includes('and ground')).map(s => s.t), ['Beep test at D3 and ground again']);
});

test('turn each board over at its first wire even when it has no ground wire', () => {
  const { data, plan } = create('pin', false, true);
  data.boards = { left: { part: 'base', name: 'Left board' }, right: { part: 'base', name: 'Right board' } };
  for (const [id, board] of [['input', 'left'], ['second', 'right']]) {
    data.with[id].board = board;
    plan.place[id].board = board;
  }
  // These two independent links stand in for the first back wire on each board.
  data.with.one = { part: 'reader', board: 'left', legs: { OUT: 'DATA', P: 'RUN' } };
  data.with.two = { part: 'reader', board: 'right', legs: { GND: 'GND' } };
  plan.place.one = { ...at(7, 3), board: 'left' };
  plan.place.two = { ...at(7, 6), board: 'right' };
  data.solder.push({ on: ['one'] }, { on: ['two'] });
  plan.wires.all = [
    { net: 'RUN', a: 'input.P', b: 'one.P' },
    { net: 'DATA', a: 'input.OUT', b: 'one.OUT' },
    { net: 'GND', a: 'second.GND', b: 'two.GND' },
  ];
  plan.cables.all.pop();
  plan.cables.all.push({ net: 'GND', a: 'input.GND', b: 'second.GND', inter: 1 });
  const pr = makeSolder(data, plan);
  const list = steps(pr), wires = list.filter(s => s.wire);
  assert.deepEqual(wires.map(s => s.board), ['left', 'left', 'right', 'all', 'all', 'all', 'all']);
  assert.deepEqual(wires.slice(0, 3).map(s => s.under), [true, true, true]);
  assert.deepEqual(wires.slice(0, 3).map(s => s.wire), ['s-one.OUT', 's-one.P', 'g-two.GND']);
  for (const [i, name] of [[0, 'Left board'], [2, 'Right board']]) {
    assert.ok(wires[i].b.startsWith(`Turn ${name} over like a page. Solder one end to`));
    assert.ok(wires[i].why.startsWith(`First turn ${name} over like a page.`));
    assert.deepEqual(wires[i].on, [wires[i].wire]);
  }
  assert.doesNotMatch(wires[1].b, /Turn/);
  assert.match(wires[4].b, /Solder one bare end to .*Left board.*Solder the other to .*Right board/);
  assert.equal(list.find(s => s.t == 'Switched power at D1 and ground').board, 'all');
});

test('a jumper between two pins keeps both plugs and has no bare end warning', () => {
  const { data, plan } = create('pin');
  data.with.input.part = 'pins';
  for (const w of plan.cables.all) w.k = 'ff';
  const mounted = makeSolder(data, plan);
  assert.match(mounted.wrong().join(), /cable kind does not match contacts/);
  assert.ok(mounted.wires().every(w => !w.k && w.plugEnd == 'socket' && w.plug == w.a));
  assert.ok(!Object.fromEntries(mounted.needs).ff);
  data.with.input.beside = true;
  data.solder = [];
  plan.place.input = { off: [50, 12] };
  const pr = makeSolder(data, plan);
  assert.deepEqual(mounted.wires().map(w => w.t), pr.wires().map(w => w.t));
  for (const s of steps(pr).filter(s => s.wire)) {
    assert.match(s.b, /^Take a socket to socket wire\. Connect /);
    assert.equal(s.b.endsWith(' ' + s.why), true);
    assert.doesNotMatch(s.why, /Take a|Solder/);
  }
  assert.ok(!pr.checks().some(c => c[1] == 'Wire mixes a plug and a bare end'));
});

test('a wide board has one hole for ground, already in use, and the test uses the connected line', () => {
  take({ version: 1, part: parts, buy: [], project: [], build: [], draft: [] });
  takeFits();
  const plan = JSON.parse(readFileSync(new URL('more-boards.plans.json', import.meta.url)))['LIGHT wide'];
  const { warm, pane, ...rest } = HEAT.with;
  const data = { ...HEAT, board: 'wide', with: rest };
  for (const side of ['t', 'b']) {
    for (const w of plan.wires.filter(w => w.net == 'GND')) w.b = side + w.b.slice(1);
    const list = steps(make(data, plan, data.code));
    const s = list.find(s => s.t == 'Beep test from + to −');
    assert.deepEqual(s.on, ['wide']);
    assert.equal(s.pts[0], 'j3');
    assert.equal(s.pts[1], side + 'n29');
    assert.ok(s.b.includes('Push a wire into hole j3') && s.b.includes('Push another one into the − line'));
  }
});

test('the main board can be soldered in place or beside the plate, with or without an external supply', () => {
  const { data, plan } = create();
  const pin = data.with.main;
  delete pin.beside;
  plan.place.main = at(1, 1);
  data.solder.unshift({ on: ['main'] });
  plan.wires.all = plan.cables.all;
  plan.cables.all = [];
  const local = steps(makeSolder(data, plan));
  assert.deepEqual(local.filter(s => s.wire).map(s => s.wire), ['g-input.GND', 's-input.OUT', 's-input.P']);
  assert.ok(local.find(s => s.wire).b.startsWith('Turn the board over like a page.'));
  assert.ok(local.every(s => !('board' in s)));
  const test = local.find(s => s.t.startsWith('Switched'));
  assert.equal(test.under, true);
  assert.ok(test.b.startsWith('Beep test:'));
  assert.deepEqual(test.pts, ['main.D1', 'main.RT']);
  pin.legs.V = 'BUS';
  data.with.input.legs.P = 'BUS';
  plan.wires.all[0] = { net: 'BUS', a: 'main.V', b: 'input.P' };
  data.with.input.beside = true;
  data.solder.pop();
  plan.place.input = { off: [50, 12] };
  plan.cables.all = plan.wires.all;
  plan.wires.all = [];
  const external = steps(makeSolder(data, plan));
  assert.equal(external.filter(s => s.wire).at(-1).wire, 'xs-input.P');
  assert.ok(external.some(s => s.t.startsWith('Assembly: ') && s.pts[0] == 'main.V' && s.pts[1] == 'main.RT'));
  assert.ok(!external.some(s => s.t.startsWith('Switched')));
  delete pin.legs.V;
  delete data.with.input.legs.P;
  plan.cables.all.shift();
  pin.legs.V = 'UNUSED';
  assert.ok(!steps(makeSolder(data, plan)).some(s => s.t.startsWith('Assembly: ')));
});

test('with no main board, a power test cannot point at one', () => {
  const { data, plan } = create();
  delete data.with.main;
  delete plan.place.main;
  plan.cables.all = [];
  assert.ok(!steps(makeSolder(data, plan)).some(s => s.t.endsWith('and ground')));
});

test('test an occupied power pin at its joint and wait for the stage that adds the cable', () => {
  const board = { job: 'Board', me: 'the control', board: {
    at: [-60, 0], size: [40, 45], high: [5, 8], room: [10, 4, 4, 4], slide: [-10, 0, -20, 20],
    pins: { GND: [20, 40], GND2: [24, 40], '5V': [30, 40], 2: [30, 2], 3: [34, 2] },
    hubs: { '5V': ['5V'], GND: ['GND', 'GND2'] }, volts: 5, pinMax: 20,
    can: { any: ['2', '3'], notice: [], dim: [], measure: [] },
    usb: [0, 15, 5], again: 'Press reset.', start: [],
  } };
  const probe = { me: 'the probe', job: 'Probe', volts: [4, 5], gives: ['D'],
    ways: [{ from: 'P', to: 'M', one: 1, ma: 3 }],
    beside: { size: [50, 12], pins: { M: [2, 3], P: [2, 6], D: [2, 9] }, high: [0, 1], wire: 'mf' } };
  const data = { id: 'tester', board: 'host', with: { probe: { part: 'probe', legs: { M: 'GND', P: 'RUN', D: 'KEY' } } },
    stages: [{ name: 'First try' }, { name: 'Next test', last: 'Look at the reading.' }] };
  const plan = { place: {}, pin: { RUN: 'U.2', KEY: 'U.3' }, order: ['L.M', 'L.P', 'L.D'],
    wires: [['M', 'GND', 'GND'], ['P', 'RUN', '2'], ['D', 'KEY', '3']].map(([l, net, n]) =>
      ({ a: 'L.' + l, b: 'U.' + n, net, k: 'mf', slot: 'L.' + l })) };
  const run = () => {
    take({ version: 1, part: [...parts, ...[board, probe].map((fit, i) => ({ ...part(i ? 'probe' : 'host'), fit }))], buy: [], project: [], build: [], draft: [] });
    takeFits();
    return steps(make(data, plan, 'const byte RUN = 2, KEY = 3; void setup() { pinMode(RUN, OUTPUT); } void loop() { digitalRead(KEY); }'));
  };
  const list = run(), first = list.find(s => s.t == 'Beep test at 2 and ground');
  assert.deepEqual(first.pts, ['U.2', 'U.GND2']);
  assert.match(first.b, /Touch the metal joint for 2 on the control with one meter tip.*Push a test wire into GND on the control.*the other meter tip.*Remove the test wire\.$/);
  assert.doesNotMatch(first.b, /Push .*into 2 on/);
  assert.deepEqual(list.filter(s => s.wire).map(s => s.wire), ['g-L.M', 's-L.D', 's-L.P']);
  assert.deepEqual(list.filter(s => s.t.startsWith('Beep test at')).map(s => s.t), ['Beep test at 2 and ground', 'Beep test at 2 and ground again']);
  assert.deepEqual(list.find(s => s.t == 'Beep test from + to −').pts, ['U.5V', 'U.GND2']);
  data.stages[0].try = [{ t: 'Beep test at 2 and ground', b: 'Test the points again.' }];
  assert.equal(run().find(s => s.b.includes('Pin 2 supplies power.')).t, 'Beep test at 2 and ground 2');
  delete data.stages[0].try;
  plan.wires[1].st = 1;
  board.board.hubs.GND.pop();
  const later = run(), test = later.find(s => s.t == 'Beep test at 2 and ground again');
  assert.equal(later.filter(s => s.t.startsWith('Beep test at')).length, 1);
  assert.deepEqual(test.pts, ['U.2', 'U.GND']);
  assert.doesNotMatch(test.b, /Remove|Push a test wire/);
  assert.ok(test.b.endsWith('Do not touch nearby pins.'));
  assert.match(test.b, /joint for GND on the control with the other meter tip/);
  assert.match(later.find(s => s.t == 'Beep test from + to −').b, /^Keep power off\. Push a test wire into 5V.*metal joint for GND/);
  assert.ok(later.indexOf(test) > later.findIndex(s => s.wire == 's-L.P'));
  assert.ok(later.indexOf(test) < later.findIndex(s => s.t == 'Plug in the USB cable last'));
  // With both main board sockets in use, only the joints remain.
  data.with.probe.legs.P = '5V';
  Object.assign(plan.wires[1], { b: 'U.5V', net: '5V', st: 0 });
  const full = run().find(s => s.t == 'Beep test from + to −');
  assert.deepEqual(full.pts, ['U.5V', 'U.GND']);
  assert.match(full.b, /metal joint for 5V on the control.*metal joint for GND/);
  data.with.probe.legs.P = 'RUN';
  Object.assign(plan.wires[1], { b: 'U.2', net: 'RUN', st: 1 });
  delete board.board.hubs['5V'];
  assert.ok(!run().some(s => s.t == 'Beep test from + to −'));
  // An old drawing with no pin assignment cannot identify a switched pin.
  delete plan.pin;
  assert.ok(!run().some(s => s.t.startsWith('Beep test at')));
});

test('test the connected ground in a variant even if the first ground pin has no wire', () => {
  for (const grounds of [['GND', 'RT'], null]) {
    const { data, plan } = create('pin', false, false, false, grounds);
    data.with.main.legs = { D1: 'RUN', D2: 'DATA', V: 'UNUSED', GND: 'GND' };
    data.variants = [{ id: 'all', legs: { 'main.RT': 'GND', 'main.GND': '' } }];
    const list = steps(makeSolder(data, plan));
    const fixed = list.find(s => s.pts?.[0] == 'main.V');
    assert.deepEqual(fixed.pts, ['main.V', 'main.RT']);
    assert.equal(fixed.t, '3 V and ground');
    assert.equal(fixed.res[1][1], '');
    assert.deepEqual(list.find(s => s.t.startsWith('Switched')).pts, ['main.D1', 'main.RT']);
  }
});

test('a socket on one of two boards gets its own insertion step and view', () => {
  const { data, plan } = create('socket', false, false, true);
  data.boards = { left: { part: 'base', name: 'Left board' }, right: { part: 'base', name: 'Right board' } };
  for (const id of ['input', 'strip']) {
    data.with[id].board = 'right';
    plan.place[id].board = 'right';
  }
  const list = steps(makeSolder(data, plan));
  assert.equal(list.find(s => s.t == 'Insert the reader').board, 'right');
});

test('a named ground takes priority when both returns are connected', () => {
  for (const ground of [null, ['GND', 'RT']]) {
    const { data, plan } = create('pin', false, true, false, ground);
    data.with.main.legs.GND = 'GND';
    plan.cables.all.at(-1).a = 'main.GND';
    const test = steps(makeSolder(data, plan)).find(s => s.t.startsWith('Switched'));
    assert.deepEqual(test.pts, ['main.D1', 'main.GND']);
  }
});

test('a later wire cannot be the test point for an earlier step', () => {
  // The first load has three common supply pins at f13, g13 and h13.
  // The two wires fill j13 and i13. Only the second reaches a free strip.
  const load = { ...part('load'), fit: { me: 'the load', job: 'Load', volts: [3, 3.6],
    legs: [['P', 0, 0], ['Q', 0, 1], ['R', 0, 2], ['M', 1, 0]], body: [{ x: 1, y: 3, w: 4, h: 6 }],
    ways: [{ from: 'P', to: 'M', ma: 2, one: 1 }] } };
  take({ version: 1, part: [...parts, load], buy: [], project: [], build: [], draft: [] });
  takeFits();
  const data = { id: 'later', board: 'wide', with: {
    unit: { part: 'load', legs: { P: 'RUN', Q: 'RUN', R: 'RUN', M: 'GND' } },
    warm: { part: 'warm', legs: { VCC: 'RUN', GND: 'GND' }, stage: 1 } },
    code: 'const byte RUN = 6; void setup() { pinMode(RUN, OUTPUT); } void loop() {}',
    stages: [{ name: 'First try' }, { name: 'Next test', last: 'Check the reading.' }] };
  const { wide } = JSON.parse(readFileSync(new URL('more-boards.plans.json', import.meta.url)))['LIGHT wide'].place;
  const plan = { place: { wide, unit: at(13, 5), warm: at(23, 7) }, pin: { RUN: 'U.D6' }, order: ['RUN'], wires: [
    { a: 'j2', b: 'tn2', k: 'link', pin: 'U.GND', slot: 'in tn', net: 'GND' },
    { a: 'j14', b: 'tn14', k: 'link', slot: 'unit.M', net: 'GND' },
    { a: 'j25', b: 'tn25', k: 'link', slot: 'warm.GND', net: 'GND', st: 1 },
    { a: 'j13', b: 'j8', net: 'RUN', pin: 'U.D6', k: 'mm', slot: 'RUN', st: 0 },
    { a: 'j23', b: 'i13', net: 'RUN', k: 'mm', slot: 'RUN<', st: 1 },
  ] };
  const list = steps(make(data, plan, data.code));
  const [first, second] = list.filter(s => s.t.startsWith('Beep test at'));
  assert.match(first.b, /metal joint for D6 on the wide board/);
  assert.doesNotMatch(first.b, /23/);
  assert.match(second.pts[0], /^[g-i]23$/);
});

test('the power input of the controller is not a switched output', () => {
  const { data, plan } = create();
  data.with.main.legs.IN = 'BAT';
  const list = steps(makeSolder(data, plan));
  assert.deepEqual(list.filter(s => s.t.startsWith('Switched')).map(s => s.pts), [['main.D1', 'main.RT']]);
});

test('a mounted controller with no ground wire still has a ground joint for the meter', () => {
  const { data, plan } = create();
  delete data.with.input;
  delete plan.place.input;
  delete data.with.main.beside;
  data.with.main.legs = {};
  data.solder = [{ on: ['main'] }];
  plan.place.main = at(1, 1);
  plan.cables.all = [];
  const test = steps(makeSolder(data, plan)).find(s => s.t == '3 V and ground');
  assert.deepEqual(test.pts, ['main.V', 'main.GND']);
});

test('the same pins are solder joints on two boards and plugs on a part beside them', () => {
  const { data, plan } = create('pin');
  data.boards = { first: { part: 'base', name: 'First board' }, next: { part: 'base', name: 'Next board' } };
  data.with.input = { part: 'pins', board: 'first', legs: { P: 'RUN' } };
  data.with.second = { part: 'pins', board: 'next', legs: { P: 'RUN' } };
  data.with.main.legs = { D1: 'RUN' };
  data.solder.push({ on: ['second'] });
  plan.place.input = { ...at(3, 4), board: 'first' };
  plan.place.second = { ...at(3, 4), board: 'next' };
  plan.boards = { first: { at: [-22, 0] }, next: { at: [22, 0] } };
  const cables = planCables(data, solderCast(data), plan.place, plan.boards);
  assert.deepEqual(cables, [
    { net: 'RUN', a: 'main.D1', b: 'input.P' },
    { net: 'RUN', a: 'input.P', b: 'second.P', inter: 1 },
  ]);
  plan.cables.all = cables;
  const pr = makeSolder(data, plan);
  assert.deepEqual(pr.wrong(), []);
  assert.equal(pr.cast.main.contact, 'pin');
  assert.equal(pr.cast.input.contact, 'pad');
  assert.equal(pr.cast.second.contact, 'pad');
  const [plug, bridge] = steps(pr).filter(s => s.wire);
  assert.match(plug.b, /Solder the bare end to the joint behind .*First board.*Push the socket end onto D1/);
  assert.match(bridge.b, /Solder one bare end to the joint behind .*First board.*Solder the other to the joint behind .*Next board/);
  assert.equal(Object.fromEntries(pr.needs).ff, undefined);
});

test('a used row pin cannot take a second plug when a free joint is on the same connection', () => {
  const { data, plan } = create('pin');
  data.with.input = { part: 'pins', legs: { P: 'RUN' } };
  data.with.main.legs = { D1: 'RUN' };
  data.with.second = { part: 'pins', beside: true, legs: { P: 'RUN' } };
  data.with.strip = { part: 'row', n: 2, legs: { 1: 'RUN' } };
  plan.place.strip = at(6, 5);
  plan.place.second = { off: [80, 2] };
  const cast = solderCast(data);
  const cables = planCables(data, cast, plan.place, null, { id: 'all' }, [{ a: 'input.P', b: 'strip.1' }]);
  assert.deepEqual(cables, [
    { net: 'RUN', a: 'main.D1', b: 'strip.1', k: 'mf' },
    { net: 'RUN', a: 'input.P', b: 'second.P' },
  ]);
});

test('three cables fit the mounted joint, a fourth needs another point', () => {
  const { data, plan } = create('pin');
  data.with.main = { part: 'control', legs: { V: 'BUS' } };
  data.solder = [{ on: ['main'] }];
  plan.place.main = at(2, 2);
  const add = (id, x) => {
    data.with[id] = { part: 'pins', beside: true, legs: { P: 'BUS' } };
    plan.place[id] = { off: [x, 1] };
  };
  for (const [i, id] of ['input', 'two', 'three'].entries()) add(id, 40 + 30 * i);
  const route = () => {
    plan.cables.all = planCables(data, solderCast(data), plan.place);
    return makeSolder(data, plan);
  };
  const full = route();
  assert.deepEqual(full.wrong(), []);
  assert.deepEqual(full.wires().map(w => w.a), ['main.V', 'main.V', 'main.V']);
  assert.ok(full.wires().every(w => w.plug == w.b && !w.k));
  assert.ok(full.checks().every(c => c[1] != 'Two jumper wires share one contact'));
  add('four', 130);
  const over = route();
  assert.match(over.wrong().join(), /too many wires at main.V/);
  assert.ok(over.checks().some(c => c[0] == 'stop' && c[1] == 'A wire of this plan is wrong'));
});

test('a board with one spare plug cannot pass a cable on to the next board', () => {
  const { data, plan } = create('pin');
  data.boards = { first: { part: 'base', name: 'First board' }, next: { part: 'base', name: 'Next board' } };
  data.with.main.legs = { D1: 'RUN' };
  data.with.input = { part: 'row', n: 2, board: 'first', legs: { 1: 'RUN' } };
  data.with.second = { part: 'pins', board: 'next', legs: { P: 'RUN' } };
  data.solder.push({ on: ['second'] });
  plan.place.input = { ...at(3, 4), board: 'first' };
  plan.place.second = { ...at(3, 4), board: 'next' };
  plan.boards = { first: { at: [-22, 0] }, next: { at: [22, 0] } };
  plan.cables.all = planCables(data, solderCast(data), plan.place, plan.boards);
  assert.deepEqual(plan.cables.all, [
    { net: 'RUN', a: 'main.D1', b: 'second.P' },
    { net: 'RUN', a: 'second.P', b: 'input.1', inter: 1 },
  ]);
  assert.deepEqual(makeSolder(data, plan).wrong(), []);
});

test('choose a free point before a closer joint that has reached its limit', () => {
  const { data, plan } = create('pin');
  data.with = {
    left: { part: 'pins', legs: { P: 'BUS' } },
    right: { part: 'pins', legs: { P: 'BUS' } },
    other: { part: 'pins', beside: true, legs: { P: 'BUS' } },
  };
  data.solder = [{ on: ['left'] }, { on: ['right'] }];
  const cast = solderCast(data);
  const place = { left: at(2, 3), right: at(11, 3), other: { off: [-50, 0] } };
  const wires = ['right.P', 'one.P', 'two.P'].map(b => ({ a: 'left.P', b }));
  const pick = n => planCables(data, cast, place, null, { id: 'all' }, wires.slice(0, n))[0];
  assert.equal(pick(2).a, 'left.P');
  assert.equal(pick(3).a, 'right.P');
  place.other.off[0] = 50;
  assert.equal(pick(1).a, 'right.P');
  // Plans made before the cable list was stored can still be read.
  const old = makeSolder(data, { place, wires: plan.wires });
  assert.equal(old.wires()[0].a, 'right.P');
  assert.equal(old.wires()[0].plugEnd, 'socket');
});

test('one plug on the front and three soldered wires on the back of a row are independent', () => {
  const { data, plan } = create('pin');
  data.with.input = { part: 'row', n: 2, legs: { 1: 'RUN' } };
  data.with.main.legs = { D1: 'RUN' };
  plan.cables.all = [{ net: 'RUN', a: 'input.1', b: 'main.D1', k: 'mf' }];
  for (let i = 0; i < 3; i++) {
    const id = 'sensor' + i;
    data.with[id] = { part: 'pins', legs: { P: 'RUN' } };
    data.solder.push({ on: [id] });
    plan.place[id] = at(7, 1 + 3 * i);
  }
  plan.place.input = at(7, 4);
  plan.place.sensor1 = { ...at(3, 4), turn: 2 };
  const mm = ([x, y]) => [(x - 6.5) * 2.54, (y - 5) * 2.54];
  plan.wires.all = [[7, 1], [3, 4], [7, 7]].map((end, i) =>
    ({ net: 'RUN', a: 'input.1', b: 'sensor' + i + '.P', path: [mm([7, 4]), mm(end)] }));
  const pr = makeSolder(data, plan);
  assert.deepEqual(pr.wrong(), []);
  assert.ok(!pr.checks().some(c => c[1] == 'Two jumper wires share one contact'));
  assert.equal(pr.wires().find(w => w.off).k, 'mf');
});

test('one solder lesson precedes the first mount and leaves project text intact', () => {
  const pr = create('socket', false, true);
  pr.data.solder[0].b = 'Solder the first pin. Check the angle. Solder the other pins.';
  const list = steps(pr), how = list.filter(s => s.t == 'How to solder each part');
  assert.equal(how.length, 1);
  assert.match(how[0].b, /front.*Tape.*Turn the board over.*Solder each leg.*Leave room.*cool.*Turn the board back.*remove the tape.*Do not cut legs.*bend.*wires/);
  assert.equal(list[list.indexOf(how[0]) + 1].b, pr.data.solder[0].b);
  assert.deepEqual(list.filter(s => s.lift).map(s => s.lift), [['input'], ['second']]);
  const seated = steps(create('socket', false, false, true));
  assert.deepEqual(seated.filter(s => s.t == 'How to solder each part').map(s => seated[seated.indexOf(s) + 1].lift), [['strip']]);
});

for (const multi of [false, true]) test('grouped rows and two-leg parts have their own holes on ' + (multi ? 'two boards' : 'one board'), () => {
  const { data, plan } = create();
  const pair = part('pair', { me: 'the pair', legs: legs('A', 'B'), put: 'Put A into {at A} and B into {at B}.' });
  take({ version: 1, part: [pair, part('row', { me: 'the row', row: 6, contact: 'socket' }),
    part('base', { board: { cols: 12, rows: 9, size: [36, 28], most: 3, posts: [] } })], buy: [], project: [], build: [], draft: [] });
  takeFits();
  data.with = {}; plan.place = {}; plan.cables.all = [];
  if (multi) {
    delete data.board;
    data.boards = { first: { part: 'base', name: 'First board' }, next: { part: 'base', name: 'Next board' } };
    plan.boards = { first: { at: [-22, 0] }, next: { at: [22, 0] } };
  }
  for (const [i, id] of ['north', 'south', 'east', 'west'].entries()) {
    const board = multi ? { board: i < 2 ? 'first' : 'next' } : {};
    data.with[id] = { ...board, name: id.toUpperCase(), legs: {}, ...i < 2 ? { part: 'row', n: 2 } : { part: 'pair' } };
    plan.place[id] = { ...board, ...at(i % 2 ? 10 : 2, i < 2 ? 2 : 8) };
  }
  data.solder = (multi ? [['north','south'], ['east','west']] : [['north','south','east','west']]).map(on => ({ on }));
  plan.individualMounts = true;
  const list = steps(makeSolder(data, plan)), mounts = list.filter(s => s.lift);
  assert.equal(list.filter(s => s.t == 'How to solder each part').length, 1);
  assert.equal(list.find(s => s.t == 'How to solder each part').board, multi ? 'first' : undefined);
  assert.deepEqual(mounts.map(s => s.t), ['NORTH', 'SOUTH', 'EAST', 'WEST']);
  for (const [i, s] of mounts.entries()) {
    const id = s.t.toLowerCase();
    assert.deepEqual(s.on, [id]); assert.deepEqual(s.lift, [id]);
    assert.deepEqual(s.pts, i < 2 ? i ? [[10, 2], [11, 2]] : [[2, 2], [3, 2]] : [id + '.A', id + '.B']);
    assert.deepEqual(s.path.to, [i % 2 ? 10 : 2, i < 2 ? 2 : 8]);
    assert.equal(s.board, data.with[id].board);
    assert.match(s.b, i < 2 ? /from the hole .* to the hole / : /Put A into the hole .* and B into the hole /);
    assert.doesNotMatch(s.b, /[{}]|undefined|First read the names/);
  }
  const orientation = makeSolder(data, plan);
  const fit = orientation.cast.east.f;
  const original = fit.put;
  fit.put = 'Keep the mark up.';
  for (const s of steps(orientation).filter(s => ['east', 'west'].includes(s.lift?.[0]))) {
    assert.match(s.b, /^Keep the mark up\. First read the names on it\. A goes into the hole .* B goes into the hole /);
    assert.deepEqual(s.path.to, s.lift[0] == 'east' ? [2, 8] : [10, 8]);
  }
  // One part with its own instructions keeps them even if another group splits.
  const single = { ...data, solder: [{ on: ['north', 'south'] }, { on: ['east'] }, { on: ['west'] }] };
  const east = pr => steps(pr).find(s => s.lift?.includes('east'));
  assert.equal(east(makeSolder(single, plan)).b, 'Keep the mark up.');
  delete plan.individualMounts;
  fit.put = 'Look at {at west.B}.';
  const together = east(makeSolder(data, plan)).b.split('\n\n');
  assert.match(together.at(-2), /EAST\. Look at .*First read the names/);
  assert.doesNotMatch(together.at(-1), /First read the names/);
  fit.put = original;
  const old = steps(makeSolder(data, plan)).filter(s => s.lift);
  assert.equal(old.length, data.solder.length);
  assert.equal(old[0].t, 'NORTH');
  for (const s of old) {
    assert.deepEqual(s.pts, mounts.filter(q => s.lift.includes(q.on[0])).flatMap(q => q.pts));
    const lines = s.b.split('\n\n');
    assert.equal(lines.length, s.lift.length);
    s.lift.forEach((id, i) => assert.ok(lines[i].includes(id.toUpperCase())));
    if (s.lift.includes('east')) assert.match(s.b, /EAST\. Put A into/);
  }
});

test('only generated step titles change when two build marks would be the same', () => {
  const parts = [{ t: 'Capacitor 1', lift: ['a'] }, { t: 'Capacitor 2', lift: ['b'] }];
  const wires = [{ t: 'Capacitor 1', wire: 'a1' }, { t: 'Capacitor 2', wire: 'b1' }];
  const keep = [projectStep({ t: 'Look' }), projectStep({ t: 'LOOK' }), projectStep({ t: 'Last' })];
  const list = [...parts, ...wires, { t: 'Look', wire: 'c1' }, { t: 'Last' }, ...keep, { t: 'Last 2' }];
  withExtraSteps([['All', list]], []);
  assert.deepEqual(list.map(s => s.t), ['Capacitor 1 in place', 'Capacitor 2 in place', 'Capacitor 1', 'Capacitor 2', 'Look wire', 'Last 3', 'Look', 'LOOK', 'Last', 'Last 2']);
  const pr = create();
  pr.data.solder[0].t = 'How to solder each part';
  const titles = steps(pr).filter(s => s.t.startsWith('How to solder')).map(s => s.t);
  assert.deepEqual(titles, ['How to solder each part 2', 'How to solder each part']);
});

test('a saved placement keeps its name when the solder lesson has the same title', () => {
  const { data, plan } = create();
  data.with.input.name = 'How to solder each part';
  const list = steps(makeSolder(data, plan));
  assert.equal(list.find(s => s.lift)?.t, 'How to solder each part');
  assert.ok(list.some(s => s.t == 'How to solder each part 2' && !s.lift));
});

test('old part numbers and names still identify rows, parts and wires', () => {
  const { data, plan } = create('socket', false, true);
  data.with.input.name = data.with.second.name = 'Probe';
  const mounts = () => steps(makeSolder(data, plan)).filter(s => s.lift);
  assert.deepEqual(mounts().map(s => s.t), ['Probe 1', 'Probe 2']);
  data.solder[1].b = 'Use {me}.';
  const pr = makeSolder(data, plan);
  pr.cast.input.f.put = 'Fit {me}.';
  assert.deepEqual(steps(pr).filter(s => s.lift).map(s => s.b), ['Fit Probe 1.', 'Use Probe 2.']);
  data.with.input.name = 'Channel';
  data.nets = { DATA: { name: 'Channel' } };
  assert.equal(mounts()[0].t, 'Channel in place');
  data.with.second.name = 'Channel in place';
  assert.deepEqual(mounts().map(s => s.t), ['Channel in place 1', 'Channel in place 2']);
  const seated = create('socket', false, false, true);
  seated.data.with.strip.name = 'Upper row';
  const row = steps(makeSolder(seated.data, seated.plan)).find(s => s.lift);
  assert.equal(row.t, 'Upper row');
  assert.match(row.b, /^Solder the short row /);
});
