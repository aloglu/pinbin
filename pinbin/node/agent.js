// What the server asks about a project, for the agent. The browser never loads this file.
// First: is the data complete and plain? Every message says what to change.
import { P, PLAN, RESULT, cap0, colorOf, needsOf, slug, takenSay } from '../static/js/engine/core.js';
import { plain } from '../static/js/text.js';
import { LCD } from '../static/js/engine/parts/boards.js';
import { FIT, KNOWS, fitOf, takeFits } from '../static/js/engine/fit.js';
import { needOf, withHello } from '../static/js/engine/project.js';
import { isBoard } from '../static/js/engine/solder-fit.js';
import { take } from '../static/js/records.js';
import { NOW, buildOf, drafts, isArchived, isDone, planOf, projects, stateOf, syncBuilds } from '../static/js/projects.js';
import { ST } from '../static/js/state.js';
import { KEY, LEG, NET, asker, isN, isO, isT } from './asker.js';
import { planner } from './planner.js';
import { wrongSolder } from './solder-data.js';

const FIT_FIELDS = ['like', 'ohm', 'job', 'me', 'legs', 'row', 'free', 'say', 'body', 'tall', 'flat', 'turns', 'hand', 'finger', 'clear', 'hello', 'volts', 'io', 'gives', 'ways', 'put', 'test', 'why', 'checks', 'help', 'open'];
export function wrongFit(id, own) { // The field fit of a part record
  const ask = asker(`fit of ${id}`);
  if (!ask(isO(own), 'it must be a set of named fields')) return ask.bad;
  ask.only(own, FIT_FIELDS);
  if (KNOWS.includes(id)) ask(false, 'Pinbin has its own numbers for this part, so leave fit out');
  if (own.like !== undefined && !ask(KNOWS.includes(own.like) && FIT[own.like].legs && !FIT[own.like].mark, `like must be one of: ${KNOWS.filter(k => FIT[k].legs && !FIT[k].mark).join(', ')}`)) return ask.bad;
  if (own.ohm !== undefined) { ask(isN(own.ohm, 1, 1e7), 'ohm must be a number from 1 to 10000000'); ask(Object.keys(own).every(k => ['ohm', 'checks', 'help'].includes(k)), 'with ohm, use only checks and help. Pinbin knows the rest of a resistor'); }
  if (ask.bad.length) return ask.bad;
  const f = fitOf(own), names = Array.isArray(f.legs) ? f.legs.map(l => l?.[0]) : [], leg = n => names.includes(n), legs = (l, k) => ask(l === undefined || Array.isArray(l) && l.every(leg), `${k} must be a list of legs: ${names.join(', ')}`);
  if (!own.ohm) {
    if (!ask(Array.isArray(f.legs) && f.legs.length && f.legs.length <= 40 && f.legs.every(l => Array.isArray(l) && l.length == 3 && LEG.test(l[0]) && Number.isInteger(l[1]) && Number.isInteger(l[2]) && Math.abs(l[1]) < 30 && Math.abs(l[2]) < 12) && new Set(names).size == names.length, 'legs must be a list of [name, x, y]. x and y are whole holes from the first leg. A name has letters, numbers or _')) return ask.bad;
    ask(f.legs.some(l => l[1] == 0 && l[2] == 0), 'one leg must be at 0, 0'); ask(new Set(f.legs.map(l => l[1] + ',' + l[2])).size == names.length, 'two legs are in the same hole');
    ask(Array.isArray(f.body) && f.body.length && f.body.length <= 6 && f.body.every(b => isO(b) && ('w' in b ? isN(b.x, -80, 80) && isN(b.y, -60, 60) && isN(b.w, .5, 90) && isN(b.h, .5, 70) : Array.isArray(b.a) && Array.isArray(b.b) && [...b.a, ...b.b].length == 4 && [...b.a, ...b.b].every(v => isN(v, -80, 80)) && isN(b.r, .2, 30))), 'body must be a list of { x, y, w, h } or { a: [x, y], b: [x, y], r } in millimeters from the first leg. One hole is 2.54 mm');
    ask(isT(f.job, 24), 'job must be one or two words, for example Sensor'); ask(isT(f.me, 40) && f.me.startsWith('the '), 'me must name it in a sentence, for example "the distance sensor"');
  }
  ask(f.turns === undefined || Array.isArray(f.turns) && f.turns.length && f.turns.every(t => [0, 1, 2, 3].includes(t)), 'turns must be a list of quarter turns from 0 to 3'); f.turns ||= [0, 2];
  for (const k of ['row', 'free', 'gives']) legs(f[k], k);
  ask(f.say === undefined || isO(f.say) && Object.entries(f.say).every(([k, v]) => leg(k) && isT(v, 24)), 'say must name legs, for example { "plus": "long leg" }');
  ask(f.why === undefined || isO(f.why) && Object.entries(f.why).every(([k, v]) => leg(k) && isT(v)), 'why must give a sentence for a leg');
  ask(f.flat === undefined || Array.isArray(f.flat) && f.flat.length == 2 && f.flat.every(Number.isInteger) && Math.abs(f.flat[0]) + Math.abs(f.flat[1]) == 1, 'flat must be the direction of the flat side: [0, 1] is toward the person, and [0, -1] is away');
  ask(own.ohm || !(f.legs.length > 2 && f.row) || f.put, 'a part with three or more plain legs needs put. Say which way around it goes, for example with {flat}');
  for (const [k, a, b] of [['tall', .5, 60], ['finger', 0, 20], ['clear', 0, 20], ['io', 1, 24]]) ask(f[k] === undefined || isN(f[k], a, b), `${k} must be a number from ${a} to ${b}`);
  ask(f.volts === undefined || Array.isArray(f.volts) && f.volts.length == 2 && f.volts.every(v => isN(v, 1, 60)) && f.volts[0] <= f.volts[1], 'volts must be [lowest, highest], from the maker’s sheet');
  for (const k of ['put', 'open']) ask(f[k] === undefined || isT(f[k]), `${k} must be text with at most 330 characters`);
  if (ask(f.ways === undefined || Array.isArray(f.ways) && f.ways.every(isO), 'ways must be a list')) for (const w of f.ways || []) {
    ask.only(w, ['from', 'to', 'ohm', 'v', 'max', 'ma', 'one', 'press', 'gate', 'sense'], 'ways: ');
    ask(leg(w.from) && leg(w.to), 'ways: from and to must be legs'); for (const k of ['ohm', 'v', 'max', 'ma']) ask(w[k] === undefined || isN(w[k], 0, 1e7), `ways: ${k} must be a number`);
  }
  const t = f.test;
  if (t !== undefined && ask(isO(t), 'test must be a set of named fields')) { ask.only(t, ['t', 'legs', 'b', 'res', 'ohms'], 'test: '); ask(isT(t.t, 40) && isT(t.b) && Array.isArray(t.legs) && t.legs.length == 2 && t.legs.every(leg) && t.res, 'test needs t, b, two legs, and res'); ask.results(t.res, 'test: '); }
  ask(f.checks === undefined || Array.isArray(f.checks) && f.checks.every(c => Array.isArray(c) && ['check', 'none'].includes(c[0]) && isT(c[1], 60) && isT(c[2]) && c.length < 5), 'checks must be a list of ["check" or "none", title, text]');
  ask(f.help === undefined || Array.isArray(f.help) && f.help.every(h => Array.isArray(h) && isT(h[0], 70) && isT(h[1], 420)), 'help must be a list of [problem, what to do]');
  if (!ask.bad.length) FIT[id] = f;
  return ask.bad;
}

const RESERVED = ['uno', 'bread', 'usb', 'lcdon', 'me', 'flat', 'side', 'pin', 'at', 'color', 'colour'];
export function wrongData(d) { // The data of a project, before the planner sees it
  const ask = asker(d.name || d.id), t = d.with;
  ask(d.board == 'uno', 'Pinbin can plan only for the Arduino Uno (board: "uno") on one half-size breadboard. Other boards and batteries are not possible yet');
  if (!ask(Object.keys(t).length > 0 && Object.keys(t).length <= 20, 'with must hold 1 to 20 things')) return ask.bad;
  ask(Array.isArray(d.stages) && d.stages.length && d.stages.length <= 4 && d.stages.every(isO), 'stages must be a list with 1 to 4 stages'); if (ask.bad.length) return ask.bad;
  for (const [id, o] of Object.entries(t)) {
    const at = `with.${id}: `, f = FIT[o.part];
    ask(KEY.test(id) && !RESERVED.includes(id), at + 'use small letters and numbers for the name, at most 12, and not a word that Pinbin uses itself'); ask.only(o, ['part', 'name', 'job', 'me', 'stage', 'legs', 'why'], at);
    if (!ask(f?.legs, `${at}${o.part} cannot stand on a breadboard yet. Give its part record the field fit. The guide "part" says how`)) continue;
    if (f.mark) ask(id == 'lcd', at + 'the screen must have the name lcd');
    for (const [k, n] of [['name', 30], ['job', 24], ['me', 40]]) ask(o[k] === undefined || isT(o[k], n), `${at}${k} must be text with at most ${n} characters`);
    ask(o.stage === undefined || Number.isInteger(o.stage) && o.stage >= 0 && o.stage < d.stages.length, at + 'stage must be the number of a stage. The first one is 0');
    if (ask(isO(o.legs), at + 'legs must say where each leg goes, for example { "plus": "LIGHT", "minus": "GND" }')) for (const [l, n] of Object.entries(o.legs)) { ask(f.legs.some(x => x[0] == l), `${at}it has no leg ${l}. Its legs: ${f.legs.map(x => x[0]).join(', ')}`); ask(typeof n == 'string' && (NET.test(n) || n == '5V'), `${at}${l} must go to a connection: GND, 5V, or a name with letters, numbers and _`); }
    ask(o.why === undefined || isO(o.why) && Object.values(o.why).every(v => isT(v)), at + 'why must give a sentence for a leg');
  }
  ask(Object.values(t).filter(o => FIT[o.part]?.mark).length < 2, 'only one screen fits');
  const nets = new Set(Object.values(t).flatMap(o => isO(o.legs) ? Object.values(o.legs) : [])), known = [...Object.keys(t), 'uno', 'bread', 'usb'], on = (l, at) => ask(l === undefined || Array.isArray(l) && l.every(x => known.includes(x)), `${at}on must be a list of: ${known.join(', ')}`);
  ask(d.nets === undefined || isO(d.nets) && Object.entries(d.nets).every(([k, v]) => nets.has(k) && isO(v) && Object.keys(v).every(x => ['name', 'why'].includes(x) && isT(v[x]))), `nets can give a name and a why to: ${[...nets].join(', ')}`);
  ask(d.apart === undefined || Array.isArray(d.apart) && d.apart.every(a => Array.isArray(a) && a.length == 3 && t[a[0]] && t[a[1]] && !FIT[t[a[0]].part]?.mark && !FIT[t[a[1]].part]?.mark && isN(a[2], 1, 60)), 'apart must be a list of [thing, thing, millimeters]');
  if (d.screen !== undefined && ask(t.lcd && Array.isArray(d.screen) && d.screen.length == 2 && d.screen.every(l => typeof l == 'string' && l.length <= 16), 'screen must be the two lines on the text screen, each with at most 16 characters')) {
    const no = [...new Set(d.screen.join(''))].filter(c => !LCD.dots[c]); ask(!no.length, `the text screen has no ${no.join(' ')}. It has English letters, numbers, the usual signs except \\ and ~, and also ${Object.keys(LCD.dots).filter(c => c > '~').join(' ')}`);
  }
  d.stages.forEach((s, i) => {
    const at = `stage ${i}: `; ask.only(s, ['name', 'wait', 'last', 'on', 'try'], at); on(s.on, at); ask(isT(s.name, 40), at + 'it needs a name'); for (const k of ['wait', 'last']) ask(s[k] === undefined || isT(s[k]), `${at}${k} must be text`); ask(!i || s.last, at + 'last must say what to do after the USB cable is in');
    if (ask(s.try === undefined || Array.isArray(s.try) && s.try.length < 13 && s.try.every(isO), at + 'try must be a list of steps')) for (const x of s.try || []) { ask.only(x, ['t', 'b', 'on', 'res', 'screen'], at + 'try: '); ask(isT(x.t, 40) && isT(x.b), at + 'each step in try needs t, a title with at most 40 characters, and b, a text with at most 330'); on(x.on, at + 'try: '); ask.results(x.res, at); }
  });
  ask(d.help === undefined || Array.isArray(d.help) && d.help.every(h => Array.isArray(h) && isT(h[0], 70) && isT(h[1], 420) && Array.isArray(h[2]) && h[2].every(x => known.includes(x) || nets.has(x))), 'help must be a list of [problem, what to do, [things and connections to look at]]');
  ask(d.checks === undefined || Array.isArray(d.checks) && d.checks.every(c => Array.isArray(c) && ['check', 'stop', 'none'].includes(c[0]) && isT(c[1], 60) && isT(c[2]) && Array.isArray(c[3]) && c[3].every(x => known.includes(x)) && c.length == 4), 'checks must be a list of ["check", title, text, [things]]');
  if (!ask(typeof d.code == 'string' && /void\s+setup\s*\(/.test(d.code) && /void\s+loop\s*\(/.test(d.code), 'code must be a whole Arduino program with setup and loop')) return ask.bad;
  // Pinbin chooses the pins and writes their numbers into the program. A number anywhere else would then be wrong.
  const bare = /\b(?:pinMode|digitalWrite|digitalRead|analogWrite|analogRead|attachInterrupt|tone|noTone|pulseIn|shiftOut|attach)\s*\(\s*(?:digitalPinToInterrupt\s*\(\s*)?A?\d+\b/.exec(d.code), define = [...nets].find(n => NET.test(n) && new RegExp(`#define\\s+${n}\\b`).test(d.code));
  ask(!bare, `the program uses a pin number in “${bare?.[0]}”. Use the name of the connection, and give it its number once: const byte LIGHT = 9;`);
  ask(!define, `write “const byte ${define} = …;” in the program, and not #define. Pinbin corrects the number there`);
  for (const [, n] of d.code.matchAll(/\bpinMode\s*\(\s*([A-Za-z_]\w*)\s*,/g)) ask(nets.has(n) || n == 'LED_BUILTIN' || !new RegExp(`\\b${n}\\s*=\\s*A?\\d+\\s*;`).test(d.code), `the program uses the pin ${n}, but no leg in with goes to ${n}`);
  return ask.bad;
}

// Why no layout is possible, in words
export const BAD = { 'no pin': (a, n) => `${a}: no pin of the Arduino can do this job, or two connections want the same pin`, 'not joined': a => `${a}: its points do not come together`, joins: (a, b, c) => `${b} and ${c} touch`, 'too close': (a, b) => `${a} and ${b} do not fit next to each other`, 'too near': (a, b) => `${a} and ${b} are not far enough apart`, covers: (a, k, b) => `${a} covers a hole that ${b} needs`, 'same place': (k, a, b) => `${a} and ${b} need the same hole`, cross: (a, b) => `${a} and ${b} cross`, 'too long': a => `${a} is too long` };
export const badSay = l => [...new Set(l.map(b => BAD[b[0]](...b.slice(1))))].slice(0, 6).join('. ');

export function layoutOf(d, start, stay) { // The old layout if it is still right, or a new one. stay: the person built with the old one, so do not look for another
  const code = withHello(d, d.code).program, need = needOf(d, code), S = planner(need), ids = Object.keys(need.parts);
  if (start) try {
    const pins = Object.entries(need.nets).filter(([, n]) => n.pins && !HUB_NET(n)).map(([k, n]) => [start.pin[k], n]), same = Object.keys(start.place).sort().join() == [...ids].sort().join();
    if (same && pins.every(([p, n]) => n.pins.includes(p)) && new Set(pins.map(p => p[0])).size == pins.length && start.wires.every(w => need.nets[w.net]) && ids.every(i => S.fits(i, start.place[i])) && !S.judge(start).bad.length) return { plan: start, kept: true };
  } catch { /* Something that the old layout needs is gone */ }
  if (stay) return { moved: 1 };
  let best = null; const t = Date.now();
  for (let seed = 1; seed <= 5 && !(seed > 2 && best && !best.judge.bad.length) && Date.now() - t < 30000; seed++) {
    const b = S.search({ seed, runs: 1, steps: 5000 + ids.length * 700 });
    if (!best || b.judge.score < best.judge.score) best = b;
  }
  const { judge: J, place, desk, wires, pin } = best;
  return J.bad.length ? { bad: badSay(J.bad) } : { plan: { place, desk, wires, pin, order: J.order, score: +J.score.toFixed(1), crossings: J.crossings } };
}
const HUB_NET = n => !!n.hub;

// A board for solder keeps its layout. Pinbin can check one, but it cannot plan a new one yet
function solderLayout(d) {
  if (!d.plan) return { wrong: [`${d.name}: Pinbin cannot plan a new board for solder yet. Use board: "uno" and a breadboard`] };
  const l = planOf(d, d.plan).wrong();
  return l.length ? { wrong: [`${d.name}: this change needs another layout, and Pinbin cannot plan a board for solder yet. ${l.slice(0, 6).join('. ')}`] } : { plan: d.plan, kept: true };
}
const stepsOf = pr => pr.steps().flatMap(g => g[1]);
function eachVariant(pr, f) { // Everything of a project, once for each variant
  const was = ST.v[pr.id], out = (pr.variants || [{}]).map(v => { ST.v[pr.id] = v.id; return f(); });
  if (was === undefined) delete ST.v[pr.id]; else ST.v[pr.id] = was;
  return out;
}

export function checkOne(d, stay) {
  const solder = isBoard(d.board), fits = Object.values(P).filter(p => p.fit && Object.values(d.with).some(o => o.part == p.id)).flatMap(p => wrongFit(p.id, p.fit)), wrong = fits.length ? fits : solder ? wrongSolder(d) : wrongData(d);
  if (wrong.length) return { wrong };
  try {
    const L = solder ? solderLayout(d) : layoutOf(d, d.plan, stay); if (L.wrong) return L; if (L.moved) return { moved: 1 }; if (L.bad) return { wrong: [`${d.name}: Pinbin found no layout. ${L.bad}. Use fewer or smaller parts, or change the connections.`] };
    const pr = planOf(d, L.plan), all = eachVariant(pr, () => { void pr.saved; pr.help(); return { steps: stepsOf(pr).map(s => slug(s.t)), checks: pr.checks() }; }), checks = all.flatMap(v => v.checks);
    const twice = all.flatMap(({ steps }) => steps.filter((n, i) => steps.indexOf(n) < i)), stop = checks.filter(c => c[0] == 'stop'), titles = l => [...new Set(l)];
    if (twice.length) return { wrong: [`${d.name}: two steps have the same title: ${titles(twice).join(', ')}. Give the things different names.`] };
    if (stop.length) return { wrong: titles(stop.map(c => `${d.name}: Stop. ${c[1]}. ${c[2].replace(/ Do not (build this\. Tell your agent|solder\. Your agent must correct the plan first)\.$/, '')}`)) };
    return { steps: titles(all.flatMap(v => v.steps)), check: titles(checks.filter(c => c[0] == 'check').map(c => c[1])), ...L.kept ? {} : { plan: L.plan } };
  } catch (e) { return { wrong: [`${d.name}: ${e.message}`] }; }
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
  out.push('', '## Checks', ...pr.checks().map(c => `- ${RESULT[c[0]]}: ${c[1]}. ${plain0(c[2])}`), '', '## Parts', ...needsOf(pr).map(([k, m]) => `- ${k}: needs ${m}. ${P[k].name}. ${P[k].count ? 'Owned, but not counted' : `Owned: ${P[k].own}`}${P[k].ord ? `, ordered: ${P[k].ord}` : ''}`));
  if (pr.plan?.pin) out.push('', '## Pins that Pinbin chose', Object.entries(pr.plan.pin).filter(([k]) => NET.test(k) && !/^(GND|5V)/.test(k)).map(([k, p]) => `${k} = ${p.slice(2)}`).join(', '));
  out.push('', '## Wires: id, name, from, to, color', ...pr.wires().map(w => `- ${w.id}: ${w.t}. ${w.A} → ${w.B}. ${w.bare ? 'A cut-off leg' : cap0(colorOf(w.c)) + (w.c == w.plan ? '' : ', chosen by the person')}`), '', '## Steps: x is done. The word in brackets is the mark for the build record');
  let i = 0; for (const [g, l] of pr.steps()) { out.push(`### ${g}`); for (const s of l) out.push(`${++i}. [${isDone(id, s) ? 'x' : ' '}] ${s.t} (${slug(s.t)}): ${plain0(s.b)}${(s.res || []).map(r => ` ${r[0]}:${RES[r[1]]} ${r[2]}`).join('')}`); }
  out.push('', '## If something is wrong', ...pr.help().map(h => `- ${h[0]}: ${plain0(h[1])}`));
  return out.filter(x => x !== undefined).join('\n');
}
