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
