// Invented main boards that stand in a breadboard, and small parts for them. The numbers are simple on purpose, so that a person can work out each result.
// slim: 3.3 V, two rows of 10 pins, 6 holes apart. It also gives 5 V from the USB cable. wide: the same board with its rows 10 holes apart, so only one of its rows keeps free holes. long: a full-size breadboard.
const src = [{ name: 'Sheet', url: 'https://maker.example/sheet', say: '' }], part = (id, name, fit, more = {}) => ({ id, rev: 1, owned: 9, type: 'Boards', name, fit, src, ...more });
const BACK = ['5V', 'GND', '3V3', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'EN'], FRONT = ['D0', 'D1', 'D2', 'D3', 'D4', 'D20', 'D21', 'A0', 'A1', 'GND2'];
export const slim = (rows = 6) => ({
  job: 'Board', me: 'the slim board', legs: [...BACK.map((n, i) => [n, i, 0]), ...FRONT.map((n, i) => [n, i, rows])], body: [{ x: 11.4, y: rows * 1.27, w: 30, h: rows * 2.54 + 2.8 }], tall: 8, checks: [['none', 'The slim board is known', 'It is in the test.', 0]],
  board: {
    hubs: { GND: ['GND', 'GND2'], '3V3': ['3V3'], '5V': ['5V'] }, volts: 3.3, most: 3.6, spare: { '3V3': 300 }, self: 100, pinMax: 20, all: 200, bus: { SDA: 'D20', SCL: 'D21' }, num: Object.fromEntries([...BACK, ...FRONT].filter(n => /^D/.test(n)).map(n => [n, +n.slice(1)])),
    can: { any: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D20', 'D21', 'A0', 'A1'], notice: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D20', 'D21'], dim: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10'], measure: ['A0', 'A1'] },
    usb: [-2, rows * 1.27, 1.5], socket: 'micro', cable: 'usbm', again: 'Press the small button RST one time.', start: [{ t: 'Send the program', b: 'Copy the program. Then press the arrow in the app.', copy: true }],
  },
});
const pair = (a, b) => [[a, 0, 0], [b, 1, 0]], round = [{ a: [1.27, 0], b: [1.27, 0], r: 2.5 }];
const LAMP = { me: 'the lamp', job: 'Lamp', legs: pair('plus', 'minus'), body: round, tall: 9, hello: true, say: { plus: 'long leg', minus: 'short leg' }, put: 'The long leg goes into {plus}. The short leg goes into {minus}.', ways: [{ from: 'plus', to: 'minus', v: 2, max: 20, one: 1 }] };
const row = names => names.map((n, i) => [n, i, 0]);
export const parts = [
  part('slim', 'Slim board, 3.3 V', slim()), part('wide', 'Wide board, 3.3 V', { ...slim(10), me: 'the wide board', board: { ...slim(10).board, socket: 'C', cable: 'usbc' } }),
  part('lamp', 'Lamp, red', LAMP), part('push', 'Push button', { me: 'the button', job: 'Button', hand: 1, printed: false, legs: [['x', 0, 0], ['y', 2, 0]], body: [{ x: 2.54, y: 0, w: 6, h: 6 }], ways: [{ from: 'x', to: 'y', press: 1 }] }),
  part('warm', 'Heat sensor, 3.3 V', { me: 'the heat sensor', job: 'Heat', volts: [3, 3.6], io: 3.6, gives: ['OUT'], legs: row(['VCC', 'OUT', 'GND']), body: [{ x: 2.54, y: 4, w: 10, h: 12 }], ways: [{ from: 'VCC', to: 'GND', ma: 2, one: 1 }] }),
  part('far', 'Distance sensor, 5 V', { me: 'the distance sensor', job: 'Distance', volts: [4.5, 5.5], hears: 2, gives: ['Echo'], legs: row(['VCC', 'Trig', 'Echo', 'GND']), body: [{ x: 3.81, y: 4, w: 20, h: 12 }], ways: [{ from: 'VCC', to: 'GND', ma: 15, one: 1 }] }),
  part('plate', 'Touch plate, 3.3 V', { me: 'the plate', job: 'Plate', hand: 1, volts: [3, 3.6], io: 3.6, gives: ['OUT'], legs: row(['VCC', 'OUT', 'GND']), body: [{ x: 2.54, y: 5, w: 23, h: 14 }], ways: [{ from: 'VCC', to: 'GND', ma: 2, one: 1 }] }),
  part('arm', 'Arm on its own wires, 5 V', { me: 'the arm', job: 'Arm', volts: [4.5, 5.5], hears: 3, say: { M: 'brown wire', P: 'red wire', T: 'orange wire' }, gives: [], ways: [{ from: 'P', to: 'M', ma: 100, one: 1, coil: 0 }], put: 'It lies behind the breadboard.', beside: { size: [50, 12], pins: { M: [2, 3], P: [2, 6], T: [2, 9] }, high: [0, 1], wire: 'mm' } }),
  part('pane', 'Pane, 3.3 V', { me: 'the pane', job: 'Pane', volts: [3, 5.5], ways: [{ from: 'VCC', to: 'GND', ma: 20, one: 1 }], screen: { at: [2, -54], size: [40, 30], high: [11, -7], room: [26, 0, 0, 0], slide: [-20, 60, -25, 0], pins: { GND: [-1.4, 6], VCC: [-1.4, 9], SCL: [-1.4, 12], SDA: [-1.4, 15] } } }),
  part('r300', 'Resistor, 300 Ω', { ohm: 300 }), part('r1000', 'Resistor, 1 kΩ', { ohm: 1000 }), part('r1800', 'Resistor, 1.8 kΩ', { ohm: 1800 }),
  part('bread', 'Breadboard'), part('long', 'Long breadboard', undefined, { shape: { ready: 'breadboard', size: 'full' } }), part('usbm', 'Micro USB cable', undefined, { shape: { ready: 'usb cable', plug: 'micro' } }), part('usbc', 'USB-C cable', undefined, { shape: { ready: 'usb cable', plug: 'C' } }), part('mm', 'Wires, pin to pin'), part('mf', 'Wires, pin to socket'), part('link', 'Short bent wires'),
];
const base = { goal: 'One thing for the test.', stages: [{ name: 'First try' }] };
export const LIGHT = { ...base, id: 'light', name: 'Button light', board: 'slim', with: { lamp: { part: 'lamp', name: 'Lamp', legs: { plus: 'glow', minus: 'GND' } }, hold: { part: 'r300', name: '300 Ω resistor', legs: { 1: 'LIGHT', 2: 'glow' } }, push: { part: 'push', name: 'Button', legs: { x: 'BUTTON', y: 'GND' } } },
  code: 'const byte LIGHT = 1;\nconst byte BUTTON = 2;\nvoid setup() {\n  pinMode(LIGHT, OUTPUT);\n  pinMode(BUTTON, INPUT_PULLUP);\n}\nvoid loop() { digitalWrite(LIGHT, !digitalRead(BUTTON)); }\n' };
export const HEAT = { ...base, id: 'heat', name: 'Heat on a pane', board: 'slim', with: { ...LIGHT.with, warm: { part: 'warm', name: 'Heat sensor', legs: { VCC: '3V3', OUT: 'HEAT', GND: 'GND' } }, pane: { part: 'pane', legs: { GND: 'GND', VCC: '3V3', SCL: 'SCL', SDA: 'SDA' } } },
  code: 'const byte LIGHT = 1;\nconst byte BUTTON = 2;\nconst byte HEAT = A0;\nvoid setup() {\n  pinMode(LIGHT, OUTPUT);\n  pinMode(BUTTON, INPUT_PULLUP);\n}\nvoid loop() { digitalWrite(LIGHT, analogRead(HEAT) > 300 || !digitalRead(BUTTON)); }\n' };
// The sensor gets 5 V, and its Echo leg sends 5 V. 1 kΩ and 1.8 kΩ lower this to 3.2 V, because 5 × 1.8 / (1 + 1.8) = 3.2
export const FAR = { ...base, id: 'far1', name: 'Distance light', board: 'slim', with: { lamp: LIGHT.with.lamp, hold: LIGHT.with.hold, far: { part: 'far', name: 'Distance sensor', legs: { VCC: '5V', Trig: 'TRIG', Echo: 'high', GND: 'GND' } }, top: { part: 'r1000', name: '1 kΩ resistor', legs: { 1: 'high', 2: 'ECHO' } }, low: { part: 'r1800', name: '1.8 kΩ resistor', legs: { 1: 'ECHO', 2: 'GND' } }, warm: HEAT.with.warm },
  code: 'const byte LIGHT = 1;\nconst byte TRIG = 2;\nconst byte ECHO = 3;\nconst byte HEAT = A0;\nvoid setup() {\n  pinMode(LIGHT, OUTPUT);\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\nvoid loop() { digitalWrite(TRIG, HIGH); digitalWrite(TRIG, LOW); digitalWrite(LIGHT, pulseIn(ECHO, HIGH) < 900 || analogRead(HEAT) > 300); }\n' };
// The arm lies behind the breadboard, and the button turns it
export const TURN = { ...base, id: 'turn', name: 'Arm and button', board: 'slim', with: { arm: { part: 'arm', name: 'Arm', legs: { M: 'GND', P: '5V', T: 'ARM' } }, push: LIGHT.with.push },
  code: '#include <Servo.h>\nconst byte ARM = 1;\nconst byte BUTTON = 2;\nServo s;\nvoid setup() {\n  pinMode(BUTTON, INPUT_PULLUP);\n  s.attach(ARM);\n}\nvoid loop() { s.write(digitalRead(BUTTON) ? 0 : 90); }\n' };
// Six plates of 23 mm. Beside the board, one half-size breadboard has 20 columns = 51 mm, so at most two of them lie behind the middle gap and two in front of it. So this needs two breadboards
const SIX = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
export const MANY = { ...base, id: 'many', name: 'Six plates', board: 'slim', breads: 2, with: { ...LIGHT.with, push: undefined, ...Object.fromEntries(SIX.map((n, i) => [`plate${i + 1}`, { part: 'plate', legs: { VCC: '3V3', OUT: n, GND: 'GND' } }])) },
  code: `const byte LIGHT = 1;\n${SIX.map((n, i) => `const byte ${n} = ${i + 2};`).join('\n')}\nvoid setup() {\n  pinMode(LIGHT, OUTPUT);\n${SIX.map(n => `  pinMode(${n}, INPUT);`).join('\n')}\n}\nvoid loop() { digitalWrite(LIGHT, ${SIX.map(n => `digitalRead(${n})`).join(' || ')}); }\n` };
delete MANY.with.push;
