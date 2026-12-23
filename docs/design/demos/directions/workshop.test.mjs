// node --test workshop.test.mjs — the two real projects: holes, connections, safe order, variants, texts and 3D.
import { readFileSync as r, writeFileSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os';
import { code } from './load.mjs';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
const T3 = {}; new Function('exports', 'module', 'console', r(new URL('../../../../pinbin/web/engine/three.min.js', import.meta.url), 'utf8'))(T3, {}, { warn() {} });
const ink = new Proxy({}, { get: (_, k) => /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k == 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
globalThis.Path2D = class {}; // Only a browser draws marks
globalThis.ST = { v: { kadran: 'v2' }, side: 0 };
const b = new Function('document', 'window', 'THREE', code() + ';boot3();const TIMER=PLAN.timer;return {RAILS,LINES,ROWY,make,withHello,glowsOf,taken,takenSay,holders,needsOf,DESK,FIT,FLAT0:[HUB],electric,EC,clashes,kref,P,PINS,ART,WORDS,SRC,PLAN,TIMER,KADRAN,KH,KNAME,XPINS,kwires,kpath,kspot,kleg,KFIT,KX,KZ,P3,M3,hole,UNO,LCD,HUE,LOOK,LK,SIZES,COLOURS,inkOn,WORD,sizeOf,answer:q=>answer(q),bandOhm}')({ addEventListener() {}, createElement: () => ({ getContext: () => ink, style: {} }) }, {}, T3);
const { P, PLAN, TIMER, KADRAN, KH } = b, MADE = Object.values(PLAN).filter(p => p.made), V = ['v2', 'd0'], as = (v, f) => { ST.v.kadran = v; try { return f(); } finally { ST.v.kadran = 'v2'; } };
const steps = pr => pr.steps().flatMap(([g, l]) => l.map(s => ({ ...s, g }))), each = f => { for (const p of MADE) f(p, p.id); for (const v of V) as(v, () => f(KADRAN, v)); };
const union = pairs => { const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]); pairs.forEach(([a, c]) => up[f(a)] = f(c)); return (...k) => assert.equal(new Set(k.map(f)).size, 1, k.join(' ')) || f(k[0]); };
const strip = k => k[1] == '.' ? k : /^[tb][np]/.test(k) ? k.slice(0, 2) : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1);

test('timer: each hole holds one lead', () => {
  const legs = steps(TIMER).filter(s => s.pts && !/[Tt]est/.test(s.t)).flatMap(s => s.pts), l = [...TIMER.wires().flatMap(w => [w.a, w.b]), ...legs];
  assert.equal(new Set(l).size, l.length, l.filter((k, i) => l.indexOf(k) != i).join()); assert.equal(legs.length, 5 + 4 + 2 + 2 + 2 + 3 + 2);
});
test('timer: connections match the program and the parts', () => {
  const n = union([...TIMER.wires().map(w => [strip(w.a), strip(w.b)]), ['U.GND', 'U.GND2']]), ino = r(new URL('../../../../pinbin/projects/knob_timer/knob_timer.ino', import.meta.url), 'utf8');
  const gnd = n('tn', 'U.GND', 'L.GND', 'hi5', 'hi12', 'hi19', 'lo29'), pow = n('tp', 'U.5V', 'L.VCC', 'lo24'); assert.notEqual(gnd, pow);
  // With the three legs at the back, the drawing gives B, ground, A from left to right. A comes first when you turn to the right. The program expects A at KNOB_2.
  const pin = k => new RegExp(`\\b${k}\\s*= (A?\\d+);`).exec(ino)[1], sig = { KNOB_1: 'hi4', KNOB_2: 'hi6', BUTTON: 'lo10', LIGHT: 'hi14', BUZZER: 'hi28' };
  const at = Object.entries(sig).map(([k, s]) => n('U.' + pin(k), s)); assert.equal(new Set([gnd, pow, ...at]).size, 7); assert.deepEqual([pin('KNOB_1'), pin('KNOB_2')].sort(), ['2', '3']); // Only 2 and 3 can wake the program on an Uno n('U.SDA', 'L.SDA'); n('U.SCL', 'L.SCL');
  // The parts in between: 220 Ω from f14 to f18 with the LED at h18, and the transistor between buzzer minus, 1 kΩ and ground
  const at2 = t => steps(TIMER).find(s => s.t == t).pts.map(strip); assert.deepEqual(at2('220 Ω resistor'), ['hi14', 'hi18']); assert.deepEqual(at2('Red LED'), ['hi18', 'hi19']); assert.deepEqual(at2('Knob'), ['hi4', 'hi5', 'hi6', 'lo4', 'lo6']); assert.deepEqual(at2('Button').sort(), ['hi10', 'hi12', 'lo10', 'lo12']); // The signal and ground are corner to corner, so the pairs inside the button cannot join them
  assert.ok(!TIMER.wires().some(w => [w.a, w.b].some(k => /^(lo|hi)[46]$/.test(strip(k)) && k[0] <= 'e')), 'no wire uses the two front legs of the black knob'); assert.deepEqual(at2('Buzzer'), ['lo24', 'lo27']); assert.deepEqual(at2('Transistor'), ['lo27', 'lo28', 'lo29']); assert.deepEqual(at2('1 kΩ resistor').sort(), ['hi28', 'lo28']);
});
test('timer: Arduino sockets are in the order that is printed on an Uno', () => { // docs.arduino.cc, UNO R3 pinout
  const names = r => r.map(x => x[0].replace('GND2', 'GND').replace('GND3', 'GND')); assert.deepEqual(names(b.UNO.row(b.UNO.low)).slice(-6), ['A0', 'A1', 'A2', 'A3', 'A4', 'A5']);
  const top = names(b.UNO.row(b.UNO.top)); assert.deepEqual(top.slice(-8), ['7', '6', '5', '4', '3', '2', '1', '0']); assert.deepEqual(b.LCD.pins, ['GND', 'VCC', 'SDA', 'SCL']);
});
test('night light: the program works with a pretend sensor and button, on the pins that the plan chose', () => { const f = mkdtempSync(tmpdir() + '/night-'); try { writeFileSync(f + '/night.ino', PLAN.night.program); execFileSync('bash', [new URL('./run_night.sh', import.meta.url).pathname, f + '/night.ino', ...['SENSOR', 'BUTTON', 'LIGHT'].map(n => PLAN.night.plan.pin[n].slice(2)), '1'], { stdio: 'pipe' }); } finally { rmSync(f, { recursive: true }); } });
test('timer: the program works with a pretend knob, button and screen', () => { const f = mkdtempSync(tmpdir() + '/timer-'); try { writeFileSync(f + '/timer.ino', TIMER.program); execFileSync('bash', [new URL('./run_timer.sh', import.meta.url).pathname, f + '/timer.ino', '1'], { stdio: 'pipe' }); } finally { rmSync(f, { recursive: true }); } });

test('the knob: legs are where the drawing has them, bent by less than half a millimetre', () => { // Alps EC11E drawing: three legs 2.5 mm apart, 7.5 mm from the middle. Two legs 5 mm apart, 7 mm from the middle.
  const { EC } = b, near = (a, c, d, m) => assert.ok(Math.abs(a - c) <= d, `${m}: ${a} and ${c}`); near(EC.back, 7.5, .5, 'back'); near(EC.front, 7, .5, 'front'); near(EC.w, 11.7, .01); near(EC.h, 4.5, .01);
  const [x5, yg] = b.hole('g5'), [x4, yc] = b.hole('c4'); near(yc - yg, 14.5, 1, 'rows on the breadboard'); near(yc - yg, EC.back + EC.front, .01, 'model'); near(x5 - x4, 2.5, .05, 'legs');
  near(b.KZ(KH.encA[1]) - b.KZ(KH.encSW[1]), EC.back + EC.front, .01, 'Kadran'); near(b.KX(KH.encB[0]) - b.KX(KH.encA[0]), 5, .1);
  const m = b.M3.make('timer'), o = m.it.find(o => o.userData.id == 'ec11'); m.g.updateMatrixWorld(true); for (const k of ['g4', 'g5', 'g6', 'c4', 'c6']) { const [x, z] = b.hole(k); let hit = 0; o.traverse(q => { if (q.isMesh) { const e = new T3.Box3().setFromObject(q); if (e.min.y < b.M3.TOP - 1 && x > e.min.x && x < e.max.x && z > e.min.z && z < e.max.z) hit = 1; } }); assert.ok(hit, 'a leg goes into ' + k); }
  // Its body must not cover a hole that a wire still needs
  const [cx, gy] = b.hole('g5'), cy = gy + EC.back; for (const w of TIMER.wires()) for (const k of [w.a, w.b]) { if (k[1] == '.') continue; const [x, y] = b.hole(k); assert.ok(Math.abs(x - cx) > EC.w / 2 + 1 || Math.abs(y - cy) > EC.d / 2 + 1, k); }
});
test('placing a part: the picture lifts it and shows every hole that the text names', () => each((pr, v) => {
  const S = steps(pr).filter(s => s.lift), ids = new Set(b.M3.make(pr.made ? pr.id : 'kadran-' + v).it.map(o => o.userData.id)); assert.ok(S.length >= (pr.made ? 5 : 13));
  for (const s of S) { s.lift.forEach(i => { assert.ok(ids.has(i), i); assert.ok(s.on.includes(i), i); }); if (pr.made) assert.deepEqual([...s.b.matchAll(/\b([a-j]\d+)\b/g)].map(m => m[1]).sort(), [...s.pts].sort(), s.t); }
  if (pr == KADRAN) { const P = S.filter(s => s.path); assert.ok(P.length >= 9); for (const s of P) { const { from, to, dc, dr, say } = s.path; assert.deepEqual([from[0] + dc, from[1] + dr], to); assert.ok(s.b.includes(say), s.t); assert.ok(s.pts.some(k => String(KH[k]) == String(to)), s.t); for (const [n, w] of [[dr, dr < 0 ? 'up' : 'down'], [dc, dc < 0 ? 'left' : 'right']]) if (n) assert.match(say, new RegExp(`\\b${Math.abs(n)} holes? ${w}`)); } }
}));

// The connections that the owner’s Kadran V2 guide asks for. Seeed’s XIAO page gives the pin names. The Kadran program (branch knob-and-air, kadran.ino) sets the pins for the turning and the sensor.
const from = k => b.kwires().find(w => w.b == k).a;
const NETS = v => ({
  ground: ['GND', 'sGND', 'cAdcB', 'r2b', 'cDecN', 'cElN', 'cEnvN', 'eGND', 'encG', 'encSG'], batMinus: ['jstN', 'xM'], batPlus: ['jstP', 'sw2'], switched: ['sw3', 'xP', 'r1a'], half: ['r1b', 'r2a', 'cAdcA', 'D5'],
  v33: ['3V3', 'VCC', 'cDecP', 'cElP', 'cEnvP', 'eVIN', ...(v == 'd0' ? ['RST'] : [])], sda: ['D10', 'SDA'], scl: ['D8', 'SCL'], cs: ['D3', 'CS'], dc: ['D1', 'DC'], ...(v == 'v2' ? { rst: ['D0', 'RST'] } : {}), clk: [from('encA'), 'encA'], dt: [from('encB'), 'encB'], sw: ['D4', 'encSW'], esda: [from('eSDA'), 'eSDA'], escl: [from('eSCL'), 'eSCL'],
});
for (const v of V) test(`kadran ${v}: connections match the guide`, () => {
  const W = b.kwires(v), n = union(W.map(w => [w.a, w.b])), N = NETS(v), ids = Object.values(N).map(l => n(...l)); assert.equal(new Set(ids).size, ids.length, 'two groups touch');
  assert.deepEqual(['encA', 'encB', 'eSCL', 'eSDA'].map(from), ['D7', 'D9', 'D6', 'D2'], 'the pins in the program'); // The XIAO writes on D6 when it starts, so no knob leg goes there
  const used = new Set(Object.values(N).flat()); for (const w of W) for (const k of [w.a, w.b]) assert.ok(used.has(k), k); assert.equal(W.length, Object.values(N).reduce((a, l) => a + l.length - 1, 0), 'no wire too many'); if (v == 'd0') assert.ok(!used.has('D0')); assert.ok(!used.has('5V'));
});
for (const v of V) test(`kadran ${v}: solder points stay free and never get a third wire`, () => {
  const W = b.kwires(v), c = {}; W.forEach(w => [w.a, w.b].forEach(k => c[k] = (c[k] || 0) + 1)); for (const k in c) assert.ok(c[k] <= 2, `${k} has ${c[k]}`);
  assert.match(W.map(w => w.id[0]).join(''), /^g+s+p+$/); const holes = Object.values(KH).map(String); assert.equal(new Set(holes).size, holes.length); for (const [x, y] of Object.values(KH)) assert.ok(x >= 1 && x <= 18 && y >= 1 && y <= 24);
  W.forEach((w, i) => { const p = b.kpath(w); for (const [x, z] of p) assert.ok(Math.abs(x) < 25 && Math.abs(z) < 35, w.id); for (const l of W.slice(i + 1)) for (const k of [l.a, l.b]) { if (k == w.a || k == w.b) continue; const x = b.KX(KH[k][0]), z = b.KZ(KH[k][1]); assert.ok(Math.min(...p.map(q => Math.hypot(q[0] - x, q[1] - z))) > 1.2, `${w.id} covers ${k}, which ${l.id} still needs`); } });
});
test('kadran: the variants differ in one wire', () => {
  const s = v => b.kwires(v).map(w => [w.a, w.b].join()), d = (x, y) => s(x).filter(k => !s(y).includes(k)); assert.deepEqual(d('v2', 'd0'), ['D0,RST']); const o = d('d0', 'v2'); assert.equal(o.length, 1); assert.match(o[0], /^\w+,RST$/); assert.equal(b.kwires('d0').find(w => w.b == 'RST').net, '3V3');
  for (const x of KADRAN.variants) { const ids = b.kwires(x.id).map(w => w.id); assert.ok(x.on.every(i => ids.includes(i)), x.id); }
});
test('kadran: a capacitor stands next to the part that names it, and its wires go straight there', () => {
  const D = (a, c) => Math.hypot(KH[a][0] - KH[c][0], KH[a][1] - KH[c][1]), caps = ['cAdcA', 'cEnvP', 'cDecP'], near = (c, l) => Math.min(...l.map(k => D(c, k)));
  { const x = k => 19 - KH[k][0], w = /next to the resistors, on the (left|right)$/.exec(b.kleg('cAdcA', 1)[1])[1]; for (const k of ['cAdcA', 'cAdcB']) for (const o of ['cDecP', 'cDecN']) assert.ok(w == 'left' ? x(k) < x(o) : x(k) > x(o)); } assert.ok(near('cAdcA', ['r1a', 'r1b', 'r2a', 'r2b']) < 3);
  for (const [me, l] of [['cEnvP', ['eVIN', 'eGND']], ['cDecP', ['VCC', 'sGND']]]) for (const c of caps) if (c != me) assert.ok(near(me, l) < near(c, l), `${me} and ${c}`);
  for (const v of V) { const W = b.kwires(v).map(w => [w.a, w.b].sort().join()); for (const p of [['VCC', 'cDecP'], ['cDecN', 'sGND'], ['cEnvP', 'eVIN'], ['cEnvN', 'eGND']]) assert.ok(W.includes(p.sort().join()), p.join()); }
});
test('kadran: the name of a leg is right from both sides', () => { // Left and right swap when the board lies on its face
  const x = (k, bk) => bk ? 19 - KH[k][0] : KH[k][0], legs = [['cAdcA', 'cAdcB'], ['cEnvP', 'cEnvN'], ['cDecP', 'cDecN']]; for (const bk of [0, 1]) { for (const [p, q] of legs) for (const [k, o] of [[p, q], [q, p]]) { const w = /^the (left|right|upper|lower) leg/.exec(b.kleg(k, bk)[1])[1], dx = x(k, bk) - x(o, bk), dy = KH[k][1] - KH[o][1]; assert.equal(w, dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'upper' : 'lower', k); }
    const r = ['r1a', 'r1b', 'r2a', 'r2b'].sort((p, q) => x(p, bk) - x(q, bk)).map(k => b.kleg(k, bk)[1]); assert.deepEqual(r, ['the resistor leg at the left end', 'the second resistor leg from the left', 'the second resistor leg from the right', 'the resistor leg at the right end']); }
});
test('kadran: the steps for the small parts say the right way for the second leg', () => { let n = 0; for (const f of b.KFIT) { const m = /It goes (\d) holes? (?:to the )?(up|down|left|right)|The other goes (\d) holes? (?:to the )?(up|down|left|right)/.exec(f.b); if (!m || f.id == 'res') continue; n++; const d = +(m[1] || m[3]), w = m[2] || m[4], [p, q] = f.legs.map(k => KH[k]); assert.deepEqual([q[0] - p[0], q[1] - p[1]], { up: [0, -d], down: [0, d], left: [-d, 0], right: [d, 0] }[w], f.id); } assert.equal(n, 4);
  const S = steps(KADRAN), t = k => S.find(s => s.t == k).b; assert.doesNotMatch(t('Air sensor'), /next to the sensor/, 'a part is not placed by its own place'); for (const s of S.filter(s => /^Solder the parts/.test(s.g))) assert.doesNotMatch(s.b, /capacitor next to/, s.t); });
test('kadran: a mistake in the wires gives Stop', () => { const was = KADRAN.wires, top = f => { KADRAN.wires = () => f(was.call(KADRAN)); try { return KADRAN.checks(); } finally { KADRAN.wires = was; } }; assert.notEqual(KADRAN.checks()[0][0], 'stop'); assert.ok(KADRAN.checks().some(c => c[0] == 'none' && /covers a point/.test(c[1])));
  const c = top(W => W.map(w => w.id == 's_SDA' ? { ...w, path: [w.path[0], [b.KX(KH.D9[0]), b.KZ(KH.D9[1])], w.path.at(-1)] } : w)); assert.equal(c[0][0], 'stop'); assert.match(c[0][2], /Screen, SDA.*lies over/); assert.ok(!c.some(x => /^No wire covers|do not touch/.test(x[1]))); assert.equal(top(W => W.filter(w => w.id != 'p_VCC'))[0][0], 'stop'); });
test('kadran: the words for a hole lead to that hole', () => { // Follow the count from a corner or part, as a person does
  const N = { first: 0, second: 1, third: 2, fourth: 3 }; let n = 0;
  for (const bk of [0, 1]) for (const k in KH) { const s = b.kspot(k, bk, []), m = /^the (?:hole )?(?:(\d+) holes? (up|down))?(?: and )?(?:(\d+) holes? (left|right))? ?(?:from the )?(top|bottom) (left|right) corner hole$/.exec(s); assert.ok(m, s); const x = (m[6] == 'left' ? 1 : 18) + (m[3] ? +m[3] * (m[4] == 'left' ? -1 : 1) : 0), y = (m[5] == 'top' ? 1 : 24) + (m[1] ? +m[1] * (m[2] == 'up' ? -1 : 1) : 0); assert.deepEqual([bk ? 19 - x : x, y], KH[k], s); n++; }
  const S = b.kspot('D9', 1, ['sockL']), m = /^the (\w+) hole from the (left|right) in the lower XIAO socket$/.exec(S); assert.ok(m, S); assert.equal(m[2] == 'left' ? 1 + N[m[1]] : 7 - N[m[1]], 19 - KH.D9[0]); assert.equal(n, 2 * Object.keys(KH).length);
});
test('steps: safe order, unique names, nothing forgotten', () => each((pr, v) => {
  const S = steps(pr), first = f => S.findIndex(f), last = f => S.findLastIndex(f), id = c => s => s.wire?.[0] == c, W = pr.wires(); assert.equal(new Set(S.map(s => s.t)).size, S.length, v);
  for (const w of W) assert.equal(S.filter(s => s.on.includes(w.id) && s.wire).length, 1, v + w.id); const base = pr.made ? s => S.indexOf(s) < first(s => /^Plug in/.test(s.t)) : () => true;
  const G = S.filter(base), at = (f, l) => l ? G.findLastIndex(f) : G.findIndex(f); assert.ok(at(id('g'), 1) < at(id('s')) && at(id('s'), 1) < at(id('p')), v); assert.match(S[0].t, /^(Unplug|Keep the battery and USB away)/);
  const usb = first(s => /^(Plug in the USB|Connect the USB)/.test(s.t)); assert.ok(usb > at(id('p'), 1)); assert.ok(S.slice(at(id('p'), 1), usb).some(s => s.res?.some(x => x[0] == 'Keeps beeping' && x[1] == 'stop')), 'a beep test comes before power');
  if (pr == KADRAN) { const bat = first(s => s.t == 'Plug in the battery'); assert.ok(last(s => s.wire) < bat && usb < bat && first(s => s.t == 'Measure the battery plug') < bat && first(s => s.t == 'Tape under the battery') < bat); assert.match(S[bat].b, /switch is OFF.*USB is out/); assert.ok(S.slice(usb, bat).some(s => /^Unplug USB/.test(s.t))); }
  else if (pr.data.stages.length > 1) { const off = S.findIndex((s, i) => i > usb && /^Unplug/.test(s.t)); assert.ok(off < S.findLastIndex(id('g')) && S.slice(off).findIndex(id('g')) < S.slice(off).findIndex(id('s')) && S.slice(off).findIndex(id('s')) < S.slice(off).findIndex(id('p'))); assert.ok(S.slice(off).findIndex(id('p')) < S.slice(off).findIndex(s => /^Beep test/.test(s.t)) && S.slice(off).findIndex(s => /^Beep test/.test(s.t)) < S.slice(off).findIndex(s => /^(Plug in|Connect the USB)/.test(s.t))); }
}));
test('kadran: the new program goes in before the USB test, and the knob and the sensor get a test before the battery', () => { for (const v of V) as(v, () => { const T = steps(KADRAN).map(s => s.t), at = t => { const i = T.indexOf(t); assert.ok(i >= 0, t); return i; }, order = ['Put the new program on the XIAO', 'Solder the plug to the XIAO', 'Connect the USB cable', 'Try the knob', 'Try the air sensor', 'Unplug USB and take the screen out', 'Plug in the battery'].map(at); assert.deepEqual(order, [...order].sort((a, c) => a - c)); }); });
test('the D0 variant tells the person to change the program before power', () => as('d0', () => { const S = steps(KADRAN), i = S.findIndex(s => /lcd\(D3,D1,-1\)/.test(s.b)); assert.ok(i > 0 && i < S.findIndex(s => /^Connect the USB/.test(s.t))); assert.ok(!as('v2', () => steps(KADRAN)).some(s => /-1\)/.test(s.b))); }));
test('records, links and sources exist', () => each((pr, v) => {
  const ids = new Set(b.M3.make(pr.made ? pr.id : 'kadran-' + v).it.map(o => o.userData.id)), word = t => { for (const w of String(t).matchAll(/\[\[([^\]|]+)/g)) assert.ok(b.WORDS[w[1][0].toUpperCase() + w[1].slice(1)], w[1]); };
  for (const [k] of pr.needs) { assert.ok(P[k], k); assert.ok(b.ART[k], 'flat drawing of ' + k); assert.ok(b.M3.make(k), '3D of ' + k); (P[k].src || []).forEach(s => assert.ok(b.SRC[s], s)); word(P[k].what + P[k].care + (P[k].facts || []).map(f => f[2]).join() + (b.PINS[k] || []).map(p => p.say).join()); (P[k].facts || []).forEach(f => f[3] && assert.ok(b.SRC[f[3]])); }
  for (const s of steps(pr)) { word(s.b); assert.doesNotMatch(s.b, /\$[abx]|undefined|NaN/, s.t); s.on.forEach(i => assert.ok(ids.has(i), `${v} ${s.t} ${i}`)); (s.pts || []).forEach(k => assert.ok(b.P3[pr.id](k).every(Number.isFinite), k)); }
  for (const c of [...pr.checks().map(c => [c[2], c[3], c[4], c[0]]), ...pr.help().map(h => [h[1], h[2]])]) { word(c[0]); (c[1] || []).forEach(i => assert.ok(ids.has(i), v + ' ' + i)); (c[2] || '').split(' ').filter(Boolean).forEach(s => assert.ok(b.SRC[s], s)); if (c[3]) assert.match(c[3], /^(stop|check|none)$/); }
  for (const l of Object.values(pr.obj)) l.forEach(i => assert.ok(ids.has(i) || i == 'lcdon', i)); const txt = JSON.stringify([steps(pr), pr.checks(), pr.help()]); assert.doesNotMatch(txt, /\b(is|are) (now )?(safe|ready)\b/i);
}));
test('3D: every wire ends on its contact', () => each((pr, v) => {
  const m = b.M3.make(pr.made ? pr.id : 'kadran-' + v); m.g.updateMatrixWorld(true);
  for (const w of pr.wires()) { const o = m.it.find(o => o.userData.id == w.id), x = new T3.Box3().setFromObject(o).expandByScalar(.8); for (const k of [w.a, w.b]) { const [px, , pz] = b.P3[pr.id](k); assert.ok(x.containsPoint(new T3.Vector3(px, (x.min.y + x.max.y) / 2, pz)), `${v} ${w.id} ${k}`); } if (o.userData.gap !== undefined) assert.ok(o.userData.gap > .98, `${w.id} runs through another wire: ${o.userData.gap}`); }
  if (pr == KADRAN) for (const f of b.KFIT) { const x = new T3.Box3(); f.on.forEach(i => x.expandByObject(m.it.find(o => o.userData.id == i))); x.expandByScalar(.6); for (const k of f.legs) assert.ok(x.containsPoint(new T3.Vector3(b.KX(KH[k][0]), 0, b.KZ(KH[k][1]))), f.id + ' ' + k); }
}));
test('resistor bands match the value', () => { for (const [id, ohm] of [['r220', 220], ['r1000', 1000], ['r10000', 10000], ['r220000', 220000]]) { const c = P[id].m3[1]; assert.equal((c[0] * 100 + c[1] * 10 + c[2]) * 10 ** c[3], ohm); const said = / five bands: ([a-z, ]+)\./.exec(P[id].care)[1].split(', '); assert.deepEqual(said, c.map(i => b.HUE[i].toLowerCase())); } });
test('find a resistor: a size gives the colours of the standard code', () => { // IEC 60062: digits, zeros, then how exact it is (brown 1 %, gold 5 %)
  const L = b.LOOK.size, show = (o, n) => { b.LK.bands = Array(n).fill(0); L.set(0, o); return L.chips().join(' ').toLowerCase(); };
  for (const [o, five, four] of [[220, 'red red black black brown', 'red red brown gold'], [1000, 'brown black black brown brown', 'brown black red gold'], [4700, 'yellow violet black brown brown', 'yellow violet red gold'], [10, 'brown black black gold brown', 'brown black black gold'], [220000, 'red red black orange brown', 'red red yellow gold'], [1e6, 'brown black black yellow brown', 'brown black green gold']]) {
    assert.equal(show(o, 4), four); assert.equal(show(o, 5), five); const t = L.read(); assert.ok(t.includes(five.split(' ').join(', ')) && t.includes(four.split(' ').join(', ')), t); }
  const all = b.SIZES.flat(); assert.equal(all.length, 121); assert.equal(new Set(all).size, 121); for (const o of all) for (const n of [4, 5]) { show(o, n); assert.equal(L.now(), o, o + ' ' + n); }
  for (const o of [220, 1000, 220000]) assert.ok(all.includes(o)); const heads = L.opts().map((x, i) => x[0] === null ? i : -1).filter(i => i >= 0); assert.deepEqual(heads, [0, 25, 50, 75, 100]); L.take('220'); assert.equal(L.now(), 220);
});
test('search understands a resistor size', () => {
  for (const [q, o] of [['220', 220], ['220 ohm', 220], ['220Ω', 220], ['4.7k', 4700], ['4,7 kΩ', 4700], ['4k7', 4700], ['4k7 ohm', 4700], ['1M', 1e6], ['10 k resistor', 10000], ['220r', 220], ['221', 0], ['knob', 0], ['2n2222', 0], ['12 mm', 0], ['5 v', 0], ['resistor', 0]]) assert.equal(b.sizeOf(q), o, q);
  assert.equal(b.answer('220 ohm').hash, 'look-size-220'); assert.equal(b.answer('220 ohm').part.id, 'r220'); assert.equal(b.answer('red red brown gold').hash, 'look-bands-red-red-brown-gold');
  for (const s of [...steps(TIMER)].filter(s => s.go)) { const o = +s.go[0].split('-')[2]; assert.ok(s.t.startsWith(o == 1000 ? '1 kΩ' : o + ' Ω') || s.t.replace(/\u00a0/g, ' ').startsWith(o == 1000 ? '1 kΩ' : o + ' Ω'), s.t); }
});
const texts = () => { const l = [], add = (id, t) => t && l.push([id, String(t).replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')]); each((pr, v) => { add(v, pr.goal); add(v, pr.saved); steps(pr).forEach(s => { add(v + ' ' + s.t, s.t + '.'); add(v + ' ' + s.t, s.b); (s.res || []).forEach(x => add(v + ' ' + s.t + ' ' + x[0], x[2])); }); pr.wires().forEach(w => add(w.id, w.why)); pr.checks().forEach(c => { add(c[1], c[1] + '.'); add(c[1], c[2]); }); pr.help().forEach(h => add(h[0], h[1])); (pr.variants || []).forEach(x => add(x.id, x.say)); });
  for (const p of Object.values(P)) { add(p.id, p.what); add(p.id, p.care); add(p.id, p.inUse); (p.facts || []).forEach(f => add(p.id, f[2])); if (p.check) add(p.id, p.check[1]); } for (const [k, v] of Object.entries(b.PINS)) v.forEach(p => add(k + ' ' + p.name, p.say)); for (const o of [220, 4700, 220000]) for (const n of [4, 5]) { b.LK.bands = Array(n).fill(0); b.LOOK.size.set(0, o); for (const m of b.LOOK.size.read().matchAll(/<p>(.*?)<\/p>/g)) add('size ' + o, m[1]); } add('size', b.LOOK.size.goal);
  return [...new Map(l.map(x => [x[1], x])).values()]; };
test('texts use everyday words and short sentences', () => { // The owner is new to electronics. A text must not explain one unknown word with another.
  const hard = /return path|conduct|\bcurrent\b|(?<!short )\bcircuit|(?<!game )\bcontroller|\boutput|\binput|\bpolarity|\bserial (?!adapter)|\bpulse|\blogic|\bamplitude|\bpotential\b|\bresist(s|ance)\b|\bdissipat|\bcontinuity|\bpads? (?=grid)/i;
  for (const [id, t] of texts()) { assert.doesNotMatch(t, hard, id + ': ' + t); assert.ok(t.length <= 330, id + ' is too long: ' + t.length); for (const x of t.split(/[.!?] /)) assert.ok(x.split(' ').length <= 26, id + ': ' + x); }
});
if (process.env.TEXTS) (await import('node:fs')).writeFileSync(process.env.TEXTS, JSON.stringify(texts().map(x => x[1].replace(/\u00a0/g, ' '))));

// The owner heard nothing in a beep test and read that as a failure. Silence was the good result, and the step did not say so.
test('every test says what each result means', () => each((pr, v) => {
  for (const s of steps(pr)) {
    if (/\bmeter\b|beep test/i.test(s.b) || /^Test |beep test/i.test(s.t)) assert.ok(s.res, `${v} ${s.t}: no results`); if (!s.res) continue; const n = s.res.map(x => x[0]), t = v + ' ' + s.t;
    assert.ok(n.length > 2 && n.length < 5 && new Set(n).size == n.length, t); for (const [a, k, x] of s.res) { assert.ok(['ok', 'stop', ''].includes(k), t); assert.ok(a.length <= 17 && x.length <= 62, `${t}: ${a} ${x.length}`); } assert.ok(s.res.some(x => x[1] == 'ok'), t + ': no good result'); assert.ok(s.res.some(x => x[1] != 'ok'), t); assert.ok(s.b.length <= 215, `${t}: ${s.b.length}`);
    if (!s.ohms && !/DC volts|USB|^It must say Set|^Hold your hand|Try the /.test(s.b + s.t)) { assert.ok(n.includes('No beep') && n.includes('Keeps beeping'), t); assert.ok(!n.includes('One short beep') || n[1] == 'One short beep', t); }
  }
  for (const s of steps(pr).filter(s => s.res && /from \+ to|^Beep test again|^(3\.3|5).V and ground|^Battery plus/.test(s.t))) { const k = Object.fromEntries(s.res.map(x => [x[0], x[1]])); assert.deepEqual([k['No beep'], k['Keeps beeping'], k['On and off']], ['ok', 'stop', 'stop'], s.t); }
}));
test('Look up headings name a thing and ask nothing', () => { const h = Object.values(b.LOOK).map(l => [l.head, l.row]); assert.deepEqual(h, [['Resistors', 'Find by size'], ['Resistors', 'Find by colour'], ['Breadboard', 'Connected holes']]); });
// Wires that cross are hard to follow and to push in. Count the crossings on the way that each wire takes. This number may only go down.
const crossings = pr => { const W = pr.wires().flatMap(w => { const p = w.path || [pr.point(w.a), pr.point(w.b)]; return p.slice(1).map((q, i) => [w, p[i], q]); }), side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), l = []; W.forEach(([w, a, b], i) => W.slice(i + 1).forEach(([v, c, d]) => { if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) l.push(w.id + ' ' + v.id); })); return l; };
const CROSS = { timer: 21, night: 0, v2: 10, d0: 10 };
test('wires do not cross more than before', () => each((pr, v) => { const l = crossings(pr); if (process.env.CROSS) console.log(v, l.length, l.join(', ')); assert.ok(l.length <= CROSS[v], `${v}: ${l.length} crossings: ${l.join(', ')}`); }));
test('nothing lies on a hole that a wire or a leg needs', () => {
  for (const p of MADE) assert.deepEqual(b.clashes(p), [], p.id);
  const was = TIMER.wires, put = (id, o) => { TIMER.wires = () => was().map(w => w.id == id ? { ...w, ...o } : w); try { return b.clashes(TIMER); } finally { TIMER.wires = was; } };
  assert.deepEqual(put('p1', { b: 'tp5' }), [['g3', 'tp5', 'p1']], 'the mistake that the owner found'); assert.equal(put('g4', { a: 'j19', b: 'tn23' }).length > 0, true); assert.ok(put('s5', { a: 'g18' }).some(x => x[0] == 'led')); assert.ok(put('g5', { b: 'tn29' }).some(x => x[1] == 'crossing' || x[1] == 'tn29' || x[0] == 'g5'));
  TIMER.wires = () => was().map(w => w.id == 'p1' ? { ...w, b: 'tp5' } : w); try { assert.equal(TIMER.checks()[0][0], 'stop'); } finally { TIMER.wires = was; } assert.notEqual(TIMER.checks()[0][0], 'stop');
});

test('colours: every text has enough contrast in light and dark', () => { // WCAG 2.2, 1.4.3: at least 4.5 to 1
  const css = r(new URL('./src/workshop.html', import.meta.url), 'utf8'), pair = k => new RegExp(`--${k}:light-dark\\((#\\w+),(#\\w+)\\)`).exec(css)?.slice(1);
  const lum = h => { const x = h.length == 4 ? [...h.slice(1)].map(c => c + c) : h.slice(1).match(/../g); const [a, b, c] = x.map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * a + .7152 * b + .0722 * c; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const [a, b] of [['ink', 'bg'], ['ink', 'pick'], ['ink', 'band'], ['sub', 'bg'], ['sub', 'pick'], ['sub', 'band'], ['sub', 'view'], ['act', 'bg'], ['act', 'pick'], ['ok', 'bg'], ['ok', 'pick'], ['ok', 'band']]) for (const i of [0, 1]) assert.ok(ratio(pair(a)[i], pair(b)[i]) >= 4.5, `${a} on ${b}, ${i ? 'dark' : 'light'}: ${ratio(pair(a)[i], pair(b)[i]).toFixed(2)}`);
  for (const c of pair('fill')) assert.ok(ratio('#fff', c) >= 4.5, 'white on ' + c);
});
test('flat sides: a part opens on a real side, and never on one that is not drawn', () => {
  const S = ['top', 'bottom', 'front', 'back', 'left', 'right']; for (const p of Object.values(P)) for (const k of ['face', 'undrawn']) if (p[k]) assert.ok(S.includes(p[k]) && (p.face || 'top') != p.undrawn, `${p.id} ${k}`);
});
const own = (plan, o, f) => { ST.wire = { [plan]: o }; try { return f(); } finally { delete ST.wire; } };
test('a wire takes the colour that the person chose, in the list, the steps, the help and the model', () => {
  own('timer', { s7: 'Green' }, () => { const w = TIMER.wires().find(w => w.id == 's7'); assert.equal(w.c, b.COLOURS.Green); assert.equal(w.plan, b.COLOURS.Brown); assert.equal(steps(TIMER).find(s => s.wire == 's7').c, b.COLOURS.Green); assert.match(TIMER.help().find(h => /both do nothing/.test(h[0]))[1], /pull the green wire out of A0/); });
  assert.match(TIMER.help().find(h => /both do nothing/.test(h[0]))[1], /pull the brown wire out of A0/);
  own('kadran', { g_sGND: 'Orange', [KADRAN.wires().find(w => w.bare).id]: 'Red' }, () => { const W = KADRAN.wires(); assert.equal(W.find(w => w.id == 'g_sGND').c, b.COLOURS.Orange); assert.notEqual(W.find(w => w.bare).c, b.COLOURS.Red, 'a bare leg has no colour'); });
  own('timer', { s7: 'no such colour' }, () => assert.equal(TIMER.wires().find(w => w.id == 's7').c, b.COLOURS.Brown));
});
test('a red ground wire or a black power wire is a warning, never a Stop', () => {
  for (const [pr, k] of [[TIMER, 'timer'], [KADRAN, 'kadran']]) { const W = pr.wires(), n = pr.checks().length, g = W.filter(w => w.id[0] == 'g'), p = W.filter(w => w.id[0] == 'p');
    for (const [l, c, r] of [[g, 'Red', /ground wire/], [p, 'Black', /power wire/]]) for (const w of l) own(k, { [w.id]: c }, () => { const C = pr.checks(), x = C.find(c => c[3]?.join() == w.id && r.test(c[1])); assert.equal(C.length, n + 1); assert.equal(x[0], 'check'); assert.ok(x[2].includes(w.t)); });
    own(k, Object.fromEntries(g.map(w => [w.id, 'Red'])), () => { const C = pr.checks(); assert.equal(C.length, n + 1); assert.match(C.find(c => /ground wires are red/.test(c[1]))[2], /and \d+ more/); });
    own(k, Object.fromEntries([...g, ...p].map(w => [w.id, 'Yellow'])), () => assert.equal(pr.checks().length, n)); }
});
test('texts name a wire by its job and its ends, not by a colour that the person can change', () => {
  const C = /\b(black|red|blue|green|yellow|white|orange|brown|purple|grey|coloured|colour) (wires?|cables?)\b/i, real = /^xiao BAT|Solder the plug to the XIAO|Measure the battery plug/, hue = /both do nothing/; // The battery really has a red and a black wire
  for (const [id, t] of texts()) if (!real.test(id) && !hue.test(id + t)) assert.ok(!C.test(t) || /The knob and the button both/.test(id) || /pull the \w+ wire out of A0/.test(t), `${id}: ${t}`);
  for (const [n, w] of Object.entries(b.WORD)) assert.ok(!C.test(w[1]), n);
});

test('the boards that take pins hide what is inside them', () => {
  for (const id of ['bread', 'uno']) { const o = b.M3.make('timer').it.find(o => o.userData.id == id); assert.equal(o.userData.holes, 1, id); } assert.ok(!b.M3.make('timer').it.find(o => o.userData.id == 'lcd').userData.holes);
});

test('the arrow on a wire colour is easy to see', () => {
  const lum = c => { const [x, y, z] = (c.length == 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1)).match(/../g).map(h => parseInt(h, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * x + .7152 * y + .0722 * z; };
  for (const [n, c] of Object.entries(b.COLOURS)) { const [lo, hi] = [lum(c), lum(b.inkOn(c))].sort((p, q) => p - q); assert.ok((hi + .05) / (lo + .05) >= 4.5, n); }
});
test('a project warns when another build has a part that it needs', () => {
  const { taken, takenSay, holders } = b, night = PLAN.night, warn = pr => pr.checks().filter(c => c[1] == 'Another build has parts that you need'), was = [night.done, TIMER.done, P.uno.own];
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
  for (const d of b.DESK) for (const [k, n] of d.has) assert.ok(P[k] && n <= P[k].own, k);
});
test('breadboard: the long lines are in the order of a real board', () => { // The owner's photo and a shop photo: with a in front and 1 on the left, − is behind + on both sides
  assert.deepEqual(['tn', 'tp', 'j', 'f', 'e', 'a', 'bn', 'bp'].map(r => b.hole(r + '1')[1]), ['tn', 'tp', 'j', 'f', 'e', 'a', 'bn', 'bp'].map(r => b.hole(r + '1')[1]).sort((x, y) => x - y));
  assert.deepEqual(b.LINES, ['tn', 'tp', 'bn', 'bp']); assert.equal(new Set(Object.values(b.ROWY)).size, 14); for (const [r, d] of b.RAILS) assert.equal(d < 0, r[1] == 'n', 'the stripe is on the outside of each pair');
  const svg = b.ART.bread[2](), y = [...svg.matchAll(/<text[^>]*y="([\d.]+)"[^>]*>([+−])</g)].map(m => [+m[1], m[2]]).sort((p, q) => p[0] - q[0]).map(m => m[1]).join(''); assert.equal(y, '−+−+');
  for (const p of MADE) assert.match(steps(p).find(s => s.t == 'Turn the breadboard').b, /follow the signs on your board/);
});
test('every LED blinks when the program starts, and a step says to look at it', () => {
  for (const p of MADE) { const leds = Object.values(p.cast).filter(o => /^led/.test(o.part)), S = steps(p); assert.equal(b.glowsOf(p.data, p.program).length, leds.length); for (const o of leds) { const i = S.findIndex(s => s.t == 'Test ' + o.me); assert.ok(i > S.findIndex(s => s.t == 'Send the program'), p.id); assert.equal(S[i].res.length, 3); assert.ok(i < S.findIndex(s => /Cover the sensor|Read the screen/.test(s.t)), 'before the other tests'); } assert.equal(p.program.match(/Pinbin adds this light test/g).length, 1); }
  const run = (legs, code, more = {}) => b.withHello({ with: { l: { part: 'ledr', legs }, r: { part: 'r220', legs: { 1: 'LIGHT', 2: 'x' } }, ...more } }, code), ino = 'const byte LIGHT = 5;\nvoid setup() {\n  begin();\n}\n';
  assert.match(run({ plus: 'x', minus: 'GND' }, ino).program, /setup\(\) \{\n.*light test.*\n  pinMode\(LIGHT, OUTPUT\);.*LOW : HIGH.*\n  begin/); // The last of the four turns is LOW: dark
  assert.match(run({ plus: '5V', minus: 'x' }, ino).program, /HIGH : LOW/, 'an LED from plus to the pin is dark when the pin is HIGH');
  assert.equal(run({ plus: 'x', minus: 'coil' }, ino).program, ino, 'behind a transistor, Pinbin does not guess'); assert.equal(run({ plus: 'x', minus: 'GND' }, 'const byte LIGHT = 5;').program, 'const byte LIGHT = 5;');
});
