// How each part fits: sizes, legs, what it needs, and the words for its steps. All of it comes from the field fit of a part record. No part and no project is named here.
// Legs count in holes from the first leg: x to the right, y toward you, with two empty rows for the middle gap. 'n' is the space between the legs of a resistor.
// Bodies are in millimeters, seen from above: a box { x, y, w, h } around its middle, or a rod { a, b, r }. Turn 0 is as described here, and each turn is a quarter to the right.
// In a text, {C} is the hole of leg C, {at C} the hole of its wire, {pin C} its socket on the board, {side A B} where these legs are, {me} the part.
import { reconcile } from './facts.js';
import { PITCH, ROWY, colMm } from './drawing.js';
import { SLEEVE, TOUCH, awayFrom } from './clearance.js';
import { P, val } from './core.js';
import { cornerOf, footprint, heights, moved } from './own-shape.js';
import { HUE, bandOhm, bandsFor } from './resistors.js';
import { rowsOf, takeSources } from './sources.js';

export const FIT = {}, PADS = {}; // PADS: how a part sits on a board that you solder. See solder-fit.js
const GO_RES = ohm => ({ go: ['look-size-' + ohm, 'See its colors'] });
export function stripes(ohm) {
  const five = bandsFor(ohm, 5), four = bandsFor(ohm, 4), c = v => v.map(i => HUE[i].toLowerCase()).join(', ');
  return `Its stripes are ${c(five)}. With four stripes: ${c(four)}.`;
}
function resistorFit(ohm, watt) { // Any resistor with wire legs
  return { job: 'Resistor', me: `the ${val(ohm, 'Ω')} resistor`, legs: [['1', 0, 0], ['2', 'n', 0]], row: ['1', '2'], body: 'rod', turns: [0, 1, 2, 3], spans: [4, 5], ways: [{ from: '1', to: '2', ohm, watt }], put: `Bend its legs down. Put one into {1} and the other into {2}, either way around. ${stripes(ohm)}`, more: GO_RES(ohm) };
}
export const hasBands = ohm => ohm >= 1 && ohm <= 1e7;
// ---- A loose board lies next to the breadboard. Each contact has a name and a place. The letter in front of the name says which board it is: U is the main board, and L, M and N are the others.
// Four wires leave a screen to the left, side by side. The upper ones make the wider loop, so they lie inside each other. Seen from above. y0: the first pin.
const loop = y0 => (a, b) => { const s = a[0] - 7.1, R = 14 - (a[1] - y0), bend = q => [s - 4 + R * Math.cos(q * Math.PI), y0 + 14 - R * Math.sin(q * Math.PI)]; return b[0] > s ? [[s + .5, a[1]], bend(.5), bend(.75), bend(1), bend(1.25), [b[0], b[1] - 4], b] : [[s + .5, a[1]], [s - 4, a[1]], [b[0] + 8, a[1] + 6 + (R - 6.4) * .8], [b[0], b[1] - 6], b]; };
// ---- Power. A connection with the name 5V or 3V3 is a supply, and its name says how many volts it has.
export const voltsOf = n => { const m = /^(\d+)V(\d*)$/.exec(n); return m ? +`${m[1]}.${m[2] || 0}` : 0; }, kindOf = n => n == 'GND' ? 'gnd' : voltsOf(n) ? 'pow' : '', voltSay = n => `${voltsOf(n)} V`;
// A part on its own wires, such as a motor with a plug or a sensor that goes into water. It lies behind the breadboard. castOf() in project.js puts two of them next to each other
const BESIDE = { at: [4, 0], room: [4, 4, 4, 10], slide: [-30, 40, -40, 0] }, beside = o => ({ ...BESIDE, at: [4, -24 - o.size[1]], ...o });
const loose = ({ pins, ...o }, mark) => ({ same: [], start: [], ...o, mark, pin: pins });
// What the record says, as the engine uses it. ohm: any resistor. like: the fit of another part in the workshop, and the other fields replace its fields.
export function fitOf({ like, ohm, board, screen, beside: by, solder: _solder, ...own }, id = '') {
  const f = { ...(hasBands(ohm) ? resistorFit(ohm, own.watt) : like && P[like]?.fit && !P[like].fit.like ? fitOf(P[like].fit, like) : {}), ...own };
  if (f.checks) f.checks = f.checks.map(([k, t, b, src, ...when]) => [k, t, b, typeof src == 'string' ? src : rowsOf(id, src), ...when]);
  if (f.holder?.src !== undefined) f.holder = { ...f.holder, src: rowsOf(id, f.holder.src) };
  if (Array.isArray(f.legs)) f.turns ||= [0, 2];
  if (board && !f.legs) Object.assign(f, loose(board, 'U'));
  if (board && Array.isArray(f.legs)) { Object.assign(f, { same: [], start: [], ...board, mark: 'U', seat: 1, spans: undefined }); if (Array.isArray(f.body) && Array.isArray(f.usb)) f.turns = [usbLeft(f)]; }
  if (screen) Object.assign(f, loose(screen, 'L'), { wire: 'mf', legs: Object.keys(screen.pins).map(n => [n]), path: loop(screen.at[1] + Math.min(...Object.values(screen.pins).map(p => p[1]))) });
  if (by) Object.assign(f, loose(beside(by), 'L'), { wire: by.wire || 'mf', legs: Object.keys(by.pins).map(n => [n]), auto: !by.at, side: 1 });
  return f;
}
// ---- The USB socket of a main board, and the plug of its cable. Sizes in mm. metal: width, height and length of the metal of the plug, from the table of the USB standards (en.wikipedia.org/wiki/USB_hardware).
// body: width, height and length of what the hand holds. For B and micro, the width and height are the most that the standard allows. The other bodies are usual sizes, not from a standard. front: how far the body stays from the middle of the socket
export const PLUGS = {
  B: { metal: [8, 7.25, 11.75], body: [11.5, 10.5, 18], front: 9.5, wire: 2.3 }, mini: { metal: [6.8, 3, 6.8], body: [10.6, 8, 17], front: 4.8, wire: 1.9 },
  micro: { metal: [6.85, 1.8, 5.4], body: [10.6, 8.5, 17], front: 3.2, wire: 1.8 }, C: { metal: [8.25, 2.4, 6.5], body: [12, 6, 18], front: 4, wire: 1.8 },
};
export const plugAt = (f, [x, y]) => { const { body: [w, , l], front } = PLUGS[socketOf(f)]; return [[x - front - l, y - w / 2], [x - front - l, y + w / 2]]; }; // The two back corners of the plug. x, y: the middle of the socket
export const socketOf = f => f.socket || 'B', cableOf = f => f.cable || 'usbb'; // A record without these words is a board with the square socket
// Outward horizontal direction of an edge pin or socket on a part beside the breadboard: [dx, dy], or null if vertical.
export function sideDir(f, name) {
  const at = (f?.pins || f?.pin)?.[name]; if (!f?.side || !at) return null;
  const [px, py] = at, [w, h] = f.size, d = [px, py, w - px, h - py], m = Math.min(...d);
  return m <= 2.5 ? [[-1, 0], [0, -1], [1, 0], [0, 1]][d.indexOf(m)] : null;
}

// ---- A main board with pins. It stands in the breadboard with them, at the left end. Its USB socket always looks to the left.
const boxOf = (f, t) => { const l = bodyOf(f).flatMap(o => o.w ? [[o.x - o.w / 2, o.y - o.h / 2], [o.x + o.w / 2, o.y + o.h / 2]] : [o.a, o.b].flatMap(([x, y]) => [[x - o.r, y - o.r], [x + o.r, y + o.r]])).map(p => QUARTER(p, t)), k = i => l.map(p => p[i]); return [Math.min(...k(0)), Math.min(...k(1)), Math.max(...k(0)), Math.max(...k(1))]; };
function usbLeft(f) { const far = t => { const [x0, , x1] = boxOf(f, t); return QUARTER(f.usb, t)[0] - (x0 + x1) / 2; }; return [0, 1, 2, 3].reduce((a, t) => far(t) < far(a) - .01 ? t : a, 0); }
export const seatX = f => 1 - Math.min(...f.legs.map(([, x, y]) => QUARTER([x, y], f.turns[0])[0])); // The first column of the breadboard is under its first pins
export function seatRows(f) { // The rows where it can stand: all pins in holes, and no two of them in one strip
  const l = f.legs.map(([, x, y]) => QUARTER([x, y], f.turns[0]));
  return Array.from({ length: 40 }, (_, i) => i - 15).filter(y => { const s = l.map(([u, v]) => { const r = ROW_AT[y + v]; return r && !r[1] && (r < 'f' ? 'lo' : 'hi') + u; }); return s.every(Boolean) && new Set(s).size == s.length; });
}
// The pins that keep a free hole for a wire, for each row where the board can stand: [[row, the names of the pins]]. A wide board covers all holes next to some of its pins.
export const seatsOf = f => seatRows(f).map(y => {
  const p = { x: seatX(f), y, turn: f.turns[0] }, on = shapesAt(f, p), legs = legsAt(f, p), room = (x, r) => { const h = holeMm(x, r); return on.every(s => awayFrom(s.w ? { ...s, p: [s.x, s.y] } : s, h) >= SLEEVE - TOUCH); };
  return [y, new Set(legs.filter(([, x, v]) => ['jihgf', 'edcba'].map(l => [...l].map(q => ROWY[q])).find(l => l.includes(v)).some(r => !legs.some(l => l[1] == x && l[2] == r) && room(x, r))).map(l => l[0]))];
});
export const wideSeats = f => { const l = seatsOf(f); return l.some(([, pins]) => pins.size == f.legs.length) ? null : l; }; // null: somewhere each pin keeps a free hole, so nothing limits the plan
// The items of a model that show how a main board stands, with its first pin at 0, 0. A model can say it, or its pins say it, if their names are the names of the legs.
export function seatOf(d, f) {
  if (d.stand) return d.stand.items; const once = l => l.filter((a, i) => l.every((b, j) => i == j || a[0] != b[0])), at = Object.fromEntries(once((d.pins || []).map(p => [p.name, p.at]))), l = once(f.legs.map(q => [q[0], q[1] * PITCH, q[2] * PITCH])).filter(q => at[q[0]]); if (l.length < 2) return null;
  for (let t = 0; t < 4; t++) { const m = l.map(([n, x, y]) => { const [u, v] = QUARTER(at[n], t); return [x - u, y - v]; }), [x, y] = m[0]; if (m.every(p => Math.hypot(p[0] - x, p[1] - y) < 1)) return [{ is: 'self', at: [x, y, 2.5 + (d.thick || 1.6)], turn: t * 90 }]; }
  return null;
}

// The name of a pin as the board shows it. A record gives the second pin with the same name a number: GND2 and 3V3_2
export const nameOn = n => n.replace(/^(GND|\d+V\d*)_?\d$/, (t, a) => /^GND/.test(t) || t.includes('_') ? a : t);
// How many mm each pin of a record is from the pin with that name in the model, if the model lies as these items say. null: the model has no such pin. The nearest one counts, because a name can be there twice
export function gapsOf(d, pins, items) {
  const c = cornerOf(d, items); return Object.entries(pins || {}).map(([n, [x, y]]) => {
    const own = (d.pins || []).filter(p => p.name == n), l = own.length ? own : (d.pins || []).filter(p => p.name == nameOn(n));
    return [n, c && l.length ? Math.min(...l.map(p => { const [u, v] = moved(c, [p.at[0], p.at[1], p.at[2] || 0]); return Math.hypot(u - x, v - y); })) : null];
  });
}

// The items of a model that show how a loose part lies on the desk. Its record gives its pins from its back left corner. Its model can have another corner or another turn, and stand can be for the desk or for the holes of a breadboard.
// pins: the places on a board for solder, where pin holds the limits of the pins. Beside a breadboard, pin holds the places.
// So the pins decide: the model lies the way that puts them nearest to the pins of the record. Without shared names, the outline decides. No pin moves, so a wrong number in a record still shows.
export function lieOf(d, f) {
  const self = [{ is: 'self' }], stand = d.stand?.items; if (!stand) return self; if (f.offBox) return stand; // offBox: the record has no size, so its numbers come from stand
  const [w, h] = f.size || [], far = items => {
    const l = gapsOf(d, f.pins || f.pin, items).map(g => g[1]).filter(g => g !== null); if (l.length) return l.reduce((a, g) => a + g, 0) / l.length;
    const o = footprint(d, items); return o && w ? [o[0], o[1] - w, o[2], o[3] - h].reduce((a, v) => a + Math.abs(v), 0) : 0;
  };
  return far(self) < far(stand) - .01 ? self : stand;
}

// How high the face of a main board is above the holes. Its USB socket is measured from there. Without a model: 2.5 mm of plastic under the board, and the board
export const faceOf = (d, f) => { const self = d && seatOf(d, f)?.find(i => i.is == 'self'); return self ? self.at?.[2] || 0 : 4.1; };

// How high a part is above the holes. Its model shows it, also one that still waits for the person. The higher one counts, so that no wire is wrong after Keep or Delete. Without a model that stands, its record says it in tall. Otherwise Pinbin draws a block of 6 mm.
export function highOf(o) {
  const l = [o.p, o.p?.soon].flatMap(p => { const [is, d, , high] = p?.m3 || []; if (is == 'ely') return [high]; const l = is == 'data' && (o.f.usb ? seatOf(d, o.f) : d.stand?.items); return l ? [heights(d, l)[1]] : []; });
  return l.length ? Math.max(...l) : inLed(o) ? 14.3 : o.f.tall || 6;
}

export function takeFits() {
  for (const l of [FIT, PADS]) for (const id of Object.keys(l)) delete l[id];
  takeSources(Object.values(P));
  for (const { id, fit } of Object.values(P)) {
    const f = fit && fitOf(fit, id);
    if (f?.legs || f?.mark) FIT[id] = f;
    if (hasBands(fit?.ohm)) P[id].m3 ||= ['res', bandsFor(fit.ohm, 5)];
    // takeFits also runs before validation of a proposed edit.
    let pads;
    try { pads = padsFor(id, fit, f); }
    catch (error) {
      if (!(error instanceof TypeError)) throw error;
      if (f) f.conflict = 'Pinbin cannot read the other drawing. Check the part record.';
      continue;
    }
    if (pads) PADS[id] = pads;
    else { const ohm = hasBands(fit?.ohm) ? fit.ohm : P[id].m3?.[0] == 'res' ? bandOhm(P[id].m3[1]) : 0; if (ohm) PADS[id] = { ...RESISTOR, ways: [{ from: '1', to: '2', ohm, watt: fit?.watt }] }; }
  }
}
export function padsFor(id, fit, f) {
  const base = fit?.like && P[fit.like]?.fit && !P[fit.like].fit.like ? P[fit.like].fit : null;
  if (fit?.solder || base?.solder) {
    const { board, pin, supply, ...o } = { ...base?.solder, ...fit.me && { me: fit.me }, ...fit.ways && { ways: fit.ways }, ...fit.solder }, sid = fit.solder ? id : fit.like;
    const body = o.body ?? (Array.isArray(fit.body) && !fit.board ? fit.body : Array.isArray(base?.body) && !base.board ? base.body : undefined);
    const flat = o.flat ?? fit.flat ?? base?.flat;
    const pinOut = pin && { ...pin, src: rowsOf(sid, pin.src) };
    const holder = o.holder ?? fit.holder ?? base?.holder, holderOut = holder && { ...holder, ...(holder.src !== undefined && { src: rowsOf(sid, holder.src) }) };
    const pads = { me: fit.me ?? base?.me, ...o, ...body && { body }, ...flat && { flat }, ...holderOut && { holder: holderOut }, ...supply && { supply: supplyOf(sid, supply) }, ...board && { board: { ...board, pitch: PITCH } }, ...pinOut && { pin: pinOut }, src: rowsOf(sid, o.src), like: rowsOf(sid, o.like) };
    reconcile(f, pads, voltsOf);
    return pads;
  }
}
const supplyOf = (id, s) => Object.fromEntries(Array.isArray(s) ? s.map(n => [n, {}]) : Object.entries(s).map(([n, v]) => [n, { ...v, src: rowsOf(id, v.src) }])); // An older record has only a list of names. Then a check says that the numbers are missing
const RESISTOR = { me: 'the resistor', tag: 'Resistor', plain: 1, bends: 1, legs: [['1', 0, 0], ['2', 'n', 0]], body: 'rod', turns: [0, 1, 2, 3], spans: [4, 5] };
// ---- Which ready-made model a part has, if its legs are where this model has them. Otherwise the picture would lie
export const inLed = o => o.p.m3?.[0] == 'led' && o.f.legs.length == 2 && o.f.legs[0][1] == 0 && o.f.legs[1][1] == 1 && o.f.legs[0][2] == o.f.legs[1][2];
// A part in the TO-92 shape, as it stands in a breadboard: three legs next to each other, and a flat side with letters. A record gives the legs and says where the flat side looks.
export const inTo92 = o => o.p.m3?.[0] == 'to92' && o.f.legs.length == 3 && o.f.legs.every(([, x, y], i) => y == o.f.legs[0][2] && x == o.f.legs[0][1] + i);
export const flatWay = o => o.f.flat?.[1] < 0 ? -1 : 1;
// ---- Where the legs and the body are, for a part at a place. The planner, the texts, the checks and the pictures all use these.
export const QUARTER = ([x, y], t) => t == 0 ? [x, y] : t == 1 ? [-y, x] : t == 2 ? [-x, -y] : [y, -x], ROW_AT = Object.fromEntries(Object.entries(ROWY).map(([r, y]) => [y, r]));
export const legsAt = (f, p) => f.legs.map(([n, x, y]) => { const [u, v] = QUARTER([x == 'n' ? p.span : x, y], p.turn); return [n, p.x + u, p.y + v]; });
export const bodyOf = (f, span) => f.body != 'rod' ? f.body : [{ a: [span * PITCH / 2 - 2.1, 0], b: [span * PITCH / 2 + 2.1, 0], r: 1.15 }, { a: [0, 0], b: [span * PITCH, 0], r: .3 }];
export const holeMm = (x, y) => [colMm(x), 5.41 + y * PITCH];
export const shapesAt = (f, p) => { const [cx, cy] = holeMm(p.x, p.y); return bodyOf(f, p.span).map(o => { if (o.w) { const [x, y] = QUARTER([o.x, o.y], p.turn), t = p.turn % 2; return { x: cx + x, y: cy + y, w: (t ? o.h : o.w) / 2, h: (t ? o.w : o.h) / 2 }; } const a = QUARTER(o.a, p.turn), b = QUARTER(o.b, p.turn); return { a: [cx + a[0], cy + a[1]], b: [cx + b[0], cy + b[1]], r: o.r }; }); };
