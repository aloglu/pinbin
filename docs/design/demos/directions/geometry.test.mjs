// node --test geometry.test.mjs — the wiring drawing must match the holes, pins and safe order.
import { readFileSync as r } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const src = ['art.js', 'data.js', 'scene.js'].map(f => r(new URL('./src/' + f, import.meta.url), 'utf8')).join('\n');
const m = new Function('document', src + ';return {P,PINS,ART,DRAWERS,PROJECTS,WORDS,wires,seats,hole,contact,picoHole,PICO_AT,steps,checks,STOP}')({ addEventListener() {} });
// Holes with the same strip name are joined inside the breadboard.
const strip = k => /^[tb]/.test(k) && k[1].match(/[np]/) ? k.slice(0, 2) : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1);
const nets = fix => { // joined strips, treating wires as joins and resistors as parts
  const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]), j = (a, b) => up[f(a)] = f(b), n = k => k.startsWith('S.') ? k : strip(k);
  m.wires(fix).forEach(w => j(n(w.a), n(w.b))); return k => f(n(k));
};
// The large workshop, its search, and the 3D models. The 3D parts run here without a screen.
const T3 = {}; new Function('exports', 'module', 'console', r(new URL('./three.min.js', import.meta.url), 'utf8'))(T3, {}, { warn() {} });
const ink = new Proxy({}, { get: (_, k) => k == 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
const all = ['art.js', 'data.js', 'scene.js', 'big.js', 'models.js'].map(f => r(new URL('./src/' + f, import.meta.url), 'utf8')).join('\n');
const b = new Function('document', 'window', 'THREE', all + ';boot3();return {P,PINS,ART,DRAWERS,PROJECTS,TYPES,WORDS,used,search,wires,hole,picoHole,has3,M3}')({ addEventListener() {}, createElement: () => ({ getContext: () => ink }) }, { THREE: T3 }, T3);
test('large workshop: records are complete', () => {
  assert.ok(Object.keys(b.P).length >= 390); assert.equal(Object.keys(b.PROJECTS).length, 40); const types = b.TYPES.map(t => t[0]);
  for (const p of Object.values(b.P)) { assert.match(p.id, /^[a-z0-9-]+$/); assert.ok(types.includes(p.type), p.id); assert.ok(b.DRAWERS.some(d => d[0] == p.bin), p.id); assert.ok(p.own >= b.used(p), p.id); assert.match(b.ART[p.id][2](), /</); assert.doesNotMatch(p.name + p.what + p.care, /undefined|NaN/); for (const w of (p.what + p.care).matchAll(/\[\[([^\]|]+)/g)) assert.ok(b.WORDS[w[1][0].toUpperCase() + w[1].slice(1)], w[1]); }
  for (const x of Object.values(b.PROJECTS)) for (const [k, n] of x.needs) { assert.ok(b.P[k], k); assert.equal(b.P[k].use[x.id], x.state == 'Taken apart' ? undefined : n, x.id + ' ' + k); }
});
test('resistor bands match the value', () => { const c = 'black brown red orange yellow green blue violet grey white'.split(' '); for (const p of Object.values(b.P).filter(p => /^r\d+$/.test(p.id))) { const [x, y, z, t] = /Bands: (.*)\./.exec(p.care)[1].split(', '); assert.equal((c.indexOf(x) * 10 + c.indexOf(y)) * 10 ** c.indexOf(z), +p.id.slice(1), p.id); assert.equal(t, 'gold'); } });
test('search puts the best match first', () => { for (const [q, id] of [['distance', 'sonar'], ['hc-sr04', 'sonar'], ['10k resistor', 'r10000'], ['10 kΩ', 'r10000'], ['4k7', 'r4700'], ['100uf', 'ely'], ['ne555', 'ne555'], ['red led', 'ledr'], ['pico', 'pico'], ['parking', 'parking'], ['usb cable', 'usb'], ['bme280', 'bme280']]) assert.equal(b.search(q)[0]?.id, id, q); assert.equal(b.search('zzz').length, 0); });
test('3D pins and wires use the same holes as the flat drawing', () => { for (const fix of [false, true]) {
  const { it, g } = b.M3.parking(fix); g.updateMatrixWorld(true); const pico = it.find(o => o.userData.id == 'pico');
  b.M3.pico().pins.forEach((v, i) => { const w = new T3.Vector3(...v).applyMatrix4(pico.matrixWorld), [x, z] = b.hole(b.picoHole(i + 1)); assert.ok(Math.hypot(w.x - x, w.z - z) < .02, 'pin ' + (i + 1)); });
  const son = it.find(o => o.userData.id == 'sonar'), sp = b.M3.sonar().pins.map(v => new T3.Vector3(...v).applyMatrix4(son.matrixWorld)), at = { Vcc: 0, Trig: 1, Echo: 2, Gnd: 3 };
  for (const w of b.wires(fix)) { const box = new T3.Box3().setFromObject(it.find(o => o.userData.id == w.id)); for (const k of [w.a, w.b]) { const v = k.startsWith('S.') ? sp[at[k.slice(2)]] : new T3.Vector3(b.hole(k)[0], 6, b.hole(k)[1]); assert.ok(box.clone().expandByScalar(.02).containsPoint(v), `${w.id} at ${k}`); } }
  for (const [id, a, c] of [['r330', 'a20', 'a24'], ['led', 'b24', 'b25'], ...(fix ? [['r1000', 'h23', 'h27'], ['r2000', 'f23', 'f28']] : [])]) { const x = new T3.Box3().setFromObject(it.find(o => o.userData.id == id)); for (const k of [a, c]) assert.ok(x.containsPoint(new T3.Vector3(b.hole(k)[0], 6, b.hole(k)[1])), id + k); }
} });
test('Pico pads sit on their holes', () => m.PINS.pico.forEach(p => {
  const [x, y] = m.hole(m.picoHole(p.n)), at = [m.PICO_AT[0] + p.y, m.PICO_AT[1] - p.x];
  assert.ok(Math.hypot(at[0] - x, at[1] - y) < .02, `pin ${p.n}: ${at} against ${x},${y}`);
}));
for (const fix of [false, true]) test(`each hole holds one lead, fix ${fix}`, () => {
  const all = [...m.wires(fix).flatMap(w => [w.a, w.b]), ...m.seats(fix).map(s => s[1])];
  all.forEach(m.contact); assert.equal(new Set(all).size, all.length);
});
for (const fix of [false, true]) test(`nets match the text, fix ${fix}`, () => {
  const f = nets(fix), pin = n => m.picoHole(n);
  assert.equal(f('S.Vcc'), f(pin(40))); assert.equal(f('S.Gnd'), f(pin(38))); assert.equal(f('S.Trig'), f(pin(22)));
  assert.equal(f('b25'), f(pin(18))); assert.equal(f('a20'), f(pin(20))); assert.equal(f('b24'), f('a24'));
  assert.notEqual(f('S.Vcc'), f('S.Gnd'));
  assert.equal(f('S.Echo') === f(pin(21)), !fix);
  if (fix) { assert.equal(f('h27'), f('S.Echo')); assert.equal(f('h23'), f(pin(21))); assert.equal(f('f23'), f(pin(21))); assert.equal(f('f28'), f('S.Gnd')); }
});
test('Pico pin names used by the plan', () => assert.deepEqual([18, 20, 21, 22, 38, 40].map(n => m.PINS.pico[n - 1].name), ['GND', 'GP15', 'GP16', 'GP17', 'GND', 'VBUS']));
test('steps keep the safe order and cover every wire', () => { for (const fix of [false, true]) {
  const s = m.steps(fix), at = c => s.findIndex(x => x[2].some(i => i[0] == c)), ids = s.flatMap(x => x[2]);
  assert.match(s[0][0], /Unplug/); assert.ok(at('g') < at('s') && at('s') < at('p' ) || s.findIndex(x => x[2].includes('g1')) < s.findIndex(x => x[2].includes('s1')) && s.findIndex(x => x[2].includes('s1')) < s.findIndex(x => x[2].includes('p1')));
  assert.match(s.at(-1)[0], /USB cable last/); m.wires(fix).forEach(w => assert.ok(ids.includes(w.id), w.id));
} });
test('records are complete', () => { for (const p of Object.values(m.P)) {
  assert.ok(m.ART[p.id], p.id); assert.ok(m.DRAWERS.some(d => d[0] == p.bin)); assert.ok(p.own >= Object.values(p.use).reduce((a, b) => a + b, 0), p.id);
  for (const [k, n] of Object.entries(p.use)) assert.equal(m.PROJECTS[k].needs.find(x => x[0] == p.id)?.[1], n, `${p.id} in ${k}`);
  for (const w of [...(p.what + p.care + JSON.stringify(m.PINS[p.id] || '')).matchAll(/\[\[([^\]|]+)/g)]) assert.ok(m.WORDS[w[1][0].toUpperCase() + w[1].slice(1)], w[1]);
} for (const pr of Object.values(m.PROJECTS)) for (const [id, n] of pr.needs) assert.equal(m.P[id].use[pr.id], n, id + pr.id); });
