// Checks the field fit of a part record: where its legs are, what it can take, and the words for its steps. Each message says what to change.
import { P } from '../static/js/engine/core.js';
import { FIT, PLUGS, fitOf, padsFor, kindOf, voltsOf, seatsOf } from '../static/js/engine/fit.js';
import { LEG, NET, asker, isL, isN, isO, isT } from './asker.js';

const FIELDS = ['amps', 'like', 'ohm', 'watt', 'job', 'me', 'legs', 'row', 'free', 'say', 'body', 'tall', 'flat', 'turns', 'hand', 'finger', 'clear', 'hello', 'printed', 'volts', 'needs', 'io', 'hears', 'sends', 'gives', 'both', 'ways', 'put', 'test', 'why', 'checks', 'help', 'open', 'board', 'screen', 'beside', 'contact', 'holder', 'solder'];
const CONTACTS = ['pin', 'socket', 'pad', 'lead'];
const PIN = /^[\w.~+-]{1,10}$/, nums = (l, n, a = -300, b = 300) => Array.isArray(l) && l.length == n && l.every(v => isN(v, a, b)), one = v => [undefined, 1, true].includes(v);
const LOOSE = ['at', 'size', 'pins', 'high', 'room', 'slide'];

function kit(ask, id, names) { // The questions that a breadboard and a board for solder share. names: the legs
  const leg = n => names.includes(n), rows = (P[id]?.src || []).map((s, i) => s.url ? i : -1), many = l => names.length ? names.join(', ') : 'none';
  return {
    leg, list: (l, k) => ask(l === undefined || Array.isArray(l) && l.every(leg), `${k} must be a list of legs: ${many()}`),
    say: (v, k) => ask(v === undefined || isO(v) && Object.entries(v).every(([n, w]) => leg(n) && isT(w, 24)), `${k} must name legs, for example { "plus": "long leg" }`),
    src: (v, k) => ask(v === undefined || v === '' || [v].flat().every(i => rows.includes(i)), `${k} must be the number of a row in src of this part, with an address. The first row is 0`),
    ways: (l, more, k = 'ways') => { if (ask(l === undefined || Array.isArray(l) && l.every(isO), `${k} must be a list`)) for (const w of l || []) { ask.only(w, ['from', 'to', 'ohm', 'v', 'max', 'ma', 'one', 'press', 'gate', 'gain', 'vgs', 'sense', 'coil', 'diode', 'watt', ...more], `${k}: `); ask(w.coil === undefined || [0, 1].includes(w.coil) && w.ma, `${k}: coil must be 1 or 0, and it goes with ma`); ask(w.diode === undefined || w.diode === 1 && w.one && w.v, `${k}: diode must be 1, and it goes with one and v`); ask(w.gain === undefined || w.gate && w.v && isN(w.gain, 1, 10000), `${k}: gain must be the least current gain (1 to 10000) on a gate way with v`); ask(w.vgs === undefined || w.gate && !w.v && isN(w.vgs, .5, 30), `${k}: vgs must be the gate volts (0.5 to 30) on a MOSFET gate way without v`); ask(leg(w.from) && leg(w.to), `${k}: from and to must be legs`); for (const q of ['ohm', 'v']) ask(w[q] === undefined || isN(w[q], 0, 1e7), `${k}: ${q} must be a number`); for (const q of ['max', 'ma', 'cap', 'watt']) ask(w[q] === undefined || isN(w[q], 0, 1e7) && w[q] > 0, `${k}: ${q} must be a number above 0`); ask(w.at === undefined || isT(w.at, 30), `${k}: at must name a position, such as "one end"`); } },
    test: (t, two, k = 'test') => { if (t !== undefined && ask(isO(t), `${k} must be a set of named fields`)) { ask.only(t, ['t', 'legs', 'b', 'res', 'ohms'], `${k}: `); ask(isT(t.t, 40) && isT(t.b) && (two ? Array.isArray(t.legs) && t.legs.length == 2 && t.legs.every(leg) : t.legs === undefined) && t.res, `${k} needs t, b, ${two ? 'two legs, ' : ''}and res`); ask.results(t.res, `${k}: `); } },
  };
}
const bodyOk = (ask, b, k = 'body') => ask(Array.isArray(b) && b.length && b.length <= 6 && b.every(o => isO(o) && ('w' in o ? isN(o.x, -80, 80) && isN(o.y, -60, 60) && isN(o.w, .5, 90) && isN(o.h, .5, 70) : Array.isArray(o.a) && Array.isArray(o.b) && [...o.a, ...o.b].length == 4 && [...o.a, ...o.b].every(v => isN(v, -80, 80)) && isN(o.r, .2, 30))), `${k} must be a list of { x, y, w, h } or { a: [x, y], b: [x, y], r } in millimeters from the first leg. One hole is 2.54 mm`);
const legsOk = (ask, l, k, n) => { // n: a leg can stand at "n", a place that the layout chooses
  const names = Array.isArray(l) ? l.map(q => q?.[0]) : [];
  return ask(Array.isArray(l) && l.length && l.length <= 60 && l.every(q => Array.isArray(q) && q.length == 3 && LEG.test(q[0]) && (Number.isInteger(q[1]) || n && q[1] == 'n') && Number.isInteger(q[2]) && !(Math.abs(q[1]) >= 30) && Math.abs(q[2]) < 16) && new Set(names).size == names.length, `${k} must be a list of [name, x, y]. x (up to 29) and y (up to 15) are whole holes from the first leg, so a long row goes along x. A name has letters, numbers or _`)
    && ask(l.some(q => q[1] == 0 && q[2] == 0), `${k}: one leg must be at 0, 0`) & ask(new Set(l.map(q => q[1] + ',' + q[2])).size == names.length, `${k}: two legs are in the same hole`);
};
function looseBoard(ask, b, k, more) { // A board that lies next to the breadboard. All places are in mm from its corner at the back on the left
  if (!ask(isO(b), `${k} must be a set of named fields`)) return false;
  ask.only(b, [...LOOSE, ...more], `${k}: `); const size = nums(b.size, 2, 1, 200), names = isO(b.pins) ? Object.keys(b.pins) : [];
  ask(nums(b.at, 2), `${k}: at must be [x, y], its place next to the breadboard in mm. The breadboard is 84 × 54, and its corner at the back on the left is 0, 0`); ask(size, `${k}: size must be [width, depth] in mm`);
  ask(names.length > 1 && names.length <= 80 && names.every(n => PIN.test(n) && nums(b.pins[n], 2)) && (!size || names.every(n => isN(b.pins[n][0], -3, b.size[0] + 3) && isN(b.pins[n][1], -3, b.size[1] + 3))), `${k}: pins must give the place of each pin on the board in mm: { "GND": [28.1, 2.5] }`);
  ask(nums(b.high, 2, -50, 100), `${k}: high must be two heights in mm: the top of the board above the desk, and the end of a wire above that`); ask(nums(b.room, 4, 0, 100), `${k}: room must be the free space around it in mm: left, back, right, front`); ask(nums(b.slide, 4), `${k}: slide must say how far it can move on the desk in mm: left, right, back, front, such as [-40, 0, -60, 20]`);
  return !ask.bad.length;
}
export function wrongFit(id, own) {
  const ask = asker(`fit of ${id}`);
  if (!ask(isO(own), 'it must be a set of named fields')) return ask.bad;
  if (own.amps !== undefined) { ask(isN(own.amps, .01, 100), 'amps must be how many A the wire can take, such as 0.8, from the page of its maker'); ask(Object.keys(own).length == 1, 'with amps, use no other field. A wire has no legs in a plan'); ask(P[id]?.type == 'Wires and sockets', 'amps is only for a part of the kind Wires and sockets'); return ask.bad; }
  ask.only(own, FIELDS);
  if (own.like !== undefined && !ask(own.like != id && P[own.like]?.fit && !P[own.like].fit.like, 'like must be the id of another part whose fit is complete. It copies that fit, and the other fields here replace its fields')) return ask.bad;
  ask(own.watt === undefined || own.ohm, 'watt goes with ohm');
  if (own.ohm !== undefined) { ask(isN(own.ohm, 1, 1e7), 'ohm must be a number from 1 to 10000000'); ask(own.watt === undefined || isN(own.watt, .01, 50), 'watt must be how many W the resistor can take, such as 0.25, from the page of its maker or shop'); ask(Object.keys(own).every(k => ['ohm', 'watt', 'checks', 'help'].includes(k)), 'with ohm, use only watt, checks and help. Pinbin knows the rest of a resistor'); }
  ask([own.board, own.screen, own.beside].filter(Boolean).length < 2, 'a part can be a main board, a screen or a part beside the breadboard. Use only one of board, screen and beside');
  if (own.beside !== undefined) besideOk(ask, own.beside, own);
  if (ask.bad.length) return ask.bad;
  const f = fitOf(own, id), loose = own.board || own.screen || own.beside, plain = !own.ohm && (!loose || own.board && own.legs !== undefined) && (own.legs !== undefined || own.like !== undefined || !own.solder), names = Array.isArray(f.legs) ? f.legs.map(l => l?.[0]) : f.pin ? Object.keys(f.pin) : Array.isArray(own.solder?.legs) ? own.solder.legs.map(l => l?.[0]) : [], q = kit(ask, id, names);
  const stands = own.board && own.legs !== undefined; // A main board with pins that go into a breadboard
  if (own.board && !stands && !mainBoard(ask, own.board, q, Object.keys(own.board.pins || {}))) return ask.bad;
  if (own.screen && !screen(ask, own.screen)) return ask.bad;
  if (plain) {
    if (!legsOk(ask, f.legs, 'legs')) return ask.bad;
    bodyOk(ask, f.body);
    if (stands && (ask.bad.length || !mainBoard(ask, own.board, q, names, own))) return ask.bad;
    ask(!stands || seatsOf(f).some(s => s[1].size), 'legs: this board cannot stand in a breadboard, because no pin would keep a free hole for a wire. Its two rows of pins must be 3 to 10 holes apart, and its body must not cover the next hole');
    ask(f.legs.length < 3 || !f.row || f.put, 'a part with three or more plain legs needs put. Say which way around it goes, for example with {flat}');
  }
  if (plain || loose) { ask(isT(f.job, 24), 'job must be one or two words, for example Sensor'); ask(isT(f.me, 40) && f.me.startsWith('the '), 'me must name it in a sentence, for example "the distance sensor"'); }
  ask(f.turns === undefined || Array.isArray(f.turns) && f.turns.length && f.turns.every(t => [0, 1, 2, 3].includes(t)), 'turns must be a list of quarter turns from 0 to 3');
  for (const k of ['row', 'free', 'gives', 'both']) q.list(f[k], k);
  q.say(f.say, 'say'); ask(f.why === undefined || isO(f.why) && Object.entries(f.why).every(([k, v]) => q.leg(k) && isT(v)), 'why must give a sentence for a leg');
  ask(f.flat === undefined || Array.isArray(f.flat) && f.flat.length == 2 && f.flat.every(Number.isInteger) && Math.abs(f.flat[0]) + Math.abs(f.flat[1]) == 1, 'flat must be the direction of the flat side: [0, 1] is toward the person, and [0, -1] is away');
  ask([undefined, true, false].includes(f.printed), 'printed must be true or false'); ask(one(f.hand) && one(f.hello), 'hand and hello must be true, or not there');
  for (const [k, a, b] of [['tall', .5, 60], ['finger', 0, 20], ['clear', 0, 20], ['io', 1, 24], ['hears', .1, 24], ['sends', .1, 24], ['needs', 1, 24]]) ask(f[k] === undefined || isN(f[k], a, b), `${k} must be a number from ${a} to ${b}`);
  if (f.mark != 'U') ask(f.volts === undefined || nums(f.volts, 2, 1, 60) && f.volts[0] <= f.volts[1], 'volts must be [lowest, highest], from the maker’s sheet');
  for (const k of ['put', 'open']) ask(f[k] === undefined || isT(f[k]), `${k} must be text with at most 330 characters`);
  q.ways(f.ways, ['cap']); q.test(f.test, 1);
  if (ask(own.checks === undefined || Array.isArray(own.checks) && own.checks.every(c => Array.isArray(c) && ['check', 'none'].includes(c[0]) && isT(c[1], 60) && isT(c[2]) && (c.length < 5 || c.length == 5 && c[4] == 'switch')), 'checks must be a list of ["check" or "none", title, text, row in src]')) for (const c of own.checks || []) q.src(c[3], `checks, “${c[1]}”: the last value`);
  ask(f.help === undefined || Array.isArray(f.help) && f.help.every(h => Array.isArray(h) && isT(h[0], 70) && isT(h[1], 420) && (h.length < 3 || ['usb', 'only'].includes(h[2]))), 'help must be a list of [problem, what to do]. A third value "usb" shows the USB cable too, and "only" leaves out the wires');
  ask(own.contact === undefined || CONTACTS.includes(own.contact), `contact must be one of: ${CONTACTS.join(', ')}`);
  if (own.holder !== undefined) holderOk(ask, own.holder, q, 'holder: ');
  if (own.solder !== undefined) wrongPads(ask, id, own);
  if (!ask.bad.length) {
    padsFor(id, own, f);
    if (ask(!f.conflict, f.conflict) && (f.legs || f.mark)) FIT[id] = f;
  }
  return ask.bad;
}

const BOARD = ['same', 'hubs', 'volts', 'most', 'spare', 'self', 'bus', 'num', 'pinMax', 'all', 'groups', 'can', 'near', 'usb', 'socket', 'cable', 'light', 'again', 'off', 'start'];
function mainBoard(ask, b, q, pins, own) { // own: the fit of a board that stands in the breadboard. Its legs say where its pins are
  const at = 'board: ', list = l => isL(l, 40) && l.every(p => pins.includes(p)), JOBS = ['any', 'notice', 'dim', 'measure'];
  if (!own && !looseBoard(ask, b, 'board', BOARD)) return false;
  if (own) { if (!ask(isO(b), 'board must be a set of named fields')) return false; const no = LOOSE.filter(k => b[k] !== undefined); ask(!no.length, `${at}leave out ${no.join(', ')}. The fields legs and body of this fit say where its pins are`); ask.only(b, [...LOOSE, ...BOARD], at); }
  ask(isN(b.volts, 1, 24), at + 'volts must be how many volts its signal pins give, such as 3.3 or 5, from the maker’s page');
  const hubs = isO(b.hubs) ? Object.keys(b.hubs) : [], pows = hubs.filter(n => kindOf(n) == 'pow'), good = hubs.length > 1 && list(b.hubs.GND) && pows.length == hubs.length - 1 && pows.length < 4 && hubs.every(n => list(b.hubs[n]));
  if (ask(good, at + 'hubs must list the pins for ground and for each power that the board gives, with its volts as the name: { "GND": ["GND"], "5V": ["5V"], "3V3": ["3V3"] }')) {
    ask(pows.some(n => voltsOf(n) == b.volts), `${at}one power in hubs must have the volts of the signal pins, such as 3V3 for 3.3 V`);
    const all = hubs.flatMap(n => b.hubs[n]); ask(new Set(all).size == all.length, at + 'hubs: a pin is in two lists');
    ask(b.most !== undefined || pows.every(n => voltsOf(n) <= b.volts), at + 'most must be the most volts that a signal pin can take, from the sheet of its chip, because this board also gives more volts');
    if (ask(b.spare === undefined || isO(b.spare) && Object.entries(b.spare).every(([n, v]) => pows.includes(n) && isN(v, 1, 5000)), at + 'spare must be how many mA a power pin has left for other parts: { "3V3": 300 }')) { const no = pows.filter(n => voltsOf(n) != 5 && !b.spare?.[n]); ask(!no.length, `${at}spare must also say how many mA ${no.join(' and ')} has left for other parts, from the maker’s page`); }
  }
  ask(b.most === undefined || isN(b.most, b.volts, 60), at + 'most must be the most volts that a signal pin can take. It is not lower than volts'); ask(b.self === undefined || isN(b.self, 1, 450), at + 'self must be the most mA that the board needs for itself, from the maker’s page');
  const can = ask(isO(b.can) && Object.keys(b.can).every(k => JOBS.includes(k)) && JOBS.every(k => list(b.can[k])), at + 'can must list pins for four jobs: any (on and off), notice (attachInterrupt), dim (analogWrite) and measure (analogRead). Take them from the maker’s page');
  const bus = ask(b.bus === undefined || isO(b.bus) && Object.entries(b.bus).every(([n, p]) => NET.test(n) && !kindOf(n) && pins.includes(p)), at + 'bus must say which pin a connection with a fixed name uses: { "SDA": "D21", "SCL": "D22" }');
  if (can && good) { const power = hubs.flatMap(n => b.hubs[n]), no = [...new Set([...JOBS.flatMap(k => b.can[k]), ...bus ? Object.values(b.bus || {}) : []])]; ask(!no.some(p => power.includes(p)), at + 'can and bus must not name a pin for power or ground');
    if (ask(b.num === undefined || isO(b.num) && Object.entries(b.num).every(([p, n]) => pins.includes(p) && Number.isInteger(n) && isN(n, 0, 200)), at + 'num must be the number of a pin in the program: { "D21": 21 }')) { const none = no.filter(p => !/^A?\d+$/.test(p) && b.num?.[p] === undefined); ask(!own || !none.length, `${at}num must also give the number in the program for ${none.slice(0, 12).join(', ')}`); } }
  ask(b.same === undefined || isL(b.same, 20, 0) && b.same.every(l => list(l) && l.length > 1), at + 'same must be a list of pins that are one contact, such as [["SDA", "A4"]]. The first name is the name of the connection');
  ask(isN(b.pinMax, 1, 500), at + 'pinMax must be how many mA one pin can give for a long time'); ask(b.all === undefined || isN(b.all, 1, 5000), at + 'all must be how many mA all pins together can give');
  ask(b.groups === undefined || isL(b.groups, 20) && b.groups.every(g => isO(g) && Object.keys(g).every(k => ['pins', 'out', 'in'].includes(k)) && isL(g.pins, 40) && g.pins.every(p => pins.includes(p)) && (g.out !== undefined || g.in !== undefined) && (g.out === undefined || isN(g.out, 1, 5000)) && (g.in === undefined || isN(g.in, 1, 5000))), at + 'groups must be a list of { "pins": […], "out": mA, "in": mA } with valid pin names and at least out or in');
  ask(b.near === undefined || isO(b.near) && Object.entries(b.near).every(([k, v]) => pins.includes(k) && isT(v, 40)), at + 'near must say what is next to a pin that is hard to find: { "GND": "next to 13" }');
  ask(nums(b.usb, 3), at + (own ? 'usb must be the middle of its USB socket in mm from the first leg: [x, y, height above the board]' : 'usb must be the place of its USB socket in mm: [x, y, height above the board]')); ask(b.socket === undefined && !own || Object.hasOwn(PLUGS, b.socket), at + `socket must be the kind of its USB socket: ${Object.keys(PLUGS).join(', ')}. Look at a photo of the board or at the page of the maker`); ask(b.cable === undefined ? !b.socket || b.socket == 'B' : isT(b.cable, 20), at + 'cable must be the id of the part record of its USB cable. Only a board with the square socket B can leave it out'); ask(b.light === undefined || isT(b.light, 20), at + 'light must be the name of the light that is on when it has power, such as ON. Leave it out if the board has none'); ask(isT(b.again, 200), at + 'again must say how the person starts the program again'); ask(b.off === undefined || isT(b.off, 200), at + 'off must be one more thing to do when everything is unplugged');
  ask(isL(b.start, 6) && b.start.every(s => isO(s) && Object.keys(s).every(k => ['t', 'b', 'url', 'copy'].includes(k)) && isT(s.t, 40) && isT(s.b) && one(s.copy) && (s.url === undefined || isL(s.url, 2, 2) && /^https:\/\/\S+$/.test(s.url[0]) && isT(s.url[1], 30))), at + 'start must be the steps that send the program: [{ "t": title, "b": text, "url": [address, words on the button], "copy": true for the button that copies the program }]');
  return !ask.bad.length;
}
function besideOk(ask, s, own) { // A part on its own wires. Without at, room and slide, Pinbin finds the place
  const at = 'beside: '; if (!looseBoard(ask, isO(s) ? { at: [0, 0], room: [0, 0, 0, 0], slide: [0, 0, 0, 0], ...s } : s, 'beside', ['wire'])) return;
  ask(Object.keys(s.pins).every(n => LEG.test(n)), at + 'the name of a pin has letters, numbers or _, at most 10');
  ask([undefined, 'mf', 'mm'].includes(s.wire), at + 'wire must be "mf" if the part has pins, or "mm" if it has a plug with holes');
  ask(own.legs === undefined && own.body === undefined && own.like === undefined, 'with beside, leave out legs, body and like. The part does not stand in the breadboard');
}
function screen(ask, s) {
  if (!looseBoard(ask, s, 'screen', ['sight', 'shows'])) return false;
  const at = 'screen: ', w = s.shows; ask(Object.keys(s.pins).every(n => LEG.test(n)), at + 'the name of a pin has letters, numbers or _, at most 10'); ask(s.sight === undefined || nums(s.sight, 4), at + 'sight must be the strip in front of it that must stay free, so that a person can read it: [x, y, width, depth] in mm');
  if (w !== undefined && ask(isO(w), at + 'shows must be a set of named fields')) {
    ask.only(w, ['at', 'size', 'cols', 'rows', 'first', 'step', 'glow'], at + 'shows: '); const good = nums(w.at, 3) && nums(w.size, 2, 1) && nums(w.first, 2, 0) && nums(w.step, 2, .5) && Number.isInteger(w.cols) && isN(w.cols, 1, 40) && Number.isInteger(w.rows) && isN(w.rows, 1, 8);
    ask(good, at + 'shows needs at [x, y, height], size [width, depth], cols and rows (how many letters), first [x, y] (the first letter), and step [x, y] (from one letter to the next), all in mm'); ask(!good || w.first[0] + (w.cols - 1) * w.step[0] + 2.95 <= w.size[0] && w.first[1] + (w.rows - 1) * w.step[1] + 5.55 <= w.size[1], at + 'shows: the last letter is outside of the light part. A letter is 3 mm wide and 5.6 mm high');
    ask(isL(w.glow, 3) && w.glow.every(c => /^#[0-9a-f]{6}$/i.test(c)), at + 'shows: glow must be one to three colors, such as ["#3f6bff"]');
  }
  return !ask.bad.length;
}

function holderOk(ask, h, q, at) {
  if (!ask(isO(h), at + 'must be a set of named fields')) return;
  ask.only(h, ['volts', 'charge', 'chargeMa', 'src'], at);
  ask(h.volts === undefined || nums(h.volts, 2, .5, 30) && h.volts[0] <= h.volts[1], at + 'volts must be [lowest, highest], from the maker’s sheet');
  ask(h.charge === undefined || h.charge === false || isN(h.charge, 1, 30), at + 'charge must be false if it does not charge, or the volts where charging stops');
  ask(h.chargeMa === undefined || typeof h.charge == 'number' && isN(h.chargeMa, 1, 5000), at + 'chargeMa must be how many mA it charges with, from 1 to 5000, and goes with a charging voltage');
  q.src(h.src, at + 'src');
}

// ---- How it sits on a board that the person solders: the field solder
const SOLDER = ['me', 'board', 'tag', 'tags', 'say', 'plain', 'bends', 'ways', 'free', 'legs', 'body', 'flat', 'turns', 'spans', 'put', 'test', 'row', 'cutLoss', 'contact', 'holder', 'z', 'gets', 'over', 'ma', 'src', 'like', 'supply', 'gndPins', 'charge', 'chargeMa', 'pin', 'seat', 'power', 'chargeMax', 'recharge', 'corner', 'top', 'plug'];
function wrongPads(ask, id, own) {
  const s = own.solder; if (!ask(isO(s), 'solder must be a set of named fields')) return; ask.only(s, SOLDER, 'solder: ');
  const at = 'solder: ', b = s.board, names = Array.isArray(s.legs) ? s.legs.map(l => l?.[0]) : [], q = kit(ask, id, names);
  if (b !== undefined) { ask(isO(b) && Object.keys(b).every(k => ['cols', 'rows', 'size', 'most', 'posts'].includes(k)) && Number.isInteger(b.cols) && isN(b.cols, 2, 80) && Number.isInteger(b.rows) && isN(b.rows, 2, 80) && nums(b.size, 2, 5, 250) && isN(b.most, 1, 4) && isL(b.posts, 8, 0) && b.posts.every(p => nums(p, 3)), at + 'board needs cols and rows (its holes, 2.54 mm apart), size [width, depth] in mm, most (how many wires a point can have), and posts, the holes for screws: [x, y, free radius] in mm from its middle'); return; }
  ask(isT(s.me ?? own.me, 40) && (s.me ?? own.me).startsWith('the '), at + 'me must name it in a sentence, for example "the switch"');
  if (s.legs !== undefined && !legsOk(ask, s.legs, 'solder: legs', 1)) return;
  if (s.body !== undefined) bodyOk(ask, s.body, at + 'body');
  ask(s.flat === undefined || Array.isArray(s.flat) && s.flat.length == 2 && s.flat.every(Number.isInteger) && Math.abs(s.flat[0]) + Math.abs(s.flat[1]) == 1, at + 'flat must be the direction of the flat side: [0, 1] is toward the person, and [0, -1] is away');
  ask(s.turns === undefined || Array.isArray(s.turns) && s.turns.length && s.turns.every(t => [0, 1, 2, 3].includes(t)), at + 'turns must be a list of quarter turns from 0 to 3');
  ask(s.spans === undefined || s.legs?.some(l => l[1] == 'n') && isL(s.spans, 6) && s.spans.every(v => Number.isInteger(v) && isN(v, 1, 10)), at + 'spans must be a list of 1 to 6 hole counts (1 to 10), only for a part with a bendable leg "n"');
  ask(s.row === undefined || !s.legs && Number.isInteger(s.row) && isN(s.row, 2, 80), at + 'row must be how many holes a new row of sockets has, and then it has no legs of its own');
  ask(s.cutLoss === undefined || s.row && (s.cutLoss === 0 || s.cutLoss === 1), at + 'cutLoss must be 0 or 1, and only goes with row');
  ask(s.contact === undefined || CONTACTS.includes(s.contact), `${at}contact must be one of: ${CONTACTS.join(', ')}`);
  if (s.holder !== undefined) holderOk(ask, s.holder, q, at + 'holder: ');
  ask(s.tag === undefined || isT(s.tag, 20), at + 'tag must be its short name in the picture'); q.say(s.tags, at + 'tags'); q.say(s.say, at + 'say'); q.list(s.free, at + 'free');
  for (const k of ['plain', 'bends', 'seat', 'corner']) ask(one(s[k]), `${at}${k} must be true, or not there`); ask(!s.plain || names.length < 4, at + 'plain is only for a part with two or three legs'); ask(!s.legs || s.plain || s.seat || s.put || names.length > 3, at + 'put must say which leg goes into {at plus}, because its legs are not the same');
  ask(s.put === undefined || isT(s.put), at + 'put must be text with at most 330 characters'); q.ways(s.ways, ['cap', 'at'], at + 'ways'); q.test(s.test, 0, at + 'test'); ask(s.z === undefined || isN(s.z, 0, 9), at + 'z must be 0 to 9. A higher part covers a lower one in the picture');
  ask(s.gets === undefined || isL(s.gets, 4) && s.gets.every(g => Array.isArray(g) && g.length == 3 && q.leg(g[0]) && isN(g[1], .5, 30) && isN(g[2], g[1], 30)) && q.leg('GND') && isN(s.ma, 0, 5000) && s.ma > 0, at + 'gets must be [[leg, least volts, most volts]] from the maker’s sheet, with ma, how many mA it needs, and a leg GND');
  for (const k of ['src', 'like']) q.src(s[k], at + k);
  ask(s.over === undefined || s.gets && isN(s.over, 0, 30), at + 'over must be how many volts more than its power the signal legs can take, from the maker’s sheet, and it needs gets');
  ask(s.power === undefined || nums(s.power, 2, .5, 30) && s.power[0] < s.power[1], at + 'power must be the volts of the battery, [empty, full], from the maker’s sheet');
  ask([undefined, true, false].includes(s.recharge), at + 'recharge must be true or false'); ask(s.recharge === undefined || s.power, at + 'recharge goes with power');
  ask(s.chargeMax === undefined || isN(s.chargeMax, 1, 10000) && s.power && s.recharge !== false, at + 'chargeMax must be the most mA the battery can be charged with, from 1 to 10000, and it goes with power when rechargeable');
  ask(s.gndPins === undefined || s.supply && isL(s.gndPins, 40) && s.gndPins.includes('GND') && s.gndPins.every(n => q.leg(n) && !s.supply[n]), at + 'gndPins must name only ground pins of a main board, including GND');
  if (s.supply !== undefined) mainPads(ask, s, q, at); else for (const k of ['pin', 'charge', 'chargeMa']) ask(s[k] === undefined, `${at}${k} is only for a main board, and that needs supply`);
  ask(s.top === undefined || nums(s.top, 3), at + 'top must be where another thing sits on it: [x, y, height] in mm from the first leg'); const way = l => isL(l, 12) && l.every(p => nums(p, 3));
  ask(s.plug === undefined || isO(s.plug) && way(s.plug.from) && s.plug.from.length == 2 && isL(s.plug.via, 2, 2) && s.plug.via.every(way), at + 'plug must say where the red and the black wire of its battery cable start (from), and the points on their way (via), each as [x, height, y] in mm');
}
const NAMED = /^(\d+)V(\d*)$/; // 5V, 3V3
function mainPads(ask, s, q, at) { // The numbers of a main board. The checks of the electricity use them
  if (ask(isO(s.supply) && Object.keys(s.supply).length && Object.values(s.supply).every(isO) && q.leg('GND'), at + 'supply must name each pin that gives power, and the board needs a leg GND: { "3V3": { "volts": 3.3, "spare": 200, "src": 0 }, "5V": { "volts": 5, "usb": true } }')) for (const [n, v] of Object.entries(s.supply)) {
    const k = `${at}supply, ${n}: `, name = NAMED.exec(n); ask.only(v, ['volts', 'spare', 'usb', 'drop', 'boost', 'src'], k); ask(q.leg(n) && n != 'GND', k + 'it must be a leg of the board, and not GND'); ask(isN(v.volts, .5, 30), k + 'volts must be how many volts it gives');
    ask(!name || !isN(v.volts, .5, 30) || +`${name[1]}.${name[2]}` == v.volts, `${k}its name and volts do not say the same`); ask(v.spare === undefined || isN(v.spare, 1, 5000), k + 'spare must be how many mA it has left for other parts'); ask(one(v.usb), k + 'usb must be true, if the pin gives nothing without the USB cable'); ask(v.drop === undefined || isN(v.drop, 0, 10), k + 'drop must be how many volts the regulator loses, from 0 to 10'); ask(one(v.boost), k + 'boost must be true, if this supply can raise the volts above the battery'); q.src(v.src, k + 'src');
  }
  ask(s.charge === undefined || isN(s.charge, 1, 30), at + 'charge must be at how many volts the board stops to charge a battery, from the maker’s sheet'); ask(s.chargeMa === undefined || isN(s.chargeMa, 1, 5000), at + 'chargeMa must be how many mA the board charges a battery with, from 1 to 5000'); const p = s.pin;
  if (ask(isO(p), at + 'a main board needs pin, the numbers of its signal pins: { "volts": 3.3, "ma": 20, "most": 3.6, "low": 0.8, "high": 2.5, "reads": 2.9, "measure": ["A0"], "src": 0 }')) {
    ask.only(p, ['volts', 'ma', 'all', 'groups', 'most', 'low', 'high', 'reads', 'measure', 'num', 'src'], at + 'pin: '); q.src(p.src, at + 'pin: src'); ask(isN(p.ma, .1, 500), at + 'pin: ma must be how many mA one pin can give for a long time');
    ask(p.num === undefined || isO(p.num) && Object.entries(p.num).every(([k, n]) => q.leg(k) && Number.isInteger(n) && isN(n, 0, 200)), at + 'pin: num must be the number of a pin in the program: { "D21": 21 }');
    ask(p.all === undefined || isN(p.all, 1, 5000), at + 'pin: all must be how many mA all pins together can give or take');
    ask(p.groups === undefined || isL(p.groups, 20) && p.groups.every(g => isO(g) && Object.keys(g).every(k => ['pins', 'out', 'in'].includes(k)) && isL(g.pins, 40) && g.pins.every(q.leg) && (g.out !== undefined || g.in !== undefined) && (g.out === undefined || isN(g.out, 1, 5000)) && (g.in === undefined || isN(g.in, 1, 5000))), at + 'pin: groups must be a list of { "pins": […], "out": mA, "in": mA } with valid pin names and at least out or in');
    ask(isN(p.volts, .5, 30) && isN(p.most, p.volts, 60), at + 'pin: volts must be what a pin gives when it is on, and most must be the most volts that it can take, from the sheet of the chip'); ask(isN(p.low, .01, p.high) && p.low < p.high && isN(p.high, .01, p.volts), at + 'pin: low and high must be volts: a pin counts as off below low, and as on above high. Take them from the sheet of the chip');
    ask(isN(p.reads, .1, p.most) && isL(p.measure, 40, 0) && p.measure.every(q.leg), at + 'pin: reads must be the most volts that a pin can measure, and measure must list the pins that can');
  }
}
