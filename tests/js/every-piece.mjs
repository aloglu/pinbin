// An invented project with one of each kind of piece, for made-project.test.mjs: a main board, a screen, a light, a button, a sensor, a transistor and two stages.
// The numbers are simple on purpose, so that a person can work out each result: a pin gives 10 mA, and the board has 5 V.
const part = (id, name, fit, more = {}) => ({ id, rev: 1, owned: 9, type: 'Test', name, fit, ...more }), sheet = (...l) => l.map(n => ({ name: n, url: `https://maker.example/${n}`, say: '' }));
const pair = (a, b) => [[a, 0, 0], [b, 1, 0]], round = [{ a: [1.27, 0], b: [1.27, 0], r: 2.5 }];
export const parts = [
  part('main', 'Tiny board, blue', {
    me: 'the tiny board', job: 'Tiny', why: { GND: 'Ground for all.', '5V': 'Plus for all.' }, checks: [['none', 'The tiny board is known', 'It is in the test.', 0]], help: [['No port', 'Try another cable.', 'usb'], ['No answer', 'Start it again.']],
    board: { at: [-60, 0], size: [40, 50], room: [5, 0, 5, 0], slide: [-20, 0, -30, 20], usb: [0, 15, 5], volts: 5, high: [5, 8], light: 'PWR', off: 'Leave its round socket empty.', again: 'Press its reset button.', pinMax: 10, all: 30, self: 100, spare: { '5V': 1000 },
      pins: { GND: [38, 2], GND2: [38, 5], '5V': [38, 8], 2: [38, 14], 3: [38, 17], 4: [38, 20], 5: [38, 23], A0: [38, 30], A1: [38, 33], SDA: [38, 40] }, hubs: { GND: ['GND', 'GND2'], '5V': ['5V'] }, same: [['GND', 'GND2'], ['SDA', 'A1']], near: { GND: 'next to the edge' },
      can: { any: ['2', '3', '4', '5', 'A0'], dim: ['3', '5'], measure: ['A0'], notice: ['2'] }, start: [{ t: 'Send the program', b: 'Press the arrow in the app.', copy: true }] },
  }, { src: sheet('main-pins', 'main-power') }),
  part('pane', 'Pane, small', {
    me: 'the pane', job: 'Pane', needs: 5, ways: [{ from: 'VCC', to: 'GND', ma: 10, one: 1, coil: 0 }], why: { GND: 'The way back of the pane.', VCC: 'Power of the pane.' }, checks: [['check', 'Read the names on the pane', 'The order can differ.']], help: [['The pane is dark', 'Check {at VCC} and {at SDA}.'], ['The pane is pale', 'Turn its screw.', 'only']],
    screen: { at: [2, -54], size: [80, 36], high: [11, -7], room: [26, 0, 0, 0], sight: [40, 43, 34, 9], slide: [-20, 20, -25, 0], pins: { GND: [-1.4, 6], VCC: [-1.4, 9], SDA: [-1.4, 12] }, shows: { at: [6, 10, 5], cols: 16, rows: 2, first: [4.9, 1.35], step: [3.55, 5.95], size: [66, 14], glow: ['#3f6bff', '#1f46e6', '#1a3bd0'] } },
  }),
  part('lamp', 'Lamp, red', { me: 'the lamp', job: 'Lamp', legs: pair('plus', 'minus'), body: round, hello: true, say: { plus: 'long leg', minus: 'short leg' }, put: 'The long leg goes into {plus}. The short leg goes into {minus}.', ways: [{ from: 'plus', to: 'minus', v: 2, max: 20, one: 1 }], help: [['{Me} never comes on', 'Turn it around.']] }, { src: sheet('lamp') }),
  part('push', 'Push button', { me: 'the button', job: 'Button', hand: true, printed: false, legs: pair('x', 'y'), body: round, ways: [{ from: 'x', to: 'y', press: 1 }], test: { t: 'Test the button', b: 'Push a wire into {1} and one into {2}, and press.', legs: ['x', 'y'], res: [['No beep', '', 'Check {1} and {2}.'], ['When pressed', 'ok', 'It works.'], ['Keeps beeping', 'stop', 'Its legs touch.']] } }, { src: sheet('push') }),
  part('eye', 'Eye for light', { me: 'the eye', job: 'Eye', legs: pair('1', '2'), row: ['1', '2'], body: round, clear: 1, ways: [{ from: '1', to: '2', ohm: 0, sense: 1 }], checks: [['check', 'Read the names on the pane', 'The order can differ.']] }, { src: sheet('eye') }),
  part('horn', 'Horn, loud', { me: 'the horn', job: 'Horn', legs: pair('plus', 'minus'), body: round, printed: false, open: 'Nobody has measured it.', ways: [{ from: 'plus', to: 'minus', ma: 100, one: 1, coil: 0 }] }, { src: sheet('horn', 'horn-2') }),
  part('valve', 'Valve, three legs', { me: 'the valve', job: 'Valve', legs: [['C', 0, 0], ['B', 1, 0], ['E', 2, 0]], row: ['C', 'B', 'E'], body: [{ x: 2.54, y: 0, w: 5, h: 4 }], flat: [0, -1], put: 'Its legs go into {C}, {B} and {E}. The flat side looks {flat}.', ways: [{ from: 'B', to: 'E', v: 0.7, gate: 1, one: 1 }, { from: 'C', to: 'E', press: 1, one: 1, max: 500 }] }, { src: sheet('valve') }),
  part('r300', 'Resistor, 300 Ω', { ohm: 300 }), part('r1000', 'Resistor, 1 kΩ', { ohm: 1000 }), part('r10000', 'Resistor, 10 kΩ', { ohm: 10000 }),
  part('bread', 'Breadboard'), part('usbb', 'USB cable'), part('mm', 'Wires, pin to pin'), part('mf', 'Wires, pin to socket'), part('link', 'Short bent wires'),
];
export const code = `const byte EYE = A0;
const byte BUTTON = 4;
const byte LIGHT = 3;
const byte HORN = 5;
void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LIGHT, OUTPUT);
  pinMode(HORN, OUTPUT);
}
void loop() { digitalWrite(LIGHT, analogRead(EYE) < 300); digitalWrite(HORN, !digitalRead(BUTTON)); }
`;
export const data = {
  id: 'every', name: 'Every piece', board: 'main', goal: 'One of each.', about: 'Only for the tests.',
  with: {
    pane: { part: 'pane', legs: { GND: 'GND', VCC: '5V', SDA: 'SDA' } }, eye: { part: 'eye', name: 'Eye', legs: { 1: '5V', 2: 'EYE' } }, pull: { part: 'r10000', name: '10 kΩ resistor', legs: { 1: 'EYE', 2: 'GND' }, why: { 2: 'It brings the number down.' } },
    push: { part: 'push', name: 'Button', legs: { x: 'GND', y: 'BUTTON' } }, lamp: { part: 'lamp', name: 'Lamp', legs: { plus: 'glow', minus: 'GND' } }, hold: { part: 'r300', name: '300 Ω resistor', legs: { 1: 'LIGHT', 2: 'glow' } },
    horn: { part: 'horn', name: 'Horn', stage: 1, legs: { plus: '5V', minus: 'coil' } }, valve: { part: 'valve', name: 'Valve', stage: 1, legs: { C: 'coil', B: 'base', E: 'GND' } }, r1k: { part: 'r1000', name: '1 kΩ resistor', stage: 1, legs: { 1: 'HORN', 2: 'base' } },
  },
  nets: { EYE: { name: 'Eye signal', why: 'The number of the eye.' }, HORN: { why: 'It opens the valve.' } },
  stages: [{ wait: 'Do not press yet.', try: [{ t: 'Cover the eye', b: 'The lamp comes on.', on: ['eye', 'lamp'], res: [['It comes on', 'ok', 'It works.'], ['Stays dark', '', 'Use less light.'], ['Always on', '', 'Use more light.']] }, { t: 'Look at it', b: 'Take your time.' }] }, { name: 'Add the horn', last: 'Press the button. The horn sounds.', on: ['push'] }],
  checks: [['none', 'The project says this', 'Leg {eye.1} gets plus.', ['eye'], 'eye'], ['check', 'The project asks this', 'Look at {pin LIGHT}.', ['hold'], 'main/1']],
  help: [['The lamp does the opposite', 'Swap the wires of {pin EYE}.', ['eye', 'EYE', 'main']]],
};
export const plan = {
  place: { eye: { x: 13, y: 5, turn: 2, span: 0 }, pull: { x: 7, y: 11, turn: 2, span: 5 }, push: { x: 2, y: 14, turn: 2, span: 0 }, lamp: { x: 21, y: 14, turn: 2, span: 0 }, hold: { x: 17, y: 12, turn: 0, span: 4 }, horn: { x: 29, y: 13, turn: 2, span: 0 }, valve: { x: 28, y: 10, turn: 2, span: 0 }, r1k: { x: 16, y: 5, turn: 1, span: 5 } },
  desk: { U: [0, 5], L: [-20, -25] }, pin: { SDA: 'U.A1', EYE: 'U.A0', HORN: 'U.3', BUTTON: 'U.5', LIGHT: 'U.4', GND0: 'U.GND', GND1: 'U.GND2' },
  order: ['pull.2', 'lamp.minus', 'L.GND', 'in tn', 'pull.1<', 'L.SDA', 'EYE', 'BUTTON', 'LIGHT', 'eye.1', 'L.VCC', 'in tp', 'valve.E', 'HORN', 'r1k.2<', 'horn.plus'],
  wires: [
    { slot: 'pull.2', net: 'GND', a: 'e2', b: 'tn4', k: 'link', st: 0 },
    { slot: 'lamp.minus', net: 'GND', a: 'e20', b: 'tn19', k: 'link', st: 0 },
    { slot: 'valve.E', net: 'GND', a: 'c26', b: 'tn26', k: 'mm', st: 1 },
    { slot: 'L.GND', net: 'GND', a: 'L.GND', b: 'tn5', k: 'mf' },
    { slot: 'in tn', net: 'GND', a: 'U.GND', b: 'tn1', k: 'mm' },
    { slot: 'eye.1', net: '5V', a: 'j13', b: 'tp13', k: 'link', st: 0 },
    { slot: 'horn.plus', net: '5V', a: 'e29', b: 'tp29', k: 'link', st: 1 },
    { slot: 'L.VCC', net: '5V', a: 'L.VCC', b: 'tp7', k: 'mf' },
    { slot: 'in tp', net: '5V', a: 'U.5V', b: 'tp3', k: 'mm' },
    { slot: 'L.SDA', net: 'SDA', a: 'L.SDA', b: 'U.A1', k: 'mf' },
    { slot: 'pull.1<', net: 'EYE', a: 'f12', b: 'e7', k: 'link' },
    { slot: 'EYE', net: 'EYE', a: 'c7', b: 'U.A0', k: 'mm' },
    { slot: 'HORN', net: 'HORN', a: 'j16', b: 'U.3', k: 'mm' },
    { slot: 'BUTTON', net: 'BUTTON', a: 'e1', b: 'U.5', k: 'mm' },
    { slot: 'LIGHT', net: 'LIGHT', a: 'b17', b: 'U.4', k: 'mm' },
    { slot: 'r1k.2<', net: 'base', a: 'b27', b: 'd16', k: 'mm' },
  ],
};
