// The two example projects and a project on a board for solder: holes, connections, safe order, texts and 3D. The rest about solder is in solder-project.test.mjs.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T3 from '../../pinbin/static/vendor/three.module.min.js';
import { FIT, takeFits } from '../../pinbin/static/js/engine/fit.js';
import { sample, text } from './load.mjs';
import { clashes } from '../../pinbin/static/js/engine/clearance.js';
import { COLORS, DESK, P, PINS, PLAN, WORDS, holders, inkOn, taken, takenSay } from '../../pinbin/static/js/engine/core.js';
import { ART, RAILS, ROWY, hole } from '../../pinbin/static/js/engine/drawing.js';
import { P3 } from '../../pinbin/static/js/engine/models/boards.js';
import { M3, boot3 } from '../../pinbin/static/js/engine/models/index.js';
import { EC, LCD, UNO } from '../../pinbin/static/js/engine/parts/boards.js';
import { glowsOf, withHello, make } from '../../pinbin/static/js/engine/project.js';
import { makeSolder } from '../../pinbin/static/js/engine/solder-project.js';
import { SRC } from '../../pinbin/static/js/engine/sources.js';
import { take } from '../../pinbin/static/js/records.js';
import { ST } from '../../pinbin/static/js/state.js';

// Canvas without a screen: the models draw their markings on it
const ink = new Proxy({}, { get: (_, k) => /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k == 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
globalThis.Path2D = class {};
globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ getContext: () => ink, style: {} }) };
const records = sample(); records.part.find(p => p.id == 'mf').owned = 10; take({ draft: [], ...records }); takeFits(); boot3(T3); ST.v.kadran = 'v2';
for (const d of records.project) PLAN[d.id] = d.board == 'uno' ? make(d, d.plan, d.code) : makeSolder(d, d.plan); // Without projects.js, so nothing is kept between two questions
for (const d of records.project) if (d.trial) DESK.push({ name: d.trial.name, of: d.id, has: Object.entries(d.trial.has) });
const TIMER = PLAN.timer, KADRAN = PLAN.kadran, MADE = Object.values(PLAN).filter(p => !p.solder), V = ['v2', 'd0'], as = (v, f) => { ST.v.kadran = v; try { return f(); } finally { ST.v.kadran = 'v2'; } };
const steps = pr => pr.steps().flatMap(([g, l]) => l.map(s => ({ ...s, g }))), each = f => { for (const p of MADE) f(p, p.id); for (const v of V) as(v, () => f(KADRAN, v)); };
const union = pairs => { const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]); pairs.forEach(([a, c]) => up[f(a)] = f(c)); return (...k) => assert.equal(new Set(k.map(f)).size, 1, k.join(' ')) || f(k[0]); };
const strip = k => k[1] == '.' ? k : /^[tb][np]/.test(k) ? k.slice(0, 2) : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1);

test('timer: each hole holds one lead', () => {
  const legs = steps(TIMER).filter(s => s.pts && !/[Tt]est/.test(s.t)).flatMap(s => s.pts), l = [...TIMER.wires().flatMap(w => [w.a, w.b]), ...legs];
  assert.equal(new Set(l).size, l.length, l.filter((k, i) => l.indexOf(k) != i).join()); assert.equal(legs.length, 5 + 4 + 2 + 2 + 2 + 3 + 2);
});
test('timer: connections match the program and the parts', () => {
  const n = union([...TIMER.wires().map(w => [strip(w.a), strip(w.b)]), ['U.GND', 'U.GND2']]), ino = text('examples/knob_timer/knob_timer.ino');
  const gnd = n('tn', 'U.GND', 'L.GND', 'hi5', 'hi12', 'hi19', 'lo29'), pow = n('tp', 'U.5V', 'L.VCC', 'lo24'); assert.notEqual(gnd, pow);
  // With the three legs at the back, the drawing gives B, ground, A from left to right. A comes first when you turn to the right. The program expects A at KNOB_2.
  const pin = k => new RegExp(`\\b${k}\\s*= (A?\\d+);`).exec(ino)[1], sig = { KNOB_1: 'hi4', KNOB_2: 'hi6', BUTTON: 'lo10', LIGHT: 'hi14', BUZZER: 'hi28' };
  const at = Object.entries(sig).map(([k, s]) => n('U.' + pin(k), s)); assert.equal(new Set([gnd, pow, ...at]).size, 7); assert.deepEqual([pin('KNOB_1'), pin('KNOB_2')].sort(), ['2', '3']); // Only 2 and 3 can wake the program on an Uno n('U.SDA', 'L.SDA'); n('U.SCL', 'L.SCL');
  // The parts in between: 220 Ω from f14 to f18 with the LED at h18, and the transistor between buzzer minus, 1 kΩ and ground
  const at2 = t => steps(TIMER).find(s => s.t == t).pts.map(strip); assert.deepEqual(at2('220 Ω resistor'), ['hi14', 'hi18']); assert.deepEqual(at2('Red LED'), ['hi18', 'hi19']); assert.deepEqual(at2('Knob'), ['hi4', 'hi5', 'hi6', 'lo4', 'lo6']); assert.deepEqual(at2('Button').sort(), ['hi10', 'hi12', 'lo10', 'lo12']); // The signal and ground are corner to corner, so the pairs inside the button cannot join them
  assert.ok(!TIMER.wires().some(w => [w.a, w.b].some(k => /^(lo|hi)[46]$/.test(strip(k)) && k[0] <= 'e')), 'no wire uses the two front legs of the black knob'); assert.deepEqual(at2('Buzzer'), ['lo24', 'lo27']); assert.deepEqual(at2('Transistor'), ['lo27', 'lo28', 'lo29']); assert.deepEqual(at2('1 kΩ resistor').sort(), ['hi28', 'lo28']);
});
test('timer: Arduino sockets are in the order that is printed on an Uno', () => { // docs.arduino.cc, UNO R3 pinout
  const names = r => r.map(x => x[0].replace('GND2', 'GND').replace('GND3', 'GND')); assert.deepEqual(names(UNO.row(UNO.low)).slice(-6), ['A0', 'A1', 'A2', 'A3', 'A4', 'A5']);
  const top = names(UNO.row(UNO.top)); assert.deepEqual(top.slice(-8), ['7', '6', '5', '4', '3', '2', '1', '0']); assert.deepEqual(LCD.pins, ['GND', 'VCC', 'SDA', 'SCL']);
});
test('night light: the program works with a pretend sensor and button, on the pins that the plan chose', () => { const f = mkdtempSync(tmpdir() + '/night-'); try { writeFileSync(f + '/night.ino', PLAN.night.program); execFileSync('bash', [new URL('./programs/night_light.sh', import.meta.url).pathname, f + '/night.ino', ...['SENSOR', 'BUTTON', 'LIGHT'].map(n => PLAN.night.plan.pin[n].slice(2)), '1'], { stdio: 'pipe' }); } finally { rmSync(f, { recursive: true }); } });
test('timer: the program works with a pretend knob, button and screen', () => { const f = mkdtempSync(tmpdir() + '/timer-'); try { writeFileSync(f + '/timer.ino', TIMER.program); execFileSync('bash', [new URL('./programs/knob_timer.sh', import.meta.url).pathname, f + '/timer.ino', '1'], { stdio: 'pipe' }); } finally { rmSync(f, { recursive: true }); } });

test('the knob: legs are where the drawing has them, bent by less than half a millimeter', () => { // Alps EC11E drawing: three legs 2.5 mm apart, 7.5 mm from the middle. Two legs 5 mm apart, 7 mm from the middle.
  const near = (a, c, d, m) => assert.ok(Math.abs(a - c) <= d, `${m}: ${a} and ${c}`); near(EC.back, 7.5, .5, 'back'); near(EC.front, 7, .5, 'front'); near(EC.w, 11.7, .01); near(EC.h, 4.5, .01);
  const [x5, yg] = hole('g5'), [x4, yc] = hole('c4'); near(yc - yg, 14.5, 1, 'rows on the breadboard'); near(yc - yg, EC.back + EC.front, .01, 'model'); near(x5 - x4, 2.5, .05, 'legs');
  const K = k => KADRAN.mm('knob.' + k); near(K('CLK')[1] - K('SW')[1], EC.back + EC.front, .01, 'on a board for solder'); near(K('DT')[0] - K('CLK')[0], 5, .1);
  const m = M3.make('timer'), o = m.it.find(o => o.userData.id == 'ec11'); m.g.updateMatrixWorld(true); for (const k of ['g4', 'g5', 'g6', 'c4', 'c6']) { const [x, z] = hole(k); let hit = 0; o.traverse(q => { if (q.isMesh) { const e = new T3.Box3().setFromObject(q); if (e.min.y < M3.TOP - 1 && x > e.min.x && x < e.max.x && z > e.min.z && z < e.max.z) hit = 1; } }); assert.ok(hit, 'a leg goes into ' + k); }
  // Its body must not cover a hole that a wire still needs
  const [cx, gy] = hole('g5'), cy = gy + EC.back; for (const w of TIMER.wires()) for (const k of [w.a, w.b]) { if (k[1] == '.') continue; const [x, y] = hole(k); assert.ok(Math.abs(x - cx) > EC.w / 2 + 1 || Math.abs(y - cy) > EC.d / 2 + 1, k); }
});
test('placing a part: the picture lifts it and shows every hole that the text names', () => each((pr, v) => {
  const S = steps(pr).filter(s => s.lift), ids = new Set(M3.make(pr.id).it.map(o => o.userData.id)); assert.ok(S.length >= (pr.solder ? 13 : 5));
  for (const s of S) { s.lift.forEach(i => { assert.ok(ids.has(i), i); assert.ok(s.on.includes(i), i); }); if (!pr.solder) assert.deepEqual([...s.b.matchAll(/\b([a-j]\d+)\b/g)].map(m => m[1]).sort(), [...s.pts].sort(), s.t); }
  if (pr == KADRAN) { const P = S.filter(s => s.path); assert.ok(P.length >= 9); for (const s of P) { const { from, to, dc, dr, say } = s.path; assert.deepEqual([from[0] + dc, from[1] + dr], to); assert.ok(s.b.includes(say), s.t); assert.ok(s.pts.some(k => String(KADRAN.AT[k]) == String(to)), s.t); for (const [n, w] of [[dr, dr < 0 ? 'up' : 'down'], [dc, dc < 0 ? 'left' : 'right']]) if (n) assert.match(say, new RegExp(`\\b${Math.abs(n)} holes? ${w}`)); } }
}));

test('steps: safe order, unique names, nothing forgotten', () => each((pr, v) => {
  const S = steps(pr), first = f => S.findIndex(f), last = f => S.findLastIndex(f), id = c => s => s.wire?.[0] == c, W = pr.wires(); assert.equal(new Set(S.map(s => s.t)).size, S.length, v);
  for (const w of W) assert.equal(S.filter(s => s.on.includes(w.id) && s.wire).length, 1, v + w.id); const base = !pr.solder ? s => S.indexOf(s) < first(s => /^Plug in/.test(s.t)) : () => true;
  const G = S.filter(base), at = (f, l) => l ? G.findLastIndex(f) : G.findIndex(f); assert.ok(at(id('g'), 1) < at(id('s')) && at(id('s'), 1) < at(id('p')), v); assert.match(S[0].t, /^(Unplug|Keep the battery and USB away)/);
  const usb = first(s => /^(Plug in the USB|Connect the USB)/.test(s.t)); assert.ok(usb > at(id('p'), 1)); assert.ok(S.slice(at(id('p'), 1), usb).some(s => s.res?.some(x => x[0] == 'Keeps beeping' && x[1] == 'stop')), 'a beep test comes before power');
  if (pr == KADRAN) { const bat = first(s => s.t == 'Plug in the battery'); assert.ok(last(s => s.wire) < bat && usb < bat && first(s => s.t == 'Measure the battery plug') < bat && first(s => s.t == 'Tape under the battery') < bat); assert.match(S[bat].b, /switch is OFF.*USB is out/); assert.ok(S.slice(usb, bat).some(s => /^Unplug USB/.test(s.t))); }
  else if (pr.data.stages.length > 1) { const off = S.findIndex((s, i) => i > usb && /^Unplug/.test(s.t)); assert.ok(off < S.findLastIndex(id('g')) && S.slice(off).findIndex(id('g')) < S.slice(off).findIndex(id('s')) && S.slice(off).findIndex(id('s')) < S.slice(off).findIndex(id('p'))); assert.ok(S.slice(off).findIndex(id('p')) < S.slice(off).findIndex(s => /^Beep test/.test(s.t)) && S.slice(off).findIndex(s => /^Beep test/.test(s.t)) < S.slice(off).findIndex(s => /^(Plug in|Connect the USB)/.test(s.t))); }
}));
test('no text says what this person’s own copy looks like, because Pinbin has not seen it', () => {
  for (const [k, f] of Object.entries(FIT)) assert.doesNotMatch(JSON.stringify([f.checks, f.help, f.put, f.test, f.why, f.again, f.off, f.start]) || '', /your (own )?(photo|copy)/i, k);
  for (const [k, l] of Object.entries(SRC)) assert.doesNotMatch(l.join(' '), /your (own )?(photo|copy)|your board is/i, k);
  assert.deepEqual(FIT.lcd.checks.map(c => c[0]), ['check'], 'the order of the pins of a screen stays open until the person reads it');
  const [, title, say] = FIT.lcd.checks[0]; assert.match(title, /^Read the names/); assert.ok(say.includes(`${LCD.pins.slice(0, 3).join(', ')} and ${LCD.pins[3]}, in this order`), 'the same order as in the picture'); assert.match(say, /different, do not connect the screen/);
  const help = Object.fromEntries(FIT.uno.help.map(([t, b, on]) => [t, [b, on]])); assert.match(help['The app shows the word “signature”'][0], /another chip.* your agent/); assert.deepEqual(help['The app shows the word “signature”'][1], ['uno']); assert.match(help['The computer does not find the Arduino'][0], /another USB cable.*driver/); assert.deepEqual(help['The computer does not find the Arduino'][1], ['usb']);
});
test('records, links and sources exist', () => each((pr, v) => {
  const ids = new Set(M3.make(pr.id).it.map(o => o.userData.id)), word = t => { for (const w of String(t).matchAll(/\[\[([^\]|]+)/g)) assert.ok(WORDS[w[1][0].toUpperCase() + w[1].slice(1)], w[1]); };
  for (const [k] of pr.needs) { assert.ok(P[k], k); if (k == pr.data.wire) continue; assert.ok(ART[k], 'flat drawing of ' + k); assert.ok(M3.make(k), '3D of ' + k); word(P[k].what + P[k].care + (P[k].facts || []).map(f => f[2]).join() + (PINS[k] || []).map(p => p.say).join()); }
  for (const s of steps(pr)) { word(s.b); assert.doesNotMatch(s.b, /\$[abx]|undefined|NaN/, s.t); s.on.forEach(i => assert.ok(ids.has(i), `${v} ${s.t} ${i}`)); (s.pts || []).forEach(k => assert.ok(P3[pr.id](k).every(Number.isFinite), k)); }
  for (const c of [...pr.checks().map(c => [c[2], c[3], c[4], c[0]]), ...pr.help().map(h => [h[1], h[2]])]) { word(c[0]); (c[1] || []).forEach(i => assert.ok(ids.has(i), v + ' ' + i)); (c[2] || '').split(' ').filter(Boolean).forEach(s => assert.ok(SRC[s], s)); if (c[3]) assert.match(c[3], /^(stop|check|none)$/); }
  for (const l of Object.values(pr.obj)) l.forEach(i => assert.ok(ids.has(i) || i == 'lcdon', i)); const txt = JSON.stringify([steps(pr), pr.checks(), pr.help()]); assert.doesNotMatch(txt, /\b(is|are) (now )?(safe|ready)\b/i);
}));
test('3D: every wire ends on its contact', () => each((pr, v) => {
  const m = M3.make(pr.id); m.g.updateMatrixWorld(true);
  for (const w of pr.wires()) { const o = m.it.find(o => o.userData.id == w.id), x = new T3.Box3().setFromObject(o).expandByScalar(.8); for (const k of [w.a, w.b]) { const [px, , pz] = P3[pr.id](k); assert.ok(x.containsPoint(new T3.Vector3(px, (x.min.y + x.max.y) / 2, pz)), `${v} ${w.id} ${k}`); } if (o.userData.gap !== undefined) assert.ok(o.userData.gap > .98, `${w.id} runs through another wire: ${o.userData.gap}`); }
  if (pr.solder) for (const k in pr.AT) { const [id] = k.split('.'), x = new T3.Box3().setFromObject(m.it.find(o => o.userData.id == id)).expandByScalar(.6), [px, pz] = pr.mm(k), y = pr.cast[id].f.seat ? (x.min.y + x.max.y) / 2 : 0; assert.ok(x.containsPoint(new T3.Vector3(px, y, pz)), k + ' has its part'); }
}));
test('resistor bands match the value', () => { for (const [id, ohm] of [['r220', 220], ['r1000', 1000], ['r10000', 10000], ['r220000', 220000]]) { const c = P[id].m3[1]; assert.equal((c[0] * 100 + c[1] * 10 + c[2]) * 10 ** c[3], ohm); } });
const texts = () => { const l = [], add = (id, t) => t && l.push([id, String(t).replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')]); each((pr, v) => { add(v, pr.goal); add(v, pr.saved); steps(pr).forEach(s => { add(v + ' ' + s.t, s.t + '.'); add(v + ' ' + s.t, s.b); (s.res || []).forEach(x => add(v + ' ' + s.t + ' ' + x[0], x[2])); }); pr.wires().forEach(w => add(w.id, w.why)); pr.checks().forEach(c => { add(c[1], c[1] + '.'); add(c[1], c[2]); }); pr.help().forEach(h => add(h[0], h[1])); (pr.variants || []).forEach(x => add(x.id, x.say)); });
  for (const p of Object.values(P)) { add(p.id, p.what); add(p.id, p.care); add(p.id, p.inUse); (p.facts || []).forEach(f => add(p.id, f[2])); if (p.check) add(p.id, p.check[1]); } for (const [k, v] of Object.entries(PINS)) v.forEach(p => add(k + ' ' + p.name, p.say)); 
  return [...new Map(l.map(x => [x[1], x])).values()]; };
test('texts use everyday words and short sentences', () => { // The owner is new to electronics. A text must not explain one unknown word with another.
  const hard = /return path|conduct|\bcurrent\b|(?<!short )\bcircuit|(?<!game )\bcontroller|\boutput|\binput|\bpolarity|\bserial (?!adapter)|\bpulse|\blogic|\bamplitude|\bpotential\b|\bresist(s|ance)\b|\bdissipat|\bcontinuity|\bpads? (?=grid)/i;
  for (const [id, t] of texts()) { assert.doesNotMatch(t, hard, id + ': ' + t); assert.ok(t.length <= 330, id + ' is too long: ' + t.length); for (const x of t.split(/[.!?] /)) assert.ok(x.split(' ').length <= 26, id + ': ' + x); }
});

// The owner heard nothing in a beep test and read that as a failure. Silence was the good result, and the step did not say so.
test('every test says what each result means', () => each((pr, v) => {
  for (const s of steps(pr)) {
    if (/\bmeter\b|beep test/i.test(s.b) || /^Test |beep test/i.test(s.t)) assert.ok(s.res, `${v} ${s.t}: no results`); if (!s.res) continue; const n = s.res.map(x => x[0]), t = v + ' ' + s.t;
    assert.ok(n.length > 2 && n.length < 5 && new Set(n).size == n.length, t); for (const [a, k, x] of s.res) { assert.ok(['ok', 'stop', ''].includes(k), t); assert.ok(a.length <= 17 && x.length <= 62, `${t}: ${a} ${x.length}`); } assert.ok(s.res.some(x => x[1] == 'ok'), t + ': no good result'); assert.ok(s.res.some(x => x[1] != 'ok'), t); assert.ok(s.b.length <= 215, `${t}: ${s.b.length}`);
    if (!s.ohms && !/DC volts|USB|^It must say Set|^Hold your hand|Try the /.test(s.b + s.t)) { assert.ok(n.includes('No beep') && n.includes('Keeps beeping'), t); assert.ok(!n.includes('One short beep') || n[1] == 'One short beep', t); }
  }
  for (const s of steps(pr).filter(s => s.res && /from \+ to|^Beep test again|^(3\.3|5).V and ground|^Battery plus/.test(s.t))) { const k = Object.fromEntries(s.res.map(x => [x[0], x[1]])); assert.deepEqual([k['No beep'], k['Keeps beeping'], k['On and off']], ['ok', 'stop', 'stop'], s.t); }
}));
// Wires that cross are hard to follow and to push in. Count the crossings on the way that each wire takes. This number may only go down.
const crossings = pr => { const W = pr.wires().flatMap(w => { const p = w.path || [pr.point(w.a), pr.point(w.b)]; return p.slice(1).map((q, i) => [w, p[i], q]); }), side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), l = []; W.forEach(([w, a, b], i) => W.slice(i + 1).forEach(([v, c, d]) => { if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) l.push(w.id + ' ' + v.id); })); return l; };
const CROSS = { timer: 21, night: 0, v2: 10, d0: 10 };
test('wires do not cross more than before', () => each((pr, v) => { const l = crossings(pr); if (process.env.CROSS) console.log(v, l.length, l.join(', ')); assert.ok(l.length <= CROSS[v], `${v}: ${l.length} crossings: ${l.join(', ')}`); }));
test('nothing lies on a hole that a wire or a leg needs', () => {
  for (const p of MADE) assert.deepEqual(clashes(p), [], p.id);
  const was = TIMER.wires, put = (id, o) => { TIMER.wires = () => was().map(w => w.id == id ? { ...w, ...o } : w); try { return clashes(TIMER); } finally { TIMER.wires = was; } };
  assert.deepEqual(put('p1', { b: 'tp5' }), [['g3', 'tp5', 'p1']], 'the mistake that the owner found'); assert.equal(put('g4', { a: 'j19', b: 'tn23' }).length > 0, true); assert.ok(put('s5', { a: 'g18' }).some(x => x[0] == 'led')); assert.ok(put('g5', { b: 'tn29' }).some(x => x[1] == 'crossing' || x[1] == 'tn29' || x[0] == 'g5'));
  TIMER.wires = () => was().map(w => w.id == 'p1' ? { ...w, b: 'tp5' } : w); try { assert.equal(TIMER.checks()[0][0], 'stop'); } finally { TIMER.wires = was; } assert.notEqual(TIMER.checks()[0][0], 'stop');
});

test('flat sides: a part opens on a real side, and never on one that is not drawn', () => {
  const S = ['top', 'bottom', 'front', 'back', 'left', 'right']; for (const p of Object.values(P)) for (const k of ['face', 'undrawn']) if (p[k]) assert.ok(S.includes(p[k]) && (p.face || 'top') != p.undrawn, `${p.id} ${k}`);
});
const own = (plan, o, f) => { ST.wire = { [plan]: o }; try { return f(); } finally { ST.wire = {}; } };
test('a wire takes the color that the person chose, in the list, the steps, the help and the model', () => {
  own('timer', { s7: 'Brown' }, () => { const w = TIMER.wires().find(w => w.id == 's7'); assert.equal(w.c, COLORS.Brown); assert.equal(w.plan, COLORS.Green); assert.equal(steps(TIMER).find(s => s.wire == 's7').c, COLORS.Brown); assert.match(TIMER.help().find(h => /both do nothing/.test(h[0]))[1], /pull the brown wire out of A0/); });
  assert.match(TIMER.help().find(h => /both do nothing/.test(h[0]))[1], /pull the green wire out of A0/);
  own('kadran', { 'g-screen.GND': 'Orange', [KADRAN.wires().find(w => w.bare).id]: 'Red' }, () => { const W = KADRAN.wires(); assert.equal(W.find(w => w.id == 'g-screen.GND').c, COLORS.Orange); assert.notEqual(W.find(w => w.bare).c, COLORS.Red, 'a bare leg has no color'); });
  own('timer', { s7: 'no such color' }, () => assert.equal(TIMER.wires().find(w => w.id == 's7').c, COLORS.Green));
});
test('a red ground wire or a black power wire is a warning, never a Stop', () => {
  for (const [pr, k] of [[TIMER, 'timer'], [KADRAN, 'kadran']]) { const W = pr.wires(), n = pr.checks().length, g = W.filter(w => w.id[0] == 'g'), p = W.filter(w => w.id[0] == 'p');
    for (const [l, c, r] of [[g, 'Red', /ground wire/], [p, 'Black', /power wire/]]) for (const w of l) own(k, { [w.id]: c }, () => { const C = pr.checks(), x = C.find(c => c[3]?.join() == w.id && r.test(c[1])); assert.equal(C.length, n + 1); assert.equal(x[0], 'check'); assert.ok(x[2].includes(w.t)); });
    own(k, Object.fromEntries(g.map(w => [w.id, 'Red'])), () => { const C = pr.checks(); assert.equal(C.length, n + 1); assert.match(C.find(c => /ground wires are red/.test(c[1]))[2], /and \d+ more/); });
    own(k, Object.fromEntries([...g, ...p].map(w => [w.id, 'Yellow'])), () => assert.equal(pr.checks().length, n)); }
});
test('texts name a wire by its job and its ends, not by a color that the person can change', () => {
  const C = /\b(black|red|blue|green|yellow|white|orange|brown|purple|gray|colored|color) (wires?|cables?)\b/i, real = /^xiao BAT|Solder the plug to the XIAO|Measure the battery plug/, hue = /both do nothing/; // The battery really has a red and a black wire
  for (const [id, t] of texts()) if (!real.test(id) && !hue.test(id + t)) assert.ok(!C.test(t) || /The knob and the button both/.test(id) || /pull the \w+ wire out of A0/.test(t), `${id}: ${t}`);
});

test('the boards that take pins hide what is inside them', () => {
  for (const id of ['bread', 'uno']) { const o = M3.make('timer').it.find(o => o.userData.id == id); assert.equal(o.userData.holes, 1, id); } assert.ok(!M3.make('timer').it.find(o => o.userData.id == 'lcd').userData.holes);
});

test('the arrow on a wire color is easy to see', () => {
  const lum = c => { const [x, y, z] = (c.length == 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1)).match(/../g).map(h => parseInt(h, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * x + .7152 * y + .0722 * z; };
  for (const [n, c] of Object.entries(COLORS)) { const [lo, hi] = [lum(c), lum(inkOn(c))].sort((p, q) => p - q); assert.ok((hi + .05) / (lo + .05) >= 4.5, n); }
});
test('a project warns when another build has a part that it needs', () => {
  const night = PLAN.night, warn = pr => pr.checks().filter(c => c[1] == 'Another build has parts that you need'), was = [night.done, TIMER.done, P.uno.own];
  const only = (n, t, own, f) => { night.done = n; TIMER.done = t; P.uno.own = own; try { f(); } finally { [night.done, TIMER.done, P.uno.own] = was; } };
  only(1, 0, 1, () => { // One Arduino, and Night light has it
    assert.deepEqual(taken(night), []); assert.equal(warn(night).length, 0, 'a build does not warn about its own parts');
    const l = Object.fromEntries(taken(TIMER).map(x => [x.id, x])); assert.deepEqual(Object.keys(l).sort(), ['bread', 'mf', 'uno', 'usbb']); assert.equal(l.bread.used, 2); assert.equal(l.mf.used, 7); assert.deepEqual(l.uno.by, ['Night light']);
    assert.equal(warn(TIMER).length, 1); assert.equal(warn(TIMER)[0][0], 'check'); assert.match(takenSay(TIMER), /^Night light has your only Arduino Uno/); assert.ok(takenSay(TIMER).length <= 330, takenSay(TIMER));
    for (const id of warn(TIMER)[0][3]) assert.ok(TIMER.obj && Object.values(TIMER.obj).flat().includes(id), id);
  });
  only(0, 1, 1, () => assert.ok(taken(night).some(x => x.id == 'uno' && x.by[0] == 'Knob timer'))); // The same the other way around
  only(1, 0, 2, () => assert.ok(!taken(TIMER).some(x => x.id == 'uno'), 'a second Arduino is free'));
  only(0, 0, 1, () => { assert.ok(!taken(TIMER).some(x => ['uno', 'bread'].includes(x.id)), 'nothing is built'); });
  assert.deepEqual(holders('xiao', KADRAN), [], 'the desk test of Kadran gives its parts to Kadran'); assert.equal(warn(KADRAN).length, 0);
  for (const d of DESK) for (const [k, n] of d.has) assert.ok(P[k] && n <= P[k].own, k);
});
test('breadboard: the long lines are in the order of a real board', () => { // The owner's photo and a shop photo: with a in front and 1 on the left, − is behind + on both sides
  assert.deepEqual(['tn', 'tp', 'j', 'f', 'e', 'a', 'bn', 'bp'].map(r => hole(r + '1')[1]), ['tn', 'tp', 'j', 'f', 'e', 'a', 'bn', 'bp'].map(r => hole(r + '1')[1]).sort((x, y) => x - y));
  assert.deepEqual(RAILS.map(r => r[0]), ['tn', 'tp', 'bn', 'bp']); assert.equal(new Set(Object.values(ROWY)).size, 14); for (const [r, d] of RAILS) assert.equal(d < 0, r[1] == 'n', 'the stripe is on the outside of each pair');
  const svg = ART.bread[2](), y = [...svg.matchAll(/<text[^>]*y="([\d.]+)"[^>]*>([+−])</g)].map(m => [+m[1], m[2]]).sort((p, q) => p[0] - q[0]).map(m => m[1]).join(''); assert.equal(y, '−+−+');
  for (const p of MADE) assert.match(steps(p).find(s => s.t == 'Turn the breadboard').b, /follow the signs on your board/);
});
test('every LED blinks when the program starts, and a step says to look at it', () => {
  for (const p of MADE) { const leds = Object.values(p.cast).filter(o => /^led/.test(o.part)), S = steps(p); assert.equal(glowsOf(p.data, p.program).length, leds.length); for (const o of leds) { const i = S.findIndex(s => s.t == 'Test ' + o.me); assert.ok(i > S.findIndex(s => s.t == 'Send the program'), p.id); assert.equal(S[i].res.length, 3); assert.ok(i < S.findIndex(s => /Cover the sensor|Read the screen/.test(s.t)), 'before the other tests'); } assert.equal(p.program.match(/Pinbin adds this light test/g).length, 1); }
  const run = (legs, code, more = {}) => withHello({ with: { l: { part: 'ledr', legs }, r: { part: 'r220', legs: { 1: 'LIGHT', 2: 'x' } }, ...more } }, code), ino = 'const byte LIGHT = 5;\nvoid setup() {\n  begin();\n}\n';
  assert.match(run({ plus: 'x', minus: 'GND' }, ino).program, /setup\(\) \{\n.*light test.*\n  pinMode\(LIGHT, OUTPUT\);.*LOW : HIGH.*\n  begin/); // The last of the four turns is LOW: dark
  assert.match(run({ plus: '5V', minus: 'x' }, ino).program, /HIGH : LOW/, 'an LED from plus to the pin is dark when the pin is HIGH');
  assert.equal(run({ plus: 'x', minus: 'coil' }, ino).program, ino, 'behind a transistor, Pinbin does not guess'); assert.equal(run({ plus: 'x', minus: 'GND' }, 'const byte LIGHT = 5;').program, 'const byte LIGHT = 5;');
});
