// How each part fits: sizes, legs, what it needs, and the words for its steps. All of it comes from the field fit of a part record. No part and no project is named here.
// Legs count in holes from the first leg: x to the right, y toward you, with two empty rows for the middle gap. 'n' is the space between the legs of a resistor.
// Bodies are in millimeters, seen from above: a box { x, y, w, h } around its middle, or a rod { a, b, r }. Turn 0 is as described here, and each turn is a quarter to the right.
// In a text, {C} is the hole of leg C, {at C} the hole of its wire, {pin C} its socket on the board, {side A B} where these legs are, {me} the part.
import { PITCH, ROWY } from './drawing.js';
import { P, val } from './core.js';
import { HUE, bandOhm, bandsFor } from './resistors.js';
import { rowsOf, takeSources } from './sources.js';

export const FIT = {}, PADS = {}; // PADS: how a part sits on a board that you solder. See solder-fit.js
const GO_RES = ohm => ({ go: ['look-size-' + ohm, 'See its colors'] });
function resistorFit(ohm) { // Any resistor with wire legs
  const five = bandsFor(ohm, 5), four = bandsFor(ohm, 4), c = v => v.map(i => HUE[i].toLowerCase()).join(', ');
  return { job: 'Resistor', me: `the ${val(ohm, 'Ω')} resistor`, legs: [['1', 0, 0], ['2', 'n', 0]], row: ['1', '2'], body: 'rod', turns: [0, 1, 2, 3], spans: [4, 5], ways: [{ from: '1', to: '2', ohm }], put: `Bend its legs down. Put one into {1} and the other into {2}, either way around. Its stripes are ${c(five)}. With four stripes: ${c(four)}.`, more: GO_RES(ohm) };
}
export const hasBands = ohm => ohm >= 1 && ohm <= 1e7;
// ---- A loose board lies next to the breadboard. Each contact has a name and a place. The letter in front of the name says which board it is: U is the main board, and L is a screen.
// Four wires leave a screen to the left, side by side. The upper ones make the wider loop, so they lie inside each other. Seen from above. y0: the first pin.
const loop = y0 => (a, b) => { const s = a[0] - 7.1, R = 14 - (a[1] - y0), bend = q => [s - 4 + R * Math.cos(q * Math.PI), y0 + 14 - R * Math.sin(q * Math.PI)]; return b[0] > s ? [[s + .5, a[1]], bend(.5), bend(.75), bend(1), bend(1.25), [b[0], b[1] - 4], b] : [[s + .5, a[1]], [s - 4, a[1]], [b[0] + 8, a[1] + 6 + (R - 6.4) * .8], [b[0], b[1] - 6], b]; };
const loose = ({ pins, ...o }, mark) => ({ same: [], start: [], ...o, mark, pin: pins });
// What the record says, as the engine uses it. ohm: any resistor. like: the fit of another part in the workshop, and the other fields replace its fields.
export function fitOf({ like, ohm, board, screen, solder: _solder, ...own }, id = '') {
  const f = { ...(hasBands(ohm) ? resistorFit(ohm) : like && P[like]?.fit && !P[like].fit.like ? fitOf(P[like].fit, like) : {}), ...own };
  if (f.checks) f.checks = f.checks.map(([k, t, b, src]) => [k, t, b, typeof src == 'string' ? src : rowsOf(id, src)]);
  if (Array.isArray(f.legs)) f.turns ||= [0, 2];
  if (board) Object.assign(f, loose(board, 'U'));
  if (screen) Object.assign(f, loose(screen, 'L'), { wire: 'mf', legs: Object.keys(screen.pins).map(n => [n]), path: loop(screen.at[1] + Math.min(...Object.values(screen.pins).map(p => p[1]))) });
  return f;
}
export function takeFits() {
  for (const l of [FIT, PADS]) for (const id of Object.keys(l)) delete l[id];
  takeSources(Object.values(P));
  for (const { id, fit } of Object.values(P)) {
    if (fit) { const f = fitOf(fit, id); if (f.legs || f.mark) FIT[id] = f; }
    if (hasBands(fit?.ohm)) P[id].m3 ||= ['res', bandsFor(fit.ohm, 5)];
    if (fit?.solder) { const { board, pin, supply, ...o } = fit.solder; PADS[id] = { me: fit.me, ...o, ...supply && { supply: supplyOf(id, supply) }, ...board && { board: { ...board, pitch: PITCH } }, ...pin && { pin: { ...pin, src: rowsOf(id, pin.src) } }, src: rowsOf(id, o.src), like: rowsOf(id, o.like) }; }
    else { const ohm = hasBands(fit?.ohm) ? fit.ohm : P[id].m3?.[0] == 'res' ? bandOhm(P[id].m3[1]) : 0; if (ohm) PADS[id] = { ...RESISTOR, ways: [{ from: '1', to: '2', ohm, watt: fit?.watt }] }; }
  }
}
const supplyOf = (id, s) => Object.fromEntries(Array.isArray(s) ? s.map(n => [n, {}]) : Object.entries(s).map(([n, v]) => [n, { ...v, src: rowsOf(id, v.src) }])); // An older record has only a list of names. Then a check says that the numbers are missing
const RESISTOR = { me: 'the resistor', tag: 'Resistor', plain: 1, bends: 1, legs: [['1', 0, 0], ['2', 'n', 0]] };
// ---- Which ready-made model a part has, if its legs are where this model has them. Otherwise the picture would lie
export const inLed = o => o.p.m3?.[0] == 'led' && o.f.legs.length == 2 && o.f.legs[0][1] == 0 && o.f.legs[1][1] == 1 && o.f.legs[0][2] == o.f.legs[1][2];
// A part in the TO-92 shape, as it stands in a breadboard: three legs next to each other, and a flat side with letters. A record gives the legs and says where the flat side looks.
export const inTo92 = o => o.p.m3?.[0] == 'to92' && o.f.legs.length == 3 && o.f.legs.every(([, x, y], i) => y == o.f.legs[0][2] && x == o.f.legs[0][1] + i);
export const flatWay = o => o.f.flat?.[1] < 0 ? -1 : 1;
// ---- Where the legs and the body are, for a part at a place. The planner, the texts, the checks and the pictures all use these.
export const QUARTER = ([x, y], t) => t == 0 ? [x, y] : t == 1 ? [-y, x] : t == 2 ? [-x, -y] : [y, -x], ROW_AT = Object.fromEntries(Object.entries(ROWY).map(([r, y]) => [y, r]));
export const legsAt = (f, p) => f.legs.map(([n, x, y]) => { const [u, v] = QUARTER([x == 'n' ? p.span : x, y], p.turn); return [n, p.x + u, p.y + v]; });
export const bodyOf = (f, span) => f.body != 'rod' ? f.body : [{ a: [span * PITCH / 2 - 2.1, 0], b: [span * PITCH / 2 + 2.1, 0], r: 1.15 }, { a: [0, 0], b: [span * PITCH, 0], r: .3 }];
export const holeMm = (x, y) => [2.63 + x * PITCH, 5.41 + y * PITCH];
export const shapesAt = (f, p) => { const [cx, cy] = holeMm(p.x, p.y); return bodyOf(f, p.span).map(o => { if (o.w) { const [x, y] = QUARTER([o.x, o.y], p.turn), t = p.turn % 2; return { x: cx + x, y: cy + y, w: (t ? o.h : o.w) / 2, h: (t ? o.w : o.h) / 2 }; } const a = QUARTER(o.a, p.turn), b = QUARTER(o.b, p.turn); return { a: [cx + a[0], cy + a[1]], b: [cx + b[0], cy + b[1]], r: o.r }; }); };
