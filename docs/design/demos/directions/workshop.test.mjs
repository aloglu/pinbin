// node --test workshop.test.mjs — the two real projects: holes, connections, safe order, variants, texts and 3D.
import { readFileSync as r } from 'node:fs';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
const T3 = {}; new Function('exports', 'module', 'console', r(new URL('./three.min.js', import.meta.url), 'utf8'))(T3, {}, { warn() {} });
const ink = new Proxy({}, { get: (_, k) => /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k == 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
globalThis.ST = { v: { kadran: 'v2' }, side: 0 };
const all = ['art.js', 'w-data.js', 'util.js', 'look.js', 'w-look.js', 'w-timer.js', 'w-kadran.js', 'w-models.js', 'w-kadran3.js', 'models.js'].map(f => r(new URL('./src/' + f, import.meta.url), 'utf8')).join('\n');
const b = new Function('document', 'window', 'THREE', all.replace('/*PROGRAM*/', '""') + ';boot3();return {P,PINS,ART,WORDS,SRC,PLAN,TIMER,KADRAN,KH,KNAME,XPINS,kwires,kpath,kspot,KFIT,KX,KZ,P3,M3,hole,UNO,LCD,HUE}')({ addEventListener() {}, createElement: () => ({ getContext: () => ink, style: {} }) }, {}, T3);
const { P, PLAN, TIMER, KADRAN, KH } = b, V = ['v2', 'd0'], as = (v, f) => { ST.v.kadran = v; try { return f(); } finally { ST.v.kadran = 'v2'; } };
const steps = pr => pr.steps().flatMap(([g, l]) => l.map(s => ({ ...s, g }))), each = f => { f(TIMER, 'timer'); for (const v of V) as(v, () => f(KADRAN, v)); };
const union = pairs => { const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]); pairs.forEach(([a, c]) => up[f(a)] = f(c)); return (...k) => assert.equal(new Set(k.map(f)).size, 1, k.join(' ')) || f(k[0]); };
const strip = k => k[1] == '.' ? k : /^[tb][np]/.test(k) ? k.slice(0, 2) : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1);

test('timer: each hole holds one lead', () => {
  const legs = steps(TIMER).filter(s => s.pts && !/[Tt]est/.test(s.t)).flatMap(s => s.pts), l = [...TIMER.wires().flatMap(w => [w.a, w.b]), ...legs];
  assert.equal(new Set(l).size, l.length, l.filter((k, i) => l.indexOf(k) != i).join()); assert.equal(legs.length, 3 + 4 + 2 + 2 + 2 + 3 + 2);
});
test('timer: connections match the program and the parts', () => {
  const n = union([...TIMER.wires().map(w => [strip(w.a), strip(w.b)]), ['lo10', 'hi10'], ['lo12', 'hi12']]), ino = r(new URL('./src/knob_timer/knob_timer.ino', import.meta.url), 'utf8');
  const gnd = n('tn', 'U.GND', 'L.GND', 'lo3', 'hi12', 'hi19', 'lo29'), pow = n('tp', 'U.5V', 'L.VCC', 'lo7', 'lo24'); assert.notEqual(gnd, pow);
  const pin = k => /(?:=|\s)(A?\d+);/.exec(ino.split('\n').find(l => new RegExp(`\\b${k}\\b.*=`, 'i').test(l)))[1], sig = { KNOB: 'lo5', BUTTON: 'lo10', LIGHT: 'hi14', SOUND: 'hi28' };
  const at = ['A0', '2', '9', '8'].map((p, i) => [n('U.' + p, Object.values(sig)[i]), p]); assert.equal(new Set([gnd, pow, ...at.map(a => a[0])]).size, 6);
  for (const p of ['A0', '2', '9', '8']) assert.match(ino, new RegExp(`=\\s*${p}\\b`), 'the program uses ' + p); n('U.SDA', 'L.SDA'); n('U.SCL', 'L.SCL');
  // The parts in between: 220 Ω from f14 to f18 with the LED at h18, and the transistor between buzzer minus, 1 kΩ and ground
  const at2 = t => steps(TIMER).find(s => s.t == t).pts.map(strip); assert.deepEqual(at2('220 Ω resistor'), ['hi14', 'hi18']); assert.deepEqual(at2('Red LED'), ['hi18', 'hi19']); assert.deepEqual(at2('Buzzer'), ['lo24', 'lo27']); assert.deepEqual(at2('Transistor'), ['lo27', 'lo28', 'lo29']); assert.deepEqual(at2('1 kΩ resistor'), ['lo28', 'hi28']);
});
test('timer: Arduino sockets are in the order that is printed on an Uno', () => { // docs.arduino.cc, UNO R3 pinout
  const names = r => r.map(x => x[0].replace('GND2', 'GND').replace('GND3', 'GND')); assert.deepEqual(names(b.UNO.row(b.UNO.low)).slice(-6), ['A0', 'A1', 'A2', 'A3', 'A4', 'A5']);
  const top = names(b.UNO.row(b.UNO.top)); assert.deepEqual(top.slice(-8), ['7', '6', '5', '4', '3', '2', '1', '0']); assert.deepEqual(b.LCD.pins, ['GND', 'VCC', 'SDA', 'SCL']);
});
test('timer: the program works with a pretend knob, button and screen', () => { execFileSync('bash', [new URL('./run_timer.sh', import.meta.url).pathname], { stdio: 'pipe' }); });

// The connections that the owner’s Kadran V2 guide asks for. Seeed’s XIAO page gives the pin names.
const NETS = v => ({
  ground: ['GND', 'sGND', 'cAdcB', 'r2b', 'cDecN', 'cElN', 'cEnvN', 'eGND', 'encG', 'encSG'], batMinus: ['jstN', 'xM'], batPlus: ['jstP', 'sw2'], switched: ['sw3', 'xP', 'r1a'], half: ['r1b', 'r2a', 'cAdcA', 'D5'],
  v33: ['3V3', 'VCC', 'cDecP', 'cElP', 'cEnvP', 'eVIN', ...(v == 'd0' ? ['RST'] : [])], sda: ['D10', 'SDA'], scl: ['D8', 'SCL'], cs: ['D3', 'CS'], dc: ['D1', 'DC'], ...(v == 'v2' ? { rst: ['D0', 'RST'] } : {}), clk: ['D2', 'encA'], dt: ['D9', 'encB'], sw: ['D4', 'encSW'], esda: ['D7', 'eSDA'], escl: ['D6', 'eSCL'],
});
for (const v of V) test(`kadran ${v}: connections match the guide`, () => {
  const W = b.kwires(v), n = union(W.map(w => [w.a, w.b])), N = NETS(v), ids = Object.values(N).map(l => n(...l)); assert.equal(new Set(ids).size, ids.length, 'two groups touch');
  const used = new Set(Object.values(N).flat()); for (const w of W) for (const k of [w.a, w.b]) assert.ok(used.has(k), k); assert.equal(W.length, Object.values(N).reduce((a, l) => a + l.length - 1, 0), 'no wire too many'); if (v == 'd0') assert.ok(!used.has('D0')); assert.ok(!used.has('5V'));
});
for (const v of V) test(`kadran ${v}: solder points stay free and never get a third wire`, () => {
  const W = b.kwires(v), c = {}; W.forEach(w => [w.a, w.b].forEach(k => c[k] = (c[k] || 0) + 1)); for (const k in c) assert.ok(c[k] <= 2, `${k} has ${c[k]}`);
  assert.match(W.map(w => w.id[0]).join(''), /^g+s+p+$/); const holes = Object.values(KH).map(String); assert.equal(new Set(holes).size, holes.length); for (const [x, y] of Object.values(KH)) assert.ok(x >= 1 && x <= 18 && y >= 1 && y <= 24);
  W.forEach((w, i) => { const p = b.kpath(w); for (const [x, z] of p) assert.ok(Math.abs(x) < 25 && Math.abs(z) < 35, w.id); for (const l of W.slice(i + 1)) for (const k of [l.a, l.b]) { if (k == w.a || k == w.b) continue; const x = b.KX(KH[k][0]), z = b.KZ(KH[k][1]); assert.ok(Math.min(...p.map(q => Math.hypot(q[0] - x, q[1] - z))) > 1.2, `${w.id} covers ${k}, which ${l.id} still needs`); } });
});
test('kadran: the variants differ only in the restart wire and the power to one capacitor', () => {
  const s = v => b.kwires(v).map(w => [w.a, w.b].join()), d = (x, y) => s(x).filter(k => !s(y).includes(k)).sort(); assert.deepEqual(d('v2', 'd0'), ['D0,RST', 'VCC,cDecP']); assert.deepEqual(d('d0', 'v2'), ['3V3,cDecP', 'VCC,RST']);
  for (const x of KADRAN.variants) { const ids = b.kwires(x.id).map(w => w.id); assert.ok(x.on.every(i => ids.includes(i)), x.id); }
});
test('kadran: the words for a hole lead to that hole', () => { // Follow the count from a corner or part, as a person does
  const N = { first: 0, second: 1, third: 2, fourth: 3 }; let n = 0;
  for (const bk of [0, 1]) for (const k in KH) { const s = b.kspot(k, bk, []), m = /^the (?:hole )?(?:(\d+) holes? (up|down))?(?: and )?(?:(\d+) holes? (left|right))? ?(?:from the )?(top|bottom) (left|right) corner hole$/.exec(s); assert.ok(m, s); const x = (m[6] == 'left' ? 1 : 18) + (m[3] ? +m[3] * (m[4] == 'left' ? -1 : 1) : 0), y = (m[5] == 'top' ? 1 : 24) + (m[1] ? +m[1] * (m[2] == 'up' ? -1 : 1) : 0); assert.deepEqual([bk ? 19 - x : x, y], KH[k], s); n++; }
  const S = b.kspot('D9', 1, ['sockL']), m = /^the (\w+) hole from the (left|right) in the lower XIAO socket$/.exec(S); assert.ok(m, S); assert.equal(m[2] == 'left' ? 1 + N[m[1]] : 7 - N[m[1]], 19 - KH.D9[0]); assert.equal(n, 2 * Object.keys(KH).length);
});
test('steps: safe order, unique names, nothing forgotten', () => each((pr, v) => {
  const S = steps(pr), first = f => S.findIndex(f), last = f => S.findLastIndex(f), id = c => s => s.wire?.[0] == c, W = pr.wires(); assert.equal(new Set(S.map(s => s.t)).size, S.length, v);
  for (const w of W) assert.equal(S.filter(s => s.on.includes(w.id) && s.wire).length, 1, v + w.id); const base = pr == TIMER ? s => S.indexOf(s) < first(s => /^Plug in/.test(s.t)) : () => true;
  const G = S.filter(base), at = (f, l) => l ? G.findLastIndex(f) : G.findIndex(f); assert.ok(at(id('g'), 1) < at(id('s')) && at(id('s'), 1) < at(id('p')), v); assert.match(S[0].t, /^(Unplug|Keep the battery and USB away)/);
  const usb = first(s => /^(Plug in the USB|Connect the USB)/.test(s.t)); assert.ok(usb > at(id('p'), 1)); assert.ok(S.slice(at(id('p'), 1), usb).some(s => /beep/i.test(s.b)), 'a beep test comes before power');
  if (pr == KADRAN) { const bat = first(s => s.t == 'Plug in the battery'); assert.ok(last(s => s.wire) < bat && usb < bat && first(s => s.t == 'Measure the battery plug') < bat && first(s => s.t == 'Tape under the battery') < bat); assert.match(S[bat].b, /switch is OFF.*USB is out/); assert.ok(S.slice(usb, bat).some(s => /^Unplug USB/.test(s.t))); }
  else { const off = S.findIndex((s, i) => i > usb && /^Unplug/.test(s.t)); assert.ok(off < S.findLastIndex(id('g')) && S.slice(off).findIndex(id('g')) < S.slice(off).findIndex(id('s')) && S.slice(off).findIndex(id('s')) < S.slice(off).findIndex(id('p'))); assert.ok(S.slice(off).findIndex(id('p')) < S.slice(off).findIndex(s => /[Bb]eep/.test(s.b)) && S.slice(off).findIndex(s => /[Bb]eep/.test(s.b)) < S.slice(off).findIndex(s => /^(Plug in|Connect the USB)/.test(s.t))); }
}));
test('the D0 variant tells the person to change the program before power', () => as('d0', () => { const S = steps(KADRAN), i = S.findIndex(s => /lcd\(D3,D1,-1\)/.test(s.b)); assert.ok(i > 0 && i < S.findIndex(s => /^Connect the USB/.test(s.t))); assert.ok(!as('v2', () => steps(KADRAN)).some(s => /-1\)/.test(s.b))); }));
test('records, links and sources exist', () => each((pr, v) => {
  const ids = new Set(b.M3.make(pr == TIMER ? 'timer' : 'kadran-' + v).it.map(o => o.userData.id)), word = t => { for (const w of String(t).matchAll(/\[\[([^\]|]+)/g)) assert.ok(b.WORDS[w[1][0].toUpperCase() + w[1].slice(1)], w[1]); };
  for (const [k] of pr.needs) { assert.ok(P[k], k); assert.ok(b.ART[k], 'flat drawing of ' + k); assert.ok(b.M3.make(k), '3D of ' + k); (P[k].src || []).forEach(s => assert.ok(b.SRC[s], s)); word(P[k].what + P[k].care + (P[k].facts || []).map(f => f[2]).join() + (b.PINS[k] || []).map(p => p.say).join()); (P[k].facts || []).forEach(f => f[3] && assert.ok(b.SRC[f[3]])); }
  for (const s of steps(pr)) { word(s.b); assert.doesNotMatch(s.b, /\$[abx]|undefined|NaN/, s.t); s.on.forEach(i => assert.ok(ids.has(i), `${v} ${s.t} ${i}`)); (s.pts || []).forEach(k => assert.ok(b.P3[pr.id](k).every(Number.isFinite), k)); }
  for (const c of [...pr.checks().map(c => [c[2], c[3], c[4], c[0]]), ...pr.help().map(h => [h[1], h[2]])]) { word(c[0]); (c[1] || []).forEach(i => assert.ok(ids.has(i), v + ' ' + i)); (c[2] || '').split(' ').filter(Boolean).forEach(s => assert.ok(b.SRC[s], s)); if (c[3]) assert.match(c[3], /^(stop|check|none)$/); }
  for (const l of Object.values(pr.obj)) l.forEach(i => assert.ok(ids.has(i) || pr == TIMER && i == 'lcdon', i)); const txt = JSON.stringify([steps(pr), pr.checks(), pr.help()]); assert.doesNotMatch(txt, /\b(is|are) (now )?(safe|ready)\b/i);
}));
test('3D: every wire ends on its contact', () => each((pr, v) => {
  const m = b.M3.make(pr == TIMER ? 'timer' : 'kadran-' + v); m.g.updateMatrixWorld(true);
  for (const w of pr.wires()) { const o = m.it.find(o => o.userData.id == w.id), x = new T3.Box3().setFromObject(o).expandByScalar(.8); for (const k of [w.a, w.b]) { const [px, , pz] = b.P3[pr.id](k); assert.ok(x.containsPoint(new T3.Vector3(px, (x.min.y + x.max.y) / 2, pz)), `${v} ${w.id} ${k}`); } if (o.userData.gap !== undefined) assert.ok(o.userData.gap > .98, `${w.id} runs through another wire: ${o.userData.gap}`); }
  if (pr == KADRAN) for (const f of b.KFIT) { const x = new T3.Box3(); f.on.forEach(i => x.expandByObject(m.it.find(o => o.userData.id == i))); x.expandByScalar(.6); for (const k of f.legs) assert.ok(x.containsPoint(new T3.Vector3(b.KX(KH[k][0]), 0, b.KZ(KH[k][1]))), f.id + ' ' + k); }
}));
test('resistor bands match the value', () => { for (const [id, ohm] of [['r220', 220], ['r1000', 1000], ['r220000', 220000]]) { const c = P[id].m3[1]; assert.equal((c[0] * 100 + c[1] * 10 + c[2]) * 10 ** c[3], ohm); const said = / five bands: ([a-z, ]+)\./.exec(P[id].care)[1].split(', '); assert.deepEqual(said, c.map(i => b.HUE[i].toLowerCase())); } });
const texts = () => { const l = [], add = (id, t) => t && l.push([id, String(t).replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')]); each((pr, v) => { add(v, pr.goal); add(v, pr.saved); steps(pr).forEach(s => { add(v + ' ' + s.t, s.t + '.'); add(v + ' ' + s.t, s.b); }); pr.wires().forEach(w => add(w.id, w.why)); pr.checks().forEach(c => { add(c[1], c[1] + '.'); add(c[1], c[2]); }); pr.help().forEach(h => add(h[0], h[1])); (pr.variants || []).forEach(x => add(x.id, x.say)); });
  for (const p of Object.values(P)) { add(p.id, p.what); add(p.id, p.care); add(p.id, p.inUse); (p.facts || []).forEach(f => add(p.id, f[2])); if (p.check) add(p.id, p.check[1]); } for (const [k, v] of Object.entries(b.PINS)) v.forEach(p => add(k + ' ' + p.name, p.say)); return [...new Map(l.map(x => [x[1], x])).values()]; };
test('texts use everyday words and short sentences', () => { // The owner is new to electronics. A text must not explain one unknown word with another.
  const hard = /return path|conduct|\bcurrent\b|(?<!short )\bcircuit|(?<!game )\bcontroller|\boutput|\binput|\bpolarity|\bserial (?!adapter)|\bpulse|\blogic|\bamplitude|\bpotential\b|\bresist(s|ance)\b|\bdissipat|\bcontinuity|\bpads? (?=grid)/i;
  for (const [id, t] of texts()) { assert.doesNotMatch(t, hard, id + ': ' + t); assert.ok(t.length <= 330, id + ' is too long: ' + t.length); for (const x of t.split(/[.!?] /)) assert.ok(x.split(' ').length <= 26, id + ': ' + x); }
});
if (process.env.TEXTS) (await import('node:fs')).writeFileSync(process.env.TEXTS, JSON.stringify(texts().map(x => x[1].replace(/\u00a0/g, ' '))));
