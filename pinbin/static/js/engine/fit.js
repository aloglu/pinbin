// How each part fits: sizes, legs, what it needs, and the words for its steps. Every project uses these records. No project is named here.
// Legs count in holes from the first leg: x to the right, y toward you, with two empty rows for the middle gap. 'n' is the space between the legs of a resistor.
// Bodies are in millimeters, seen from above: a box { x, y, w, h } around its middle, or a rod { a, b, r }. Turn 0 is as described here, and each turn is a quarter to the right.
// In a text, {C} is the hole of leg C, {at C} the hole of its wire, {pin C} its socket on the board, {side A B} where these legs are, {me} the part.
import { PITCH, ROWY } from './drawing.js';
import { P, val } from './core.js';
import { HUE, bandsFor } from './resistors.js';
import { EC, LCD, UNO, act } from './parts/boards.js';

export const FIT = {};
const BOX4 = (x, y, w, h) => ({ x, y, w, h }), GO_RES = ohm => ({ go: ['look-size-' + ohm, 'See its colors'] });
// What a test shows, in the order of every test: silence, a long beep, on and off
Object.assign(FIT, {
  ec11: {
    job: 'Knob', me: 'the knob', legs: [['B', -1, 0], ['C', 0, 0], ['A', 1, 0], ['s1', -1, 6], ['s2', 1, 6]], row: ['B', 'C', 'A'], free: ['s1', 's2'], body: [BOX4(0, EC.back, 12.2, 12), BOX4(0, EC.back, 16.8, 2.6)], turns: [0, 2], hand: 1, finger: 4, ways: [{ from: 'B', to: 'C', press: 1 }, { from: 'A', to: 'C', press: 1 }],
    put: 'First bend its two wide metal tabs out, so that they lie flat. The row of three legs goes {side B C A}, into {B}, {C} and {A}. The two other legs go into {s1} and {s2}. They are a little too close together, so bend them out gently.',
    test: { t: 'Test turning', legs: ['C', 'A'], b: 'Push a wire into {1} and one into {2}. Touch both wires with the meter and turn the knob slowly. Then pull the wires out.', res: [['No beep', 'stop', 'Loose legs. Tell your agent.'], ['Keeps beeping', '', 'Check the holes, {1} and {2}.'], ['On and off', 'ok', 'The knob works.']] },
    why: { C: 'When you turn the knob, it connects its two outer legs to this wire for a moment. The program counts that.', B: 'It tells the Arduino that you turn the knob.', A: 'Together with the other one, it shows the direction in which you turn.' },
    checks: [['check', 'The knob fits tightly', 'A maker’s drawing puts its two rows of legs 14.5 mm apart. The holes are 15.2 mm apart, and the legs are short. If the knob does not stay in place or the test does not beep, stop and tell your agent.', 'ec11']],
    help: [['The number jumps, or turning does nothing', 'Unplug the USB cable. Push the knob down firmly. Check the wires at {at B}, {at C} and {at A}.'], ['The knob works backwards', 'Unplug the USB cable. Then swap the two wires in {pin B} and {pin A} on the Arduino.']],
  },
  btn: { // Corner to corner. The other two legs stay alone, because nobody measured which ones join inside.
    job: 'Button', me: 'the button', legs: [['p', 0, 0], ['q', 2, 0], ['r', 0, 5], ['s', 2, 5]], free: ['p', 's'], body: [BOX4(PITCH, 2.5 * PITCH, 12, 12)], turns: [0, 2], hand: 1, finger: 4, ways: [{ from: 'q', to: 'r', press: 1 }],
    put: 'It sits across the middle gap. Its legs go into {r}, {s}, {p} and {q}. It fits only one way. If it does not go in, turn it a quarter turn. Push it down until it sits flat.',
    test: { t: 'Test the button', legs: ['r', 'q'], b: 'Push a wire into {1} and one into {2}. Touch both wires with the meter and press the button. Then pull the wires out.', res: [['No beep', '', 'Push it down. Check the holes.'], ['When pressed', 'ok', 'The button works.'], ['Keeps beeping', '', 'Check the holes, {1} and {2}.'], ['On and off', '', 'Push the button and the wires down.']] },
    why: { q: 'When you press the button, it connects pin {pin r} to ground. The program notices that.', r: 'It tells the Arduino that you press the button.' },
    help: [['Pressing {me} does nothing', 'Unplug the USB cable. Push the button down until it sits flat. Check the wires at {at r} and {at q}.']],
  },
  led: {
    job: 'Light', me: 'the LED', legs: [['plus', 0, 0], ['minus', 1, 0]], say: { plus: 'long leg', minus: 'short leg' }, body: [{ a: [PITCH / 2, 0], b: [PITCH / 2, 0], r: 2.9 }], turns: [0, 2], clear: 1, hello: 1, ways: [{ from: 'plus', to: 'minus', one: 1, v: 2, max: 20 }], // hello: it blinks when the program starts
    put: 'The long leg goes into {plus}. The short leg goes into {minus}. The wrong way around it stays dark, but it does not break.',
    why: { minus: 'It is the way back for the electricity that goes through the light.' },
    help: [['{Me} never comes on', 'Unplug the USB cable. The LED is probably the wrong way around, so turn it. The long leg goes into {plus}. If it still stays dark, try another LED, because a new one can be broken.']],
  },
  ldr: { // GL5528 sheet: 5.1 × 4.3 mm, legs 3.4 mm apart, 100 mW and 150 V at most
    job: 'Sensor', me: 'the light sensor', legs: [['1', 0, 0], ['2', 1, 0]], row: ['1', '2'], body: [BOX4(PITCH / 2, 0, 5.1, 4.3)], turns: [0, 1, 2, 3], clear: 3, ways: [{ from: '1', to: '2', ohm: 0, sense: 1 }],
    put: 'Put one leg into {1} and the other into {2}, either way around. The side with the thin wavy line looks up. Keep its long legs apart, so that they do not touch.',
    test: { t: 'Test the light sensor', legs: ['1', '2'], ohms: 1, b: 'Turn the meter to Ω. Push a wire into {1} and one into {2}, and touch both wires with the meter. Then cover the sensor with your hand. Pull the wires out.', res: [['The number rises', 'ok', 'The sensor works.'], ['It stays the same', '', 'Check the holes. Use more light.'], ['Always near 0', 'stop', 'Its two legs touch. Bend them apart.']] },
    help: [['{Me} does not react', 'Unplug the USB cable. Nothing may lie over the sensor. Check that its legs are in {1} and {2} and do not touch each other.']],
  },
  buzz: {
    job: 'Sound', me: 'the buzzer', legs: [['plus', 0, 0], ['minus', 3, 0]], say: { plus: '+ leg', minus: '− leg' }, body: [{ a: [1.5 * PITCH, 0], b: [1.5 * PITCH, 0], r: 6 }], turns: [0, 1, 2, 3], ways: [{ from: 'plus', to: 'minus', one: 1, ma: 30 }],
    put: 'The leg next to the plus sign goes into {plus}. The other leg goes into {minus}. The buzzer covers a few holes. That is fine.', why: { plus: 'The buzzer gets its power from here.' }, open: 'Nobody has measured your buzzer.',
  },
  npn: { // Seen with its flat side at the back: collector, base, emitter
    job: 'Switch', me: 'the transistor', legs: [['C', -1, 0], ['B', 0, 0], ['E', 1, 0]], row: ['C', 'B', 'E'], body: [BOX4(0, .65, 4.8, 3.6)], flat: [0, -1], turns: [0, 2], ways: [{ from: 'B', to: 'E', one: 1, v: .7, gate: 1 }, { from: 'C', to: 'E', one: 1, press: 1 }],
    put: 'Its three legs go into {C}, {B} and {E}. Bend the outer legs a little apart. Turn the flat side {flat}.', why: { E: 'It is the way back for the electricity that the transistor turns on and off.' },
    checks: [['check', 'The transistor can be the other way around', 'Two makers put the outer legs in opposite places. If it works badly or not at all, unplug the USB cable and turn the transistor half a turn. It stays in the same three holes. The wrong way around does not break it.', 'p2n ksp']],
  },
  bread: { checks: [['check', 'The long lines must not be cut', 'On some breadboards, the long lines stop in the middle. Some parts would then have no ground. The beep test in Get ready finds this.', '']] },
});
FIT.ledr = FIT.led; FIT.ledy = { ...FIT.led, ways: [{ ...FIT.led.ways[0], v: 2.1 }] };
function resistorFit(ohm) { // Any resistor with wire legs
  const five = bandsFor(ohm, 5), four = bandsFor(ohm, 4), c = v => v.map(i => HUE[i].toLowerCase()).join(', ');
  return { job: 'Resistor', me: `the ${val(ohm, 'Ω')} resistor`, legs: [['1', 0, 0], ['2', 'n', 0]], row: ['1', '2'], body: 'rod', turns: [0, 1, 2, 3], spans: [4, 5], ways: [{ from: '1', to: '2', ohm }], put: `Bend its legs down. Put one into {1} and the other into {2}, either way around. Its stripes are ${c(five)}. With four stripes: ${c(four)}.`, more: GO_RES(ohm) };
}
for (const [id, ohm] of [['r220', 220], ['r1000', 1000], ['r10000', 10000]]) FIT[id] = resistorFit(ohm);
// The record of a part can bring its own numbers and words, in its field fit. ohm: any resistor. like: a part that Pinbin knows, and the other fields replace its fields.
export const KNOWS = Object.keys(FIT), hasBands = ohm => ohm >= 1 && ohm <= 1e7, fitOf = ({ like, ohm, ...own }) => ({ ...(hasBands(ohm) ? resistorFit(ohm) : FIT[like] || {}), ...own });
// A part with its own record gets a drawing only if that drawing has the same body. Otherwise the picture would lie about its size.
export const drawnAs = o => { const k = o.p.look, f = FIT[k] || /^led[ryg]$/.test(k) && FIT.led; return o.p.fit && f && JSON.stringify([f.body, f.legs]) == JSON.stringify([o.f.body, o.f.legs]) ? k : o.part; };
export const takeFits = () => { for (const id in FIT) if (!KNOWS.includes(id) && !FIT[id].mark) delete FIT[id]; for (const p of Object.values(P)) if (p.fit && !KNOWS.includes(p.id) && !FIT[p.id]?.mark) { FIT[p.id] = fitOf(p.fit); if (hasBands(p.fit.ohm) && !p.m3) p.m3 = ['res', bandsFor(p.fit.ohm, 5)]; } };
// ---- Loose boards. Each has one letter for its contacts, and pins at fixed places. A board can move on the desk.
Object.assign(FIT.uno = {}, {
  job: 'Arduino', me: 'the Arduino', mark: 'U', at: UNO.at, size: [UNO.w, UNO.h], pin: UNO.pin, high: [5.2, 8.5], room: [12, 0, 6, 0], slide: [-40, 0, -60, 20], // room: free space on the left, back, right and front
  same: [['GND', 'GND2', 'GND3'], ['SDA', 'A4'], ['SCL', 'A5']], hubs: { GND: ['GND', 'GND2', 'GND3'], '5V': ['5V'] }, volts: 5, pinMax: 20,
  // Arduino's own file pins_arduino.h: only 2 and 3 notice a change at once, SDA is A4, SCL is A5, and 3, 5, 6, 9, 10 and 11 can dim a light. 0 and 1 belong to USB, and 13 has its own light.
  can: { any: '2 3 4 5 6 7 8 9 10 11 12 A0 A1 A2 A3'.split(' '), notice: ['2', '3'], dim: ['3', '5', '6', '9', '10', '11'], measure: ['A0', 'A1', 'A2', 'A3'] },
  near: { GND: 'next to 13', GND2: 'next to 5V', GND3: 'next to VIN', '5V': 'next to 3.3V' },
  why: { GND: 'It turns the whole − line into [[ground]]. Any hole in this line works.', '5V': 'It brings 5 V to the whole + line. Look closely: one socket says 5V with a dot. Do not use that one. Nothing is on yet, because the USB cable is still unplugged.' },
  again: 'Press the small red button on the Arduino, next to the USB socket. The program starts again.',
  off: 'Leave the round black socket of the Arduino empty too.',
  help: [['The app shows the word “signature”', 'Some copies of the Arduino Uno have another chip, so the app refuses it. Give the whole message to your agent.', ['uno']], ['The computer does not find the Arduino', 'Try another USB cable first, because some only charge. If the ON light is on but the app shows no port, your computer can need a driver for the chip CH340. Ask your agent for the right one.', ['usb']]],
  start: [
    act('Get the Arduino app', 'Install the free Arduino app and open it. In the menu Tools, open Board and choose Arduino Uno. Then open Port and choose the new one.', ['usb', 'uno'], { url: ['https://www.arduino.cc/en/software', 'Get the app'] }),
    act('Send the program', 'Copy the program. In the app, open an empty sketch, delete what is in it, and paste. Then press the arrow at the top left. After a moment it says: Done uploading.', ['usb', 'uno'], { copy: 1 }),
  ],
});
Object.assign(FIT.lcd = {}, {
  job: 'Screen', me: 'the screen', mark: 'L', at: LCD.at, size: [LCD.w, LCD.h], pin: Object.fromEntries(LCD.pins.map((n, i) => [n, [LCD.w - LCD.tip, LCD.pinY(i)]])), high: [11, -7], room: [26, 0, 0, 0], slide: [-20, 20, -25, 0], sight: [40, LCD.h + 7, 34, 9], path: LCD.loop, wire: 'mf', legs: [['GND'], ['VCC'], ['SDA'], ['SCL']], needs: 5, glows: 1,
  why: { GND: 'It is the way back for the electricity that the screen uses.', VCC: 'It brings 5 V to the screen. Push the end all the way in.', SDA: 'It carries the letters to the screen. The two names are the same.', SCL: 'It keeps the messages in step. The two names are the same.' },
  checks: [['check', 'Read the names on the screen', 'The picture shows GND, VCC, SDA and SCL, in this order. Read the names next to the pins on your screen. If the order is different, do not connect the screen. Tell your agent.']],
  help: [
    ['The screen stays dark', 'Unplug the USB cable. The wire from GND on the screen must end in the − line, and the wire from VCC in the + line. The names are only on the back of the screen. Push all ends in. Plug in USB. If the small POWER light on the back is on, check the black cap next to LED. If it is off, tell your agent.'],
    ['The screen has light but no letters', 'Turn the small screw on the blue box at the back of the screen. Turn it slowly in both directions. This is normal with a new screen.', 'only'],
  ],
});
// ---- A part in the TO-92 shape, as it stands in a breadboard: three legs next to each other, and a flat side with letters. A record gives the legs and says where the flat side looks.
export const inTo92 = o => o.p.m3?.[0] == 'to92' && o.f.legs.length == 3 && o.f.legs.every(([, x, y], i) => y == o.f.legs[0][2] && x == o.f.legs[0][1] + i);
export const flatWay = o => o.f.flat?.[1] < 0 ? -1 : 1;
// ---- Where the legs and the body are, for a part at a place. The planner, the texts, the checks and the pictures all use these.
export const QUARTER = ([x, y], t) => t == 0 ? [x, y] : t == 1 ? [-y, x] : t == 2 ? [-x, -y] : [y, -x], ROW_AT = Object.fromEntries(Object.entries(ROWY).map(([r, y]) => [y, r]));
export const legsAt = (f, p) => f.legs.map(([n, x, y]) => { const [u, v] = QUARTER([x == 'n' ? p.span : x, y], p.turn); return [n, p.x + u, p.y + v]; });
export const bodyOf = (f, span) => f.body != 'rod' ? f.body : [{ a: [span * PITCH / 2 - 2.1, 0], b: [span * PITCH / 2 + 2.1, 0], r: 1.15 }, { a: [0, 0], b: [span * PITCH, 0], r: .3 }];
export const holeMm = (x, y) => [2.63 + x * PITCH, 5.41 + y * PITCH];
export const shapesAt = (f, p) => { const [cx, cy] = holeMm(p.x, p.y); return bodyOf(f, p.span).map(o => { if (o.w) { const [x, y] = QUARTER([o.x, o.y], p.turn), t = p.turn % 2; return { x: cx + x, y: cy + y, w: (t ? o.h : o.w) / 2, h: (t ? o.w : o.h) / 2 }; } const a = QUARTER(o.a, p.turn), b = QUARTER(o.b, p.turn); return { a: [cx + a[0], cy + a[1]], b: [cx + b[0], cy + b[1]], r: o.r }; }); };
