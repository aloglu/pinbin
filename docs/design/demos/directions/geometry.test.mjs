// node --test geometry.test.mjs — the wiring drawing must match the holes, pins and safe order.
import { readFileSync as r } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const src = ['art.js', 'data.js', 'scene.js', 'util.js'].map(f => r(new URL('./src/' + f, import.meta.url), 'utf8')).join('\n');
const m = new Function('document', src + ';return {P,PINS,ART,DRAWERS,PROJECTS,WORDS,wires,seats,hole,contact,picoHole,PICO_AT,steps,checks,STOP}')({ addEventListener() {} });
// Holes with the same strip name are joined inside the breadboard.
const strip = k => /^[tb]/.test(k) && k[1].match(/[np]/) ? k.slice(0, 2) : (k[0] <= 'e' ? 'lo' : 'hi') + k.slice(1);
const nets = fix => { // joined strips, treating wires as joins and resistors as parts
  const up = {}, f = x => up[x] === undefined || up[x] === x ? x : f(up[x]), j = (a, b) => up[f(a)] = f(b), n = k => k.startsWith('S.') ? k : strip(k);
  m.wires(fix).forEach(w => j(n(w.a), n(w.b))); return k => f(n(k));
};
// The large workshop, its search, and the 3D models. The 3D parts run here without a screen.
const T3 = {}; new Function('exports', 'module', 'console', r(new URL('./three.min.js', import.meta.url), 'utf8'))(T3, {}, { warn() {} });
const ink = new Proxy({}, { get: (_, k) => /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
const all = ['art.js', 'data.js', 'scene.js', 'util.js', 'big.js', 'look.js', 'models.js'].map(f => r(new URL('./src/' + f, import.meta.url), 'utf8')).join('\n');
const b = new Function('document', 'window', 'THREE', all + ';boot3();return {P,PINS,ART,DRAWERS,PROJECTS,TYPES,used,search,LOOK,LK,WORD,WORDS,SRC,bandOhm,bandsFor,bandCommon,codePf,bandBack,farad,CERS,RESS,pfOf,numOf,ledMa,ledSays,ledBest,VF,FEED,OHMS,HUE,TOL,answer,mark,stripAt,stripHoles,steps,checks,STOP,NOTE,stripSays,lookFor,free,RIG,wires,hole,picoHole,has3,M3}')({ addEventListener() {}, createElement: () => ({ getContext: () => ink }) }, { THREE: T3 }, T3);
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

// ---- Look up. Expected values come from the sources named in each test, not from the code.
const hue = t => t.split(' ').map(n => b.HUE.findIndex(h => h.toLowerCase() == n));
test('band values match published examples', () => { // en.wikipedia.org/wiki/Electronic_color_code, Examples (IEC 60062)
  for (const [t, ohm, tol] of [['green blue black black brown', 560, 1], ['red red orange gold', 22000, 5], ['yellow violet brown gold', 470, 5], ['blue grey black gold', 68, 5]]) { const v = hue(t); assert.equal(b.bandOhm(v), ohm, t); assert.equal(b.TOL[v.at(-1)], tol, t); assert.ok(b.bandCommon(v), t); }
  assert.deepEqual(['brown', 'red', 'green', 'gold', 'silver'].map(c => b.TOL[hue(c)[0]]), [1, 2, .5, 5, 10]);
});
test('every resistor and capacitor in the drawers reads back as itself', () => {
  for (const p of b.RESS) for (const n of [4, 5]) { const o = +p.id.slice(1), v = b.bandsFor(o, n); assert.equal(v.length, n); assert.ok(Math.abs(b.bandOhm(v) / o - 1) < 1e-9, p.id); assert.ok(b.bandCommon(v), p.id); }
  for (const p of b.CERS) assert.equal(b.codePf([...b.numOf(p)].map(Number)), b.pfOf(p), p.id);
});
test('a resistor read from the wrong end is caught', () => { // Gold cannot come first. With five bands both directions can make sense, so the page says so.
  for (const p of b.RESS) assert.equal(b.bandBack(b.bandsFor(+p.id.slice(1))), 0, p.id); // By hand: brown orange black red red is 130 × 100. Brown red black black brown is 120 × 1.
  assert.equal(b.bandBack(hue('red red black orange brown')), 13000); assert.equal(b.bandBack(hue('brown black black red brown')), 120); assert.ok(!b.bandCommon(hue('orange red orange gold')));
});
test('capacitor numbers follow the maker’s rule', () => { // Vishay 45171: two digits, then 1 = ×10 to 5 = ×100 000, in pF
  for (const [c, pf] of [['101', 100], ['102', 1e3], ['103', 1e4], ['104', 1e5], ['105', 1e6], ['221', 220], ['473', 47e3]]) assert.equal(b.codePf([...c].map(Number)), pf); assert.equal(b.codePf([4, 7, null]), 47); assert.equal(b.farad(1e5), '100\u00a0nF');
});
test('LED results use the limits in the sheets', () => { // Artekit 5 mm sheet: 20 mA at most. RP2040 datasheet 5.5.3: 12 mA is the strongest pin setting
  assert.ok(Math.abs(b.ledMa('pico', 'ledr', 330) - 3.94) < .01);
  for (const f in b.FEED) for (const l in b.VF) for (const o of b.OHMS) { const [r] = b.ledSays(f, l, o), i = b.ledMa(f, l, o); if (!o) assert.equal(r, 'stop'); else if (b.FEED[f][1] - b.VF[l] < .3) assert.equal(r, 'check'); else if (i > 20) assert.equal(r, 'stop', f + l + o); else if (i > 15 || f == 'pico' && i > 12) assert.equal(r, 'check', f + l + o); else assert.equal(r, 'none', f + l + o); }
  for (const f in b.FEED) for (const l in b.VF) { const o = b.ledBest(f, l); if (!o) { assert.ok(b.FEED[f][1] - b.VF[l] < .3); continue; } assert.equal(b.ledSays(f, l, o)[0], 'none'); assert.ok(b.free(b.P['r' + o]) > 0); }
});
test('breadboard: each hole belongs to one strip, and a touch finds it', () => {
  const seen = new Map(); for (let i = 0; i < 65; i++) for (const h of b.stripHoles(i)) { assert.ok(!seen.has(h), h); seen.set(h, i); const [x, y] = b.hole(h); assert.equal(b.stripAt(x + .8, y - .8), i, h); } assert.equal(seen.size, 420);
  const net = h => seen.get(h); for (const [x, y] of [[b.RIG.plus[1], b.RIG.res[0]], [b.RIG.res[1], b.RIG.led[0]], [b.RIG.led[1], b.RIG.minus[0]]]) assert.equal(net(x), net(y)); assert.notEqual(net(b.RIG.led[0]), net(b.RIG.led[1])); assert.notEqual(net(b.RIG.res[0]), net(b.RIG.res[1])); assert.equal(b.stripAt(40, 27), 64); assert.equal(b.stripAt(-20, 27), -1);
});
test('the LED picture puts each leg in its hole', () => { const m = b.M3.make('ledrig', { c: 'r', ohm: 220, ma: 6 }); m.g.updateMatrixWorld(true); const at = h => new T3.Vector3(b.hole(h)[0], 6, b.hole(h)[1]), boxes = []; m.g.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { const x = new T3.Box3().setFromObject(o), s = x.getSize(new T3.Vector3()); if (s.x < 40) boxes.push(x); } }); for (const h of Object.values(b.RIG).flat()) assert.ok(boxes.some(x => x.containsPoint(at(h))), h); });
test('words: each has a meaning, a place on the project and live links', () => {
  const ids = f => ['bread', 'pico', 'sonar', 'led', 'r330', ...(f ? ['r1000', 'r2000'] : []), ...b.wires(f).map(w => w.id)];
  assert.deepEqual(Object.keys(b.WORD).sort(), Object.keys(b.WORDS).sort());
  for (const [w, [lit, say, see, fix]] of Object.entries(b.WORD)) { assert.ok(b.WORDS[w] && say, w); lit.forEach(i => assert.ok(ids(!!fix).includes(i), w + ' ' + i)); for (const h of see) { const [k, ...r] = h.split('-'), i = r.join('-'); assert.ok(k == 'word' ? Object.keys(b.WORD).some(x => x.toLowerCase().replace(/ /g, '-') == i) : k == 'look' ? b.LOOK[i] : k == 'part' ? b.P[i] : k == 'project' ? b.PROJECTS[i] : b.TYPES.some(t => t[0].toLowerCase().replace(/ /g, '-') == i), h); } }
  for (const f of [false, true]) for (const t of b.steps(f)) for (const m of b.mark(t[1]).matchAll(/\[\[([^\]|]+)/g)) assert.ok(b.WORDS[m[1][0].toUpperCase() + m[1].slice(1)], m[1]);
  assert.equal(b.mark('Use a [[resistor]] and two resistors.'), 'Use a [[resistor]] and two resistors.');
});
test('search knows what is printed on a part, and words', () => {
  for (const [q, hash, val, part] of [['brown black orange', 'look-bands-brown-black-orange-gold', '10\u00a0kΩ', 'r10000'], ['Red, red, brown and gold', 'look-bands-red-red-brown-gold', '220\u00a0Ω', 'r220'], ['purple gray black silver', 'look-bands-violet-grey-black-silver', '78\u00a0Ω', undefined], ['104', 'look-code-104', '100\u00a0nF', 'cer'], ['103K', 'look-code-103', '10\u00a0nF', 'cer-10nf']]) { const a = b.answer(q); assert.equal(a.hash, hash); assert.equal(a.val, val); assert.equal(a.part?.id, part); }
  for (const q of ['red led', 'red', 'black red', '10k', '555', 'gold brown black', '4k7']) if (q != '555') assert.equal(b.answer(q), null, q); assert.equal(b.search('ground')[0].id, 'ground'); assert.equal(b.search('resistor bands')[0].id, 'bands');
});
test('texts use everyday words', () => { // The owner is new to electronics. A text must not explain one unknown word with another.
  const l = [], add = (id, t) => l.push([id, t]); for (const p of Object.values(b.P)) { add(p.id, p.what); add(p.id, p.care); (p.check || []).forEach(t => add(p.id, t)); (p.facts || []).forEach(f => add(p.id, f[2] || '')); } for (const [k, v] of Object.entries(b.PINS)) v.forEach(p => add(k + ' ' + p.name, p.say));
  for (const f of [false, true]) { b.steps(f).forEach(x => add('step', x[0] + '. ' + x[1])); b.wires(f).forEach(w => add(w.id, w.why)); b.checks(f).forEach(c => add('check', c[1] + '. ' + c[2])); } for (const w in b.WORDS) { add(w, b.WORDS[w]); add(w, b.WORD[w][1]); } for (let i = 0; i < 65; i++) b.stripSays(i).forEach(t => add('strip', t));
  for (const f in b.FEED) for (const e in b.VF) for (const o of b.OHMS) add('led', b.ledSays(f, e, o).slice(1, 3).join('. '));
  const hard = /return path|conduct|\bcurrent\b|(?<!short )\bcircuit|(?<!game )\bcontroller|\boutput|\binput|\bpolarity|\bserial (?!adapter)|\bpulse|\blogic|\bamplitude|\bpotential\b|\bresist(s|ance)\b|\bdissipat/i;
  for (const [id, t] of l) { assert.doesNotMatch(t.replace(/\[\[[^\]]*\]\]/g, ''), hard, id + ': ' + t); assert.ok(t.length <= 260, id + ' is too long: ' + t.length); for (const x of t.split(/[.!?] /)) assert.ok(x.split(' ').length <= 26, id + ': ' + x); }
});
test('Check first belongs to a build, not to a part', () => { // On a part it says nothing to do. The advice shows as Before you connect it.
  const page = r(new URL('./src/plain.html', import.meta.url), 'utf8'), get = n => page.match(new RegExp('^(?:const|function) ' + n + '\\b[\\s\\S]*?^(?=\\S)(?!})', 'm'))[0];
  const cares = new Function(get('cares') + ';return cares')(), warns = page.slice(page.indexOf('function warns'), page.indexOf('const PART ='));
  assert.doesNotMatch(warns, /kind == 'part'/);
  for (const p of Object.values(b.P)) { const c = cares(p); assert.ok(c.length && c.every(x => x[0] && x[1]), p.id); if (p.un) assert.deepEqual(c.at(-1), ['Before you connect it', p.care, 'Not checked yet']); if (p.check) assert.equal(c[0][1], p.check[1]); }
});
test('rows on the right only show, and never leave the page', () => {
  const page = r(new URL('./src/plain.html', import.meta.url), 'utf8'), rows = page.slice(page.indexOf('function body('), page.indexOf('const ends ='));
  assert.ok(rows.length > 500); assert.doesNotMatch(rows, /href=|\blink\(|projRow|partRow|lookRow|wordRow/); assert.match(page, /const anyRow = [^\n]*return row\('go'/);
});
