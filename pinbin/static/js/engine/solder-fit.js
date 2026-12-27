// How each part sits on a board that you solder: its legs, and the words for them. It comes from fit.solder of a part record. fit.js reads the records. No part and no project is named here.
// Legs count in holes from the first leg, as in fit.js: x to the right, y toward you, for turn 0. 'n' is the space between two legs that can bend.
import { PADS } from './fit.js';

// board: what you solder on: { cols, rows, size, posts }. posts: the holes in its corners, and how much room a post needs. most: how many wires a point can have.
// me: how a sentence names it. tag: its short name in the picture, and tags: the names of its legs there. say: a leg that has a better name than its own.
// plain: its legs look the same, so their names come from their places. bends: it has long legs, and a piece that you cut off can join two points.
// What a part does with electricity, for solder-electric.js. Each number comes from a sheet.
// ways: what connects two legs inside. ohm: a resistor, and watt: how much heat it can take. press: it closes when you use it. at: it closes in that position. cap: a capacitor, and the most volts that it can take. one: it works one way around only. v and max: a light takes these volts away and survives these mA. ma: a motor or another load needs this much. coil: it pushes back when it stops. diode: it leads that away. gate: the leg that switches a transistor.
// gets: [the leg for its power, the least volts, the most volts]. over: how many volts more than that power its signal legs can take. ma: how much it needs. like: this number is from a similar part, and here is its source. free: legs that can stay alone.
// supply: the pins of a main board that give power, and for each: volts, spare (how many mA it has left for other parts), and usb: it gives nothing without the USB cable.
// pin: the signal pins of a main board. volts: what a pin gives when it is on. ma: how much it can give. most: more volts can break it. low and high: below is off, and above is on. reads: up to which voltage it can measure. measure: which pins can.
// charge: at how many volts a main board stops to charge a battery. power: the battery, [empty, full] in volts.
// A number that is missing gives a check that says so. Nothing here has a number of its own.
// row: a row of sockets, and how many holes a new one has. seat: it stands in rows of sockets, and you can take it out again. corner: it goes into the corners of the board. z: what lies over what in the flat drawing.
// top: where a thing goes that sits on this one, in millimeters. plug: where the red and the black wire of its battery cable start (from), and the points on their way (via).
export const PLAIN = 'One leg goes into {at 1}. The other goes {way 1 2}. Either way around works.';
export const padsOf = part => PADS[part] || null;
export const isBoard = part => !!PADS[part]?.board;
export const powerName = (f, n) => f.supply[n].volts ? `${f.supply[n].volts} V` : n; // How a text names a pin that gives power
