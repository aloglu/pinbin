// From a project's data to everything on its page: wires, steps, checks, help, drawings and the program. No project is named here.
// The agent sends the parts, what connects to what, a program and a few words. The planner or a person adds a layout. The rest follows from the part records, as fit.js reads them.
import { ROWY, hole, railHas } from './drawing.js';
import { BLACK, BLUE, BROWN, GREEN, GRAY, ORANGE, P, PLAN, PURPLE, RED, WHITE, YEL, asBuilt, cap0, colorChecks, colorOf, val } from './core.js';
import { srcKeys } from './sources.js';
import { APART, OFF, act, meterStep, place } from './steps.js';
import { awayFrom, clashes } from './clearance.js';
import { FIT, QUARTER, ROW_AT, hasBands, legsAt, shapesAt } from './fit.js';
import { flatOf } from './project-drawing.js';

const stripOf = k => k[1] == '.' ? k : /^[tb][np]/.test(k) ? k.slice(0, 2) : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1), HUB = { GND: 'gnd', '5V': 'pow' };
const unionOf = () => { const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]); return { join: (a, b) => { up[f(a)] = f(b); }, root: f }; };
const SIGNAL = [BLUE, YEL, GREEN, WHITE, BROWN, ORANGE, PURPLE, GRAY], low0 = t => t[0].toLowerCase() + t.slice(1), listOf = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);

// The parts of a project, with their records. Two of the same part get a number.
export function castOf(data) {
  const l = Object.entries(data.with).map(([id, o]) => ({ stage: 0, ...o, id, f: FIT[o.part] || {} })), same = o => l.filter(q => q.part == o.part), no = o => same(o).length > 1 ? ' ' + (same(o).indexOf(o) + 1) : '';
  for (const o of l) { const p = P[o.part]; if (!p) throw Error('No record of ' + o.part); if (!o.f.legs) throw Error(`The record of ${o.part} does not say where its legs are`); o.p = p; o.job ||= (o.f.job || p.name) + no(o); o.name ||= p.name.split(',')[0] + no(o); if (!o.me) { const m = o.f.me || 'the ' + low0(p.name.split(',')[0]); o.me = no(o) ? m.replace(/^the /, '') + no(o) : m; } }
  return Object.fromEntries(l.map(o => [o.id, o]));
}
// What a pin must be able to do follows from the program.
export const says = (program, net, f) => new RegExp(`\\b${f}\\s*\\(\\s*(?:digitalPinToInterrupt\\s*\\(\\s*)?${net}\\b`).test(program);
// The program without the words in comments and texts. Each sign keeps its place
const bare = program => program.replace(/(\x22|\x27)(?:\\.|(?!\1)[^\\\n])*\1|\/\/[^\n]*|\/\*[^]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
const isRes = o => hasBands(o.p.fit?.ohm);
const isPin = (program, net) => new RegExp(`\\b${net}\\s*=\\s*A?\\d+\\s*;`).test(program);
const jobOf = (program, net) => says(program, net, 'attachInterrupt') ? 'notice' : says(program, net, 'analogRead') ? 'measure' : says(program, net, 'analogWrite') ? 'dim' : 'any';

// What the planner has to solve: parts, connections and possible pins, without any place
export function needOf(data, program, start = {}) {
  const all = castOf(data), B = FIT[data.board], m = B.mark, loose = Object.values(all).filter(o => o.f.mark), boards = [{ id: data.board, f: B }, ...loose], byMark = Object.fromEntries(boards.map(o => [o.f.mark, o])), nets = {}, bus = Object.fromEntries(B.same.map(l => [l[0], l]));
  const names = [...new Set(['GND', '5V', ...loose.flatMap(o => Object.values(o.legs)), ...Object.keys(data.nets || {}), ...Object.values(all).flatMap(o => Object.values(o.legs))])], jobs = names.filter(n => !HUB[n] && !bus[n] && isPin(program, n)).map(n => [n, jobOf(program, n)]), quick = jobs.some(j => j[1] == 'notice');
  for (const n of names) {
    const on = loose.flatMap(o => Object.entries(o.legs).filter(l => l[1] == n).map(l => o.f.mark + '.' + l[0])), used = Object.values(all).filter(o => !o.f.mark && Object.values(o.legs).includes(n)), st = Math.min(...used.map(o => o.stage)); if (HUB[n] && !on.length && !used.length) continue; // Nothing here needs it
    const job = jobs.find(j => j[0] == n)?.[1], N = nets[n] = {};
    if (HUB[n]) Object.assign(N, { kind: HUB[n], hub: n == 'GND' ? ['tn', 'bn'] : ['tp', 'bp'], pins: B.hubs[n].map(p => m + '.' + p), on }); else if (bus[n]) Object.assign(N, { pins: bus[n].map(p => m + '.' + p), on }); else if (job) N.pins = B.can[job].filter(p => job != 'any' || !quick || !B.can.notice.includes(p)).map(p => m + '.' + p);
    if (!HUB[n] && !on.length && st > 0 && isFinite(st)) N.stage = st;
  }
  const spot = (o, d) => { const [x, y] = o.f.at, [i, j] = d[o.f.mark] || [0, 0]; return [x + i, y + j]; }, eye = loose.find(o => o.f.sight);
  return {
    point: k => k[1] != '.' ? hole(k) : byMark[k[0]].f.pin[k.slice(2)].map((v, i) => v + byMark[k[0]].f.at[i]), wire: k => byMark[k[0]].f.wire || 'mm', desk: Object.fromEntries(boards.map(o => [o.f.mark, o.f.slide])),
    ...(eye ? { sight: d => { const [x, y] = spot(eye, d), [a, b, w, h] = eye.f.sight; return { x: x + a, y: y + b, w, h }; } } : {}), // The strip in front of a screen. A high wire there hides the text.
    rooms: d => [...boards.map(o => { const [x, y] = spot(o, d), [l, t, r, b] = o.f.room; return [o.id, [x - l, y - t, x + o.f.size[0] + r, y + o.f.size[1] + b]]; }), ['bread', [0, 0, 84, 54]]],
    path: (w, a, b) => byMark[w.a[0]]?.f.path && w.a[1] == '.' ? byMark[w.a[0]].f.path(a, b) : null, nets, apart: data.apart || [], start,
    parts: Object.fromEntries(Object.values(all).filter(o => !o.f.mark).map(o => [o.id, { ...o.f, stage: o.stage, net: o.legs }])),
  };
}

// ---- The light test. Pinbin adds it to every program with an LED: two blinks when the program starts. Then a broken or turned LED does not look like another mistake.
export function glowsOf(data, program) { // Which pin lights each LED, and whether that pin must be HIGH for it. Only resistors may be in between.
  const cast = Object.values(castOf(data)), over = n => { const s = [n]; for (const x of s) for (const o of cast) for (const w of o.f.ways || []) if (w.ohm && !w.sense) for (const [a, b] of [[w.from, w.to], [w.to, w.from]]) if (o.legs[a] == x && !HUB[x] && !s.includes(o.legs[b])) s.push(o.legs[b]); return s; };
  return cast.filter(o => o.f.hello).map(o => { const a = over(o.legs.plus), b = over(o.legs.minus), pin = l => l.find(n => !HUB[n] && isPin(program, n)); return { o, pin: b.includes('GND') ? pin(a) : a.includes('5V') ? pin(b) : undefined, high: b.includes('GND') }; });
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
  const hello = withHello(data, code); code = hello.program;
  const all = castOf(data), cast = Object.values(all), B = { id: data.board, f: FIT[data.board], ...FIT[data.board], stage: 0 }, need = needOf(data, code), parts = cast.filter(o => !o.f.mark), loose = cast.filter(o => o.f.mark), boards = Object.fromEntries([B, ...loose].map(o => [o.f.mark, o]));
  const placeOf = o => plan.place[o.id], legsOf = o => legsAt(o.f, placeOf(o)).map(([n, x, y]) => [n, ROW_AT[y] + x]), LEG = {}; for (const o of parts) for (const [n, k] of legsOf(o)) LEG[o.id + '.' + n] = k;
  const point = k => { if (k[1] != '.') return hole(k); const p = need.point(k), d = plan.desk?.[k[0]] || [0, 0]; return [p[0] + d[0], p[1] + d[1]]; }, moved = o => { const d = plan.desk?.[o.f.mark] || [0, 0]; return [o.f.at[0] + d[0], o.f.at[1] + d[1]]; };
  const show = k => k[1] == '.' ? k.slice(2).replace(/^(GND)\d$/, '$1') : '', pinOf = n => show(plan.pin?.[n] || '');
  const shapes = parts.flatMap(o => shapesAt(o.f, placeOf(o)).map(s => [o, s]));
  // ---- Words for a place. They come from the numbers, so they are right for every layout.
  const printed = o => o.f.printed ?? (o.p.fit && !o.p.fit.like && !o.p.fit.ohm && !o.f.row && o.f.legs.length > 2); // The names of its pins stand on it, as on a module. A record that says nothing about this: a part with a row of plain legs has none
  const legWord = (o, n) => { if (o.f.say?.[n]) return o.f.say[n]; if (printed(o)) return n + ' pin'; const r = (o.f.row || []).map(q => [q, hole(LEG[o.id + '.' + q])[0]]); if (!r.some(q => q[0] == n) || Math.abs(r[0][1] - r.at(-1)[1]) < 1) return ''; const i = r.sort((a, b) => a[1] - b[1]).findIndex(q => q[0] == n); return (r.length == 2 ? ['left', 'right'] : ['left', 'middle', 'right'])[i] + ' leg'; };
  const say = (k, slot) => {
    if (k[1] == '.') { const o = boards[k[0]], n = k.slice(2), t = o.f.near?.[n]; return `${show(k)} on ${o.me}${t ? ', ' + t : ''}`; }
    if (/^[tb][np]/.test(k)) return `the ${k[1] == 'n' ? '−' : '+'} line at the ${k[0] == 't' ? 'back' : 'front'}`;
    const l = Object.entries(LEG).filter(([, h]) => stripOf(h) == stripOf(k)).map(([id, h]) => [...id.split('.'), h]), [id, n, h] = l.find(x => slot.startsWith(x[0] + '.')) || l[0] || []; if (!id) return 'hole ' + k;
    const o = all[id], w = legWord(o, n); return `hole ${k}, ${ROWY[k[0]] < ROWY[h[0]] ? 'behind' : 'in front of'} ${w ? `the ${w} of ` : ''}${o.me}`;
  };
  // ---- Wires
  const colors = {}; { let i = 0; for (const n in need.nets) if (!HUB[n] && plan.wires.some(w => w.net == n)) colors[n] = SIGNAL[i++ % SIGNAL.length]; }
  const drives = n => { const seen = new Set([n]); let at = [n]; while (at.length) { const o = parts.find(o => o.f.ways?.some(w => at.includes(o.legs[w.from]) || at.includes(o.legs[w.to])) && !isRes(o)); if (o) return o; const more = parts.filter(o => Object.values(o.legs).some(q => at.includes(q))).flatMap(o => Object.values(o.legs)).filter(q => !HUB[q] && !seen.has(q)); more.forEach(q => seen.add(q)); at = more; } return null; }; // The first real part behind the resistors
  const own = (o, n) => all[o]?.f.why?.[n] && fill(all[o].f.why[n], all[o]), named = (net, x) => data.nets?.[net]?.[x];
  const base = plan.wires.map(w => {
    const job = HUB[w.net] || 'sig', st = w.st ?? need.nets[w.net].stage ?? 0, off = w.slot[1] == '.' ? boards[w.slot[0]] : null, [i, n] = w.slot.split('.'), rail = w.slot.startsWith('in ') ? w.slot.slice(3) : ''; let t, why;
    if (rail) { t = `${B.job} ${job == 'gnd' ? 'ground' : 'power'}` + (plan.wires.filter(v => v.net == w.net && v.slot.startsWith('in ')).length > 1 ? rail[0] == 't' ? ', back' : ', front' : ''); why = B.f.why?.[w.net] || ''; }
    else if (off) { t = job == 'sig' ? `${off.job}, ${n}` : `${off.job} ${job == 'gnd' ? 'ground' : 'power'}`; why = off.f.why?.[n] || ''; }
    else if (job != 'sig') { const o = all[i]; t = `${o.job} ${job == 'gnd' ? 'ground' : 'power'}`; why = o.why?.[n] || own(i, n) || (job == 'gnd' ? `It is the way back for the electricity that goes through ${o.me}.` : `${cap0(o.me)} gets its power from here.`); }
    else if (/<$/.test(w.slot)) { const e = [w.a, w.b].map(k => all[Object.entries(LEG).find(l => stripOf(l[1]) == stripOf(k))[0].split('.')[0]].job); t = `${e[0]} to ${low0(e[1])}`; why = 'It connects two parts that do not sit next to each other.'; }
    else { const leg = Object.keys(LEG).find(l => stripOf(LEG[l]) == stripOf(w.a))?.split('.') || [], o = drives(w.net) || all[leg[0]], out = new RegExp(`\\bpinMode\\s*\\(\\s*${w.net}\\s*,\\s*OUTPUT`).test(code); t = named(w.net, 'name') || (printed(o) && Object.keys(o.legs).some(l => o.legs[l] == w.net) ? `${o.job}, ${Object.keys(o.legs).find(l => o.legs[l] == w.net)}` : `${o.job} signal`); why = named(w.net, 'why') || own(...leg) || (out ? `${cap0(B.me)} turns ${o.me} on through this wire.` : `${cap0(B.me)} notices ${o.me} through this wire.`); }
    return { ...w, id: w.id || `${job[0]}-${w.slot.replace(/ /g, '_')}`, st, job, c: HUB[w.net] ? w.net == 'GND' ? BLACK : RED : colors[w.net], t, why };
  });
  for (const w of base) { const l = base.filter(v => v.t == w.t); if (l.length > 1) l.forEach((v, i) => { v.t += ' ' + (i + 1); }); Object.assign(w, { A: say(w.a, w.slot), B: say(w.b, w.slot) }); }
  base.sort((a, b) => a.st - b.st || 'gsp'.indexOf(a.job[0]) - 'gsp'.indexOf(b.job[0]) || plan.order.indexOf(a.slot) - plan.order.indexOf(b.slot));
  const wires = () => asBuilt(data.id, base), wiresOf = id => base.filter(w => { const m = all[id].f.mark; return [w.a, w.b].some(k => m ? k.startsWith(m + '.') : Object.entries(LEG).some(([l, h]) => l.startsWith(id + '.') && stripOf(h) == stripOf(k))); }).map(w => w.id);
  // ---- Words with holes, sockets and colors in them
  function fill(t, o, more = {}) {
    const ref = x => { const [a, b] = x.split('.'); return b ? [all[a], b] : o?.legs?.[x] !== undefined || o && LEG[o.id + '.' + x] ? [o, x] : [null, x]; }, netOf = x => { const [q, n] = ref(x); return q ? q.legs[n] : n; };
    const way = ([x, y]) => Math.abs(y) >= Math.abs(x) ? y < 0 ? 'back' : 'front' : x < 0 ? 'left' : 'right';
    return t.replace(/\{([^{}]+)\}/g, (_, s) => {
      const [op, ...a] = s.split(' '); if (more[s] !== undefined) return more[s]; if (s == 'me') return o.me; if (s == 'Me') return cap0(o.me);
      if (s == 'flat') return { back: 'away from you', front: 'toward you', left: 'to the left', right: 'to the right' }[way(QUARTER(o.f.flat, placeOf(o).turn))];
      if (op == 'side') { const c = shapes.find(q => q[0] == o)[1], m = a.map(n => hole(LEG[o.id + '.' + n])), x = m.reduce((v, p) => v + p[0], 0) / m.length - (c.x ?? c.a[0]), y = m.reduce((v, p) => v + p[1], 0) / m.length - (c.y ?? c.a[1]); return 'to the ' + way([x, y]); }
      if (op == 'pin') return pinOf(netOf(a[0])); if (op == 'color' || op == 'colour') return colorOf(wires().find(w => w.net == netOf(a[0]) && w.b[1] == '.').c);
      if (op == 'at') { const [q, n] = ref(a[0]); if (q?.f.mark) { const k = `${q.f.mark}.${n}`, w = base.find(w => [w.a, w.b].includes(k)), end = w && (w.a == k ? w.b : w.a); if (!end) throw Error(`${data.id}: no wire goes to ${s.slice(3)}`); return show(end) || end; } // A screen has no hole of its own, so this is the other end of its wire
        const k = q ? LEG[q.id + '.' + n] : null, w = base.find(w => q ? stripOf(w.a) == stripOf(k) || stripOf(w.b) == stripOf(k) : w.net == n && w.a[1] != '.'); if (!w && !k) throw Error(`${data.id}: no hole for ${s}, because its wire goes from one board to another`); return !w ? k : !q || stripOf(w.a) == stripOf(k) ? w.a : w.b; }
      const [q, n] = ref(s), k = q && LEG[q.id + '.' + n]; if (!k) throw Error(`${data.id}: nothing is called ${s}`); return k;
    });
  }
  // ---- Free holes for a test. A test wire goes into a hole that a wire uses later, if its black end has room there.
  const gapTo = (s, [x, y]) => awayFrom(s.w ? { p: [s.x, s.y], w: s.w, h: s.h } : s, [x, y]), roomy = k => shapes.every(([, s]) => gapTo(s, hole(k)) >= 1.24), taken = new Set([...Object.values(LEG), ...base.flatMap(w => [w.a, w.b])]);
  const testHole = (o, n) => { const s = stripOf(LEG[o.id + '.' + n]), l = [...(s.startsWith('hi') ? 'jihgf' : 'abcde')].map(r => r + s.slice(2)), later = base.flatMap(w => [w.a, w.b]).find(k => stripOf(k) == s && roomy(k)); return later || l.find(k => !taken.has(k) && roomy(k)) || l.find(k => !taken.has(k)); };
  const rails = new Set(base.flatMap(w => [w.a, w.b]).filter(k => /^[tb][np]/.test(k)).map(stripOf)), flatWires = base.filter(w => w.k == 'link'), openRail = (r, c) => railHas(c) && !taken.has(r + c) && roomy(r + c) && flatWires.every(w => awayFrom({ a: hole(w.a), b: hole(w.b), r: .62 }, hole(r + c)) >= 1.24);
  const testRails = () => { const cols = Array.from({ length: 30 }, (_, i) => 30 - i), side = ['t', 'b'].find(s => rails.has(s + 'n') && rails.has(s + 'p')); if (side) { const c = cols.find(c => openRail(side + 'p', c) && openRail(side + 'n', c)); if (c) return [`${side}p${c}`, `${side}n${c}`]; } return ['p', 'n'].map(q => { const r = ['t', 'b'].find(s => rails.has(s + q)) + q; return r + cols.find(c => openRail(r, c)); }); };
  // ---- Steps, always in the safe order: power off, parts, ground, signals, power wires, checks, power last
  const wireStep = w => act(w.t, `Connect ${w.A}${w.A.includes(',') ? ',' : ''} to ${w.B}. ${w.why}`.trim(), [w.id], { wire: w.id, c: w.c, why: w.why });
  const putStep = o => [place(o.name, fill(o.f.put || (printed(o) ? `First read the names on it. ${listOf(o.f.legs.map(([n]) => `${n} goes into {${n}}`))}.` : `Its legs go into ${listOf(Object.keys(o.legs).map(n => `{${n}}`))}.`), o), o.id, legsOf(o).map(l => l[1]), o.f.more), ...(o.f.test ? [(() => { const h = o.f.test.legs.map(n => testHole(o, n)), v = { 1: h[0], 2: h[1] }, no = / \d+$/.exec(o.name)?.[0] || ''; return act(o.f.test.t + no, fill(o.f.test.b, o, v), [o.id], { pts: h, ohms: o.f.test.ohms, res: o.f.test.res.map(r => [r[0], r[1], fill(r[2], o, v)]) }); })()] : [])];
  const lineTest = () => { // Only the long lines that this plan uses
    const l = ['tn', 'bn', 'tp', 'bp'].filter(r => rails.has(r)), at = r => r[0] == 't' ? 'back' : 'front', one = l.every(r => r[0] == l[0][0]), nm = r => `the ${r[1] == 'n' ? '−' : '+'} line`;
    return act(l.length < 2 ? 'Test the long line' : l.length > 2 ? 'Test the long lines' : 'Test the two long lines', `Push a wire into the first and the last hole of ${nm(l[0])} at the ${at(l[0])}. Touch both wires with the meter.${l.length < 2 ? '' : ` Then do the same with ${listOf(l.slice(1).map(r => nm(r) + (one ? '' : ` at the ${at(r)}`)))}.`}`, ['bread'], { pts: [l[0] + '1', l[0] + '29'], res: [['No beep', 'stop', 'It is cut. Tell your agent.'], ['Keeps beeping', 'ok', 'The line is not cut.'], ['On and off', '', 'A wire is loose. Push it in again.']] });
  };
  const beep = t => {
    if (![...rails].some(r => r[1] == 'p')) { const g = B.f.hubs.GND.map(p => `${B.mark}.${p}`).find(k => !taken.has(k)), v = `${B.mark}.${B.f.hubs['5V'][0]}`; return act(t, `Push a wire into ${say(v, '')}. Push another one into ${say(g, '')}. Touch both wires with the meter. Then pull them out.`, [B.id], { pts: [v, g], res: APART(1) }); } // No + line in this plan
    const h = testRails(); return act(t, `Push a wire into the + line${h[0][0] != h[1][0] ? ` at the ${h[0][0] == 't' ? 'back' : 'front'}` : ''} and one into the − line at the ${h[1][0] == 't' ? 'back' : 'front'}. Touch both wires with the meter.`, ['bread'], { pts: h, res: APART(1) }); };
  const helloStep = st => hello.glows.filter(g => g.o.stage == st).map(({ o, pin }) => act(`Test ${o.me}`, `${B.f.again} Look at ${o.me}. It must blink two times when the program starts.`, [o.id, B.id, ...base.filter(w => w.net == pin).map(w => w.id)], { res: [['Two blinks', 'ok', 'The LED and its wires work.'], ['Stays dark', '', 'Unplug. Turn the LED around, or try another one.'], ['Always on', '', `Check the wire at pin ${pinOf(pin)}. Send the program again.`]] })), extra = l => (l || []).map(s => act(fill(s.t), fill(s.b), s.on || [], s.res ? { res: s.res } : {})), glow = loose.filter(o => o.f.shows && !o.stage);
  const steps = () => {
    const W = wires(), of = (st, j) => W.filter(w => w.st == st && w.job == j).map(wireStep), S0 = data.stages[0], group = (t, l) => l.length ? [[t, l]] : [];
    const plug = act('Plug in the USB cable', `Connect ${B.me} to your computer. Look at its ${B.f.light} light${glow.length ? ' and at ' + listOf(glow.map(o => o.me)) : ''}. ${S0.wait || ''}`.trim(), ['usb', B.id, ...glow.map(o => o.id)], { res: glow.length ? [['Heat or a smell', 'stop', OFF], ['Both light up', 'ok', 'Go on.'], [`Only ${B.f.light}`, 'stop', 'Unplug. See Checks for help.'], [`${B.f.light} stays dark`, 'stop', 'Unplug. Repeat the beep test.']] : [['Heat or a smell', 'stop', OFF], [`${B.f.light} lights up`, 'ok', 'Go on.'], [`${B.f.light} stays dark`, 'stop', 'Unplug. Repeat the beep test.']] });
    return [
      ['Get ready', [
        act('Unplug everything', `Pull out the USB cable. ${B.f.off ? B.f.off + ' ' : ''}Without power, a wrong wire cannot break anything while you build.`),
        act('Turn the breadboard', 'Put it in front of you with the letter a on your side and the letter j at the back. Number 1 is then on the left. The picture uses the same letters and numbers. If the + and − lines on your board are in another order, follow the signs on your board, not the picture.', ['bread']),
        meterStep(), lineTest(),
      ]],
      ['Push in the parts', parts.filter(o => !o.stage).flatMap(putStep)],
      ...group('Ground wires', of(0, 'gnd')), ...group('Signal wires', of(0, 'sig')), ...group('Power wires', of(0, 'pow')),
      ['Check before you add power', [act('Compare every wire', 'Go through the ground, signal and power wires once more. Look at the picture, then at your board. Bare metal must not touch other bare metal.', W.filter(w => !w.st).map(w => w.id)), beep('Beep test from + to −')]],
      [S0.name || 'First try', [plug, ...B.f.start.map(({ t, b, ...o }) => act(t, b, ['usb', B.id], o)), ...helloStep(0), ...extra(S0.try)]],
      ...data.stages.slice(1).map((s, i) => [s.name, [act('Unplug the USB cable again', 'Never add parts while the power is on.'), ...parts.filter(o => o.stage == i + 1).flatMap(putStep), ...['gnd', 'sig', 'pow'].flatMap(j => of(i + 1, j)), beep('Beep test again'), act('Plug in the USB cable last', s.last, ['usb', ...parts.filter(o => o.stage == i + 1 && !isRes(o)).map(o => o.id), ...(s.on || [])]), ...helloStep(i + 1), ...extra(s.try)]]),
    ];
  };
  // ---- Checks: what is wrong stands first, then what needs a look, then what is right and why
  const pr = {
    made: 1, id: data.id, name: data.name, goal: data.goal, saved: data.about || '', screen: data.screen, data, plan, need, cast: all, loose: Object.fromEntries(Object.values(boards).map(o => [o.f.mark, o.id])),
    program: code.replace(/\b(\w+)(\s*=\s*)(A?\d+)(\s*;)/g, (t, n, a, v, z) => plan.pin?.[n] ? n + a + pinOf(n) + z : t), wires, steps, point, seats: Object.entries(LEG).map(([l, k]) => [l.split('.')[0], k]), LEG, wiresOf, moved,
    show: k => k[1] == '.' ? show(k) : '', base: ['bread', B.id, ...loose.map(o => o.id)], part: { usb: 'usbb', ...Object.fromEntries(cast.map(o => [o.id, o.part])) },
    bodies: () => [...shapes.map(([o, s]) => s.w ? { id: o.id, p: [s.x, s.y], w: s.w, h: s.h } : { id: o.id, a: s.a, b: s.b, r: s.r }), ...pr.wires().filter(w => w.k == 'link').map(w => ({ id: w.id, wire: 1, a: hole(w.a), b: hole(w.b), r: .62 }))],
    checks() {
      const nameOf = id => pr.wires().find(w => w.id == id)?.t || all[id].name, stop = clashes(pr).map(([a, k, b]) => ['stop', `${nameOf(a)} is in the way of ${nameOf(b)}`, `Both need the place at ${k}. Do not build this part. Tell your agent.`, [a, b]]), E = electric(pr), L = [];
      for (const o of [B, ...cast, { id: 'bread', f: BREAD }]) for (const [k, t, b, src] of o.f.checks || []) { const was = L.find(c => c[1] == t); if (was) was[3].push(o.id); else L.push([k, t, b, o.f.mark && o != B ? [o.id, ...wiresOf(o.id)] : [o.id], src]); }
      for (const o of parts) if (o.p.fit) { // Its numbers come from an agent, and its record can say what is open
        if (o.p.unsure) L.push(['check', `Nobody has checked your ${o.p.name.split(',')[0]}`, `Your agent has not compared your own part with the maker’s page. Read what is printed on it, and look at its legs. If anything differs from this plan, stop and tell your agent.`, [o.id]]);
        for (const c of o.p.check || []) L.push(['check', c.title, c.say, [o.id], src2([o])]);
      }
      const l = [...stop, ...E, ...L, ...(data.checks || []).map(([k, t, b, on, src]) => [k, fill(t), fill(b), on, src])], rank = c => ['stop', 'check', 'none'].indexOf(c[0]); return colorChecks(pr, l.sort((a, b) => rank(a) - rank(b)));
    },
    help() { // First the boards that show whether it works at all, then this project, then its parts
      const l = [], mine = (data.help || []).map(([t, b, on]) => [fill(t), fill(b), on.flatMap(i => all[i] || i == B.id ? [i] : base.filter(w => w.net == i).map(w => w.id))]); for (const o of [...loose, 0, ...parts, B]) if (!o) l.push(...mine); else for (const [t, b, on] of o.f.help || []) { const n = fill(t, o), x = l.some(h => h[0] == n) ? `${n}: ${low0(o.name)}` : n; l.push([x, fill(b, o), on == 'usb' ? ['usb', o.id] : on == 'only' || o == B ? [o.id] : [o.id, ...wiresOf(o.id)]]); } return l; },
  };
  { const n = {}, add = (k, id) => (n[k] ||= []).push(id); add(B.id, B.id); loose.forEach(o => add(o.part, o.id)); add('bread', 'bread'); parts.forEach(o => add(o.part, o.id)); for (const k of ['mf', 'mm', 'link']) base.filter(w => w.k == k).forEach(w => add(k, w.id)); add('usbb', 'usb'); pr.obj = n; pr.needs = Object.entries(n).map(([k, l]) => [k, l.length]); }
  { const r = need.rooms(plan.desk || {}).filter(q => q[0] != 'bread').map(([id]) => { const o = Object.values(boards).find(o => o.id == id), [x, y] = moved(o); return [x, y, x + o.f.size[0], y + o.f.size[1]]; }), l = [[0, 0, 84, 54], ...r], x = Math.min(...l.map(q => q[0])) - 9, y = Math.min(...l.map(q => q[1])) - 4; pr.box = [x, y, Math.max(...l.map(q => q[2])) + 5 - x, Math.max(...l.map(q => q[3])) + 4 - y].map(v => +v.toFixed(1)); }
  pr.path = w => { const d = w.a[1] == '.' && plan.desk?.[w.a[0]] || [0, 0], a = point(w.a), b = point(w.b), l = need.path(w, [a[0] - d[0], a[1] - d[1]], [b[0] - d[0], b[1] - d[1]]); return l ? l.map(p => [p[0] + d[0], p[1] + d[1]]) : null; };
  pr.flat = (on, gone, sel, screen) => flatOf(pr, on, gone, sel, screen); return pr;
}

// ---- Electricity. Follow every way from plus or from a pin that gives power to minus, and add up what is in between. This does not use the planner.
// A pin gives power after pinMode(…, OUTPUT). In an Arduino program, analogWrite and tone also do this, and so does a servo: servo.attach(pin).
export function electric(pr) {
  const { data, cast } = pr, program = bare(pr.program), B = FIT[data.board], V = B.volts, parts = Object.values(cast), L = [], mode = (n, m) => new RegExp(`\\b(?:pinMode|attach)\\s*\\(\\s*${n}\\s*,\\s*${m}`).test(program),
    out = n => mode(n, 'OUTPUT') || says(program, n, '(?:analogWrite|tone)') || /\bServo\b/.test(program) && says(program, n, 'attach') && !mode(n, 'INPUT'), ma = i => `${+i.toPrecision(2)} mA`, stop = (t, b, on) => L.push(['stop', t, b + ' Do not build this. Tell your agent.', on]);
  const nets = [...new Set(parts.flatMap(o => Object.values(o.legs)))], pins = nets.filter(n => !HUB[n] && isPin(program, n)), outs = pins.filter(out), edges = parts.flatMap(o => (o.f.ways || []).filter(w => o.legs[w.from] && o.legs[w.to]).flatMap(w => [{ ...w, o, a: o.legs[w.from], b: o.legs[w.to] }, ...(w.one ? [] : [{ ...w, o, a: o.legs[w.to], b: o.legs[w.from] }])])), ways = [];
  const walk = (src, at, path, seen) => { for (const e of edges) { if (e.a != at || seen.includes(e.b) || path.some(p => p.o == e.o)) continue; const q = [...path, e]; if (e.b == 'GND' || outs.includes(e.b)) ways.push([src, q, e.b]); else if (e.b != '5V') walk(src, e.b, q, [...seen, e.b]); } }; for (const s of ['5V', ...outs]) walk(s, s, [], [s]);
  const facts = ways.map(([src, q, end]) => { const ohm = q.reduce((s, e) => s + (e.ohm || 0), 0), left = V - q.reduce((s, e) => s + (e.v || 0), 0), own = q.filter(e => e.ma).map(e => e.ma); return { src, q, end, ohm, left, pin: src != '5V' || end != 'GND', i: own.length ? Math.max(...own) : ohm ? Math.max(left, 0) / ohm * 1000 : Infinity, ids: q.map(e => e.o.id) }; }), said = new Set(), once = (k, f) => { if (!said.has(k)) { said.add(k); f(); } };
  // The most that several ways take together. Ways that begin with the same piece share it, and that piece lets through no more than its Ω or its own mA allow. The same is true from the other end, so the smaller result counts.
  const sum = l => l.reduce((a, v) => a + v, 0), shared = (l, k) => sum([...new Set(l.map(f => f.q[k]))].map(e => { const g = l.filter(f => f.q[k] == e); if (g.length == 1) return g[0].i; const on = g[0].q.slice(0, k + 1), ohm = sum(on.map(x => x.ohm || 0)); return Math.min(shared(g, k + 1), ...on.filter(x => x.ma).map(x => x.ma), ohm ? Math.max(...g.map(f => f.left)) / ohm * 1000 : Infinity); }));
  const idsOf = l => [...new Set(l.flatMap(f => f.ids))], through = e => facts.filter(f => f.q.includes(e)), together = l => { const m = l.filter(f => isFinite(f.i)); return Math.min(shared(m, 0), shared(m.map(f => ({ ...f, q: [...f.q].reverse() })), 0)); };
  for (const f of facts) { // What is wrong
    const led = f.q.find(e => e.max), load = f.q.find(e => e.ma), gate = f.q.find(e => e.gate);
    if (f.i == Infinity) once('short' + f.ids.join(), () => led ? stop(`${cap0(led.o.me)} has no resistor`, `Nothing holds the electricity back, so far too much goes through ${led.o.me}.`, f.ids) : gate ? stop(`${cap0(gate.o.me)} has no resistor`, `Far too much can go from the pin into ${gate.o.me}. Both can break.`, f.ids) : stop('Plus can touch minus', `${f.q.some(e => e.press) ? `When you use ${f.q.find(e => e.press).o.me}, plus` : 'Plus'} goes straight to minus. Wires can get very hot.`, f.ids));
    else if (led && together(through(led)) > led.max) once('led' + led.o.id, () => stop(`Too much goes through ${led.o.me}`, `About ${ma(together(through(led)))} goes through ${led.o.me}. It can take ${led.max} mA. It needs a resistor with more Ω.`, idsOf(through(led))));
    else if (f.pin && f.i > B.pinMax) once('pin' + f.ids.join(), () => (said.add('pin ' + f.src).add('pin ' + f.end), stop(`${cap0((load || f.q[0]).o.me)} needs more than a pin can give`, `It needs about ${ma(f.i)}, and a pin of ${B.me} can give ${B.pinMax} mA. It needs a transistor in between.`, f.ids)));
  }
  for (const s of outs) { // Everything on one pin. A pin is high or low, so what it gives and what it takes never come together
    if (said.has('pin ' + s)) continue;
    for (const mine of [facts.filter(f => f.src == s), facts.filter(f => f.end == s)]) {
      const i = together(mine), on = idsOf(mine), load = on.map(id => cast[id]).filter(o => o.f.ways.some(w => w.max || w.ma)).map(o => o.me);
      if (i <= B.pinMax) continue;
      const who = load.length > 1 ? load : on.map(id => cast[id].me), one = who.length == 1; stop(`${cap0(listOf(who))} need${one ? 's' : ''} more than a pin can give`, `${one ? 'Two or more of its legs use' : 'They are on'} the same pin. Together they need about ${ma(i)}, and a pin of ${B.me} can give ${B.pinMax} mA. Each needs its own pin, or a transistor in between.`, on); break;
    }
  }
  { // Many small things together. USB 2.0 gives a device 500 mA at most, and the board needs some of that itself. all: what all pins of the main board can give together, from the sheet of its chip.
    const from = l => sum(l.map(s => together(facts.filter(f => f.src == s)))), own = from(outs), all = own + from(['5V']), on = idsOf(facts);
    if (all > 400) stop('Everything together needs too much', `It is about ${Math.round(all)} mA, and the USB cable gives 400 mA safely. It needs its own power, and Pinbin cannot plan that yet.`, on);
    else if (B.all && own > B.all) stop('The pins together give too much', `It is about ${Math.round(own)} mA, and all pins of ${B.me} together can give ${B.all} mA.`, on);
  }
  for (const o of parts) {
    for (const [n] of o.f.legs || []) if (!o.legs[n] && !o.f.free?.includes(n)) stop(`${cap0(o.me)} has a leg without a wire`, `The plan does not say where leg ${n} goes.`, [o.id]);
    if (o.f.needs && o.f.needs != V) stop(`${cap0(o.me)} does not fit ${V} V`, `${cap0(B.me)} works with ${V} V, and ${o.me} is made for ${o.f.needs} V.`, [o.id]);
    if (o.f.volts && Object.values(o.legs).some(n => n == '5V' || outs.includes(n)) && (V < o.f.volts[0] || V > o.f.volts[1])) stop(`${cap0(o.me)} does not fit ${V} V`, `It gets ${V} V from ${B.me}, and it is made for ${o.f.volts[0] == o.f.volts[1] ? o.f.volts[0] : `${o.f.volts[0]} to ${o.f.volts[1]}`} V.`, [o.id]);
    if (o.f.io && o.f.io < V - .3 && Object.values(o.legs).some(n => outs.includes(n) || B.same.some(s => s[0] == n && !HUB[n]))) stop(`${cap0(B.me)} sends too much to ${o.me}`, `Its signal pins can take ${o.f.io} V, and ${B.me} sends ${V} V. It needs a part in between that lowers this.`, [o.id]);
    if (!o.f.mark && !o.f.ways?.length) L.push(['check', `Pinbin has no numbers for ${o.me}`, 'Nobody has entered how much electricity it needs, so no check covers it. Ask your agent for the maker’s sheet before you add power.', [o.id]]);
  }
  for (const n of nets) if (!HUB[n] && !pins.includes(n) && !B.same.some(s => s[0] == n) && parts.filter(o => Object.values(o.legs).includes(n)).length < 2) { const o = parts.find(o => Object.values(o.legs).includes(n)); stop(`${cap0(o.me)} has a wire that goes nowhere`, `Nothing else uses the connection ${n}, and the program does not name it.`, [o.id]); }
  for (const n of pins) if (!out(n) && !new RegExp(`pinMode\\s*\\(\\s*${n}\\s*,\\s*INPUT_PULLUP`).test(program)) { const seen = [n], go = a => a == '5V' || a == 'GND' || parts.some(o => o.f.gives?.some(l => o.legs[l] == a)) || edges.some(e => e.a == a && !e.press && !seen.includes(e.b) && seen.push(e.b) && go(e.b)); if (!go(n)) L.push(['stop', `Pin ${pr.plan.pin[n].slice(2)} has nothing to rest on`, 'The program reads this pin, but nothing keeps it at plus or minus while the switch is open. It would jump. The program must use INPUT_PULLUP. Tell your agent.', parts.filter(o => Object.values(o.legs).includes(n)).map(o => o.id)]); }
  L.push(...astray(pr));
  if (!L.some(l => l[0] == 'stop')) { // What is right, with the numbers
    for (const f of facts) for (const e of f.q) {
      const wire = pr.wires().filter(w => w.net == f.src && !HUB[w.net]).map(w => w.id), src = l => [...new Set(l.flatMap(srcKeys))].slice(0, 2).join(' ');
      if (e.max) once('ok' + e.o.id, () => L.push(['none', `${cap0(e.o.me)} has a resistor`, `${through(e).length > 1 ? 'At most' : `With ${val(f.ohm, 'Ω')}, about`} ${Math.round(together(through(e)))} mA goes through ${e.o.me}. It can take ${e.max} mA${f.pin ? `, and a pin of ${B.me} can give ${B.pinMax} mA` : ''}.`, [...idsOf(through(e)), ...wire], src([e.o]) + ' ' + data.board]));
      if (e.gate) { const load = facts.find(g => g != f && g.q.some(x => x.o == e.o && !x.gate))?.q.find(x => x.ma || x.max)?.o; if (load) once('ok' + e.o.id, () => L.push(['none', `${cap0(load.me)} does not load the pin`, `The pin sends only about ${Math.round(f.i)} mA into ${e.o.me}. ${cap0(load.me)} gets its power from the + line.${load.f.open ? ' ' + load.f.open : ''}`, [load.id, ...f.ids, ...wire], src([load]) + ' ' + data.board])); }
      if (e.sense) once('ok' + e.o.id, () => L.push(['none', `Almost nothing goes through ${e.o.me}`, `Even in bright light, it is ${ma(f.i)} at most. The ${val(f.ohm, 'Ω')} resistor holds the rest back.`, f.ids, src([e.o])]));
    }
    const hands = parts.filter(o => o.f.hand && !ways.some(w => w[1].some(e => e.o == o))), one = hands.length == 1; if (hands.length) L.push(['none', `${cap0(listOf(hands.map(o => o.me)))} get${one ? 's' : ''} no power wire`, `${one ? 'It only connects' : 'They only connect'} a signal wire to ground when you use ${one ? 'it' : 'them'}. No wire brings ${one ? 'it' : 'them'} power, so a wrong turn cannot break ${one ? 'it' : 'them'}.`, hands.flatMap(o => [o.id, ...pr.wiresOf(o.id)]), src2(hands)]);
    L.push(['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. A loose wire on your real board still can, so do the beep test before you add power.', pr.wires().filter(w => w.slot.startsWith('in ')).map(w => w.id)]);
  }
  return L;
}
const src2 = l => [...new Set(l.flatMap(srcKeys))].slice(0, 1).join(' ');
// Do the wires of the layout really make the connections of the project, and no others? Follow the strips, the wires and the sockets.
function astray(pr) {
  const u = unionOf(), B = FIT[pr.data.board], L = []; for (const w of pr.wires()) u.join(stripOf(w.a), stripOf(w.b)); for (const s of B.same) s.slice(1).forEach(p => u.join(`${B.mark}.${s[0]}`, `${B.mark}.${p}`));
  const net = {}; for (const [l, k] of Object.entries(pr.LEG)) { const [id, n] = l.split('.'); (net[pr.cast[id].legs[n] || `alone ${l}`] ||= []).push([stripOf(k), id]); } for (const [m, id] of Object.entries(pr.loose)) if (pr.cast[id]) for (const [n, q] of Object.entries(pr.cast[id].legs)) (net[q] ||= []).push([`${m}.${n}`, id]);
  for (const h in B.hubs) (net[h] ||= []).push([`${B.mark}.${B.hubs[h][0]}`, pr.data.board]); for (const [n, p] of Object.entries(pr.plan.pin || {})) if (net[n] && !HUB[n]) net[n].push([p, pr.data.board]);
  const owner = {}; for (const n in net) { const r = [...new Set(net[n].map(x => u.root(x[0])))], ids = [...new Set(net[n].map(x => x[1]))]; if (r.length > 1) L.push(['stop', `${cap0(pr.cast[ids[0]]?.me || B.me)} has a missing wire`, 'Two points that belong together are not connected in this plan. Do not build it. Tell your agent.', ids]); for (const x of r) { if (owner[x] && owner[x][0] != n) L.push(['stop', 'Two connections touch', 'This plan joins two points that must stay apart. Do not build it. Tell your agent.', [...new Set([...ids, ...owner[x][1]])]]); owner[x] ||= [n, ids]; } }
  return L;
}
export const pinUse = (part, key) => Object.values(PLAN).filter(p => p.made && !p.draft).flatMap(p => { const m = Object.keys(p.loose).find(m => (p.cast[p.loose[m]]?.part || p.loose[m]) == part), w = m && p.wires().find(w => [w.a, w.b].includes(`${m}.${key}`)); return w ? [`In ${p.name}, it is for: ${w.t}.`] : []; }).join(' '); // What a pin does in each project
