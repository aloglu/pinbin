// What Pinbin makes from the data of a project, piece by piece: wires, steps, checks and help. The project is invented (every-piece.mjs), and a person read each expected line and worked out each number.
// If a text changes on purpose, change it here too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../../pinbin/static/js/engine/core.js';
import { ST } from '../../pinbin/static/js/state.js';
import { FIT, PADS, QUARTER, bodyOf, fitOf, flatWay, hasBands, inLed, inTo92, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { hole } from '../../pinbin/static/js/engine/drawing.js';
import { castOf, electric, glowsOf, make, needOf, withHello } from '../../pinbin/static/js/engine/project.js';
import { edges, lineGap, planner } from '../../pinbin/node/planner.js';
import { take } from '../../pinbin/static/js/records.js';
import { code, data, parts, plan } from './every-piece.mjs';

take({ version: 1, part: parts, buy: [], project: [], build: [], draft: [] }); takeFits();
const copy = structuredClone, clean = o => JSON.parse(JSON.stringify(o)); // Without the fields that are undefined
const made = (f, more = code) => { const d = copy(data), p = copy(plan); f?.(d, p); return make(d, p, more); }, wire = (pr, id) => pr.wires().find(w => w.id == id), step = (pr, t) => pr.steps().flatMap(g => g[1]).find(s => s.t == t), check = (pr, t) => pr.checks().find(c => c[1] == t);
const other = (id, change, f) => { const was = FIT[id]; FIT[id] = { ...was, ...change }; try { return f(); } finally { FIT[id] = was; } }; // Another record for a moment

const WIRES = [ // id, stage, name, from, to, why
  ['g-pull.2', 0, 'Resistor ground', 'hole e2, behind the left leg of the 10 kΩ resistor', 'the − line at the back', 'It brings the number down.'],
  ['g-lamp.minus', 0, 'Lamp ground', 'hole e20, behind the short leg of the lamp', 'the − line at the back', 'It is the way back for the electricity that goes through the lamp.'],
  ['g-L.GND', 0, 'Pane ground', 'GND on the pane', 'the − line at the back', 'The way back of the pane.'],
  ['g-in_tn', 0, 'Tiny ground', 'GND on the tiny board, next to the edge', 'the − line at the back', 'Ground for all.'],
  ['s-pull.1<', 0, 'Eye to resistor', 'hole f12, in front of the left leg of the eye', 'hole e7, behind the right leg of the 10 kΩ resistor', 'It connects two parts that do not sit next to each other.'],
  ['s-L.SDA', 0, 'Pane, SDA', 'SDA on the pane', 'A1 on the tiny board', ''],
  ['s-EYE', 0, 'Eye signal', 'hole c7, in front of the right leg of the 10 kΩ resistor', 'A0 on the tiny board', 'The number of the eye.'],
  ['s-BUTTON', 0, 'Button signal', 'hole e1, behind the button', '5 on the tiny board', 'The tiny board notices the button through this wire.'],
  ['s-LIGHT', 0, 'Lamp signal', 'hole b17, in front of the left leg of the 300 Ω resistor', '4 on the tiny board', 'The tiny board turns the lamp on through this wire.'],
  ['p-eye.1', 0, 'Eye power', 'hole j13, behind the right leg of the eye', 'the + line at the back', 'The eye gets its power from here.'],
  ['p-L.VCC', 0, 'Pane power', 'VCC on the pane', 'the + line at the back', 'Power of the pane.'],
  ['p-in_tp', 0, 'Tiny power', '5V on the tiny board', 'the + line at the back', 'Plus for all.'],
  ['g-valve.E', 1, 'Valve ground', 'hole c26, in front of the left leg of the valve', 'the − line at the back', 'It is the way back for the electricity that goes through the valve.'],
  ['s-HORN', 1, 'Valve signal', 'hole j16, behind the 1 kΩ resistor', '3 on the tiny board', 'It opens the valve.'],
  ['s-r1k.2<', 1, 'Valve to resistor', 'hole b27, in front of the middle leg of the valve', 'hole d16, in front of the 1 kΩ resistor', 'It connects two parts that do not sit next to each other.'],
  ['p-horn.plus', 1, 'Horn power', 'hole e29, behind the horn', 'the + line at the back', 'The horn gets its power from here.'],
];
const STEPS = [ // Each group: its name, and its steps with title, text, what lights up, and the rest. A wire stands here as its id
  ['Get ready', [
    ['Unplug everything', 'Pull out the USB cable. Leave its round socket empty. Without power, a wrong wire cannot break anything while you build.', [], {}],
    ['Turn the breadboard', 'Put it in front of you with the letter a on your side and the letter j at the back. Number 1 is then on the left. The picture uses the same letters and numbers. If the + and − lines on your board are in another order, follow the signs on your board, not the picture.', ['bread'], {}],
    ['Test the meter', 'Turn the dial of your meter to the sound symbol. Touch its two metal tips together.', [], { res: [['No beep', '', 'Black goes into COM, red into VΩ.'], ['Keeps beeping', 'ok', 'The meter works.'], ['On and off', '', 'Press harder, or change its battery.']] }],
    ['Test the two long lines', 'Push a wire into the first and the last hole of the − line at the back. Touch both wires with the meter. Then do the same with the + line. Then pull them out.', ['bread'], { pts: ['tn1', 'tn29'], res: [['No beep', 'stop', 'It is cut. Tell your agent.'], ['Keeps beeping', 'ok', 'The line is not cut.'], ['On and off', '', 'A wire is loose. Push it in again.']] }],
  ]],
  ['Push in the parts', [
    ['Eye', 'Its legs go into h13 and h12.', ['eye'], { pts: ['h13', 'h12'], lift: ['eye'] }],
    ['10 kΩ resistor', 'Bend its legs down. Put one into d7 and the other into d2, either way around. Its stripes are brown, black, black, red, brown. With four stripes: brown, black, orange, gold.', ['pull'], { pts: ['d7', 'd2'], lift: ['pull'], go: ['look-size-10000', 'See its colors'] }],
    ['Button', 'Its legs go into a2 and a1.', ['push'], { pts: ['a2', 'a1'], lift: ['push'] }],
    ['Test the button', 'Push a wire into e2 and one into e1, and press.', ['push'], { pts: ['e2', 'e1'], ohms: undefined, res: [['No beep', '', 'Check e2 and e1.'], ['When pressed', 'ok', 'It works.'], ['Keeps beeping', 'stop', 'Its legs touch.']] }],
    ['Lamp', 'The long leg goes into a21. The short leg goes into a20.', ['lamp'], { pts: ['a21', 'a20'], lift: ['lamp'] }],
    ['300 Ω resistor', 'Bend its legs down. Put one into c17 and the other into c21, either way around. Its stripes are orange, black, black, black, brown. With four stripes: orange, black, brown, gold.', ['hold'], { pts: ['c17', 'c21'], lift: ['hold'], go: ['look-size-300', 'See its colors'] }],
  ]],
  ['Ground wires', [
    'g-pull.2',
    'g-lamp.minus',
    'g-L.GND',
    'g-in_tn',
  ]],
  ['Signal wires', [
    's-pull.1<',
    's-L.SDA',
    's-EYE',
    's-BUTTON',
    's-LIGHT',
  ]],
  ['Power wires', [
    'p-eye.1',
    'p-L.VCC',
    'p-in_tp',
  ]],
  ['Check before you add power', [
    ['Compare every wire', 'Go through the ground, signal and power wires once more. Look at the picture, then at your board. Bare metal must not touch other bare metal.', ['g-pull.2', 'g-lamp.minus', 'g-L.GND', 'g-in_tn', 's-pull.1<', 's-L.SDA', 's-EYE', 's-BUTTON', 's-LIGHT', 'p-eye.1', 'p-L.VCC', 'p-in_tp'], {}],
    ['Beep test from + to −', 'Push a wire into the + line and one into the − line at the back. Touch both wires with the meter. Then pull them out.', ['bread'], { pts: ['tp28', 'tn28'], res: [['No beep', 'ok', 'They do not touch.'], ['One short beep', 'ok', 'The parts only fill up.'], ['Keeps beeping', 'stop', 'They touch. Do not add power.'], ['On and off', 'stop', 'Something is loose. Find it.']] }],
  ]],
  ['First try', [
    ['Plug in the USB cable', 'Connect the tiny board to your computer. Look at its PWR light and at the pane. Do not press yet.', ['usb', 'main', 'pane'], { res: [['Heat or a smell', 'stop', 'Unplug immediately.'], ['Both light up', 'ok', 'Go on.'], ['Only PWR', 'stop', 'Unplug. See Checks for help.'], ['PWR stays dark', 'stop', 'Unplug. Repeat the beep test.']] }],
    ['Send the program', 'Press the arrow in the app.', ['usb', 'main'], { copy: true }],
    ['Test the lamp', 'Press its reset button. Look at the lamp. It must blink two times when the program starts.', ['lamp', 'main', 's-LIGHT'], { res: [['Two blinks', 'ok', 'The LED and its wires work.'], ['Stays dark', '', 'Unplug. Turn the LED around, or try another one.'], ['Always on', '', 'Check the wire at pin 4. Send the program again.']] }],
    ['Cover the eye', 'The lamp comes on.', ['eye', 'lamp'], { res: [['It comes on', 'ok', 'It works.'], ['Stays dark', '', 'Use less light.'], ['Always on', '', 'Use more light.']] }],
    ['Look at it', 'Take your time.', [], {}],
  ]],
  ['Add the horn', [
    ['Unplug the USB cable again', 'Leave its round socket empty. Never add parts while the power is on.', [], {}],
    ['Horn', 'Its legs go into b29 and b28.', ['horn'], { pts: ['b29', 'b28'], lift: ['horn'] }],
    ['Valve', 'Its legs go into e28, e27 and e26. The flat side looks toward you.', ['valve'], { pts: ['e28', 'e27', 'e26'], lift: ['valve'] }],
    ['1 kΩ resistor', 'Bend its legs down. Put one into h16 and the other into e16, either way around. Its stripes are brown, black, black, brown, brown. With four stripes: brown, black, red, gold.', ['r1k'], { pts: ['h16', 'e16'], lift: ['r1k'], go: ['look-size-1000', 'See its colors'] }],
    'g-valve.E',
    's-HORN',
    's-r1k.2<',
    'p-horn.plus',
    ['Beep test again', 'Push a wire into the + line and one into the − line at the back. Touch both wires with the meter. Then pull them out.', ['bread'], { pts: ['tp28', 'tn28'], res: [['No beep', 'ok', 'They do not touch.'], ['One short beep', 'ok', 'The parts only fill up.'], ['Keeps beeping', 'stop', 'They touch. Do not add power.'], ['On and off', 'stop', 'Something is loose. Find it.']] }],
    ['Plug in the USB cable last', 'Press the button. The horn sounds.', ['usb', 'horn', 'valve', 'push'], { res: [['Heat or a smell', 'stop', 'Unplug immediately.'], ['It works', 'ok', 'Go on.'], ['Nothing happens', '', 'Unplug. See Checks for help.']] }],
  ]],
];
const CHECKS = [
  ['check', 'The valve can get hot', 'Its base gets only about 4.3 mA, and the load needs about 10 mA to turn it all the way on. It can get hot. Ask your agent if the base resistor needs less Ω.', ['valve', 'r1k']],
  ['check', 'Check the program', 'Pinbin did not compile the program. Ask your agent to check this copy for your board and its libraries before you build.', ['main']],
  ['check', 'Read the names on the pane', 'The order can differ.', ['pane', 'g-L.GND', 's-L.SDA', 'p-L.VCC', 'eye'], ''],
  ['check', 'The long lines must not be cut', 'On some breadboards, the long lines stop in the middle. Some parts would then have no ground. The beep test in Get ready finds this.', ['bread'], ''],
  ['check', 'The project asks this', 'Look at 4.', ['hold'], 'main/1'],
  ['none', 'Almost nothing goes through the eye', 'Even in bright light, it is 0.5 mA at most. The 10 kΩ resistor holds the rest back.', ['eye', 'pull'], 'eye/0'],
  ['none', 'The lamp has a resistor', 'With 300 Ω, about 10 mA goes through the lamp. It can take 20 mA, and a pin of the tiny board can give 10 mA.', ['hold', 'lamp', 's-LIGHT'], 'lamp/0 main'],
  ['none', 'The button gets no power wire', 'It only connects a signal wire to ground when you use it. No wire brings it power, so a wrong turn cannot break it.', ['push', 'g-pull.2', 's-BUTTON'], 'push/0'],
  ['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. A loose wire on your real board still can, so do the beep test before you add power.', ['g-in_tn', 'p-in_tp']],
  ['none', 'The tiny board is known', 'It is in the test.', ['main'], 'main/0'],
  ['none', 'The project says this', 'Leg h13 gets plus.', ['eye'], 'eye'],
];
const HELP = [
  ['The pane is dark', 'Check tp7 and A1.', ['pane', 'g-L.GND', 's-L.SDA', 'p-L.VCC']],
  ['The pane is pale', 'Turn its screw.', ['pane']],
  ['The lamp does the opposite', 'Swap the wires of A0.', ['eye', 's-pull.1<', 's-EYE', 'main']],
  ['The lamp never comes on', 'Turn it around.', ['lamp', 'g-lamp.minus']],
  ['No port', 'Try another cable.', ['usb', 'main']],
  ['No answer', 'Start it again.', ['main']],
];

test('every wire has a name, both of its ends in words, and a reason', () => assert.deepEqual(made().wires().map(w => [w.id, w.st, w.t, w.A, w.B, w.why]), WIRES));
test('the steps stand in the safe order, with their texts, their results and what lights up', () => {
  const pr = made(), S = pr.steps(); assert.deepEqual(S.map(g => g[0]), STEPS.map(g => g[0]));
  S.forEach(([g, l], i) => { const want = STEPS[i][1]; assert.equal(l.length, want.length, g); l.forEach(({ t, b, on, ...o }, k) => { const w = want[k];
    if (typeof w != 'string') return assert.deepEqual(clean([t, b, on, o]), clean(w)); const [id, , name, from, to, why] = WIRES.find(x => x[0] == w), c = wire(pr, id).c; // A step for a wire
    assert.deepEqual([t, b, on, o], [name, `Connect ${from}${from.includes(',') ? ',' : ''} to ${to}. ${why}`.trim(), [id], { wire: id, c, why }]); }); });
});
test('checks: Stop first, then what needs a look, then what is right. Each one shows its things and its source', () => {
  assert.deepEqual(clean(made().checks()), CHECKS);
  const l = made((d, p) => { p.wires.find(w => w.slot == 'eye.1').b = 'tp19'; p.wires.find(w => w.slot == 'lamp.minus').b = 'tn17'; }).checks(), kinds = l.map(c => c[0]).join(' '); assert.match(kinds, /^stop( stop)*( check){5}( none){6}$/); // Two short wires that cross
  assert.ok(l.some(c => c[0] == 'stop' && / is in the way of /.test(c[1])));
});
test('two things at one place: the Stop names both, and says where', () => {
  const pr = made((d, p) => { Object.assign(p.place.lamp, { x: 17, y: 11 }); }), l = pr.checks().filter(c => / is in the way of /.test(c[1])); assert.ok(l.length);
  for (const [k, t, b, on] of l) { assert.equal(k, 'stop'); assert.equal(on.length, 2); const names = on.map(id => wire(pr, id)?.t || pr.cast[id].name); assert.equal(t, `${names[0]} is in the way of ${names[1]}`); assert.match(b, /^Both need the place at \S+\. Do not build this part\. Tell your agent\.$/); }
  assert.ok(l.some(c => c[3].includes('lamp') && /^Lamp is|of Lamp$/.test(c[1]))); assert.ok(l.some(c => c[3].some(id => wire(pr, id))), 'a wire has its name too');
});
test('help: first the boards that show if it works at all, then the project, then its parts', () => {
  assert.deepEqual(made().help(), HELP);
  const two = made((d, p) => { p.place.lamp2 = { x: 10, y: 12, turn: 2, span: 0 }; d.with.lamp2 = { ...d.with.lamp, name: 'Lamp two' }; d.with.lamp.me = d.with.lamp2.me = 'the lamp'; }); // The same problem for two parts says which one
  assert.deepEqual(two.help().filter(h => /never comes on/.test(h[0])).map(h => h[0]), ['The lamp never comes on', 'The lamp never comes on: lamp two']);
});
test('what the page and the pictures read', () => {
  const pr = made(); assert.deepEqual(pr.base, ['bread', 'main', 'pane']); assert.deepEqual(pr.loose, { U: 'main', L: 'pane' }); assert.deepEqual([pr.show('U.GND2'), pr.show('U.A0'), pr.show('a1')], ['GND', 'A0', '']);
  assert.deepEqual(pr.part, { usb: 'usbb', bread: 'bread', pane: 'pane', eye: 'eye', pull: 'r10000', push: 'push', lamp: 'lamp', hold: 'r300', horn: 'horn', valve: 'valve', r1k: 'r1000' });
  assert.deepEqual(Object.fromEntries(pr.needs), { main: 1, pane: 1, bread: 1, eye: 1, r10000: 1, push: 1, lamp: 1, r300: 1, horn: 1, valve: 1, r1000: 1, mf: 3, mm: 8, link: 5, usbb: 1 });
  assert.deepEqual(pr.box, [-69, -83, 158, 142]); // The pane is highest: −54 − 25 − 4. The tiny board is lowest: 0 + 5 + 50
  assert.match(pr.program, /^const byte EYE = A0;\nconst byte BUTTON = 5;\nconst byte LIGHT = 4;\nconst byte HORN = 3;$/m);
  const near = (a, b) => assert.equal(a.length, b.length) || a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < .01, `${a} is not ${b}`)), body = id => pr.bodies().filter(b => b.id == id); // Hole 1 of line j is at 5.17, 13.03
  near(body('eye')[0].a, [2.63 + 13 * 2.54 - 1.27, 5.41 + 5 * 2.54]); const [v] = body('valve'); near(v.p, [2.63 + 28 * 2.54 - 2.54, 5.41 + 10 * 2.54]); assert.deepEqual([v.w, v.h], [2.5, 2]); assert.ok(body('g-pull.2')[0].wire); assert.equal(body('s-EYE').length, 0, 'only a flat wire lies on the board');
});
test('names of the wires from the main board: back and front, only when there are two', () => {
  const pr = made((d, p) => p.wires.push({ slot: 'in bn', net: 'GND', a: 'U.GND2', b: 'bn1', k: 'mm' })); assert.deepEqual(pr.wires().filter(w => /^Tiny/.test(w.t)).map(w => [w.id, w.t, w.why]), [['g-in_bn', 'Tiny ground, front', 'Ground for all.'], ['g-in_tn', 'Tiny ground, back', 'Ground for all.'], ['p-in_tp', 'Tiny power', 'Plus for all.']]);
  assert.deepEqual(step(pr, 'Test the long lines').b, 'Push a wire into the first and the last hole of the − line at the back. Touch both wires with the meter. Then do the same with the − line at the front and the + line at the back. Then pull them out.');
  other('main', { why: undefined }, () => assert.equal(wire(made(), 'g-in_tn').why, 'It turns the whole − line into [[ground]].'));
});
test('the reason of a signal wire: from the project, from the leg, or from what the program does', () => {
  const why = (f, more) => wire(made(f, more), 's-LIGHT').why; assert.equal(why(d => { d.nets.LIGHT = { name: 'Light', why: 'From the project.' }; }), 'From the project.'); assert.equal(wire(made(d => { d.nets.LIGHT = { name: 'Light' }; }), 's-LIGHT').t, 'Light');
  assert.equal(wire(made(d => { d.with.hold.why = { 1: 'x' }; }), 's-LIGHT').why, 'The tiny board turns the lamp on through this wire.'); other('r300', { why: { 1: 'From the leg {1}.' } }, () => assert.equal(why(), 'From the leg c17.'));
  assert.equal(wire(made(d => { delete d.nets.EYE; }), 's-EYE').why, 'The tiny board notices the eye through this wire.');
  other('push', { printed: true }, () => { const pr = made(); assert.equal(wire(pr, 's-BUTTON').t, 'Button, y'); assert.equal(wire(pr, 's-BUTTON').A, 'hole e1, behind the y pin of the button'); assert.match(step(pr, 'Button').b, /^First read the names on it\. x goes into a2 and y goes into a1\.$/); });
});
test('names of the legs stand on a module, and not on a plain part, a copy of one or a resistor', () => {
  const bare = { printed: undefined }, step1 = (fit, record = {}) => other('valve', { ...bare, row: undefined, put: undefined, ...fit }, () => { const was = P.valve.fit; P.valve.fit = { ...was, ...record }; try { return step(made(), 'Valve').b; } finally { P.valve.fit = was; } });
  assert.match(step1({}), /^First read the names on it\. C goes into e28, B goes into e27 and E goes into e26\.$/); assert.match(step1({ row: ['C', 'B', 'E'] }), /^Its legs go into/); assert.match(step1({}, { like: 'horn' }), /^Its legs go into/); assert.match(step1({}, { ohm: 5 }), /^Its legs go into/);
  assert.match(other('horn', bare, () => step(made(), 'Horn').b), /^Its legs go into b29 and b28\.$/); // Two legs are never a module
});
test('the USB step says what a light means, also without a screen', () => {
  const pr = made(d => { d.stages[0] = { name: 'Switch it on' }; d.with.pane.stage = 1; }), s = step(pr, 'Plug in the USB cable'); assert.deepEqual(clean(s), { t: 'Plug in the USB cable', b: 'Connect the tiny board to your computer. Look at its PWR light.', on: ['usb', 'main'], res: [['Heat or a smell', 'stop', 'Unplug immediately.'], ['PWR lights up', 'ok', 'Go on.'], ['PWR stays dark', 'stop', 'Unplug. Repeat the beep test.']] });
  assert.equal(pr.steps()[6][0], 'Switch it on'); assert.deepEqual(other('pane', { shows: undefined }, () => step(made(), 'Plug in the USB cable').on), ['usb', 'main']); assert.match(other('main', { off: undefined }, () => step(made(), 'Unplug everything').b), /cable\. Without power/);
});
test('what is open in the record of a part stands in the checks, only for a part with its own numbers', () => {
  const was = P.eye; P.eye = { ...was, unsure: true, check: [{ title: 'Its top', say: 'Look at it.' }] };
  try {
    assert.deepEqual(clean(check(made(), 'Nobody has checked your Eye for light')), ['check', 'Nobody has checked your Eye for light', 'Your agent has not compared your own part with the maker’s page. Read what is printed on it, and look at its legs. If anything differs from this plan, stop and tell your agent.', ['eye']]);
    assert.deepEqual(clean(check(made(), 'Its top')), ['check', 'Its top', 'Look at it.', ['eye'], 'eye/0']); P.eye = { ...P.eye, fit: undefined }; assert.equal(check(made(), 'Its top'), undefined);
  } finally { P.eye = was; }
});
test('a text can name the wire of a screen, and says so when there is none', () => {
  const help = l => other('pane', { help: [['Dark', l]] }, () => made().help()[0][1]); assert.equal(help('{at VCC} {at GND} {at SDA}'), 'tp7 tn5 A1');
  assert.throws(() => other('pane', { help: [['Dark', '{at VCC}']] }, () => made((d, p) => { p.wires = p.wires.filter(w => w.slot != 'L.VCC'); }).help()), /every: no wire goes to VCC/);
});

// ---- How much electricity. Only the connections count here. x mA for a horn at 5 V, and 20 mA for a pin
const flow = (things, pins, more = {}) => other('main', { pinMax: 500, ...more }, () => { const d = { board: 'main', with: Object.fromEntries(Object.entries(things).map(([id, [ma, plus]]) => [id, { part: 'h' + ma, legs: { plus, minus: 'GND' } }])) }; for (const [ma] of Object.values(things)) { P['h' + ma] = { id: 'h' + ma, name: 'Horn ' + ma, fit: {} }; FIT['h' + ma] = { ...FIT.horn, me: 'horn ' + ma, ways: [{ from: 'plus', to: 'minus', ma, one: 1 }] }; }
  return electric({ data: d, cast: castOf(d), program: pins.map(n => `const byte ${n} = 2; pinMode(${n}, OUTPUT);`).join('\n'), plan: { pin: Object.fromEntries(pins.map(n => [n, 'U.2'])) }, wires: () => [], wiresOf: () => [], LEG: {}, loose: {} }).filter(c => c[0] == 'stop'); });
test('everything together: 400 mA from the USB cable is the most, and all pins together have their own limit', () => {
  assert.deepEqual(flow({ a: [150, '5V'], b: [250, '5V'] }, []), []); assert.deepEqual(clean(flow({ a: [150, '5V'], b: [251, '5V'] }, [])), [['stop', 'Everything together needs too much', 'It is about 401 mA, and the USB cable gives 400 mA safely. It needs its own power, and Pinbin cannot plan that yet. Do not build this. Tell your agent.', ['a', 'b']]]);
  assert.deepEqual(flow({ a: [14, 'ONE'], b: [16, 'TWO'], c: [200, '5V'] }, ['ONE', 'TWO']), [], 'the + line does not count for the pins'); assert.deepEqual(clean(flow({ a: [15, 'ONE'], b: [16, 'TWO'] }, ['ONE', 'TWO'])), [['stop', 'The pins together give too much', 'It is about 31 mA, and all pins of the tiny board together can give 30 mA. Do not build this. Tell your agent.', ['a', 'b']]]);
  assert.deepEqual(flow({ a: [15, 'ONE'], b: [16, 'TWO'] }, ['ONE', 'TWO'], { all: undefined }), []);
});
test('a transistor: what it turns on gets its power from the + line, or the page says nothing about it', () => {
  const t = 'The horn does not load the pin', mild = { ways: [{ from: 'plus', to: 'minus', ma: 40, one: 1 }] };
  other('horn', mild, () => { assert.equal(check(made(), t)[2], 'The pin sends only about 4 mA into the valve. The horn gets its power from the + line. Nobody has measured it.'); assert.equal(other('horn', { ...mild, open: undefined }, () => check(made(), t)[2]), 'The pin sends only about 4 mA into the valve. The horn gets its power from the + line.'); });
  const none = made((d, p) => { delete d.with.horn; p.wires = p.wires.filter(w => w.slot != 'horn.plus'); }).checks(); assert.ok(!none.some(c => /does not load the pin/.test(c[1]))); // Nothing hangs on it
});

// ---- How a part fits, from its record
test('a resistor has stripes from 1 Ω to 10 MΩ', () => { assert.deepEqual([.99, 1, 470, 1e7, 1.01e7, undefined].map(hasBands), [false, true, true, true, false, false]); });
test('the fields of a record give the fit, and a copy takes the fit of the other part', () => {
  assert.deepEqual(fitOf({ like: 'lamp', me: 'the other lamp' }).ways, FIT.lamp.ways); assert.equal(fitOf({ like: 'lamp', me: 'the other lamp' }).me, 'the other lamp'); assert.deepEqual(fitOf({ like: 'nobody', me: 'x' }), { me: 'x' }); assert.deepEqual(fitOf({ like: 'bread', me: 'x' }), { me: 'x' }, 'a part without a fit'); assert.deepEqual(fitOf({ me: 'x' }).turns, undefined); assert.deepEqual(fitOf({ legs: [['1', 0, 0]] }).turns, [0, 2]);
  assert.deepEqual(fitOf({ checks: [['check', 'a', 'b', 1], ['check', 'a', 'b', 'my source'], ['check', 'a', 'b', [0, 2]], ['check', 'a', 'b']] }, 'id').checks.map(c => c[3]), ['id/1', 'my source', 'id/0 id/2', '']);
  const s = FIT.pane; assert.deepEqual([s.mark, s.wire, s.legs, s.same, s.start], ['L', 'mf', [['GND'], ['VCC'], ['SDA']], [], []]); assert.equal(FIT.main.mark, 'U');
});
test('new records replace all of the old ones, and a resistor gets its picture', () => {
  FIT.gone = PADS.gone = {}; P.empty = { id: 'empty', name: 'Only a word', fit: { job: 'x' } }; P.r300.m3 = undefined; P.r1000.m3 = ['own']; P.old = { id: 'old', name: 'Old resistor', m3: ['res', [2, 2, 0, 0, 1]] }; P.lampish = { id: 'lampish', name: 'Lamp', m3: ['led', '#f00'] };
  takeFits(); assert.deepEqual([FIT.gone, PADS.gone, FIT.empty, PADS.lampish], [undefined, undefined, undefined, undefined]); assert.equal(P.r300.m3[0], 'res'); assert.deepEqual(P.r300.m3[1].slice(0, 4), [3, 0, 0, 0]); assert.deepEqual(P.r1000.m3, ['own'], 'its own picture stays');
  assert.deepEqual(PADS.old.ways, [{ from: '1', to: '2', ohm: 220, watt: undefined }]); assert.deepEqual([PADS.r300.ways[0].ohm, PADS.r300.tag, PADS.r300.me], [300, 'Resistor', 'the resistor']); for (const id of ['empty', 'old', 'lampish']) delete P[id];
});
test('the ready-made light stands only on two legs next to each other', () => {
  const at = (legs, m3 = ['led']) => inLed({ p: { m3 }, f: { legs } }); assert.equal(at([['a', 0, 0], ['b', 1, 0]]), true); assert.equal(at([['a', 0, 2], ['b', 1, 2]]), true);
  for (const l of [[['a', 0, 0]], [['a', 0, 0], ['b', 2, 0]], [['a', 1, 0], ['b', 1, 0]], [['a', 0, 0], ['b', 1, 1]], [['a', 0, 0], ['b', 1, 0], ['c', 2, 0]]]) assert.ok(!at(l), JSON.stringify(l)); assert.ok(!at([['a', 0, 0], ['b', 1, 0]], ['to92']));
});
test('four wires leave a screen side by side, and the upper one makes the wider loop', () => {
  const near = (l, want) => { assert.equal(l.length, want.length); l.forEach((p, i) => p.forEach((v, k) => assert.ok(Math.abs(v - want[i][k]) < .01, `${i}: ${p} is not ${want[i]}`))); }, { path } = fitOf({ screen: { at: [0, 0], pins: { A: [0, 20], B: [0, 22] } } }), d = Math.SQRT1_2; // The first pin is at 20, so the middle of each loop is at 34
  near(path([10, 20], [30, 60]), [[3.4, 20], [-1.1, 20], [-1.1 - 14 * d, 34 - 14 * d], [-15.1, 34], [-1.1 - 14 * d, 34 + 14 * d], [30, 56], [30, 60]]); near(path([10, 22], [30, 60]), [[3.4, 22], [-1.1, 22], [-1.1 - 12 * d, 34 - 12 * d], [-13.1, 34], [-1.1 - 12 * d, 34 + 12 * d], [30, 56], [30, 60]]);
  for (const x of [2.9, -10]) near(path([10, 20], [x, 60]), [[3.4, 20], [-1.1, 20], [x + 8, 26 + 7.6 * .8], [x, 54], [x, 60]]); // To the left of the screen, without a loop
  near(fitOf({ screen: { at: [5, -40], pins: { A: [0, 24], B: [0, 20] } } }).path([10, -20], [30, 60]).slice(1, 2), [[-1.1, -20]]); // The highest pin counts, together with the place of the screen
});
test('the planner knows the edges of a round button, and keeps high wires away from it', () => { // It stopped with an error when a part for the hand had a round body
  const J = planner(needOf(data, code)).judge(plan); assert.deepEqual(J.bad, []); assert.deepEqual(J.hand, []); const p = copy(plan); Object.assign(p.wires.find(w => w.slot == 'pull.1<'), { a: 'b1', b: 'b12', k: 'mm' }); assert.ok(planner(needOf(data, code)).judge(p).hand.some(h => h[1] == 'push'), 'a high wire over the button');
});

test('how far a wire is from a body: the same as when somebody measures it at many points', () => {
  let seed = 7; const r = (a, b) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; }, span = (p, q, n = 160) => Array.from({ length: n + 1 }, (_, i) => [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]);
  const near = (o, p) => { if (o.w) return Math.hypot(Math.max(0, Math.abs(p[0] - o.x) - o.w), Math.max(0, Math.abs(p[1] - o.y) - o.h)); return Math.min(...span(o.a, o.b, 60).map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))) - o.r; }; let close = 0, far = 0;
  for (let i = 0; i < 600; i++) { const s = i % 3 ? 14 : 30, at = () => [r(-s, s), r(-s, s)], c = at(), o = i % 2 ? { x: c[0], y: c[1], w: r(1, 6), h: r(1, 6) } : { a: c, b: [c[0] + r(-8, 8), c[1] + r(-8, 8)], r: r(.5, 4) }, a = at(), b = i % 5 ? at() : [a[0] + r(-2, 2), a[1] + r(-2, 2)], real = Math.min(...span(a, b).map(p => near(o, p))), got = lineGap(o, a, b);
    if (real > 12.3) { far++; assert.ok(got > 12 && got <= real + .05, `${got} instead of ${real}`); } else { close++; if (real > .3) assert.ok(Math.abs(got - real) < .3, `${got} instead of ${real}`); else assert.ok(got < .4, `${got} instead of ${real}`); } }
  assert.ok(close > 200 && far > 50); assert.equal(lineGap({ x: 0, y: 0, w: 5, h: 5 }, [-1, 0], [1, 0]), 0, 'a short wire inside a body'); assert.equal(lineGap({ x: 0, y: 0, w: 5, h: 5 }, [-1, 7], [1, 7]), 2);
  assert.deepEqual(edges({ x: 10, y: 20, w: 2, h: 3 }), [8, 12, 17, 23]); assert.deepEqual([edges({ a: [1, 9], b: [5, 7], r: 2 }), edges({ a: [5, 7], b: [1, 9], r: 2 })], [[-1, 7, 5, 11], [-1, 7, 5, 11]]);
});
test('no high wire within 2 mm of a button, or between it and the hand', () => { // The button stands between holes 9 and 10 of line a: its middle is at 2.63 + 9.5 × 2.54 = 26.76, and it is 2.5 mm wide on each side. So the way for the hand goes from 22.26 to 31.26
  const hand = (a, b, body) => other('push', body ? { body } : {}, () => { const p = copy(plan); p.place.push = { x: 10, y: 14, turn: 2, span: 0 }; const N = needOf(copy(data), code); N.parts = { push: N.parts.push }; N.path = () => null; return planner(N).judge({ place: { push: p.place.push }, desk: p.desk, pin: p.pin, wires: [{ slot: 'x', net: 'GND', a, b, k: 'mm' }] }).hand.length; });
  assert.deepEqual([7, 8, 11, 12].map(x => hand('b' + x, 'a' + x)), [0, 1, 1, 0]); assert.deepEqual(['c', 'b'].map(y => hand(y + '4', y + '16')), [0, 1]); // The back of the way is at 40.97 − 4.5 = 36.47, between line c and line b
  const two = [{ a: [1.27, 0], b: [1.27, 0], r: 2.5 }, { x: -8.89, y: 5.08, w: 3, h: 3 }]; // The second piece has its middle at 28.03 + 8.89 = 36.92 and 40.97 − 5.08 = 35.89, so the way goes to 40.42, and back to 32.39
  assert.deepEqual([12, 13, 14, 15, 16].map(x => hand('b' + x, 'a' + x, two)), [1, 1, 1, 0, 0]); assert.deepEqual(['e', 'd'].map(y => hand(y + '4', y + '16', two)), [0, 1]);
});

test('a chip in the TO-92 shape needs three legs next to each other. A quarter turn goes to the right', () => {
  const at = (legs, kind = 'to92') => inTo92({ p: { m3: [kind] }, f: { legs } }), row = [['a', 1, 2], ['b', 2, 2], ['c', 3, 2]]; assert.equal(at(row), true); assert.ok(!at(row, 'led')); assert.ok(!at(row.slice(0, 2))); assert.ok(!at([...row, ['d', 4, 2]])); for (const [i, l] of [[1, ['b', 3, 2]], [2, ['c', 3, 3]], [2, ['c', -1, 2]]]) assert.ok(!at(row.with(i, l)));
  assert.deepEqual([[0, -1], [0, 1], [1, 0], undefined].map(flat => flatWay({ f: { flat } })), [-1, 1, 1, 1]); assert.deepEqual([0, 1, 2, 3].map(t => QUARTER([2, 5], t).map(v => v + 0)), [[2, 5], [-5, 2], [-2, -5], [5, -2]]);
  const [b, wire] = bodyOf({ body: 'rod' }, 4), near = (l, want) => l.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 1e-9, `${l}`)); near([...b.a, ...b.b, b.r], [2.98, 0, 7.18, 0, 1.15]); near([...wire.a, ...wire.b, wire.r], [0, 0, 10.16, 0, .3]); // Four holes are 10.16 mm, and the thick piece is 4.2 mm
});

// ---- What the planner gets
const need = (f, more = code) => { const d = copy(data); f?.(d); return needOf(d, more); };
test('the planner gets each connection with its possible pins, and its stage', () => {
  const any = l => l.map(p => 'U.' + p); assert.deepEqual(need().nets, {
    GND: { kind: 'gnd', hub: ['tn', 'bn'], pins: ['U.GND', 'U.GND2'], on: ['L.GND'] }, '5V': { kind: 'pow', hub: ['tp', 'bp'], pins: ['U.5V'], on: ['L.VCC'] }, SDA: { pins: ['U.SDA', 'U.A1'], on: ['L.SDA'] },
    EYE: { pins: ['U.A0'] }, BUTTON: { pins: any(['2', '3', '4', '5', 'A0']) }, LIGHT: { pins: any(['2', '3', '4', '5', 'A0']) }, HORN: { pins: any(['2', '3', '4', '5', 'A0']), stage: 1 }, glow: {}, coil: { stage: 1 }, base: { stage: 1 } });
  const quick = need(null, code.replace('INPUT_PULLUP);', 'INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(BUTTON), go, FALLING); analogWrite(LIGHT, 5);')).nets; assert.deepEqual([quick.BUTTON.pins, quick.LIGHT.pins, quick.HORN.pins], [['U.2'], ['U.3', 'U.5'], any(['3', '4', '5', 'A0'])]); // Pin 2 stays free for the button
  assert.equal(need(d => { d.with.pull.stage = 1; }).nets.EYE.stage, undefined, 'the first stage already uses it'); assert.equal(need(d => { d.with.pane.stage = 1; }, code + 'int SDA = 2;').nets.SDA.stage, undefined); assert.deepEqual(need(null, code + 'int SDA = 2; int GND = 3;').nets, need().nets, 'the program cannot move these'); assert.deepEqual(need(null, code.replace('INPUT_PULLUP);', 'INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(SDA), go, FALLING);') + 'int SDA = 2;').nets, need().nets, 'this pin is not free, so it does not take a quick one');
  const less = need(d => { for (const k of ['pane', 'eye', 'horn']) delete d.with[k]; }).nets; assert.ok(!('5V' in less) && 'GND' in less, 'nothing here needs plus');
});
test('the planner gets the sizes and places of the loose boards', () => other('main', { room: [5, 1, 6, 2] }, () => {
  const n = need(d => { d.apart = [['eye', 'lamp', 25]]; }), D = { U: [0, 5], L: [-20, -25] }; assert.deepEqual(n.rooms(D), [['main', [-65, 4, -14, 57]], ['pane', [-44, -79, 62, -43]], ['bread', [0, 0, 84, 54]]]); assert.deepEqual(n.rooms({})[0], ['main', [-65, -1, -14, 52]]);
  assert.deepEqual(n.sight(D), { x: 22, y: -36, w: 34, h: 9 }); assert.equal(need(d => { delete d.with.pane; }).sight, undefined); assert.deepEqual([n.point('U.GND2'), n.point('L.VCC'), n.point('c7')], [[-22, 5], [.6000000000000001, -45], hole('c7')]); assert.deepEqual([n.wire('L.VCC'), n.wire('U.GND')], ['mf', 'mm']);
  assert.deepEqual(n.desk, { U: [-20, 0, -30, 20], L: [-20, 20, -25, 0] }); assert.deepEqual([n.apart, need().apart, need().start], [[['eye', 'lamp', 25]], [], {}]); assert.deepEqual(n.path({ a: 'L.GND' }, [10, -48], [30, 60]), FIT.pane.path([10, -48], [30, 60])); assert.equal(n.path({ a: 'U.GND' }, [0, 0], [1, 1]), null); assert.equal(n.path({ a: 'c7' }, [0, 0], [1, 1]), null);
  assert.deepEqual(Object.keys(n.parts), ['eye', 'pull', 'push', 'lamp', 'hold', 'horn', 'valve', 'r1k']); assert.deepEqual([n.parts.eye.stage, n.parts.horn.stage, n.parts.eye.net], [0, 1, { 1: '5V', 2: 'EYE' }]);
}));

// ---- Names and places in words
test('things of a project get a name, a job and words from their record, and a number if there are two', () => {
  const c = castOf({ with: { a: { part: 'lamp', legs: {} }, b: { part: 'lamp', legs: {} }, v: { part: 'valve', legs: {} }, w: { part: 'push', me: 'my button', name: 'Own', job: 'Start', legs: {} } } }); assert.deepEqual(Object.values(c).map(o => [o.name, o.job, o.me, o.stage]), [['Lamp 1', 'Lamp 1', 'lamp 1', 0], ['Lamp 2', 'Lamp 2', 'lamp 2', 0], ['Valve', 'Valve', 'the valve', 0], ['Own', 'Start', 'my button', 0]]);
  other('lamp', { me: 'all the lights', job: undefined }, () => assert.deepEqual(Object.values(castOf({ with: { a: { part: 'lamp', legs: {} }, b: { part: 'lamp', legs: {} } } })).map(o => [o.job, o.me]), [['Lamp, red 1', 'all the lights 1'], ['Lamp, red 2', 'all the lights 2']])); other('push', { me: undefined }, () => assert.equal(castOf({ with: { a: { part: 'push', legs: {} } } }).a.me, 'the push button'));
  assert.throws(() => castOf({ with: { a: { part: 'nothing' } } }), /^Error: No record of nothing$/); assert.throws(() => castOf({ with: { a: { part: 'bread' } } }), /The record of bread does not say where its legs are/);
});
test('two wires with the same name get a number, and the wires stand in the order of their stage', () => {
  const pr = made(d => { d.nets.EYE.name = d.nets.LIGHT = { name: 'Light' }; d.nets.EYE = { name: 'Light' }; }), W = pr.wires(); assert.deepEqual(['s-EYE', 's-LIGHT', 's-BUTTON'].map(id => wire(pr, id).t), ['Light 1', 'Light 2', 'Button signal']); assert.deepEqual(W.map(w => w.st), [...W.map(w => w.st)].sort());
});
test('a wire says which leg it goes to, also when two parts share a strip, or none is there', () => {
  const A = (slot, a, f) => made((d, p) => { p.wires.find(w => w.slot == 'pull.2').b = 'tn2'; p.wires.push({ slot, net: 'GND', a, b: 'tn6', k: 'mm' }); f?.(d, p); }).wires().find(w => w.slot == slot).A; assert.equal(A('push.x', 'c2'), 'hole c2, behind the button'); assert.equal(A('pull.2x', 'b2'), 'hole b2, in front of the left leg of the 10 kΩ resistor'); assert.equal(A('pull.2x', 'a9'), 'hole a9');
  const three = (turn, x, y) => { const pr = made((d, p) => { p.place.valve = { x, y, turn, span: 0 }; p.wires = p.wires.filter(w => !/^(r1k|valve)/.test(w.slot)); }); return ['C', 'B', 'E'].map(n => { const k = pr.LEG['valve.' + n], q = made((d, p) => { p.place.valve = { x, y, turn, span: 0 }; p.wires = p.wires.filter(w => !/^(r1k|valve)/.test(w.slot)); p.wires.push({ slot: `valve.${n}x`, net: 'GND', a: 'a' + k.slice(1), b: 'tn6', k: 'mm' }); }); return q.wires().find(w => w.slot == `valve.${n}x`).A.replace(/^hole \S+ in front of /, ''); }); };
  assert.deepEqual(three(0, 8, 11), ['the left leg of the valve', 'the middle leg of the valve', 'the right leg of the valve']); assert.deepEqual(three(2, 10, 11), ['the right leg of the valve', 'the middle leg of the valve', 'the left leg of the valve']);
});
test('{at …} is the hole of the wire that goes to a leg or a connection', () => {
  const say = (t, f) => made((d, p) => { d.help = [['x', t, []]]; f?.(d, p); }).help().find(h => h[0] == 'x')[1]; assert.equal(say('{at push.y} {at pull.1} {at eye.2} {at hold.1} {at LIGHT} {at EYE}'), 'e1 e7 f12 b17 b17 f12'); assert.equal(say('{at hold.2} {hold.2} {valve.B}'), 'c21 c21 e27', 'without a wire, it is the leg itself');
  assert.equal(say('{pin LIGHT} {pin hold.1} {color LIGHT} {colour hold.1}'), '4 4 brown brown'); assert.throws(() => say('{at SDA}'), /every: no hole for at SDA, because its wire goes from one board to another/); assert.throws(() => say('{nobody}'), /^Error: every: nothing is called nobody$/); assert.throws(() => say('{lamp.top}'), /nothing is called lamp\.top/);
});
test('{flat} and {side …} follow the way that the part is turned', () => {
  const put = (turn, x, y, text, fit = {}) => other('valve', { put: text, ...fit }, () => step(made((d, p) => { p.place.valve = { x, y, turn, span: 0 }; p.wires = p.wires.filter(w => !/^(r1k|valve)/.test(w.slot)); }), 'Valve').b), F = '{flat}';
  assert.deepEqual([put(0, 8, 11, F), put(1, 8, 3, F), put(2, 10, 11, F), put(3, 8, 5, F)], ['away from you', 'to the right', 'toward you', 'to the left']); assert.deepEqual([put(0, 8, 11, '{side C}'), put(0, 8, 11, '{side E}'), put(2, 10, 11, '{side C}'), put(0, 8, 11, '{side B E}')], ['to the left', 'to the right', 'to the right', 'to the right']);
  const low = y => ({ body: [{ x: 2.54, y, w: 5, h: 4 }] }); assert.deepEqual([put(0, 8, 11, '{side C B E}', low(5)), put(0, 8, 11, '{side C B E}', low(-5)), put(0, 8, 11, '{side C}', low(2.54)), put(0, 8, 11, '{side C}', low(2))], ['to the back', 'to the front', 'to the back', 'to the left']); // As far to the left as to the back: back
  assert.equal(put(0, 8, 11, '{side C B E}', { body: [{ a: [2.54, 6], b: [2.54, 6], r: 2 }] }), 'to the back', 'a round body'); assert.equal(put(0, 8, 11, '{Me} is {me}'), 'The valve is the valve');
});

test('small things of a wire: a screen without reasons, the second pin of a module, a new color, and the order without a plan', () => {
  assert.equal(other('pane', { why: undefined }, () => wire(made(), 'p-L.VCC').why), ''); assert.equal(other('eye', { printed: true }, () => wire(made(d => { delete d.nets.EYE; }), 's-EYE').t), 'Eye, 2'); assert.equal(other('lamp', { printed: true }, () => wire(made(), 's-LIGHT').t), 'Lamp signal', 'its pin is behind a resistor');
  assert.deepEqual(made((d, p) => { d.with.r1 = { part: 'r300', legs: { 1: 'GND', 2: 'GND' } }; p.place.r1 = { x: 1, y: 3, turn: 0, span: 4 }; }).wiresOf('r1'), [], 'r1 is not r1k');
  const say = (put, f) => step(other('push', { put }, () => made(f)), 'Button').b; assert.equal(say('{at EYE} {pin LIGHT} {x} {at y}'), 'f12 4 a2 e1', 'a connection and its own legs'); assert.equal(say('{at pane.VCC}', (d, p) => { const w = p.wires.find(w => w.slot == 'L.VCC'); [w.a, w.b] = [w.b, w.a]; }), 'tp7', 'also when the wire starts at the other end');
  const was = ST.wire; ST.wire = { every: { 's-EYE': 'White' } }; try { assert.equal(say('{color EYE}'), 'white', 'the color that the person used at the board'); } finally { ST.wire = was; }
  assert.deepEqual(made((d, p) => { p.order = []; }).wires().map(w => `${w.st}${w.job[0]}`).join(' '), '0g 0g 0g 0g 0s 0s 0s 0s 0s 0p 0p 0p 1g 1s 1s 1p'); assert.deepEqual(made((d, p) => { p.order.reverse(); }).wires().map(w => `${w.st}${w.job[0]}`).join(' '), '0g 0g 0g 0g 0s 0s 0s 0s 0s 0p 0p 0p 1g 1s 1s 1p');
  assert.deepEqual(made().point('L.VCC'), [-19.4, -70]); assert.equal(other('valve', { row: ['C', 'E'] }, () => wire(made(), 's-r1k.2<').A), 'hole b27, in front of the valve', 'a leg that is not in the row has no word');
  const twin = made((d, p) => { d.with = { pus: { ...d.with.push, name: 'Twin', me: 'the twin' }, ...d.with }; p.place.pus = { ...p.place.push, y: 11 }; p.wires.push({ slot: 'push.x', net: 'GND', a: 'c2', b: 'tn6', k: 'mm' }); }); assert.equal(twin.wires().find(w => w.slot == 'push.x').A, 'hole c2, behind button 2', 'not the part with almost the same id');
});
test('a test wire goes into the hole of a later wire, or into the first hole with enough room', () => { // The body is round, 5 mm wide, and stands between its two legs. One row further there is no room, two rows further there is
  const at = (y, wires = [], r = 2.5) => other('push', { body: [{ a: [1.27, 0], b: [1.27, 0], r }] }, () => step(made((d, p) => { p.place.push.y = y; p.wires = p.wires.filter(w => !/pull|BUTTON/.test(w.slot)); for (const a of wires) p.wires.push({ slot: 'push.x', net: 'GND', a, b: 'tn2', k: 'link' }); }), 'Test the button').pts);
  assert.deepEqual([at(14), at(5), at(11), at(12)], [['c2', 'c1'], ['j2', 'j1'], ['a2', 'a1'], ['a2', 'a1']]); assert.deepEqual([at(11, ['b2']), at(11, ['c2'])], [['b2', 'a1'], ['a2', 'a1']], 'the hole of a wire, if it has room'); assert.deepEqual([at(12, [], 12), at(12, ['a2'], 12)], [['a2', 'a1'], ['b2', 'a1']], 'no hole has room, so the first empty one');
});

// ---- The light test
test('the light test finds the pin of a light through resistors only', () => {
  const glow = (legs, more) => glowsOf({ with: { l: { part: 'lamp', legs }, r: { part: 'r300', legs: { 1: 'LIGHT', 2: 'x' } }, ...more } }, code)[0], in2 = { q: { part: 'r1000', legs: { 1: 'y', 2: 'x' } } }; assert.deepEqual([glow({ plus: 'x', minus: 'GND' }).pin, glow({ plus: 'x', minus: 'GND' }).high], ['LIGHT', true]); assert.equal(glow({ plus: 'y', minus: 'GND' }, in2).pin, 'LIGHT', 'two resistors, one of them the other way around');
  assert.deepEqual([glow({ plus: '5V', minus: 'x' }).pin, glow({ plus: '5V', minus: 'x' }).high], ['LIGHT', false]); assert.equal(glow({ plus: 'y', minus: 'GND' }, { q: { part: 'eye', legs: { 1: 'x', 2: 'y' } } }).pin, undefined, 'not through a sensor'); assert.equal(glow({ plus: 'y', minus: 'GND' }, { q: { part: 'horn', legs: { plus: 'x', minus: 'y' } } }).pin, undefined);
  assert.equal(other('eye', { ways: [{ from: '1', to: '2', ohm: 900, sense: 1 }] }, () => glow({ plus: 'y', minus: 'GND' }, { q: { part: 'eye', legs: { 1: 'x', 2: 'y' } } }).pin), undefined);
});
test('the light test goes into the real setup, however it is written', () => {
  const d = { with: { l: { part: 'lamp', legs: { plus: 'x', minus: 'GND' } }, r: { part: 'r300', legs: { 1: 'LIGHT', 2: 'x' } } } }, top = 'const byte LIGHT = 5;\nvoid init() { pinMode(LIGHT, OUTPUT); }\n', T = '  // Pinbin adds this light test: two blinks when the program starts.\n  pinMode(LIGHT, OUTPUT); for (byte i = 0; i < 4; i++) { digitalWrite(LIGHT, i % 2 ? LOW : HIGH); delay(300); }\n', run = t => withHello(d, top + t).program.slice(top.length);
  for (const s of ['void setup() {', 'void  setup(){', 'void setup ( void ) {', 'void setup(  void  )  {', 'void\nsetup()\n{', 'void setup() { // {}', 'void setup() { begin(); if (x) {']) assert.equal(run(s + '\n  go();\n}\n'), s + '\n' + T + '  go();\n}\n', s);
  assert.equal(run('void setup() { go(); }\nvoid loop() {}\n'), 'void setup() {\n' + T + ' go(); }\nvoid loop() {}\n', 'all on one line'); assert.equal(run('void setup() {}\n'), 'void setup() {\n' + T + '}\n'); assert.equal(run('void setupAll() {\n}\n'), 'void setupAll() {\n}\n');
  for (const old of ['// void setup() {\n', '/* void setup() {\n   old */\n', 'char a[] = "void setup() {";\n', 'char a[] = "\\"void setup() {\\"";\n', "char q = '\"'; // void setup() {\n"]) assert.equal(run(old + 'void setup() {\n}\n'), old + 'void setup() {\n' + T + '}\n', old);
  const two = withHello({ with: { ...d.with, m: { part: 'lamp', legs: { plus: 'z', minus: 'GND' } } } }, top + 'void setup() {\n}\n'); assert.deepEqual(two.glows.map(g => g.o.id), ['l'], 'a light without a pin has no test');
  assert.deepEqual(withHello(d, 'const byte LIGHT = 5;\nvoid setup() { pinMode(LIGHT, INPUT); }\n').glows, [], 'an input pin never gets a light test');
});
test('names of pins, and a layout that says nothing about pins or the desk', () => {
  const pr = made(); assert.deepEqual(['U.GND', 'U.GND2', 'U.AGND2', 'U.GND25', 'U.A0'].map(pr.show), ['GND', 'GND', 'AGND2', 'GND25', 'A0']); assert.deepEqual(pr.point('U.GND'), [-22, 7]); assert.deepEqual(pr.moved(pr.cast.pane), [-18, -79]); assert.deepEqual(pr.point('a1'), hole('a1'));
  const bare = make(copy(data), { ...copy(plan), desk: undefined, pin: undefined }, code); assert.deepEqual(bare.point('U.GND'), [-22, 2]); assert.deepEqual(bare.moved(bare.cast.pane), [2, -54]); assert.match(bare.program, /BUTTON = 4;/); assert.match(check(bare, 'The project asks this')[2], /^Look at \.$/);
});

// ---- The beep tests, the help and the pictures of other layouts
test('the beep test uses holes that are free, in the long lines that this plan has', () => {
  const beep = f => { const s = step(made(f), 'Beep test from + to −'); return [s.b.split('. ')[0], s.pts]; }, no = (d, ...l) => { for (const k of l) delete d.with[k]; }, move = (p, slot, b) => { p.wires.find(w => w.slot == slot).b = b; };
  const more = k => beep((d, p) => p.wires.push({ slot: 'horn.x', net: 'GND', a: 'j27', b: 'tn28', k }))[1]; assert.deepEqual([more('link'), more('mm')], [['tp25', 'tn25'], ['tp27', 'tn27']], 'a flat wire that lies across the + line at 27 and 28 closes both holes. A loose wire goes over them');
  assert.deepEqual(other('horn', { body: [{ a: [1.27, 8 * 2.54], b: [1.27, 8 * 2.54], r: 6 }] }, () => beep((d, p) => { p.place.horn.y = 10; }))[1], ['tp25', 'tn25'], 'a wide part hangs over the lines');
  const low = (d, p) => { for (const w of p.wires) if (/^t[np]/.test(w.b)) w.b = 'b' + w.b.slice(1); p.wires.find(w => w.slot == 'horn.plus').k = 'mm'; }; assert.deepEqual(beep(low), ['Push a wire into the + line and one into the − line at the front', ['bp28', 'bn28']], 'both holes stand next to each other');
  const half = r => (d, p) => { for (const w of p.wires) if (w.b.startsWith(r)) w.b = 'b' + w.b.slice(1); }; assert.deepEqual(beep(half('tn')), ['Push a wire into the + line at the back and one into the − line at the front', ['tp28', 'bn29']]); assert.deepEqual(beep(half('tp')), ['Push a wire into the + line at the front and one into the − line at the back', ['bp28', 'tn29']]);
  assert.match(step(made(half('tp')), 'Test the two long lines').b, /− line at the back\. .* Then do the same with the \+ line at the front\. Then pull them out\.$/); assert.match(step(made(low), 'Test the two long lines').b, /− line at the front\. .* Then do the same with the \+ line\. Then pull them out\.$/);
});
test('a project without plus: one long line, and a beep test in the sockets of the board', () => {
  const only = f => (d, p) => { for (const k of ['pane', 'eye', 'pull', 'horn', 'valve', 'r1k']) delete d.with[k]; d.stages.length = 1; d.stages[0].try = undefined; d.checks = d.help = undefined; d.nets = {}; p.wires.find(w => w.slot == 'pull.2').slot = 'push.x'; p.wires = p.wires.filter(w => ['push.x', 'lamp.minus', 'in tn', 'BUTTON', 'LIGHT'].includes(w.slot)); f?.(p); }, pr = made(only());
  const l = step(pr, 'Test the long line'); assert.equal(l.b, 'Push a wire into the first and the last hole of the − line at the back. Touch both wires with the meter. Then pull them out.'); assert.deepEqual(l.pts, ['tn1', 'tn29']);
  const s = step(pr, 'Beep test from + to −'); assert.equal(s.b, 'Push a wire into 5V on the tiny board. Push another one into GND on the tiny board. Touch both wires with the meter. Then pull them out.'); assert.deepEqual([s.on, s.pts, s.res[0]], [['main'], ['U.5V', 'U.GND2'], ['No beep', 'ok', 'They do not touch.']]); assert.deepEqual(step(made(only(p => { p.wires.find(w => w.slot == 'in tn').a = 'U.GND2'; })), 'Beep test from + to −').pts, ['U.5V', 'U.GND'], 'the socket that is free');
  // No crash without any rail or free GND pin (1l)
  const noRails = made(only(p => { p.wires = p.wires.filter(w => w.slot != 'in tn'); p.wires.forEach(w => { if (/^[tb][np]/.test(w.b)) w.b = 'U.GND'; }); }));
  assert.doesNotThrow(() => noRails.steps());
  assert.equal(step(noRails, 'Test the long line'), undefined);
  other('main', { hubs: { GND: ['GND'], '5V': ['5V'] } }, () => assert.doesNotThrow(() => made(only()).steps()));
});
test('unsure and check of main board, screen, and repeated parts each show once (1l)', () => {
  const old = { m: P.main.unsure, mc: P.main.check, p: P.pane.unsure, pc: P.pane.check };
  P.main.unsure = true; P.main.check = [{ title: 'Check main board', say: 'Look at its chip.' }];
  P.pane.unsure = true; P.pane.check = [{ title: 'Check screen', say: 'Look at its pins.' }];
  try {
    const ch = made().checks().filter(c => c[0] == 'check').map(c => c[1]);
    assert.ok(ch.includes('Nobody has checked your Tiny board'), ch.join('; '));
    assert.ok(ch.includes('Check main board'), ch.join('; '));
    assert.ok(ch.includes('Nobody has checked your Pane'), ch.join('; '));
    assert.ok(ch.includes('Check screen'), ch.join('; '));
  } finally { P.main.unsure = old.m; P.main.check = old.mc; P.pane.unsure = old.p; P.pane.check = old.pc; }
});
test('a light in a later stage has its test there, and a number stays in the name of a test', () => {
  const pr = made(d => { d.with.lamp.stage = d.with.hold.stage = 1; }); assert.deepEqual(pr.steps().map(g => g[1].filter(s => /^Test the lamp/.test(s.t)).length), pr.steps().map(g => +(g[0] == 'Add the horn'))); assert.deepEqual(pr.steps().at(-1)[1].at(-1).on.slice(0, 2), ['lamp', 'main']);
  const name = n => made(d => { d.with.push.name = n; }).steps().flatMap(g => g[1]).find(s => /^Test the button/.test(s.t)).t; assert.deepEqual(['Button', 'Button 2', 'Button 12', 'The 5 button'].map(name), ['Test the button', 'Test the button 2', 'Test the button 12', 'Test the button']);
});
test('the pins of the layout go into the program, however it is written', () => {
  const to = t => made(null, code.replace('EYE = A0;', t)).program.split('\n')[0]; assert.deepEqual(['EYE=A7;', 'EYE  =  A12 ;', 'EYE = 14  ;', 'EYE = x;', 'OTHER = A7;'].map(to), ['const byte EYE=A0;', 'const byte EYE  =  A0 ;', 'const byte EYE = A0  ;', 'const byte EYE = x;', 'const byte OTHER = A7;']);
  assert.deepEqual([made().saved, made(d => { delete d.about; }).saved], ['Only for the tests.', '']);
});
test('the picture is as large as all boards, and a wire of a screen follows its path at the place of the screen', () => {
  const right = other('main', { at: [90, 0] }, () => made().box); assert.deepEqual(right, [-27, -83, 162, 142]); // The board ends at 90 + 40, and there are 5 more
  assert.deepEqual(make(copy(data), { ...copy(plan), desk: undefined }, code).box, [-69, -58, 158, 116]);
  const pr = made(), w = wire(pr, 'g-L.GND'), a = pr.point('L.GND'), b = pr.point('tn5'); assert.deepEqual(a, [-19.4, -73]); const own = FIT.pane.path([.6000000000000014, -48], [b[0] + 20, b[1] + 25]); assert.deepEqual(pr.path(w), own.map(([x, y]) => [x - 20, y - 25])); assert.ok(own.length > 1); assert.equal(pr.path(wire(pr, 's-BUTTON')), null); assert.equal(pr.path(wire(pr, 'g-in_tn')), null);
  const bare = make(copy(data), { ...copy(plan), desk: undefined }, code); assert.deepEqual(bare.path(wire(bare, 'g-L.GND')), FIT.pane.path(bare.point('L.GND'), b));
});

test('wire reasons follow the output through a list or a helper and ignore comments', () => {
  const reason = body => wire(made(d => delete d.nets.HORN, 'const byte HORN = 3;\n' + body), 's-HORN').why;
  const out = 'The tiny board turns the valve on through this wire.';
  assert.equal(reason('const byte pins[] = {HORN}; void setup(){ pinMode(pins[0], OUTPUT); }'), out);
  assert.equal(reason('void drive(byte p){ pinMode(p, OUTPUT); } void setup(){ drive(HORN); }'), out);
  assert.equal(reason('// pinMode(HORN, OUTPUT)\nvoid loop(){digitalRead(HORN);}'), 'The tiny board notices the valve through this wire.');
  assert.equal(reason('void setup(){ configure(HORN); }'), 'This wire connects the tiny board to the valve.');
  assert.equal(reason(''), 'This wire connects the tiny board to the valve.');
});
