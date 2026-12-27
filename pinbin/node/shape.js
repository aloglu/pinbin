// Checks the 3D model that comes with a part record. Each message says what to change.
// A model that passes can be drawn: flat and in 3D, on a small phone too, and each name stands at a pin that is on the part.
import { MADE_OF, STUFF, canPrint, inPath, laid, outer, spots } from '../static/js/engine/own-shape.js';
import { FONTS, unknown } from '../static/js/engine/letters.js';
import { READY } from '../static/js/engine/parts/families.js';
import { asker, isL, isN, isO, isT } from './asker.js';

export const MOST = { things: 5000, points: 800, marks: 1200, grid: 60, way: 6000, stuff: 40, mm: 1000, high: 600 };
const HEX = /^#[0-9a-f]{6}$/i, CLEAR = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i, SIDES = ['top', 'bottom', 'front', 'back', 'left', 'right'], KINDS = ['pow', 'gnd', 'sig', 'oth'], AT = ['l', 'r', 't', 'b'];
const FAR = 1e4, n = (v, a = -FAR, b = FAR) => isN(v, a, b), nums = (l, count) => Array.isArray(l) && l.length == count && l.every(v => n(v)), over = v => n(v, .01, MOST.mm);
const points = (l, least = 3) => isL(l, MOST.points, least) && l.every(p => nums(p, 2));
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
// Do two edges of this outline cross? Then nobody can say what is inside
export function crosses(l) {
  for (let i = 0; i < l.length; i++) for (let j = i + 2; j < l.length; j++) {
    if (!i && j == l.length - 1) continue; // They meet at the start
    const a = l[i], b = l[i + 1], c = l[j], d = l[(j + 1) % l.length];
    if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return true;
  }
  return false;
}
export function isIn([x, y], l) { let yes = false; l.forEach((a, i) => { const b = l[(i + 1) % l.length]; if (a[1] > y != b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes; }); return yes; }

const COMMON = ['is', 'at', 'every', 'grid', 'turn', 'tilt', 'roll', 'side'], LOOK = ['as', 'color'];
const FIELDS = { group: ['items'], self: [], plate: ['line', 'size', 'high', 'holes', 'r', 'bevel', 'inset', 'smooth', 'taper', 'edge', ...LOOK], box: ['size', 'r', 'bevel', ...LOOK], round: ['line', 'to', 'sweep', ...LOOK], rail: ['line', 'holes', 'along', 'long', ...LOOK], pad: ['r', 'hole'], joint: ['r'], pin: ['long', 'to', 'base', ...LOOK], socket: ['n', 'high'], chip: ['size', 'legs'], small: ['size', ...LOOK], print: ['size', 'marks', 'holes', 'bent', 'along', 'lit', 'as'],
  rod: ['r', 'r2', 'high', 'hole', 'sides', 'open', 'sweep', ...LOOK], sheet: ['size', 'r', ...LOOK], ball: ['size', 'half', 'square', ...LOOK], ring: ['r', 'thick', 'long', ...LOOK], tube: ['line', 'r', 'bend', 'soft', ...LOOK], faces: ['points', 'faces', 'smooth', ...LOOK],
  body: ['line', 'square', 'sweep', 'flat', ...LOOK], coil: ['r', 'hole', 'high', 'thick', 'wide', 'woven', 'end', ...LOOK] };
const MARKS = { // What stands after the kind of a mark
  text: [6, 'text, x, y, height, turn, color, line width, width', ([t, x, y, h, a, c, w, l]) => isT(t, 40) && nums([x, y], 2) && n(h, .1, 50) && (a === undefined || n(a, -360, 360)) && tone(c) && (w === undefined || w === null || n(w, .02, 10)) && (l === undefined || n(l, .1, MOST.mm))],
  words: [6, 'text, x, y, height, width or null, color, turn, weight, 1 for slanted, font', ([t, x, y, h, w, c, a, b, s, f]) => isT(t, 60) && nums([x, y], 2) && n(h, .1, 50) && (none(w) || n(w, .1, MOST.mm)) && tone(c) && (none(a) || n(a, -360, 360)) && face(b, s, f)],
  around: [6, 'text, x, y, radius, height, middle in degrees, color, in or out, font, weight, 1 for slanted, degrees from the first to the last letter', ([t, x, y, r, h, m, c, o, f, b, s, all]) => isT(t, 90) && nums([x, y], 2) && over(r) && n(h, .1, 50) && n(m, -360, 360) && tone(c) && (none(o) || ['in', 'out'].includes(o)) && face(b, s, f) && (none(all) || n(all, 1, 360))],
  path: [2, 'line, color, line width, x, y, scale, turn', ([d, c, w, x, y, s, a]) => typeof d == 'string' && d.length <= MOST.way && /^M/.test(d) && inPath(d) == d && tone(c) && (w === undefined || n(w, 0, 50)) && [x, y].every(v => v === undefined || n(v)) && (s === undefined || n(s, .0001, 1000)) && (a === undefined || n(a, -360, 360))],
  line: [3, 'points, width, color', ([l, w, c]) => points(l, 2) && n(w, .02, 20) && tone(c)],
  area: [2, 'points, color', ([l, c]) => points(l) && tone(c)],
  frame: [6, 'x, y, width, height, line width, color', ([x, y, w, h, l, c]) => nums([x, y], 2) && over(w) && over(h) && n(l, .02, 20) && tone(c)],
  dot: [4, 'x, y, radius, color', ([x, y, r, c]) => nums([x, y], 2) && n(r, .02, 200) && tone(c)],
};
const none = v => v === undefined || v === null, face = (weight, slanted, font) => (none(weight) || [400, 700].includes(weight)) && (none(slanted) || [0, 1].includes(slanted)) && (none(font) || FONTS.includes(font)); // null keeps the usual one
const tone = c => none(c) || typeof c == 'string' && CLEAR.test(c), solid = c => c === undefined || typeof c == 'string' && HEX.test(c);

function wrongThing(ask, i, at, deep, made) { // made: the names of the materials
  const can = Object.keys(FIELDS).filter(k => k != 'self' || at.startsWith('stand') && !deep); if (!ask(isO(i) && can.includes(i.is), `${at}is must be one of: ${can.join(', ')}`)) return;
  ask.only(i, [...COMMON, ...FIELDS[i.is]], at);
  const place = p => Array.isArray(p) && (p.length == 2 || p.length == 3) && p.every(v => n(v)), few = 'must be numbers in mm';
  ask(i.at === undefined || place(i.at), `${at}at must be [x, y] or [x, y, z] in mm`); ask(i.every === undefined || isL(i.every, 500) && i.every.every(place) && !i.at, `${at}every must be a list of places, such as [[1, 2, 0], [3, 2, 0]], and at must not be there too`);
  ask(i.grid === undefined || !i.every && nums(i.grid, 4) && i.grid.slice(0, 2).every(v => Number.isInteger(v) && n(v, 1, MOST.grid)), `${at}grid must be [columns, rows, mm to the next column, mm to the next row], with at most ${MOST.grid} columns and rows, and every must not be there too`);
  for (const k of ['turn', 'tilt', 'roll']) ask(i[k] === undefined || n(i[k], -360, 360), `${at}${k} must be degrees, from -360 to 360`); ask(i.side === undefined || i.side == 'back' && !deep, `${at}side can only be "back", and not inside a group`);
  ask(i.as === undefined || MADE_OF.includes(i.as) || made.includes(i.as), `${at}as must be one of: ${[...MADE_OF, ...made].join(', ')}`); ask(solid(i.color) && solid(i.edge), `${at}a color must look like #1b1c1e`);
  if (i.is == 'self') return;
  if (i.is == 'group') { if (ask(isL(i.items, 300) && deep < 3, `${at}items must be a list of things. A group can hold a group, three deep`)) i.items.forEach((x, k) => wrongThing(ask, x, `${at}items ${k}: `, deep + 1, made)); return; }
  const flat = ['plate', 'print'].includes(i.is), size = flat ? nums(i.size, 2) && i.size.every(over) : nums(i.size, 3) && i.size.every(over), least = size ? Math.min(...i.size) : 0;
  if (['box', 'chip', 'small', 'print', 'ball'].includes(i.is) || i.is == 'plate' && !i.line) if (!ask(size, `${at}size must be ${flat ? '[width, depth]' : '[width, depth, height]'} in mm, each more than 0`)) return;
  const outline = (l, what) => ask(points(l), `${at}${what} must be 3 to ${MOST.points} points, such as [[0, 0], [5, 0], [5, 3]]`) && ask(!crosses(l), `${at}${what} crosses itself`);
  if (i.is == 'plate') {
    ask(!(i.line && i.size), `${at}give line or size, not both`); ask(over(i.high), `${at}high must be the thickness in mm`); if (i.line && !outline(i.line, 'line')) return;
    const l = i.line || [[0, 0], [i.size[0], 0], i.size, [0, i.size[1]]], corners = q => Array.isArray(q[0]) ? q : q.length == 3 ? [0, 1, 2, 3, 4, 5, 6, 7].map(k => [q[0] + q[2] * Math.cos(k * Math.PI / 4), q[1] + q[2] * Math.sin(k * Math.PI / 4)]) : [[q[0], q[1]], [q[0] + q[2], q[1]], [q[0] + q[2], q[1] + q[3]], [q[0], q[1] + q[3]]];
    const [b, v = b] = [].concat(i.bevel ?? 0); ask(n(v, 0, (over(i.high) ? i.high : 0) / 2) && n(b, 0, Math.min(...i.size || [FAR]) / 2.1), `${at}bevel must be at most half of the height, and less than half of a side. It is one number, or [to the side, up]`); ask(i.taper === undefined || n(i.taper, .05, 3), `${at}taper must be how large the top is, for example 0.9`); for (const k of ['inset', 'smooth']) ask([undefined, true, false].includes(i[k]), `${at}${k} must be true or false`); ask(i.r === undefined || size && n(i.r, 0, least / 2), `${at}r must be at most half of the smaller side, and only with size`);
    ask(i.holes === undefined || isL(i.holes, 200) && i.holes.every(q => (nums(q, 3) && q[2] > 0 || nums(q, 4) && q[2] > 0 && q[3] > 0 || points(q) && !crosses(q)) && corners(q).every(p => isIn(p, l))), `${at}each of the holes must be [x, y, radius], [x, y, width, depth] or a list of points, and lie inside the plate`);
  }
  if (i.is == 'box') { ask(i.bevel === undefined || n(i.bevel, 0, least / 2.1), `${at}bevel must be less than half of the smallest side`); ask(i.r === undefined || n(i.r, 0, Math.min(i.size[0], i.size[1]) / 2), `${at}r must be at most half of the smaller side`); }
  if (i.is == 'round') { ask(points(i.line, 2) && i.line.every(p => p[0] >= 0) && i.line.some(p => p[0] > 0), `${at}line must be 2 or more points [radius, height], such as [[3, 0], [3, 5], [0, 5]]`); ask(i.to === undefined || ['up', 'front', 'back', 'left', 'right'].includes(i.to), `${at}to must be up, front, back, left or right`); }
  ask(i.sweep === undefined || nums(i.sweep, 2) && n(i.sweep[0], -360, 360) && n(i.sweep[1], 1, 360), `${at}sweep must be [first degree, how many degrees], such as [0, 90] for a quarter`);
  if (i.is == 'print') ask(i.holes === undefined || isL(i.holes, 200) && i.holes.every(q => nums(q, 3) && q[2] > 0), `${at}each of the holes must be [x, y, radius]`) && ask([undefined, true, false].includes(i.lit), `${at}lit must be true or false`) && ask(i.along === undefined || i.bent !== undefined && ['x', 'y'].includes(i.along), `${at}along must be x or y, and only with bent: the direction of the round thing`) && ask(i.bent === undefined || n(i.bent, i.size[i.along == 'y' ? 0 : 1] / 6.3, MOST.mm), `${at}bent must be the radius of the round thing that it goes around, and the print can go around it only once`);
  if (i.is == 'rod') { ask(over(i.r) && (i.r2 === undefined || n(i.r2, 0, MOST.mm)), `${at}r must be the radius in mm, and r2 the radius at the top`); ask(over(i.high), `${at}high must be the height in mm`); ask(i.hole === undefined || n(i.hole, .01, i.r - .01), `${at}hole must be a radius smaller than r`); ask(i.sides === undefined || Number.isInteger(i.sides) && n(i.sides, 3, 64), `${at}sides must be 3 to 64`); ask([undefined, true, false].includes(i.open), `${at}open must be true or false`); }
  if (i.is == 'sheet') ask(i.size ? nums(i.size, 2) && i.size.every(over) && i.r === undefined : over(i.r), `${at}give size, [width, depth], or r, the radius`);
  if (i.is == 'ball') { ask([undefined, true, false].includes(i.half), `${at}half must be true or false`); ask(i.square === undefined || n(i.square, .1, 1), `${at}square must be 0.1 to 1. A small number makes it more like a box`); }
  if (i.is == 'ring') { ask(over(i.r) && over(i.thick) && i.thick < 2 * i.r, `${at}r must be the radius of the ring, and thick the thickness of its wire`); ask(i.long === undefined || n(i.long, 1, 360), `${at}long must be how many degrees of the ring are there`); }
  if (i.is == 'tube') { ask(isL(i.line, 150, 2) && i.line.every(p => nums(p, 3)), `${at}line must be 2 to 150 points [x, y, z]`); ask(over(i.r), `${at}r must be the radius in mm`); ask(i.bend === undefined || n(i.bend, 0, 50), `${at}bend must be the radius of its corners in mm`); ask([undefined, true, false].includes(i.soft), `${at}soft must be true or false`); }
  if (i.is == 'faces') ask(isL(i.points, MOST.points, 3) && i.points.every(p => nums(p, 3)) && isL(i.faces, 800) && i.faces.every(f => Array.isArray(f) && f.length > 2 && f.length < 9 && f.every(k => Number.isInteger(k) && i.points[k])), `${at}points must be a list of [x, y, z], and faces a list of flat pieces. Each one names its corners by their number in points`);
  if (i.is == 'faces') ask([undefined, true, false].includes(i.smooth), `${at}smooth must be true or false`);
  if (i.is == 'body') {
    ask(isL(i.line, 60, 2) && i.line.every(p => nums(p, 5) && p[3] > 0 && p[4] > 0) && i.line.every((p, k) => !k || Math.hypot(p[0] - i.line[k - 1][0], p[1] - i.line[k - 1][1], p[2] - i.line[k - 1][2]) > .05), `${at}line must be 2 to 60 points [x, y, z, width, height] in mm, each at another place`);
    ask(i.square === undefined || n(i.square, .1, 1), `${at}square must be 0.1 to 1. A small number makes it more like a box`); ask([undefined, true, false].includes(i.flat), `${at}flat must be true or false`);
  }
  if (i.is == 'coil') {
    const size = ask(over(i.r) && n(i.thick, .02, i.r / 2), `${at}r must be the radius of the whole winding, and thick the thickness of the wire or tape`) & ask(over(i.high), `${at}high must be how much of the reel the winding covers, in mm`) & ask(i.wide === undefined || n(i.wide, .1, over(i.high) ? i.high : 0), `${at}wide must be the width of a tape, and at most high. Leave it out for a round wire`);
    if (size) ask(i.high / (i.wide || i.thick) <= 200, `${at}it has more than 200 turns next to each other. Make thick larger`); ask(i.hole === undefined || n(i.hole, .01, i.r - (i.thick || 0)), `${at}hole must be the radius of the reel inside the winding`); ask([undefined, true, false].includes(i.woven) && !(i.woven && !i.wide), `${at}woven must be true or false, and only with wide`);
    if (i.end !== undefined && size) ask(isL(i.end, 40) && i.end.every(p => nums(p, 3)) && Math.hypot(i.end[0][0], i.end[0][1]) > i.r + i.thick / 2, `${at}end must be 1 to 40 points [x, y, z] from the middle of the reel. The first one lies outside the winding`);
  }
  if (i.is == 'rail') { ask(over(i.long), `${at}long must be a length in mm`); ask(i.along === undefined || ['x', 'y'].includes(i.along), `${at}along must be x or y`); if (outline(i.line, 'line')) ask(i.holes === undefined || isL(i.holes, 20) && i.holes.every(h => points(h) && !crosses(h) && h.every(p => isIn(p, i.line))), `${at}each of the holes must be a list of points inside line`); }
  if (i.is == 'pad' || i.is == 'joint') { ask(n(i.r, .05, 20), `${at}r must be the radius in mm`); ask(i.hole === undefined || n(i.hole, .01, i.r - .01), `${at}hole must be a radius smaller than r`); }
  if (i.is == 'pin') { ask(n(i.long, 1, 100), `${at}long must be 1 to 100 mm`); ask([undefined, 'up', 'down'].includes(i.to), `${at}to must be up or down`); ask([undefined, true, false].includes(i.base), `${at}base must be true or false`); }
  if (i.is == 'socket') { ask(Number.isInteger(i.n) && n(i.n, 1, 60), `${at}n must be the number of openings, 1 to 60`); ask(n(i.high, 6, 30), `${at}high must be 6 to 30 mm`); }
  if (i.is == 'chip') ask(Number.isInteger(i.legs) && n(i.legs, 1, 60), `${at}legs must be the number of legs on each side, 1 to 60`);
  if (i.is == 'print' && ask(isL(i.marks, MOST.marks), `${at}marks must be a list with 1 to ${MOST.marks} marks`)) i.marks.forEach((m, k) => {
    if (!ask(Array.isArray(m) && Object.hasOwn(MARKS, m[0]), `${at}marks ${k}: it must start with one of: ${Object.keys(MARKS).join(', ')}`)) return;
    const [, say, good] = MARKS[m[0]]; ask(m.length <= say.split(', ').length + 1 && good(m.slice(1)), `${at}marks ${k}: write ["${m[0]}", ${say}]`); if (m[0] == 'text' && isT(m[1], 40)) ask(canPrint(m[1]), `${at}marks ${k}: these letters have no sign for a character in “${m[1]}”. Use words`); else if (['words', 'around'].includes(m[0]) && isT(m[1], 90)) ask(!unknown(m[1]).length, `${at}marks ${k}: no font has the sign “${unknown(m[1]).join(' ')}”. Draw it with path`);
  });
  ask(!flat || i.is != 'print' || spots(i).length < 13, `${at}a print can stand at 12 places at most`);
}

// A ready-made model: its name and its sizes
const FROM = d => isO(d) && isT(d.title, 40) && isT(d.text) && Object.keys(d).length == 2;
const RULE = { mm: ([a, b]) => [v => n(v, a, b), `a number from ${a} to ${b}, in mm`], whole: ([a, b]) => [v => Number.isInteger(v) && n(v, a, b), `a whole number from ${a} to ${b}`], text: m => [v => isT(v, m), `text with at most ${m} characters`], one: l => [v => l.includes(v), `one of: ${l.join(', ')}`],
  color: () => [v => typeof v == 'string' && HEX.test(v), 'a color such as #1b1c1e'], yes: () => [v => v === true, 'true, or not there'], ohm: () => [v => v === 0 || n(v, 1, 1e7), 'its size in ohms, or 0'], size: () => [v => nums(v, 3) && v.every(q => n(q, 1, 200)), '[length, width, thickness] in mm'] };
function wrongReady(ask, d) {
  if (!ask(typeof d.ready == 'string' && Object.hasOwn(READY, d.ready), `ready must be one of: ${Object.keys(READY).join(', ')}`)) return ask.bad;
  const { needs, can = {} } = READY[d.ready], all = { ...needs, ...can }; ask.only(d, ['ready', 'from', ...Object.keys(all)]);
  for (const [k, rule] of Object.entries(all)) { const [[w, v]] = Object.entries(rule), [good, say] = RULE[w](v); ask(d[k] === undefined && !needs[k] || good(d[k]), `${k} must be ${say}`); }
  ask(d.from === undefined || FROM(d.from), 'from must say where the sizes come from: {"title": "From the shop page", "text": "What it gave."}'); return ask.bad;
}
export function wrongShape(id, d, pins = []) {
  const ask = asker(`${id}, model`); if (!ask(isO(d), 'it must be a set of named fields')) return ask.bad;
  if (d.ready !== undefined) return wrongReady(ask, d);
  ask.only(d, ['from', 'size', 'thick', 'view', 'unseen', 'two', 'face', 'pins', 'stuff', 'items', 'stand']);
  ask(isO(d.from) && isT(d.from.title, 40) && isT(d.from.text) && Object.keys(d.from).length == 2, 'from must say what you made it from: {"title": "From a photo and the maker’s sheet", "text": "What each of them gave, and what is an estimate."}. The title has at most 40 characters, and the text 330');
  ask(d.thick === undefined || n(d.thick, 0, 50), 'thick must be the thickness of the board in mm'); ask(d.view === undefined || nums(d.view, 2) && n(d.view[0], -180, 180) && n(d.view[1], 0, 90), 'view must be [turn, tilt] in degrees. Tilt 0 is from straight above, and 90 is from the side');
  ask(d.unseen === undefined || isL(d.unseen, 6) && d.unseen.every(s => SIDES.includes(s)), `unseen must be a list of the sides that no photo shows: ${SIDES.join(', ')}`);
  ask([undefined, true, false].includes(d.two), 'two must be true if the person can turn it over'); ask(d.face === undefined || SIDES.includes(d.face), `face must be the side that shows the most: ${SIDES.join(', ')}`);
  const made = isO(d.stuff) ? Object.keys(d.stuff) : [];
  ask(d.stuff === undefined || isO(d.stuff) && made.length <= MOST.stuff && made.every(k => /^[a-z][a-z0-9]{0,11}$/.test(k) && !MADE_OF.includes(k) && isO(d.stuff[k]) && Object.entries(d.stuff[k]).every(([w, v]) => Object.hasOwn(STUFF, w) && (w == 'color' ? solid(v) && v : w == 'both' ? [true, false].includes(v) : n(v, ...STUFF[w])))), `stuff must give your own materials, such as {"rubber": {"color": "#222222", "rough": 0.9}}. Each can have: ${Object.keys(STUFF).join(', ')}`);
  if (!ask(nums(d.size, 2) && d.size.every(over), `size must be [width, depth] of the whole part in mm, each at most ${MOST.mm}`) | !ask(isL(d.items, 1000), 'items must be a list of 1 to 1000 things')) return ask.bad;
  d.items.forEach((i, k) => wrongThing(ask, i, `items ${k}: `, 0, made)); if (ask.bad.length) return short(ask.bad);
  const s = d.stand; if (s !== undefined) { // How it stands in a project. 0, 0, 0 is where its first leg goes into the hole
    if (!ask(isO(s) && Object.keys(s).join() == 'items' && isL(s.items, 400), 'stand must be {"items": [...]}, the things that show how it stands in a project. {"is": "self"} is the whole model')) return ask.bad;
    s.items.forEach((i, k) => { wrongThing(ask, i, `stand ${k}: `, 0, made); ask(!isO(i) || i.side === undefined, `stand ${k}: leave side out`); }); if (ask.bad.length) return short(ask.bad);
    ask(laid(d, s.items).reduce((a, o) => a + o.at.length, 0) <= MOST.things, `stand has more than ${MOST.things} things`);
  }
  const things = laid(d), count = things.reduce((a, o) => a + o.at.length, 0); if (!ask(count <= MOST.things, `it has ${count} things, and ${MOST.things} fit. Leave out what nobody can see`)) return ask.bad;
  ask(things.some(o => !['print', 'pad', 'sheet'].includes(o.i.is)), 'it needs at least one thing with a height, such as a plate or a box');
  const [w, h] = d.size, [x1, y1, z1, x2, y2, z2] = outer(d), f = v => +v.toFixed(1);
  ask(x1 >= -1 && y1 >= -1 && x2 <= w + 1 && y2 <= h + 1, `the things go from x ${f(x1)} to ${f(x2)} and from y ${f(y1)} to ${f(y2)}, but size says 0 to ${w} and 0 to ${h}. Size is the whole part, with each socket and pin that stands out`);
  ask(x1 <= 1 && y1 <= 1 && x2 >= w - 1 && y2 >= h - 1, `size is ${w} × ${h} mm, but the things are only from x ${f(x1)} to ${f(x2)} and from y ${f(y1)} to ${f(y2)}`);
  ask(z2 - z1 <= MOST.high, `it is ${f(z2 - z1)} mm high, and ${MOST.high} fit`);
  // The names of the pins stand at these places, so a wrong one could break a part
  const l = d.pins || []; if (!ask(d.pins === undefined || isL(d.pins, 100, 0) && l.every(isO), 'pins must be a list')) return ask.bad;
  ask(l.length == pins.length, `it has ${l.length} pins, and the part record has ${pins.length}. Give one place for each pin of the record, in the same order`);
  l.forEach((p, k) => {
    const at = `pins ${k}: `; ask.only(p, ['name', 'at', 'kind', 'side'], at); if (pins[k]) ask(p.name == pins[k].name, `${at}the name is ${p.name}, but this pin of the record is ${pins[k].name}`);
    ask(KINDS.includes(p.kind), `${at}kind must be pow (power), gnd (ground), sig (signal) or oth (anything else)`); ask(AT.includes(p.side), `${at}side says where its name stands: l (left), r (right), t (above) or b (below)`);
    if (ask(nums(p.at, 3), `${at}at must be [x, y, z] in mm`)) { ask(p.at[0] >= 0 && p.at[0] <= w && p.at[1] >= 0 && p.at[1] <= h && p.at[2] >= z1 - 1 && p.at[2] <= z2 + 1, `${at}${p.name} is not on the part`); const j = l.findIndex((q, m) => m < k && nums(q.at, 3) && Math.hypot(...q.at.map((v, a) => v - p.at[a])) < .3); ask(j < 0, `${at}${p.name} is at the same place as ${l[j]?.name}`); }
  });
  return short(ask.bad);
}
const short = l => l.length > 12 ? [...l.slice(0, 12), `and ${l.length - 12} more`] : l;
