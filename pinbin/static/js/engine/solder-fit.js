// How each part sits on a board that you solder: its legs, and the words for them. Every project uses these records. No project is named here.
// Legs count in holes from the first leg, as in fit.js: x to the right, y towards you, for turn 0. 'n' is the space between two legs that can bend.
import { PITCH } from './drawing.js';
import { P } from './core.js';

const line = (names, x, y, dx = 1, dy = 0) => names.map((n, i) => [n, x + i * dx, y + i * dy]);
const BEEP = (no, yes) => [['No beep', 'stop', `Do not use this ${no}.`], yes, ['Keeps beeping', 'stop', `Do not use this ${no}.`]];

// board: what you solder on. posts: the holes in its corners, and how much room a post needs.
// me: how a sentence names it. tag: its short name in the picture, and tags: the names of its legs there. say: a leg that has a better name than its own.
// plain: its legs look the same, so their names come from their places. bends: it has long legs, and a piece that you cut off can join two points.
// seat: it stands in rows of sockets, and you can take it out again. z: what lies over what in the flat drawing.
export const PADS = {
  pb: { board: { cols: 18, rows: 24, pitch: PITCH, size: [50, 70], most: 2, posts: [[-23.2, -33.2, 2.3], [23.2, -33.2, 2.3], [-23.2, 33.2, 2.3], [23.2, 33.2, 2.3]] } },
  c104: { me: 'the capacitor', tag: '100 nF', plain: 1, legs: [['1', 0, 0], ['2', 'n', 0]] },
  c47: { me: 'the big capacitor', tag: '47 µF', tags: { plus: '+', minus: '−' }, say: { plus: 'the plus leg', minus: 'the minus leg' }, legs: [['plus', 0, 0], ['minus', 1, 0]],
    put: 'The plus leg goes into {at plus}. The leg next to the pale stripe is minus. It goes {way plus minus}. Check this twice: the wrong way around, it can burst.' },
  slide: { me: 'the switch', plain: 1, tags: { 1: 'OFF', 2: 'Middle', 3: 'ON' }, legs: line(['1', '2', '3'], 0, 0, 0, 1),
    test: { t: 'Test the slide switch', b: 'Do this before you solder it. Touch the middle leg and one outer leg with the meter. Move the lever to both ends.', res: BEEP('switch', ['At one end', 'ok', 'The switch works.']) } },
  jst: { me: 'the socket', tags: { plus: '+', minus: '−' }, legs: [['plus', 0, 0], ['minus', 0, 1]],
    put: 'Plus goes into {at plus}. Minus goes into {next plus minus}. Its legs are a little too close together for the holes, so bend them apart gently.' },
  sockets: { me: 'the socket', row: 40, z: 1 }, // One row has 40 holes, and you cut off as many as you need
  aht: { me: 'the sensor', z: 1, legs: line(['VIN', 'GND', 'SCL', 'SDA'], 0, 0, 0, 1) },
  enc2: { me: 'the knob', z: 1, tags: { GND: 'Knob GND', GND2: 'Knob GND', SW: 'Knob SW' }, say: { GND2: 'the second GND' }, legs: [['CLK', 1, 0], ['GND', 0, 0], ['DT', -1, 0], ['SW', 1, 6], ['GND2', -1, 6]],
    test: { t: 'Test the button of the knob', b: 'Do this before you solder it. Touch the two legs that stand alone with the meter, and press the knob.', res: BEEP('knob', ['When pressed', 'ok', 'The button works.']) } },
  kcap: { me: 'the cap', z: 2 },
  xiao: { me: 'the XIAO', z: 2, seat: 1, supply: ['3V3', '5V'], legs: [...line(['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6'], 0, 0, -1), ...line(['5V', 'GND', '3V3', 'D10', 'D9', 'D8', 'D7'], 0, 6, -1)] }, // Seeed’s page, with the USB socket to the right
  round: { me: 'the screen', z: 5, seat: 1, legs: line(['RST', 'CS', 'DC', 'SDA', 'SCL', 'GND', 'VCC'], 0, 0) },
  lipo: { me: 'the battery', z: 4, power: 1 },
  tape: { me: 'the tape', z: 3 }, spacer: { me: 'the support block', z: 4 }, 'post-8': { me: 'the posts', z: 6 },
};
const RESISTOR = { me: 'the resistor', tag: 'Resistor', plain: 1, bends: 1, legs: [['1', 0, 0], ['2', 'n', 0]] };
export const PLAIN = 'One leg goes into {at 1}. The other goes {way 1 2}. Either way around works.';
export const padsOf = part => PADS[part] || (P[part]?.m3?.[0] == 'res' ? RESISTOR : null);
export const isBoard = part => !!PADS[part]?.board;
