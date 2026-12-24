// How each part sits on a board that you solder: its legs, and the words for them. Every project uses these records. No project is named here.
// Legs count in holes from the first leg, as in fit.js: x to the right, y towards you, for turn 0. 'n' is the space between two legs that can bend.
import { PITCH } from './drawing.js';
import { P } from './core.js';

const line = (names, x, y, dx = 1, dy = 0) => names.map((n, i) => [n, x + i * dx, y + i * dy]);
const BEEP = (no, yes) => [['No beep', 'stop', `Do not use this ${no}.`], yes, ['Keeps beeping', 'stop', `Do not use this ${no}.`]];

// board: what you solder on. posts: the holes in its corners, and how much room a post needs.
// me: how a sentence names it. tag: its short name in the picture, and tags: the names of its legs there. say: a leg that has a better name than its own.
// plain: its legs look the same, so their names come from their places. bends: it has long legs, and a piece that you cut off can join two points.
// What a part does with electricity, for solder-electric.js. Each number comes from a sheet in sources.js.
// ways: what connects two legs inside. ohm: a resistor. press: it closes when you use it. at: it closes in that position. cap: a capacitor, and the most volts that it can take. one: it works one way around only.
// gets: [the leg for its power, the least volts, the most volts]. ma: how much it needs. like: this number is from a similar part. free: legs that can stay alone.
// supply: the pins of a main board that give power. spare: how many mA its 3.3 V pin has left for other parts. pin: what a signal pin can give (ma), up to which voltage it can measure (reads), and which pins can measure.
// Every part here works with 3.3 V. The signals of a part that works with 5 V need a check of their own before it comes in.
// seat: it stands in rows of sockets, and you can take it out again. z: what lies over what in the flat drawing.
export const PADS = {
  pb: { board: { cols: 18, rows: 24, pitch: PITCH, size: [50, 70], most: 2, posts: [[-23.2, -33.2, 2.3], [23.2, -33.2, 2.3], [-23.2, 33.2, 2.3], [23.2, 33.2, 2.3]] } },
  c104: { me: 'the capacitor', tag: '100 nF', plain: 1, ways: [{ from: '1', to: '2', cap: 50 }], legs: [['1', 0, 0], ['2', 'n', 0]] },
  c47: { me: 'the big capacitor', tag: '47 µF', tags: { plus: '+', minus: '−' }, say: { plus: 'the plus leg', minus: 'the minus leg' }, ways: [{ from: 'plus', to: 'minus', cap: 25, one: 1 }], legs: [['plus', 0, 0], ['minus', 1, 0]],
    put: 'The plus leg goes into {at plus}. The leg next to the pale stripe is minus. It goes {way plus minus}. Check this twice: the wrong way around, it can burst.' },
  slide: { me: 'the switch', plain: 1, tags: { 1: 'OFF', 2: 'Middle', 3: 'ON' }, free: ['1', '3'], ways: [{ from: '2', to: '1', at: 'one end' }, { from: '2', to: '3', at: 'the other end' }], legs: line(['1', '2', '3'], 0, 0, 0, 1),
    test: { t: 'Test the slide switch', b: 'Do this before you solder it. Touch the middle leg and one outer leg with the meter. Move the lever to both ends.', res: BEEP('switch', ['At one end', 'ok', 'The switch works.']) } },
  jst: { me: 'the socket', tags: { plus: '+', minus: '−' }, ways: [], legs: [['plus', 0, 0], ['minus', 0, 1]],
    put: 'Plus goes into {at plus}. Minus goes into {next plus minus}. Its legs are a little too close together for the holes, so bend them apart gently.' },
  sockets: { me: 'the socket', row: 40, z: 1 }, // One row has 40 holes, and you cut off as many as you need
  // It has an AHT20 (2.2 to 5.5 V, 0.98 mA) and a BMP280 (1.71 to 3.6 V, 1.12 mA). Some of these boards have a part that lowers the voltage, and some do not. So the lower limit counts
  aht: { me: 'the sensor', z: 1, gets: [['VIN', 2.2, 3.6]], ma: 2.1, src: 'aht20 bmp280', legs: line(['VIN', 'GND', 'SCL', 'SDA'], 0, 0, 0, 1) },
  enc2: { me: 'the knob', z: 1, tags: { GND: 'Knob GND', GND2: 'Knob GND', SW: 'Knob SW' }, say: { GND2: 'the second GND' }, free: ['SW', 'GND2'], ways: [{ from: 'CLK', to: 'GND', press: 1 }, { from: 'DT', to: 'GND', press: 1 }, { from: 'SW', to: 'GND2', press: 1 }], legs: [['CLK', 1, 0], ['GND', 0, 0], ['DT', -1, 0], ['SW', 1, 6], ['GND2', -1, 6]],
    test: { t: 'Test the button of the knob', b: 'Do this before you solder it. Touch the two legs that stand alone with the meter, and press the knob.', res: BEEP('knob', ['When pressed', 'ok', 'The button works.']) } },
  kcap: { me: 'the cap', z: 2 },
  xiao: { me: 'the XIAO', z: 2, seat: 1, supply: ['3V3', '5V'], free: ['5V', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10'],
    spare: 260, pin: { ma: 28, reads: 2.9, measure: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D8', 'D9', 'D10'] }, // Seeed’s circuit drawing: 600 mA in all. The chip itself can need 340 mA for a moment, when it uses Wi-Fi. Seeed’s page says 700 mA, and the lower number counts
    legs: [...line(['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6'], 0, 0, -1), ...line(['5V', 'GND', '3V3', 'D10', 'D9', 'D8', 'D7'], 0, 6, -1)] }, // Seeed’s page, with the USB socket to the right
  round: { me: 'the screen', z: 5, seat: 1, gets: [['VCC', 2.5, 3.3]], ma: 31.2, like: 'round', src: 'gc9', legs: line(['RST', 'CS', 'DC', 'SDA', 'SCL', 'GND', 'VCC'], 0, 0) },
  lipo: { me: 'the battery', z: 4, power: 1 },
  tape: { me: 'the tape', z: 3 }, spacer: { me: 'the support block', z: 4 }, 'post-8': { me: 'the posts', z: 6 },
};
const RESISTOR = { me: 'the resistor', tag: 'Resistor', plain: 1, bends: 1, legs: [['1', 0, 0], ['2', 'n', 0]] };
export const PLAIN = 'One leg goes into {at 1}. The other goes {way 1 2}. Either way around works.';
export const padsOf = part => PADS[part] || (P[part]?.m3?.[0] == 'res' ? RESISTOR : null);
export const isBoard = part => !!PADS[part]?.board;
