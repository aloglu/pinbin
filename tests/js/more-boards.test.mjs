// Main boards with 3.3 V that stand in the breadboard, also wide ones and a long breadboard: the plan, the steps and the checks. The boards and parts are invented (more-boards.mjs), and a person worked out each number.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { P } from '../../pinbin/static/js/engine/core.js';
import { FIT, PLUGS, QUARTER, cableOf, faceOf, fitOf, highOf, seatOf, seatRows, seatX, seatsOf, socketOf, takeFits, voltsOf, wideSeats } from '../../pinbin/static/js/engine/fit.js';
import { castOf, electric, make, needOf, openOnly, powersOf, readyBread } from '../../pinbin/static/js/engine/project.js';
import { BREADS, hole } from '../../pinbin/static/js/engine/drawing.js';
import { AIR, clashes } from '../../pinbin/static/js/engine/clearance.js';
import { take } from '../../pinbin/static/js/records.js';
import { checkOne } from '../../pinbin/node/agent.js';
import { planner } from '../../pinbin/node/planner.js';
import { plugged, standing } from '../../pinbin/node/stand.js';
import * as M from './more-boards.mjs';

take({ version: 1, part: M.parts, buy: [], project: [], build: [], draft: [] }); takeFits();
const PLANS = JSON.parse(readFileSync(new URL('./more-boards.plans.json', import.meta.url), 'utf8')), copy = structuredClone; // Layouts that the planner made. To plan them again takes a minute
const data = (k, board = 'slim', f) => { const [b, bread] = board.split(' '), d = copy({ ...M[k], board: b, ...bread ? { bread } : {} }); f?.(d); return d; }, made = (k, board = 'slim', f) => { const d = data(k, board, f); return make(d, copy(PLANS[`${k} ${board}`]), d.code); };
const steps = pr => pr.steps().flatMap(g => g[1]), step = (pr, t) => steps(pr).find(s => s.t == t), stops = pr => pr.checks().filter(c => c[0] == 'stop').map(c => c[1]), looks = pr => pr.checks().filter(c => c[0] == 'check').map(c => c[1]);
const other = (id, change, f) => { const was = FIT[id]; FIT[id] = { ...was, ...change }; try { return f(); } finally { FIT[id] = was; } };

for (const key of Object.keys(PLANS)) test(`a layout for ${key} has no mistake, and Pinbin keeps it`, () => {
  const [k, ...l] = key.split(' '), board = l.join(' '), d = { ...data(k, board), plan: copy(PLANS[key]) }, pr = made(k, board), r = checkOne(d);
  assert.equal(r.wrong, undefined); assert.equal(r.plan, undefined, 'the same layout'); assert.deepEqual(stops(pr), []); assert.deepEqual(clashes(pr), []); assert.ok(PLANS[key].place[l[0]], 'the board stands in the breadboard');
});
test('where a board can stand', () => {
  const rows = n => seatRows(fitOf(M.slim(n), 'x')); // The holes j to f, two empty rows for the gap, and the holes e to a
  assert.deepEqual(rows(3).length, 1, 'e and f are 3 rows apart'); assert.deepEqual(rows(6).length, 4); assert.equal(rows(11).length, 1); assert.equal(rows(10).length, 2); assert.deepEqual(rows(12), []); assert.deepEqual(rows(2), [], 'two pins in one strip'); assert.equal(seatX(FIT.slim), 1);
});
test('the USB socket always looks to the left', () => {
  const at = usb => { const m = M.slim(); m.board.usb = usb; return fitOf(m, 'x'); }, right = at([25, 7.62, 1.5]); assert.deepEqual(at([-2, 7.62, 1.5]).turns, [0]); assert.deepEqual(right.turns, [2]); assert.equal(seatX(right), 10); assert.ok(QUARTER(right.usb, 2)[0] < 0);
});
test('the volts are in the name of a supply, and the volts of the pins come first', () => {
  assert.deepEqual(['5V', '3V3', '12V', '1V8', 'GND', 'V5', 'A5V'].map(voltsOf), [5, 3.3, 12, 1.8, 0, 0, 0]); assert.deepEqual(powersOf(FIT.slim), ['3V3', '5V']);
  assert.deepEqual(needOf(data('LIGHT'), M.LIGHT.code).pows, [], 'nothing needs power'); assert.deepEqual(needOf(data('HEAT'), M.HEAT.code).pows, ['3V3']); const n = needOf(data('FAR'), M.FAR.code); assert.deepEqual([n.pows, n.nets['3V3'].hub, n.nets['5V'].hub, n.nets.GND.hub], [['3V3', '5V'], ['tp'], ['bp'], ['tn', 'bn']], 'each has its own + line');
  assert.deepEqual(needOf(data('HEAT'), M.HEAT.code).nets.SDA.pins, ['U.D20']); assert.ok(!needOf(data('HEAT'), M.HEAT.code).nets.LIGHT.pins.includes('U.D20'), 'the screen has this pin');
});
test('the step that puts the board in names its four corners', () => {
  const pr = made('LIGHT'), y = PLANS['LIGHT slim'].place.slim.y, r = v => 'jihgf  edcba'[v - 1]; assert.equal(r(y).length, 1);
  assert.equal(step(pr, 'Slim board').b, `Its USB socket looks to the left. At the back, 5V goes into ${pr.LEG['slim.5V']} and EN into ${pr.LEG['slim.EN']}. At the front, D0 goes into ${pr.LEG['slim.D0']} and GND into ${pr.LEG['slim.GND2']}. Push both sides down slowly, until it stands flat.`);
  assert.match(pr.LEG['slim.5V'], /^[f-j]1$/); assert.match(pr.LEG['slim.EN'], /^[f-j]10$/); assert.match(pr.LEG['slim.GND2'], /^[a-e]10$/); assert.equal(step(pr, 'Put the slim board on the left'), undefined);
  assert.equal(pr.steps().find(g => g[0] == 'Push in the parts')[1][0].t, 'Slim board', 'before all other parts');
});
test('the program gets the numbers of the pins, and the texts get their names', () => {
  const pr = made('LIGHT'), pin = PLANS['LIGHT slim'].pin.LIGHT.slice(2), n = +pin.slice(1); assert.match(pr.program, new RegExp(`const byte LIGHT = ${n};`)); assert.match(steps(pr).find(s => s.t == 'Test the lamp').res[2][2], new RegExp(`pin ${pin}\\.`));
  assert.match(pr.wires().find(w => w.net == 'LIGHT').B, new RegExp(`the ${pin} pin of the slim board`)); assert.deepEqual(pr.wires().find(w => w.net == 'LIGHT').pins, ['', pin]); // The picture shows this name next to the hole. A resistor has no printed name assert.match(made('HEAT').program, /HEAT = A[01];/);
});
test('two supplies: each has its own color, its own + line and its own beep test', () => {
  const pr = made('FAR'), w = t => pr.wires().find(x => x.t == t), pow = ['Board power, 3.3 V', 'Board power, 5 V'].map(w); assert.deepEqual(pow.map(x => x.b.slice(0, 2)), ['tp', 'bp']); assert.notEqual(pow[0].c, pow[1].c); assert.equal(w('Heat power').c, pow[0].c); assert.equal(w('Distance power').c, pow[1].c); assert.ok(!pr.wires().some(x => x.job == 'sig' && x.c == pow[0].c), 'no signal wire looks like power');
  assert.match(w('Heat power').B, /back \(3\.3 V\)/); assert.match(w('Distance power').B, /front \(5 V\)/);
  const l = pr.steps().find(g => g[0] == 'Check before you add power')[1]; assert.deepEqual(l.slice(1).map(s => s.t), ['Beep test, 3.3 V', 'Beep test, 5 V', 'Beep test, the two + lines']);
  const at = l.slice(1).map(s => s.pts.map(k => k.slice(0, 2)).join()); assert.deepEqual(at, ['tp,tn', 'bp,tn', 'tp,bp']); for (const s of l.slice(1)) for (const k of s.pts) assert.ok(!pr.wires().some(x => [x.a, x.b].includes(k)), `${k} is free`);
});
test('without power for a part, the beep test uses the pins of the board', () => {
  const s = step(made('LIGHT'), 'Beep test from + to −'), pr = made('LIGHT'), strip = k => (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1); assert.equal(strip(s.pts[0]), strip(pr.LEG['slim.3V3'])); assert.ok(['GND', 'GND2'].some(n => strip(pr.LEG['slim.' + n]) == strip(s.pts[1])));
  const w = made('LIGHT', 'wide'), p = step(w, 'Beep test from + to −').pts; assert.equal(strip(p[0]), strip(w.LEG['wide.3V3'])); // The only open row at GND holds the link to the back ground line.
  assert.ok(w.wires().some(x => x.a == 'j2' && x.b == 'tn2' && x.net == 'GND'));
  assert.match(p[1], /^tn/);
  assert.ok(p.every(k => !w.wires().some(x => x.a == k || x.b == k)), 'use a free hole, never the occupied j2');
});
test('a board without a light for its power says so', () => {
  const s = p => steps(p).find(x => /^Plug in the USB cable/.test(x.t)); assert.match(s(made('LIGHT')).b, /has no light for its power/); other('slim', { light: 'PWR' }, () => assert.match(JSON.stringify(s(made('LIGHT'))), /PWR/));
});

// ---- The checks
// Only the electricity, without a layout, because these parts and connections would need another one
const el = (k, f) => { const d = data(k, 'slim', f), l = electric({ data: d, cast: castOf(d), program: d.code, plan: { pin: { LIGHT: 'U.D1', TRIG: 'U.D2', ECHO: 'U.D6', HEAT: 'U.A0' } }, wires: () => [], wiresOf: () => [], LEG: {}, loose: {} }); return l.filter(c => c[0] == 'stop').map(c => c[1].replaceAll('\u00a0', ' ')); };
test('5 V from a part breaks a pin of a 3.3 V board, and two resistors make it right', () => {
  const HIGH = 'Too many volts for pin D6', direct = d => { d.with.far.legs.Echo = 'ECHO'; delete d.with.top; delete d.with.low; }; assert.deepEqual(el('FAR'), []); assert.deepEqual(el('FAR', direct), [HIGH]);
  const c = made('FAR').checks().find(c => /does not get too many/.test(c[1])); assert.equal(c[0], 'none'); assert.match(c[2].replaceAll('\u00a0', ' '), /sends 5 V\. The resistors lower this to about 3\.2 V, and the slim board can take 3\.6 V/); // 5 × 1.8 / 2.8
  assert.deepEqual(el('FAR', d => { d.with.low.part = 'r300'; }), [], '5 × 300 / 1300 = 1.2 V'); assert.deepEqual(el('FAR', d => { d.with.top.part = 'r300'; }), [HIGH], '5 × 1800 / 2100 = 4.3 V');
  assert.ok(el('FAR', d => { d.with.low.legs[2] = 'nowhere'; }).includes(HIGH), 'without the second resistor, nothing lowers it'); assert.deepEqual(el('FAR', d => { d.with.low.part = 'r1000'; d.with.top.part = 'r1800'; }), [], '5 × 1 / 2.8 = 1.8 V');
  other('slim', { most: 5.5 }, () => assert.deepEqual(el('FAR', direct), [], 'this board can take it')); other('far', { sends: 3.3 }, () => assert.deepEqual(el('FAR', direct), [], 'this part sends less')); other('far', { sends: 3.7 }, () => assert.deepEqual(el('FAR', direct), [HIGH]));
  assert.ok(el('LIGHT', d => { d.with.push.legs.y = '5V'; }).some(t => /Too many volts/.test(t)), 'a button to the 5 V line'); assert.ok(!el('LIGHT', d => { d.with.push.legs.y = '3V3'; }).some(t => /Too many volts/.test(t)));
});
test('a screen or a sensor with 5 V on SDA and SCL sends 5 V to these pins', () => {
  const five = d => { d.with.pane.legs.VCC = '5V'; }; assert.deepEqual(el('HEAT'), []); assert.equal(el('HEAT', five).filter(t => /Too many volts for pin S/.test(t)).length, 2); other('pane', { sends: 3.3 }, () => assert.deepEqual(el('HEAT', five), []));
});
test('a part with 5 V whose record says too little gets a check', () => {
  other('far', { gives: undefined }, () => assert.ok(looks(made('FAR')).includes('Which pins of the distance sensor send?'))); other('far', { gives: [] }, () => assert.ok(!looks(made('FAR')).some(t => /send\?/.test(t))));
  other('far', { hears: undefined }, () => assert.ok(looks(made('FAR')).includes('Does the distance sensor notice 3.3 V?'))); other('far', { hears: 3.5 }, () => assert.ok(stops(made('FAR')).includes('The distance sensor does not notice 3.3 V'))); assert.deepEqual(looks(made('FAR')), ['Pinbin does not know what the 5 V pin can give', 'Check the program', 'The long lines must not be cut']);
});
test('a part on the wrong power gets a Stop, and only one', () => {
  assert.deepEqual(el('FAR', d => { d.with.warm.legs.VCC = '5V'; }), ['The heat sensor does not fit 5 V']); assert.deepEqual(el('FAR', d => { d.with.far.legs.VCC = '3V3'; }), ['The distance sensor does not fit 3.3 V']);
});
test('two supplies that touch get a Stop', () => {
  const two = (part, legs) => el('FAR', d => { d.with.join = { part, legs }; }); assert.ok(two('push', { x: '5V', y: '3V3' }).includes('Two supplies can touch')); assert.ok(two('push', { x: '3V3', y: '5V' }).includes('Two supplies can touch'), 'the other way around too'); assert.deepEqual(two('r1000', { 1: '5V', 2: '3V3' }), [], '1.7 mA through 1 kΩ is no shortcut');
});
test('what a supply has left counts, and so does what the board needs for itself', () => {
  other('slim', { spare: { '3V3': 1 } }, () => assert.ok(stops(made('HEAT')).includes('The 3.3 V of the slim board is not enough'))); // The sensor and the screen need 22 mA
  other('slim', { spare: { '3V3': 21 } }, () => assert.ok(stops(made('HEAT')).includes('The 3.3 V of the slim board is not enough'))); other('slim', { spare: { '3V3': 30 } }, () => assert.deepEqual(stops(made('HEAT')), [])); // With the lamp, 26 mA: (3.3 − 2) / 300 Ω = 4 mA
  other('slim', { self: 480 }, () => assert.ok(stops(made('HEAT')).includes('Everything together needs too much'))); other('slim', { self: 470 }, () => assert.deepEqual(stops(made('HEAT')), []));
});
test('a wire in the wrong strip of the board is found', () => {
  const p = copy(PLANS['LIGHT slim']), w = p.wires.find(x => x.net == 'LIGHT'), d = data('LIGHT'); w.b = w.b[0] + (+w.b.slice(1) + 1); assert.ok(stops(make(d, p, d.code)).some(t => /missing wire|touch/.test(t))); const need = needOf(d, d.code); assert.ok(planner(need).judge(p).bad.length);
});
// The whole text of each check, and what it points at
const said = (k, f) => { const d = data(k, 'slim', f); return JSON.parse(JSON.stringify(electric({ data: d, cast: castOf(d), program: d.code, plan: { pin: { LIGHT: 'U.D1', TRIG: 'U.D2', ECHO: 'U.D6', HEAT: 'U.A0', BUTTON: 'U.D3' } }, wires: () => [], wiresOf: () => [], LEG: {}, loose: {} })).replaceAll('\u00a0', ' ')); }, about = (l, re) => l.filter(c => re.test(c[1])).map(c => c.slice(0, 4)), END = ' Do not build this. Tell your agent.';
const direct = d => { d.with.far.legs.Echo = 'ECHO'; delete d.with.top; delete d.with.low; };
test('the words of the checks for volts, and the parts that they show', () => {
  assert.deepEqual(about(said('FAR', direct), /volts/), [['stop', 'Too many volts for pin D6', 'The distance sensor can send 5 V to this pin, and the slim board can take 3.6 V there. It can break. It needs two resistors that lower the volts, or a part in between.' + END, ['far']]]);
  assert.deepEqual(about(said('LIGHT', d => { d.with.push.legs.y = '5V'; }), /volts/), [['stop', 'Too many volts for pin D3', '5 V can come to this pin, and the slim board can take 3.6 V there. It can break. It needs two resistors that lower the volts, or a part in between.' + END, ['push']]]);
  assert.deepEqual(about(said('FAR'), /volts/), [['none', 'Pin D6 does not get too many volts', 'The distance sensor sends 5 V. The resistors lower this to about 3.2 V, and the slim board can take 3.6 V there.', ['top', 'low']]]);
  const line = d => { delete d.with.far; d.with.top.legs[1] = '5V'; }; assert.deepEqual(about(said('FAR', line), /D6/)[0], ['none', 'Pin D6 does not get too many volts', 'The + line gives 5 V. The resistors lower this to about 3.2 V, and the slim board can take 3.6 V there.', ['top', 'low']]);
  other('far', { gives: undefined }, () => assert.deepEqual(about(said('FAR'), /send\?/), [['check', 'Which pins of the distance sensor send?', 'It gets 5 V, and a pin of the slim board can take only 3.6 V. Its record does not say which of its pins send something. Ask your agent before you connect it.', ['far']]]));
  other('far', { hears: undefined }, () => assert.deepEqual(about(said('FAR'), /notice/), [['check', 'Does the distance sensor notice 3.3 V?', 'It gets 5 V, and the slim board sends only 3.3 V. Nobody has entered how many volts it needs to notice a signal. It breaks nothing, but it can fail.', ['far']]]));
  other('far', { hears: 3.5 }, () => assert.deepEqual(about(said('FAR'), /notice/), [['stop', 'The distance sensor does not notice 3.3 V', 'It needs 3.5 V to notice a signal, and the slim board sends 3.3 V. It needs a part in between.' + END, ['far']]])); other('far', { hears: 3.3 }, () => assert.deepEqual(about(said('FAR'), /notice/), [], 'exactly enough'));
  assert.deepEqual(about(said('FAR', d => { d.with.join = { part: 'push', legs: { x: '5V', y: '3V3' } }; }), /supplies/), [['stop', 'Two supplies can touch', '5 V goes straight to 3.3 V. This can break the slim board and everything on it.' + END, ['join']]]);
});
test('exactly the most volts is no mistake, and a little more is one', () => {
  other('slim', { most: 5 }, () => assert.deepEqual(about(said('FAR', direct), /volts|send\?/), [])); other('slim', { most: 4.9 }, () => assert.equal(about(said('FAR', direct), /Too many/).length, 1));
  other('slim', { most: 5 }, () => other('far', { gives: undefined }, () => assert.deepEqual(about(said('FAR'), /send\?/), [], 'its pins can take 5 V'))); other('far', { gives: undefined, sends: 3.3 }, () => assert.deepEqual(about(said('FAR'), /send\?/), [], 'its record says what they send'));
});
test('the strongest part on a pin counts, and the way with the fewest Ω', () => {
  const two = (a, b) => other('warm', { volts: [3, 5.5], sends: a }, () => other('far', { sends: b }, () => about(said('FAR', d => { direct(d); d.with.warm.legs = { VCC: '5V', OUT: 'ECHO', GND: 'GND' }; }), /D6/).map(c => c[2].slice(0, 40)))); assert.deepEqual(two(4, 5), ['The distance sensor can send 5 V to this']); assert.deepEqual(two(5, 4), ['The heat sensor can send 5 V to this pin']);
  const also = part => d => { d.with.more = { part, legs: { 1: 'high', 2: 'ECHO' } }; }; assert.equal(about(said('FAR', also('r300')), /Too many volts for pin D6/).length, 1, '300 Ω beside 1 kΩ'); assert.equal(about(said('FAR', d => { d.with.more = { part: 'r300', legs: { 1: 'high', 2: 'mid' } }; d.with.rest = { part: 'r300', legs: { 1: 'mid', 2: 'ECHO' } }; }), /Too many volts for pin D6/).length, 1, '5 × 1800 / 2400 = 3.75 V, over two resistors in a row');
});
test('a part on SDA and SCL: Pinbin takes it that both sides send there', () => {
  const bus = d => { d.with.warm.legs = { VCC: '5V', OUT: 'SDA', GND: 'GND' }; delete d.with.pane; }; other('warm', { volts: [3, 5.5], gives: undefined }, () => { const l = said('HEAT', bus); assert.equal(about(l, /Too many volts for pin SDA/).length, 1); assert.deepEqual(about(l, /send\?/), [], 'one Stop is enough'); });
  const five = d => { d.with.pane.legs.VCC = '5V'; }; other('pane', { volts: undefined }, () => assert.equal(about(said('HEAT', five), /Too many volts/).length, 2, 'also without its volts')); assert.deepEqual(about(said('HEAT', d => { d.with.pane.legs.SCL = 'GND'; five(d); }), /Too many/).map(c => c[3]), [['pane']]);
});
test('a part that sends nothing to a pin, or only gets the volts of the pins, needs no check', () => {
  other('warm', { gives: undefined, hears: undefined }, () => assert.deepEqual(about(said('HEAT'), /send\?|notice/), [])); other('far', { hears: undefined }, () => assert.deepEqual(about(said('FAR', d => { d.with.far.legs.Trig = 'GND'; }), /notice/), [], 'no pin sends to it'));
  other('far', { gives: undefined }, () => assert.deepEqual(about(said('FAR', d => { d.with.far.legs.Trig = 'GND'; d.with.far.legs.Echo = 'loose'; d.with.top.legs[1] = 'loose'; }), /send\?/), [], 'no leg goes to a pin directly'));
});
test('the steps for a board with pins show what they are about', () => {
  const s = step(made('LIGHT'), 'Slim board'), pr = made('LIGHT'); assert.deepEqual(s.pts, ['5V', 'EN', 'D0', 'GND2'].map(n => pr.LEG['slim.' + n])); assert.deepEqual(s.on, ['slim']);
  other('slim', { put: 'The names look up.' }, () => assert.match(step(made('LIGHT'), 'Slim board').b, /^The names look up\. Its USB/));
  other('slim', { legs: FIT.slim.legs.map((_, i, l) => l[(i * 7) % l.length]) }, () => assert.equal(step(made('LIGHT'), 'Slim board').b, s.b, 'the order of the legs in the record does not matter'));
  const b = steps(made('FAR')).filter(x => /^Beep test,/.test(x.t)); assert.equal(b[0].b, 'Push a wire into the + line at the back (3.3\u00a0V) and one into the − line at the back. Touch both wires with the meter. Then pull them out.'.replace(/\u00a0/, b[0].b.includes('\u00a0') ? '\u00a0' : ' ')); assert.deepEqual(b.map(x => x.on), [['bread'], ['bread'], ['bread']]); assert.ok(b.flatMap(x => x.pts).every(k => +k.slice(2) > 20), 'at the right end, away from the board');
  const p = step(made('LIGHT'), 'Beep test from + to −'); assert.deepEqual(p.on, ['slim']); assert.match(p.b, /^Push a wire into hole \w+, .* the 3V3 pin of the slim board\. Push another one into hole \w+, .* the GND pin of the slim board\. Touch both wires with the meter\. Then pull them out\.$/); const used = made('LIGHT').wires().flatMap(w => [w.a, w.b]); assert.ok(!used.includes(p.pts[0])); assert.equal(step(made('HEAT'), 'Beep test from + to −').pts[0].slice(0, 2), 'tp', 'with a + line');
});
test('a model of a board stands on its pins', () => {
  const f = FIT.slim, d = { thick: 1.6, pins: f.legs.map(([n, x, y]) => ({ name: n, at: [x * 2.54 - 11.43, y * 2.54 - 7.62] })) }, [i] = seatOf(d, f); assert.equal(i.is, 'self'); assert.deepEqual(i.at.map(v => +v.toFixed(2)), [11.43, 7.62, 4.1]); assert.equal(i.turn, 0);
  const r = { ...d, pins: d.pins.map(p => ({ name: p.name, at: [-p.at[0], -p.at[1]] })) }; assert.equal(seatOf(r, f)[0].turn, 180); assert.equal(seatOf({ pins: d.pins.map((p, i) => ({ ...p, name: 'X' + i })) }, f), null, 'other names'); assert.equal(seatOf({ pins: d.pins.map(p => ({ ...p, at: [p.at[0] * 1.5, p.at[1]] })) }, f), null, 'another size'); assert.deepEqual(seatOf({ stand: { items: [1] } }, f), [1]);
});

// ---- Wide boards, the long breadboard, and wires over high parts
const seats = f => seatsOf(f).map(([y, l]) => [y, [...l].sort().join()]), BACK = '3V3,5V,D10,D5,D6,D7,D8,D9,EN,GND', FRONT = 'A0,A1,D0,D1,D2,D20,D21,D3,D4,GND2';
test('a wide board keeps free holes for one of its two rows', () => {
  assert.deepEqual(seats(FIT.wide), [[3, FRONT], [4, BACK]]); // Rows j and b: a is free. Rows i and a: j is free
  assert.equal(wideSeats(FIT.slim), null); assert.equal(wideSeats(fitOf(M.slim(9), 'x')), null, 'rows i and b: j and a are free'); assert.deepEqual(wideSeats(FIT.wide).map(l => l[0]), [3, 4]); assert.deepEqual(seats(fitOf(M.slim(11), 'x')), [[3, '']], 'rows j and a');
  const body = more => { const f = M.slim(10); f.body[0].h += more; return seats(fitOf(f, 'x'))[1][1]; }; assert.equal(body(.09), BACK); assert.equal(body(.11), ''); // Its edge is 1.4 mm from its pins, so 1.14 mm from the next hole. The black end of a wire needs 1.24 mm, and may press a little (TOUCH)
  const rod = fitOf({ ...M.slim(10), body: [{ a: [0, 12.7], b: [22.86, 12.7], r: 14.1 }] }, 'x'); assert.equal(seats(rod)[1][1], BACK, 'a round body');
});
test('only the pins with a free hole count, and the others are named', () => {
  const o = openOnly(FIT.wide, 4); assert.deepEqual(o.hubs, { GND: ['GND'], '3V3': ['3V3'], '5V': ['5V'] }); assert.deepEqual(o.can.measure, []); assert.equal(o.can.dim.join(), 'D5,D6,D7,D8,D9,D10'); assert.deepEqual([...o.shut].sort().join(), FRONT);
  assert.equal(openOnly(FIT.slim, 5), FIT.slim); assert.equal(openOnly(FIT.wide), FIT.wide); assert.equal(FIT.wide.hubs.GND.length, 2, 'the record stays as it is');
  const n = needOf(data('HEAT', 'wide'), M.HEAT.code, {}, 4); assert.deepEqual([n.nets.SDA.pins, n.nets.HEAT.pins, n.rows], [[], [], [4]]); assert.deepEqual(needOf(data('HEAT', 'wide'), M.HEAT.code, {}, 3).nets.SDA.pins, ['U.D20']); assert.deepEqual(needOf(data('LIGHT', 'wide'), M.LIGHT.code, {}, 9).rows, [], 'it cannot stand there');
  other('wide', { same: [['EN', 'D20']], bus: { SCL: 'D21' }, legs: FIT.wide.legs }, () => { const d = data('HEAT', 'wide', d => { d.with.pane.legs.SDA = 'EN'; }), at = y => needOf(d, d.code, {}, y).nets.EN.pins; assert.deepEqual([at(3), at(4)], [['U.D20'], ['U.EN']], 'one contact with a pin on each side'); });
});
test('a project that needs pins from both rows: the agent hears which ones', () => {
  const [w] = checkOne(data('HEAT', 'wide')).wrong; assert.match(w, /^Heat on a pane: Pinbin found no layout\. The wide board is wide/); assert.match(w, /D21, A0, A1, GND2\. Then no pin is left for 3V3\. If it stands one row further to the front/); assert.match(w, /3V3, D10, D9, D8, D7, D6, D5, EN\. Then no pin is left for .*HEAT/); assert.match(w, /Choose connections that all have a pin on one side\.$/); assert.ok(!/full-size/.test(w), 'more room does not help');
  const three = checkOne(data('LIGHT', 'wide', d => { d.with.more = { part: 'push', name: 'Second button', legs: { x: 'MORE', y: 'GND' } }; d.code = 'const byte LIGHT = A0;\nconst byte BUTTON = A1;\nconst byte MORE = A2;\nvoid setup() {}\nvoid loop() { analogRead(LIGHT); analogRead(BUTTON); analogRead(MORE); }\n'; }));
  assert.match(three.wrong[0], /GND2\. Then no pin is left for (LIGHT|BUTTON|MORE)\. If/, 'two pins can measure, so the third connection finds none');
});
test('an old layout stays, and for a finished build Pinbin does not look for another', () => {
  const d = { ...data('LIGHT', 'wide'), plan: copy(PLANS['LIGHT wide']) }; assert.deepEqual([checkOne(d).wrong, checkOne(d).plan, checkOne(d, true).moved], [undefined, undefined, undefined]);
  const bad = copy(d); bad.plan.place.wide.y = 3; assert.equal(checkOne(bad, true).moved, 1, 'the front row has no 3V3'); delete bad.plan; assert.equal(checkOne(bad, true).moved, 1);
});
test('a long breadboard: the same first columns, more of them, and its own long lines', () => {
  const h = (k, b) => hole(k, b).map(v => +v.toFixed(2)); assert.deepEqual(h('j1', BREADS.full), h('j1')); assert.deepEqual(h('a63', BREADS.full), [162.65, 40.97]); for (const b of [BREADS.half, BREADS.full]) assert.ok(Math.abs(b.left + b.x0 - 2.63) < 1e-9, 'the drawing and the holes agree');
  for (const [k, b] of [['a64', BREADS.full], ['tn1', BREADS.full], ['tn2', BREADS.full], ['tn8', BREADS.full], ['tn62', BREADS.full], ['a31'], ['tn6'], ['a0']]) assert.throws(() => hole(k, b), /No such hole/, k); assert.equal(Array.from({ length: 63 }, (_, i) => i + 1).filter(BREADS.full.has).length, 50); // The sheet: 50 holes in each long line
  const pr = made('FAR', 'slim long'), s = step(pr, 'Test the long lines') || step(pr, 'Test the two long lines'); assert.deepEqual(s.pts.map(k => k.slice(2)), ['3', '61']); assert.deepEqual(pr.needs.find(n => n[0] == 'long'), ['long', 1]); assert.ok(!pr.needs.some(n => n[0] == 'bread')); assert.equal(pr.part.bread, 'long');
  assert.deepEqual([pr.box[0], +(pr.box[0] + pr.box[2]).toFixed(1)], [-19, 171.5], 'the picture shows all of it'); // To 166.46, with 5 mm free on the right. At the left the plug ends: the first column is at 5.17, the socket 2 mm before it, the Micro-USB plug reaches 3.2 + 17 mm further, and 2 mm stay free
  assert.ok(steps(pr).filter(x => /^Beep test,/.test(x.t)).flatMap(x => x.pts).every(k => +k.slice(2) > 50), 'the tests are at its right end');
});
test('a loose board at the right of the breadboard goes further to the right', () => {
  other('pane', { at: [90, 5] }, () => { const at = bread => { const d = data('HEAT', 'slim' + bread); return needOf(d, d.code).point('L.GND')[0]; }; assert.equal(+(at(' long') - at('')).toFixed(2), 82.46); }); // 166.46 − 84
  const d = data('HEAT', 'slim long'); assert.equal(needOf(d, d.code).point('L.GND')[0], needOf(data('HEAT'), d.code).point('L.GND')[0], 'behind it, it stays');
});
test('a full-size breadboard counts before the person keeps its picture', () => {
  const b = size => ({ m3: ['bread', size] }); assert.deepEqual([b('full'), { soon: b('full') }, { ...b('half'), soon: b('full') }, { m3: ['data', {}] }, {}, undefined].map(readyBread), ['full', 'full', 'half', undefined, undefined, undefined]);
});
test('a project uses the rail order of its breadboard for holes and flat drawing', () => {
  const was = P.bread.m3;
  try {
    const defPr = made('LIGHT');
    const [defTn, defTp] = [defPr.point('tn1')[1], defPr.point('tp1')[1]];
    assert.ok(defTn < defTp);
    P.bread.m3 = ['bread', 'half', '#f3f1ea', '+-+-'];
    const flipPr = made('LIGHT');
    assert.equal(flipPr.grid.railOrder, '+-+-');
    assert.deepEqual([flipPr.point('tp1')[1], flipPr.point('tn1')[1]], [defTn, defTp]);
    assert.ok(flipPr.point('bp1')[1] < flipPr.point('bn1')[1]);
  } finally { P.bread.m3 = was; }
});
test('only a breadboard with long lines can carry a project', () => {
  for (const id of ['lamp', 'nothing', 'bread']) assert.match(checkOne(data('LIGHT', 'slim ' + id)).wrong[0], /bread must be the id of a breadboard whose model is ready-made/, id);
});
test('parts stay off the strips that a narrow breadboard main board occupies in every valid row', () => {
  const S = planner(needOf(data('LIGHT'), M.LIGHT.code));
  assert.equal(S.fits('lamp', { x: 1, y: 3, turn: 0, span: 0 }), false, 'column 1 belongs to slim in every row');
  assert.equal(S.fits('lamp', { x: 12, y: 3, turn: 0, span: 0 }), true, 'columns clear of slim stay open');
});
test('no wire in the air goes over a part that is higher than 17 mm', () => {
  const over = (tall, id = 'warm') => other(id, { tall }, () => { const pr = made('HEAT'), d = data('HEAT'); return [clashes(pr), planner(needOf(d, d.code)).judge(PLANS['HEAT slim']).bad.filter(b => b[0] == 'over').map(b => [b[1], b[2]]), stops(pr)]; });
  assert.equal(AIR, 17); assert.deepEqual(over(17), [[], [], []]); const [a, b, c] = over(17.1); assert.deepEqual(a.map(x => x.slice(1)), [['over', 'warm'], ['over', 'warm'], ['over', 'warm']]); assert.deepEqual(b.sort(), [['BUTTON', 'warm'], ['HEAT', 'warm'], ['LIGHT', 'warm']]); assert.equal(c.length, 3); assert.match(c[0], / goes through Heat sensor$/);
  assert.deepEqual(over(30, 'lamp')[0], [], 'no wire goes there');
});
test('how high a part is: its model says it, then its record', () => {
  const stand = z => ({ size: [4, 4], thick: 1, items: [{ is: 'box', at: [0, 0, 0], size: [4, 4, 5] }], stand: { items: [{ is: 'self', at: [0, 0, z] }] } }); assert.equal(highOf({ p: { m3: ['data', stand(3)] }, f: { tall: 40 } }), 8); for (const [a, b] of [[3, 9], [9, 3]]) assert.equal(highOf({ p: { m3: ['data', stand(a)], soon: { m3: ['data', stand(b)] } }, f: {} }), 14, 'the higher one of the kept and the new model'); assert.equal(highOf({ p: { soon: { m3: ['data', stand(4)] } }, f: {} }), 9); assert.equal(highOf({ p: {}, f: { tall: 12 } }), 12); assert.equal(highOf({ p: {}, f: {} }), 6);
  const back = { ...stand(2), items: [{ is: 'box', at: [0, 0, 0], size: [4, 4, 1] }, { is: 'box', side: 'back', at: [0, 0, 0], size: [2, 2, 3] }] }; back.stand.items[0].roll = 180; assert.equal(+highOf({ p: { m3: ['data', back] }, f: {} }).toFixed(2), 6, 'turned over, its back is on top: 2 + 1 for the board + 3');
});
test('a model that floats above its holes, or sinks into the breadboard', () => {
  const f = { legs: [['a', 0, 0], ['b', 1, 0], ['c', 'n', 0]] }, m = (z, x = 0) => ({ size: [10, 10], thick: 1, items: [{ is: 'box', at: [0, 0, 0], size: [10, 10, 3] }, { is: 'pin', every: [[1.27, 1.27, 0], [3.81, 1.27, 0]], to: 'down', long: 6 }], stand: { items: [{ is: 'self', at: [x - 1.27, -1.27, z] }] } });
  assert.deepEqual(standing(m(2), f), []); assert.match(standing(m(9), f)[0], /^stand: nothing goes into the hole of a, b\. The lowest point there is at z 3, so the part floats/); assert.match(standing(m(-1), f)[0], /^stand: a part of the body is at z -1\. /); assert.match(standing(m(2, 30), f)[0], /The model has nothing at that place/);
  assert.match(standing(m(9), { legs: Array.from({ length: 6 }, (_, i) => ['p' + i, i, 0]) })[0], /p0, p1, p2, p3 and 2 more/);
  assert.match(standing({ ...m(9), stand: undefined }, f)[0], /^stand: this part stands in a breadboard.*plain gray block/);
  assert.deepEqual([standing({ ...m(9), stand: undefined }, { ...f, board: {} }), standing({ ready: 'led' }, f), standing(m(9), undefined), standing(m(9), { like: 'x' })], [[], [], [], []]);
});
test('each board gets the cable for its own USB socket', () => {
  const usb = (k, board) => { const pr = made(k, board); return [pr.part.usb, pr.needs.filter(n => /^usb/.test(n[0]))]; }; assert.deepEqual(usb('LIGHT', 'slim'), ['usbm', [['usbm', 1]]]); assert.deepEqual(usb('LIGHT', 'wide'), ['usbc', [['usbc', 1]]]);
  other('slim', { socket: undefined, cable: undefined }, () => assert.deepEqual(usb('LIGHT', 'slim'), ['usbb', [['usbb', 1]]], 'the square plug')); assert.deepEqual([socketOf({}), socketOf({ socket: 'C' }), cableOf({}), cableOf({ cable: 'x' })], ['B', 'C', 'usbb', 'x']);
  const { mini, micro, C } = PLUGS; assert.deepEqual([mini, micro, C].map(p => p.metal), [[6.8, 3, 6.8], [6.85, 1.8, 5.4], [8.25, 2.4, 6.5]]); assert.deepEqual(PLUGS.B.metal, [8, 7.25, 11.75]); // The table of the USB standards
});
test('the plug is as high as the socket, measured from the face of the board', () => {
  const pr = made('LIGHT'), at = (f, d) => { const was = P.slim.m3; P.slim.m3 = d && ['data', d]; try { return +made('LIGHT').usb[2].toFixed(2); } finally { P.slim.m3 = was; } }; assert.equal(at(0), 5.6, 'without a model: 2.5 mm of plastic, a board of 1.6 mm, and the socket 1.5 mm above its face'); assert.equal(pr.usb.length, 3);
  const pins = [{ name: '5V', at: [2, 2, 0] }, { name: 'EN', at: [24.86, 2, 0] }], d = { size: [27, 19], thick: 1, items: [{ is: 'box', at: [0, 0, 0], size: [27, 19, 1] }], pins }; assert.equal(at(0, d), 5, 'the pins say how it stands: 2.5 + 1 + 1.5'); assert.equal(at(0, { ...d, stand: { items: [{ is: 'self', at: [0, 0, 7] }] } }), 8.5, 'its stand says it');
  assert.equal(faceOf({ ...d, stand: { items: [{ is: 'self' }] } }, FIT.slim), 0); assert.equal(faceOf({ ...d, stand: { items: [] } }, FIT.slim), 4.1);
});
test('an agent hears that the plug would hang in the air', () => {
  // A board of 40 × 20 mm with its first pin at 2, 2, and a Micro-USB socket of 6 × 8 × 3 mm at its left edge: its middle is at 1, 10, and 1.5 mm above the face
  const d = { size: [40, 20], thick: 1.6, pins: [{ name: 'a', at: [2, 2, 0] }, { name: 'b', at: [7.08, 2, 0] }], items: [{ is: 'box', at: [0, 0, -1.6], size: [40, 20, 1.6] }, { is: 'box', at: [-2, 6, 0], size: [6, 8, 3] }] };
  const f = (usb, socket = 'micro') => ({ legs: [['a', 0, 0], ['b', 2, 0]], board: { usb, socket } }), bad = (...a) => plugged(d, f(...a)).length; assert.equal(bad([-1, 8, 1.5]), 0); assert.match(plugged(d, f([-1, 8, -2.6]))[0], /^board\.usb: the model has no USB socket around that place/);
  for (const u of [[-1, 8, 3], [-1, 11, 1.5], [9, 8, 1.5], [-1, 8, .1]]) assert.equal(bad(u), 1, u); assert.equal(bad([-1, 8, 1.5], 'B'), 1, 'the square plug is too high for it'); assert.equal(bad([-1, 8, 1.5], 'C'), 0);
  const loose = { board: { usb: [1, 10, 1.5], socket: 'micro' } }; assert.deepEqual(plugged(d, loose), [], 'a board that lies next to the breadboard: from its corner'); assert.equal(plugged(d, { board: { usb: [1, 10, 5], socket: 'micro' } }).length, 1);
  assert.deepEqual([plugged(undefined, loose), plugged({ ready: 'led' }, loose), plugged(d, undefined), plugged(d, { board: {} }), plugged({ ...d, pins: [] }, f([-1, 8, 9])), plugged(d, { board: { usb: [1, 10, 1.5], socket: 'unknown' } })], [[], [], [], [], [], []], 'nothing to compare');
});
test('a main board with one pin for ground or power can bridge the front and back long lines', () => {
  const oneGnd = { ...FIT.slim, hubs: { GND: ['GND'], '3V3': ['3V3'], '5V': ['5V'] } };
  other('slim', oneGnd, () => {
    const d = data('HEAT', 'slim long'), need = needOf(d, d.code), P = planner(need), base = copy(PLANS['HEAT slim']);
    const c = { 'warm.GND': { r: 0, d: 0, j: 0, x: 3 }, 'lamp.minus': { r: 0, d: 0, j: 1, x: 3 }, 'warm.VCC': { r: 0, d: 0, j: 0, x: 3 }, 'L.VCC': { r: 0, d: 0, j: 0, x: 15 }, 'L.GND': { r: 0, d: 0, j: 0, x: 17 }, 'in tn': { r: 0, d: 0, j: 0, x: 3 }, 'in tp': { r: 0, d: 2, j: 0, x: 3 }, 'across bn': { r: 0, d: 0, j: 0, x: 20 } };
    const laid = P.lay({ place: base.place, desk: {}, pin: base.pin, c, side: 0, end: 0 });
    const ac = laid.wires.filter(w => w.slot.startsWith('across '));
    assert.deepEqual(ac.map(w => [w.slot, w.net, w.k, w.a.slice(0, 2), w.b.slice(0, 2)]), [['across bn', 'GND', 'mm', 'tn', 'bn']]);
    const pr = make(d, { ...laid, order: P.judge(laid).order }, d.code);
    const w = pr.wires().find(x => x.slot == 'across bn');
    assert.equal(w.t, 'Ground for the front line');
    assert.equal(w.why, 'The two − lines of the breadboard do not touch. This wire joins them.');
    assert.equal(w.A, 'the − line at the back'); assert.equal(w.B, 'the − line at the front');
    assert.deepEqual(stops(pr), []);
    // Without the bridge wire, both judge and checks stop
    const cut = { ...laid, wires: laid.wires.filter(x => x.slot != 'across bn'), order: P.judge(laid).order };
    assert.ok(P.judge(cut).bad.some(b => b[0] == 'not joined'));
    assert.ok(stops(make(d, cut, d.code)).some(t => /missing wire/.test(t)));
    // Bridging power names the voltage and side, and reversing side feeds bn directly and bridges to tn
    const cPow = { ...c, 'L.VCC': { r: 0, d: 0, j: 1, x: 15 }, 'across tp': { r: 0, d: 2, j: 0, x: 21 } };
    const rev = P.lay({ place: base.place, desk: {}, pin: base.pin, c: cPow, side: 1, end: 0 });
    const acRev = rev.wires.filter(x => x.slot.startsWith('across '));
    assert.deepEqual(acRev.map(x => [x.slot, x.a.slice(0, 2), x.b.slice(0, 2)]), [['across tn', 'bn', 'tn'], ['across tp', 'bp', 'tp']]);
    assert.equal(+acRev[1].b.slice(2), +acRev[1].a.slice(2) + 2, 'across wire shifts its far end by d');
    const prRev = make(d, { ...rev, order: P.judge(rev).order }, d.code);
    assert.equal(prRev.wires().find(x => x.slot == 'across tn').t, 'Ground for the back line');
    const pw = prRev.wires().find(x => x.slot == 'across tp');
    assert.equal(pw.t, 'Power for the back line');
    assert.equal(pw.why, 'The two + lines of the breadboard do not touch. This wire brings 3.3 V to both.');
    // When all parts share one side, no bridge wire is added
    const single = P.lay({ place: base.place, desk: {}, pin: base.pin, c: {}, side: 0, end: 0 });
    assert.deepEqual(single.wires.filter(x => x.slot.startsWith('across ')), []);
    // On two breadboards, an across wire stays on the left breadboard even if c.x > 100
    const twoNeed = needOf({ ...M.HEAT, board: 'slim', breads: 2 }, M.HEAT.code), P2 = planner(twoNeed);
    const l2 = P2.lay({ place: base.place, desk: {}, pin: base.pin, c: { ...c, 'across bn': { r: 0, d: 2, j: 0, x: 115 } }, side: 0, end: 0 });
    const ac2 = l2.wires.find(x => x.slot == 'across bn');
    assert.deepEqual([ac2.a, ac2.b], ['tn15', 'bn17'], `stays on left breadboard: ${ac2.a} -> ${ac2.b}`);
  });
});
