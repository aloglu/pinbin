import { assignPins, bare, programPins } from './pins.js';
// From a project's data to everything on its page: wires, steps, checks, help, drawings and the program. No project is named here.
// The agent sends the parts, what connects to what, a program and a few words. The planner or a person adds a layout. The rest follows from the part records, as fit.js reads them.
import { BREADS, RIGHT, ROWY, TWO, breadWith, hole as holeOn, onRight } from './drawing.js';
import { DesignError, BLACK, BLUE, BROWN, GREEN, GRAY, ORANGE, P, PLAN, PURPLE, RED, WHITE, YEL, asBuilt, cap0, colorChecks, colorOf, slug, val } from './core.js';
import { srcKeys } from './sources.js';
import { APART, OFF, act, projectStep, feedNets, meterStep, place, stepTitle, withExtraSteps } from './steps.js';
import { SLEEVE, TOUCH, awayFrom, clashes } from './clearance.js';
import { applies, busFaults, POW_LEG, supplyFaults, MILD, projectWarnings, ASK, closeLight, dark, diodeNoMax, guardOf, howHot, mosLow, mosNoVgs, noDiode, openDiode, smallDiode, swapped, tooHot, transHot, transNoMax, transOver, transSwap, transWeak, warmHot, whichCoil, wireFlow } from './limits.js';
import { ENDLESS, choices, lit, solve, splitWays } from './solve.js';
import { FIT, QUARTER, ROW_AT, cableOf, faceOf, hasBands, highOf, kindOf, legsAt, plugAt, seatRows, shapesAt, voltSay, voltsOf, wideSeats } from './fit.js';
import { flatOf } from './project-drawing.js';

const stripOf = k => k[1] == '.' ? k : /^[tb][np]/.test(k) ? k.slice(0, 2) + (onRight(k) ? '*' : '') : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1);
const unionOf = () => { const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]); return { join: (a, b) => { up[f(a)] = f(b); }, root: f }; };
const SIGNAL = [BLUE, YEL, GREEN, WHITE, BROWN, ORANGE, PURPLE, GRAY], low0 = t => t[0].toLowerCase() + t.slice(1), listOf = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);

// Use the circuit to seed the search. A part with a fixed position on
// the desk needs its space before we arrange the movable parts beside it.
export function partOrder(data) {
  const key = o => JSON.stringify([FIT[o.part]?.auto ? 1 : 0, o.stage || 0, o.part,
    Object.entries(o.legs || {}).sort(([a], [b]) => a.localeCompare(b)), o.n, o.edge, o.board]);
  return Object.entries(data.with).map(([id, o]) => [id, key(o)])
    .sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0).map(([id]) => id);
}

// The position of an external part determines its letter in the plan.
// Never reorder a saved plan by a later version of the part records.
export function inOrder(data, order) {
  if (!order) return data;
  const ids = new Set([...order, ...Object.keys(data.with)]);
  return { ...data, with: Object.fromEntries([...ids].filter(id => Object.hasOwn(data.with, id)).map(id => [id, data.with[id]])) };
}

// The parts of a project, with their records. Two of the same part get a number.
export function castOf(data) {
  const l = Object.entries(data.with).map(([id, o]) => ({ stage: 0, ...o, id, f: FIT[o.part] || {} })), same = o => l.filter(q => q.part == o.part), no = o => same(o).length > 1 ? ' ' + (same(o).indexOf(o) + 1) : '';
  for (const o of l) { const p = P[o.part]; if (!p) throw Error('No record of ' + o.part); if (!o.f.legs) throw Error(`The record of ${o.part} does not say where its legs are`); o.p = p; o.job ||= (o.f.job || p.name) + no(o); o.name ||= p.name.split(',')[0] + no(o); if (!o.me) { const m = o.f.me || 'the ' + low0(p.name.split(',')[0]); o.me = no(o) ? m.replace(/^the /, '') + no(o) : m; } }
  // Different records can share a short name. A duplicate placement
  // title cannot have a saved mark because the planner refuses it.
  for (const o of l) if (!data.with[o.id].name && isRes(o) && l.some(q => q != o && slug(q.name) == slug(o.name))) {
    const name = o.name;
    for (const q of l) if (isRes(q) && !data.with[q.id].name && slug(q.name) == slug(name)) q.name = cap0(q.me.replace(/^the /, ''));
  }
  for (const o of l) if (!data.with[o.id].me && l.some(q => q.me == o.me && q.part != o.part)) o.mine = `the ${/^[A-Z][a-z]/.test(o.name) ? low0(o.name) : o.name}`; // Two parts of one kind, such as a red and a green LED: the name says which one
  const base = o => o.f.job || o.p.name; for (const o of l) if (data.with[o.id].name && !data.with[o.id].job && !isRes(o) && l.some(q => q.part != o.part && base(q) == base(o))) o.job = o.name; // Then the names of the wires use the name too. The number of a job counts only the same parts
  for (const o of l) if (o.mine && l.every(q => q == o || (q.mine || q.me) != o.mine)) o.me = o.mine;
  let x = 0; l.filter(o => o.f.mark && o.f.mark != 'U').forEach((o, i) => { // Each thing beside the breadboard has its own letter, and those without a place of their own stand in one line
    o.f = { ...o.f, mark: 'LMN'[i] || '?', ...o.f.auto && { at: [Math.max(x, o.f.at[0]), o.f.at[1]] } }; x = o.f.at[0] + o.f.size[0] + o.f.room[2] + 6;
  });
  return Object.fromEntries(l.map(o => [o.id, o]));
}
// What a pin must be able to do follows from the program.
export const says = (program, net, f) => new RegExp(`\\b${f}\\s*\\(\\s*(?:digitalPinToInterrupt\\s*\\(\\s*)?${net}\\s*[,)]`).test(program);
export { bare };
const isRes = o => hasBands(o.p.fit?.ohm);
const isPin = (program, net) => programPins(program).numbers.has(net);
const pinModeOf = (prog, n, m) => new RegExp(`\\bpinMode\\s*\\(\\s*${n}\\s*,\\s*${m}\\b`).test(prog);
export function pinRole(program, n) {
  const info = programPins(program), prog = bare(program) + '\n' + info.calls;
  if (pinModeOf(prog, n, '(?:OUTPUT|1)')
    || says(prog, n, '(?:analogWrite|tone|ledcAttach(?:Pin|Channel)?)')
    || new RegExp(`\\bshiftOut\\s*\\(\\s*(?:[^,)]+,\\s*)?${n}\\s*[,)]`).test(prog)
    || /\bServo\b/.test(prog) && says(prog, n, 'attach') && !pinModeOf(prog, n, 'INPUT\\w*')
    || says(prog, n, 'digitalWrite') && !pinModeOf(prog, n, 'INPUT\\w*')
    || new RegExp(`\\bgpio_set_direction\\s*\\(\\s*(?:\\(\\s*gpio_num_t\\s*\\)\\s*)?${n}\\s*,\\s*GPIO_MODE_(?:INPUT_)?OUTPUT\\w*`).test(prog)) return 'out';
  if (says(prog, n, 'attach')) return 'unknown';
  if (pinModeOf(info.calls, n, 'INPUT\\w*') || says(info.calls, n, '(?:digitalRead|analogRead|pulseIn(?:Long)?)')) return 'in';
  const withoutDecl = prog.replace(new RegExp(`\\b${n}\\s*=\\s*A?\\d+\\b`, 'g'), ''), id = new RegExp(`\\b${n}\\b`);
  if (!id.test(withoutDecl)) return info.unresolved.size ? 'unknown' : 'unused';
  const cleaned = withoutDecl
    .replace(new RegExp(`\\bpinMode\\s*\\(\\s*${n}\\s*,\\s*(?:INPUT(?:_PULL(?:UP|DOWN))?|0)\\s*\\)`, 'g'), '')
    .replace(new RegExp(`\\bgpio_set_direction\\s*\\(\\s*(?:\\(\\s*gpio_num_t\\s*\\)\\s*)?${n}\\s*,\\s*GPIO_MODE_INPUT\\s*\\)`, 'g'), '')
    .replace(new RegExp(`\\b(?:digitalRead|analogRead|digitalPinToInterrupt)\\s*\\(\\s*${n}\\s*\\)`, 'g'), '')
    .replace(new RegExp(`\\b(?:pulseIn(?:Long)?|(?:attach|detach)Interrupt)\\s*\\(\\s*${n}\\b`, 'g'), '')
    .replace(pinModeOf(prog, n, 'INPUT\\w*') ? new RegExp(`\\bdigitalWrite\\s*\\(\\s*${n}\\s*,\\s*(?:HIGH|LOW|1|0)\\s*\\)`, 'g') : /(?!)/, '');
  return id.test(cleaned) ? 'unknown' : 'in';
}
export const jobOf = (source, net) => {
  const program = bare(source) + '\n' + programPins(source).calls;
  return says(program, net, 'attachInterrupt') ? 'notice' : says(program, net, 'analogRead') ? 'measure' : says(program, net, 'analogWrite') ? 'dim' : 'any';
};

// The supplies of a board, such as 3V3 and 5V. The one that its own pins work with comes first
export const powersOf = B => Object.keys(B.hubs).filter(n => kindOf(n) == 'pow').sort((a, b) => (voltsOf(b) == B.volts) - (voltsOf(a) == B.volts));
// What the planner has to solve: parts, connections and possible pins, without any place
// The breadboard of a project. Its record says which size it has. Without a name it is the half-size one, with the id bread
const breadM3 = p => [p?.m3, p?.soon?.m3].find(m => m?.[0] == 'bread');
export const breadId = data => data.bread || 'bread', readyBread = p => breadM3(p)?.[1], gridOf = data => { const b = breadM3(P[breadId(data)]); return breadWith(b?.[1] == 'full' ? BREADS.full : data.breads == 2 ? TWO : BREADS.half, b?.[3]); }; // Its size and rail order are facts, so they count before the person keeps the picture
// seat: the row where a wide main board stands. There, some of its pins have no free hole, so no wire can go to them
export function needOf(data, program, start = {}, seat, grid = gridOf(data)) {
  const all = castOf(data), B = openOnly(FIT[data.board], seat), hole = k => holeOn(k, grid), at = o => atOf(o, grid), m = B.mark, loose = Object.values(all).filter(o => o.f.mark), boards = [...B.seat ? [] : [{ id: data.board, f: B }], ...loose], byMark = Object.fromEntries(boards.map(o => [o.f.mark, o])), nets = {}, open = l => l.filter(p => !B.shut?.includes(p)), bus = { ...Object.fromEntries(B.same.map(l => [l[0], open(l)])), ...Object.fromEntries(Object.entries(B.bus || {}).map(([n, p]) => [n, open([p])])) };
  const names = [...new Set(['GND', ...powersOf(B), ...loose.flatMap(o => Object.values(o.legs)), ...Object.keys(data.nets || {}), ...Object.values(all).flatMap(o => Object.values(o.legs))])], held = new Set(Object.keys(B.bus || {}).filter(n => names.includes(n)).map(n => B.bus[n])), pows = names.filter(n => kindOf(n) == 'pow' && Object.values(all).some(o => Object.values(o.legs).includes(n))), jobs = names.filter(n => !kindOf(n) && !bus[n] && isPin(program, n)).map(n => [n, jobOf(program, n)]), quick = jobs.some(j => j[1] == 'notice');
  for (const n of names) {
    const on = loose.flatMap(o => Object.entries(o.legs).filter(l => l[1] == n).map(l => o.f.mark + '.' + l[0])), used = Object.values(all).filter(o => !o.f.mark && Object.values(o.legs).includes(n)), st = Math.min(...used.map(o => o.stage)); if (kindOf(n) && !on.length && !used.length) continue; // Nothing here needs it
    const job = jobs.find(j => j[0] == n)?.[1], N = nets[n] = {};
    if (kindOf(n)) Object.assign(N, { kind: kindOf(n), hub: n == 'GND' ? ['tn', 'bn'] : pows.length < 2 ? ['tp', 'bp'] : [['tp', 'bp'][pows.indexOf(n)]], pins: B.hubs[n].map(p => m + '.' + p), on }); else if (bus[n]) Object.assign(N, { pins: bus[n].map(p => m + '.' + p), on }); else if (on.length) N.on = on; if (!kindOf(n) && !bus[n] && job) N.pins = B.can[job].filter(p => !held.has(p) && (job != 'any' || !quick || !B.can.notice.includes(p) || B.can.notice.length > 6)).map(p => m + '.' + p);
    if (!kindOf(n) && !on.length && st > 0 && isFinite(st)) N.stage = st;
  }
  const spot = (o, d) => { const [x, y] = at(o), [i, j] = d[o.f.mark] || [0, 0]; return [x + i, y + j]; }, eye = loose.find(o => o.f.sight);
  return {
    point: k => k[1] != '.' ? hole(k) : byMark[k[0]].f.pin[k.slice(2)].map((v, i) => v + at(byMark[k[0]])[i]), wire: k => (k[0] == m ? B : byMark[k[0]].f).wire || 'mm', both: k => byMark[k[0]].f.wire || 'mm', desk: Object.fromEntries(boards.map(o => [o.f.mark, o.f.slide])),
    ...(eye ? { sight: d => { const [x, y] = spot(eye, d), [a, b, w, h] = eye.f.sight; return { x: x + a, y: y + b, w, h }; } } : {}), // The strip in front of a screen. A high wire there hides the text.
    rooms: d => [...boards.map(o => { const [x, y] = spot(o, d), [l, t, r, b] = o.f.room; return [o.id, [x - l, y - t, x + o.f.size[0] + r, y + o.f.size[1] + b]]; }), ['bread', [grid.left, 0, grid.left + grid.W, grid.D]]], grid,
    things: loose.some(o => !o.f.path) ? d => loose.filter(o => !o.f.path).map(o => { const [x, y] = spot(o, d), [w, h] = o.f.size, cut = [0, 0, 0, 0]; for (const [p, q] of Object.values(o.f.pin)) { const m = [p, q, w - p, h - q]; cut[m.indexOf(Math.min(...m))] = 4; } const [l, t, r, b] = cut; return { id: o.id, x: x + (w + l - r) / 2, y: y + (h + t - b) / 2, w: Math.max(0, w - l - r) / 2, h: Math.max(0, h - t - b) / 2 }; }) : null, // What lies beside the breadboard, without the edge where its own wires start. A wire over it hides it, and can stop a motor
    path: (w, a, b) => byMark[w.a[0]]?.f.path && w.a[1] == '.' ? byMark[w.a[0]].f.path(a, b) : null, nets, apart: data.apart || [], start,
    ...B.seat ? { main: data.board, rows: seatRows(B).filter(y => seat === undefined || y == seat) } : {}, pows, powers: powersOf(B),
    parts: Object.fromEntries([...B.seat ? [{ id: data.board, f: B, p: P[data.board], stage: 0, legs: {} }] : [], ...Object.values(all).filter(o => !o.f.mark)].map(o => [o.id, { ...o.f, high: highOf(o), stage: o.stage, net: o.legs }])),
  };
}

// A loose board at the right stays at the right of a longer breadboard
const atOf = (o, grid) => [o.f.at[0] + (o.f.at[0] >= BREADS.half.W ? grid.left + grid.W - BREADS.half.W : 0), o.f.at[1]];
// The same board with only the pins that keep a free hole
export function openOnly(f, seat) {
  const pins = f.seat && seat !== undefined && wideSeats(f)?.find(s => s[0] == seat)?.[1]; if (!pins) return f; const only = o => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, l.filter(p => pins.has(p))]));
  return { ...f, hubs: only(f.hubs), can: only(f.can), shut: f.legs.map(l => l[0]).filter(p => !pins.has(p)) };
}

// ---- The light test. Pinbin adds it to every program with an LED: two blinks when the program starts. Then a broken or turned LED does not look like another mistake.
export function glowsOf(data, program) { // Which pin lights each LED, and whether that pin must be HIGH for it. Only resistors may be in between, and only pins that give power for sure.
  const cast = Object.values(castOf(data)), over = n => { const s = [n]; for (const x of s) for (const o of cast) for (const w of o.f.ways || []) if (w.ohm && !w.sense) for (const [a, b] of [[w.from, w.to], [w.to, w.from]]) if (o.legs[a] == x && !kindOf(x) && !s.includes(o.legs[b])) s.push(o.legs[b]); return s; };
  return cast.filter(o => o.f.hello).map(o => { const a = over(o.legs.plus), b = over(o.legs.minus), pin = l => l.find(n => !kindOf(n) && programPins(program).edits.some(e => e.name == n && e.global) && pinRole(program, n) == 'out'); return { o, pin: b.includes('GND') ? pin(a) : a.some(n => kindOf(n) == 'pow') ? pin(b) : undefined, high: b.includes('GND') }; });
}
export function withHello(data, program) {
  const l = [...new Map(glowsOf(data, program).filter(g => g.pin).map(g => [g.pin, g])).values()], at = /(void\s+setup\s*\(\s*(?:void)?\s*\)\s*\{)([^\n]*)\n/.exec(bare(program)); if (!l.length || !at) return { program, glows: [] };
  const code = ['  // Pinbin adds this light test: two blinks when the program starts.', ...l.map(g => `  pinMode(${g.pin}, OUTPUT); for (byte i = 0; i < 4; i++) { digitalWrite(${g.pin}, i % 2 ? ${g.high ? 'LOW : HIGH' : 'HIGH : LOW'}); delay(300); }`), ''].join('\n');
  const closed = at[2].split('}').length > at[2].split('{').length, to = at.index + (closed ? at[1] : at[0]).length; // All of setup can stand on one line
  return { program: program.slice(0, to) + (closed ? '\n' : '') + code + program.slice(to), glows: glowsOf(data, program).filter(g => g.pin) };
}

// Every breadboard can have this, so it does not depend on a record
const BREAD = { checks: [['check', 'The long lines must not be cut', 'On some breadboards, the long lines stop in the middle. Some parts would then have no ground. The beep test in Get ready finds this.', '']] };
export function make(data, plan, code = '') {
  data = inOrder(data, plan.partOrder);
  const hello = withHello(data, code); code = hello.program;
  const all = castOf(data), cast = Object.values(all), seat = FIT[data.board].seat ? plan.place[data.board].y : undefined, F = openOnly(FIT[data.board], seat), grid = gridOf({ ...data, breads: plan.wires.some(w => onRight(w.a) || onRight(w.b)) || Object.values(plan.place).some(p => p.x > RIGHT) ? data.breads : 1 }), hole = k => holeOn(k, grid), B = { id: data.board, part: data.board, f: F, ...F, p: P[data.board], stage: 0 }, need = needOf(data, code, {}, seat, grid), two = need.pows.length > 1, parts = cast.filter(o => !o.f.mark), loose = cast.filter(o => o.f.mark), boards = Object.fromEntries([...B.seat ? [] : [B], ...loose].map(o => [o.f.mark, o])), stood = [...B.seat ? [B] : [], ...parts];
  const placeOf = o => plan.place[o.id], legsOf = o => legsAt(o.f, placeOf(o)).map(([n, x, y]) => [n, ROW_AT[y] + x]), LEG = {}; for (const o of stood) for (const [n, k] of legsOf(o)) LEG[o.id + '.' + n] = k;
  const point = k => { if (k[1] != '.') return hole(k); const p = need.point(k), d = plan.desk?.[k[0]] || [0, 0]; return [p[0] + d[0], p[1] + d[1]]; }, moved = o => { const d = plan.desk?.[o.f.mark] || [0, 0]; const [x, y] = atOf(o, grid); return [x + d[0], y + d[1]]; };
  const sideOf = k => grid.two ? onRight(k) ? 'right' : 'left' : '', named2 = k => !grid.two ? k : `${k.replace(/\d+$/, c => c > RIGHT ? c - RIGHT : c)} (${sideOf(k)})`; // The printed name of a hole. With two breadboards, it says which one
  const show = k => k[1] == '.' ? k.slice(2).replace(/^(GND|\d+V\d*)_?\d$/, (t, a) => /^GND/.test(t) || t.includes('_') ? a : t) : '', pinOf = n => show(plan.pin?.[n] || '');
  const pinAt = k => B.seat && k?.startsWith('U.') ? LEG[`${B.id}.${k.slice(2)}`] : k, numOf = n => B.num?.[pinOf(n)] ?? pinOf(n);
  const shapes = stood.flatMap(o => shapesAt(o.f, placeOf(o)).map(s => [o, s]));
  // ---- Words for a place. They come from the numbers, so they are right for every layout.
  const printed = o => o.f.printed ?? (o.p.fit && !o.p.fit.like && !o.p.fit.ohm && !o.f.row && o.f.legs.length > 2); // The names of its pins stand on it, as on a module. A record that says nothing about this: a part with a row of plain legs has none
  const legWord = (o, n) => { if (o.f.say?.[n]) return o.f.say[n]; if (printed(o)) return (o == B ? show('U.' + n) : n) + ' pin'; const r = (o.f.row || []).map(q => [q, hole(LEG[o.id + '.' + q])[0]]); if (!r.some(q => q[0] == n) || Math.abs(r[0][1] - r.at(-1)[1]) < 1) return ''; const i = r.sort((a, b) => a[1] - b[1]).findIndex(q => q[0] == n); return (r.length == 2 ? ['left', 'right'] : ['left', 'middle', 'right'])[i] + ' leg'; };
  const legBy = (k, slot) => { const l = Object.entries(LEG).filter(([, h]) => stripOf(h) == stripOf(k)).map(([id, h]) => [...id.split('.'), h]), [id, n, h] = l.find(x => slot.startsWith(x[0] + '.')) || l[0] || []; return id ? [id == B.id ? B : all[id], n, h] : []; }; // The leg that this hole reaches: [its part, its name, its hole]
  const pinBy = (k, slot) => { const [o, n] = k[1] == '.' ? [] : legBy(k, slot); return !o || !printed(o) ? '' : o == B ? show('U.' + n) : n; }; // The same, but only a name that stands on the part
  const say = (k, slot = '') => {
    if (k[1] == '.') { const o = boards[k[0]], n = k.slice(2), t = o.f.near?.[n]; return `${o.f.say?.[n] ? `the ${o.f.say[n]} of` : `${show(k)} on`} ${o.me}${t ? ', ' + t : ''}`; }
    if (/^[tb][np]/.test(k)) return `the ${k[1] == 'n' ? '−' : '+'} line at the ${k[0] == 't' ? 'back' : 'front'}${grid.two ? ` of the ${sideOf(k)} breadboard` : ''}${two && k[1] == 'p' ? ` (${voltSay(need.pows[+(k[0] == 'b')])})` : ''}`;
    const [o, n, h] = legBy(k, slot); if (!o) return 'hole ' + named2(k); const w = legWord(o, n); return `hole ${named2(k)}, ${ROWY[k[0]] < ROWY[h[0]] ? 'behind' : 'in front of'} ${w ? `the ${w} of ` : ''}${o.me}`;
  };
  // ---- Wires
  const colors = {}; { let i = 0; for (const n in need.nets) if (!kindOf(n) && plan.wires.some(w => w.net == n)) { const own = two ? SIGNAL.filter(c => c != ORANGE) : SIGNAL; colors[n] = own[i++ % own.length]; } }
  const drives = n => { const seen = new Set([n]); let at = [n]; while (at.length) { const o = parts.find(o => o.f.ways?.some(w => at.includes(o.legs[w.from]) || at.includes(o.legs[w.to])) && !isRes(o)) || parts.find(o => o.f.gives?.some(l => at.includes(o.legs[l]))); if (o) return o; const more = parts.filter(o => Object.values(o.legs).some(q => at.includes(q))).flatMap(o => Object.values(o.legs)).filter(q => !kindOf(q) && !seen.has(q)); more.forEach(q => seen.add(q)); at = more; } return null; }; // The first real part behind the resistors
  const own = (o, n) => all[o]?.f.why?.[n] && fill(all[o].f.why[n], all[o]), named = (net, x) => data.nets?.[net]?.[x];
  const low = [...need.pows].sort((a, b) => voltsOf(a) - voltsOf(b))[0]; // With two supplies, the wires of the lower one are orange
  const base = plan.wires.map(w => {
    const job = kindOf(w.net) || 'sig', st = w.st ?? need.nets[w.net].stage ?? 0, off = w.slot[1] == '.' ? boards[w.slot[0]] : null, [i, n] = w.slot.split('.'), rail = w.slot.startsWith('in ') ? w.slot.slice(3) : ''; let t, why;
    if (w.slot.startsWith('over ')) { t = `${job == 'gnd' ? 'Ground' : 'Power'} for the right breadboard${two && job == 'pow' ? `, ${voltSay(w.net)}` : ''}` + (plan.wires.filter(v => v.net == w.net && v.slot.startsWith('over ')).length > 1 ? w.slot[5] == 't' ? ', back' : ', front' : ''); why = 'The long lines of the two breadboards do not touch. This wire joins them.'; } else
    if (w.slot.startsWith('across ')) { t = `${job == 'gnd' ? 'Ground' : 'Power'} for the ${w.slot[7] == 't' ? 'back' : 'front'} line`; why = job == 'gnd' ? 'The two − lines of the breadboard do not touch. This wire joins them.' : `The two + lines of the breadboard do not touch. This wire brings ${voltSay(w.net)} to both.`; } else
    if (rail) { t = `${B.job} ${job == 'gnd' ? 'ground' : 'power'}${two && job == 'pow' ? `, ${voltSay(w.net)}` : ''}` + (plan.wires.filter(v => v.net == w.net && v.slot.startsWith('in ')).length > 1 ? rail[0] == 't' ? ', back' : ', front' : ''); why = B.f.why?.[w.net] || (job == 'gnd' ? 'It turns the whole − line into [[ground]].' : `It brings ${voltSay(w.net)} to this + line.`); }
    else if (off) { t = job == 'sig' ? `${off.job}, ${off.f.say?.[n] || n}` : `${off.job} ${job == 'gnd' ? 'ground' : 'power'}`; why = off.f.why?.[n] || ''; }
    else if (job != 'sig') { const o = all[i]; t = `${o.job} ${job == 'gnd' ? 'ground' : 'power'}`; why = o.why?.[n] || own(i, n) || (job == 'gnd' ? `It is the way back for the electricity that goes through ${o.me}.` : `${cap0(o.me)} gets its power from here.`); }
    else if (/<$/.test(w.slot)) { const e = [w.a, w.b].map(k => all[Object.entries(LEG).find(l => stripOf(l[1]) == stripOf(k))[0].split('.')[0]].job); t = `${e[0]} to ${low0(e[1])}`; why = 'It connects two parts that do not sit next to each other.'; }
    else {
      const leg = Object.keys(LEG).find(l => stripOf(LEG[l]) == stripOf(w.a))?.split('.') || [], o = drives(w.net) || all[leg[0]];
      const role = pinRole(code, w.net);
      t = named(w.net, 'name') || (printed(o) && Object.keys(o.legs).some(l => o.legs[l] == w.net) ? `${o.job}, ${Object.keys(o.legs).find(l => o.legs[l] == w.net)}` : `${o.job} signal`);
      why = named(w.net, 'why') || own(...leg) || (role == 'out' ? `${cap0(B.me)} turns ${o.me} on through this wire.` : role == 'in' ? `${cap0(B.me)} notices ${o.me} through this wire.` : `This wire connects ${B.me} to ${o.me}.`);
    }
    return { ...w, id: w.id || `${job[0]}-${w.slot.replace(/ /g, '_')}`, st, job, c: kindOf(w.net) ? w.net == 'GND' ? BLACK : two && w.net == low ? ORANGE : RED : colors[w.net], t, why };
  });
  for (const w of base) { const l = base.filter(v => v.t == w.t); if (l.length > 1) l.forEach((v, i) => { v.t += ' ' + (i + 1); }); Object.assign(w, { A: say(w.a, w.slot), B: say(w.b, w.slot), pins: [pinBy(w.a, w.slot), pinBy(w.b, w.slot)] }); }
  base.sort((a, b) => a.st - b.st || 'gsp'.indexOf(a.job[0]) - 'gsp'.indexOf(b.job[0]) || plan.order.indexOf(a.slot) - plan.order.indexOf(b.slot));
  const wires = () => asBuilt(data.id, base), wiresOf = id => base.filter(w => { const m = all[id].f.mark; return [w.a, w.b, w.pin || ''].some(k => m ? k.startsWith(m + '.') : Object.entries(LEG).some(([l, h]) => l.startsWith(id + '.') && stripOf(h) == stripOf(k))); }).map(w => w.id);
  // ---- Words with holes, sockets and colors in them
  function fill(t, o, more = {}) {
    const ref = x => { const [a, b] = x.split('.'); return b ? [all[a], b] : o?.legs?.[x] !== undefined || o && LEG[o.id + '.' + x] ? [o, x] : [null, x]; }, netOf = x => { const [q, n] = ref(x); return q ? q.legs[n] : n; };
    const way = ([x, y]) => Math.abs(y) >= Math.abs(x) ? y < 0 ? 'back' : 'front' : x < 0 ? 'left' : 'right';
    return t.replace(/\{([^{}]+)\}/g, (_, s) => {
      const [op, ...a] = s.split(' '); if (more[s] !== undefined) return more[s]; if (s == 'me') return o.me; if (s == 'Me') return cap0(o.me);
      if (s == 'flat') return { back: 'away from you', front: 'toward you', left: 'to the left', right: 'to the right' }[way(QUARTER(o.f.flat, placeOf(o).turn))];
      if (op == 'side') { const c = shapes.find(q => q[0] == o)[1], m = a.map(n => hole(LEG[o.id + '.' + n])), x = m.reduce((v, p) => v + p[0], 0) / m.length - (c.x ?? c.a[0]), y = m.reduce((v, p) => v + p[1], 0) / m.length - (c.y ?? c.a[1]); return 'to the ' + way([x, y]); }
      if (op == 'pin') return pinOf(netOf(a[0])); if (op == 'color' || op == 'colour') return colorOf(wires().find(w => w.net == netOf(a[0]) && (w.b[1] == '.' || w.pin)).c);
      if (op == 'at') { const [q, n] = ref(a[0]); if (q?.f.mark) { const k = `${q.f.mark}.${n}`, w = base.find(w => [w.a, w.b].includes(k)), end = w && (w.a == k ? w.b : w.a); if (!end) throw new DesignError(`${data.id}: no wire goes to ${s.slice(3)}`); return show(end) || named2(end); } // A screen has no hole of its own, so this is the other end of its wire
        const k = q ? LEG[q.id + '.' + n] : null, w = base.find(w => q ? stripOf(w.a) == stripOf(k) || stripOf(w.b) == stripOf(k) : w.net == n && w.a[1] != '.'); if (!w && !k) throw new DesignError(`${data.id}: no hole for ${s}, because its wire goes from one board to another`); return named2(!w ? k : !q || stripOf(w.a) == stripOf(k) ? w.a : w.b); }
      const [q, n] = ref(s), k = q && LEG[q.id + '.' + n]; if (!k) throw new DesignError(`${data.id}: nothing is called ${s}`); return named2(k);
    });
  }
  // ---- Free holes for a test. A test wire goes into a hole that a wire uses later, if its black end has room there.
  const gapTo = (s, [x, y]) => awayFrom(s.w ? { p: [s.x, s.y], w: s.w, h: s.h } : s, [x, y]), roomy = k => shapes.every(([o, s]) => gapTo(s, hole(k)) >= SLEEVE - (o == B ? TOUCH : 0)), taken = new Set([...Object.values(LEG), ...base.flatMap(w => [w.a, w.b])]);
  const testHole = (o, n) => { const s = stripOf(LEG[o.id + '.' + n]), l = [...(s.startsWith('hi') ? 'jihgf' : 'abcde')].map(r => r + s.slice(2)), later = base.flatMap(w => [w.a, w.b]).find(k => stripOf(k) == s && roomy(k)); return later || l.find(k => !taken.has(k) && roomy(k)) || l.find(k => !taken.has(k)); };
  const rails = new Set(base.flatMap(w => [w.a, w.b]).filter(k => /^[tb][np]/.test(k)).map(stripOf)), flatWires = base.filter(w => w.k == 'link'), cols = Array.from({ length: grid.n }, (_, i) => grid.n - i).filter(c => grid.has(c)), openRail = (r, c) => !taken.has(r + c) && roomy(r + c) && flatWires.every(w => awayFrom({ a: hole(w.a), b: hole(w.b), r: .62 }, hole(r + c)) >= 1.24);
  const testRails = () => { const side = ['t', 'b'].find(s => rails.has(s + 'n') && rails.has(s + 'p')); if (side) { const c = cols.find(c => openRail(side + 'p', c) && openRail(side + 'n', c)); if (c) return [`${side}p${c}`, `${side}n${c}`]; } return ['p', 'n'].map(q => { const side = ['t', 'b'].find(s => rails.has(s + q));
    if (!side) return null;
    const col = cols.find(c => openRail(side + q, c));
    return col ? side + q + col : null; }); };
  // ---- Steps, always in the safe order: power off, parts, ground, signals, power wires, checks, power last
  const wireStep = w => act(w.t, `Connect ${w.A}${w.A.includes(',') ? ',' : ''} to ${w.B}. ${w.why}`.trim(), [w.id], { wire: w.id, c: w.c, why: w.why });
  const testTitle = o => {
    const title = q => stepTitle(fill(q.f.test.t, q)), base = title(o), no = / \d+$/.exec(o.name)?.[0] || '', group = cast.filter(q => q.f.test && slug(title(q)) == slug(base));
    if (group.length == 1) return base + no;
    const nums = group.map(q => base + (/ \d+$/.exec(q.name)?.[0] || ''));
    if (new Set(nums.map(slug)).size == group.length && nums.every(t => slug(t).length <= 80)) return nums[group.indexOf(o)];
    if (new Set(group.map(q => slug(q.name))).size == group.length && group.every(q => slug(`${base}: ${q.name}`).length <= 80)) return `${base}: ${o.name}`;
    return `${base} ${group.indexOf(o) + 1}`;
  };
  const putStep = o => [place(o.name, fill(o.f.put || (printed(o) ? `First read the names on it. ${listOf(o.f.legs.map(([n]) => `${n} goes into {${n}}`))}.` : `Its legs go into ${listOf(Object.keys(o.legs).map(n => `{${n}}`))}.`), o), o.id, legsOf(o).map(l => l[1]), o.f.more), ...(o.f.test ? [(() => { const h = o.f.test.legs.map(n => testHole(o, n)), v = { 1: named2(h[0]), 2: named2(h[1]) }; return act(testTitle(o), fill(o.f.test.b, o, v) + (o.f.test.ohms ? ' Then turn the meter back to the sound symbol.' : ''), [o.id], { pts: h, ...(o.f.test.t.includes('{') && { legacy: slug(o.f.test.t + (/ \d+$/.exec(o.name)?.[0] || '')) }), ohms: o.f.test.ohms, res: o.f.test.res.map(r => [r[0], r[1], fill(r[2], o, v)]) }); })()] : [])];
  const cornersOf = () => ['hi', 'lo'].flatMap(h => { const l = legsOf(B).filter(q => stripOf(q[1]).startsWith(h)).sort((a, b) => a[1].slice(1) - b[1].slice(1)); return [l[0], l.at(-1)]; }), nm = q => show('U.' + q[0]), hn = q => named2(q[1]);
  const seatStep = () => { const [a, b, c, d] = cornersOf(); return place(B.p.name.split(',')[0], `${B.f.put ? fill(B.f.put, B) + ' ' : ''}Its USB socket looks to the left. At the back, ${nm(a)} goes into ${hn(a)} and ${nm(b)} into ${hn(b)}. At the front, ${nm(c)} goes into ${hn(c)} and ${nm(d)} into ${hn(d)}. Push both sides down slowly, until it stands flat.`, B.id, [a, b, c, d].map(q => q[1])); };
  const breads = grid.two ? ['bread', 'bread2'] : ['bread'];
  const lineTest = () => { // Only the long lines that this plan uses
    const l = ['tn', 'bn', 'tp', 'bp', 'tn*', 'bn*', 'tp*', 'bp*'].filter(r => rails.has(r)); if (!l.length) return [];
    const at = r => r[0] == 't' ? 'back' : 'front', one = l.every(r => r[0] == l[0][0]), nm = r => `the ${r[1] == 'n' ? '−' : '+'} line`, by = r => grid.two ? ` of the ${r[2] ? 'right' : 'left'} breadboard` : '', end = (r, c) => r.slice(0, 2) + (r[2] ? RIGHT + c : c);
    return act(l.length < 2 ? 'Test the long line' : l.length > 2 ? 'Test the long lines' : 'Test the two long lines', `Push a wire into the first and the last hole of ${nm(l[0])} at the ${at(l[0])}${by(l[0])}. Touch both wires with the meter.${l.length < 2 ? '' : ` Then do the same with ${listOf(l.slice(1).map(r => nm(r) + (one ? '' : ` at the ${at(r)}`) + by(r)))}.`} Then pull them out.`, breads, { pts: [end(l[0], cols.at(-1)), end(l[0], cols[0])], res: [['No beep', 'stop', 'It is cut. Tell your agent.'], ['Keeps beeping', 'ok', 'The line is not cut.'], ['On and off', '', 'A wire is loose. Push it in again.']] });
  };
  // After wiring, a hole used by a test before wiring can be occupied.
  // Look on the same strip, then on the same connected ground line.
  const freeAt = k => {
    if (!k || !/^[a-j]\d+$/.test(k)) return;
    return [...(k[0] > 'e' ? 'jihgf' : 'abcde')].map(r => r + k.slice(1)).find(q => !taken.has(q) && roomy(q));
  };
  const groundPoint = () => {
    const terminals = B.hubs.GND.map(n => pinAt('U.' + n));
    const ground = B.seat ? terminals.map(freeAt).find(Boolean) : terminals.find(k => !taken.has(k));
    if (ground) return ground;
    for (const r of ['tn', 'bn']) if (rails.has(r)) {
      const c = cols.find(c => openRail(r, c));
      if (c) return r + c;
    }
  };
  const feeds = feedNets(cast, (o, leg) => o.legs[leg]);
  const switched = [...feeds].filter(n => !kindOf(n) && plan.pin?.[n]);
  const probePair = (title, pin, v, g, note) => {
    const tip = (k, leg, which) => {
      if (k) return `Push a test wire into ${say(k)}. Touch its free end with ${which} meter tip.`;
      const name = B.seat ? `${show(leg)} on ${B.me}` : say(leg);
      return `Leave the wire in place. Touch the metal joint for ${name} with ${which} meter tip. Stop if you cannot reach it.`;
    };
    const ground = 'U.' + B.hubs.GND[0];
    const remove = v && g ? ' Remove both test wires.' : v || g ? ' Remove the test wire.' : '';
    return act(title, `Keep power off. ${note}${tip(v, pin, 'one')} ${tip(g, ground, 'the other')} Do not touch nearby pins.${remove}`,
      [B.id], { pts: [v || pinAt(pin), g || pinAt(ground)], res: APART(1) });
  };
  const pinTest = (net, st) => {
    const pin = plan.pin[net], name = show(pin);
    const v = freeAt(pinAt(pin)) || base.filter(w => w.net == net && w.st <= st).flatMap(w => [w.a, w.b]).map(freeAt).find(Boolean);
    return probePair(`Beep test at ${name} and ground${st ? ' again' : ''}`, pin, v, groundPoint(), `Pin ${name} supplies power. `);
  };
  const beep = t => {
    if (two) { // Each supply against ground, and then the two against each other
      const free = r => { const c = cols.find(c => openRail(r, c)); return c !== undefined ? r + c : ''; }, g = free(rails.has('tn') ? 'tn' : 'bn'), [p, q] = [free('tp'), free('bp')], names = [...need.pows.map(voltSay), 'the two + lines'];
      if (!g || !p || !q) return [];
      return [[p, g], [q, g], [p, q]].map((pts, i) => act(`${t}, ${names[i]}`, `Push a wire into ${say(pts[0])} and one into ${say(pts[1])}. Touch both wires with the meter. Then pull them out.`, ['bread'], { pts, res: APART(1) }));
    }
    if (![...rails].some(r => r[1] == 'p')) {
      const pins = need.powers.flatMap(n => B.hubs[n]);
      if (!pins.length || !B.hubs.GND.length) return [];
      const terminals = pins.map(n => pinAt('U.' + n));
      const v = B.seat ? terminals.map(freeAt).find(Boolean) : terminals.find(k => !taken.has(k)), g = groundPoint();
      if (!v || !g) return probePair(t, 'U.' + pins[0], v, g, '');
      return act(t, `Push a wire into ${say(v)}. Push another one into ${say(g)}. Touch both wires with the meter. Then pull them out.`, [B.id], { pts: [v, g], res: APART(1) });
    }
    const h = testRails(); if (!h[0] || !h[1]) return []; return act(t, `Push a wire into the + line${h[0][0] != h[1][0] ? ` at the ${h[0][0] == 't' ? 'back' : 'front'}` : ''} and one into the − line at the ${h[1][0] == 't' ? 'back' : 'front'}${grid.two ? ' of the left breadboard' : ''}. Touch both wires with the meter. Then pull them out.`, ['bread'], { pts: h, res: APART(1) }); };
  const helloStep = st => hello.glows.filter(g => g.o.stage == st).map(({ o, pin }) => act(`Test ${o.me}`, `${B.f.again} Look at ${o.me}. It must blink two times when the program starts.`, [o.id, B.id, ...base.filter(w => w.net == pin).map(w => w.id)], { res: [['Two blinks', 'ok', 'The LED and its wires work.'], ['Stays dark', '', 'Unplug. Turn the LED around, or try another one.'], ['Always on', '', `Check the wire at pin ${pinOf(pin)}. Send the program again.`]] })), extra = l => (l || []).map(s => projectStep(act(fill(s.t), fill(s.b), s.on || [], s.res ? { res: s.res } : {}))), glow = loose.filter(o => o.f.shows && !o.stage);
  const steps = () => {
    const added = [];
    const pinTests = st => {
      const tests = switched.filter(n => cast.some(o => o.stage <= st && Object.values(o.legs).includes(n)) &&
        (!base.some(w => w.net == n) || base.some(w => w.net == n && w.st <= st))).map(n => pinTest(n, st));
      added.push(...tests);
      return tests;
    };
    const W = wires(), of = (st, j) => W.filter(w => w.st == st && (switched.includes(w.net) ? 'pow' : w.job) == j).map(wireStep), S0 = data.stages[0], group = (t, l) => l.length ? [[t, l]] : [];
    const plug = !B.f.light ? act('Plug in the USB cable', `Connect ${B.me} to your computer. ${cap0(B.me)} has no light for its power${glow.length ? `, so look at ${listOf(glow.map(o => o.me))}` : ''}. ${S0.wait || ''}`.trim(), ['usb', B.id, ...glow.map(o => o.id)], { res: [['Heat or a smell', 'stop', OFF], ...glow.length ? [['It lights up', 'ok', 'Go on.'], ['It stays dark', 'stop', 'Unplug. See Checks for help.']] : [['Nothing happens', 'ok', 'Go on. The next steps show if it works.']]] }) : act('Plug in the USB cable', `Connect ${B.me} to your computer. Look at its ${B.f.light} light${glow.length ? ' and at ' + listOf(glow.map(o => o.me)) : ''}. ${S0.wait || ''}`.trim(), ['usb', B.id, ...glow.map(o => o.id)], { res: glow.length ? [['Heat or a smell', 'stop', OFF], ['Both light up', 'ok', 'Go on.'], [`Only ${B.f.light}`, 'stop', 'Unplug. See Checks for help.'], [`${B.f.light} stays dark`, 'stop', 'Unplug. Repeat the beep test.']] : [['Heat or a smell', 'stop', OFF], [`${B.f.light} lights up`, 'ok', 'Go on.'], [`${B.f.light} stays dark`, 'stop', 'Unplug. Repeat the beep test.']] });
    return withExtraSteps([
      ['Get ready', [
        act('Unplug everything', `Pull out the USB cable. ${B.f.off ? B.f.off + ' ' : ''}Without power, a wrong wire cannot break anything while you build.`),
        ...grid.two ? [act('Put the breadboards side by side', 'They must touch, one on the left and one on the right. Put them in front of you with the letter a on your side and the letter j at the back. On both of them, number 1 is then on the left. A hole such as a5 (right) is on the right one. If the + and − lines on your boards are in another order, follow the signs on your boards, not the picture.', breads)] : [act('Turn the breadboard', 'Put it in front of you with the letter a on your side and the letter j at the back. Number 1 is then on the left. The picture uses the same letters and numbers. If the + and − lines on your board are in another order, follow the signs on your board, not the picture.', ['bread'])],
        meterStep(), ...[lineTest()].flat(),
      ]],
      ['Push in the parts', [...B.seat ? [seatStep()] : [], ...parts.filter(o => !o.stage).flatMap(putStep), ...loose.filter(o => o.f.put).map(o => place(o.name, fill(o.f.put, o), o.id, [], o.f.more))]],
      ...group('Ground wires', of(0, 'gnd')), ...group('Signal wires', of(0, 'sig')), ...group('Power wires', of(0, 'pow')),
      ['Check before you add power', [act('Compare every wire', 'Go through the ground, signal and power wires once more. Look at the picture, then at your board. Bare metal must not touch other bare metal.', W.filter(w => !w.st).map(w => w.id)), beep(two ? 'Beep test' : 'Beep test from + to −'), ...pinTests(0)].flat()],
      [S0.name || 'First try', [plug, ...B.f.start.map(({ t, b, ...o }) => act(t, b, ['usb', B.id], o)), ...helloStep(0), ...extra(S0.try)]],
      ...data.stages.slice(1).map((s, i) => [s.name, [act('Unplug the USB cable again', `${B.f.off ? B.f.off + ' ' : ''}Never add parts while the power is on.`), ...parts.filter(o => o.stage == i + 1).flatMap(putStep), ...['gnd', 'sig', 'pow'].flatMap(j => of(i + 1, j)), ...[beep('Beep test again')].flat(), ...pinTests(i + 1), act('Plug in the USB cable last', s.last, ['usb', ...parts.filter(o => o.stage == i + 1 && !isRes(o)).map(o => o.id), ...(s.on || [])], { res: [['Heat or a smell', 'stop', OFF], ['It works', 'ok', 'Go on.'], ['Nothing happens', '', 'Unplug. See Checks for help.']] }), ...helloStep(i + 1), ...extra(s.try)]]),
    ], added);
  };
  // ---- Checks: what is wrong stands first, then what needs a look, then what is right and why
  const pr = {
    made: 1, id: data.id, name: data.name, goal: data.goal, saved: data.about || '', screen: data.screen, data, plan, need, cast: all, loose: Object.fromEntries(Object.values(boards).map(o => [o.f.mark, o.id])),
    program: assignPins(code, plan.pin, numOf), wires, steps, point, seats: Object.entries(LEG).map(([l, k]) => [l.split('.')[0], k]), LEG, wiresOf, moved, main: B, grid, pinAt, screens: loose.map(o => o.id),
    usb: B.seat ? (([x, y], t) => { const [u, v] = QUARTER(B.usb, t), [a, b] = hole(ROW_AT[y] + x); const [is, d] = P[B.id].m3 || []; return [a + u, b + v, faceOf(is == 'data' && d, B) + B.usb[2]]; })([placeOf(B).x, placeOf(B).y], placeOf(B).turn) : (([x, y]) => [x + B.usb[0], y + B.usb[1], B.high[0] + B.usb[2]])(moved(B)),
    show: k => k[1] == '.' ? show(k) : grid.two && /^[a-j]\d/.test(k) ? named2(k) : '', base: [...breads, ...B.seat ? [] : [B.id], ...loose.map(o => o.id)], part: { usb: cableOf(B), bread: breadId(data), ...grid.two && { bread2: breadId(data) }, ...Object.fromEntries(cast.map(o => [o.id, o.part])) },
    bodies: () => [...shapes.map(([o, s]) => ({ id: o.id, high: highOf(o), ...s.w ? { p: [s.x, s.y], w: s.w, h: s.h } : { a: s.a, b: s.b, r: s.r } })), ...pr.wires().filter(w => w.k == 'link').map(w => ({ id: w.id, wire: 1, a: hole(w.a), b: hole(w.b), r: .62 }))],
    checks() {
      const nameOf = id => pr.wires().find(w => w.id == id)?.t || (id == B.id ? cap0(B.me) : all[id].name), stop = clashes(pr).map(([a, k, b]) => k == 'over' ? ['stop', `${nameOf(a)} goes through ${nameOf(b)}`, `${nameOf(b)} is too high for a wire above it. Do not build this part. Tell your agent.`, [a, b]] : ['stop', `${nameOf(a)} is in the way of ${nameOf(b)}`, `Both need the place at ${k}. Do not build this part. Tell your agent.`, [a, b]]), E = electric(pr), L = [];
      const addPart = (k, t, b, on, src) => { const was = L.find(c => c[1] == t); if (was) { for (const id of on) if (!was[3].includes(id)) was[3].push(id); } else L.push(src !== undefined ? [k, t, b, on, src] : [k, t, b, on]); };
      for (const o of [B, ...cast, { id: 'bread', f: BREAD }]) for (const [k, t, b, src, when] of o.f.checks || []) if (applies(when, cast, code)) addPart(k, t, b, o.f.mark && o != B ? [o.id, ...wiresOf(o.id)] : [o.id], src);
      for (const o of [B, ...cast]) if (o.p?.fit) { // Its numbers come from an agent, and its record can say what is open
        if (o.p.unsure) addPart('check', `Nobody has checked your ${o.p.name.split(',')[0]}`, `Your agent has not compared your own part with the maker’s page. Read what is printed on it, and look at its legs. If anything differs from this plan, stop and tell your agent.`, [o.id]);
        for (const c of o.p.check || []) addPart('check', c.title, c.say, [o.id], src2([o]));
      }
      const l = [...stop, ...E, ...projectWarnings([B, ...cast], code, B.id), ...L, ...(data.checks || []).map(([k, t, b, on, src]) => [k, fill(t), fill(b), on, src])], rank = c => ['stop', 'check', 'none'].indexOf(c[0]); return colorChecks(pr, l.sort((a, b) => rank(a) - rank(b)));
    },
    help() { // First the boards that show whether it works at all, then this project, then its parts
      const l = [], mine = (data.help || []).map(([t, b, on]) => [fill(t), fill(b), on.flatMap(i => all[i] || i == B.id ? [i] : base.filter(w => w.net == i).map(w => w.id))]); for (const o of [...loose, 0, ...parts, B]) if (!o) l.push(...mine); else for (const [t, b, on] of o.f.help || []) { const n = fill(t, o), x = l.some(h => h[0] == n) ? `${n}: ${low0(o.name)}` : n; l.push([x, fill(b, o), on == 'usb' ? ['usb', o.id] : on == 'only' || o == B ? [o.id] : [o.id, ...wiresOf(o.id)]]); } return l; },
  };
  { const n = {}, add = (k, id) => (n[k] ||= []).push(id); add(B.id, B.id); loose.forEach(o => add(o.part, o.id)); breads.forEach(id => add(breadId(data), id)); parts.forEach(o => add(o.part, o.id)); for (const k of ['mf', 'mm', 'link']) base.filter(w => w.k == k).forEach(w => add(k, w.id)); add(cableOf(B), 'usb'); pr.obj = n; pr.needs = Object.entries(n).map(([k, l]) => [k, l.length]); }
  { const r = need.rooms(plan.desk || {}).filter(q => q[0] != 'bread').map(([id]) => { const o = Object.values(boards).find(o => o.id == id), [x, y] = moved(o); return [x, y, x + o.f.size[0], y + o.f.size[1]]; }), l = [[grid.left, 0, grid.left + grid.W, grid.D], ...r, ...shapes.map(([, s]) => s.w ? [s.x - s.w, s.y - s.h, s.x + s.w, s.y + s.h] : [...s.a, ...s.b])], x = Math.min(Math.min(...l.map(q => q[0])) - 9, ...B.seat ? [plugAt(B, pr.usb)[0][0] - 2] : []), y = Math.min(...l.map(q => q[1])) - 4; pr.box = [x, y, Math.max(...l.map(q => q[2])) + 5 - x, Math.max(...l.map(q => q[3])) + 4 - y].map(v => +v.toFixed(1)); }
  pr.path = w => { const d = w.a[1] == '.' && plan.desk?.[w.a[0]] || [0, 0], a = point(w.a), b = point(w.b), l = need.path(w, [a[0] - d[0], a[1] - d[1]], [b[0] - d[0], b[1] - d[1]]); return l ? l.map(p => [p[0] + d[0], p[1] + d[1]]) : null; };
  pr.flat = (on, gone, sel, screen) => flatOf(pr, on, gone, sel, screen); return pr;
}

// ---- Electricity. Follow every way from plus or from a pin that gives power to minus, and add up what is in between. This does not use the planner.
// A pin gives power after pinMode(…, OUTPUT). In an Arduino program, analogWrite and tone also do this, and so does a servo: servo.attach(pin).
export function electric(pr) {
  const parts = Object.values(pr.cast), board = pr.main?.f || FIT[pr.data.board];
  const signal = n => !kindOf(n) && (pr.plan.pin?.[n] || board.bus?.[n] || isPin(pr.program, n));
  return [...busFaults(parts, undefined, board, bare(pr.program)),
    ...supplyFaults(parts, (o, leg) => o.legs[leg], signal), ...circuit(pr, true)];
}

// A circuit uses net names, actual pin assignments and part limits. Only a
// breadboard has strips. Solder checks its routes separately, for each variant.
export function circuit(pr, bread = false) {
  const { data, cast } = pr, program = bare(pr.program) + '\n' + programPins(pr.program).calls, B = pr.main?.f || FIT[data.board], V = B.volts, pow = n => kindOf(n) == 'pow', parts = Object.values(cast), ma = i => `${+i.toPrecision(2)} mA`, pinLabel = n => pr.plan.pin?.[n]?.slice(2) || n;
  const nets = [...new Set(parts.flatMap(o => Object.values(o.legs)))], pins = nets.filter(n => !kindOf(n) && (bread ? isPin(program, n) : pr.plan.pin[n] && (!B.bus?.[n] || isPin(program, n)))), roles = Object.fromEntries(pins.map(n => [n, pinRole(program, n)])), sureOuts = pins.filter(n => roles[n] == 'out'), sureIns = pins.filter(n => roles[n] == 'in'), maybeOuts = pins.filter(n => roles[n] == 'unknown');
  const dcWay = w => !(w.gate && !w.v) && !w.cap, bWay = w => !(w.gate && !w.v);
  const edges = parts.flatMap(o => (o.f.ways || []).filter(w => dcWay(w) && o.legs[w.from] && o.legs[w.to]).flatMap(w => [{ ...w, o, a: o.legs[w.from], b: o.legs[w.to] }, ...(w.one ? [] : [{ ...w, o, a: o.legs[w.to], b: o.legs[w.from] }])])), isBus = n => !kindOf(n) && (B.same.some(s => s[0] == n) || !!B.bus?.[n]);
  const bWays = parts.flatMap(o => (o.f.ways || []).filter(w => bWay(w) && o.legs[w.from] && o.legs[w.to]).map(w => ({ ...w, o, a: o.legs[w.from], b: o.legs[w.to] })));
  const powNets = nets.filter(pow), baseFixed = [{ net: 'GND', v: 0, kind: 'minus' }, ...powNets.map(p => ({ net: p, v: voltsOf(p), kind: p }))];
  const sum = l => l.reduce((a, v) => a + v, 0), shared = (l, k) => sum([...new Set(l.map(f => f.q[k]))].map(e => { const g = l.filter(f => f.q[k] == e); if (g.length == 1) return g[0].i; const on = g[0].q.slice(0, k + 1), ohm = sum(on.map(x => x.ohm || 0)); return Math.min(shared(g, k + 1), ...on.filter(x => x.ma).map(x => x.ma), ohm ? Math.max(...g.map(f => f.left)) / ohm * 1000 : Infinity); }));

  // A switch is in one position at a time, so its ways never add up. Each list: what can go through together
  const oneAt = l => { const at = new Map(); for (const f of l) for (const e of f.q) if (e.at) at.set(e.o, (at.get(e.o) || new Set()).add(e.at)); let ls = [l]; for (const [o, s] of at) if (s.size > 1 && ls.length * s.size <= 64) ls = ls.flatMap(x => [...s].map(p => x.filter(f => !f.q.some(e => e.o == o && e.at && e.at != p)))); return ls; };
  const carries = bread && carrier(pr);

  // Test unknown pins as outputs. A possible overload is still a Stop.
  // A functional mismatch or an unconfirmed button input needs a check.
  const limits = new Set();
  function analyze(outs, fullRun) {
    const L = [], stop = (t, b, on, cause) => {
      const row = ['stop', t, b + ' Do not build this. Tell your agent.', on];
      if (fullRun && cause) pr.faults?.set(cause, row);
      L.push(row);
      return row;
    }, limit = (...args) => limits.add(stop(...args)), said = new Set(), once = (k, f) => { if (!said.has(k)) { said.add(k); f(); } };
    const follow = edges => { const ways = [], walk = (src, at, path, seen) => { for (const e of edges) { if (e.a != at || seen.includes(e.b) || path.some(p => p.o == e.o && (p.from == e.from && p.to == e.to || p.at && e.at && p.at != e.at || p.press && e.press))) continue; const q = [...path, e]; if (e.b == 'GND' || outs.includes(e.b) || pow(src) && pow(e.b) && voltsOf(e.b) < voltsOf(src)) ways.push([src, q, e.b]); else if (!pow(e.b)) walk(src, e.b, q, [...seen, e.b]); } }; for (const s of [...powNets, ...outs]) walk(s, s, [], [s]); return ways; };
    // Detect swapped C/E (or D/S) on transistors first, and keep analyzing the flipped channel so motor/diode/USB checks are never hidden
    let runEdges = edges, runBWays = bWays, ways = follow(runEdges);
    const trans = parts.filter(o => o.f.ways?.some(w => w.gate) && o.f.ways?.some(w => w.press && !w.gate));
    for (const o of trans) {
      const cw = o.f.ways.find(w => w.press && !w.gate);
      if (!cw?.one) continue;
      const e = runEdges.find(x => x.o == o && x.press && x.from == cw.from && x.to == cw.to);
      if (!e || ways.some(w => w[1].includes(e))) continue;
      const back = { ...e, a: e.b, b: e.a };
      if (follow(runEdges.map(x => x == e ? back : x)).some(w => w[1].includes(back))) {
        once('back' + o.id, () => stop(...transSwap(o.me, cw.from, cw.to), [o.id]));
        runEdges = runEdges.map(x => x == e ? back : x);
        runBWays = runBWays.map(x => x.o == o && x.press && x.from == cw.from && x.to == cw.to ? { ...x, a: x.b, b: x.a } : x);
        ways = follow(runEdges);
      }
    }
    const facts = ways.map(([src, q, end]) => { const ohm = q.reduce((s, e) => s + (e.ohm || 0), 0), left = (voltsOf(src) || V) - voltsOf(end) - q.reduce((s, e) => s + (e.v || 0), 0), own = q.filter(e => e.ma).map(e => e.ma); return { src, q, end, ohm, left, pin: !pow(src) || end != 'GND' && !pow(end), i: own.length ? Math.max(...own) : ohm ? Math.max(left, 0) / ohm * 1000 : Infinity, ids: [...new Set(q.map(e => e.o.id))] }; });
    // Solve each independent connected component separately (fixed nodes: GND, power rails, output pins)
    const partsNet = splitWays(runBWays, ['GND', ...powNets, ...outs]).map(g => {
      const gOhms = g.filter(w => w.ohm !== undefined && !w.press && !w.at), gSoft = g.filter(w => (w.v || w.ma) && w.ohm === undefined).flatMap(w => w.v && !w.one ? [w, { ...w, a: w.b, b: w.a }] : [w]), gSw = g.filter(w => w.press || w.at), picked = choices(gSw);
      const gNets = new Set(g.flatMap(w => [w.a, w.b])), gOuts = outs.filter(s => gNets.has(s));
      const runG = extra => picked.map(c => lit(c, [], () => [...baseFixed, ...extra], gOhms, gSoft));
      const runs = gOuts.length ? [
        ...runG(gOuts.map(s => ({ net: s, v: V, kind: 'pin' }))), ...runG(gOuts.map(s => ({ net: s, v: 0, kind: 'pin' }))),
        ...gOuts.length > 1 ? gOuts.flatMap(s => [...runG(gOuts.map(q => ({ net: q, v: q == s ? V : 0, kind: 'pin' }))), ...runG(gOuts.map(q => ({ net: q, v: q == s ? 0 : V, kind: 'pin' })))]) : [],
      ] : runG([]);
      const wild = s => gSoft.some(w => w.v && s.through(w) > ENDLESS), calm = runs.filter(s => !wild(s));
      return { g, gOhms, gSoft, gSw, gNets, gOuts, picked, partial: picked.partial, calm };
    });
    if (fullRun && partsNet.some(p => p.partial)) L.push(['check', 'Pinbin did not check every button combination', 'This plan has many buttons or switches. Pinbin checked them alone, in pairs, and all together, not every combination.', [...new Set(partsNet.filter(p => p.partial).flatMap(p => p.gSw.filter(w => w.press).map(w => w.o.id)))]]);
    const softFlow = e => Math.round(Math.max(0, ...partsNet.flatMap(p => p.gSoft.filter(w => w.o == e.o && (w.from == e.from && w.to == e.to || !w.one && w.from == e.to && w.to == e.from)).flatMap(w => p.calm.map(s => s.through(w))))) * 100) / 100;
    const hiV = v => Math.abs(v - 5) < .01 ? v * 1.05 : v, hiFixed = baseFixed.map(f => ({ ...f, v: hiV(f.v) })), Vhi = hiV(V);
    const softFlowHi = e => {
      let mx = 0;
      for (const p of partsNet) {
        const ws = p.gSoft.filter(w => w.o == e.o && (w.from == e.from && w.to == e.to || !w.one && w.from == e.to && w.to == e.from));
        if (!ws.length) continue;
        if (!p.calmHi) {
          const oh = p.gOhms.map(w => ({ ...w, ohm: w.ohm * .95 })), runH = extra => p.picked.map(c => lit(c, [], () => [...hiFixed, ...extra], oh, p.gSoft));
          const rs = p.gOuts.length ? [
            ...runH(p.gOuts.map(s => ({ net: s, v: Vhi, kind: 'pin' }))), ...runH(p.gOuts.map(s => ({ net: s, v: 0, kind: 'pin' }))),
            ...p.gOuts.length > 1 ? p.gOuts.flatMap(s => [...runH(p.gOuts.map(q => ({ net: q, v: q == s ? Vhi : 0, kind: 'pin' }))), ...runH(p.gOuts.map(q => ({ net: q, v: q == s ? 0 : Vhi, kind: 'pin' })))]) : [],
          ] : runH([]);
          p.calmHi = rs.filter(s => !p.gSoft.some(w => w.v && s.through(w) > ENDLESS));
        }
        for (const w of ws) for (const s of p.calmHi) mx = Math.max(mx, s.through(w));
      }
      return Math.round(mx * 100) / 100;
    };
    const pinOutAt = (s, v) => sum(partsNet.filter(p => p.gNets.has(s)).map(p => { const l = p.calm.filter(st => st.held(s)?.v === v).map(st => (v ? st.out(s) : -st.out(s)) * 1000); return l.length ? Math.max(...l) : 0; }));
    const railMinOut = n => sum(partsNet.filter(p => p.gNets.has(n)).map(p => { const l = p.calm.map(st => st.out(n) * 1000); return l.length ? Math.min(...l) : 0; }));
    const lowered = [];
    const plainH = runBWays.filter(w => !w.gate && !w.cap && (w.press || w.at || w.ohm !== undefined || !w.v && !w.ma));
    const powerComps = splitWays(plainH, ['GND', ...powNets, ...outs]).map(g => ({ nets: new Set(g.flatMap(w => [w.a, w.b])), sw: choices(g.filter(w => w.press || w.at)), res: g.filter(w => !w.press && !w.at).map(w => ({ ...w, ohm: w.ohm ?? 0 })) }));
    const railAt = (n, extra) => { const d = extra.find(e => e.net == n); if (d) return d.v; const c = powerComps.find(g => g.nets.has(n)); return c ? Math.max(-1, ...c.sw.map(s => solve(s, [], () => extra, c.res).of(n) ?? -1)) : -1; };
    // The legs that bring power into a part. Its record says it: what it needs goes from that leg to another one. The names of the legs differ from maker to maker, so they only help
    // A leg that only a signal pin feeds is no power leg if another leg of the part gets real power: then it is an input with its own limit
    const feedLegs = o => { const all = [...new Set([...(o.f.ways?.filter(w => w.ma && (w.one || /^GND/i.test(w.to) || o.legs[w.to] == 'GND')).map(w => w.from) || []), ...Object.keys(o.legs).filter(l => POW_LEG.test(l) && !o.f.gives?.includes(l))])], real = all.filter(l => o.legs[l] && railAt(o.legs[l], baseFixed) > .01); return real.length ? real : all; };
    const powLegsOf = o => {
      const m = feedLegs(o);
      return m.length ? m : Object.keys(o.legs).filter(l => !/^GND/i.test(l) && !o.f.gives?.includes(l));
    };
    const powerOf = o => {
      const legsP = powLegsOf(o), vs = legsP.map(l => o.legs[l]).filter(Boolean).map(n => { const v = railAt(n, baseFixed); return v > .01 ? v : outs.includes(n) ? V : 0; });
      return Math.max(0, ...vs);
    };
    function tooHigh(misfit) {
      const most = B.most ?? V;
      const senders = parts.filter(o => !misfit.has(o.id)).flatMap(o => { const v = powerOf(o), sends = o.f.gives || Object.keys(o.legs).filter(l => o.f.mark && isBus(o.legs[l])), l = [...new Set([...sends, ...Object.keys(o.legs).filter(l => isBus(o.legs[l]) && o.f.volts)])]; return v ? l.filter(x => o.legs[x] && !kindOf(o.legs[x])).map(x => [o.legs[x], o.f.sends ?? v, o]) : []; });
      const highSrcs = [...powNets.filter(p => voltsOf(p) > most).map(p => [p, voltsOf(p), null]), ...senders.filter(([, v]) => v > most)];
      const busNets = nets.filter(isBus), fixedH = ['GND', ...powNets, ...outs, ...busNets, ...senders.map(s => s[0])];
      const compsH = splitWays(plainH, fixedH).map(g => ({ g, nets: new Set(g.flatMap(w => [w.a, w.b])), sw: choices(g.filter(w => w.press || w.at)), res: g.filter(w => !w.press && !w.at).map(w => ({ ...w, ohm: w.ohm ?? 0 })) }));
      const atPin = (n, extra) => {
        const direct = extra.find(e => e.net == n); if (direct) return direct.v;
        const c = compsH.find(g => g.nets.has(n)); if (!c) return -1;
        return Math.max(-1, ...c.sw.map(s => solve(s, [], () => extra, c.res).of(n) ?? -1));
      };
      const allExtra = [...baseFixed, ...outs.map(s => ({ net: s, v: V, kind: 'pin' })), ...busNets.map(s => ({ net: s, v: V, kind: 'bus' })), ...senders.map(([m, v], i) => ({ net: m, v, kind: 's' + i }))];
      if (highSrcs.length) {
        const pinExtra = [...baseFixed, ...senders.map(([m, v], i) => ({ net: m, v, kind: 's' + i }))];
        for (const n of nets.filter(n => pins.includes(n) || isBus(n))) {
          const l = highSrcs.map(([m, v, o]) => { const solo = atPin(n, [{ net: 'GND', v: 0, kind: 'minus' }, { net: m, v, kind: 'hi' }]); return solo > .01 ? [Math.max(solo, atPin(n, pinExtra)), v, o] : null; }).filter(Boolean).sort((a, b) => b[0] - a[0])[0];
          if (l && l[0] <= most * 1.001) lowered.push(['none', `Pin ${pinLabel(n)} does not get too many volts`, `${l[2] ? `${cap0(l[2].me)} sends` : 'The + line gives'} ${l[1]} V. The resistors lower this to about ${+l[0].toFixed(1)} V, and ${B.me} can take ${most} V there.`, parts.filter(o => Object.values(o.legs).includes(n)).map(o => o.id)]);
          if (l && l[0] > most * 1.001) { const name = pinLabel(n); limit(`Too many volts for pin ${name}`, `${l[2] ? `${cap0(l[2].me)} can send ${l[1]} V` : `${l[1]} V can come`} to this pin, and ${B.me} can take ${most} V there. It can break. It needs two resistors that lower the volts, or a part in between.`, [...new Set([...(l[2] ? [l[2].id] : []), ...parts.filter(o => Object.values(o.legs).includes(n)).map(o => o.id)])], 'voltage:' + name); }
        }
      }
      for (const o of parts) {
        if (misfit.has(o.id)) continue;
        if (o.f.io !== undefined || o.f.volts) {
          const pLegs = new Set(feedLegs(o).filter(l => !isBus(o.legs[l]))), pV = powerOf(o);
          for (const [q, net] of Object.entries(o.legs)) {
            if (/^GND/i.test(q) || pLegs.has(q)) continue;
            const ex = o.f.gives?.includes(q) ? allExtra.filter(e => !(e.net == net && e.kind?.startsWith('s') && senders[+e.kind.slice(1)]?.[2] == o)) : allExtra;
            const vLeg = atPin(net, ex);
            if (vLeg <= 0) continue;
            if (o.f.io !== undefined && vLeg > o.f.io * 1.001) {
              if ((outs.includes(net) || isBus(net)) && V > o.f.io && Math.abs(vLeg - V) < .05) once('io' + o.id, () => limit(`${cap0(B.me)} sends too much to ${o.me}`, `Its signal pins can take ${o.f.io} V, and ${B.me} sends ${V} V. It needs a part in between that lowers this.`, [o.id]));
              else limit(`${cap0(o.me)} gets too much at ${q}`, `This leg can get ${+vLeg.toFixed(1)} V, and it can take ${o.f.io} V. More can break it. It needs two resistors that lower the volts, or a part in between.`, [o.id]);
            } else if (o.f.over !== undefined && pV > 0 && vLeg > pV + o.f.over + 1e-9) {
              limit(`${cap0(o.me)} gets too much at ${q}`, `This leg can take only ${o.f.over} V more than its power supply.`, [o.id]);
            } else if (o.f.io === undefined && o.f.over === undefined && o.f.volts && pV > 0 && vLeg > pV + .301 && fullRun) {
              L.push(['check', `Pinbin does not know what ${o.me} takes at ${q}`, `This leg can get ${+vLeg.toFixed(1)} V, and ${o.me} gets ${+pV.toFixed(1)} V. Its record has no io limit. ${ASK}`, [o.id]]);
            }
          }
        }
        if (o.f.hears > V || o.f.volts && powerOf(o) > V) { const mine = Object.entries(o.legs).filter(([, n]) => pins.includes(n) || isBus(n)); if (!mine.length) continue;
          if (powerOf(o) > most && !o.f.gives && o.f.sends === undefined && !mine.some(([, n]) => isBus(n))) L.push(['check', `Which pins of ${o.me} send?`, `It gets ${powerOf(o)} V, and a pin of ${B.me} can take only ${most} V. Its record does not say which of its pins send something. Ask your agent before you connect it.`, [o.id]]);
          if (mine.some(([l, n]) => outs.includes(n) && !o.f.gives?.includes(l))) { if (o.f.hears === undefined) L.push(['check', `Does ${o.me} notice ${V} V?`, `It gets ${powerOf(o)} V, and ${B.me} sends only ${V} V. Nobody has entered how many volts it needs to notice a signal. It breaks nothing, but it can fail.`, [o.id]]); else if (o.f.hears > V) stop(`${cap0(o.me)} does not notice ${V} V`, `It needs ${o.f.hears} V to notice a signal, and ${B.me} sends ${V} V. It needs a part in between.`, [o.id]); }
        }
      }
    }
    const idsOf = l => [...new Set(l.flatMap(f => f.ids))], through = e => facts.filter(f => f.q.includes(e)), together = l => Math.max(0, ...oneAt(l.filter(f => isFinite(f.i))).map(m => Math.min(shared(m, 0), shared(m.map(f => ({ ...f, q: [...f.q].reverse() })), 0))));
    for (const f of facts) {
      const led = f.q.find(e => e.max && !e.diode && !e.press), load = f.q.find(e => e.ma), gate = f.q.find(e => e.gate), diode = f.q.find(e => e.diode);
      if (f.i == Infinity) once('short' + f.ids.join(), () => diode && !led && !gate && !pow(f.end) ? limit(...openDiode(diode.o.me), f.ids) : led ? limit(`${cap0(led.o.me)} has no resistor`, `Nothing holds the electricity back, so far too much goes through ${led.o.me}.`, f.ids) : gate ? limit(`${cap0(gate.o.me)} has no resistor`, `Far too much can go from the pin into ${gate.o.me}. Both can break.`, f.ids) : pow(f.end) ? limit('Two supplies can touch', `${voltSay(f.src)} goes straight to ${voltSay(f.end)}. This can break ${B.me} and everything on it.`, f.ids) : (f.q.some(e => e.press) ? stop : limit)('Plus can touch minus', `${f.q.some(e => e.press) ? `When you use ${f.q.find(e => e.press).o.me}, plus` : 'Plus'} goes straight to minus. Wires can get very hot.`, f.ids, 'short:' + pinLabel(f.src)));
      else {
        let bad = false;
        for (const e of f.q) if (e.max && !e.diode && !e.press) {
          const i = softFlow(e);
          if (i > e.max + .01) { bad = true; once('led' + e.o.id, () => limit(`Too much goes through ${e.o.me}`, `About ${ma(i)} goes through ${e.o.me}. It can take ${e.max} mA. It needs a resistor with more Ω.`, idsOf(through(e)))); }
          else if (fullRun && i > 0) { const hi = softFlowHi(e); if (hi > e.max + .01) once('ledc' + e.o.id, () => L.push(['check', ...closeLight(e.o.me, ma(hi), e.max), idsOf(through(e))])); }
        }
        for (const e of f.q) if (e.diode && e.max) { const i = softFlow(e); if (i > e.max + .01) { bad = true; once('led' + e.o.id, () => limit(`Too much goes through ${e.o.me}`, `About ${ma(i)} goes through ${e.o.me}. It can take ${e.max} mA.`, idsOf(through(e)))); } }
        if (!bad && f.pin && load && f.i > B.pinMax) once('pin' + f.ids.join(), () => (said.add('pin ' + f.src).add('pin ' + f.end), limit(`${cap0(load.o.me)} needs more than a pin can give`, `It needs about ${ma(f.i)}, and a pin of ${B.me} can give ${B.pinMax} mA. It needs a transistor in between.`, f.ids, 'load:' + load.o.id)));
        else if (!bad && f.pin && !load && f.i > B.pinMax) {
          const pinNet = pow(f.src) ? f.end : f.src, pinFlow = Math.max(pinOutAt(pinNet, V), pinOutAt(pinNet, 0));
          if (pinFlow > B.pinMax + .01) once('pin' + f.ids.join(), () => (said.add('pin ' + f.src).add('pin ' + f.end), limit(`${cap0(f.q[0].o.me)} needs more than a pin can give`, `It needs about ${ma(pinFlow)}, and a pin of ${B.me} can give ${B.pinMax} mA. It needs a transistor in between.`, f.ids)));
        }
      }
    }
    for (const o of trans) {
      const gWay = o.f.ways.find(w => w.gate), cWay = o.f.ways.find(w => w.press && !w.gate);
      const cFacts = facts.filter(f => f.q.some(e => e.o == o && e.press)), iC = together(cFacts);
      if (iC > .01) {
        if (cWay.max && iC > cWay.max + .01) once('tmax' + o.id, () => limit(...transOver(o.me, ma(iC), cWay.max), [o.id, ...idsOf(cFacts).filter(id => id != o.id)]));
        else if (!cWay.max && fullRun) once('tnomax' + o.id, () => L.push(['check', ...transNoMax(o.me, ma(iC)), [o.id]]));
      }
      if (gWay.v !== undefined) {
        const gFacts = facts.filter(f => f.q.some(e => e.o == o && e.gate));
        if (iC > .01 && gFacts.length && gFacts.every(f => isFinite(f.i))) {
          const iB = Math.max(0, ...partsNet.flatMap(p => p.gSoft.filter(w => w.o == o && w.gate).flatMap(w => p.calm.map(s => s.through(w))))) || together(gFacts);
          if (gWay.gain && iB * gWay.gain < iC - .01) once('tbase' + o.id, () => limit(...transWeak(o.me, ma(iB), ma(iC), gWay.gain), [...new Set([o.id, ...idsOf(gFacts)])]));
          else if (fullRun && iB < iC / 10 - .01) once('tbase' + o.id, () => L.push(['check', ...transHot(o.me, ma(iB), ma(iC / 10)), [...new Set([o.id, ...idsOf(gFacts)])]]));
        }
      } else if (iC > .01 && o.legs[gWay.from] && o.legs[gWay.to]) {
        const gNet = o.legs[gWay.from], sNet = o.legs[gWay.to], extraG = [...baseFixed, ...outs.map(s => ({ net: s, v: V, kind: 'pin' }))];
        const cG = powerComps.find(g => g.nets.has(gNet)), cS = powerComps.find(g => g.nets.has(sNet));
        const vGS = cG && cG == cS ? Math.max(0, ...cG.sw.map(st => { const r = solve(st, [], () => extraG, cG.res), a = r.of(gNet), b = r.of(sNet); return a !== undefined && b !== undefined ? a - b : 0; })) : (() => { const vG = railAt(gNet, extraG), vS = cS ? Math.min(...cS.sw.map(st => solve(st, [], () => extraG, cS.res).of(sNet)).filter(v => v !== undefined)) : railAt(sNet, extraG); return vG >= 0 && vS >= 0 && isFinite(vS) ? vG - vS : 0; })();
        if (vGS > .01) {
          if (gWay.vgs === undefined && fullRun) once('mvgs' + o.id, () => L.push(['check', ...mosNoVgs(o.me), [o.id]]));
          else if (gWay.vgs !== undefined && vGS < gWay.vgs - .01) once('mvgs' + o.id, () => limit(...mosLow(o.me, `${+vGS.toFixed(1)} V`, gWay.vgs), [o.id]));
        }
      }
    }
    for (const o of parts) { const name = Object.entries(o.legs).find(([l, n]) => l.startsWith('GND') && pow(n)); if (name) once('back' + o.id, () => limit(...swapped(o.me), [o.id])); }
    for (const w of runBWays.filter(w => w.cap)) {
      const comp = partsNet.find(p => p.g.includes(w)), runs = comp?.calm?.length ? comp.calm : [solve([], [], () => [...baseFixed, ...outs.map(s => ({ net: s, v: V, kind: 'pin' }))], [])];
      const across = s => s.of(w.a) === undefined || s.of(w.b) === undefined ? undefined : s.of(w.a) - s.of(w.b);
      const top = Math.max(-Infinity, ...runs.map(s => across(s) ?? -Infinity)), back = Math.max(-Infinity, ...runs.map(s => across(s) === undefined ? -Infinity : -across(s))), peak = Math.max(top, back), me = cap0(w.o.me);
      if (w.one && back > .01) once('cap' + w.o.id, () => limit(`${me} is the wrong way around`, 'Its plus leg goes to minus. It can get hot and burst.', [w.o.id]));
      else if (peak > w.cap + 1e-9) once('cap' + w.o.id, () => limit(`${me} gets too much`, `It can get ${+peak.toFixed(1)} V, and it can take ${+w.cap.toFixed(1)} V. It can burst.`, [w.o.id]));
    }
    for (const e of runEdges) if (e.one && (e.ma || e.v) && !e.gate && !e.diode && !facts.some(f => f.q.some(x => x.o == e.o))) { const back = { ...e, a: e.b, b: e.a }; if (follow(runEdges.map(x => x == e ? back : x)).some(w => w[1].includes(back))) once('back' + e.o.id, () => limit(...(e.max ? dark : swapped)(e.o.me), [e.o.id])); }
    const askCoil = (o, e) => { if (!e.ma || e.v || e.coil !== undefined) return false; const mod = !!o.f.volts && (o.f.ways || []).every(w => /^GND/i.test(w.to) || /^GND/i.test(w.from)); return !mod || /\b(motor|relay|pump)\b/i.test(`${o.p?.type || ''} ${o.p?.name || ''} ${o.f.job || ''} ${o.me || ''}`); };
    for (const f of facts) for (const e of f.q) {
      if (e.coil) {
        const g = guardOf(runEdges, e, e.a, e.b, powNets);
        if (g.status == 'none') once('coil' + e.o.id, () => limit(...noDiode(e.o.me), [e.o.id]));
        else if (g.status == 'small') { const d = g.diodes[0]; once('coils' + e.o.id + d.o.id, () => limit(...smallDiode(d.o.me, e.o.me, d.max, Math.round(e.ma)), [e.o.id, d.o.id])); }
        else if (g.status == 'missing' && fullRun) { const d = g.diodes[0]; once('coilm' + e.o.id + d.o.id, () => L.push(['check', ...diodeNoMax(d.o.me, e.o.me, Math.round(e.ma)), [e.o.id, d.o.id]])); }
      } else if (fullRun && askCoil(e.o, e)) once('coil' + e.o.id, () => L.push(['check', ...whichCoil(e.o.me), [e.o.id]]));
    }
    {
      const hot = {}; for (const p of partsNet) for (const w of p.gOhms) if (w.ohm > 0) { const mw = Math.max(0, ...p.calm.map(s => s.of(w.a) === undefined || s.of(w.b) === undefined ? 0 : (s.of(w.a) - s.of(w.b)) ** 2 / w.ohm)); if (mw > (hot[w.o.id]?.w ?? 0)) hot[w.o.id] = { w: mw, e: w }; }
      const l = Object.values(hot); for (const { w, e } of l) if (e.watt && w > e.watt + 1e-9) limit(...tooHot(e.o.me, w, e.watt), [e.o.id]); else if (fullRun && e.watt && w > e.watt / 2 + 1e-9) L.push(['check', ...warmHot(e.o.me, w, e.watt), [e.o.id]]);
      const open = l.filter(({ w, e }) => !e.watt && w > MILD + 1e-9); if (open.length) L.push(['check', ...howHot(listOf(open.map(h => h.e.o.me)), Math.max(...open.map(h => h.w)), open.length > 1), open.map(h => h.e.o.id)]);
    }
    for (const s of outs) {
      if (said.has('pin ' + s)) continue;
      for (const [mine, flow] of [[facts.filter(f => f.src == s), pinOutAt(s, V)], [facts.filter(f => f.end == s), pinOutAt(s, 0)]]) {
        if (!mine.length) continue;
        const i = mine.some(f => f.q.some(e => e.ma)) ? Math.max(flow, together(mine)) : flow, on = idsOf(mine), load = on.map(id => cast[id]).filter(o => o.f.ways.some(w => w.max && !w.press || w.ma)).map(o => o.me);
        if (i <= B.pinMax + .01) continue;
        const who = load.length > 1 ? load : on.map(id => cast[id].me), one = who.length == 1; limit(`${cap0(listOf(who))} need${one ? 's' : ''} more than a pin can give`, `${one ? 'Two or more of its legs use' : 'They are on'} the same pin. Together they need about ${ma(i)}, and a pin of ${B.me} can give ${B.pinMax} mA. Each needs its own pin, or a transistor in between.`, on); break;
      }
    }
    for (const p of powNets) if (railMinOut(p) < -.01) limit(`Electricity goes backward into ${voltSay(p)}`, `Another source pushes electricity back into ${voltSay(p)} of ${B.me}. This can break ${B.me}.`, parts.filter(o => Object.values(o.legs).includes(p)).map(o => o.id));
    {
      const outOf = s => { const m = facts.filter(f => f.src == s && isFinite(f.i)); if (!m.length) return 0; const p = pinOutAt(s, V); return m.some(f => f.q.some(e => e.ma)) ? Math.max(p, together(m)) : p; };
      const inOf = s => { const m = facts.filter(f => f.end == s && isFinite(f.i)); if (!m.length) return 0; const p = pinOutAt(s, 0); return m.some(f => f.q.some(e => e.ma)) ? Math.max(p, together(m)) : p; };
      const from = l => sum(l.map(s => together(facts.filter(f => f.src == s)))), ownOut = sum(outs.map(outOf)), ownIn = sum(outs.map(inOf)), all = ownOut + from(powNets), on = idsOf(facts), most = 500 - (B.self ?? 100);
      if (!pr.battery && all > most + .01) limit('Everything together needs too much', `It is about ${Math.round(all)} mA, and the USB cable gives ${most} mA safely. It needs its own power, and Pinbin cannot plan that yet.`, on);
      if (!pr.battery && fullRun && B.self === undefined && all > 100) L.push(['check', `Pinbin does not know what ${B.me} needs for itself`, `The parts use about ${Math.round(all)} mA, and the record of ${B.me} does not say how much the board itself needs. ${ASK}`, on]);
      { // Each kind of wire: the most that goes through one of them
        const kinds = {}; for (const w of pr.wires()) if (w.k) { const i = together(facts.filter(f => carries(w, f))), k = kinds[w.k] ||= { i: 0, on: [] }; if (i > k.i + .01) Object.assign(k, { i, on: [w.id] }); else if (i > k.i - .01) k.on.push(w.id); }
        for (const [k, { i, on }] of Object.entries(kinds)) { const l = wireFlow(P[k], i); if (l?.[0] == 'stop') limit(l[1], l[2], on); else if (l && fullRun) L.push([...l, on]); }
      }
      const allPows = [...new Set([...Object.keys(B.hubs || {}).filter(pow), ...powNets, ...Object.keys(B.spare || {})])];
      for (const n of allPows) {
        const i = from([n]) + (voltsOf(n) == V ? ownOut : 0), spare = B.spare?.[n];
        const ids = idsOf(facts.filter(f => f.src == n || voltsOf(n) == V && outs.includes(f.src)));
        if (spare && i > spare + .01) limit(`The ${voltSay(n)} of ${B.me} is not enough`, `Everything on it together needs about ${Math.round(i)} mA, and ${B.me} can give ${spare} mA there.`, ids);
        // The solder solver also counts battery and cable loads and reports its own total.
        if (bread && fullRun && !spare && i > 1e-9) L.push(['check', `Pinbin does not know what the ${voltSay(n)} pin can give`, `The parts need about ${Math.ceil(i)} mA from it. The record of ${B.me} does not say how much it has left. ${ASK}`, ids]);
      }
      const outIds = idsOf(facts.filter(f => outs.includes(f.src))), inIds = idsOf(facts.filter(f => outs.includes(f.end)));
      if (B.all && ownOut > B.all + .01) limit('The pins together give too much', `It is about ${Math.round(ownOut)} mA, and all pins of ${B.me} together can give ${B.all} mA.`, outIds.length ? outIds : on);
      if (B.all && ownIn > B.all + .01) limit('The pins together take too much', `It is about ${Math.round(ownIn)} mA, and all pins of ${B.me} together can take ${B.all} mA.`, inIds.length ? inIds : on);
      if (fullRun && !B.all && Math.max(ownOut, ownIn) > 50) L.push(['check', `Pinbin does not know what all pins of ${B.me} can give`, `The pins use about ${Math.round(Math.max(ownOut, ownIn))} mA together, and the record of ${B.me} does not say their total limit. ${ASK}`, [...new Set([...outIds, ...inIds])]]);
      const boardPin = n => pr.plan.pin?.[n]?.slice(2) || B.bus?.[n] || B.same.find(s => s[0] == n)?.[0] || n;
      for (const g of B.groups || []) {
        const inG = outs.filter(s => g.pins.includes(boardPin(s))); if (!inG.length) continue;
        const gOut = sum(inG.map(outOf)), gIn = sum(inG.map(inOf));
        if (g.out && gOut > g.out + .01) limit('One group of pins gives too much', `These pins together give about ${Math.round(gOut)} mA, and that group on ${B.me} can give ${g.out} mA.`, idsOf(facts.filter(f => inG.includes(f.src))));
        if (g.in && gIn > g.in + .01) limit('One group of pins takes too much', `These pins together take about ${Math.round(gIn)} mA, and that group on ${B.me} can take ${g.in} mA.`, idsOf(facts.filter(f => inG.includes(f.end))));
      }
    }
    const misfit = new Set();
    for (const o of parts) {
      for (const w of o.f.ways || []) if (w.ma && o.f.volts && o.legs[w.from] != 'GND' && /^GND$/i.test(w.to) && o.legs[w.to] && o.legs[w.to] != 'GND') {
        stop(cap0(o.me) + ' has no ground', 'Its ground leg must go to ground on the main board.', [o.id], 'ground:' + o.id);
      }
      for (const [n] of o.f.legs || []) if (!o.legs[n] && !o.f.free?.includes(n)) stop(`${cap0(o.me)} has a leg without a wire`, `The plan does not say where leg ${n} goes.`, [o.id]);
      if (o.f.needs && o.f.needs != V) misfit.add(o.id) && stop(`${cap0(o.me)} does not fit ${V} V`, `${cap0(B.me)} works with ${V} V, and ${o.me} is made for ${o.f.needs} V.`, [o.id]);
      const gets = powLegsOf(o).map(l => o.legs[l]).filter(Boolean).map(n => { const v = railAt(n, baseFixed); return v > .01 ? v : outs.includes(n) ? V : 0; }).filter(v => v > 0);
      if (o.f.volts) for (const v of new Set(gets)) if (v < o.f.volts[0] || v > o.f.volts[1]) {
        misfit.add(o.id);
        limit(`${cap0(o.me)} does not fit ${v} V`, `It gets ${v} V from ${B.me}, and it is made for ${o.f.volts[0] == o.f.volts[1] ? o.f.volts[0] : `${o.f.volts[0]} to ${o.f.volts[1]}`} V.`, [o.id], 'supply:' + o.id);
      }
      if (bread && fullRun && !o.f.ways?.length) L.push(['check', `Pinbin has no numbers for ${o.me}`, 'Nobody has entered how much electricity it needs, so no check covers it. Ask your agent for the maker’s sheet before you add power.', [o.id]]);
    }
    for (const n of nets) if (bread && !kindOf(n) && !pins.includes(n) && !isBus(n) && parts.filter(o => Object.values(o.legs).includes(n)).length < 2) { const o = parts.find(o => Object.values(o.legs).includes(n)); stop(`${cap0(o.me)} has a wire that goes nowhere`, `Nothing else uses the connection ${n}, and the program does not name it.`, [o.id]); }
    // Two things that push against each other: gives leg on GND/power/output pin, or two gives legs together
    const readsToo = n => pinModeOf(program, n, 'INPUT\\w*') || says(program, n, '(?:digitalRead|analogRead|pulseIn(?:Long)?)');
    for (const o of parts) for (const l of o.f.gives || []) {
      const net = o.legs[l]; if (!net || isBus(net)) continue;
      if (kindOf(net)) stop(`${cap0(o.me)} pushes against ${net == 'GND' ? 'ground' : voltSay(net)}`, `Leg ${l} sends a signal, and it goes straight to ${net == 'GND' ? 'ground' : voltSay(net)}. This can break ${o.me}.`, [o.id]);
      else if (outs.includes(net)) {
        const bothOk = o.f.both?.includes(l);
        if (!readsToo(net)) {
          if (!bothOk || fullRun) stop(`${cap0(o.me)} and pin ${pinLabel(net)} push against each other`, `Leg ${l} of ${o.me} sends a signal, and pin ${pinLabel(net)} of ${B.me} also sends one. This can break one of them.`, [o.id]);
        } else if (!bothOk && fullRun) {
          L.push(['check', `${cap0(o.me)} and pin ${pinLabel(net)} share a wire`, `Leg ${l} of ${o.me} sends a signal, and the program both writes and reads pin ${pinLabel(net)}. If both send at the same time, one can break. Ask your agent if this leg shares one wire.`, [o.id]]);
        }
      }
    }
    if (fullRun) for (const n of nets) if (!kindOf(n) && !isBus(n)) {
      const drv = parts.flatMap(o => (o.f.gives || []).filter(l => o.legs[l] == n).map(l => [o, l]));
      if (drv.length > 1 && drv.some(([o, l]) => !o.f.both?.includes(l))) L.push(['check', 'Two parts send on the same wire', `${cap0(listOf([...new Set(drv.map(d => d[0].me))]))} both send a signal on the same wire. If they send different signals at the same time, one can break. Ask your agent if they may share a wire.`, [...new Set(drv.map(d => d[0].id))]]);
    }
    if (fullRun) for (const n of sureIns) {
      const hasUp = pinModeOf(program, n, 'INPUT_PULLUP') || pinModeOf(program, n, 'INPUT') && says(program, n, 'digitalWrite'), hasDown = pinModeOf(program, n, 'INPUT_PULLDOWN');
      const reach = allowPress => { const seen = [n], r = { gnd: false, pow: false, driven: false, viaPressGnd: false, viaPressPow: false }, walk = (a, viaP) => { if (a == 'GND') { if (viaP) r.viaPressGnd = true; else r.gnd = true; return; } if (pow(a)) { if (viaP) r.viaPressPow = true; else r.pow = true; return; } if (!viaP && parts.some(o => o.f.gives?.some(l => o.legs[l] == a))) r.driven = true; for (const e of edges) if (e.a == a && (e.ohm !== undefined || allowPress && e.press)) { const k = e.b + (viaP || !!e.press); if (!seen.includes(k)) { seen.push(k); walk(e.b, viaP || !!e.press); } } }; walk(n, false); return r; };
      const r = reach(true), on = parts.filter(o => Object.values(o.legs).includes(n)).map(o => o.id), label = pinLabel(n);
      if (!hasUp && !hasDown && !r.gnd && !r.pow && !r.driven) {
        const how = r.viaPressPow && !r.viaPressGnd ? 'The program must use INPUT_PULLDOWN, or add a resistor to ground. Tell your agent.' : 'The program must use INPUT_PULLUP. Tell your agent.';
        L.push(['stop', `Pin ${label} has nothing to rest on`, `The program reads this pin, but nothing keeps it at plus or minus while the switch is open. It would jump. ${how}`, on]);
      } else if (hasUp && r.viaPressPow && !r.viaPressGnd && !r.gnd && !r.driven) {
        stop(`Pin ${label} never changes`, 'The program pulls this pin up with INPUT_PULLUP, and the button also connects it to plus. Connect the button to ground, or use INPUT_PULLDOWN.', on);
      } else if (hasDown && r.viaPressGnd && !r.viaPressPow && !r.pow && !r.driven) {
        stop(`Pin ${label} never changes`, 'The program pulls this pin down with INPUT_PULLDOWN, and the button also connects it to ground. Connect the button to plus, or use INPUT_PULLUP.', on);
      }
    }
    tooHigh(misfit);
    if (fullRun && bread) L.push(...astray(pr));
    if (bread && fullRun && !L.some(l => l[0] == 'stop')) {
      L.push(...lowered);
      for (const f of facts) for (const e of f.q) {
        const wire = pr.wires().filter(w => w.net == f.src && !kindOf(w.net)).map(w => w.id), src = l => [...new Set(l.flatMap(srcKeys))].slice(0, 2).join(' ');
        if (e.max && !e.diode && !e.press) once('ok' + e.o.id, () => L.push(['none', `${cap0(e.o.me)} has a resistor`, `${through(e).length > 1 ? 'At most' : `With ${val(f.ohm, 'Ω')}, about`} ${Math.round(together(through(e)))} mA goes through ${e.o.me}. It can take ${e.max} mA${f.pin ? `, and a pin of ${B.me} can give ${B.pinMax} mA` : ''}.`, [...idsOf(through(e)), ...wire], src([e.o]) + ' ' + data.board]));
        if (e.gate) { const load = facts.find(g => g != f && g.q.some(x => x.o == e.o && !x.gate))?.q.find(x => x.ma || x.max && !x.press)?.o; if (load) once('ok' + e.o.id, () => L.push(['none', `${cap0(load.me)} does not load the pin`, `The pin sends only about ${Math.round(f.i)} mA into ${e.o.me}. ${cap0(load.me)} gets its power from the + line.${load.f.open ? ' ' + load.f.open : ''}`, [load.id, ...f.ids, ...wire], src([load]) + ' ' + data.board])); }
        if (e.sense) once('ok' + e.o.id, () => L.push(['none', `Almost nothing goes through ${e.o.me}`, `Even in bright light, it is ${ma(f.i)} at most. The ${val(f.ohm, 'Ω')} resistor holds the rest back.`, f.ids, src([e.o])]));
      }
      const isPassiveHand = o => o.f.hand && !o.f.volts && !o.f.gives?.length && o.f.ways?.length && o.f.ways.every(w => (w.press || w.at || w.ohm !== undefined) && !w.ma && !w.v && !w.coil && !w.gate && !w.cap && !w.one) && Object.values(o.legs).every(n => n == 'GND' || roles[n] == 'in');
      const hands = parts.filter(o => isPassiveHand(o) && !ways.some(w => w[1].some(e => e.o == o))), one = hands.length == 1; if (hands.length) L.push(['none', `${cap0(listOf(hands.map(o => o.me)))} get${one ? 's' : ''} no power wire`, `${one ? 'It only connects' : 'They only connect'} a signal wire to ground when you use ${one ? 'it' : 'them'}. No wire brings ${one ? 'it' : 'them'} power, so a wrong turn cannot break ${one ? 'it' : 'them'}.`, hands.flatMap(o => [o.id, ...pr.wiresOf(o.id)]), src2(hands)]);
      L.push(['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. A loose wire on your real board still can, so do the beep test before you add power.', pr.wires().filter(w => w.slot.startsWith('in ')).map(w => w.id)]);
    }
    return L;
  }

  const L = analyze(sureOuts, true);
  if (maybeOuts.length) {
    const key = c => c[1] + '|' + c[2], baseStops = new Set(L.filter(c => c[0] == 'stop').map(key)), seenSingle = new Set(), clean = b => b.replace(/ Do not build this\. Tell your agent\.$/, '');
    const rank = c => /touch|no resistor|wrong way|push against|gets too much|sends too much|Too many volts/.test(c[1]) ? 0 : /no diode|more than a pin|must give too much|too hot/.test(c[1]) ? 1 : 2;
    const addCheck = (title, found, prefix) => {
      const severe = found.some(c => limits.has(c));
      const top = [...found].sort((a, b) => Number(limits.has(b)) - Number(limits.has(a)) || rank(a) - rank(b)).slice(0, 2);
      L.push([severe ? 'stop' : 'check', title, `${prefix}: ${top.map(c => `${c[1]}. ${clean(c[2])}`).join(' ')}`, [...new Set(found.flatMap(c => c[3] || []))]]);
    };
    for (const m of maybeOuts) {
      const found = analyze([...sureOuts, m], false).filter(c => c[0] == 'stop' && !baseStops.has(key(c)));
      if (!found.length) continue;
      for (const c of found) seenSingle.add(key(c));
      addCheck(`Pinbin cannot read from the program what pin ${pinLabel(m)} does`, found, 'If this pin gives power');
    }
    if (maybeOuts.length > 1) {
      const found = analyze([...sureOuts, ...maybeOuts], false).filter(c => c[0] == 'stop' && !baseStops.has(key(c)) && !seenSingle.has(key(c)));
      if (found.length) addCheck('Pinbin cannot read from the program what these pins do', found, 'If these pins give power');
    }
  }
  const checks = L.filter(c => c[0] != 'none');
  if (checks.length) {
    const clash = (c, re) => checks.some(k => re.test(`${k[1]} ${k[2]}`) && (!c[3]?.length || !k[3]?.length || c[3].some(id => k[3].includes(id))));
    return L.filter(c => c[0] != 'none'
      || !(c[1] == 'Plus and minus do not touch' && checks.some(k => /Plus can touch minus|Two supplies can touch/.test(`${k[1]} ${k[2]}`)))
      && !(/has a resistor$/.test(c[1]) && clash(c, /cannot read from the program|Too much goes through|has no resistor|close to its limit/))
      && !(/does not load the pin$/.test(c[1]) && clash(c, /cannot read from the program|can switch|can get hot|turn all the way on|no diode|more than a pin/))
      && !(/^Almost nothing goes through /.test(c[1]) && clash(c, /cannot read from the program|how hot|too hot/))
      && !(/does not get too many volts$/.test(c[1]) && clash(c, /cannot read from the program|too much|Too many volts/)));
  }
  return L;
}
const src2 = l => [...new Set(l.flatMap(srcKeys))].slice(0, 1).join(' ');
// Which wire carries what? Take one wire away: it carries what goes from one of the two sides to the other. carrier(pr)(wire, way): does this way go through this wire? If the layout does not say it, the answer is yes
function carrier(pr) {
  const B = pr.main?.f || FIT[pr.data.board], pin = p => stripOf(pr.pinAt?.(`${B.mark}.${p}`) || `${B.mark}.${p}`), all = pr.wires(), cuts = {}, marks = Object.fromEntries(Object.entries(pr.loose || {}).map(([m, id]) => [id, m]));
  const cut = w => cuts[w.id] ||= (() => { const u = unionOf(); for (const x of all) if (x.id != w.id) u.join(stripOf(x.a), stripOf(x.b)); for (const s of B.same || []) s.slice(1).forEach(p => u.join(pin(s[0]), pin(p))); for (const h in B.hubs) B.hubs[h].forEach(p => u.join(pin(B.hubs[h][0]), pin(p))); return u.root(stripOf(w.a)) == u.root(stripOf(w.b)) ? 'around' : u; })();
  const boardAt = n => B.hubs?.[n] ? pin(B.hubs[n][0]) : pr.plan.pin?.[n] && pin(pr.plan.pin[n].slice(2)), legAt = (e, n) => { const l = e.o.legs[e.from] == n ? e.from : e.to, k = marks[e.o.id] ? `${marks[e.o.id]}.${l}` : pr.LEG?.[`${e.o.id}.${l}`]; return k && stripOf(k); };
  return (w, f) => {
    const at = [[f.src, boardAt(f.src), legAt(f.q[0], f.src)], ...f.q.slice(1).map((e, i) => [e.a, legAt(f.q[i], e.a), legAt(e, e.a)]), [f.end, legAt(f.q.at(-1), f.end), boardAt(f.end)]].filter(([n]) => n == w.net);
    return at.some(([, a, b]) => { if (!a || !b) return true; const u = cut(w); return u == 'around' || u.root(a) != u.root(b); });
  };
}
// Do the wires of the layout really make the connections of the project, and no others? Follow the strips, the wires and the sockets.
function astray(pr) {
  const u = unionOf(), B = pr.main?.f || FIT[pr.data.board], L = [], pin = p => stripOf(pr.pinAt?.(`${B.mark}.${p}`) || `${B.mark}.${p}`); for (const w of pr.wires()) u.join(stripOf(w.a), stripOf(w.b)); for (const s of B.same) s.slice(1).forEach(p => u.join(pin(s[0]), pin(p))); for (const h in B.hubs) B.hubs[h].forEach(p => u.join(pin(B.hubs[h][0]), pin(p)));
  const net = {}; for (const [l, k] of Object.entries(pr.LEG)) { const [id, n] = l.split('.'); if (id == pr.data.board) { if (!Object.values(B.hubs).flat().includes(n) && !Object.values(pr.plan.pin || {}).includes(`${B.mark}.${n}`)) net[`alone ${l}`] = [[stripOf(k), id]]; continue; } (net[pr.cast[id].legs[n] || `alone ${l}`] ||= []).push([stripOf(k), id]); } for (const [m, id] of Object.entries(pr.loose)) if (pr.cast[id]) for (const [n, q] of Object.entries(pr.cast[id].legs)) (net[q] ||= []).push([`${m}.${n}`, id]);
  for (const h in B.hubs) (net[h] ||= []).push([pin(B.hubs[h][0]), pr.data.board]); for (const [n, p] of Object.entries(pr.plan.pin || {})) if (net[n] && !kindOf(n)) net[n].push([pin(p.slice(2)), pr.data.board]);
  const owner = {}; for (const n in net) { const r = [...new Set(net[n].map(x => u.root(x[0])))], ids = [...new Set(net[n].map(x => x[1]))]; if (r.length > 1) L.push(['stop', `${cap0(pr.cast[ids[0]]?.me || B.me)} has a missing wire`, 'Two points that belong together are not connected in this plan. Do not build it. Tell your agent.', ids]); for (const x of r) { if (owner[x] && owner[x][0] != n) L.push(['stop', 'Two connections touch', 'This plan joins two points that must stay apart. Do not build it. Tell your agent.', [...new Set([...ids, ...owner[x][1]])]]); owner[x] ||= [n, ids]; } }
  return L;
}
export const pinUse = (part, key) => Object.values(PLAN).filter(p => p.made && !p.draft).flatMap(p => { const m = Object.keys(p.loose).find(m => (p.cast[p.loose[m]]?.part || p.loose[m]) == part), w = m ? p.wires().find(w => [w.a, w.b].includes(`${m}.${key}`)) : p.main?.id == part && p.wires().find(w => w.pin == `U.${key}`); return w ? [`In ${p.name}, it is for: ${w.t}.`] : []; }).join(' '); // What a pin does in each project
