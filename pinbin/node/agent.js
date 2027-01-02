import { programPins } from '../static/js/engine/pins.js';
// What the server asks about a project, for the agent. The browser never loads this file.
// First: is the data complete and plain? Every message says what to change.
import { DesignError, KINDS, P, PLAN, RESULT, cap0, colorOf, needsOf, slug, takenSay } from '../static/js/engine/core.js';
import { plain } from '../static/js/text.js';
import { DOTS } from '../static/js/engine/dots.js';
import { FIT, PADS, fitOf, kindOf, takeFits, wideSeats } from '../static/js/engine/fit.js';
import { bare as stripComments, breadId, inOrder, partOrder, needOf, openOnly, powersOf, readyBread, withHello } from '../static/js/engine/project.js';
import { busFaults, projectWarnings } from '../static/js/engine/limits.js';
import { isBoard } from '../static/js/engine/solder-fit.js';
import { solderElectric } from '../static/js/engine/solder-electric.js';
import { solderCast } from '../static/js/engine/solder-project.js';
import { take } from '../static/js/records.js';
import { NOW, buildOf, drafts, isArchived, isDone, planOf, projects, stateOf, syncBuilds } from '../static/js/projects.js';
import { ST } from '../static/js/state.js';
import { KEY, LEG, NET, asker, isN, isO, isT } from './asker.js';
import { programCheck } from './program.js';
import { betterLayout, planner } from './planner.js';
import { planSolder, repairSolder } from './solder-planner.js';
import { wrongSolder } from './solder-data.js';
import { wrongFit } from './fit-data.js';

const low0 = t => t[0].toLowerCase() + t.slice(1), RESERVED = ['bread', 'bread2', 'usb', 'me', 'flat', 'side', 'pin', 'at', 'color', 'colour'];
export function wrongData(d) { // The data of a project, before the planner sees it
  const ask = asker(d.name || d.id), t = d.with;
  const main = Object.keys(FIT).filter(k => FIT[k].mark == 'U'); if (!ask(main.includes(d.board), `board must be a main board that the parts know: ${main.join(', ') || 'none yet'}. A part becomes one when its fit has the field board. The guide "part" says how. Pinbin plans for breadboards with power from USB, not from a battery. A power bank can go into the USB socket`)) return ask.bad;
  const powers = powersOf(FIT[d.board]);
  ask(d.bread === undefined || BREADS_OK.includes(readyBread(P[d.bread])), 'bread must be the id of a breadboard whose model is ready-made, with the size half or full. Leave it out for the half-size one with the id bread'); ask(d.breads === undefined || d.breads == 1 || readyBread(P[breadId(d)]) != 'full', 'breads: 2 is only for half-size breadboards. A full-size one has more columns than two of them');
  ask(d.worn === undefined, 'A breadboard must stay on the desk. Leave out worn for a desk test. Use a board for solder for a project to wear.');
  ask(d.boards === undefined, 'boards is only for boards that you solder');
  if (!ask(Object.keys(t).length > 0 && Object.keys(t).length <= 40, 'with must hold 1 to 40 things')) return ask.bad;
  ask(Array.isArray(d.stages) && d.stages.length && d.stages.length <= 4 && d.stages.every(isO), 'stages must be a list with 1 to 4 stages'); if (ask.bad.length) return ask.bad;
  for (const [id, o] of Object.entries(t)) {
    const at = `with.${id}: `, f = FIT[o.part];
    ask(KEY.test(id) && !RESERVED.includes(id) && id != d.board, at + 'use small letters and numbers for the name, at most 12, and not a word that Pinbin uses itself'); ask.only(o, ['part', 'name', 'job', 'me', 'stage', 'legs', 'why'], at);
    if (!ask(f?.mark != 'U', `${at}${o.part} is a main board. Name it in board`) || !ask(f?.legs, `${at}${o.part} cannot stand on a breadboard yet. Give its part record the field fit. The guide "part" says how`)) continue;
    for (const [k, n] of [['name', 30], ['job', 24], ['me', 40]]) ask(o[k] === undefined || isT(o[k], n), `${at}${k} must be text with at most ${n} characters`);
    ask(o.stage === undefined || Number.isInteger(o.stage) && o.stage >= 0 && o.stage < d.stages.length, at + 'stage must be the number of a stage. The first one is 0');
    if (ask(isO(o.legs), at + 'legs must say where each leg goes, for example { "plus": "LIGHT", "minus": "GND" }')) for (const [l, n] of Object.entries(o.legs)) { ask(f.legs.some(x => x[0] == l), `${at}it has no leg ${l}. Its legs: ${f.legs.map(x => x[0]).join(', ')}`); ask(typeof n == 'string' && (NET.test(n) || powers.includes(n)), `${at}${l} must go to a connection: GND, ${powers.join(', ')}, or a name with letters, numbers and _`); }
    ask(o.why === undefined || isO(o.why) && Object.values(o.why).every(v => isT(v)), at + 'why must give a sentence for a leg');
  }
  const by = Object.values(t).filter(o => FIT[o.part]?.mark); ask(by.filter(o => FIT[o.part].path).length < 2, 'only one screen fits'); ask(by.length < 4, 'only three things can lie beside the breadboard');
  ask(by.every(o => FIT[o.part].path || !o.stage), 'a thing beside the breadboard must be there from the start, so leave out its stage');
  const nets = new Set(Object.values(t).flatMap(o => isO(o.legs) ? Object.values(o.legs) : [])), known = [...Object.keys(t), d.board, 'bread', 'usb'], on = (l, at) => ask(l === undefined || Array.isArray(l) && l.every(x => known.includes(x)), `${at}on must be a list of: ${known.join(', ')}`);
  ask(d.nets === undefined || isO(d.nets) && Object.entries(d.nets).every(([k, v]) => nets.has(k) && isO(v) && Object.keys(v).every(x => ['name', 'why'].includes(x) && isT(v[x]))), `nets can give a name and a why to: ${[...nets].join(', ')}`);
  ask(d.apart === undefined || Array.isArray(d.apart) && d.apart.every(a => Array.isArray(a) && a.length == 3 && t[a[0]] && t[a[1]] && !FIT[t[a[0]].part]?.mark && !FIT[t[a[1]].part]?.mark && isN(a[2], 1, 60)), 'apart must be a list of [thing, thing, millimeters]');
  const show = Object.values(t).map(o => FIT[o.part]?.shows).find(Boolean);
  if (d.screen !== undefined && ask(show, 'screen gives the words on a text screen, and no thing in with is one. The fit of a text screen has the field shows') && ask(Array.isArray(d.screen) && d.screen.length == show.rows && d.screen.every(l => typeof l == 'string' && l.length <= show.cols), `screen must be the ${show.rows} lines on the text screen, each with at most ${show.cols} characters`)) {
    const no = [...new Set(d.screen.join(''))].filter(c => !DOTS[c]); ask(!no.length, `the text screen has no ${no.join(' ')}. It has English letters, numbers, the usual signs except \\ and ~, and also ${Object.keys(DOTS).filter(c => c > '~').join(' ')}`);
  }
  d.stages.forEach((s, i) => {
    const at = `stage ${i}: `; ask.only(s, ['name', 'wait', 'last', 'on', 'try'], at); on(s.on, at); ask(isT(s.name, 40), at + 'it needs a name'); for (const k of ['wait', 'last']) ask(s[k] === undefined || isT(s[k]), `${at}${k} must be text`); ask(!i || s.last, at + 'last must say what to do after the USB cable is in');
    if (ask(s.try === undefined || Array.isArray(s.try) && s.try.length < 13 && s.try.every(isO), at + 'try must be a list of steps')) for (const x of s.try || []) { ask.only(x, ['t', 'b', 'on', 'res', 'screen'], at + 'try: '); ask(isT(x.t, 40) && isT(x.b), at + 'each step in try needs t, a title with at most 40 characters, and b, a text with at most 330'); on(x.on, at + 'try: '); ask.results(x.res, `${at}try, “${x.t}”: `); }
  });
  ask(d.help === undefined || Array.isArray(d.help) && d.help.every(h => Array.isArray(h) && isT(h[0], 70) && isT(h[1], 420) && Array.isArray(h[2]) && h[2].every(x => known.includes(x) || nets.has(x))), 'help must be a list of [problem, what to do, [things and connections to look at]]');
  ask(d.checks === undefined || Array.isArray(d.checks) && d.checks.every(c => Array.isArray(c) && ['check', 'stop', 'none'].includes(c[0]) && isT(c[1], 60) && isT(c[2]) && Array.isArray(c[3]) && c[3].every(x => known.includes(x)) && c.length == 4), 'checks must be a list of ["check", title, text, [things]]');
  ask(d.sources === undefined || isO(d.sources) && Object.values(d.sources).every(s => Array.isArray(s) && s.length == 3 && isT(s[0], 80) && (s[1] === '' || /^https?:\/\/\S+$/.test(s[1])) && typeof s[2] == 'string' && s[2].length <= 160), 'sources must be { "name": [title, address or "", what it is] }');
  ask(d.trial === undefined || isO(d.trial) && isT(d.trial.name, 60) && isO(d.trial.has) && Object.entries(d.trial.has).every(([k, n]) => P[k] && Number.isInteger(n) && n > 0), 'trial must be { "name": "the desk test", "has": { part: number } }');
  if (!ask(typeof d.code == 'string' && /void\s+setup\s*\(/.test(d.code) && /void\s+loop\s*\(/.test(d.code), 'code must be a whole Arduino program with setup and loop')) return ask.bad;
  // Pinbin chooses the pins and writes their numbers into the program. A number anywhere else would then be wrong.
  const source = stripComments(d.code), bare = /\b(?:pinMode|digitalWrite|digitalRead|analogWrite|analogRead|attachInterrupt|tone|noTone|pulseIn|shiftOut|attach)\s*\(\s*(?:digitalPinToInterrupt\s*\(\s*)?A?\d+\b(?=\s*[,)])/.exec(source);
  ask(!bare, `the program uses a pin number in “${bare?.[0]}”. Use the name of the connection, and give it its number once: const byte LIGHT = 9;`);
  for (const n of programPins(source).uses) {
    if (/^A?\d+$/.test(n)) {
      if (!bare) ask(false, `the program uses pin number ${n}. Use a named pin so Pinbin can update its number.`);
    } else ask(nets.has(n), `the program uses the pin ${n}, but no leg in with goes to ${n}`);
  }
  return ask.bad;
}

// Why no layout is possible, in words
export const BAD = { 'no pin': (a, n) => `${a}: no pin of the main board can do this job, or two connections want the same pin`, 'not joined': a => `${a}: its points do not come together`, joins: (a, b, c) => `${b} and ${c} touch`, 'too close': (a, b) => `${a} and ${b} do not fit next to each other`, 'too near': (a, b) => `${a} and ${b} are not far enough apart`, covers: (a, k, b) => `${a} covers a hole that ${b} needs`, 'same place': (k, a, b) => `${a} and ${b} need the same hole`, cross: (a, b) => `${a} and ${b} cross`, over: (a, b) => `${a} goes through ${b}, because ${b} is too high for a wire above it`, 'too long': a => `${a} is too long` };
export const badSay = l => [...new Set(l.map(b => BAD[b[0]](...b.slice(1))))].slice(0, 6).join('. ');

export function layoutOf(d, start, stay) { // The old layout if it is still right, or a new one. stay: the person built with the old one, so do not look for another
  if (start) {
    const old = layoutInOrder(inOrder(d, start.partOrder), start, true);
    if (old.kept || stay) return old;
  }
  if (stay) return { moved: 1 };
  const dup = duplicateTitles(d, false);
  if (dup) return { wrong: dup };
  const order = partOrder(d), result = layoutInOrder(inOrder(d, order), null, false);
  if (result.plan) result.plan.partOrder = order;
  return result;
}
function layoutInOrder(d, start, stay) {
  const f = FIT[d.board], wide = f.seat && wideSeats(f); if (!wide) return layoutAs(d, start, stay);
  // A wide main board leaves free holes for only some of its pins, and the row where it stands says for which ones
  const kept = start?.place?.[d.board]; if (kept) { const l = layoutAs(d, start, 1, kept.y); if (!l.moved || stay) return l; }
  if (stay) return { moved: 1 };
  const can = wide.map(([y]) => [y, shutOut(needOf(d, withHello(d, d.code).program, {}, y))]), powers = y => { const o = openOnly(f, y).hubs; return Object.values(o).filter(l => l.length).length; }, good = can.filter(c => !c[1].length).sort((a, b) => powers(b[0]) - powers(a[0])); let first; // First the row that keeps more kinds of power
  if (!good.length) return { bad: `${cap0(f.me)} is wide, so it covers all holes next to some of its pins. ${wide.map(([, pins], i) => `If it stands ${i ? 'one row further to the front' : 'at the back'}, only these pins have a free hole: ${[...pins].join(', ') || 'none'}. Then no pin is left for ${can[i][1].join(', ')}`).join('. ')}. Choose connections that all have a pin on one side`, only: 1 };
  for (const [y] of good) { const l = layoutAs(d, null, 0, y, 30000 / good.length); if (!l.bad) return l; first ||= l; }
  return first;
}
function shutOut(need) { // The connections that find no pin of their own
  const at = {}, out = [], put = (n, seen) => need.nets[n].pins.some(p => !seen.has(p) && (seen.add(p), !at[p] || put(at[p], seen)) && (at[p] = n)); // Each one takes a free pin, and one that has another choice moves away
  for (const n in need.nets) if (need.nets[n].pins && !(HUB_NET(need.nets[n]) ? need.nets[n].pins.length : put(n, new Set()))) out.push(n); return out;
}
function layoutAs(d, start, stay, seat, ms = 30000) { // ms: after this time it starts no new search. The server waits 75 seconds
  const code = withHello(d, d.code).program, need = needOf(d, code, {}, seat), S = planner(need), ids = Object.keys(need.parts);
  if (start) try {
    const pins = Object.entries(need.nets).filter(([, n]) => n.pins && !HUB_NET(n)).map(([k, n]) => [start.pin[k], n]), same = Object.keys(start.place).sort().join() == [...ids].sort().join();
    if (same && pins.every(([p, n]) => n.pins.includes(p)) && new Set(pins.map(p => p[0])).size == pins.length && start.wires.every(w => need.nets[w.net]) && ids.every(i => S.fits(i, start.place[i])) && !S.judge(start).bad.length) return { plan: start, kept: true };
  } catch { /* Something that the old layout needs is gone */ }
  if (stay) return { moved: 1 };
  const most = need.grid.two ? 30 : need.grid.n > 30 && ids.length <= 16 ? 30 + (need.main ? Math.max(...FIT[d.board].legs.map(l => Math.abs(l[1])), ...FIT[d.board].legs.map(l => Math.abs(l[2]))) : 0) : 0, near = most ? planner({ ...need, most }) : S; // On a long breadboard, first try with only the columns near the main board, because shorter wires are easier to follow
  const hard = most || seat !== undefined || ids.length > 16, size = 5000 + ids.length * 700, t = Date.now(); let best = null; // hard: little room, or many columns. Then each search takes more tries, and three searches are enough
  for (let seed = 1; seed <= (hard ? 3 : 5) && !(seed > 2 && !hard && best && !best.judge.bad.length) && Date.now() - t < ms; seed++) {
    const left = Math.max(1000, ms - (Date.now() - t));
    const b = most ? (seed == 1 ? near.search({ seed, runs: 1, steps: size, ms: Math.min(5000, Math.floor(left / 3)) }) : S.search({ seed, runs: 1, steps: size * 3, ms: Math.min(8000, Math.floor(left / 2)) })) : S.search({ seed, runs: hard ? 2 : 1, steps: hard ? size * 2 : size, ms: Math.floor(left / (hard ? 4 : 2)) });
    if (!b) continue;
    if (betterLayout(b.judge, best?.judge)) best = b;
    if (need.grid.two && seed == 1 && !b.judge.bad.length) break; // Everything fits on one breadboard, so nobody needs the second one
  }
  if (!best) return { bad: 'A part does not fit on this breadboard' };
  const { judge: J, place, desk, wires, pin } = best;
  return J.bad.length ? { bad: badSay(J.bad) } : { plan: { place, desk, wires, pin, order: J.order, score: +J.score.toFixed(1), crossings: J.crossings } };
}
const BREADS_OK = ['half', 'full'], longer = d => { if (readyBread(P[breadId(d)]) == 'full') return ''; const l = Object.values(P).filter(p => readyBread(p) == 'full').map(p => p.id); return `, or use a full-size breadboard: ${l.length ? `bread: "${l[0]}"` : 'its record needs the ready-made model of a breadboard with the size full, and the project names it in bread'}${d.breads == 2 ? '' : '. If the person has two half-size ones, use breads: 2'}`; }; // What gives more room
const HUB_NET = n => !!n.hub;

function duplicateTitles(d, solder) {
  const variants = solder && d.variants ? d.variants : [{ id: 'all' }], dup = [];
  for (const v of variants) {
    const here = x => !x || x == v.id;
    const list = solder
      ? [...(d.solder || []).filter(s => s.t).map(s => s.t), ...(d.tests || []).filter(s => here(s.only) && s.t).map(s => s.t), ...(d.stages || []).flatMap(s => (s.try || []).filter(x => here(x.only) && x.t).map(x => x.t))]
      : (d.stages || []).flatMap(s => (s.try || []).filter(x => x.t).map(x => x.t));
    const plainSeen = new Set(), rawSeen = new Set();
    for (const t of list) {
      const k = slug(t);
      if (!solder && /\{/.test(t)) {
        if (rawSeen.has(t)) dup.push(k);
        rawSeen.add(t);
      } else {
        if (plainSeen.has(k)) dup.push(k);
        plainSeen.add(k);
      }
    }
  }
  if (!dup.length) return null;
  return [`${d.name || d.id}: two steps have the same title: ${[...new Set(dup)].join(', ')}. Change one of the matching t fields in stages[].try[]${solder ? ', solder[] or tests[]' : ''}.`];
}

export function preSolderCheck(d) {
  const dup = duplicateTitles(d, true);
  if (dup) return { wrong: dup };
  const cast = solderCast(d), all = Object.values(cast), brain = all.find(o => o.f.supply);
  const power = Object.keys(d.nets || {}).filter(n => n == 'GND' || ['ground', 'power'].includes(d.nets[n]?.job));
  const legSay = k => {
    const i = k.indexOf('.'), o = cast[k.slice(0, i)], n = k.slice(i + 1);
    const say = o.f.say?.[n] || FIT[o.part]?.say?.[n];
    return o.f.plain ? `leg ${n} of ${o.me}` : `${say || n} of ${o.me}`;
  };
  const stops = [];
  for (const v of d.variants || [{ id: 'all' }]) {
    const netOf = k => { const i = k.indexOf('.'), o = cast[k.slice(0, i)], n = k.slice(i + 1); return v.legs && k in v.legs ? v.legs[k] : o?.legs?.[n]; };
    const E = [...projectWarnings(all, d.code, brain?.id || d.board), ...solderElectric({ all, cast, power, program: d.code, netOf, legSay, wire: P[d.wire], wires: [], wireParts: { mm: P.mm, mf: P.mf, ff: P.ff } })];
    stops.push(...E.filter(c => c[0] == 'stop'));
  }
  if (stops.length) return { wrong: [...new Set(stops.map(c => `${d.name}: Stop. ${c[1]}. ${c[2].replace(/ Do not (build this\. Tell your agent|solder\. Your agent must correct the plan first)\.$/, '')}`))] };
  return null;
}

// A board for solder keeps its layout if it is still right, or plans a new one. stay: the person built with the old one, so do not look for another
function solderLayout(d, stay) {
  if (d.plan) try {
    if (!planOf(d, d.plan).wrong().length) return { plan: d.plan, kept: true };
  } catch { /* A part or place that the old layout needs is gone */ }
  if (stay) return { moved: 1 };
  const pre = preSolderCheck(d);
  if (pre) return pre;
  const repaired = repairSolder(d);
  if (repaired) return repaired;
  const r = planSolder(d);
  if (r.plan && d.solder.some(s => s.on.length > 1 && !s.t && !s.b && !s.pts)) r.plan.individualMounts = true;
  if (r.plan) r.plan.namedWires = true; // Saved plans keep their step titles and marks.
  return r.bad ? { wrong: [`${d.name}: Pinbin found no layout. ${r.bad}.`] } : { plan: r.plan };
}
const stepsOf = pr => pr.steps().flatMap(g => g[1]);
function eachVariant(pr, f) { // Everything of a project, once for each variant
  const was = ST.v[pr.id];
  try {
    return (pr.variants || [{}]).map(v => { ST.v[pr.id] = v.id; return f(); });
  } finally {
    if (was === undefined) delete ST.v[pr.id]; else ST.v[pr.id] = was;
  }
}

export function checkOne(d, stay) {
  try {
    return checked(d, stay);
  } catch (e) {
    if (e instanceof DesignError) return { wrong: [d.name + ': ' + e.message] };
    if (typeof process != 'undefined' && process.stderr) process.stderr.write((e?.stack || String(e)) + '\n');
    return { wrong: ['Pinbin could not finish the check because of an internal error. There is no verdict. Do not build. Report this error to the Pinbin team.'] };
  }
}
function checked(d, stay) {
  const solder = isBoard(d.board), used = [d.board, ...Object.values(d.boards || {}).map(b => b?.part).filter(Boolean), ...Object.values(d.with).map(o => o.part)], fits = Object.values(P).filter(p => p.fit && (used.includes(p.id) || used.some(u => P[u]?.fit?.like == p.id))).flatMap(p => wrongFit(p.id, p.fit)), wrong = fits.length ? fits : solder ? wrongSolder(d) : wrongData(d);
  if (wrong.length) return { wrong };
  if (!solder && !Object.values(d.with).some(o => Object.values(o.legs).includes('GND'))) {
    const ground = Object.entries(d.with).find(([, o]) => o.legs.GND);
    if (ground) return { wrong: [`${d.name}: Stop. No part connects to ground. ${ground[0]}.GND goes to ${ground[1].legs.GND}. Connect it to GND on the main board.`] };
  }
  // A layout failure must not hide a known conflict with the main board.
  const main = solder ? Object.values(d.with).find(o => PADS[o.part]?.supply || FIT[o.part]?.mark == 'U')?.part : d.board;
  const board = FIT[main] || PADS[main], volts = board?.volts ?? board?.pin?.volts;
  for (const { part } of Object.values(d.with)) {
    const f = FIT[part] || PADS[part];
    if (volts && f?.needs && f.needs != volts) return { wrong: [`${d.name}: Stop. ${cap0(f.me || part)} does not fit ${volts} V. Its record requires a ${f.needs} V main board. Check the supply and the signal limits separately.`] };
  }
  const parts = Object.entries(d.with).map(([id, o]) => ({ ...o, id, f: FIT[o.part] || PADS[o.part] }));
  const brain = parts.find(o => o.part == main);
  for (const v of d.variants || [{}]) {
    const crossed = busFaults(parts, (o, k) => v.legs?.[o.id + '.' + k] ?? o.legs?.[k], { id: brain?.id, bus: board?.bus, same: board?.same, power: Object.keys(d.nets || {}).filter(n => ['power', 'ground'].includes(d.nets[n].job)) }, stripComments(d.code || '')).filter(c => c[0] == 'stop');
    if (crossed.length) return { wrong: crossed.map(c => `${d.name}: Stop. ${c[1]}. ${c[2]}`) };
  }
  let { error, check } = d.code ? programCheck(d.code) : {};
  if (error) return { wrong: [d.name + ': ' + error] };
  const L = solder ? solderLayout(d, stay) : layoutOf(d, d.plan, stay); if (L.wrong) return L; if (L.moved) return { moved: 1 }; if (L.bad) return { wrong: [`${d.name}: Pinbin found no layout. ${L.bad}. ${L.only ? '' : `Use fewer or smaller parts, or change the connections${longer(d)}.`}`.trim()] };
  const pr = planOf(d, L.plan), none = [...new Set(eachVariant(pr, () => needsOf(pr).map(([k]) => k)).flat())].filter(k => !P[k]).map(k => `${k}${KINDS[k] ? ` (${k == 'link' ? 'short wire, bent' : `jumper wire, ${low0(KINDS[k])}`})` : ''}`); if (none.length) return { wrong: [`${d.name}: it needs a part record with the id ${none.join(' and ')}. Create it first, with the count that the person tells you`] };
  if (pr.program && pr.program != d.code) {
    const final = programCheck(pr.program);
    if (final.error) return { wrong: [d.name + ': ' + final.error] };
    check = final.check || check;
  }
  const all = eachVariant(pr, () => { void pr.saved; pr.help(); return { steps: stepsOf(pr).map(s => slug(s.t)), checks: pr.checks() }; }), checks = all.flatMap(v => v.checks);
  if (check) checks.push(['check', check]);
  const twice = all.flatMap(({ steps }) => steps.filter((n, i) => steps.indexOf(n) < i)), stop = checks.filter(c => c[0] == 'stop'), titles = l => [...new Set(l)];
  if (twice.length) return { wrong: [`${d.name}: two steps have the same title: ${titles(twice).join(', ')}. Change one of the matching t fields in stages[].try[]${solder ? ', solder[] or tests[]' : ''}.`] };
  if (stop.length) return { wrong: titles(stop.map(c => `${d.name}: Stop. ${c[1]}. ${c[2].replace(/ Do not (build this\. Tell your agent|solder\. Your agent must correct the plan first)\.$/, '')}`)) };
  return { steps: titles(all.flatMap(v => v.steps)), check: titles(checks.filter(c => c[0] == 'check').map(c => c[1])), ...L.kept ? {} : { plan: L.plan } };
}
function titlesOf(d) { // The steps of a project as it is now, with the parts of now
  try { const pr = d && planOf(d, d.plan); return pr ? [...new Set(eachVariant(pr, () => stepsOf(pr).map(s => slug(s.t))).flat())] : []; } catch { return []; } // It has no steps
}
export function checkAll(before, after, ids, fits, stay) {
  const from = (w, id) => w.project.find(p => p.id == id), use = w => { take({ version: 1, buy: [], build: [], part: w.part, project: [] }); takeFits(); };
  use(before); const old = ids.map(id => titlesOf(from(before, id))); // First, because a part gives its name and its words to the steps
  use(after);
  const wrong = fits.flatMap(id => wrongFit(id, P[id].fit));
  return { wrong, projects: Object.fromEntries(ids.map((id, i) => [id, wrong.length ? { wrong } : { ...checkOne(from(after, id), stay.includes(id)), old: old[i] }])) };
}

// ---- Everything that the page says about a project, as plain text
export function tell(id) {
  syncBuilds();
  const pr = PLAN[id]; if (!pr || ![...drafts(), ...projects()].includes(pr)) return null;
  const plain0 = t => plain(t).replace(/\u00a0/g, ' '), n = NOW[id], b = buildOf(id), out = [`# ${pr.name} (${id})`, pr.goal, pr.saved, `State: ${stateOf(pr)[1]}.${isArchived(pr) ? ' It is in the archive.' : ''}${b ? ` Build record: ${b.id}, rev ${b.rev}.` : ''}`], RES = { ok: ' Good.', stop: ' Stop.', '': '' };
  if (pr.variants) out.push(`Variants: ${pr.variants.map(v => `${v.id} (${v.name})${v.id == n.variant ? ', chosen' : ''}`).join('; ')}. The text below is for the chosen one.`);
  const late = takenSay(pr); if (late) out.push(`Check first: ${late}`);
  const syntax = pr.program ? programCheck(pr.program) : {};
  out.push('', '## Checks', ...syntax.check ? ['- Check first: ' + syntax.check] : [], ...pr.checks().map(c => `- ${RESULT[c[0]]}: ${c[1]}${c[1].endsWith('?') ? '' : '.'} ${plain0(c[2])}`), '', '## Parts', ...needsOf(pr).map(([k, m]) => `- ${k}: needs ${m}. ${P[k].name}. ${P[k].count ? 'Owned, but not counted' : `Owned: ${P[k].own}`}${P[k].ord ? `, ordered: ${P[k].ord}` : ''}`));
  if (pr.plan?.pin) out.push('', '## Pins that Pinbin chose', Object.entries(pr.plan.pin).filter(([k]) => NET.test(k) && !/^(GND|\d+V\d*)/.test(k)).map(([k, p]) => `${k} = ${p.slice(2)}`).join(', '));
  if (pr.program) out.push('', '## Program', syntax.error || 'Pinbin did not compile this program. Check the exact board, libraries and pin numbers. Compile this final copy before building.', pr.program);
  out.push('', '## Wires: id, name, from, to, color', ...pr.wires().map(w => `- ${w.id}: ${w.t}. ${w.A} → ${w.B}. ${w.bare ? 'A cut-off leg' : cap0(colorOf(w.c)) + (w.c == w.plan ? '' : ', chosen by the person')}`), '', '## Steps: x is done. The word in brackets is the mark for the build record');
  let i = 0; for (const [g, l] of pr.steps()) { out.push(`### ${g}`); for (const s of l) out.push(`${++i}. [${isDone(id, s) ? 'x' : ' '}] ${s.t} (${slug(s.t)}): ${plain0(s.b)}${(s.res || []).map(r => ` ${r[0]}:${RES[r[1]]} ${r[2]}`).join('')}`); }
  out.push('', '## If something is wrong', ...pr.help().map(h => `- ${h[0]}: ${plain0(h[1])}`));
  return out.filter(x => x !== undefined).join('\n');
}
