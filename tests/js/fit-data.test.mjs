// What an agent says about the legs, the limits and the words of a part: which data Pinbin takes, and that each mistake is named. Every part here is invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, text } from './load.mjs';
import { slim } from './more-boards.mjs';

const J = JSON.stringify, SRC = [{ name: 'Sheet', url: 'https://maker.example/sheet.pdf' }, { name: 'My notes', url: '' }];
const js = await load({ part: ['board', 'screen', 'thing', 'plug'].map(id => ({ id, rev: 1, name: id, type: 'Tools', owned: 1, src: SRC })).concat({ id: 'whole', rev: 1, name: 'Whole', type: 'Tools', owned: 1, fit: { job: 'Sensor', me: 'the sensor', legs: [['1', 0, 0], ['2', 1, 0]], body: [{ x: 1, y: 0, w: 5, h: 2 }], volts: [3, 5] } }) });
const wrong = (own, id = 'thing') => JSON.parse(js(`JSON.stringify(wrongFit(${J(id)}, ${J(own)}))`)).join('\n'), put = (d, path, v) => { const c = structuredClone(d), k = path.split('.'), last = k.pop(); let o = c; for (const q of k) o = o[q]; if (v === undefined) delete o[last]; else o[last] = v; return c; };
const each = (own, id, l) => { assert.equal(wrong(own, id), ''); for (const [path, v, re] of l) assert.match(wrong(put(own, path, v), id), re, `${path} ${J(v)}`); };

const BOARD = { job: 'Main board', me: 'the board', help: [['No light', 'Look at the cable.', 'usb'], ['It gets hot', 'Unplug it.', 'only']], board: {
  at: [10, 80], size: [60, 40], pins: { GND: [2, 2], '5V': [5, 2], D1: [10, 2], 'D2~': [13, 2], A0: [2, 38], SDA: [6, 38] }, high: [15, 10], room: [5, 5, 5, 5], slide: [-10, 10, 0, 20], same: [['SDA', 'A0']], hubs: { GND: ['GND'], '5V': ['5V'] },
  volts: 5, pinMax: 20, all: 200, can: { any: ['D1', 'D2~'], notice: ['D1'], dim: ['D2~'], measure: ['A0'] }, near: { GND: 'next to 5V' }, usb: [0, 20, 5], light: 'ON', again: 'Press the button.', off: 'Wait.', start: [{ t: 'Open the app', b: 'Click it.', url: ['https://maker.example/app', 'Get the app'], copy: true }] } };
test('a main board says where its pins are and what they can do', () => {
  each(BOARD, 'board', [
    ['board', 5, /board must be a set/], ['board.colour', 1, /colour is not a field/], ['board.at', [1], /at must be \[x, y\]/], ['board.size', [0, 5], /size must be/], ['board.pins', { GND: [2, 2] }, /pins must give the place/], ['board.pins.D1', [70, 2], /pins must give/], ['board.pins.D1', [10, -4], /pins must give/], ['board.high', [15], /high must be two heights/], ['board.room', [5, 5, 5], /room must be/], ['board.room', [-1, 5, 5, 5], /room must be/], ['board.slide', undefined, /slide must say/],
    ['board.volts', .9, /volts must be how many volts/], ['board.volts', 24.1, /volts must be how many volts/], ['board.volts', 3.3, /one power in hubs must have the volts of the signal pins/], ['board.hubs', { GND: ['GND'] }, /hubs must list/], ['board.hubs.GND', ['G'], /hubs must list/], ['board.can.dim', undefined, /can must list pins/], ['board.can.dim', ['D9'], /can must list pins/], ['board.can.fly', ['D1'], /can must list/], ['board.same', [['SDA']], /same must be/], ['board.same', [['SDA', 'A9']], /same must be/], ['board.pinMax', 0, /pinMax must be/], ['board.all', 0, /all must be/], ['board.near', { X: 'a' }, /near must say/], ['board.usb', [0, 20], /usb must be/], ['board.light', '', /light must be/], ['board.legs', [], /legs is not a field/], ['board.again', undefined, /again must say/], ['board.off', 5, /off must be/],
    ['board.start', [], /start must be/], ['board.start.0.url', ['http://maker.example', 'x'], /start must be/], ['board.start.0.url', ['javascript:alert(1)', 'x'], /start must be/], ['board.start.0.copy', 5, /start must be/], ['board.start.0.x', 1, /start must be/], ['job', undefined, /job must be/], ['me', 'board', /me must name it/], ['help.0.2', 'cable', /help must be/], ['screen', {}, /a main board, a screen or a part beside/],
  ]);
  each(BOARD, 'board', [['board.socket', 'A', /socket must be the kind of its USB socket: B, mini, micro, C\./], ['board.socket', 'toString', /socket must be/], ['board.socket', 'C', /cable must be the id of the part record of its USB cable/], ['board.cable', 5, /cable must be the id/]]);
  assert.equal(wrong(put(BOARD, 'board.socket', 'B'), 'board'), '', 'its cable has the id usbb'); assert.equal(wrong(put(BOARD, 'board.cable', 'mine'), 'board'), ''); assert.equal(wrong(put(put(BOARD, 'board.socket', 'mini'), 'board.cable', 'mine'), 'board'), '');
  for (const k of ['same', 'all', 'near', 'off', 'light']) assert.equal(wrong(put(BOARD, 'board.' + k, undefined), 'board'), '', k);
  wrong(BOARD, 'board'); assert.deepEqual(JSON.parse(js(`JSON.stringify([FIT.board.mark, FIT.board.pin.D1, FIT.board.legs ?? null])`)), ['U', [10, 2], null]);
});

// The same with pins that go into a breadboard: slim from more-boards.mjs, which sends 3.3 V and also gives 5 V
test('a main board with pins says what its pins send and take', () => {
  const S = slim(), g = (path, v, re) => ['board.' + path, v, re], hubs = more => ({ ...S.board.hubs, ...more });
  each(S, 'board', [
    ['legs', [['D0', 1, 0]], /one leg must be at 0, 0/], ['body', undefined, /body must be/], g('at', [0, 0], /leave out at\. The fields legs and body/), g('size', [9, 9], /leave out size/), g('pins', {}, /leave out pins/), ['board', 5, /board must be a set/], g('color', 1, /color is not a field/),
    g('volts', undefined, /volts must be how many volts/), g('volts', 5, /most must be the most volts that a signal pin can take\. It is not lower than volts/), g('volts', 3, /one power in hubs must have the volts/), g('most', undefined, /most must be .* because this board also gives more volts/), g('most', 3.2, /It is not lower than volts/), g('most', 61, /most must be/),
    g('spare', undefined, /spare must also say how many mA 3V3 has left/), g('spare', { D0: 5 }, /spare must be how many mA/), g('spare', { '3V3': 0 }, /spare must be/), g('spare', { '3V3': 5001 }, /spare must be/), g('spare', 5, /spare must be/), g('spare', { '3V3': 300, D0: 5 }, /spare must be how many mA/), g('bus', { SDA: 'D20', SCL: 'D99' }, /bus must say/), g('can', 5, /^fit of board: board: can must list pins[^\n]*$/), g('hubs', { GND: ['GND'] }, /^fit of board: board: hubs must list[^\n]*$/), g('num', { D10: 10 }, /for D0, D1, D2, D3, D4, D5, D6, D7, D8, D9, D20, D21$/m), g('self', 0, /self must be/), g('self', 451, /self must be/),
    g('hubs', hubs({ '5V': ['3V3'] }), /a pin is in two lists/), g('hubs', hubs({ '1V8': ['D0'], '2V5': ['D1'] }), /hubs must list/), g('hubs', hubs({ GND: undefined }), /hubs must list/), g('bus', { SDA: 'D99' }, /bus must say/), g('bus', { '5V': 'D1' }, /bus must say/), g('bus', { 'S A': 'D1' }, /bus must say/), g('bus', ['D1'], /bus must say/), g('bus', { SDA: 'GND' }, /must not name a pin for power or ground/),
    g('num', undefined, /num must also give the number in the program for D0, D1/), g('num.D21', undefined, /in the program for D21$/m), g('num', { D99: 1 }, /num must be the number of a pin/), g('num.D0', 1.5, /num must be the number/), g('num.D0', -1, /num must be the number/), g('num.D0', 201, /num must be the number/), g('usb', [0, 1], /from the first leg/), g('can.any', ['D0', '3V3'], /must not name a pin for power/),
    g('socket', undefined, /socket must be the kind/), g('cable', undefined, /cable must be the id/),
    ['hears', 0, /hears must be a number from 0.1 to 24/], ['sends', 25, /sends must be a number from 0.1 to 24/],
  ]);
  for (const k of ['self', 'all', 'bus']) assert.equal(wrong(put(S, 'board.' + k, undefined), 'board'), '', k); for (const [k, v] of [['self', 1], ['self', 450], ['most', 3.3], ['most', 60]]) assert.equal(wrong(put(S, 'board.' + k, v), 'board'), '', `${k} ${v}`);
  assert.equal(wrong({ ...S, board: { ...S.board, hubs: { GND: ['GND'], '3V3': ['3V3'] }, most: undefined } }, 'board'), '', 'only 3.3 V: nothing on it gives more');
  wrong(S, 'board'); assert.deepEqual(JSON.parse(js(`JSON.stringify([FIT.board.mark, FIT.board.seat, FIT.board.turns, FIT.board.legs.length])`)), ['U', 1, [0], 20]);
});
test('the examples in the guide for agents are complete', () => {
  const md = text('guide/part.md'), l = [...md.slice(md.indexOf('### A main board')).matchAll(/```\n([^]*?)\n```/g)].slice(0, 2).map(m => JSON.parse(m[1])); assert.equal(l.length, 2); for (const f of l) assert.equal(wrong(f, 'board'), '');
});

const SCREEN = { job: 'Screen', me: 'the screen', screen: { at: [100, 10], size: [80, 36], pins: { GND: [2, 5], VCC: [2, 7.54], SDA: [2, 10.08], SCL: [2, 12.62] }, high: [20, 5], room: [20, 0, 0, 0], slide: [0, 30, 0, 30], sight: [0, 36, 80, 60], shows: { at: [8, 6, 9], size: [64, 16], cols: 16, rows: 2, first: [2, 2], step: [3.6, 6], glow: ['#3f6bff', '#2040a0'] } } };
test('a text screen says where its letters are, and all of them are on it', () => {
  each(SCREEN, 'screen', [['screen.pins', { 'a.b': [1, 1], c: [2, 2] }, /the name of a pin has letters/], ['screen.sight', [1, 2], /sight must be/], ['screen.hubs', {}, /hubs is not a field/], ['screen.shows', 5, /shows must be a set/], ['screen.shows.x', 1, /x is not a field/], ['screen.shows.cols', 0, /shows needs at/], ['screen.shows.rows', 1.5, /shows needs/], ['screen.shows.step', [0, 6], /shows needs/], ['screen.shows.cols', 18, /the last letter is outside/], ['screen.shows.rows', 3, /the last letter is outside/], ['screen.shows.glow', ['blue'], /glow must be/], ['screen.shows.glow', [], /glow must be/]]);
  assert.equal(wrong(put(SCREEN, 'screen.shows', undefined), 'screen'), ''); wrong(SCREEN, 'screen'); assert.deepEqual(JSON.parse(js(`JSON.stringify([FIT.screen.mark, FIT.screen.legs, FIT.screen.wire])`)), ['L', [['GND'], ['VCC'], ['SDA'], ['SCL']], 'mf']);
});

const LEGS = [['1', 0, 0], ['2', 1, 0], ['3', 2, 0], ['GND', 3, 0]], SOLDER = { solder: { me: 'the sensor', tag: 'Sensor', tags: { 1: 'one' }, say: { 1: 'the first' }, legs: LEGS, put: 'It stands there.', z: 3, free: ['2'], gets: [['1', 2.7, 3.6]], over: .3, ma: 10, src: 0, like: [0], ways: [{ from: '1', to: '3', ohm: 100, watt: .25, cap: 5, at: 'one end' }], test: { t: 'Test it', b: 'Touch it.', res: [['No beep', 'ok', 'Good.']] }, top: [1, 2, 3] } };
test('a part for a board that the person solders', () => {
  each(SOLDER, 'thing', [
    ['solder', 5, /solder must be a set/], ['solder.color', 'red', /color is not a field/], ['solder.me', 'sensor', /me must name it/], ['solder.legs', [['1', 1, 0]], /one leg must be at 0, 0/], ['solder.legs', [['1', 0, 0], ['2', 'n', 0]], /Out|must|put/], ['solder.row', 5, /row must be how many holes/], ['solder.tag', 'x'.repeat(21), /tag must be/], ['solder.tags', { 9: 'x' }, /tags must name legs/], ['solder.free', ['9'], /free must be a list of legs/], ['solder.plain', false, /plain must be true/], ['solder.plain', 1, /plain is only for/], ['solder.put', 5, /put must be text/], ['solder.ways', [{ from: '1', to: '9' }], /must be legs/], ['solder.ways', [{ from: '1', to: '3', cap: 'x' }], /cap must be a number/], ['solder.ways', [{ from: '1', to: '3', at: 5 }], /at must name a position/], ['solder.test.res', undefined, /test needs/], ['solder.test.legs', ['1'], /test needs/], ['solder.z', 10, /z must be 0 to 9/],
    ['solder.gets', [['1', 3.6, 2.7]], /gets must be/], ['solder.gets', [['9', 2, 3]], /gets must be/], ['solder.ma', undefined, /with ma/], ['solder.src', 1, /src must be the number of a row in src of this part, with an address/], ['solder.like', [0, 7], /like must be the number of a row/], ['solder.top', [1, 2], /top must be where/], ...[[{ coil: 1 }, /coil must be 1 or 0/], [{ coil: 2, ma: 5 }, /coil must be 1 or 0/], [{ diode: 1, v: .7 }, /diode must be 1/], [{ diode: 1, one: 1 }, /diode must be 1/], [{ diode: 0, one: 1, v: .7 }, /diode must be 1/]].map(([w, re]) => ['solder.ways', [{ from: '1', to: '3', ...w }], re]), ...['ohm', 'v', 'max'].map(k => ['solder.ways', [{ from: '1', to: '3', [k]: 'x' }], new RegExp(`ways: ${k} must be a number`)]), ...['bends', 'seat', 'corner'].map(k => ['solder.' + k, false, new RegExp(k + ' must be true')]), ['solder.say', { 9: 'x' }, /solder: say must name legs/], ['solder.over', -1, /over must be how many volts/], ['solder.over', 31, /over must be/], ['solder.gets', undefined, /it needs gets/], ['solder.ways', [{ from: '1', to: '3', ohm: 5, watt: 'x' }], /watt must be a number/], ['solder.supply', ['3V3'], /supply must name each pin/], ['solder.pin', { ma: 5 }, /pin is only for a main board/], ['solder.charge', 4.2, /charge is only for a main board/], ['solder.plug', { from: [[0, 0, 0]], via: [] }, /plug must say/],
  ]);
  for (const w of [{ ohm: 0 }, { ohm: 5, watt: .5 }, { coil: 1, ma: 5 }, { coil: 0, ma: 5 }, { diode: 1, one: 1, v: .7 }, { gate: 1, one: 1, v: .7, gain: 30 }, { gate: 1, vgs: 4.5 }]) assert.equal(wrong(put(SOLDER, 'solder.ways', [{ from: '1', to: '3', ...w }])), '');
  for (const [w, re] of [[{ gate: 1, gain: 30 }, /gain must be/], [{ gain: 30 }, /gain must be/], [{ gate: 1, v: .7, gain: 0 }, /gain must be/], [{ gate: 1, v: .7, vgs: 4.5 }, /vgs must be/], [{ vgs: 4.5 }, /vgs must be/], [{ gate: 1, vgs: .2 }, /vgs must be/]]) assert.match(wrong(put(SOLDER, 'solder.ways', [{ from: '1', to: '3', ...w }])), re);
  for (const k of ['max', 'ma', 'watt', 'cap']) assert.match(wrong(put(SOLDER, 'solder.ways', [{ from: '1', to: '3', [k]: 0 }])), new RegExp(`ways: ${k} must be`), k);
  assert.match(wrong(put(SOLDER, 'solder.ma', 0)), /with ma/);
  assert.equal(wrong({ solder: { me: 'the holder', row: 10 } }), ''); assert.match(wrong({ solder: { me: 'the thing', legs: LEGS.slice(0, 2).concat([['3', 2, 0]]) } }), /put must say which leg/); assert.equal(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 'n', 0]], plain: 1 } }), '');
  assert.equal(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 'n', 0]], plain: 1, body: [{ x: 2, y: 0, w: 6, h: 3 }], flat: [0, -1], turns: [0, 1], spans: [1, 2] } }), '');
  for (const bad of [[1, 1], [1], [0, 1, 0], [.5, .5], 5]) assert.match(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 'n', 0]], plain: 1, flat: bad } }), /solder: flat must be/);
  assert.match(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 'n', 0]], plain: 1, body: [] } }), /solder: body must be/);
  assert.match(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 'n', 0]], plain: 1, turns: [] } }), /solder: turns must be/);
  assert.match(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 'n', 0]], plain: 1, turns: 5 } }), /solder: turns must be/);
  assert.match(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 'n', 0]], plain: 1, turns: [0, 4] } }), /solder: turns must be/);
  assert.match(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 1, 0]], plain: 1, spans: [1, 2] } }), /solder: spans must be/);
  assert.match(wrong({ solder: { me: 'the pad', spans: [1] } }), /solder: spans must be/);
  assert.match(wrong({ solder: { me: 'the thing', legs: [['1', 0, 0], ['2', 'n', 0]], plain: 1, spans: [1, 0] } }), /solder: spans must be/);
  // takeFits: solder.body overrides fit.body, plain parts inherit fit.body/flat, like inherits solder, main boards do not inherit body, and resistors get rod/turns/spans defaults
  js(`P.sb1 = { id: 'sb1', fit: { me: 'the base a', body: [{ x: 0, y: 0, w: 4, h: 4 }], flat: [0, -1], solder: { plain: 1, legs: [['1', 0, 0], ['2', 1, 0]], ways: [{ from: '1', to: '2', one: 1, v: 2, max: 20 }] } } };
    P.sb2 = { id: 'sb2', fit: { body: [{ x: 0, y: 0, w: 4, h: 4 }], solder: { me: 'the b', plain: 1, legs: [['1', 0, 0], ['2', 1, 0]], body: [{ x: 1, y: 0, w: 8, h: 3 }] } } };
    P.sb3 = { id: 'sb3', fit: { board: { volts: 3.3 }, body: [{ x: 0, y: 0, w: 20, h: 10 }], solder: { me: 'the c', plain: 1, legs: [['1', 0, 0], ['2', 1, 0]] } } };
    P.sb4 = { id: 'sb4', fit: { ohm: 1000 } };
    P.sb5 = { id: 'sb5', fit: { like: 'sb1', me: 'the green a', ways: [{ from: '1', to: '2', one: 1, v: 1.9, max: 20 }] } };
    P.sb6 = { id: 'sb6', fit: { like: 'sb1' } }; takeFits();`);
  assert.deepEqual(JSON.parse(js(`JSON.stringify([PADS.sb1.me, PADS.sb1.body, PADS.sb1.flat, PADS.sb2.body, PADS.sb3.body ?? null, PADS.sb4.body, PADS.sb4.turns, PADS.sb4.spans, PADS.sb5.me, PADS.sb5.legs.length, PADS.sb5.body, PADS.sb5.flat, PADS.sb5.ways[0].v, PADS.sb6.me, PADS.sb6.ways[0].v])`)), ['the base a', [{ x: 0, y: 0, w: 4, h: 4 }], [0, -1], [{ x: 1, y: 0, w: 8, h: 3 }], null, 'rod', [0, 1, 2, 3], [4, 5], 'the green a', 2, [{ x: 0, y: 0, w: 4, h: 4 }], [0, -1], 1.9, 'the base a', 2]);
  js(`delete P.sb1; delete P.sb2; delete P.sb3; delete P.sb4; delete P.sb5; delete P.sb6; takeFits();`);
  assert.equal(wrong({ solder: { me: 'the battery', plug: { from: [[0, 1, 0], [2, 1, 0]], via: [[[5, 1, 5]], [[7, 1, 5]]] } } }, 'plug'), '');
  const POWER = { solder: { me: 'the battery', power: [3, 4.2] } }; each(POWER, 'thing', [true, [4.2, 3], [4.2, 4.2], [3], [.4, 4.2], [3, 30.1], 4.2].map(v => ['solder.power', v, /power must be the volts of the battery, \[empty, full\]/])); assert.equal(wrong(put(POWER, 'solder.power', [.5, 30])), '');
  const PERF = { solder: { board: { cols: 20, rows: 14, size: [60, 40], most: 3, posts: [[27, 17, 3]] } } }; each(PERF, 'thing', [['solder.board', {}, /board needs cols and rows/], ['solder.board.cols', 1, /board needs/], ['solder.board.most', 5, /board needs/], ['solder.board.posts', [[1, 2]], /board needs/], ['solder.board.pitch', 1, /board needs/]]);
});

test('a source is a row of the record, and a part can take the fit of another one', () => {
  const own = c => ({ like: 'whole', checks: [['check', 'A title', 'A text.', ...c]] }); assert.equal(wrong(own([])), ''); assert.equal(wrong(own([0])), ''); assert.equal(wrong(own([[0]])), ''); assert.match(wrong(own([1])), /checks, “A title”: the last value must be the number of a row in src/, 'this row has no address'); assert.match(wrong(own(['Sheet'])), /the last value must be/); assert.match(wrong(own([0, 1])), /checks must be/);
  wrong({ like: 'whole', me: 'the other sensor', checks: [['check', 'A title', 'A text.', 0]] }); assert.deepEqual(JSON.parse(js(`JSON.stringify([FIT.thing.me, FIT.thing.volts, FIT.thing.legs.length, FIT.thing.checks[0][3]])`)), ['the other sensor', [3, 5], 2, 'thing/0']);
  assert.match(wrong({ like: 'whole' }, 'whole'), /like must be the id of another part/); assert.match(wrong({ like: 'thing' }, 'plug'), /like must be/, 'that one has no fit of its own');
});

test('one wrong thing between right ones is found, in each list', () => {
  const RES = [['No beep', 'ok', 'It works.']], PLAIN = { job: 'Sensor', me: 'the sensor', put: 'The flat side is away.', legs: [['1', 0, 0], ['2', 1, 0], ['3', 2, 0]], row: ['1', '2', '3'], free: ['2'], say: { 1: 'one', 2: 'two' }, body: [{ x: 1, y: 0, w: 5, h: 2 }, { a: [0, 0], b: [1, 1], r: 2 }], turns: [0, 2], hand: true, hello: 1, finger: 2, clear: 2, tall: 5, flat: [0, 1], volts: [3, 3], why: { 1: 'Here.', 2: 'There.' },
    test: { t: 'Test it', b: 'Touch it.', legs: ['1', '2'], res: RES }, help: [['No light', 'Look.'], ['Too hot', 'Unplug it.', 'only']], checks: [['check', 'A title', 'A text.'], ['none', 'B title', 'B text.']] };
  each(PLAIN, 'thing', [
    ['row', ['1', '9'], /row must be a list of legs: 1, 2, 3/], ['both', ['1', '9'], /both must be a list of legs/], ['say', { 1: 'one', 9: 'nine' }, /say must name legs/], ['legs', [['1', 0, 0], ['2.', 1, 0], ['3', 2, 0]], /legs must be a list/], ['legs', [['1', 0, 0], ['2', 1], ['3', 2, 0]], /legs must be a list/], ['legs', [['1', 0, 0], ['2', 1, 0], ['3', 'n', 0]], /legs must be a list/], ['legs', [['1', 0, 0], ['2', 1, 0], ['3', 30, 0]], /legs must be a list/], ['legs', [['1', 0, 0], ['2', 1, 0], ['3', 0, 16]], /legs must be a list/],
    ['legs', [['1', 1, 0], ['2', 2, 0], ['3', 3, 0]], /one leg must be at 0, 0/], ['legs', [['1', 0, 1], ['2', 0, 2], ['3', 0, 3]], /one leg must be at 0, 0/], ['legs', Array.from({ length: 61 }, (_, i) => ['L' + i, i % 20, i / 20 | 0]), /legs must be a list/],
    ['body', Array(7).fill({ x: 1, y: 0, w: 5, h: 2 }), /body must be/], ['body.1', { x: 1, y: 0, w: 5 }, /body must be/], ['body.0.x', 81, /body must be/], ['body.0.y', 61, /body must be/], ['body.0.w', 91, /body must be/], ['body.0.w', .4, /body must be/], ['body.1.a', '00', /body must be/], ['body.1.b', '11', /body must be/], ['body.1.b', [1, 81], /body must be/], ['body.1.a', [0], /body must be/],
    ['put', undefined, /three or more plain legs needs put/], ['turns', [], /turns must be/], ['turns', 5, /turns must be/], ['turns', '01', /turns must be/], ['turns', [0, 4], /turns must be/], ['hand', 2, /hand and hello/], ['hello', false, /hand and hello/], ['finger', 21, /finger must be a number from 0 to 20/], ['clear', -1, /clear must be a number from 0 to 20/],
    ['flat', [1], /flat must be/], ['flat', [0, 1, 0], /flat must be/], ['flat', [.5, .5], /flat must be/], ['flat', 5, /flat must be/], ['volts', [5, 3], /volts must be/], ['why', { 1: 'Here.', 9: 'There.' }, /why must give/], ['test.t', undefined, /test needs t, b, two legs, and res/], ['test.b', undefined, /test needs/], ['test.legs', ['1'], /test needs/], ['test.legs', ['1', '9'], /test needs/], ['test.legs', undefined, /test needs/], ['test.res', undefined, /test needs/],
    ['help.0.0', undefined, /help must be/], ['help.0.0', 'x'.repeat(71), /help must be/], ['help.1', 'text', /help must be/], ['checks.1.0', 'stop', /checks must be/], ['checks.1.1', 5, /checks must be/],
  ]);
  assert.equal(wrong(put(PLAIN, 'body', Array(6).fill({ x: 80, y: 60, w: 90, h: 70 }))), ''); assert.equal(wrong(put(PLAIN, 'legs', [...PLAIN.legs, ...Array.from({ length: 57 }, (_, i) => ['L' + i, i % 29, 1 + (i / 29 | 0)])])), '', '60 legs fit');
  assert.equal(wrong({ ...PLAIN, put: undefined, row: undefined }), ''); assert.equal(wrong({ job: 'Lamp', me: 'the lamp', legs: PLAIN.legs.slice(0, 2), row: ['1'], body: PLAIN.body }), '', 'two legs need no put');
  assert.equal(wrong({ job: 'Cap', me: 'the cap', legs: PLAIN.legs.slice(0, 2), body: PLAIN.body, ways: [{ from: '1', to: '2', one: 1, cap: 16 }] }), '', 'cap allowed on breadboard');
  assert.match(wrong({ job: 'Cap', me: 'the cap', legs: PLAIN.legs.slice(0, 2), body: PLAIN.body, ways: [{ from: '1', to: '2', cap: 0 }] }), /cap must be/);
  assert.match(wrong({ job: 'Lamp' }), /legs must be a list/); assert.match(wrong({ ...SOLDER, legs: [['1', 0, 0]] }), /body must be/, 'legs beside solder are checked too'); assert.match(wrong({ like: 'whole', solder: SOLDER.solder, body: 5 }), /body must be/, 'and so is a copy');
  js(`delete FIT.thing`); wrong({ like: 'whole', io: 99 }); wrong(SOLDER); assert.equal(js(`String(FIT.thing)`), 'undefined', 'a wrong fit, or one without legs, is not used');
});

const MAIN = { solder: { me: 'the board', legs: [['3V3', 0, 0], ['5V', 1, 0], ['GND', 2, 0], ['D1', 3, 0], ['VIN', 4, 0]], supply: { '3V3': { volts: 3.3, spare: 300, src: 0 }, '5V': { volts: 5, usb: true }, VIN: { volts: 7 } }, charge: 4.2, pin: { volts: 3.3, ma: 20, most: 3.6, low: .8, high: 2.4, reads: 3.1, measure: ['D1'], src: 0 } } };
const COPY = structuredClone;
test('the numbers of a main board for solder', () => {
  each(MAIN, 'thing', [
    ...[undefined, ['3V3', '5V'], {}, 5, { '3V3': 3.3 }].map(v => ['solder.supply', v, v ? /supply must name each pin that gives power/ : /pin is only for a main board/]), ['solder.legs', MAIN.solder.legs.filter(l => l[0] != 'GND'), /needs a leg GND/],
    ['solder.supply.5V', 5, /supply must name each pin that gives power/], ['solder.supply.D9', { volts: 3 }, /supply, D9: it must be a leg/], ['solder.supply.GND', { volts: 3 }, /supply, GND: .*not GND/], ['solder.supply.3V3.volts', undefined, /3V3: volts must be/], ['solder.supply.VIN.volts', .4, /VIN: volts must be/], ['solder.supply.VIN.volts', 30.1, /volts must be/],
    ['solder.supply.3V3.volts', 3, /3V3: its name and volts do not say the same/], ['solder.supply.5V.volts', 5.1, /do not say the same/], ['solder.supply.5V.spare', 0, /5V: spare must be/], ['solder.supply.5V.spare', 5001, /spare must be/], ['solder.supply.5V.usb', 'yes', /5V: usb must be true/], ['solder.supply.5V.src', 1, /5V: src must be the number/], ['solder.supply.5V.color', 1, /color is not a field/],
    ['solder.charge', 0, /charge must be at how many volts/], ['solder.charge', 31, /charge must be/], ['solder.chargeMa', 0, /chargeMa must be/], ['solder.chargeMa', 5001, /chargeMa must be/], ['solder.spare', 300, /spare is not a field/], ['solder.pin', undefined, /a main board needs pin/], ['solder.pin', 5, /a main board needs pin/], ['solder.pin.color', 1, /color is not a field/], ['solder.pin.src', 1, /pin: src must be the number/],
    ...[undefined, 0, 501].map(v => ['solder.pin.ma', v, /pin: ma must be/]), ...[undefined, .4, 3.7].map(v => ['solder.pin.volts', v, /pin: volts must be/]), ...[undefined, 3.2, 61].map(v => ['solder.pin.most', v, /most must be/]), ...[undefined, 0, 2.4, 2.5].map(v => ['solder.pin.low', v, /pin: low and high must be/]), ...[undefined, .7, 3.4].map(v => ['solder.pin.high', v, /pin: low and high must be/]),
    ...[undefined, 0, 3.7].map(v => ['solder.pin.reads', v, /pin: reads must be/]), ...[undefined, ['D9'], ['D1', 'D9'], 'D1'].map(v => ['solder.pin.measure', v, /measure must list/]),
  ]);
  for (const [path, v] of [['solder.charge', undefined], ['solder.chargeMa', 100], ['solder.chargeMa', 5000], ['solder.supply.3V3.drop', .2], ['solder.supply.3V3.boost', true], ['solder.pin.all', 100], ['solder.pin.groups', [{ pins: ['D1'], out: 50, in: 50 }]], ['solder.pin.measure', []], ['solder.pin.most', 3.3], ['solder.pin.high', 3.3], ['solder.pin.reads', 3.6], ['solder.supply.5V.spare', 5000], ['solder.pin.ma', 500]]) assert.equal(wrong(put(MAIN, path, v)), '', path);
  each(MAIN, 'thing', [['solder.supply.3V3.drop', -1, /drop must be/], ['solder.supply.3V3.drop', 11, /drop must be/], ['solder.supply.3V3.boost', 'yes', /boost must be/], ['solder.pin.all', 0, /pin: all must be/], ['solder.pin.groups', [{ pins: ['D9'], out: 50 }], /pin: groups must be/], ['solder.pin.groups', [{ pins: ['D1'] }], /pin: groups must be/], ['solder.pin.groups', [{ pins: ['D1'], out: 0 }], /pin: groups must be/]]);
  const BAT = { solder: { me: 'the battery', power: [3, 4.2], recharge: true, chargeMax: 250 } };
  assert.equal(wrong(BAT), ''); assert.equal(wrong({ solder: { me: 'the battery', power: [1.1, 1.5], recharge: false } }), '');
  each(BAT, 'bat', [['solder.recharge', 'yes', /recharge must be true or false/], ['solder.chargeMax', 0, /chargeMax must be/], ['solder.chargeMax', 10001, /chargeMax must be/], ['solder.power', undefined, /chargeMax.*power|recharge.*power/]]);
  assert.match(wrong({ solder: { me: 'the battery', power: [1.1, 1.5], recharge: false, chargeMax: 100 } }), /chargeMax/);
  const called = (name, volts) => { const c = COPY(MAIN); c.solder.legs[4][0] = name; delete c.solder.supply.VIN; c.solder.supply[name] = { volts }; return wrong(c); }; // Only a whole name such as 12V or 1V8 is a voltage
  assert.match(called('12V', 5), /12V: its name and volts do not say the same/); assert.match(called('1V8', 8), /do not say the same/); for (const [n, v] of [['12V', 12], ['1V8', 1.8], ['A5V', 7], ['5V_A', 7]]) assert.equal(called(n, v), '', n);
  assert.equal(wrong({ ohm: 10, checks: [['check', 'A', 'B']], help: [['A', 'B']] }), ''); for (const v of [.01, 50]) assert.equal(wrong({ ohm: 10, watt: v }), ''); for (const v of [0, 51, '1']) assert.match(wrong({ ohm: 10, watt: v }), /watt must be how many W/); assert.match(wrong({ like: 'whole', watt: .25 }), /watt goes with ohm/);
});

test('the edges of a board, a screen and a plug', () => {
  const many = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['P' + i, [i % 40, 5 + (i / 40 | 0)]])), pins = { ...BOARD.board.pins, ...many(73) }, G = ['D2~', 'D1'];
  assert.equal(Object.keys(pins).length, 80 - 1); each(put(BOARD, 'board.pins', { ...pins, LAST: [63, 43] }), 'board', [['board.pins.MORE', [1, 1], /pins must give/]]); // 80 pins fit, and each one can be 3 mm outside
  each(BOARD, 'board', [['board.pins', { ...BOARD.board.pins, 'A B': [1, 1] }, /pins must give/], ['board.pins', { ...BOARD.board.pins, D9: [1, 1, 1] }, /pins must give/], ['board.pins', { ...BOARD.board.pins, D9: [63.1, 1] }, /pins must give/], ['board.pins', { ...BOARD.board.pins, 'x D9': [1, 1] }, /pins must give/], ['board.pins', { ...BOARD.board.pins, D9$: [1, 1] }, /pins must give/],
    ['board.hubs', { ...BOARD.board.hubs, '3V3': ['D9'] }, /hubs must list/], ['board.hubs', { ...BOARD.board.hubs, VIN: ['D1'] }, /hubs must list/], ['board.hubs', { ...BOARD.board.hubs, '3V3': ['D1'] }, /must not name a pin for power or ground/], ['board.same', [['SDA', 'A0'], ['D1']], /same must be/], ['board.near', { GND: 'here', D9: 'there' }, /near must say/], ['board.start', [BOARD.board.start[0], { t: 'Only a title' }], /start must be/], ['board.start.0.url', ['see https://maker.example/app', 'Get it'], /start must be/], ['board.start.0.url', ['https://maker.example/app now', 'Get it'], /start must be/]]);
  assert.equal(wrong(put(BOARD, 'board.can.any', G), 'board'), '');
  assert.equal(wrong(put(BOARD, 'board.groups', [{ pins: ['D1', 'D2~'], out: 80, in: 60 }]), 'board'), '');
  each(BOARD, 'board', [['board.groups', [{ pins: ['D9'], out: 50 }], /groups must be/], ['board.groups', [{ pins: ['D1'] }], /groups must be/], ['board.groups', [{ pins: ['D1'], in: 0 }], /groups must be/]]);
  each(SCREEN, 'screen', [['screen.shows.at', [8, 6], /shows needs/], ['screen.shows.size', [64], /shows needs/], ['screen.shows.first', [2], /shows needs/], ['screen.shows.glow', ['#3f6bff', 'blue'], /glow must be/], ['screen.shows.glow', ['x#3f6bff'], /glow must be/], ['screen.shows.glow', ['#3f6bff0'], /glow must be/]]);
  assert.equal(wrong(put(SCREEN, 'screen.sight', undefined), 'screen'), '');
  const two = put(SOLDER, 'solder.gets', [['1', 2.7, 3.6], ['3', 3, 3]]); each(two, 'thing', [['solder.gets.1', ['9', 3, 3], /gets must be/], ['solder.gets.1', ['3', 3, 3, 3], /gets must be/], ['solder.gets.1', 5, /gets must be/]]);
  const PLUG = { solder: { me: 'the battery', plug: { from: [[0, 1, 0], [2, 1, 0]], via: [[[5, 1, 5]], [[7, 1, 5]]] } } };
  each(PLUG, 'plug', [['solder.plug', 5, /plug must say/], ['solder.plug.from', [[0, 1, 0]], /plug must say/], ['solder.plug.from', [[0, 1, 0], [2, 1]], /plug must say/], ['solder.plug.from', [[0, 1, 0], [2, 1, 0], [3, 1, 0]], /plug must say/], ['solder.plug.from', undefined, /plug must say/], ['solder.plug.via.1', [[7, 1]], /plug must say/], ['solder.plug.via.1', Array(13).fill([7, 1, 5]), /plug must say/]]);
  each({ solder: { board: { cols: 20, rows: 14, size: [60, 40], most: 3, posts: [[27, 17, 3], [-27, 17, 3]] } } }, 'thing', [['solder.board.posts.1', [1, 2], /board needs/]]);
});

test('the records become legs, limits and models, and nothing stays from before', async () => {
  const part = (id, more) => ({ id, rev: 1, name: id, type: 'Tools', owned: 1, ...more }), LED = l => ({ job: 'Light', me: 'the light', legs: l, body: [{ x: 0, y: 0, r: 2, a: [0, 0], b: [1, 0] }] });
  const go = await load({ part: [part('one', { fit: { ohm: 1 } }), part('ten', { fit: { ohm: 1e7 } }), part('low', { fit: { ohm: .5 } }), part('red', { fit: LED([['plus', 0, 0], ['minus', 1, 0]]) }), part('words', { fit: { job: 'A job' } }),
    part('src', { src: [{ name: 'Notes', url: '' }, { name: 'Sheet', url: 'https://maker.example/a' }], fit: { ...LED([['a', 0, 0], ['b', 3, 0]]), checks: [['check', 'A', 'B', 1], ['check', 'C', 'D', ''], ['check', 'E', 'F']] } })] }), get = x => JSON.parse(go(`JSON.stringify(${x})`));
  assert.deepEqual(get(`[0, .99, 1, 220, 1e7, 1e7 + 1, undefined].map(hasBands)`), [false, false, true, true, true, false, false]);
  assert.deepEqual(get(`['one', 'ten', 'low', 'red', 'words'].map(k => [P[k].m3?.[0] ?? null, !!FIT[k], PADS[k]?.ways[0].ohm ?? null])`), [['res', true, 1], ['res', true, 1e7], [null, false, null], [null, true, null], [null, false, null]]);
  assert.deepEqual(get(`FIT.src.checks.map(c => c[3])`), ['src/1', '', '']); assert.deepEqual(get(`FIT.src.turns`), [0, 2]);
  go(`FIT.old = PADS.old = {}; takeFits()`); assert.deepEqual(get(`[FIT.old ?? null, PADS.old ?? null]`), [null, null]);
  // The ready-made LED fits only two legs next to each other
  const led = (l, m3 = ['led']) => get(`inLed({ p: ${J({ m3 })}, f: ${J({ legs: l })} })`);
  assert.equal(led([['+', 0, 0], ['-', 1, 0]]), true); for (const l of [[['+', 0, 0], ['-', 2, 0]], [['+', 1, 0], ['-', 1, 0]], [['+', 0, 0], ['-', 1, 1]], [['+', 0, 0], ['-', 1, 0], ['x', 2, 0]]]) assert.equal(led(l), false, J(l)); assert.equal(led([['+', 0, 0], ['-', 1, 0]], ['dip', 8]), false); assert.equal(get(`inLed({ p: {}, f: { legs: [] } })`), false);
});

test('a wire says how many A it can take, and nothing else', async () => {
  const go = await load({ part: [{ id: 'cord', rev: 1, name: 'Cord', type: 'Wires and sockets', owned: 1 }, { id: 'lamp', rev: 1, name: 'Lamp', type: 'Lights', owned: 1 }] }), bad = (own, id = 'cord') => JSON.parse(go(`JSON.stringify(wrongFit(${J(id)}, ${J(own)}))`)).join('\n');
  assert.equal(bad({ amps: .8 }), ''); assert.equal(bad({ amps: .01 }), ''); assert.equal(bad({ amps: 100 }), ''); for (const v of [0, .009, 101, '1', null]) assert.match(bad({ amps: v }), /amps must be how many A/);
  assert.match(bad({ amps: 1, me: 'the cord' }), /with amps, use no other field/); assert.match(bad({ amps: 1 }, 'lamp'), /only for a part of the kind Wires and sockets/);
});

test('four wires of a screen lie next to each other, and none crosses another', async () => {
  const go = await load({ part: [{ id: 'screen', rev: 1, name: 'screen', type: 'Tools', owned: 1, fit: SCREEN }] }), pins = Object.values(SCREEN.screen.pins), [X, Y] = SCREEN.screen.at, get = x => JSON.parse(go(`JSON.stringify(${x})`));
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), meet = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
  for (const [what, to] of Object.entries({ right: i => [X + 12 + i * 8, 62], left: i => [X - 65 + i * 5, 60] })) {
    const l = pins.map(([x, y], i) => get(`FIT.screen.path(${J([X + x, Y + y])}, ${J(to(i))})`));
    l.forEach((w, i) => { assert.deepEqual(w.at(-1), to(i)); assert.deepEqual(w[0].map(v => +v.toFixed(3)), [+(X + pins[i][0] - 6.6).toFixed(3), +(Y + pins[i][1]).toFixed(3)], 'it leaves to the left'); assert.ok(w.slice(1, -2).every(q => q[0] < X), what + ': it goes around the screen'); });
    l.forEach((v, i) => l.slice(i + 1).forEach((w, j) => { for (let a = 1; a < v.length; a++) for (let b = 1; b < w.length; b++) assert.ok(!meet(v[a - 1], v[a], w[b - 1], w[b]), `${what}: wires ${i} and ${i + 1 + j}`); }));
  }
});

test('groups of pins with one limit: each wrong one is found, also beside a right one', () => {
  const ok = { pins: ['D1'], out: 50, in: 50 }, MAIN2 = put(put(MAIN, 'solder.legs', [...MAIN.solder.legs, ['D2', 5, 0]]), 'solder.pin.groups', [ok]), all = g => [[5], [ok, 5], [ok, { pins: ['D1'] }], [ok, { ...ok, color: 1 }], [ok, { pins: [], out: 5 }], [ok, { pins: 'D1', out: 5 }], [ok, { out: 5 }], [ok, { pins: ['D1', 'D9'], out: 5 }], [{ pins: ['D9'], out: 5 }, ok], [{ ...ok, out: 0 }], [{ ...ok, in: 0 }], [{ ...ok, out: 5001 }], [{ ...ok, in: 5001 }], [{ ...ok, in: 'x' }], [], 5].map(v => [g, v, /groups must be a list of/]);
  each(put(BOARD, 'board.groups', [ok]), 'board', all('board.groups')); each(MAIN2, 'thing', all('solder.pin.groups'));
  for (const g of [{ pins: ['D1'], out: 1 }, { pins: ['D1'], in: 1 }, { pins: ['D1'], out: 5000, in: 5000 }]) { assert.equal(wrong(put(BOARD, 'board.groups', [ok, g]), 'board'), '', J(g)); assert.equal(wrong(put(MAIN2, 'solder.pin.groups', [ok, g])), '', J(g)); }
});
test('more wrong things that an agent could send: each one is named, and nothing breaks', () => {
  const PLAIN = { job: 'Sensor', me: 'the sensor', put: 'The flat side is away.', legs: [['1', 0, 0], ['2', 1, 0], ['3', 2, 0]], body: [{ x: 1, y: 0, w: 5, h: 2 }], flat: [0, 1], tall: 5, needs: 5, printed: true };
  each(PLAIN, 'thing', [['color', 1, /color is not a field/], ['legs', [['1', 0, 0], ['2', 1, 0], ['2', 2, 0]], /legs must be a list/], ['legs', [['1', 0, 0], ['2', 1, 0], ['3', 1, 0]], /two legs are in the same hole/], ['legs', [null, ['1', 0, 0]], /legs must be a list/], ['legs', [['1', 0, 0, 0], ['2', 1, 0]], /legs must be a list/], ['row', [1, '1'], /row must be a list of legs/], ['row', '123', /row must be a list/], ['ways', [5], /ways must be a list/], ['ways', 'x', /ways must be a list/], ['ways', [{ from: '1', to: '2' }, 5], /ways must be a list/],
    ['flat', [1, 1], /flat must be/], ['flat', [0, 0], /flat must be/], ['flat', [1, .5], /flat must be/], ['tall', .4, /tall must be a number from 0.5 to 60/], ['tall', 61, /tall must be/], ['needs', .9, /needs must be a number from 1 to 24/], ['needs', 25, /needs must be/], ['put', 5, /put must be text/], ['open', 5, /open must be text/], ['printed', 'yes', /printed must be/]]);
  for (const f of [[0, -1], [-1, 0]]) assert.equal(wrong(put(PLAIN, 'flat', f)), ''); assert.equal(wrong(put(PLAIN, 'printed', false)), ''); assert.equal(wrong(put(PLAIN, 'row', [])), ''); assert.match(wrong({ like: 'nobody' }), /like must be the id/); assert.match(wrong(5), /it must be a set of named fields/); assert.match(wrong({ amps: 5 }, 'nobody'), /amps is only for/);
  assert.equal(wrong({ ohm: 220, watt: .25, checks: [['check', 'A title', 'A text.']], help: [['Hot', 'Unplug it.']] }), ''); assert.match(wrong({ ohm: 220, job: 'Lamp' }), /with ohm, use only watt, checks and help/); assert.match(wrong(put(SOLDER, 'solder.recharge', true)), /recharge goes with power/); for (const x of [1.5, 'm']) assert.match(wrong(put(SOLDER, 'solder.legs', [['1', 0, 0], ['2', x, 0]])), /solder: legs must be a list/); assert.match(wrong(put(SOLDER, 'solder.legs', [null])), /solder: legs must be a list/);
  const S = slim(); assert.match(wrong(put(S, 'legs', S.legs.map(([n, x, y]) => [n, x, y && Math.sign(y) * 2])), 'board'), /cannot stand in a breadboard/); const named = n => { const c = JSON.parse(J(S).replaceAll('"D20"', J(n))); delete c.board.num[n]; return wrong(c, 'board'); };
  for (const n of ['12', 'A11', 'A12']) assert.equal(named(n), '', `${n} says its number`); for (const n of ['B12', '1X', 'A1B']) assert.match(named(n), new RegExp(`the number in the program for ${n}$`, 'm'));
  assert.equal(wrong(put(put(SCREEN, 'screen.shows.size', [2 + 15 * 3.6 + 2.95, 2 + 6 + 5.55]), 'screen.shows.glow', ['#3f6bff']), 'screen'), '', 'the last letter ends just at the edge');
  // contact, cutLoss, holder, and solder.pin.num validation
  assert.equal(wrong(put(PLAIN, 'contact', 'pin')), '');
  assert.match(wrong(put(PLAIN, 'contact', 'plug')), /contact must be one of: pin, socket, pad, lead/);
  assert.equal(wrong(put(PLAIN, 'holder', { volts: [2, 3.6], charge: false })), '');
  assert.equal(wrong(put(PLAIN, 'holder', { charge: false })), '');
  assert.equal(wrong(put(PLAIN, 'holder', { volts: [3, 3] })), '');
  assert.equal(wrong(put(PLAIN, 'holder', { volts: [3, 4.2], charge: 4.2, chargeMa: 20 })), '');
  assert.match(wrong(put(PLAIN, 'holder', 'bad')), /holder: must be a set of named fields/);
  assert.match(wrong(put(PLAIN, 'holder', { charge: 'yes' })), /charge must be false/);
  assert.match(wrong(put(PLAIN, 'holder', { charge: false, chargeMa: 10 })), /chargeMa must be/);
  assert.match(wrong(put(PLAIN, 'holder', { volts: [5, 2] })), /volts must be/);
  assert.equal(wrong({ solder: { me: 'the header', row: 40, cutLoss: 0, contact: 'pin' } }), '');
  assert.equal(wrong({ solder: { me: 'the header', row: 40, cutLoss: 1, contact: 'socket' } }), '');
  assert.match(wrong({ solder: { me: 'the header', row: 40, contact: 'plug' } }), /solder: contact must be one of/);
  assert.match(wrong({ solder: { me: 'the header', row: 40, cutLoss: 2 } }), /cutLoss must be 0 or 1/);
  assert.match(wrong(put(SOLDER, 'solder.cutLoss', 1)), /cutLoss must be 0 or 1/);
  assert.equal(wrong(put(SOLDER, 'solder.holder', { volts: [2, 3.6], charge: false })), '');
  assert.match(wrong(put(SOLDER, 'solder.holder', { charge: 'yes' })), /solder: holder: charge must be/);
  assert.equal(wrong(put(MAIN, 'solder.pin.num', { D1: 11 })), '');
  assert.match(wrong(put(MAIN, 'solder.pin.num', { D9: 11 })), /pin: num must be/);
});
