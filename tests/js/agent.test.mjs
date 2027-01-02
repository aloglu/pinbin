// What Pinbin says to the agent about its data: every mistake gets a sentence that says what to change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sample, text } from './load.mjs';

const { part, project } = sample();
const page = (more = [], instead) => load({ part: [...part, ...more], project }, { console: { log() {}, warn() {} } }, instead);
// Replace the search only. The agent still uses the real layout ranking.
const stubPlanner = fn => ({ 'node/planner.js': text('node/planner.js') + '\nplanner = ' + fn });
const js = await page(), night = project.find(p => p.id == 'night'), timer = project.find(p => p.id == 'timer'), meter = project.find(p => p.id == 'meter'), J = JSON.stringify, say = l => [...l].join('\n');
// A change of the project night, at a path such as with.led.part
const put = (o, path, v) => { const c = structuredClone(o), keys = path.split('.'), at = keys.slice(0, -1).reduce((x, k) => x[k], c); if (v === undefined) delete at[keys.at(-1)]; else at[keys.at(-1)] = v; return c; };
const about = (path, v, of = night) => say(js(`wrongData(${J(put(of, path, v))})`));

test('the two examples have nothing wrong, and their layouts stay', () => {
  for (const d of [night, timer]) {
    assert.equal(say(js(`wrongData(${J(d)})`)), '');
    const r = js(`checkOne(${J(d)}, false)`);
    assert.equal(r.wrong, undefined, J(r.wrong)); assert.equal(r.plan, undefined); assert.ok(r.steps.length > 20);
  }
});

test('data of a project: each mistake is named', () => {
  for (const [path, v, expect] of [
    ['board', 'nano', /board must be a main board that the parts know: uno\./], ['with', {}, /1 to 40 things/], ['with', Object.fromEntries(Array.from({ length: 41 }, (_, i) => ['r' + i, night.with.led])), /1 to 40 things/],
    ['stages', [], /1 to 4 stages/], ['stages', ['x'], /1 to 4 stages/], ['with.uno', night.with.led, /a word that Pinbin uses itself/], ['with.Led', night.with.led, /small letters/],
    ['with.led.color', 'red', /color is not a field/], ['with.led.part', 'sensor-a', /sensor-a cannot stand on a breadboard yet/], ['with.led.name', 'x'.repeat(31), /name must be text/], ['with.led.stage', 1, /number of a stage/], ['with.led.stage', '0', /number of a stage/],
    ['with.led.legs', null, /legs must say where/], ['with.led.legs.tip', 'GND', /it has no leg tip/], ['with.led.legs.plus', 'a b', /must go to a connection/], ['with.led.legs.plus', '(', /must go to a connection/], ['with.led.legs.plus', 5, /must go to a connection/], ['with.led.why', { plus: 5 }, /why must give/],
    ['with.other', { ...timer.with.lcd }, null], ['nets', { NOTHING: {} }, /nets can give a name/], ['nets.LIGHT', { color: 'red' }, /nets can give a name/], ['apart', [['led', 'nobody', 5]], /apart must be/], ['screen', ['a', 'b'], /no thing in with is one/],
    ['stages.0.name', '', /needs a name/], ['stages.0.wait', 5, /wait must be text/], ['stages.0.last2', 'x', /last2 is not a field/], ['stages.0.on', ['nobody'], /on must be a list of/], ['stages.0.try', 'x', /try must be a list/], ['stages.0.try.0.t', 'x'.repeat(41), /at most 40/],
    ['stages.0.try.0.b', 'x'.repeat(331), /at most 330/], ['stages.0.try.0.on', ['nobody'], /on must be a list of/], ['stages.0.try.0.res', [['Works', 'yes', 'Good']], /res must be a list/], ['stages.1', { name: 'More' }, /last must say/],
    ['help', [['a', 'b', ['nobody']]], /help must be/], ['checks', [['maybe', 'a', 'b', []]], /checks must be/], ['code', 'int a;', /setup and loop/], ['code', undefined, /setup and loop/],
    ['code', night.code.replace('LIGHT, glow', '9, glow'), /uses a pin number in “analogWrite\(9”/], ['code', night.code.replace(/const (byte|int) LIGHT\s*=\s*\d+;/, '#define LIGHT 9'), null],
    ['code', night.code.replace('void setup', 'const byte FAN = 4;\nvoid setup').replace('pinMode(', 'pinMode(FAN, OUTPUT); pinMode('), /uses the pin FAN, but no leg/],
  ]) if (expect) assert.match(about(path, v), expect, path); else assert.equal(about(path, v), '', path); // A screen can have any name
  assert.match(about('with.other', timer.with.lcd, timer), /only one screen fits/); assert.match(about('with.led.part', 'uno'), /is a main board\. Name it in board/);
  assert.equal(about('about', undefined) + about('help', undefined) + about('nets', undefined) + about('apart', undefined) + about('stages.0.try', undefined), '', 'these can be left out');
});

test('records with the British spelling from before 25 December 2026 give the same project', () => { // {colour X}, a color of a connection, Grey, and the wires of a build
  const british = d => JSON.parse(J(d).replaceAll('{color ', '{colour ').replaceAll('"color":', '"colour":').replaceAll('"Gray"', '"Grey"')), old = [timer, meter].map(british);
  for (const word of ['{colour ', '"colour":', '"Grey"']) assert.ok(J(old).includes(word), word);
  for (const [d, f] of [[timer, 'wrongData'], [meter, 'wrongSolder']]) {
    assert.equal(say(js(`${f}(${J(british(d))})`)), ''); const steps = x => J(js(`checkOne(${J(x)}, false)`)); assert.equal(steps(british(d)), steps(d));
  }
  assert.equal(js(`COLORS.Grey == COLORS.Gray && colorOf(COLORS.Grey) == 'gray' && !Object.keys(COLORS).includes('Grey')`), true); // Also the color of a real wire. The choice of colors shows it once
});

test('a project on a board for solder: each mistake is named', () => {
  const v = meter.variants[0], s = meter.stages, k = meter.with, look = (path, val) => say(js(`wrongSolder(${J(put(meter, path, val))})`)); assert.equal(look('goal', 'A clock.'), '');
  for (const [path, val, expect] of [
    ['with', {}, /1 to 40 things/], ['with.k', k.knob, /from 2 to 12/], ['with.knob.color', 'red', /color is not a field/], ['with.knob.part', 'uno', /does not know how uno sits/], ['with.knob.part', 'pcb-a', /does not know how pcb-a sits/], ['with.knob.me', 'x'.repeat(41), /me must be text/],
    ['with.capsensor.helps', 'nobody', /helps must name another thing/], ['with.capsensor.helps', 'capsensor', /helps must name another thing/], ['with.rowup.under', 'knob', /under is only for a row of sockets/], ['with.knob.under', 'main', /under is only for a row of sockets/], ['with.knob.edge', 'middle', /edge must be left, right, top or bottom/], ['with.bat.edge', 'left', /edge must be/], ['with.rowup.n', undefined, /n must say how many holes/], ['with.rowup.n', 41, /from 2 to 40/], ['with.knob.n', 2, /n is only for a thing without legs/], ['with.post.n', 0, /from 1 to 20/], ['with.bat.legs', { plus: 'BATP' }, /no legs that you can connect/],
    ['with.knob.legs', undefined, /legs must say where/], ['with.knob.legs', {}, /legs must say where/], ['with.knob.legs.tip', 'GND', /it has no leg tip/], ['with.knob.legs.A', 'a b', /must go to a connection/], ['with.knob.legs.A', 5, /must go to a connection/], ['with.main.legs.GND', 'BATN', /GND must go to GND/], ['with.main.legs.3V3', 'BATP', /3V3 must go to a connection with the name 3V3/], ['with.knob.legs.A', 'NEW', /only one leg goes to NEW, TURN_A/],
    ['with.r1.legs.1', 'VOLTS', /only one leg goes to VOLTS/], ['with.maintwo', { ...k.main, plug: undefined }, /only one main board/], ['with.battwo', k.bat, /only one battery/], ['nets.3V3', undefined, /its job must be power/], ['nets.BATP', undefined, /nets\.BATP: its job must be power/], ['nets.ON', undefined, /nets\.ON: its job must be power/], ['nets.NOTHING', {}, /nets can give/], ['nets.HALF.color', 'Pink', /nets can give/], ['nets.HALF.job', 'signal', /nets can give/],
    ['wiring', { 'screen.NO': ['A', 'B'] }, /wiring must give a leg/], ['wiring', { 'screen.SDA': ['A'] }, /wiring must give/], ['wiring', { 'screen.SDA': ['A', 'B', 'Pink'] }, /wiring must give/],
    ['variants', [v], /2 to 6 variants/], ['variants', [v, v], /same id/], ['variants.0.color', 'x', /color is not a field/], ['variants.0.id', 'V 2', /id must be/], ['variants.0.say', '', /needs a name, a title/], ['variants.0.about', 'x'.repeat(121), /about must be text/], ['variants.0.on', ['nobody'], /on must be a list/], ['variants.0.legs', { 'main.P5': 'NOTHING' }, /legs must send/], ['variants.0.wiring', { nobody: ['A', 'B'] }, /wiring must give/],
    ['solder', undefined, /solder must be the list/], ['solder', meter.solder.slice(1), /solder must also have: r1, r2/], ['solder', [...meter.solder, { on: ['knob'] }], /same thing two times/], ['solder.0.on', ['r1', 'r2', 'screen'], /main, screen go into sockets later|screen, main go into sockets later/], ['solder.0.t', 'x'.repeat(51), /t must be text/], ['solder.0.pts', ['nobody'], /pts must be a list of legs/], ['solder.0.x', 1, /x is not a field/],
    ['tests.0.a', 'nobody', /a and b must be two legs/], ['tests.0.b', meter.tests[0].a, /a and b must be two legs/], ['tests.0.res', undefined, /res must be "apart"/], ['tests.0.res', [['No beep', 'yes', 'Good']], /res must be a list/], ['tests.0.only', 'v9', /only must be the id of a variant/], ['tests.0.t', '', /needs a title/], ['tests.0.say', 'x'.repeat(121), /say must be text/],
    ['stages', [], /1 to 4 stages/], ['stages', [s[1]], /two stages or more/], ['stages', [s[1], s[0]], /battery comes in the last stage/], ['stages.0.name', '', /needs a name/], ['stages.0.try', [], /try must be a list/], ['stages.0.wait', 'x', /wait is not a field/], ['stages.0.try.0.b', 'x'.repeat(331), /at most 330/], ['stages.0.try.0.on', ['nobody'], /on must be a list/], ['stages.0.try.0.only', 'v9', /only must be/], ['stages.0.try.0.src', 'nobody', /src must be/], ['stages.0.try.0.side', 'top', /front or back/],
    ['stages.0.try.0.pts', ['nobody'], /pts must be/], ['stages.0.try.0.lift', ['nobody'], /lift must be/], ['stages.0.try.0.off', 'x', /off must be/], ['stages.0.try.0.res', [['Works', 'yes', 'Good']], /res must be a list/], ['stages.0.try.0.on', ['bat'], /battery comes in the last stage/],
    ['help', [['a', 'b', ['nobody']]], /help must be/], ['checks', [['maybe', 'a', 'b', []]], /checks must be/], ['checks', [['check', 'a', 'b', ['nobody']]], /on must be a list/], ['checks', [['check', 'a', 'b', [], 'nobody']], /src must be/], ['checks', [['check', 'a', 'b', [], undefined, 'v9']], /src must be|only must be/],
    ['wire', 'knob', /wire must be the id/], ['sources.sheet', ['A', 'not an address', ''], /sources must be/], ['trial.has', { nobody: 1 }, /trial must be/], ['trial.has', { 'board-a': 0 }, /trial must be/], ['apart', [], /only for a breadboard/], ['screen', ['a', 'b'], /only for a breadboard/], ['code', '', /code must be text/],
  ]) assert.match(look(path, val), expect, `${path} ${J(val)?.slice(0, 60)}`);
  for (const path of ['help', 'checks', 'wire', 'trial', 'about', 'variants.0.about', 'nets.HALF', 'wiring']) assert.equal(look(path, undefined), '', path + ' can be left out');
  js(`globalThis.was = PADS['board-a'].supply; PADS['board-a'].supply = { ...was, P9: { volts: 7 } }`); // A pin with another name gives power too. Its connection has the same name, and its wires come after the ground wires
  try { const other = structuredClone(meter); for (const o of Object.values(other.with)) for (const l of Object.keys(o.legs || {})) if (o.legs[l] == k.main.legs.P9) o.legs[l] = 'P9'; delete other.variants; delete other.nets[k.main.legs.P9]; const t = d => say(js(`wrongSolder(${J(d)})`)); assert.match(t(other), /nets\.P9: its job must be power/); other.nets.P9 = { job: 'power' }; assert.doesNotMatch(t(other), /P9/); assert.match(look('goal', 'A clock.'), /P9 must go to a connection with the name P9/); } finally { js(`PADS['board-a'].supply = was`); }
});
test('a project on a board for solder: one wrong thing between right ones, and texts that are too long', () => {
  const s = meter.stages, x = n => 'x'.repeat(n), look = (path, val) => say(js(`wrongSolder(${J(put(meter, path, val))})`)), more = (l, v) => [...l, v];
  for (const [path, val, expect] of [
    ['stages.0.try.0.on', ['main', 'bat'], /battery comes in the last stage/], ['stages', [s[0], { ...s[1], name: 'Too early' }, s[0]], /battery comes in the last stage/], ['stages', more(s, 5), /1 to 4 stages/], ['stages.0.try', more(s[0].try, 5), /try must be a list/], ['stages.0.try.0.pts', ['knob.A', 'nobody'], /pts must be/], ['stages.0.try.0.lift', ['main', 'nobody'], /lift must be/], ['stages.0.try.0.on', ['main', 'nobody'], /on must be a list/], ['stages.0.try.0.src', 'sheet nobody', /src must be/],
    ['solder', more(meter.solder, 5), /solder must be the list/], ['solder.0.pts', ['r1.1', 'nobody'], /pts must be a list of legs/], ['solder.0.b', x(331), /b must be text/], ['tests', 'x', /list of beep tests/], ['tests', more(meter.tests, 5), /list of beep tests/],
    ['wiring', { ...meter.wiring, 'screen.NO': ['A', 'B'] }, /wiring must give/], ['wiring', { 'sensor capsensor nobody': ['A', 'B'] }, /wiring must give/], ['nets.HALF.name', 5, /nets can give/], ['nets.HALF.what', 'x', /nets can give/], ['nets', undefined, /job must be power/],
    ['variants', more(meter.variants, 5), /2 to 6 variants/], ['variants.0.name', '', /needs a name, a title/], ['variants.0.title', x(61), /needs a name, a title/], ['variants.0.legs', { 'main.P5': null, nobody: null }, /legs must send/],
    ['help', [...meter.help, ['a', 'b', ['nobody']]], /help must be/], ['help', [['', 'b', ['main']]], /help must be/], ['help', [['a', '', ['main']]], /help must be/], ['help', [['a', 'b', ['main', 'nobody']]], /help must be/], ['checks', [...meter.checks, ['maybe', 'a', 'b', []]], /checks must be/], ['checks', [['check', 'a', 'b', [], 'sheet', 'v9']], /only must be the id/],
    ['sources.sheet', ['A', 'javascript:alert("http://a")', ''], /sources must be/], ['sources.sheet', ['A', 'http://a b', ''], /sources must be/], ['sources.sheet', [x(81), '', ''], /sources must be/], ['sources.sheet', ['A', '', 5], /sources must be/], ['sources.sheet', ['A', '', x(161)], /sources must be/], ['trial.name', '', /trial must be/], ['trial.has', { 'board-a': 1, nobody: 1 }, /trial must be/], ['trial.has', 5, /trial must be/],
    ...[['for', 61], ['by', 81], ['tag', 21], ['test', 331]].map(([k, n]) => [`with.knob.${k}`, x(n), RegExp(`${k} must be text`)]),
  ]) assert.match(look(path, val), expect, `${path} ${J(val)?.slice(0, 60)}`);
  for (const [path, val] of [['sources.sheet', ['A', 'http://a', x(160)]], ['with.knob.tag', x(20)], ['tests', undefined], ['with.rowup.under', 'main'], ...['left', 'right', 'top', 'bottom'].map(e => ['with.switch.edge', e])]) assert.equal(look(path, val), '', path);
  assert.match(say(js(`wrongSolder(${J(put(put(meter, 'with.badp', { part: 'nobody' }), 'with.rowup.under', 'badp'))})`)), /under is only for a row of sockets/);
});
test('a board for solder: the battery has a socket, and there are only a few switches', () => {
  const look = f => { const d = structuredClone(meter); f(d.with); return say(js(`wrongSolder(${J(d)})`)); }; assert.equal(look(() => {}), '');
  assert.match(look(t => { delete t.bat.plug; }), /with\.bat: plug must name the socket for the battery/); assert.match(look(t => { t.bat.plug = 'sensor'; }), /with\.bat: plug must name a socket with the legs plus and minus/); assert.match(look(t => { t.main.plug = 'tape'; }), /with\.main: plug must name a socket with the legs/);
  const more = n => t => { for (let i = 0; i < n; i++) t['more' + i] = { part: 'switch-a', legs: { 2: 'BATP', 3: 'ON' } }; }; assert.match(look(more(4)), /at most 4 switches fit/); assert.doesNotMatch(look(more(3)), /switches/);
});
test('a board for solder keeps its layout when right, blocks re-layout when stay is true, and plans a new one', () => {
  const one = (d, stay = false) => js(`checkOne(${J(d)}, ${stay})`), was = js('ST.v.meter');
  const r = one(meter); assert.equal(r.wrong, undefined, J(r.wrong)); assert.equal(r.plan, undefined); assert.ok(r.steps.length > 60); assert.equal(js('ST.v.meter'), was, 'the chosen variant stays');
  for (const t of ['screen-restart', 'keep-rst-at-3-3-v']) assert.ok(r.steps.includes(t), 'the steps of every variant'); assert.ok(r.check.includes('This variant needs a change in the program'));
  assert.equal(one(put(meter, 'plan', undefined), true).moved, 1, 'an in-progress build cannot get a new layout');
  const other = structuredClone(meter); Object.assign(other.with.main.legs, { P8: 'TURN_B', P9: 'TURN_A' }); assert.equal(one(other, true).moved, 1, 'a layout-changing edit on the desk is refused');
  const small = { id: 'mini', name: 'Mini filter', goal: 'A small filter.', board: 'pcb-a', with: { res: { part: 'r100000', legs: { 1: 'IN', 2: 'OUT' } }, cap: { part: 'c104', legs: { 1: 'OUT', 2: 'GND' } }, plug: { part: 'socket-a', edge: 'left', legs: { plus: 'IN', minus: 'GND' } } }, nets: { IN: { job: 'power' } }, solder: [{ on: ['res'], t: 'Place resistor' }, { on: ['cap'], t: 'Place capacitor' }, { on: ['plug'], t: 'Place socket' }], stages: [{ name: 'Look', try: [{ t: 'Look at it', b: 'Check the back.', side: 'back' }] }] };
  const planned = one(small); assert.equal(planned.wrong, undefined, J(planned.wrong)); assert.ok(planned.plan?.place?.plug && planned.plan?.wires?.all?.length == 3); assert.ok(planned.plan.place.plug.x <= 2);
  // A change from several boards to one cannot reuse the old board coordinates.
  const retired = structuredClone(planned.plan);
  retired.boards = { former: { at: [0, 0] } };
  for (const p of Object.values(retired.place)) Object.assign(p, { board: 'former', x: 100 });
  const replaced = one({ ...small, plan: retired });
  assert.equal(replaced.wrong, undefined);
  assert.equal(replaced.plan.boards, undefined);
  for (const id of Object.keys(small.with)) assert.ok(replaced.plan.place[id].x < 100 && !replaced.plan.place[id].board);
  const grouped = structuredClone(small);
  grouped.solder = [{ on: ['res', 'cap'] }, { on: ['plug'] }];
  grouped.with.res.name = 'First filter';
  grouped.with.cap.name = 'Second filter';
  const group = one(grouped);
  assert.equal(group.wrong, undefined, J(group.wrong));
  assert.equal(group.plan.individualMounts, true);
  assert.ok(group.steps.includes('first-filter') && group.steps.includes('second-filter'));
  assert.deepEqual([...one({ ...grouped, plan: group.plan }).steps], [...group.steps]);
  const kept = one({ ...small, plan: planned.plan }); assert.equal(kept.wrong, undefined); assert.equal(kept.plan, undefined, 'saved solder plan is kept');
  const broken = structuredClone(small); broken.with.row1 = { part: 'row-a', n: 5 }; broken.solder.push({ on: ['row1'], t: 'Place row' });
  assert.match(say(one(broken).wrong), /Pinbin found no layout\. row1 has no matching row/);
  assert.match(say(one(put(meter, 'about', 'Look at {at nobody.1}.')).wrong), /nothing is called nobody\.1/); assert.match(say(one(put(meter, 'variants.1.about', '{pin NOTHING}')).wrong), /no pin is connected to NOTHING/, 'also in a variant that nobody looks at');
  assert.match(say(one(put(meter, 'solder.1.t', 'Two 100 kΩ resistors')).wrong), /two steps have the same title: two-100-k-resistors.*solder\[\]/); assert.match(say(one(put(meter, 'checks.0.0', 'stop')).wrong), /Stop\. The plug of a battery/);
  assert.match(say(one(put(meter, 'with.rowup.n', undefined)).wrong), /n must say/);
  assert.equal(say(js(`wrongSolder(${J(put(put(meter, 'with.rowup.under', 'main'), 'with.switch.edge', 'left'))})`)), '');
});

test('the steps before a change get the parts of that time, and those after it the new parts', async () => {
  const one = await page(), led = part.find(p => p.id == 'ledr'), of = fit => ({ part: [...part, { ...led, id: 'lamp', name: 'Lamp', fit: { like: 'ledr', ...fit } }], project: [put(night, 'with.led.part', 'lamp'), meter] });
  const test = t => ({ test: { t, legs: ['plus', 'minus'], b: 'Touch both legs.', res: [['It lights', 'ok', 'Good.'], ['Nothing', 'stop', 'Turn it.']] } });
  const r = one(`checkAll(${J(of(test('Test the lamp')))}, ${J(of(test('Look at the lamp')))}, ['night', 'meter'], ['lamp'], [])`), { night: n, meter: k } = r.projects;
  assert.equal(say(r.wrong) + (n.wrong || '') + (k.wrong || ''), ''); assert.deepEqual([...k.old], [...k.steps]);
  assert.ok(n.old.includes('test-the-lamp') && !n.old.includes('look-at-the-lamp')); assert.ok(n.steps.includes('look-at-the-lamp') && !n.steps.includes('test-the-lamp'));
  assert.deepEqual([...one(`checkAll({ part: [], project: [] }, ${J({ part, project: [night] })}, ['night'], [], [])`).projects.night.old], [], 'a new project had no steps');
});

test('a resistor with an impossible value gets an answer, and no endless search', async () => {
  const one = await page();
  for (const ohm of [-5, 0, 0.5, 1e8]) assert.match(say(one(`checkAll({ part: [], project: [] }, ${J({ part: [...part, { ...part[0], id: 'odd', fit: { ohm } }], project: [] })}, [], ['odd'], [])`).wrong), /ohm must be a number from 1/, String(ohm));
});

test('the text screen: every letter has its dots, and other signs are refused', () => {
  const dots = js('DOTS'), all = Array.from({ length: 94 }, (_, i) => String.fromCharCode(32 + i)).filter(c => c != '\\');
  for (const c of [...all, '°']) { assert.equal(dots[c]?.length, 5, c); assert.ok(c == ' ' || dots[c].some(x => x), `${c} is empty`); assert.ok(dots[c].every(x => x >= 0 && x < 256), c); }
  assert.equal(new Set(all.map(c => String(dots[c]))).size, all.length, 'no two letters look the same');
  // The dots of the maker’s sheet, HD44780U, table 4 (ROM code A00), from top to bottom
  const draw = c => Array.from({ length: 7 }, (_, y) => [...dots[c]].map(x => x >> y & 1 ? '#' : '.').join('')).join(' ');
  assert.equal(draw('H'), '#...# #...# #...# ##### #...# #...# #...#'); assert.equal(draw('R'), '####. #...# #...# ####. #.#.. #..#. #...#'); assert.equal(draw('L'), '#.... #.... #.... #.... #.... #.... #####');
  const say2 = f => { const d = structuredClone(timer); f(d); return say(js(`wrongData(${J(d)})`)); };
  assert.equal(say2(d => { d.screen = ['Water: 40.5 °C', 'Now 3 Soon 12']; }), '');
  assert.match(say2(d => { d.screen = ['Çay ☕', 'a~b']; }), /the text screen has no Ç ☕ ~\. .*also .*°/);
  for (const l of [['a'.repeat(17), ''], ['a'], 'ab', ['a', 5]]) assert.match(say2(d => { d.screen = l; }), /screen must be the 2 lines on the text screen, each with at most 16/);
});

test('a project with only what it must have still gets all its pages', () => {
  const small = { ...night, about: undefined, help: undefined, nets: undefined, apart: undefined, stages: [{ name: 'First try' }] };
  const r = js(`checkOne(${J(small)}, false)`);
  assert.equal(r.wrong, undefined, J(r.wrong));
});

const SONAR = { job: 'Distance', me: 'the distance sensor', legs: [['VCC', 0, 0], ['Trig', 1, 0], ['Echo', 2, 0], ['GND', 3, 0]], body: [{ x: 3.8, y: 2, w: 45, h: 8 }] };
test('fit of a part: each mistake is named', () => {
  const wrong = (own, id = 'thing') => say(js(`wrongFit(${J(id)}, ${J(own)})`));
  for (const ok of [{ ...SONAR, row: ['VCC', 'Trig'], flat: [0, 1], put: 'Turn the flat side {flat}.' }, SONAR, { ohm: 4700 }, { like: 'ledr', me: 'the green LED' }, { ...SONAR, printed: false, needs: 5 }, { ...SONAR, volts: [4.5, 5.5], io: 5, gives: ['Echo'], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 15 }], tall: 20, turns: [0], row: ['VCC', 'GND'], say: { VCC: 'first leg' }, why: { VCC: 'Power.' }, put: 'Push it in.', checks: [['check', 'a', 'b']], help: [['a', 'b']], test: { t: 'Test it', legs: ['VCC', 'GND'], b: 'Do it.', res: [['No beep', 'ok', 'Good.']] } }])
    assert.equal(wrong(ok), '', J(ok));
  for (const [own, expect] of [
    [[], /set of named fields/], [{ ...SONAR, size: 4 }, /size is not a field/], [{ like: 'motor' }, /like must be the id of another part/], [{ like: 'box' }, /like must be the id/], [{ like: 'ledy' }, /like must be the id/], [{ like: 'uno' }, /legs must be a list/], [{ ...SONAR, printed: 1 }, /printed must be/], [{ ...SONAR, needs: '5' }, /needs must be a number/], [{ ohm: 0 }, /ohm must be a number/], [{ ohm: 10, me: 'the x' }, /use only watt, checks and help/],
    [{ ...SONAR, legs: undefined }, /legs must be a list/], [{ ...SONAR, legs: [['a.b', 0, 0]] }, /legs must be a list/], [{ ...SONAR, legs: [['a', .5, 0]] }, /legs must be a list/], [{ ...SONAR, legs: [['a', 0, 0], ['a', 1, 0]] }, /legs must be a list/],
    [{ ...SONAR, legs: [['a', 1, 0]] }, /one leg must be at 0, 0/], [{ ...SONAR, legs: [['a', 0, 0], ['b', 0, 0]] }, /same hole/], [{ ...SONAR, body: [{ w: 5 }] }, /body must be/], [{ ...SONAR, body: 'rod' }, /body must be/], [{ ...SONAR, body: [{ a: [0], b: [0, 0], r: 1 }] }, /body must be/],
    [{ ...SONAR, job: '' }, /job must be/], [{ ...SONAR, me: 'sensor' }, /me must name it/], [{ ...SONAR, turns: [4] }, /turns must be/], [{ ...SONAR, gives: ['Out'] }, /gives must be a list of legs/], [{ ...SONAR, say: { Out: 'x' } }, /say must name legs/], [{ ...SONAR, why: { VCC: 5 } }, /why must give/],
    [{ ...SONAR, row: ['VCC', 'Trig'] }, /needs put/], [{ ...SONAR, flat: [1, 1] }, /flat must be/], [{ ...SONAR, flat: 'up' }, /flat must be/], [{ ...SONAR, tall: '20' }, /tall must be a number/], [{ ...SONAR, io: 0 }, /io must be a number/], [{ ...SONAR, volts: [5, 3] }, /volts must be/], [{ ...SONAR, volts: 5 }, /volts must be/], [{ ...SONAR, put: 5 }, /put must be text/], [{ ...SONAR, ways: [{ from: 'VCC', to: 'Out' }] }, /must be legs/],
    [{ ...SONAR, ways: [{ from: 'VCC', to: 'GND', ma: '9' }] }, /ma must be a number/], [{ ...SONAR, ways: 5 }, /ways must be a list/], [{ ...SONAR, test: { t: 'a' } }, /test needs/], [{ ...SONAR, checks: [['stop', 'a', 'b']] }, /checks must be/], [{ ...SONAR, help: ['a'] }, /help must be/],
  ]) assert.match(wrong(own), expect, J(own));
  assert.match(wrong({ like: 'thing' }), /like must be the id/, 'not itself');
});

test('power and signals of a part with its own numbers', () => {
  // The layout of the night light, with other numbers for its light sensor. Expected limits: 500 mA for a USB 2.0 device, and 200 mA for all pins (ATmega328P sheet).
  const checks = (fit, more = '') => js(`{ const was = FIT.ldr; FIT.ldr = { ...was, ...${J(fit)} }; ${more} const l = make(PLAN.night.data, PLAN.night.plan, PLAN.night.data.code).checks().map(c => c[0] + ': ' + c[1]); FIT.ldr = was; l.join('\\n') }`);
  assert.doesNotMatch(checks({}), /stop/);
  assert.match(checks({ volts: [3, 3.6] }), /stop: The light sensor does not fit 5 V/); assert.doesNotMatch(checks({ volts: [3, 5] }), /stop/); assert.match(checks({ volts: [5.1, 9] }), /stop: The light sensor does not fit/);
  assert.match(checks({ ways: [{ from: '1', to: '2', ma: 450 }] }), /stop: Everything together needs too much/); assert.doesNotMatch(checks({ ways: [{ from: '1', to: '2', ma: 300 }] }), /too much/);
  assert.doesNotMatch(checks({ ways: [{ from: '1', to: '2', ma: 385 }] }), /too much/); assert.match(checks({ ways: [{ from: '1', to: '2', ma: 390 }] }), /too much/); // The LED takes 14 mA more
  assert.match(checks({ ways: [] }), /check: Pinbin has no numbers for the light sensor/);
  const button = io => js(`{ const was = FIT.ledr; FIT.ledy = { ...was, io: ${io} }; const l = make({ ...PLAN.night.data, with: { ...PLAN.night.data.with, led: { part: 'ledy', legs: { plus: 'LIGHT', minus: 'GND' } } } }, PLAN.night.plan, PLAN.night.data.code).checks().map(c => c[1]); FIT.ledy = was; l.join('\\n') }`);
  assert.match(button(3.3), /The Arduino sends too much to/); assert.doesNotMatch(button(5), /The Arduino sends too much/);
});

// Only the electricity, without a layout. with: things, pins: connections that the program gives power to
const power = (things, pins) => js(`{ const d = { board: 'uno', with: ${J(things)} }; electric({ data: d, cast: castOf(d), program: ${J(pins.map(n => `const byte ${n} = 2; pinMode(${n}, OUTPUT);`).join('\n'))}, plan: { pin: ${J(Object.fromEntries(pins.map(n => [n, 'U.2'])))} }, LEG: {}, loose: {}, wires: () => [] }).filter(c => c[0] == 'stop').map(c => c[1]).join() }`);
test('all pins together, and a part that gets its power from a pin', () => {
  const lights = n => { const w = {}, l = []; for (let i = 0; i < n; i++) { l.push('P' + i); w['r' + i] = { part: 'r220', legs: { 1: 'P' + i, 2: 'j' + i } }; w['l' + i] = { part: 'ledr', legs: { plus: 'j' + i, minus: 'GND' } }; } return power(w, l); };
  assert.doesNotMatch(lights(14), /pins together/); assert.match(lights(15), /The pins together give too much/); // 13.6 mA each: 191 and 205 mA. The sheet allows 200.
  js(`FIT.low = { ...FIT.ldr, me: 'the sensor', volts: [3, 3.6], ways: [{ from: '1', to: '2', ma: 1 }] }; FIT.bus = { ...FIT.low, volts: undefined, io: 3.6 }; P.low = P.bus = P.ldr;`);
  assert.match(power({ s: { part: 'low', legs: { 1: 'ON', 2: 'GND' } } }, ['ON']), /does not fit 5 V/);
  assert.doesNotMatch(power({ s: { part: 'low', legs: { 1: 'between', 2: 'GND' } } }, ['ON']), /does not fit 5 V/); // Another part can lower it
  assert.match(power({ s: { part: 'bus', legs: { 1: 'SDA', 2: 'GND' } } }, []), /sends too much to the sensor/);
  assert.doesNotMatch(power({ s: { part: 'bus', legs: { 1: 'READ', 2: 'GND' } } }, []), /sends too much/);
});

test('two lights on one pin need a Stop, although each one alone is fine', () => { // 13.6 mA each. A pin of the Uno R3 is made for 20 mA (docs.arduino.cc/hardware/uno-rev3)
  const pair = (one, two, minus = 'GND', plus = 'ON') => power({ r1: { part: one, legs: { 1: plus, 2: 'a' } }, l1: { part: 'ledr', legs: { plus: 'a', minus } }, r2: { part: two, legs: { 1: plus, 2: 'b' } }, l2: { part: 'ledr', legs: { plus: 'b', minus } } }, ['ON']);
  assert.equal(pair('r220', 'r220'), 'LED 1 and LED 2 need more than a pin can give'); assert.match(pair('r220', 'r220', 'ON', '5V'), /need more than a pin can give/, 'also when the pin takes it in');
  assert.equal(pair('r220', 'r1000'), '', '13.6 and 3 mA'); assert.equal(pair('r220', 'r220', 'GND', '5V'), '', 'the + line can give more');
  const one = power({ r: { part: 'r220', legs: { 1: 'ON', 2: 'a' } }, l1: { part: 'ledr', legs: { plus: 'a', minus: 'GND' } }, l2: { part: 'ledr', legs: { plus: 'a', minus: 'GND' } } }, ['ON']); assert.equal(one, '', 'one resistor for both limits both');
  const turns = power({ r1: { part: 'r220', legs: { 1: 'ON', 2: 'a' } }, l1: { part: 'ledr', legs: { plus: 'a', minus: 'GND' } }, r2: { part: 'r220', legs: { 1: '5V', 2: 'b' } }, l2: { part: 'ledr', legs: { plus: 'b', minus: 'ON' } } }, ['ON']); assert.equal(turns, '', 'one is on when the pin is high, and the other when it is low');
  assert.equal(power({ b: { part: 'buzz', legs: { plus: 'ON', minus: 'GND' } }, r: { part: 'r220', legs: { 1: 'ON', 2: 'a' } }, l: { part: 'ledr', legs: { plus: 'a', minus: 'GND' } } }, ['ON']), 'The buzzer needs more than a pin can give', 'one sentence is enough');
});

test('a layout stays only if it is still right', () => {
  const kept = (change, d = night) => { const c = structuredClone(d); change(c.plan, c); return !js(`checkOne(${J(c)}, true)`).moved; }, end = (p, slot, to) => { const w = p.wires.find(w => w.slot == slot); w[w.a[1] == '.' ? 'a' : 'b'] = to; };
  assert.ok(kept(() => {}));
  assert.ok(!kept(p => p.wires.pop())); assert.ok(!kept(p => { p.place.btn.x = 40; })); assert.ok(!kept(p => { delete p.place.btn; })); assert.ok(!kept(p => { p.wires[0].net = 'GONE'; }));
  const free = js(`['U.4', 'U.7', 'U.8'].find(k => !PLAN.night.plan.wires.some(w => w.a == k || w.b == k))`), slot = night.plan.wires.find(w => w.net == 'LIGHT').slot;
  assert.ok(!kept(p => { p.pin.LIGHT = free; end(p, slot, free); }), 'this pin cannot dim a light');
});

test('a Stop, two equal titles and a missing layout are refused', async () => {
  const m = await page([{ id: 'r50', rev: 1, owned: 1, name: 'Resistor, 50 Ω', type: 'Small parts', fit: { ohm: 50 } }]), weak = structuredClone(night); weak.with.r220.part = 'r50';
  assert.match(say(m(`checkOne(${J(weak)}, false)`).wrong), /Stop\. Too much goes through the LED/);
  const shared = put(night, 'nets.BUTTON.name', 'Button');
  const r = js(`checkOne(${J(shared)}, false)`);
  assert.equal(r.wrong, undefined, J(r.wrong));
  assert.ok(r.steps.includes('button') && r.steps.includes('button-in-place'));
  const same = structuredClone(night); same.stages[0].try[1].t = same.stages[0].try[0].t;
  assert.match(say(js(`checkOne(${J(same)}, false)`).wrong), /two steps have the same title: cover-the-sensor.*stages\[\]\.try\[\]/);
  const full = structuredClone(night); delete full.plan;
  const none = await page([], stubPlanner(`() => ({ search: () => ({ judge: { score: 9, bad: [['joins', 'x', 'A', 'B']] } }) });`));
  assert.match(say(none(`checkOne(${J(full)}, false)`).wrong), /found no layout\. A and B touch\./);
  const nope = await page([], stubPlanner(`() => ({ search: () => null });`));
  assert.match(say(nope(`checkOne(${J(full)}, false)`).wrong), /found no layout\. A part does not fit on this breadboard\./);
});

test('a module that drives a wire itself keeps the pin steady', async () => {
  const m = await page([{ id: 'sonar', rev: 1, owned: 1, name: 'Distance sensor', type: 'Sensors', fit: { ...SONAR, gives: ['Echo'] } }]);
  assert.equal(say(m('wrongFit("sonar", P.sonar.fit)')), '');
  const d = { id: 'x', name: 'X', goal: 'x', board: 'uno', with: { sonar: { part: 'sonar', legs: { VCC: '5V', Trig: 'TRIG', Echo: 'ECHO', GND: 'GND' } } }, stages: [{ name: 'First try' }], code: 'const byte TRIG = 2;\nconst byte ECHO = 3;\nvoid setup() {\n  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT);\n}\nvoid loop() {}' };
  m(`var LAID = layoutOf(${J(d)}).plan`);
  const checks = `make(${J(d)}, LAID, ${J(d.code)}).checks().filter(c => c[0] == 'stop').map(c => c[1]).join()`;
  const W = m(`make(${J(d)}, LAID, ${J(d.code)}).wires().map(w => w.t + ': ' + w.A)`).join('\n'); // The names that are printed on the module
  assert.match(W, /Distance, Trig: hole \w+, [a-z ]+ the Trig pin of the distance sensor/); assert.match(W, /Distance ground: hole \w+, [a-z ]+ the GND pin of/);
  assert.match(m(`make(${J(d)}, LAID, ${J(d.code)}).steps()[1][1][0].b`), /^First read the names on it\. VCC goes into \w+, Trig goes into \w+, Echo goes into \w+ and GND goes into \w+\.$/);
  m('var was = FIT.sonar'); assert.equal(m(checks), '');
  m("FIT.sonar = { ...was, gives: ['Trig'] }"); assert.match(m(checks), /has nothing to rest on/);
  m('FIT.sonar = { ...was, gives: [] }'); assert.match(m(checks), /has nothing to rest on/);
});

test('what is open about a part stands in the project', async () => {
  const checks = async more => (await page([{ id: 'r470', rev: 1, owned: 1, name: 'Resistor, 470 Ω', type: 'Small parts', fit: { ohm: 470 }, ...more }]))(`make({ ...${J(night)}, with: { ...${J(night.with)}, r220: { part: 'r470', legs: { 1: 'LIGHT', 2: 'lamp' } } } }, PLAN.night.plan, PLAN.night.data.code).checks().filter(c => c[0] == 'check').map(c => c[1]).join()`);
  assert.doesNotMatch(await checks({}), /Resistor/); assert.match(await checks({ unsure: true }), /Nobody has checked your Resistor/); assert.match(await checks({ check: [{ title: 'One leg is short', say: 'Look.' }] }), /One leg is short/);
});

test('no layout: the answer says why', () => {
  assert.equal(js(`badSay([['no pin', 'LIGHT'], ['joins', 'x', 'A', 'B'], ['too close', 'a', 'b'], ['no pin', 'LIGHT']])`), 'LIGHT: no pin of the main board can do this job, or two connections want the same pin. A and B touch. a and b do not fit next to each other');
  const plan = text('node/planner.js'), kinds = [...plan.matchAll(/bad\.push\(\['([^']+)'/g)].map(m => m[1]);
  assert.ok(kinds.length > 5); for (const k of kinds) assert.ok(js(`'${k}' in BAD`), `${k} has no words`);
});

test('breadboard project rejects malformed sources and trial', () => {
  assert.match(js(`wrongData(${J({ ...night, sources: { s1: 'bad' } })}).join()`), /sources must be/);
  assert.match(js(`wrongData(${J({ ...night, trial: { name: 'Desk', has: { nope: 1 } } })}).join()`), /trial must be/);
  assert.equal(say(js(`wrongData(${J({ ...night, sources: { s1: ['Sheet', 'https://example.com', 'Official'] }, trial: { name: 'Desk test', has: { ledr: 1 } } })})`)), '');
});

test('breadboard project accepts up to 40 parts and falls back to all columns on a full-size breadboard', async () => {
  const forty = structuredClone(night), base = Object.keys(forty.with).length;
  for (let i = base; i < 40; i++) forty.with['l' + i] = { ...night.with.led, legs: { plus: 'lamp', minus: 'GND' } };
  assert.equal(Object.keys(forty.with).length, 40);
  assert.equal(say(js(`wrongData(${J(forty)})`)), '');
  const fullBoard = { id: 'long', rev: 1, owned: 1, name: 'Full breadboard', type: 'Boards to build on', shape: { ready: 'breadboard', size: 'full' } };
  const stub = `need => ({ search: o => { globalThis.__calls.push([need.most || 0, o.seed, o.ms]); if (need.most) return { judge: { score: 5, bad: [['too close', 'a', 'b']], crossings: 0, order: [] }, place: {}, desk: {}, wires: [], pin: {} }; return { judge: { score: 10, bad: [], crossings: 0, order: [] }, place: {}, desk: {}, wires: [], pin: {} }; } });`;
  const m = await page([fullBoard], stubPlanner(stub));
  m('globalThis.__calls = []');
  const d = structuredClone(night); delete d.plan; d.bread = 'long';
  const r = m(`layoutOf(${J(d)})`);
  assert.equal(r.bad, undefined); assert.ok(r.plan);
  const seen = JSON.parse(m('JSON.stringify(globalThis.__calls)'));
  assert.equal(seen[0][0] > 0, true, 'seed 1 tries columns near the main board first');
  assert.equal(seen[1][0], 0, 'seed 2 switches to the full breadboard immediately');
  assert.ok(seen.every(([, , ms]) => ms > 0 && ms <= 12000), 'every search stays time-bounded');
});

test('pre-layout checks stop faulty solder projects and duplicate authored titles before searching', async () => {
  const noSearch = {
    'node/solder-planner.js': text('node/solder-planner.js')
      + '\nplanSolder = () => { globalThis.__searched = (globalThis.__searched || 0) + 1; throw new Error("planSolder must not run"); };'
      + '\nrepairSolder = () => { globalThis.__searched = (globalThis.__searched || 0) + 1; throw new Error("repairSolder must not run"); };',
    'node/planner.js': text('node/planner.js')
      + '\nplanner = () => { globalThis.__searched = (globalThis.__searched || 0) + 1; throw new Error("planner must not run"); };',
  };
  // Invented 3.3 V main board, 2.0 V LED rated 20 mA, 10 Ω resistor: (3.3 - 2.0) / 10 = 130 mA > 20 mA -> Stop
  const extraParts = [
    { id: 'r10', rev: 1, owned: 5, name: 'Resistor, 10 Ω', type: 'Small parts', fit: { ohm: 10, watt: 0.25 } },
    { id: 'sled', rev: 1, owned: 5, name: 'Test LED', type: 'Lights and sound', fit: { solder: { me: 'the test LED', legs: [['plus', 0, 0], ['minus', 1, 0]], ways: [{ from: 'plus', to: 'minus', one: 1, v: 2, max: 20 }], put: 'Put its plus leg into {at plus} and its minus leg into {at minus}.' } } },
  ];
  const m = await page(extraParts, noSearch);
  m('globalThis.__searched = 0');

  // 1. Electrical Stop on a new solder project (over-current LED: 130 mA > 20 mA) fails before planSolder
  const badLed = {
    id: 'badled', name: 'Bad LED', goal: 'Too much current.', board: 'pcb-a',
    with: {
      main: { part: 'board-a', legs: { GND: 'GND', '3V3': '3V3' } },
      rowu: { part: 'row-a', n: 7, under: 'main' },
      rowd: { part: 'row-a', n: 7, under: 'main' },
      res: { part: 'r10', legs: { 1: '3V3', 2: 'LED_A' } },
      led: { part: 'sled', legs: { plus: 'LED_A', minus: 'GND' } },
    },
    nets: { '3V3': { job: 'power' } },
    solder: [{ on: ['rowu'] }, { on: ['rowd'] }, { on: ['res'] }, { on: ['led'] }],
    stages: [{ name: 'Try', try: [{ t: 'Check', b: 'Look.' }] }],
  };
  const rLed = m(`checkOne(${J(badLed)}, false)`);
  assert.match(say(rLed.wrong), /Stop\. Too much goes through the test LED/);
  assert.equal(m('globalThis.__searched'), 0);

  // 2. Electrical Stop ONLY in a second variant (reversed battery in variant b) fails before planSolder
  const badVar = structuredClone(meter); delete badVar.plan;
  badVar.variants[1].legs = { ...(badVar.variants[1].legs || {}), 'batsock.plus': 'BATN', 'batsock.minus': 'BATP' };
  const rVar = m(`checkOne(${J(badVar)}, false)`);
  assert.match(say(rVar.wrong), /Stop\. The battery is the wrong way around/);
  assert.equal(m('globalThis.__searched'), 0);

  // 3. Duplicate authored titles in solder[], tests[], and stages[].try[] fail before planSolder
  const dupSolder = structuredClone(meter); delete dupSolder.plan; dupSolder.solder[1].t = dupSolder.solder[0].t;
  assert.match(say(m(`checkOne(${J(dupSolder)}, false)`).wrong), /two steps have the same title:.*solder\[\] or tests\[\]/);
  const dupTest = structuredClone(meter); delete dupTest.plan; dupTest.tests[1].t = dupTest.tests[0].t;
  assert.match(say(m(`checkOne(${J(dupTest)}, false)`).wrong), /two steps have the same title:.*tests\[\]/);
  const dupTry = structuredClone(meter); delete dupTry.plan; dupTry.stages[0].try[3].t = dupTry.stages[0].try[2].t;
  assert.match(say(m(`checkOne(${J(dupTry)}, false)`).wrong), /two steps have the same title:/);
  assert.equal(m('globalThis.__searched'), 0);

  // 4. Same authored title in two different `only` variants is NOT a duplicate
  const splitOnly = structuredClone(meter); delete splitOnly.plan;
  splitOnly.stages[0].try.push({ t: 'Variant check', b: 'Check A.', only: 'a' }, { t: 'Variant check', b: 'Check B.', only: 'b' });
  assert.equal(m(`preSolderCheck(${J(splitOnly)})`), null);

  // 5. Saved solder layout that is still right keeps today's path (no pre-layout search)
  const kept = m(`checkOne(${J(meter)}, false)`);
  assert.equal(kept.wrong, undefined); assert.equal(kept.plan, undefined);
  assert.equal(m('globalThis.__searched'), 0);

  // 6. Breadboard duplicate authored titles in stages[].try[] fail before planner runs
  const dupBread = structuredClone(night); delete dupBread.plan;
  dupBread.stages[0].try[1].t = dupBread.stages[0].try[0].t;
  assert.match(say(m(`checkOne(${J(dupBread)}, false)`).wrong), /two steps have the same title: cover-the-sensor/);
  assert.equal(m('globalThis.__searched'), 0);
});

test('preSolderCheck gives no false Stop on multi-board, beside, standalone row, and in-holder battery projects', async () => {
  const extraParts = [
    { id: 'pin-row', rev: 1, owned: 5, name: 'Pin header', type: 'Wires and sockets', fit: { solder: { me: 'the pin header', row: 40, contact: 'pin' } } },
    { id: 'rtc', rev: 1, owned: 2, name: 'Clock module', type: 'Sensors', fit: { solder: { me: 'the clock', legs: [['VCC', 0, 0], ['GND', 1, 0]], gets: [['VCC', 3, 5.5]], ma: 2, holder: { volts: [2.5, 3.3], charge: false } } } },
    { id: 'coin', rev: 1, owned: 2, name: 'Coin cell', type: 'Power', fit: { solder: { me: 'the coin cell', power: [2.5, 3.0], recharge: false } } },
    { id: 'ff', rev: 1, owned: 10, name: 'Socket wire', type: 'Wires and sockets', fit: { amps: 1 } },
    { id: 'mf', rev: 1, owned: 10, name: 'Pin to socket', type: 'Wires and sockets', fit: { amps: 1 } },
  ];
  const m = await page(extraParts);
  const combo = {
    id: 'combo', name: 'Multi combo', goal: 'Two boards with beside main, standalone row, and coin cell.',
    board: 'pcb-a', boards: { b1: { part: 'pcb-a', name: 'Main board' }, b2: { part: 'pcb-a', name: 'Clock board' } },
    with: {
      main: { part: 'uno', beside: true, legs: { GND: 'GND', '5V': '5V' } },
      h1: { part: 'pin-row', n: 2, board: 'b1', legs: { 1: 'GND', 2: '5V' } },
      h2: { part: 'pin-row', n: 2, board: 'b2', legs: { 1: 'GND', 2: '5V' } },
      clk: { part: 'rtc', board: 'b2', legs: { VCC: '5V', GND: 'GND' } },
      cell: { part: 'coin', in: 'clk' },
    },
    nets: { '5V': { job: 'power' } },
    solder: [{ on: ['h1'] }, { on: ['h2'] }, { on: ['clk'] }],
    stages: [{ name: 'USB', try: [{ t: 'Check USB', b: 'Connect USB.' }] }, { name: 'Cell', try: [{ t: 'Insert cell', b: 'Add the coin cell.', on: ['cell'] }] }],
  };
  assert.equal(say(m(`wrongSolder(${J(combo)})`)), '');
  assert.equal(m(`preSolderCheck(${J(combo)})`), null);
});
