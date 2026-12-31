// How each part sits on a board that you solder: its legs, and the words for them. It comes from fit.solder of a part record. fit.js reads the records. No part and no project is named here.
// Legs count in holes from the first leg, as in fit.js: x to the right, y toward you, for turn 0. 'n' is the space between two legs that can bend.
import { P } from './core.js';
import { FIT, PADS, voltsOf } from './fit.js';
import { footprint, moved } from './own-shape.js';

// board: what you solder on: { cols, rows, size, posts }. posts: the holes in its corners, and how much room a post needs. most: how many wires a point can have.
// me: how a sentence names it. tag: its short name in the picture, and tags: the names of its legs there. say: a leg that has a better name than its own.
// plain: its legs look the same, so their names come from their places. bends: it has long legs, and a piece that you cut off can join two points.
// What a part does with electricity, for solder-electric.js. Each number comes from a sheet.
// ways: what connects two legs inside. ohm: a resistor, and watt: how much heat it can take. press: it closes when you use it. at: it closes in that position. cap: a capacitor, and the most volts that it can take. one: it works one way around only. v and max: a light takes these volts away and survives these mA. ma: a motor or another load needs this much. coil: it pushes back when it stops. diode: it leads that away. gate: the leg that switches a transistor.
// gets: [the leg for its power, the least volts, the most volts]. over: how many volts more than that power its signal legs can take. io: highest signal voltage on an adapted breadboard part. ma: how much it needs. like: this number is from a similar part, and here is its source. free: legs that can stay alone.
// supply: the pins of a main board that give power, and for each: volts, spare (how many mA it has left for other parts), and usb: it gives nothing without the USB cable.
// pin: the signal pins of a main board. volts: what a pin gives when it is on. ma: how much it can give. most: more volts can break it. low and high: below is off, and above is on. reads: up to which voltage it can measure. measure: which pins can.
// charge: at how many volts a main board stops to charge a battery. power: the battery, [empty, full] in volts. holder: an onboard battery holder ({ volts, charge, chargeMa, src }).
// A number that is missing gives a check that says so. Nothing here has a number of its own.
// row: a row of sockets or pins, and how many holes a new one has. cutLoss: holes lost per cut (0 or 1). contact: pin, socket, pad or lead. seat: it stands in rows of sockets, and you can take it out again. corner: it goes into the corners of the board. z: what lies over what in the flat drawing.
// top: where a thing goes that sits on this one, in millimeters. plug: where the red and the black wire of its battery cable start (from), and the points on their way (via).
export const PLAIN = 'One leg goes into {at 1}. The other goes {way 1 2}. Either way around works.';
export const padsOf = part => PADS[part] || null;
export const isBoard = part => !!PADS[part]?.board;
export const powerName = (f, n) => f.supply[n].volts ? `${f.supply[n].volts} V` : n; // How a text names a pin that gives power

const POW_LEGS = ['VCC', 'VIN', 'VDD', '5V', '3V3', 'plus'];
// Derive physical pin coordinates and bounding box from a custom 3D model's stand transform when available
function modelOffOf(part) {
  const m3 = P[part]?.m3;
  if (m3?.[0] != 'data') return null;
  const d = m3[1], items = d.stand?.items || [{ is: 'self' }], fp = footprint(d, items);
  const selfItem = items.find(i => i.is == 'self');
  if (!fp || !selfItem || !Array.isArray(d.pins) || !d.pins.length) return fp ? { offBox: fp, size: [+(fp[1] - fp[0]).toFixed(1), +(fp[3] - fp[2]).toFixed(1)] } : null;
  const base = { x: selfItem.at?.[0] || 0, y: selfItem.at?.[1] || 0, z: selfItem.at?.[2] || 0, a: selfItem.turn || 0 };
  const pins = {};
  for (const p of d.pins) if (p?.name && Array.isArray(p.at) && !pins[p.name]) {
    const [x, y] = moved(base, [p.at[0] || 0, p.at[1] || 0, p.at[2] || 0]);
    pins[p.name] = [+x.toFixed(2), +y.toFixed(2)];
  }
  return { offBox: fp, size: [+(fp[1] - fp[0]).toFixed(1), +(fp[3] - fp[2]).toFixed(1)], pins };
}
// How a part participates when it sits off a board for solder (beside: true). Uses fit.solder if present, or adapts its breadboard fit.
export function offPadsOf(part) {
  const s = PADS[part], f = FIT[part], mod = modelOffOf(part);
  if (s && !s.board) {
    const contact = s.contact || f?.contact || (s.row ? 'socket' : s.plain || s.bends ? 'lead' : 'pin');
    const useMod = !!(mod?.offBox && !f?.size), origin = useMod ? [mod.offBox[0], mod.offBox[2]] : [0, 0];
    const size = f?.size || mod?.size || sizeFrom(s.body, s.legs);
    const pins = f?.pin || (useMod && mod.pins && (!s.legs || s.legs.every(([n]) => mod.pins[n])) ? mod.pins : pinsFrom(s.legs, size, origin));
    return { ...s, contact, holder: s.holder ?? f?.holder, size, pins, ...(useMod && { offBox: mod.offBox }), high: f?.high || [1.6, 0] };
  }
  if (!f) return null;
  const legs = Array.isArray(f.legs) ? f.legs : Object.keys(f.pin || {}).map(n => [n, 0, 0]);
  const names = legs.map(l => l[0]), useMod = !!(mod?.offBox && !f.size), origin = useMod ? [mod.offBox[0], mod.offBox[2]] : [0, 0];
  const size = f.size || mod?.size || sizeFrom(f.body, legs);
  const pins = f.pin || (useMod && mod.pins && names.every(n => mod.pins[n]) ? mod.pins : pinsFrom(legs, size, origin));
  const contact = f.contact || (f.mark == 'U' && !f.seat ? 'socket' : f.wire == 'mm' ? 'socket' : f.wire == 'mf' ? 'pin' : f.bends || f.row ? 'lead' : 'pin');
  // Do not copy breadboard-only `put` (it uses breadboard hole placeholders like {plus}/{1}); keep breadboard `test` with its legs metadata
  const out = {
    me: f.me, legs, ways: f.ways, free: f.free, say: f.say, test: f.test, holder: f.holder, contact, size, pins,
    ...(useMod && { offBox: mod.offBox }), high: f.high || [1.6, 0], src: f.src,
    ...(f.io !== undefined && { io: f.io }), ...(f.gives && { gives: f.gives }), ...(f.sends !== undefined && { sends: f.sends }),
    ...(f.hears !== undefined && { hears: f.hears }), ...(f.needs !== undefined && { needs: f.needs }),
    ...(f.both && { both: f.both }), ...(f.same && { same: f.same }), ...(f.volts && { volts: f.volts }),
  };
  if (f.mark == 'U' && f.hubs) {
    const supply = {};
    for (const [k, ps] of Object.entries(f.hubs)) if (k != 'GND') for (const p of ps) {
      const v = voltsOf(k), sp = f.spare?.[k];
      supply[p] = { volts: v, net: k, ...(sp !== undefined && { spare: sp }) };
    }
    out.supply = supply; out.gndPins = f.hubs.GND || ['GND'];
    out.free = names.filter(n => n != out.gndPins[0]);
    out.pin = { volts: f.volts, ma: f.pinMax, ...(f.all && { all: f.all }), ...(f.groups && { groups: f.groups }), most: f.most ?? f.volts, measure: f.can?.measure || [], ...(f.num && { num: f.num }) };
  } else if (f.volts && names.includes('GND')) {
    const pLeg = POW_LEGS.find(n => names.includes(n)) || (f.ways || []).find(w => w.to == 'GND' && w.ma)?.from || (f.ways || []).find(w => w.from == 'GND' && w.ma)?.to;
    const ma = (f.ways || []).filter(w => w.ma && [w.from, w.to].includes('GND')).reduce((a, w) => a + w.ma, 0);
    if (pLeg) { out.gets = [[pLeg, f.volts[0], f.volts[1]]]; if (ma > 0) out.ma = ma; }
  }
  return out;
}
export function rowPins(n) { // Physical pin positions for a standalone off-board header/socket row
  const w = Math.max(10, +((n - 1) * 2.54 + 6).toFixed(1)), h = 8;
  return { size: [w, h], pins: Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), [+(3 + i * 2.54).toFixed(2), 4]])) };
}
function sizeFrom(body, legs) {
  if (Array.isArray(body) && body.length) {
    const xs = body.flatMap(b => b.w ? [b.x - b.w / 2, b.x + b.w / 2] : [b.a[0] - b.r, b.a[0] + b.r, b.b[0] - b.r, b.b[0] + b.r]);
    const ys = body.flatMap(b => b.w ? [b.y - b.h / 2, b.y + b.h / 2] : [b.a[1] - b.r, b.a[1] + b.r, b.b[1] - b.r, b.b[1] + b.r]);
    return [Math.max(8, +(Math.max(...xs) - Math.min(...xs)).toFixed(1)), Math.max(8, +(Math.max(...ys) - Math.min(...ys)).toFixed(1))];
  }
  if (Array.isArray(legs) && legs.length) {
    const xs = legs.map(l => typeof l[1] == 'number' ? l[1] : 4), ys = legs.map(l => typeof l[2] == 'number' ? l[2] : 0);
    return [Math.max(10, +((Math.max(...xs) - Math.min(...xs)) * 2.54 + 6).toFixed(1)), Math.max(10, +((Math.max(...ys) - Math.min(...ys)) * 2.54 + 6).toFixed(1))];
  }
  return [18, 12];
}
function pinsFrom(legs, [w, h], [ox, oy] = [0, 0]) {
  if (!Array.isArray(legs) || !legs.length) return {};
  const xs = legs.map(l => typeof l[1] == 'number' ? l[1] : 4), ys = legs.map(l => typeof l[2] == 'number' ? l[2] : 0);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), spanX = (Math.max(...xs) - x0) * 2.54, spanY = (Math.max(...ys) - y0) * 2.54;
  return Object.fromEntries(legs.map((l, i) => [l[0], [+(ox + (w - spanX) / 2 + (xs[i] - x0) * 2.54).toFixed(2), +(oy + (h - spanY) / 2 + (ys[i] - y0) * 2.54).toFixed(2)]]));
}
