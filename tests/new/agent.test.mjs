// What Pinbin says to the agent about its data: every mistake gets a sentence that says what to change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { load, WORDS_ONLY } from './page.mjs';

const py = code => JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c', code], { cwd: new URL('../..', import.meta.url), maxBuffer: 1e8 }).toString());
const { part, project, SOLDERED } = py(`import json, tempfile
from pinbin.kinds import SOLDERED
from pinbin.store import Store
from tests.new.sample import fill
with tempfile.TemporaryDirectory() as d:
    fill(d, True)
    s = Store(d + "/pinbin.db"); a = s.all(); s.close()
print(json.dumps({"part": a["part"], "project": a["project"], "SOLDERED": SOLDERED}))`);
const page = (more = []) => load([...WORDS_ONLY, 'engine/plan.js', '../agent.js'], { part: [...part, ...more], project }, {
  SOLDERED, ST: { v: {}, wire: {}, tab: {}, at: {}, sel: null }, M3: undefined, structuredClone, paint() {}, console: { log() {}, warn() {} },
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
});
const js = page(), night = project.find(p => p.id == 'night'), timer = project.find(p => p.id == 'timer'), J = JSON.stringify, say = l => [...l].join('\n');
// A change of the project night, at a path such as with.led.part
const put = (o, path, v) => { const c = structuredClone(o), keys = path.split('.'), at = keys.slice(0, -1).reduce((x, k) => x[k], c); if (v === undefined) delete at[keys.at(-1)]; else at[keys.at(-1)] = v; return c; };
const about = (path, v, of = night) => say(js(`wrongData(${J(put(of, path, v))})`));

test('the two examples have nothing wrong, and their layouts stay', () => {
  for (const d of [night, timer]) {
    assert.equal(say(js(`wrongData(${J(d)})`)), '');
    const r = js(`checkOne(null, ${J(d)}, false)`);
    assert.equal(r.wrong, undefined, J(r.wrong)); assert.equal(r.plan, undefined); assert.ok(r.steps.length > 20);
  }
});

test('data of a project: each mistake is named', () => {
  for (const [path, v, expect] of [
    ['board', 'nano', /only for the Arduino Uno/], ['with', {}, /1 to 20 things/], ['with', Object.fromEntries(Array.from({ length: 21 }, (_, i) => ['r' + i, night.with.led])), /1 to 20 things/],
    ['stages', [], /1 to 4 stages/], ['stages', ['x'], /1 to 4 stages/], ['with.uno', night.with.led, /a word that Pinbin uses itself/], ['with.Led', night.with.led, /small letters/],
    ['with.led.colour', 'red', /colour is not a field/], ['with.led.part', 'aht', /aht cannot stand on a breadboard yet/], ['with.led.name', 'x'.repeat(31), /name must be text/], ['with.led.stage', 1, /number of a stage/], ['with.led.stage', '0', /number of a stage/],
    ['with.led.legs', null, /legs must say where/], ['with.led.legs.tip', 'GND', /it has no leg tip/], ['with.led.legs.plus', 'a b', /must go to a connection/], ['with.led.legs.plus', '(', /must go to a connection/], ['with.led.legs.plus', 5, /must go to a connection/], ['with.led.why', { plus: 5 }, /why must give/],
    ['with.screen', { ...timer.with.lcd }, /must have the name lcd/], ['nets', { NOTHING: {} }, /nets can give a name/], ['nets.LIGHT', { colour: 'red' }, /nets can give a name/], ['apart', [['led', 'nobody', 5]], /apart must be/], ['screen', ['a', 'b'], /screen must be/],
    ['stages.0.name', '', /needs a name/], ['stages.0.wait', 5, /wait must be text/], ['stages.0.last2', 'x', /last2 is not a field/], ['stages.0.on', ['nobody'], /on must be a list of/], ['stages.0.try', 'x', /try must be a list/], ['stages.0.try.0.t', 'x'.repeat(41), /at most 40/],
    ['stages.0.try.0.b', 'x'.repeat(331), /at most 330/], ['stages.0.try.0.on', ['nobody'], /on must be a list of/], ['stages.0.try.0.res', [['Works', 'yes', 'Good']], /res must be a list/], ['stages.1', { name: 'More' }, /last must say/],
    ['help', [['a', 'b', ['nobody']]], /help must be/], ['checks', [['maybe', 'a', 'b', []]], /checks must be/], ['code', 'int a;', /setup and loop/],
    ['code', night.code.replace('LIGHT, glow', '9, glow'), /uses a pin number in “analogWrite\(9”/], ['code', night.code.replace(/const (byte|int) LIGHT\s*=\s*\d+;/, '#define LIGHT 9'), /not #define/],
    ['code', night.code.replace('void setup', 'const byte FAN = 4;\nvoid setup').replace('pinMode(', 'pinMode(FAN, OUTPUT); pinMode('), /uses the pin FAN, but no leg/],
  ]) assert.match(about(path, v), expect, path);
  assert.equal(about('about', undefined) + about('help', undefined) + about('nets', undefined) + about('apart', undefined) + about('stages.0.try', undefined), '', 'these can be left out');
});

test('the text screen: every letter has its dots, and other signs are refused', () => {
  const dots = js('LCD.dots'), all = Array.from({ length: 94 }, (_, i) => String.fromCharCode(32 + i)).filter(c => c != '\\');
  for (const c of [...all, '°']) { assert.equal(dots[c]?.length, 5, c); assert.ok(c == ' ' || dots[c].some(x => x), `${c} is empty`); assert.ok(dots[c].every(x => x >= 0 && x < 256), c); }
  assert.equal(new Set(all.map(c => String(dots[c]))).size, all.length, 'no two letters look the same');
  // The dots of the maker’s sheet, HD44780U, table 4 (ROM code A00), from top to bottom
  const draw = c => Array.from({ length: 7 }, (_, y) => [...dots[c]].map(x => x >> y & 1 ? '#' : '.').join('')).join(' ');
  assert.equal(draw('H'), '#...# #...# #...# ##### #...# #...# #...#'); assert.equal(draw('R'), '####. #...# #...# ####. #.#.. #..#. #...#'); assert.equal(draw('L'), '#.... #.... #.... #.... #.... #.... #####');
  const say2 = f => { const d = structuredClone(timer); f(d); return say(js(`wrongData(${J(d)})`)); };
  assert.equal(say2(d => { d.screen = ['Room: 22.4 °C', 'Low 21.8 Hi 23.1']; }), '');
  assert.match(say2(d => { d.screen = ['Çay ☕', 'a~b']; }), /the text screen has no Ç ☕ ~\. .*also .*°/);
  assert.match(say2(d => { d.screen = ['a'.repeat(17), '']; }), /at most 16/);
});

test('a project with only what it must have still gets all its pages', () => {
  const small = { ...night, about: undefined, help: undefined, nets: undefined, apart: undefined, stages: [{ name: 'First try' }] };
  const r = js(`checkOne(null, ${J(small)}, false)`);
  assert.equal(r.wrong, undefined, J(r.wrong));
});

const SONAR = { job: 'Distance', me: 'the distance sensor', legs: [['VCC', 0, 0], ['Trig', 1, 0], ['Echo', 2, 0], ['GND', 3, 0]], body: [{ x: 3.8, y: 2, w: 45, h: 8 }] };
test('fit of a part: each mistake is named', () => {
  const wrong = (own, id = 'thing') => say(js(`wrongFit(${J(id)}, ${J(own)})`));
  for (const ok of [{ ...SONAR, row: ['VCC', 'Trig'], flat: [0, 1], put: 'Turn the flat side {flat}.' }, SONAR, { ohm: 4700 }, { like: 'led', me: 'the green LED' }, { ...SONAR, volts: [4.5, 5.5], io: 5, gives: ['Echo'], ways: [{ from: 'VCC', to: 'GND', one: 1, ma: 15 }], tall: 20, turns: [0], row: ['VCC', 'GND'], say: { VCC: 'first leg' }, why: { VCC: 'Power.' }, put: 'Push it in.', checks: [['check', 'a', 'b']], help: [['a', 'b']], test: { t: 'Test it', legs: ['VCC', 'GND'], b: 'Do it.', res: [['No beep', 'ok', 'Good.']] } }])
    assert.equal(wrong(ok), '', J(ok));
  for (const [own, expect] of [
    [[], /set of named fields/], [{ ...SONAR, size: 4 }, /size is not a field/], [{ like: 'motor' }, /like must be one of/], [{ like: 'uno' }, /like must be one of/], [{ ohm: 0 }, /ohm must be a number/], [{ ohm: 10, me: 'the x' }, /use only checks and help/],
    [{ ...SONAR, legs: undefined }, /legs must be a list/], [{ ...SONAR, legs: [['a.b', 0, 0]] }, /legs must be a list/], [{ ...SONAR, legs: [['a', .5, 0]] }, /legs must be a list/], [{ ...SONAR, legs: [['a', 0, 0], ['a', 1, 0]] }, /legs must be a list/],
    [{ ...SONAR, legs: [['a', 1, 0]] }, /one leg must be at 0, 0/], [{ ...SONAR, legs: [['a', 0, 0], ['b', 0, 0]] }, /same hole/], [{ ...SONAR, body: [{ w: 5 }] }, /body must be/], [{ ...SONAR, body: 'rod' }, /body must be/], [{ ...SONAR, body: [{ a: [0], b: [0, 0], r: 1 }] }, /body must be/],
    [{ ...SONAR, job: '' }, /job must be/], [{ ...SONAR, me: 'sensor' }, /me must name it/], [{ ...SONAR, turns: [4] }, /turns must be/], [{ ...SONAR, gives: ['Out'] }, /gives must be a list of legs/], [{ ...SONAR, say: { Out: 'x' } }, /say must name legs/], [{ ...SONAR, why: { VCC: 5 } }, /why must give/],
    [{ ...SONAR, row: ['VCC', 'Trig'] }, /needs put/], [{ ...SONAR, flat: [1, 1] }, /flat must be/], [{ ...SONAR, flat: 'up' }, /flat must be/], [{ ...SONAR, tall: '20' }, /tall must be a number/], [{ ...SONAR, io: 0 }, /io must be a number/], [{ ...SONAR, volts: [5, 3] }, /volts must be/], [{ ...SONAR, volts: 5 }, /volts must be/], [{ ...SONAR, put: 5 }, /put must be text/], [{ ...SONAR, ways: [{ from: 'VCC', to: 'Out' }] }, /must be legs/],
    [{ ...SONAR, ways: [{ from: 'VCC', to: 'GND', ma: '9' }] }, /ma must be a number/], [{ ...SONAR, ways: 5 }, /ways must be a list/], [{ ...SONAR, test: { t: 'a' } }, /test needs/], [{ ...SONAR, checks: [['stop', 'a', 'b']] }, /checks must be/], [{ ...SONAR, help: ['a'] }, /help must be/],
  ]) assert.match(wrong(own), expect, J(own));
  assert.match(wrong(SONAR, 'btn'), /Pinbin has its own numbers/);
});

test('power and signals of a part with its own numbers', () => {
  // The layout of the night light, with other numbers for its light sensor. Expected limits: 500 mA for a USB 2.0 device, and 200 mA for all pins (ATmega328P sheet).
  const checks = (fit, more = '') => js(`{ const was = FIT.ldr; FIT.ldr = { ...was, ...${J(fit)} }; ${more} const l = make(PLAN.night.data, PLAN.night.plan, PLAN.night.data.code).checks().map(c => c[0] + ': ' + c[1]); FIT.ldr = was; l.join('\\n') }`);
  assert.doesNotMatch(checks({}), /stop/);
  assert.match(checks({ volts: [3, 3.6] }), /stop: The light sensor does not fit 5 V/); assert.doesNotMatch(checks({ volts: [3, 5] }), /stop/); assert.match(checks({ volts: [5.1, 9] }), /stop: The light sensor does not fit/);
  assert.match(checks({ ways: [{ from: '1', to: '2', ma: 450 }] }), /stop: Everything together needs too much/); assert.doesNotMatch(checks({ ways: [{ from: '1', to: '2', ma: 300 }] }), /too much/);
  assert.doesNotMatch(checks({ ways: [{ from: '1', to: '2', ma: 385 }] }), /too much/); assert.match(checks({ ways: [{ from: '1', to: '2', ma: 390 }] }), /too much/); // The LED takes 14 mA more
  assert.match(checks({ ways: [] }), /check: Pinbin has no numbers for the light sensor/);
  const button = io => js(`{ const was = FIT.led; FIT.ledy = { ...was, io: ${io} }; const l = make({ ...PLAN.night.data, with: { ...PLAN.night.data.with, led: { part: 'ledy', legs: { plus: 'LIGHT', minus: 'GND' } } } }, PLAN.night.plan, PLAN.night.data.code).checks().map(c => c[1]); FIT.ledy = was; l.join('\\n') }`);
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

test('a layout stays only if it is still right', () => {
  const kept = (change, d = night) => { const c = structuredClone(d); change(c.plan, c); return !js(`checkOne(null, ${J(c)}, true)`).moved; }, end = (p, slot, to) => { const w = p.wires.find(w => w.slot == slot); w[w.a[1] == '.' ? 'a' : 'b'] = to; };
  assert.ok(kept(() => {}));
  assert.ok(!kept(p => p.wires.pop())); assert.ok(!kept(p => { p.place.btn.x = 40; })); assert.ok(!kept(p => { delete p.place.btn; })); assert.ok(!kept(p => { p.wires[0].net = 'GONE'; }));
  const free = js(`['U.4', 'U.7', 'U.8'].find(k => !PLAN.night.plan.wires.some(w => w.a == k || w.b == k))`), slot = night.plan.wires.find(w => w.net == 'LIGHT').slot;
  assert.ok(!kept(p => { p.pin.LIGHT = free; end(p, slot, free); }), 'this pin cannot dim a light');
});

test('a Stop, two equal titles and a missing layout are refused', () => {
  const m = page([{ id: 'r50', rev: 1, owned: 1, name: 'Resistor, 50 Ω', type: 'Small parts', fit: { ohm: 50 } }]), weak = structuredClone(night); weak.with.r220.part = 'r50';
  assert.match(say(m(`checkOne(null, ${J(weak)}, false)`).wrong), /Stop\. Too much goes through the LED/);
  const same = structuredClone(night); same.stages[0].try[1].t = same.stages[0].try[0].t;
  assert.match(say(js(`checkOne(null, ${J(same)}, false)`).wrong), /two steps have the same title: cover-the-sensor/);
  const full = structuredClone(night); delete full.plan;
  assert.match(say(m(`planner = () => ({ search: () => ({ judge: { score: 9, bad: [['joins', 'x', 'A', 'B']] } }) }); checkOne(null, ${J(full)}, false)`).wrong), /found no layout\. A and B touch\./);
});

test('a module that drives a wire itself keeps the pin steady', () => {
  const m = page([{ id: 'sonar', rev: 1, owned: 1, name: 'Distance sensor', type: 'Sensors', fit: { ...SONAR, gives: ['Echo'] } }]);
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

test('what is open about a part stands in the project', () => {
  const checks = more => page([{ id: 'r470', rev: 1, owned: 1, name: 'Resistor, 470 Ω', type: 'Small parts', fit: { ohm: 470 }, ...more }])(`make({ ...${J(night)}, with: { ...${J(night.with)}, r220: { part: 'r470', legs: { 1: 'LIGHT', 2: 'lamp' } } } }, PLAN.night.plan, PLAN.night.data.code).checks().filter(c => c[0] == 'check').map(c => c[1]).join()`);
  assert.doesNotMatch(checks({}), /Resistor/); assert.match(checks({ unsure: true }), /Nobody has checked your Resistor/); assert.match(checks({ check: [{ title: 'One leg is short', say: 'Look.' }] }), /One leg is short/);
});

test('no layout: the answer says why', () => {
  assert.equal(js(`badSay([['no pin', 'LIGHT'], ['joins', 'x', 'A', 'B'], ['too close', 'a', 'b'], ['no pin', 'LIGHT']])`), 'LIGHT: no pin of the Arduino can do this job, or two connections want the same pin. A and B touch. a and b do not fit next to each other');
  const plan = readFileSync(new URL('../../pinbin/web/engine/plan.js', import.meta.url), 'utf8'), kinds = [...plan.matchAll(/bad\.push\(\['([^']+)'/g)].map(m => m[1]);
  assert.ok(kinds.length > 5); for (const k of kinds) assert.ok(js(`'${k}' in BAD`), `${k} has no words`);
});
